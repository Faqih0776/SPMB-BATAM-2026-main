package repository

import (
	"context"
	"fmt"
	"strings"

	"github.com/spmb/backend/internal/models"
	"gorm.io/gorm"
)

type BerkasRepository interface {
	// Master Berkas
	GetAllMasterBerkas(ctx context.Context, activeOnly bool, jalurID *int) ([]*models.MasterBerkas, error)
	GetMasterBerkasByID(ctx context.Context, id int) (*models.MasterBerkas, error)
	CreateMasterBerkas(ctx context.Context, berkas *models.MasterBerkas, jalurIDs []int) error
	UpdateMasterBerkas(ctx context.Context, berkas *models.MasterBerkas, jalurIDs []int) error
	DeleteMasterBerkas(ctx context.Context, id int) error
	GetJalurForBerkas(ctx context.Context, berkasID int) ([]int, error)
	SetJalurForBerkas(ctx context.Context, berkasID int, jalurIDs []int) error

	// Peserta Berkas
	GetBerkasByPesertaID(ctx context.Context, idps int) ([]*models.PesertaBerkas, error)
	UploadPesertaBerkas(ctx context.Context, berkas *models.PesertaBerkas) error
	DeletePesertaBerkas(ctx context.Context, id int) error
	GetPesertaBerkasByID(ctx context.Context, id int) (*models.PesertaBerkas, error)
	UpdatePesertaBerkasStatus(ctx context.Context, id int, status, catatan string) error

	// AI Verification
	SaveAiVerification(ctx context.Context, ai *models.AiVerification) error
	GetAiVerificationByBerkasID(ctx context.Context, berkasID int) (*models.AiVerification, error)
	GetAllAiVerifications(ctx context.Context, limit, offset int, search string) ([]*models.AiVerification, int64, error)
	DeleteAiVerification(ctx context.Context, id int) error
	BulkDeleteAiVerifications(ctx context.Context, ids []int) error
}

type berkasRepositoryImpl struct {
	db *gorm.DB
}

func NewBerkasRepository(db *gorm.DB) BerkasRepository {
	return &berkasRepositoryImpl{db: db}
}

// ─────────────────────────────── Master Berkas ───────────────────────────────

// GetAllMasterBerkas mengambil semua berkas.
// Jika jalurID != nil, tampilkan berkas yang:
//   - Tidak punya jalur di junction (berlaku untuk semua jalur), ATAU
//   - Punya entry di junction untuk jalurID tersebut
func (r *berkasRepositoryImpl) GetAllMasterBerkas(ctx context.Context, activeOnly bool, jalurID *int) ([]*models.MasterBerkas, error) {
	var list []*models.MasterBerkas
	query := r.db.WithContext(ctx).Order("id ASC")
	if activeOnly {
		query = query.Where("is_active = ?", true)
	}

	if jalurID != nil {
		// Berkas ini berlaku jika:
		// 1. Tidak ada entry di ms_berkas_jalur (berlaku semua jalur), ATAU
		// 2. Ada entry di ms_berkas_jalur dengan id_jalur = jalurID
		query = query.Where(`
			NOT EXISTS (SELECT 1 FROM ms_berkas_jalur bj WHERE bj.id_berkas = ms_berkas.id)
			OR EXISTS (SELECT 1 FROM ms_berkas_jalur bj WHERE bj.id_berkas = ms_berkas.id AND bj.id_jalur = ?)
		`, *jalurID)
	}

	err := query.Find(&list).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get all master berkas: %w", err)
	}

	if len(list) == 0 {
		return list, nil
	}

	// Populate JalurIDs dalam satu query batch untuk menghindari N+1 query
	ids := make([]int, 0, len(list))
	indexByID := make(map[int]*models.MasterBerkas, len(list))
	for _, b := range list {
		ids = append(ids, b.ID)
		indexByID[b.ID] = b
	}

	var rows []models.BerkasJalur
	if err := r.db.WithContext(ctx).
		Where("id_berkas IN ?", ids).
		Order("id_berkas ASC, id_jalur ASC").
		Find(&rows).Error; err == nil {
		for _, row := range rows {
			if target, ok := indexByID[row.IDBerkas]; ok {
				target.JalurIDs = append(target.JalurIDs, row.IDJalur)
			}
		}
	}

	return list, nil
}

func (r *berkasRepositoryImpl) GetMasterBerkasByID(ctx context.Context, id int) (*models.MasterBerkas, error) {
	var berkas models.MasterBerkas
	err := r.db.WithContext(ctx).First(&berkas, id).Error
	if err != nil {
		return nil, err
	}
	jids, _ := r.GetJalurForBerkas(ctx, id)
	berkas.JalurIDs = jids
	return &berkas, nil
}

func (r *berkasRepositoryImpl) CreateMasterBerkas(ctx context.Context, berkas *models.MasterBerkas, jalurIDs []int) error {
	tx := r.db.WithContext(ctx).Begin()
	if err := tx.Create(berkas).Error; err != nil {
		tx.Rollback()
		return err
	}
	if len(jalurIDs) > 0 {
		if err := r.setJalurTx(tx, berkas.ID, jalurIDs); err != nil {
			tx.Rollback()
			return err
		}
	}
	return tx.Commit().Error
}

func (r *berkasRepositoryImpl) UpdateMasterBerkas(ctx context.Context, berkas *models.MasterBerkas, jalurIDs []int) error {
	tx := r.db.WithContext(ctx).Begin()
	if err := tx.Save(berkas).Error; err != nil {
		tx.Rollback()
		return err
	}
	// Reset dan set ulang jalur
	if err := r.setJalurTx(tx, berkas.ID, jalurIDs); err != nil {
		tx.Rollback()
		return err
	}
	return tx.Commit().Error
}

func (r *berkasRepositoryImpl) DeleteMasterBerkas(ctx context.Context, id int) error {
	tx := r.db.WithContext(ctx).Begin()

	// Periksa apakah ada berkas yang sudah diupload peserta untuk master berkas ini
	var count int64
	if err := tx.Model(&models.PesertaBerkas{}).Where("id_berkas = ?", id).Count(&count).Error; err != nil {
		tx.Rollback()
		return fmt.Errorf("gagal memeriksa berkas peserta: %w", err)
	}

	// Hapus junction dulu (CASCADE seharusnya handle, tapi eksplisit lebih aman)
	tx.Where("id_berkas = ?", id).Delete(&models.BerkasJalur{})
	if err := tx.Delete(&models.MasterBerkas{}, id).Error; err != nil {
		tx.Rollback()
		// Jika error karena foreign key constraint, beri pesan yang lebih jelas
		if strings.Contains(err.Error(), "foreign key") || strings.Contains(err.Error(), "FOREIGN KEY") {
			return fmt.Errorf("tidak dapat menghapus master berkas karena masih ada %d berkas yang sudah diupload oleh peserta. Silakan nonaktifkan berkas ini daripada menghapusnya", count)
		}
		return err
	}
	return tx.Commit().Error
}

// GetJalurForBerkas mengambil list id_jalur untuk satu berkas
func (r *berkasRepositoryImpl) GetJalurForBerkas(ctx context.Context, berkasID int) ([]int, error) {
	var rows []models.BerkasJalur
	err := r.db.WithContext(ctx).Where("id_berkas = ?", berkasID).Find(&rows).Error
	if err != nil {
		return nil, err
	}
	ids := make([]int, 0, len(rows))
	for _, row := range rows {
		ids = append(ids, row.IDJalur)
	}
	return ids, nil
}

// SetJalurForBerkas mengganti seluruh jalur untuk berkas (replace)
func (r *berkasRepositoryImpl) SetJalurForBerkas(ctx context.Context, berkasID int, jalurIDs []int) error {
	return r.setJalurTx(r.db.WithContext(ctx), berkasID, jalurIDs)
}

func (r *berkasRepositoryImpl) setJalurTx(tx *gorm.DB, berkasID int, jalurIDs []int) error {
	// Hapus semua jalur lama
	if err := tx.Where("id_berkas = ?", berkasID).Delete(&models.BerkasJalur{}).Error; err != nil {
		return err
	}
	// Insert jalur baru
	for _, jid := range jalurIDs {
		row := models.BerkasJalur{IDBerkas: berkasID, IDJalur: jid}
		if err := tx.Create(&row).Error; err != nil {
			return err
		}
	}
	return nil
}

// ─────────────────────────────── Peserta Berkas ──────────────────────────────

func (r *berkasRepositoryImpl) GetBerkasByPesertaID(ctx context.Context, idps int) ([]*models.PesertaBerkas, error) {
	var list []*models.PesertaBerkas
	err := r.db.WithContext(ctx).Preload("MasterBerkas").Preload("AiVerification").Where("idps = ?", idps).Find(&list).Error
	return list, err
}

func (r *berkasRepositoryImpl) UploadPesertaBerkas(ctx context.Context, berkas *models.PesertaBerkas) error {
	var existing models.PesertaBerkas
	res := r.db.WithContext(ctx).Where("idps = ? AND id_berkas = ?", berkas.IDPS, berkas.IDBerkas).First(&existing)
	if res.Error == nil {
		return r.db.WithContext(ctx).Model(&existing).Updates(map[string]interface{}{
			"file_path": berkas.FilePath,
			"file_size": berkas.FileSize,
			"status":    "PENDING",
		}).Error
	}
	return r.db.WithContext(ctx).Create(berkas).Error
}

func (r *berkasRepositoryImpl) DeletePesertaBerkas(ctx context.Context, id int) error {
	return r.db.WithContext(ctx).Delete(&models.PesertaBerkas{}, id).Error
}

func (r *berkasRepositoryImpl) GetPesertaBerkasByID(ctx context.Context, id int) (*models.PesertaBerkas, error) {
	var berkas models.PesertaBerkas
	err := r.db.WithContext(ctx).
		Preload("MasterBerkas").
		Preload("AiVerification", func(db *gorm.DB) *gorm.DB {
			return db.Order("id DESC")
		}).
		First(&berkas, id).Error
	return &berkas, err
}

// UpdatePesertaBerkasStatus updates status and catatan for a single uploaded berkas,
// then syncs ps_spmb.complete_berkas and status_berkas using required documents only.
func (r *berkasRepositoryImpl) UpdatePesertaBerkasStatus(ctx context.Context, id int, status, catatan string) error {
	updates := map[string]interface{}{
		"status":        status,
		"catatan_admin": catatan,
	}
	if err := r.db.WithContext(ctx).Model(&models.PesertaBerkas{}).Where("id = ?", id).Updates(updates).Error; err != nil {
		return err
	}

	var berkas models.PesertaBerkas
	if err := r.db.WithContext(ctx).Select("idps").First(&berkas, id).Error; err != nil {
		return nil
	}

	var peserta struct {
		IDJalur int32 `gorm:"column:idjalur"`
	}
	_ = r.db.WithContext(ctx).
		Table("ps_spmb").
		Select("COALESCE(idjalur, 0) AS idjalur").
		Where("idps = ?", berkas.IDPS).
		Scan(&peserta).Error

	var jalurPtr *int
	if peserta.IDJalur > 0 {
		val := int(peserta.IDJalur)
		jalurPtr = &val
	}

	requiredBerkas, err := r.GetAllMasterBerkas(ctx, true, jalurPtr)
	if err != nil {
		return nil
	}

	allUploaded, err := r.GetBerkasByPesertaID(ctx, berkas.IDPS)
	if err != nil {
		return nil
	}

	uploadedByMasterID := make(map[int]*models.PesertaBerkas, len(allUploaded))
	for _, item := range allUploaded {
		uploadedByMasterID[item.IDBerkas] = item
	}

	requiredCount := 0
	verifiedRequired := 0
	hasRejectedAny := false
	rejectNotes := make([]string, 0)

	for _, master := range requiredBerkas {
		uploaded, ok := uploadedByMasterID[master.ID]
		if !ok {
			if master.IsRequired {
				requiredCount++
			}
			continue
		}

		if master.IsRequired {
			requiredCount++
		}

		switch strings.ToUpper(strings.TrimSpace(uploaded.Status)) {
		case "VERIFIED", "TERVERIFIKASI", "DITERIMA", "APPROVED":
			if master.IsRequired {
				verifiedRequired++
			}
		case "REJECTED", "DITOLAK":
			hasRejectedAny = true
			reason := strings.TrimSpace(uploaded.CatatanAdmin)
			if reason == "" {
				reason = "Dokumen perlu diperbaiki"
			}
			rejectNotes = append(rejectNotes, fmt.Sprintf("%s: %s", master.NamaBerkas, reason))
		}
	}

	completeBerkas := 0
	nextStatus := "PENDING"
	nextCatatan := ""

	if requiredCount == 0 || verifiedRequired == requiredCount {
		completeBerkas = 1
		if hasRejectedAny {
			nextStatus = "REVISI"
		} else {
			nextStatus = "TERVERIFIKASI"
		}
	} else if hasRejectedAny {
		nextStatus = "REVISI"
	}

	if len(rejectNotes) > 0 && nextStatus == "REVISI" {
		nextCatatan = strings.Join(rejectNotes, "\n")
	}

	if nextStatus == "TERVERIFIKASI" {
		nextCatatan = ""
	}

	if err := r.db.WithContext(ctx).Exec(
		`UPDATE ps_spmb
		 SET complete_berkas = ?, status_berkas = ?, catatan_berkas = ?, updated_at = NOW()
		 WHERE idps = ?`,
		completeBerkas, nextStatus, nextCatatan, berkas.IDPS,
	).Error; err != nil {
		return nil
	}

	return nil
}

// AI Verification
func (r *berkasRepositoryImpl) SaveAiVerification(ctx context.Context, ai *models.AiVerification) error {
	if ai.ID > 0 {
		return r.db.WithContext(ctx).Model(ai).Updates(ai).Error
	}
	return r.db.WithContext(ctx).Create(ai).Error
}

func (r *berkasRepositoryImpl) GetAiVerificationByBerkasID(ctx context.Context, berkasID int) (*models.AiVerification, error) {
	var ai models.AiVerification
	err := r.db.WithContext(ctx).Table("tr_peserta_berkas_ai a").
		Select("a.*, tpb.file_path, tpb.status as berkas_status, mb.nama_berkas, p.nama_lengkap as participant_name, p.nik as participant_nik, p.nisn as participant_nisn, p.no_pendaftaran as no_pendaftaran").
		Joins("LEFT JOIN tr_peserta_berkas tpb ON a.id_peserta_berkas = tpb.id").
		Joins("LEFT JOIN ms_berkas mb ON tpb.id_berkas = mb.id").
		Joins("LEFT JOIN ps_spmb p ON a.idps = p.idps").
		Where("a.id_peserta_berkas = ?", berkasID).Order("a.id DESC").First(&ai).Error
	if err != nil {
		return nil, err
	}
	return &ai, nil
}

func (r *berkasRepositoryImpl) GetAllAiVerifications(ctx context.Context, limit, offset int, search string) ([]*models.AiVerification, int64, error) {
	var list []*models.AiVerification
	var total int64

	db := r.db.WithContext(ctx).Table("tr_peserta_berkas_ai a").
		Select("a.*, tpb.file_path, tpb.status as berkas_status, mb.nama_berkas, p.nama_lengkap as participant_name, p.nik as participant_nik, p.nisn as participant_nisn, p.no_pendaftaran as no_pendaftaran").
		Joins("LEFT JOIN tr_peserta_berkas tpb ON a.id_peserta_berkas = tpb.id").
		Joins("LEFT JOIN ms_berkas mb ON tpb.id_berkas = mb.id").
		Joins("LEFT JOIN ps_spmb p ON a.idps = p.idps")

	if search != "" {
		like := "%" + search + "%"
		db = db.Where(
			"a.extracted_name LIKE ? OR a.extracted_nik LIKE ? OR p.nama_lengkap LIKE ? OR p.nik LIKE ? OR p.no_pendaftaran LIKE ? OR CAST(a.idps AS CHAR) LIKE ?",
			like, like, like, like, like, like,
		)
	}

	db.Count(&total)
	err := db.Order("a.updated_at DESC").Limit(limit).Offset(offset).Find(&list).Error
	return list, total, err
}

func (r *berkasRepositoryImpl) DeleteAiVerification(ctx context.Context, id int) error {
	return r.db.WithContext(ctx).Delete(&models.AiVerification{}, id).Error
}

func (r *berkasRepositoryImpl) BulkDeleteAiVerifications(ctx context.Context, ids []int) error {
	return r.db.WithContext(ctx).Where("id IN ?", ids).Delete(&models.AiVerification{}).Error
}
