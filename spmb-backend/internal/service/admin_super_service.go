package service

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/csv"
	"encoding/json"
	"errors"
	"fmt"
	"mime/multipart"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
	"github.com/spmb/backend/internal/ws"
	"github.com/spmb/backend/pkg/auth"
	"github.com/spmb/backend/pkg/storage"
	"github.com/spmb/backend/pkg/whatsapp"
	"github.com/xuri/excelize/v2"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// AdminSuperService handles super admin operations
type AdminSuperService struct {
	db                  *gorm.DB
	adminAuthService    *AdminAuthService
	adminSekolahService *AdminSekolahService
	pesertaRepo         repository.PesertaRepository
	sekolahRepo         repository.SekolahRepository
	notificationService NotificationService
	waClient            *whatsapp.WhatsAppClient
	waMutex             sync.RWMutex
	currentQR           string
	minioClient         *storage.MinIOClient
	cetakService        CetakService
}

// NewAdminSuperService creates new admin super service
func NewAdminSuperService(db *gorm.DB, sekolahRepo repository.SekolahRepository, pesertaRepo repository.PesertaRepository, waClient *whatsapp.WhatsAppClient, notificationService NotificationService, minioClient *storage.MinIOClient, cetakService CetakService) *AdminSuperService {
	return &AdminSuperService{
		db:                  db,
		adminAuthService:    nil, // Will be initialized if needed
		sekolahRepo:         sekolahRepo,
		pesertaRepo:         pesertaRepo,
		waClient:            waClient,
		notificationService: notificationService,
		minioClient:         minioClient,
		cetakService:        cetakService,
	}
}

// SetAdminSekolahService sets the admin sekolah service for unified verification
func (s *AdminSuperService) SetAdminSekolahService(svc *AdminSekolahService) {
	s.adminSekolahService = svc
}

// GetDB returns the database instance
func (s *AdminSuperService) GetDB() *gorm.DB {
	return s.db
}

func (s *AdminSuperService) hasUserColumn(name string) bool {
	return s.db.Migrator().HasColumn(&models.User{}, name)
}

func (s *AdminSuperService) hasPesertaColumn(name string) bool {
	return s.db.Migrator().HasColumn(&models.Peserta{}, name)
}

func (s *AdminSuperService) accountVerificationStatusExpr(alias string) string {
	if s.hasUserColumn("account_verification_status") {
		return fmt.Sprintf("COALESCE(NULLIF(%s.account_verification_status, ''), CASE WHEN COALESCE(%s.otp_verified, 0) = 1 THEN 'verified' ELSE 'pending' END)", alias, alias)
	}
	return fmt.Sprintf("CASE WHEN COALESCE(%s.otp_verified, 0) = 1 THEN 'verified' ELSE 'pending' END", alias)
}

func (s *AdminSuperService) accountVerificationReasonExpr(alias string) string {
	if s.hasUserColumn("account_verification_reason") {
		return fmt.Sprintf("%s.account_verification_reason", alias)
	}
	return "NULL"
}

func (s *AdminSuperService) accountVerifiedAtExpr(alias string) string {
	if s.hasUserColumn("account_verified_at") {
		return fmt.Sprintf("%s.account_verified_at", alias)
	}
	if s.hasUserColumn("otp_verified_at") {
		return fmt.Sprintf("%s.otp_verified_at", alias)
	}
	return "NULL"
}

func (s *AdminSuperService) assignSystemChoiceForParticipant(ctx context.Context, tx *gorm.DB, pesertaID int, excludeIDs []int) (int, error) {
	var p struct {
		ID          int    `gorm:"column:id"`
		IDPS        int    `gorm:"column:idps"`
		IDJalur     int    `gorm:"column:idjalur"`
		IDKelurahan int    `gorm:"column:idkelurahan"`
		Jenjang     string `gorm:"column:jenjang"`
	}
	if err := tx.Raw(`
		SELECT p.id, p.idps, p.idjalur, p.idkelurahan, au.jenjang
		FROM ps_spmb p
		LEFT JOIN auth_users au ON au.id = p.idps
		WHERE p.id = ?
		LIMIT 1
	`, pesertaID).Scan(&p).Error; err != nil {
		return 0, err
	}
	if p.ID == 0 || p.IDJalur == 0 || p.Jenjang == "" {
		return 0, fmt.Errorf("data jalur atau jenjang peserta belum lengkap")
	}

	var candidateKelurahan *int
	jalurName, _ := s.pesertaRepo.GetJalurName(ctx, p.IDJalur)
	if isIrisanBasedJalur(jalurName) {
		candidateKelurahan = &p.IDKelurahan
	}

	schools, err := s.sekolahRepo.FindAvailableWithQuota(ctx, p.Jenjang, p.IDJalur, candidateKelurahan, excludeIDs, !isIrisanBasedJalur(jalurName))
	if err != nil {
		return 0, err
	}
	if len(schools) == 0 {
		return 0, nil
	}

	schoolID := schools[0].ID
	if err := tx.Exec(`DELETE FROM ps_jalur WHERE idps = ? AND pilihan = 3`, p.IDPS).Error; err != nil {
		return 0, err
	}
	if err := tx.Exec(
		`INSERT INTO ps_jalur (idps, idjalur, idsekolah, pilihan, status_spmb, metatime) VALUES (?, ?, ?, 3, 0, NOW())`,
		p.IDPS, p.IDJalur, schoolID,
	).Error; err != nil {
		return 0, err
	}
	if s.hasPesertaColumn("idsekolah3") {
		if err := tx.Exec(`UPDATE ps_spmb SET idsekolah3 = ?, updated_at = NOW() WHERE id = ?`, schoolID, pesertaID).Error; err != nil {
			return 0, err
		}
	}

	return schoolID, nil
}

func (s *AdminSuperService) processPesertaChoice(ctx context.Context, tx *gorm.DB, adminID int, pesertaID int, choice int, action string, catatan string) error {
	if choice < 1 || choice > 3 {
		return fmt.Errorf("pilihan sekolah tidak valid")
	}

	var p struct {
		ID             int    `gorm:"column:id"`
		IDPS           int    `gorm:"column:idps"`
		IDJalur        int    `gorm:"column:idjalur"`
		Jenjang        string `gorm:"column:jenjang"`
		IDSekolah1     int    `gorm:"column:idsekolah1"`
		IDSekolah2     int    `gorm:"column:idsekolah2"`
		IDSekolah3     int    `gorm:"column:idsekolah3"`
		StatusBerkas   string `gorm:"column:status_berkas"`
		CompleteBerkas int    `gorm:"column:complete_berkas"`
	}
	cols := "p.id, p.idps, p.idjalur, u.jenjang, p.idsekolah1, p.idsekolah2, p.status_berkas, p.complete_berkas"
	if s.hasPesertaColumn("idsekolah3") {
		cols = "p.id, p.idps, p.idjalur, u.jenjang, p.idsekolah1, p.idsekolah2, p.idsekolah3, p.status_berkas, p.complete_berkas"
	}
	if err := tx.Raw(fmt.Sprintf(`
		SELECT %s
		FROM ps_spmb p
		INNER JOIN auth_users u ON u.id = p.idps
		WHERE p.id = ?
		FOR UPDATE
	`, cols), pesertaID).Scan(&p).Error; err != nil {
		return err
	}
	if p.ID == 0 {
		return fmt.Errorf("peserta tidak ditemukan")
	}
	if p.IDJalur == 0 {
		return fmt.Errorf("peserta belum memilih jalur")
	}
	// Validasi: berkas harus sudah diupload sebelum bisa diproses
	if p.CompleteBerkas == 0 {
		return fmt.Errorf("tidak dapat memproses peserta %d: berkas belum diupload oleh peserta", pesertaID)
	}

	getSchoolIDForChoice := func(targetChoice int) (int, error) {
		var row struct {
			IDSekolah int `gorm:"column:idsekolah"`
		}
		_ = tx.Raw(`
			SELECT idsekolah
			FROM ps_jalur
			WHERE idps = ? AND pilihan = ?
			LIMIT 1
		`, p.IDPS, targetChoice).Scan(&row)
		if row.IDSekolah > 0 {
			return row.IDSekolah, nil
		}
		switch targetChoice {
		case 1:
			if p.IDSekolah1 > 0 {
				return p.IDSekolah1, nil
			}
		case 2:
			if p.IDSekolah2 > 0 {
				return p.IDSekolah2, nil
			}
		case 3:
			if p.IDSekolah3 > 0 {
				return p.IDSekolah3, nil
			}
		}
		return 0, nil
	}

	ensureChoiceRow := func(targetChoice int, schoolID int) error {
		var existing struct {
			IDSekolah  int `gorm:"column:idsekolah"`
			StatusSPMB int `gorm:"column:status_spmb"`
		}
		_ = tx.Raw(`
			SELECT idsekolah, status_spmb
			FROM ps_jalur
			WHERE idps = ? AND pilihan = ?
			LIMIT 1
		`, p.IDPS, targetChoice).Scan(&existing)

		var rowCount int64
		if err := tx.Raw(`SELECT COUNT(*) FROM ps_jalur WHERE idps = ? AND pilihan = ?`, p.IDPS, targetChoice).Scan(&rowCount).Error; err != nil {
			return err
		}

		if rowCount == 0 {
			return tx.Exec(`
				INSERT INTO ps_jalur (idps, idjalur, idsekolah, pilihan, status_spmb, metatime)
				VALUES (?, ?, ?, ?, 0, NOW())
			`, p.IDPS, p.IDJalur, schoolID, targetChoice).Error
		}

		if existing.StatusSPMB != 0 {
			return fmt.Errorf("pilihan sekolah %d sudah diproses", targetChoice)
		}

		// Pastikan idsekolah terset (misal data lama / belum sync)
		if existing.IDSekolah == 0 && schoolID > 0 {
			if err := tx.Exec(`
				UPDATE ps_jalur
				SET idsekolah = ?, idjalur = ?
				WHERE idps = ? AND pilihan = ? AND status_spmb = 0
			`, schoolID, p.IDJalur, p.IDPS, targetChoice).Error; err != nil {
				return err
			}
		}
		return nil
	}

	isQuotaFullErr := func(err error) bool {
		if err == nil {
			return false
		}
		msg := strings.ToLower(err.Error())
		return strings.Contains(msg, "penuh") || strings.Contains(msg, "gagal update kuota")
	}

	enablePilihan3 := true
	var sysSettings models.SystemSetting
	if err := tx.First(&sysSettings).Error; err == nil {
		enablePilihan3 = sysSettings.EnablePilihan3
	}

	switch action {
	case "accept":
		choicesToTry := []int{choice}
		switch choice {
		case 1:
			if p.IDSekolah2 > 0 {
				choicesToTry = append(choicesToTry, 2)
			}
			choicesToTry = append(choicesToTry, 3)
		case 2:
			choicesToTry = append(choicesToTry, 3)
		}

		var lastErr error
		for _, targetChoice := range choicesToTry {
			if targetChoice == 3 && !enablePilihan3 {
				lastErr = fmt.Errorf("pilihan 3 tidak diaktifkan")
				continue
			}

			schoolID, errSchool := getSchoolIDForChoice(targetChoice)
			if errSchool != nil {
				return errSchool
			}
			if targetChoice == 3 && schoolID == 0 && enablePilihan3 {
				excludeIDs := []int{}
				if p.IDSekolah1 > 0 {
					excludeIDs = append(excludeIDs, p.IDSekolah1)
				}
				if p.IDSekolah2 > 0 {
					excludeIDs = append(excludeIDs, p.IDSekolah2)
				}
				newSchoolID, assignErr := s.assignSystemChoiceForParticipant(ctx, tx, pesertaID, excludeIDs)
				if assignErr != nil {
					return fmt.Errorf("gagal membentuk pilihan 3 sistem: %w", assignErr)
				}
				schoolID = newSchoolID
			}

			if schoolID == 0 {
				lastErr = fmt.Errorf("sekolah pilihan %d belum tersedia", targetChoice)
				continue
			}

			if err := ensureChoiceRow(targetChoice, schoolID); err != nil {
				return err
			}

			// Workflow sekolah: tahap 2/3 (pilihan 2/3) hanya boleh diproses setelah tahap 1 selesai
			// untuk jenjang peserta ini di sekolah target.
			if targetChoice >= 2 {
				var pendingChoice1Count int64
				if err := tx.Raw(`
			SELECT COUNT(*)
			FROM ps_spmb p1
			INNER JOIN auth_users u1 ON u1.id = p1.idps
			WHERE p1.idsekolah1 = ?
			  AND UPPER(u1.jenjang) = UPPER(?)
			  AND p1.self_konfirmation = 1
			  AND p1.complete_berkas = 1
			  AND (
				p1.status_berkas IS NULL
				OR p1.status_berkas = ''
				OR UPPER(p1.status_berkas) NOT IN ('TERVERIFIKASI', 'DITERIMA', 'DITOLAK', 'APPROVED', 'REJECTED')
			  )
		`, schoolID, p.Jenjang).Scan(&pendingChoice1Count).Error; err != nil {
					return err
				}
				if pendingChoice1Count > 0 {
					return fmt.Errorf("penetapan tahap %d belum dapat dilakukan: masih ada %d peserta tahap 1 (pilihan 1) jenjang %s yang menunggu diproses", targetChoice, pendingChoice1Count, p.Jenjang)
				}
			}

			if _, err := s.sekolahRepo.AtomicDecrementPathQuota(ctx, schoolID, p.IDJalur); err != nil {
				lastErr = fmt.Errorf("kuota sekolah pilihan %d sudah penuh: %w", targetChoice, err)
				if isQuotaFullErr(err) {
					continue
				}
				return lastErr
			}

			if err := tx.Exec(`UPDATE ps_jalur SET status_spmb = 2, metatime = NOW() WHERE idps = ?`, p.IDPS).Error; err != nil {
				return err
			}
			if err := tx.Exec(`
				UPDATE ps_jalur
				SET status_spmb = 1, idjalur = ?, metatime = NOW()
				WHERE idps = ? AND pilihan = ? AND idsekolah = ?
			`, p.IDJalur, p.IDPS, targetChoice, schoolID).Error; err != nil {
				return err
			}

			finalNote := catatan
			if targetChoice != choice {
				prefix := fmt.Sprintf("Kuota pilihan %d penuh. Peserta dialihkan ke pilihan %d. ", choice, targetChoice)
				finalNote = strings.TrimSpace(prefix + catatan)
			}

			if err := tx.Exec(`
				UPDATE ps_spmb
				SET status_berkas = 'DITERIMA',
					catatan_berkas = ?,
					verified_by_id = ?,
					updated_at = NOW(),
					version = version + 1
				WHERE id = ?
			`, finalNote, adminID, pesertaID).Error; err != nil {
				return err
			}
			return nil
		}

		if lastErr != nil {
			return lastErr
		}
		return fmt.Errorf("gagal memproses pilihan sekolah")

	case "reject":
		if catatan == "" {
			return fmt.Errorf("catatan penolakan wajib diisi")
		}
		schoolID, errSchool := getSchoolIDForChoice(choice)
		if errSchool != nil {
			return errSchool
		}
		if schoolID == 0 {
			return fmt.Errorf("sekolah pilihan %d belum tersedia", choice)
		}
		if err := tx.Exec(`
			UPDATE ps_jalur
			SET status_spmb = 2, metatime = NOW()
			WHERE idps = ? AND pilihan = ? AND idsekolah = ?
		`, p.IDPS, choice, schoolID).Error; err != nil {
			return err
		}

		var activeCount int64
		if err := tx.Raw(`
			SELECT COUNT(*)
			FROM ps_jalur
			WHERE idps = ? AND status_spmb = 0
		`, p.IDPS).Scan(&activeCount).Error; err != nil {
			return err
		}

		status := "PENDING"
		note := catatan
		if activeCount == 0 {
			excludeIDs := []int{}
			rows, err := tx.Raw(`SELECT DISTINCT idsekolah FROM ps_jalur WHERE idps = ? AND idsekolah IS NOT NULL`, p.IDPS).Rows()
			if err == nil {
				defer rows.Close()
				for rows.Next() {
					var id int
					if scanErr := rows.Scan(&id); scanErr == nil && id > 0 {
						excludeIDs = append(excludeIDs, id)
					}
				}
			}
			newChoice, err := s.assignSystemChoiceForParticipant(ctx, tx, pesertaID, excludeIDs)
			if err != nil {
				return fmt.Errorf("gagal membentuk pilihan sistem: %w", err)
			}
			if newChoice == 0 {
				status = "DITOLAK"
				note = catatan + " Tidak ada pilihan sistem yang tersedia."
			} else {
				note = catatan + " Peserta dialihkan ke pilihan sistem internal."
			}
		}

		if err := tx.Exec(`
			UPDATE ps_spmb
			SET status_berkas = ?,
				catatan_berkas = ?,
				verified_by_id = ?,
				updated_at = NOW(),
				version = version + 1
			WHERE id = ?
		`, status, note, adminID, pesertaID).Error; err != nil {
			return err
		}
		return nil

	default:
		return fmt.Errorf("aksi pilihan sekolah tidak valid")
	}
}

// SetAdminAuthService sets the admin auth service
func (s *AdminSuperService) SetAdminAuthService(svc *AdminAuthService) {
	s.adminAuthService = svc
}

// GetAllAdmins retrieves all admin users
func (s *AdminSuperService) GetAllAdmins(ctx context.Context) ([]models.AdminUser, error) {
	var admins []models.AdminUser

	err := s.db.WithContext(ctx).
		Order("role, created_at DESC").
		Find(&admins).Error
	if err != nil {
		return nil, fmt.Errorf("failed to query admins: %w", err)
	}

	return admins, nil
}

// GetAdminByID retrieves admin by ID
func (s *AdminSuperService) GetAdminByID(ctx context.Context, id int) (*models.AdminUser, error) {
	return s.adminAuthService.GetAdminByID(ctx, id)
}

// CreateAdmin creates new admin user
func (s *AdminSuperService) CreateAdmin(ctx context.Context, req *models.CreateAdminRequest) error {
	return s.adminAuthService.CreateAdmin(ctx, req)
}

// UpdateAdmin updates existing admin
func (s *AdminSuperService) UpdateAdmin(ctx context.Context, id int, req *models.UpdateAdminRequest) error {
	updates := map[string]interface{}{}

	if req.Email != "" {
		// Check if email used by other admin
		var count int64
		s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("email = ? AND id != ?", req.Email, id).Count(&count)
		if count > 0 {
			return errors.New("email sudah digunakan admin lain")
		}
		updates["email"] = req.Email
	}

	if req.FullName != "" {
		updates["full_name"] = req.FullName
	}

	if req.Phone != "" {
		req.Phone = normalizePhoneNumber(req.Phone)
		// Check if phone used by other admin
		var count int64
		s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("phone = ? AND id != ?", req.Phone, id).Count(&count)
		if count > 0 {
			return errors.New("nomor HP sudah digunakan admin lain")
		}
		updates["phone"] = req.Phone
	}

	if req.IsActive != nil {
		updates["is_active"] = *req.IsActive
	}

	if req.SekolahID != nil {
		updates["sekolah_id"] = req.SekolahID
	}

	if len(updates) == 0 {
		return fmt.Errorf("no fields to update")
	}

	updates["updated_at"] = time.Now()

	result := s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("id = ?", id).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("failed to update admin: %w", result.Error)
	}

	if result.RowsAffected == 0 {
		return fmt.Errorf("admin not found")
	}

	return nil
}

// DeleteAdmin deletes admin user
func (s *AdminSuperService) DeleteAdmin(ctx context.Context, id int) error {
	result := s.db.WithContext(ctx).Delete(&models.AdminUser{}, id)
	if result.Error != nil {
		return fmt.Errorf("failed to delete admin: %w", result.Error)
	}

	if result.RowsAffected == 0 {
		return fmt.Errorf("admin not found")
	}

	return nil
}

// ResetAdminPassword resets admin password
func (s *AdminSuperService) ResetAdminPassword(ctx context.Context, id int, newPassword string) error {
	hashedPassword, err := auth.HashPassword(newPassword)
	if err != nil {
		return fmt.Errorf("failed to hash password: %w", err)
	}

	result := s.db.WithContext(ctx).Model(&models.AdminUser{}).
		Where("id = ?", id).
		Updates(map[string]interface{}{
			"password_hash": string(hashedPassword),
			"updated_at":    time.Now(),
		})

	if result.Error != nil {
		return fmt.Errorf("failed to reset password: %w", result.Error)
	}

	if result.RowsAffected == 0 {
		return fmt.Errorf("admin not found")
	}

	return nil
}

// GetActivityLogs retrieves activity logs
func (s *AdminSuperService) GetActivityLogs(ctx context.Context, limit, offset int) ([]map[string]interface{}, error) {
	// For now, return empty - will implement proper audit logging later
	return []map[string]interface{}{}, nil
}

// GetSystemStats retrieves system statistics
func (s *AdminSuperService) GetSystemStats(ctx context.Context) (map[string]interface{}, error) {
	stats := make(map[string]interface{})

	// Count total admins
	var totalAdmins int64
	err := s.db.WithContext(ctx).Table("admin_users").Count(&totalAdmins).Error
	if err != nil {
		return nil, fmt.Errorf("failed to count admins: %w", err)
	}
	stats["total_admins"] = int(totalAdmins)

	// Count admins by role
	var adminSekolah, adminDinas, adminSuper int64
	s.db.WithContext(ctx).Table("admin_users").Where("role = ?", "sekolah").Count(&adminSekolah)
	s.db.WithContext(ctx).Table("admin_users").Where("role = ?", "dinas").Count(&adminDinas)
	s.db.WithContext(ctx).Table("admin_users").Where("role = ?", "superadmin").Count(&adminSuper)

	stats["admin_sekolah"] = int(adminSekolah)
	stats["admin_dinas"] = int(adminDinas)
	stats["admin_superadmin"] = int(adminSuper)

	// Count total sekolah
	var totalSekolahSD, totalSekolahSMP int64
	s.db.WithContext(ctx).Table("ms_sekolah").Where("jenjang = ?", "SD").Count(&totalSekolahSD)
	s.db.WithContext(ctx).Table("ms_sekolah").Where("jenjang = ?", "SMP").Count(&totalSekolahSMP)

	stats["total_sekolah_sd"] = int(totalSekolahSD)
	stats["total_sekolah_smp"] = int(totalSekolahSMP)

	// Count total peserta
	var totalPesertaSD, totalPesertaSMP int64
	s.db.WithContext(ctx).Raw(`
		SELECT COUNT(DISTINCT p.id) FROM ps_spmb p
		JOIN auth_users u ON p.idps = u.id
		WHERE u.jenjang = 'SD'
	`).Scan(&totalPesertaSD)

	s.db.WithContext(ctx).Raw(`
		SELECT COUNT(DISTINCT p.id) FROM ps_spmb p
		JOIN auth_users u ON p.idps = u.id
		WHERE u.jenjang = 'SMP'
	`).Scan(&totalPesertaSMP)

	stats["total_peserta_sd"] = int(totalPesertaSD)
	stats["total_peserta_smp"] = int(totalPesertaSMP)

	// Calculate Daya Tampung
	var totalDayaTampungSD, totalDayaTampungSMP int64
	s.db.WithContext(ctx).Table("ms_sekolah").Where("jenjang = ?", "SD").Select("COALESCE(SUM(total_quota), 0)").Row().Scan(&totalDayaTampungSD)
	s.db.WithContext(ctx).Table("ms_sekolah").Where("jenjang = ?", "SMP").Select("COALESCE(SUM(total_quota), 0)").Row().Scan(&totalDayaTampungSMP)

	stats["daya_tampung_sd"] = int(totalDayaTampungSD)
	stats["daya_tampung_smp"] = int(totalDayaTampungSMP)

	// Calculate Diterima (untuk dihitung sebagai Sisa)
	var diterimaSD, diterimaSMP int64
	s.db.WithContext(ctx).Raw(`
		SELECT COUNT(DISTINCT p.id) FROM ps_spmb p
		JOIN auth_users u ON p.idps = u.id
		WHERE u.jenjang = ? AND p.status_berkas = 'DITERIMA'
	`, "SD").Scan(&diterimaSD)

	s.db.WithContext(ctx).Raw(`
		SELECT COUNT(DISTINCT p.id) FROM ps_spmb p
		JOIN auth_users u ON p.idps = u.id
		WHERE u.jenjang = ? AND p.status_berkas = 'DITERIMA'
	`, "SMP").Scan(&diterimaSMP)

	stats["sisa_daya_tampung_sd"] = int(totalDayaTampungSD - diterimaSD)
	stats["sisa_daya_tampung_smp"] = int(totalDayaTampungSMP - diterimaSMP)
	stats["diterima_sd"] = int(diterimaSD)
	stats["diterima_smp"] = int(diterimaSMP)

	return stats, nil
}

// GetSekolahDetail retrieves sekolah detail with admins
func (s *AdminSuperService) GetSekolahDetail(ctx context.Context, sekolahID int) (*models.SekolahDetailAdmin, error) {
	var sekolah models.Sekolah

	// Get sekolah info
	err := s.db.WithContext(ctx).Table("ms_sekolah").
		Select("ms_sekolah.*, ms_kelurahan.nama_kecamatan as kecamatan").
		Joins("LEFT JOIN ms_kelurahan ON ms_sekolah.idkelurahan = ms_kelurahan.idkelurahan").
		Where("ms_sekolah.id = ?", sekolahID).First(&sekolah).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get sekolah: %w", err)
	}

	// Map to SekolahDetailAdmin
	detail := &models.SekolahDetailAdmin{
		ID:               sekolah.ID,
		NamaSekolah:      sekolah.NamaSekolah,
		Jenjang:          sekolah.Jenjang,
		NPSN:             sekolah.NPSN,
		Lat:              sekolah.Lat,
		Long:             sekolah.Long,
		TotalQuota:       sekolah.TotalQuota,
		QuotaZonasi:      sekolah.QuotaZonasi,
		QuotaAfirmasi:    sekolah.QuotaAfirmasi,
		QuotaPerpindahan: sekolah.QuotaPerpindahan,
		QuotaPrestasi:    sekolah.QuotaPrestasi,
		Kecamatan:        sekolah.Kecamatan,
		Status:           sekolah.Status,
	}

	// Fetch path quotas
	var pathQuotas []models.SekolahPathQuota
	s.db.WithContext(ctx).Table("ms_sekolah_kuota").
		Select("ms_sekolah_kuota.idjalur, ms_jalurspmb.nama_jalur, ms_sekolah_kuota.kuota, ms_sekolah_kuota.terisi").
		Joins("JOIN ms_jalurspmb ON ms_jalurspmb.idjalur = ms_sekolah_kuota.idjalur").
		Where("ms_sekolah_kuota.idsekolah = ?", sekolahID).
		Scan(&pathQuotas)

	detail.JalurQuotas = pathQuotas

	if sekolah.Alamat != nil {
		detail.Alamat = *sekolah.Alamat
	}
	if sekolah.NoTelp != nil {
		detail.NoTelp = *sekolah.NoTelp
	}
	if sekolah.Website != nil {
		detail.Website = *sekolah.Website
	}

	// Initialize photos as empty array
	detail.Photos = []string{}
	// detail.Photos = []string{"https://placehold.co/600x400"} // Test placeholder

	if sekolah.Photos != nil && *sekolah.Photos != "" {
		// Parse photos JSON string to array
		var photos []string
		if err := json.Unmarshal([]byte(*sekolah.Photos), &photos); err == nil {
			detail.Photos = photos
		}
	}

	// Get statistics - simplified to avoid errors
	var stats struct {
		TotalPendaftar int64
		Pending        int64
		Diterima       int64
		Ditolak        int64
	}

	// Try to get stats, but don't fail if query fails
	_ = s.db.WithContext(ctx).Raw(`
		SELECT
			COUNT(DISTINCT p.id) as total_pendaftar,
			COUNT(DISTINCT CASE WHEN p.status_berkas IS NULL OR p.status_berkas = '' OR UPPER(p.status_berkas) = 'PENDING' THEN p.id END) as pending,
			COUNT(DISTINCT CASE WHEN UPPER(p.status_berkas) = 'DITERIMA' OR UPPER(p.status_berkas) = 'APPROVED' THEN p.id END) as diterima,
			COUNT(DISTINCT CASE WHEN UPPER(p.status_berkas) = 'DITOLAK' OR UPPER(p.status_berkas) = 'REJECTED' THEN p.id END) as ditolak
		FROM ps_spmb p
		WHERE (p.idsekolah1 = ? OR p.idsekolah2 = ?) AND p.self_konfirmation = true
	`, sekolahID, sekolahID).Scan(&stats).Error

	detail.TotalPendaftar = int(stats.TotalPendaftar)
	detail.Pending = int(stats.Pending)
	detail.Diterima = int(stats.Diterima)
	detail.Ditolak = int(stats.Ditolak)

	// Get admin sekolah users
	var admins []models.AdminUser
	_ = s.db.WithContext(ctx).Where("sekolah_id = ? AND role = ?", sekolahID, "sekolah").Find(&admins).Error
	detail.Admins = admins

	return detail, nil
}

// CreateSekolah creates new sekolah
func (s *AdminSuperService) CreateSekolah(ctx context.Context, req *models.CreateSekolahRequest) (*models.Sekolah, error) {
	// Check if already exists
	var existing int64
	s.db.WithContext(ctx).Model(&models.Sekolah{}).Where("LOWER(nama_sekolah) = LOWER(?) AND jenjang = ?", req.Nama, req.Jenjang).Count(&existing)
	if existing > 0 {
		return nil, fmt.Errorf("sekolah dengan nama '%s' sudah terdaftar", req.Nama)
	}

	// Generate a unique NPSN if not provided
	npsn := req.NPSN
	if npsn == "" {
		npsn = fmt.Sprintf("99%010d", time.Now().UnixNano()%10000000000)
	}

	// Create new sekolah object
	sekolah := models.Sekolah{
		ID:               s.getNextID(ctx, "ms_sekolah", "id"),
		NPSN:             npsn,
		NamaSekolah:      req.Nama,
		Jenjang:          req.Jenjang,
		Status:           1,
		TotalQuota:       req.TotalQuota,
		QuotaZonasi:      req.QuotaZonasi,
		QuotaAfirmasi:    req.QuotaAfirmasi,
		QuotaPerpindahan: req.QuotaPerpindahan,
		QuotaPrestasi:    req.QuotaPrestasi,
	}

	if req.Alamat != "" {
		sekolah.Alamat = &req.Alamat

		// Auto detect IDKelurahan from Alamat
		addrLower := strings.ToLower(req.Alamat)
		// Fix common maps synonym: Sungai Beduk -> Sei Beduk
		addrLower = strings.ReplaceAll(addrLower, "sungai beduk", "sei beduk")

		var kels []struct {
			ID            int    `gorm:"column:id"`
			NamaKecamatan string `gorm:"column:nama_kecamatan"`
		}
		s.db.WithContext(ctx).Table("ms_kelurahan").Select("id, nama_kecamatan").Scan(&kels)

		// Match longest names first to avoid partial matches
		sort.Slice(kels, func(i, j int) bool {
			return len(kels[i].NamaKecamatan) > len(kels[j].NamaKecamatan)
		})

		for _, k := range kels {
			if k.NamaKecamatan == "" {
				continue
			}
			kecLower := strings.ToLower(k.NamaKecamatan)
			if strings.Contains(addrLower, kecLower) {
				val := k.ID
				sekolah.IDKelurahan = &val
				fmt.Printf("DEBUG: Detected Kecamatan '%s' (ID: %d) from Create Alamat\n", k.NamaKecamatan, k.ID)
				break
			}
		}
	}

	fmt.Printf("DEBUG: Creating Sekolah ID=%d, Name='%s', TotalQuota=%d\n", sekolah.ID, sekolah.NamaSekolah, sekolah.TotalQuota)
	fmt.Printf("DEBUG: Raw Req TotalQuota=%d, Zonasi=%d, Afirmasi=%d\n", req.TotalQuota, req.QuotaZonasi, req.QuotaAfirmasi)

	if req.Lat != nil {
		sekolah.Lat = req.Lat
	}

	if req.Long != nil {
		sekolah.Long = req.Long
	}

	if req.NoTelp != "" {
		sekolah.NoTelp = &req.NoTelp
	}

	if req.Website != "" {
		sekolah.Website = &req.Website
	}

	if len(req.Photos) > 0 {
		photosJSON, err := json.Marshal(req.Photos)
		if err == nil {
			photosStr := string(photosJSON)
			sekolah.Photos = &photosStr
		}
	}

	err := s.db.WithContext(ctx).Create(&sekolah).Error
	if err != nil {
		return nil, fmt.Errorf("failed to create sekolah: %w", err)
	}

	// Trigger sync for new school
	s.SyncSchoolQuotas(ctx, sekolah.ID)

	// Broadcast realtime update
	ws.GetHub().Broadcast("SCHOOL_CREATED", sekolah)

	return &sekolah, nil
}
func (s *AdminSuperService) UpdateSekolah(ctx context.Context, id int, req *models.UpdateSekolahRequest) error {
	updates := map[string]interface{}{}

	if req.Nama != "" {
		updates["nama_sekolah"] = req.Nama
	}
	if req.NPSN != "" {
		updates["npsn"] = req.NPSN
	}

	if req.Jenjang != "" {
		updates["jenjang"] = req.Jenjang
	}
	if req.TotalQuota != nil {
		updates["total_quota"] = *req.TotalQuota
	}
	if req.QuotaZonasi != nil {
		updates["quota_zonasi"] = *req.QuotaZonasi
	}
	if req.QuotaAfirmasi != nil {
		updates["quota_afirmasi"] = *req.QuotaAfirmasi
	}
	if req.QuotaPerpindahan != nil {
		updates["quota_perpindahan"] = *req.QuotaPerpindahan
	}
	if req.QuotaPrestasi != nil {
		updates["quota_prestasi"] = *req.QuotaPrestasi
	}
	if req.Alamat != "" {
		updates["alamat"] = req.Alamat

		// Improve kecamatan detection
		addrLower := strings.ToLower(req.Alamat)
		// Fix common maps synonym: Sungai Beduk -> Sei Beduk
		addrLower = strings.ReplaceAll(addrLower, "sungai beduk", "sei beduk")

		var kels []struct {
			ID            int    `gorm:"column:id"`
			NamaKecamatan string `gorm:"column:nama_kecamatan"`
		}
		s.db.WithContext(ctx).Table("ms_kelurahan").Select("id, nama_kecamatan").Scan(&kels)

		// Match longest names first to avoid "Batam" matching "Batam Kota" incorrectly
		sort.Slice(kels, func(i, j int) bool {
			return len(kels[i].NamaKecamatan) > len(kels[j].NamaKecamatan)
		})

		for _, k := range kels {
			if k.NamaKecamatan == "" {
				continue
			}
			kecLower := strings.ToLower(k.NamaKecamatan)
			// Look for word match or "Kec." prefix
			if strings.Contains(addrLower, kecLower) {
				updates["idkelurahan"] = k.ID
				fmt.Printf("DEBUG: Detected Kecamatan '%s' (ID: %d) during Update\n", k.NamaKecamatan, k.ID)
				break
			}
		}
	}
	if req.Lat != nil {
		updates["lat"] = req.Lat
	}
	if req.Long != nil {
		updates["long"] = req.Long
	}
	if req.NoTelp != "" {
		updates["no_telp"] = req.NoTelp
	}
	if req.Website != "" {
		updates["website"] = req.Website
	}
	if len(req.Photos) > 0 {
		photosJSON, err := json.Marshal(req.Photos)
		if err == nil {
			updates["photos"] = string(photosJSON)
		}
	}
	if req.IsActive != nil {
		updates["status"] = boolToInt(*req.IsActive)
	}

	updates["updated_at"] = time.Now()

	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Table("ms_sekolah").Where("id = ?", id).Updates(updates).Error; err != nil {
			return err
		}

		// Update dynamic quotas if provided
		if len(req.JalurQuotas) > 0 {
			for _, jq := range req.JalurQuotas {
				if err := tx.Exec(`
					UPDATE ms_sekolah_kuota
					SET kuota = ?, updated_at = NOW()
					WHERE idsekolah = ? AND idjalur = ?
				`, jq.Kuota, id, jq.IDJalur).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		return fmt.Errorf("failed to update sekolah: %w", err)
	}

	// Trigger sync if quota changed
	if req.TotalQuota != nil {
		s.SyncSchoolQuotas(ctx, id)
	}

	// Broadcast realtime update
	ws.GetHub().Broadcast("SCHOOL_UPDATED", map[string]interface{}{"id": id})

	return nil
}

// SyncSchoolQuotas syncs and calculates per-path quotas for a school based on its total capacity and master data
func (s *AdminSuperService) SyncSchoolQuotas(ctx context.Context, sekolahID int) error {
	var sekolah models.Sekolah
	if err := s.db.WithContext(ctx).First(&sekolah, sekolahID).Error; err != nil {
		return err
	}

	var jalurs []models.JalurSPMB
	if err := s.db.WithContext(ctx).Where("jenjang = ?", sekolah.Jenjang).Find(&jalurs).Error; err != nil {
		return err
	}

	// Calculate and Update
	var zonasiTotal, afirmasiTotal, perpindahanTotal, prestasiTotal int
	for _, j := range jalurs {
		calculatedQuota := (sekolah.TotalQuota * j.Kuota) / 100

		// Accumulate for ms_sekolah table
		jName := strings.ToLower(j.NamaJalur)
		if strings.Contains(jName, "zonasi") || strings.Contains(jName, "domisili") {
			zonasiTotal += calculatedQuota
		} else if strings.Contains(jName, "afirmasi") {
			afirmasiTotal += calculatedQuota
		} else if strings.Contains(jName, "perpindahan") || strings.Contains(jName, "mutasi") {
			perpindahanTotal += calculatedQuota
		} else if strings.Contains(jName, "prestasi") {
			prestasiTotal += calculatedQuota
		}

		// Update or Create ms_sekolah_kuota
		var sk models.SekolahKuota
		err := s.db.WithContext(ctx).Where("idsekolah = ? AND idjalur = ?", sekolahID, j.ID).First(&sk).Error
		switch err {
		case gorm.ErrRecordNotFound:
			sk = models.SekolahKuota{
				IDSekolah: sekolahID,
				IDJalur:   int(j.ID),
				Kuota:     calculatedQuota,
			}
			s.db.WithContext(ctx).Create(&sk)
		case nil:
			s.db.WithContext(ctx).Model(&sk).Update("kuota", calculatedQuota)
		}
	}

	// Update the main school table with aggregate quotas
	err := s.db.WithContext(ctx).Table("ms_sekolah").Where("id = ?", sekolahID).Updates(map[string]interface{}{
		"quota_zonasi":      zonasiTotal,
		"quota_afirmasi":    afirmasiTotal,
		"quota_perpindahan": perpindahanTotal,
		"quota_prestasi":    prestasiTotal,
		"updated_at":        time.Now(),
	}).Error

	return err
}

func boolToInt(b bool) int {
	if b {
		return 1
	}
	return 0
}

// DeleteSekolah deletes sekolah
func (s *AdminSuperService) DeleteSekolah(ctx context.Context, id int) error {
	err := s.db.WithContext(ctx).Delete(&models.Sekolah{}, id).Error
	if err != nil {
		return fmt.Errorf("failed to delete sekolah: %w", err)
	}
	return nil
}

// ResetPesertaPassword resets participant account password by peserta ID.
func (s *AdminSuperService) ResetPesertaPassword(ctx context.Context, pesertaID int, newPassword string) error {
	if strings.TrimSpace(newPassword) == "" {
		return errors.New("password baru wajib diisi")
	}

	var participant struct {
		IDPS int32 `gorm:"column:idps"`
	}
	if err := s.db.WithContext(ctx).
		Table("ps_spmb").
		Select("idps").
		Where("id = ?", pesertaID).
		Scan(&participant).Error; err != nil {
		return fmt.Errorf("gagal mencari peserta: %w", err)
	}

	if participant.IDPS == 0 {
		return ErrPesertaNotFound
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("failed to hash password: %w", err)
	}

	result := s.db.WithContext(ctx).Model(&models.User{}).
		Where("id = ?", participant.IDPS).
		Updates(map[string]interface{}{
			"password":   string(hashedPassword),
			"updated_at": time.Now(),
			"version":    gorm.Expr("version + 1"),
		})
	if result.Error != nil {
		return fmt.Errorf("failed to reset participant password: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return ErrPesertaNotFound
	}
	return nil
}

// GetSekolahImpact checks impact of deactivating a school
func (s *AdminSuperService) GetSekolahImpact(ctx context.Context, id int) (map[string]int64, error) {
	var pending, verified int64

	// Check pending applicants (status_berkas IS NULL)
	if err := s.db.WithContext(ctx).Table("ps_spmb").
		Where("(idsekolah1 = ? OR idsekolah2 = ?) AND status_berkas IS NULL", id, id).
		Count(&pending).Error; err != nil {
		return nil, fmt.Errorf("failed to count pending applicants: %w", err)
	}

	// Check verified/accepted applicants (status_berkas = 'DITERIMA')
	if err := s.db.WithContext(ctx).Table("ps_spmb").
		Where("(idsekolah1 = ? OR idsekolah2 = ?) AND status_berkas = 'DITERIMA'", id, id).
		Count(&verified).Error; err != nil {
		return nil, fmt.Errorf("failed to count verified applicants: %w", err)
	}

	return map[string]int64{
		"pending":  pending,
		"verified": verified,
		"total":    pending + verified,
	}, nil
}

// GetAllSekolah retrieves all sekolah, optionally filtered by jenjang
func (s *AdminSuperService) GetAllSekolah(ctx context.Context, jenjang string) ([]models.Sekolah, error) {
	var sekolahs []models.Sekolah

	// Gunakan query yang lebih spesifik untuk menghindari ambiguity
	query := s.db.WithContext(ctx).Table("ms_sekolah").
		Select("ms_sekolah.*, ms_kelurahan.nama_kecamatan as kecamatan").
		Joins("LEFT JOIN ms_kelurahan ON ms_sekolah.idkelurahan = ms_kelurahan.idkelurahan")

	// Filter jenjang hanya jika nilainya spesifik "SD" atau "SMP" (Case-Insensitive)
	j := strings.ToUpper(jenjang)
	if j == "SD" || j == "SMP" {
		query = query.Where("ms_sekolah.jenjang = ?", j)
	}

	// Pastikan urutan rapi berdasarkan nama
	err := query.Order("ms_sekolah.nama_sekolah ASC").Find(&sekolahs).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get sekolahs: %w", err)
	}

	return sekolahs, nil
}

// UpdateSystemSettings updates system-wide settings using a partial update (map)
func (s *AdminSuperService) UpdateSystemSettings(ctx context.Context, updates map[string]interface{}) error {
	var setting models.SystemSetting

	// Ensure table is up to date
	if err := s.db.WithContext(ctx).AutoMigrate(&models.SystemSetting{}); err != nil {
		return fmt.Errorf("gagal migrasi settings: %w", err)
	}

	err := s.db.WithContext(ctx).First(&setting).Error
	if err != nil {
		// If no record exists, create one with provided updates
		setting = models.SystemSetting{}
		if err := s.db.WithContext(ctx).Create(&setting).Error; err != nil {
			return err
		}
	}

	oldState := setting.AnnouncementOpen
	err = s.db.WithContext(ctx).Model(&setting).Updates(updates).Error

	// If successfully updated and announcement_open changed to true
	if err == nil {
		if open, ok := updates["announcement_open"].(bool); ok && open && !oldState {
			go s.QueueMassBroadcast(context.Background())
		}
	}

	return err
}

// QueueMassBroadcast finds all accepted students and queues their WhatsApp notifications to be sent gradually
func (s *AdminSuperService) QueueMassBroadcast(ctx context.Context) {
	// Find all students whose application is 'DITERIMA' or 'TERVERIFIKASI'
	var pesertas []struct {
		IDps        int
		NamaLengkap string
		NoHP        string
		IDSekolah   int
		IDJalur     int
		NamaSekolah string
	}

	query := `
		SELECT
			p.idps, p.nama_lengkap, p.no_hp,
			COALESCE(j.idsekolah, p.idsekolah1) as idsekolah,
			COALESCE(j.idjalur, p.idjalur) as idjalur
		FROM ps_spmb p
		LEFT JOIN ps_jalur j ON j.idps = p.idps AND j.status_spmb = 1
		WHERE p.status_berkas IN ('DITERIMA', 'TERVERIFIKASI') AND p.no_hp IS NOT NULL AND p.no_hp != ''
	`
	if err := s.db.WithContext(ctx).Raw(query).Scan(&pesertas).Error; err != nil {
		fmt.Printf("[QueueMassBroadcast] Error querying accepted pesertas: %v\n", err)
		return
	}

	if len(pesertas) == 0 {
		return
	}

	// Prepare data for batch insert
	var queues []models.NotificationQueue
	for _, p := range pesertas {
		// Clean phone number (optional but good practice)
		if len(p.NoHP) < 5 {
			continue
		}

		sName := fmt.Sprintf("Sekolah #%d", p.IDSekolah)
		var sNameDB string
		s.db.WithContext(ctx).Table("ms_sekolah").Select("nama_sekolah").Where("id = ?", p.IDSekolah).Scan(&sNameDB)
		if sNameDB != "" {
			sName = sNameDB
		}

		waMsg := fmt.Sprintf("ðŸŽ‰ *PENGUMUMAN RESMI SPMB*\n\nSelamat! *%s* dinyatakan *Lulus* dan *DITERIMA* di *%s*.\n\nSilakan login ke portal resmi untuk mengunduh bukti kelulusan Pendaftaran Anda. Bukti tersebut wajib dibawa saat proses daftar ulang.\n\nTerima kasih.", p.NamaLengkap, sName)

		queues = append(queues, models.NotificationQueue{
			Target:  p.NoHP,
			Message: waMsg,
			Type:    "whatsapp",
			Status:  "pending",
		})
	}

	// Insert in batches of 100 to prevent locking
	if len(queues) > 0 {
		if err := s.db.WithContext(ctx).CreateInBatches(queues, 100).Error; err != nil {
			fmt.Printf("[QueueMassBroadcast] Error batch inserting to queue: %v\n", err)
		} else {
			fmt.Printf("[QueueMassBroadcast] Successfully queued %d mass broadcasts.\n", len(queues))
		}
	}
}

// UploadSystemLogo uploads a logo to MinIO and returns the URL
func (s *AdminSuperService) UploadSystemLogo(ctx context.Context, logoType string, file multipart.File, fileHeader *multipart.FileHeader) (string, error) {
	if s.minioClient == nil {
		return "", fmt.Errorf("storage service not available")
	}

	// 1. Generate object name
	// Use 0 as userID for system assets
	objectName := fmt.Sprintf("system/logos/%s_%d%s", logoType, time.Now().Unix(), filepath.Ext(fileHeader.Filename))

	// 2. Upload to MinIO
	contentType := storage.GetContentType(fileHeader.Filename)
	url, err := s.minioClient.UploadFile(ctx, objectName, file, fileHeader.Size, contentType)
	if err != nil {
		return "", fmt.Errorf("failed to upload logo: %w", err)
	}

	return url, nil
}

// UploadSystemVideo uploads a video to MinIO and returns the URL
func (s *AdminSuperService) UploadSystemVideo(ctx context.Context, videoType string, file multipart.File, fileHeader *multipart.FileHeader) (string, error) {
	if s.minioClient == nil {
		return "", fmt.Errorf("storage service not available")
	}

	// 1. Generate object name
	objectName := fmt.Sprintf("system/videos/%s_%d%s", videoType, time.Now().Unix(), filepath.Ext(fileHeader.Filename))

	// 2. Upload to MinIO
	contentType := storage.GetContentType(fileHeader.Filename)
	url, err := s.minioClient.UploadFile(ctx, objectName, file, fileHeader.Size, contentType)
	if err != nil {
		return "", fmt.Errorf("failed to upload video: %w", err)
	}

	return url, nil
}

// UploadCMSMedia uploads a file for any CMS module (image/video/document)
func (s *AdminSuperService) UploadCMSMedia(ctx context.Context, module string, mediaType string, file multipart.File, fileHeader *multipart.FileHeader) (string, error) {
	if s.minioClient == nil {
		return "", fmt.Errorf("storage service not available")
	}

	// 1. Generate folder path based on module and type
	folder := fmt.Sprintf("cms/%s", module)
	switch mediaType {
	case "video":
		folder = fmt.Sprintf("cms/%s/videos", module)
	case "image":
		folder = fmt.Sprintf("cms/%s/images", module)
	case "document", "file":
		folder = fmt.Sprintf("cms/%s/documents", module)
	}

	objectName := fmt.Sprintf("%s/%d%s", folder, time.Now().Unix(), filepath.Ext(fileHeader.Filename))

	// 2. Upload to MinIO
	contentType := storage.GetContentType(fileHeader.Filename)
	url, err := s.minioClient.UploadFile(ctx, objectName, file, fileHeader.Size, contentType)
	if err != nil {
		return "", fmt.Errorf("failed to upload media: %w", err)
	}

	return url, nil
}

// GetAuditLogs retrieves audit logs with pagination
func (s *AdminSuperService) GetAuditLogs(ctx context.Context, page int, filter string) ([]models.AuditLog, int64, error) {
	var logs []models.AuditLog
	var total int64

	limit := 20
	offset := (page - 1) * limit

	query := s.db.WithContext(ctx).Model(&models.AuditLog{})

	if filter != "" {
		query = query.Where("action LIKE ? OR admin_username LIKE ? OR entity_type LIKE ?", "%"+filter+"%", "%"+filter+"%", "%"+filter+"%")
	}

	if err := query.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("failed to count logs: %w", err)
	}

	if err := query.Order("created_at DESC").Limit(limit).Offset(offset).Find(&logs).Error; err != nil {
		return nil, 0, fmt.Errorf("failed to get logs: %w", err)
	}

	return logs, total, nil
}

// BackupData structure to hold all tables data
type BackupData struct {
	Users      []models.User      `json:"users"`
	Peserta    []models.Peserta   `json:"peserta"`
	Sekolah    []models.Sekolah   `json:"sekolah"`
	Jalur      []models.Jalur     `json:"jalur"`
	AdminUsers []models.AdminUser `json:"admin_users"`
	AuditLogs  []models.AuditLog  `json:"audit_logs"`
	Timestamp  time.Time          `json:"timestamp"`
	Version    string             `json:"version"`
}

// CreateBackup creates database backup
func (s *AdminSuperService) CreateBackup(ctx context.Context) (*models.BackupInfo, error) {
	// Tables to backup in order
	tables := []string{
		"admin_users", "audit_logs", "auth_users",
		"ms_agama", "ms_jalurspmb", "ms_kelurahan", "ms_khusus", "ms_pekerjaan", "ms_pendidikan", "ms_sekolah", "ms_transport",
		"pengaduan", "ps_jalur", "ps_spmb",
	}

	var buffer bytes.Buffer
	buffer.WriteString("-- SPMB Database Backup\n")
	buffer.WriteString(fmt.Sprintf("-- Generated at: %s\n\n", time.Now().Format("2006-01-02 15:04:05")))
	buffer.WriteString("SET FOREIGN_KEY_CHECKS=0;\n\n")

	for _, table := range tables {
		// Get columns
		rows, err := s.db.WithContext(ctx).Raw(fmt.Sprintf("SHOW COLUMNS FROM %s", table)).Rows()
		if err != nil {
			// Skip if table doesn't exist
			continue
		}
		var columns []string
		for rows.Next() {
			var field, colType, null, key, colDefault, extra sql.NullString
			rows.Scan(&field, &colType, &null, &key, &colDefault, &extra)
			columns = append(columns, field.String)
		}
		rows.Close()

		// Get Data
		dataRows, err := s.db.WithContext(ctx).Raw(fmt.Sprintf("SELECT * FROM %s", table)).Rows()
		if err != nil {
			continue
		}

		// Prepare insert statements
		buffer.WriteString(fmt.Sprintf("-- Table: %s\n", table))
		// buffer.WriteString(fmt.Sprintf("TRUNCATE TABLE `%s`;\n", table)) // Removed to prevent data wipe

		for dataRows.Next() {
			values := make([]interface{}, len(columns))
			valuePtrs := make([]interface{}, len(columns))
			for i := range columns {
				valuePtrs[i] = &values[i]
			}

			dataRows.Scan(valuePtrs...)

			var valueStrings []string
			for _, v := range values {
				if v == nil {
					valueStrings = append(valueStrings, "NULL")
				} else {
					switch val := v.(type) {
					case []byte:
						valueStrings = append(valueStrings, fmt.Sprintf("'%s'", strings.ReplaceAll(string(val), "'", "\\'")))
					case string:
						valueStrings = append(valueStrings, fmt.Sprintf("'%s'", strings.ReplaceAll(val, "'", "\\'")))
					case time.Time:
						valueStrings = append(valueStrings, fmt.Sprintf("'%s'", val.Format("2006-01-02 15:04:05")))
					default:
						valueStrings = append(valueStrings, fmt.Sprintf("'%v'", val))
					}
				}
			}

			// Changed to INSERT IGNORE so existing data won't be replaced
			buffer.WriteString(fmt.Sprintf("INSERT IGNORE INTO `%s` VALUES (%s);\n", table, strings.Join(valueStrings, ", ")))
		}
		dataRows.Close()
		buffer.WriteString("\n")
	}

	buffer.WriteString("SET FOREIGN_KEY_CHECKS=1;\n")

	// Save to file
	if _, err := os.Stat("backups"); os.IsNotExist(err) {
		os.Mkdir("backups", 0755)
	}

	filename := fmt.Sprintf("backup_%s.sql", time.Now().Format("20060102_150405"))
	filepath := filepath.Join("backups", filename)

	if err := os.WriteFile(filepath, buffer.Bytes(), 0644); err != nil {
		return nil, fmt.Errorf("failed to write backup file: %w", err)
	}

	return &models.BackupInfo{
		Filename:  filename,
		CreatedAt: time.Now(),
		Size:      int64(buffer.Len()),
	}, nil
}

// GetBackups retrieves list of backups
func (s *AdminSuperService) GetBackups(ctx context.Context) ([]models.BackupInfo, error) {
	var backups []models.BackupInfo

	files, err := os.ReadDir("backups")
	if err != nil {
		if os.IsNotExist(err) {
			return []models.BackupInfo{}, nil
		}
		return nil, fmt.Errorf("failed to read backups dir: %w", err)
	}

	for _, file := range files {
		// Only list .sql files
		if !file.IsDir() && strings.HasPrefix(file.Name(), "backup_") && strings.HasSuffix(file.Name(), ".sql") {
			info, err := file.Info()
			if err != nil {
				continue
			}
			backups = append(backups, models.BackupInfo{
				Filename:  file.Name(),
				CreatedAt: info.ModTime(),
				Size:      info.Size(),
			})
		}
	}

	return backups, nil
}

// RestoreBackup restores database from backup
func (s *AdminSuperService) RestoreBackup(ctx context.Context, filename string) error {
	filepath := filepath.Join("backups", filename)
	data, err := os.ReadFile(filepath)
	if err != nil {
		return fmt.Errorf("failed to read backup file: %w", err)
	}

	// Basic SQL splitter (this is naive, robust implementation usually requires lexer)
	queries := strings.Split(string(data), ";\n")

	tx := s.db.WithContext(ctx).Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	// Disable FK Checks
	tx.Exec("SET FOREIGN_KEY_CHECKS=0;")

	for _, query := range queries {
		query = strings.TrimSpace(query)
		if query == "" || strings.HasPrefix(query, "--") {
			continue
		}

		if err := tx.Exec(query).Error; err != nil {
			tx.Rollback()
			return fmt.Errorf("failed to execute query: %s...: %w", query[:min(len(query), 50)], err)
		}
	}

	tx.Exec("SET FOREIGN_KEY_CHECKS=1;")

	if err := tx.Commit().Error; err != nil {
		return fmt.Errorf("failed to commit restore: %w", err)
	}

	return nil
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

// DeleteBackup deletes a backup file
func (s *AdminSuperService) DeleteBackup(ctx context.Context, filename string) error {
	filepath := filepath.Join("backups", filename)
	if err := os.Remove(filepath); err != nil {
		return fmt.Errorf("failed to delete backup file: %w", err)
	}
	return nil
}

// DownloadBackup returns file path for download
func (s *AdminSuperService) DownloadBackup(ctx context.Context, filename string) ([]byte, error) {
	filepath := filepath.Join("backups", filename)
	return os.ReadFile(filepath)
}

// GetHealth retrieves system health status
func (s *AdminSuperService) GetHealth(ctx context.Context) (*models.HealthStatus, error) {
	health := &models.HealthStatus{
		Status:    "healthy",
		Timestamp: time.Now().Format(time.RFC3339),
		Services: map[string]interface{}{
			"database": map[string]interface{}{
				"status":  "up",
				"latency": 5,
			},
			"redis": map[string]interface{}{
				"status":  "up",
				"latency": 2,
			},
			"storage": map[string]interface{}{
				"status": "up",
				"usage":  "45%",
			},
		},
	}

	// Get stats
	var totalUsers, totalPendaftar, totalSekolah int64
	s.db.WithContext(ctx).Table("auth_users").Count(&totalUsers)
	s.db.WithContext(ctx).Table("ps_spmb").Count(&totalPendaftar)
	s.db.WithContext(ctx).Table("ms_sekolah").Count(&totalSekolah)

	health.Stats = map[string]interface{}{
		"total_users":     int(totalUsers),
		"total_pendaftar": int(totalPendaftar),
		"total_sekolah":   int(totalSekolah),
		"active_sessions": 0,
	}

	return health, nil
}

// CreatePesertaRequest adalah request untuk membuat peserta oleh admin
type CreatePesertaRequest struct {
	NIK           string `json:"nik" binding:"required"`
	NISN          string `json:"nisn"`
	NamaLengkap   string `json:"nama_lengkap" binding:"required"`
	NamaPanggilan string `json:"nama_panggilan"`
	TanggalLahir  string `json:"tanggal_lahir" binding:"required"`
	JenisKelamin  string `json:"jenis_kelamin" binding:"required"`
	Jenjang       string `json:"jenjang" binding:"required"` // SD / SMP
	Phone         string `json:"phone" binding:"required"`
	Email         string `json:"email"`
	Password      string `json:"password" binding:"required"`
	Alamat        string `json:"alamat" binding:"required"`
}

// CreatePesertaByAdmin membuat peserta baru tanpa proses OTP
func (s *AdminSuperService) CreatePesertaByAdmin(ctx context.Context, req *CreatePesertaRequest) error {
	req.NIK = strings.TrimSpace(req.NIK)
	req.NISN = strings.TrimSpace(req.NISN)
	req.NamaLengkap = strings.TrimSpace(req.NamaLengkap)
	req.NamaPanggilan = strings.TrimSpace(req.NamaPanggilan)
	req.TanggalLahir = strings.TrimSpace(req.TanggalLahir)
	req.JenisKelamin = strings.TrimSpace(req.JenisKelamin)
	req.Jenjang = strings.TrimSpace(req.Jenjang)
	req.Phone = strings.TrimSpace(req.Phone)
	req.Email = strings.TrimSpace(req.Email)
	req.Alamat = strings.TrimSpace(req.Alamat)

	jenjang := strings.ToUpper(req.Jenjang)
	if jenjang != "SD" && jenjang != "SMP" {
		return fmt.Errorf("jenjang tidak valid (SD/SMP)")
	}
	req.Jenjang = jenjang

	jk := strings.ToUpper(req.JenisKelamin)
	if jk != "L" && jk != "P" {
		return fmt.Errorf("jenis kelamin tidak valid (L/P)")
	}
	req.JenisKelamin = jk

	if len(req.NIK) != 16 || !isAllDigits(req.NIK) {
		return fmt.Errorf("NIK harus 16 digit angka")
	}

	if jenjang == "SMP" {
		if req.NISN == "" {
			return fmt.Errorf("NISN wajib diisi untuk jenjang SMP")
		}
		if len(req.NISN) != 10 || !isAllDigits(req.NISN) {
			return fmt.Errorf("NISN harus 10 digit angka")
		}
	} else {
		// SD: NISN boleh kosong, tapi jika diisi tetap harus valid
		if req.NISN != "" && (len(req.NISN) != 10 || !isAllDigits(req.NISN)) {
			return fmt.Errorf("NISN harus 10 digit angka")
		}
	}

	if req.Alamat == "" {
		return fmt.Errorf("alamat wajib diisi")
	}

	// Validate tanggal lahir (expect YYYY-MM-DD)
	if _, err := time.Parse("2006-01-02", req.TanggalLahir); err != nil {
		return fmt.Errorf("tanggal_lahir tidak valid (format: YYYY-MM-DD)")
	}

	// Normalize phone
	if req.Phone != "" {
		req.Phone = normalizePhoneNumber(req.Phone)
	}
	if req.Phone == "" {
		return fmt.Errorf("nomor HP wajib diisi")
	}

	// Cek duplikasi NIK
	var nikCount int64
	s.db.WithContext(ctx).Table("auth_users").Where("nik = ?", req.NIK).Count(&nikCount)
	if nikCount > 0 {
		return fmt.Errorf("NIK sudah terdaftar")
	}

	// Cek duplikasi email jika diisi
	if req.Email != "" {
		var emailCount int64
		s.db.WithContext(ctx).Table("auth_users").Where("email = ?", req.Email).Count(&emailCount)
		if emailCount > 0 {
			return fmt.Errorf("email sudah terdaftar")
		}
	}

	// Cek duplikasi phone jika diisi
	if req.Phone != "" {
		var phoneCount int64
		s.db.WithContext(ctx).Table("auth_users").Where("phone = ?", req.Phone).Count(&phoneCount)
		if phoneCount > 0 {
			return fmt.Errorf("nomor HP sudah terdaftar")
		}
	}

	// Hash password
	hashedPw, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("gagal hash password: %w", err)
	}

	// Buat auth_users
	now := time.Now()
	var userID int64
	result := s.db.WithContext(ctx).Exec(`
		INSERT INTO auth_users (nik, email, phone, password, jenjang, active, otp_verified, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?)
	`, req.NIK, req.Email, req.Phone, string(hashedPw), req.Jenjang, now, now)
	if result.Error != nil {
		return fmt.Errorf("gagal buat akun: %w", result.Error)
	}

	// Ambil ID user baru
	s.db.WithContext(ctx).Raw("SELECT LAST_INSERT_ID()").Scan(&userID)

	// Generate nomor pendaftaran
	noPendaftaran := fmt.Sprintf("SPMB-%d-%s-%06d", now.Year(), req.Jenjang, userID)

	// Buat ps_spmb
	err = s.db.WithContext(ctx).Exec(`
		INSERT INTO ps_spmb (idps, nik, nisn, nama_lengkap, nama_panggilan, tanggal_lahir, jenis_kelamin,
			no_pendaftaran, alamat, status_berkas, complete_datadiri, complete_perwalian, complete_berkas,
			self_konfirmation, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 0, 0, 0, 0, ?, ?)
	`, userID, req.NIK, req.NISN, req.NamaLengkap, req.NamaPanggilan, req.TanggalLahir, req.JenisKelamin,
		noPendaftaran, req.Alamat, now, now).Error
	if err != nil {
		// Rollback: hapus auth_users jika ps_spmb gagal
		s.db.WithContext(ctx).Exec("DELETE FROM auth_users WHERE id = ?", userID)
		return fmt.Errorf("gagal buat data peserta: %w", err)
	}

	return nil
}

func isAllDigits(s string) bool {
	for _, r := range s {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}

// GetAllPeserta retrieves all peserta for super admin

func (s *AdminSuperService) GetAllPeserta(ctx context.Context, page, limit int, status string) ([]models.Peserta, error) {
	// Use raw SQL to query ps_spmb table directly
	var peserta []models.Peserta
	query := `
		SELECT
			p.id, p.idps, p.no_pendaftaran, p.nik, p.nama_lengkap, p.tempat_lahir,
			p.tanggal_lahir, p.jenis_kelamin, p.idagama, p.alamat, p.idkelurahan,
			k.nama_kecamatan as kecamatan, p.lat, p.` + "`long`" + `, p.nama_ayah, p.nik_ayah, p.pekerjaan_ayah, p.pendidikan_ayah,
			p.nama_ibu, p.nik_ibu, p.pekerjaan_ibu, p.pendidikan_ibu, p.kurang_mampu, p.khusus,
			p.complete_datadiri, p.complete_perwalian, p.complete_berkas,
			p.idsekolah1, p.idsekolah2, p.self_konfirmation, p.status_berkas,
			p.created_at, p.updated_at,
			COALESCE(ms_acc.nama_sekolah, '') as sekolah_diterima,
			COALESCE(mj_acc.nama_jalur, '') as jalur_diterima,
			CASE
				WHEN pj_acc.idsekolah = p.idsekolah1 THEN 1
				WHEN pj_acc.idsekolah = p.idsekolah2 THEN 2
				ELSE 0
			END as pilihan_diterima,
			COALESCE(s1.nama_sekolah, '') as nama_sekolah1,
			COALESCE(s2.nama_sekolah, '') as nama_sekolah2
		FROM ps_spmb p
		LEFT JOIN ms_kelurahan k ON p.idkelurahan = k.idkelurahan
		LEFT JOIN ps_jalur pj_acc ON pj_acc.idps = p.idps AND pj_acc.status_spmb = 1
		LEFT JOIN ms_sekolah ms_acc ON pj_acc.idsekolah = ms_acc.id
		LEFT JOIN ms_jalurspmb mj_acc ON pj_acc.idjalur = mj_acc.idjalur
		LEFT JOIN ms_sekolah s1 ON p.idsekolah1 = s1.id
		LEFT JOIN ms_sekolah s2 ON p.idsekolah2 = s2.id
	`

	if status != "" {
		query += " WHERE p.status_berkas = '" + status + "'"
	}

	query += " ORDER BY p.created_at DESC LIMIT ? OFFSET ?"
	offset := (page - 1) * limit

	err := s.db.WithContext(ctx).Raw(query, limit, offset).Scan(&peserta).Error
	if err != nil {
		return nil, fmt.Errorf("failed to query peserta: %w", err)
	}

	return peserta, nil
}

// GetPesertaDetailSuper retrieves peserta detail for super admin with full joins
func (s *AdminSuperService) GetPesertaDetailSuper(ctx context.Context, id int) (map[string]interface{}, error) {
	type DetailResult struct {
		ID                 int      `json:"id"`
		IDPS               int      `json:"idps" gorm:"column:idps"`
		NoPendaftaran      string   `json:"no_pendaftaran"`
		NIK                string   `json:"nik"`
		NamaLengkap        string   `json:"nama_lengkap"`
		NamaPanggilan      *string  `json:"nama_panggilan"`
		TempatLahir        *string  `json:"tempat_lahir"`
		TanggalLahir       string   `json:"tanggal_lahir"`
		JenisKelamin       string   `json:"jenis_kelamin"`
		IDAgama            int      `json:"idagama" gorm:"column:idagama"`
		Agama              *string  `json:"agama"`
		Alamat             *string  `json:"alamat"`
		IDKelurahan        *int     `json:"idkelurahan" gorm:"column:idkelurahan"`
		Kelurahan          *string  `json:"kelurahan"`
		Kecamatan          *string  `json:"kecamatan"`
		Lat                *float64 `json:"lat"`
		Long               *float64 `json:"long" gorm:"column:long"`
		Kota               *string  `json:"kota"`
		Provinsi           *string  `json:"provinsi"`
		NoHP               *string  `json:"no_hp"`
		Email              *string  `json:"email"`
		NISN               *string  `json:"nisn"`
		NamaAyah           *string  `json:"nama_ayah"`
		NIKAyah            *string  `json:"nik_ayah"`
		NoHPAyah           *string  `json:"no_hp_ayah"`
		StatusAyah         *string  `json:"status_ayah"`
		PekerjaanAyah      *int     `json:"pekerjaan_ayah_id" gorm:"column:pekerjaan_ayah"`
		PendidikanAyah     *int     `json:"pendidikan_ayah_id" gorm:"column:pendidikan_ayah"`
		AlamatAyah         *string  `json:"alamat_ayah"`
		NamaIbu            *string  `json:"nama_ibu"`
		NIKIbu             *string  `json:"nik_ibu"`
		NoHPIbu            *string  `json:"no_hp_ibu"`
		StatusIbu          *string  `json:"status_ibu"`
		PekerjaanIbu       *int     `json:"pekerjaan_ibu_id" gorm:"column:pekerjaan_ibu"`
		PendidikanIbu      *int     `json:"pendidikan_ibu_id" gorm:"column:pendidikan_ibu"`
		AlamatIbu          *string  `json:"alamat_ibu"`
		PekerjaanAyahName  string   `json:"pekerjaan_ayah" gorm:"column:pekerjaan_ayah_name"`
		PendidikanAyahName string   `json:"pendidikan_ayah" gorm:"column:pendidikan_ayah_name"`
		PekerjaanIbuName   string   `json:"pekerjaan_ibu" gorm:"column:pekerjaan_ibu_name"`
		PendidikanIbuName  string   `json:"pendidikan_ibu" gorm:"column:pendidikan_ibu_name"`
		KurangMampu        int      `json:"kurang_mampu"`
		Desil              int      `json:"desil"`
		Khusus             int      `json:"khusus"`
		CompleteDataDiri   int      `json:"complete_datadiri" gorm:"column:complete_datadiri"`
		CompletePerwalian  int      `json:"complete_perwalian" gorm:"column:complete_perwalian"`
		CompleteBerkas     int      `json:"complete_berkas" gorm:"column:complete_berkas"`
		IDSekolah1         *int     `json:"idsekolah1" gorm:"column:idsekolah1"`
		IDSekolah2         *int     `json:"idsekolah2" gorm:"column:idsekolah2"`
		IDSekolah3         *int     `json:"idsekolah3" gorm:"column:idsekolah3"`
		NamaSekolah1       *string  `json:"nama_sekolah1"`
		NamaSekolah2       *string  `json:"nama_sekolah2"`
		NamaSekolah3       *string  `json:"nama_sekolah3"`
		NPSN1              *string  `json:"npsn1"`
		NPSN2              *string  `json:"npsn2"`
		Pilihan1Status     int      `json:"pilihan1_status" gorm:"column:pilihan1_status"`
		Pilihan2Status     int      `json:"pilihan2_status" gorm:"column:pilihan2_status"`
		Pilihan3Status     int      `json:"pilihan3_status" gorm:"column:pilihan3_status"`
		SelfKonfirmation   int      `json:"self_konfirmation"`
		StatusBerkas       string   `json:"status_berkas"`
		CatatanBerkas      *string  `json:"catatan_berkas"`
		KIP                *string  `json:"kip"`
		PKH                *string  `json:"pkh"`
		Transportasi       *int     `json:"transportasi"`
		TransportasiName   *string  `json:"transportasi_name" gorm:"column:transportasi_name"`
		KeteranganKhusus   *string  `json:"keterangan_khusus"`
		AlamatNoHP         *string  `json:"alamat_no_hp"`
		AsalSekolah        *string  `json:"asal_sekolah"`
		BerasalDariTK      *bool    `json:"berasal_dari_tk" gorm:"column:berasal_dari_tk"`
		AsalTK             *string  `json:"asal_tk"`
		GenderConfirm      *bool    `json:"gender_confirm" gorm:"column:gender_confirm"`
		BerkasKK           *string  `json:"berkas_kk"`
		BerkasAkte         *string  `json:"berkas_akte"`
		BerkasKIP          *string  `json:"berkas_kip"`
		BerkasPKH          *string  `json:"berkas_pkh"`
		BerkasKurangMampu  *string  `json:"berkas_kurang_mampu"`
		BerkasRaport       *string  `json:"berkas_raport"`
		BerkasSKL          *string  `json:"berkas_skl"`
		BerkasPrestasi     *string  `json:"berkas_sertifikat_prestasi" gorm:"column:berkas_sertifikat_prestasi"`
		NilaiRaporAvg      *float64 `json:"nilai_rapor_avg"`
		SkorAkademik       *float64 `json:"skor_akademik"`
		SkorNonAkademik    *float64 `json:"skor_non_akademik"`
		SkorTKA            *float64 `json:"skor_tka"`
		TotalSkorPrestasi  *float64 `json:"total_skor_prestasi"`
		AcademicSelected   bool     `json:"academic_selected"`
		NonAcademicSelected bool    `json:"non_academic_selected"`
		RaporBand          string   `json:"rapor_band"`
		TingkatPrestasi    string   `json:"tingkat_prestasi"`
		JenisJuara         string   `json:"jenis_juara"`
		JenisPrestasi      string   `json:"jenis_prestasi"`
		KategoriPrestasi   string   `json:"kategori_prestasi"`
		KategoriTKA        string   `json:"kategori_tka"`
		AcceptedSchoolID   int      `json:"accepted_school_id"`
		Jenjang            *string  `json:"jenjang"`
		IDJalur            *int     `json:"idjalur" gorm:"column:idjalur"`
		NamaJalur          *string  `json:"nama_jalur"`
		CreatedAt          string   `json:"created_at"`
		UpdatedAt          string   `json:"updated_at"`
	}

	var result DetailResult
	idSekolah3Select := "pj3.idsekolah as idsekolah3"
	namaSekolah3Select := "s3.nama_sekolah as nama_sekolah3"
	kotaSelect := "'Kota Batam' as kota"
	provinsiSelect := "'Kepulauan Riau' as provinsi"
	berasalDariTKSelect := "0 as berasal_dari_tk"
	asalTKSelect := "NULL as asal_tk"
	genderConfirmSelect := "0 as gender_confirm"
	joinSekolah3 := `
		LEFT JOIN ps_jalur pj3 ON pj3.idps = p.idps AND pj3.pilihan = 3
		LEFT JOIN ms_sekolah s3 ON pj3.idsekolah = s3.id
	`
	if s.hasPesertaColumn("idsekolah3") {
		idSekolah3Select = "COALESCE(p.idsekolah3, pj3.idsekolah) as idsekolah3"
		joinSekolah3 = `
			LEFT JOIN ps_jalur pj3 ON pj3.idps = p.idps AND pj3.pilihan = 3
			LEFT JOIN ms_sekolah s3 ON COALESCE(p.idsekolah3, pj3.idsekolah) = s3.id
		`
	}
	if s.hasPesertaColumn("kota") {
		kotaSelect = "COALESCE(NULLIF(p.kota, ''), 'Kota Batam') as kota"
	}
	if s.hasPesertaColumn("provinsi") {
		provinsiSelect = "COALESCE(NULLIF(p.provinsi, ''), 'Kepulauan Riau') as provinsi"
	}
	if s.hasPesertaColumn("berasal_dari_tk") {
		berasalDariTKSelect = "COALESCE(p.berasal_dari_tk, 0) as berasal_dari_tk"
	}
	if s.hasPesertaColumn("asal_tk") {
		asalTKSelect = "p.asal_tk"
	}
	if s.hasPesertaColumn("gender_confirm") {
		genderConfirmSelect = "COALESCE(p.gender_confirm, 0) as gender_confirm"
	}

	err := s.db.WithContext(ctx).Raw(fmt.Sprintf(`
		SELECT
			p.id, p.idps, p.no_pendaftaran, p.nik, p.nama_lengkap, p.nama_panggilan,
			p.tempat_lahir, p.tanggal_lahir, p.jenis_kelamin, p.idagama,
			ma.nama_agama as agama,
			p.alamat, p.idkelurahan, k.namekelurahan as kelurahan,
			k.nama_kecamatan as kecamatan,
			p.lat, p.`+"`long`"+`, %s, %s,
			p.no_hp, p.nisn,
			p.nama_ayah, p.nik_ayah, p.no_hp_ayah, COALESCE(p.status_ayah, 'hidup') as status_ayah, p.pekerjaan_ayah, p.pendidikan_ayah, p.alamat_ayah,
			p.nama_ibu, p.nik_ibu, p.no_hp_ibu, COALESCE(p.status_ibu, 'hidup') as status_ibu, p.pekerjaan_ibu, p.pendidikan_ibu, p.alamat_ibu,
			COALESCE(mpa.nama_pekerjaan, '') as pekerjaan_ayah_name,
			COALESCE(mpda.nama_pendidikan, '') as pendidikan_ayah_name,
			COALESCE(mpi.nama_pekerjaan, '') as pekerjaan_ibu_name,
			COALESCE(mpdi.nama_pendidikan, '') as pendidikan_ibu_name,
			p.kurang_mampu, p.desil, p.khusus, p.kip, p.pkh, p.transportasi,
			COALESCE(mtr.nama_transport, '') as transportasi_name,
			p.keterangan_khusus, p.alamat_no_hp, p.asal_sekolah,
			%s, %s, %s,
			p.berkas_kk, p.berkas_akte, p.berkas_kip, p.berkas_pkh, p.berkas_kurang_mampu, 
			p.berkas_raport, p.berkas_skl, p.berkas_sertifikat_prestasi,
			p.nilai_rapor_avg, p.skor_akademik, p.skor_non_akademik, p.skor_tka, p.total_skor_prestasi,
			p.academic_selected, p.non_academic_selected, p.rapor_band,
			p.tingkat_prestasi, p.jenis_juara, p.jenis_prestasi, p.kategori_prestasi, p.kategori_tka,
			COALESCE(pj_acc.idsekolah, 0) as accepted_school_id,
			p.complete_datadiri, p.complete_perwalian, p.complete_berkas,
			p.idsekolah1, p.idsekolah2, %s,
			s1.nama_sekolah as nama_sekolah1, s2.nama_sekolah as nama_sekolah2, %s,
			s1.npsn as npsn1, s2.npsn as npsn2,
			COALESCE((SELECT status_spmb FROM ps_jalur WHERE idps = p.idps AND pilihan = 1 LIMIT 1), 0) as pilihan1_status,
			COALESCE((SELECT status_spmb FROM ps_jalur WHERE idps = p.idps AND pilihan = 2 LIMIT 1), 0) as pilihan2_status,
			COALESCE((SELECT status_spmb FROM ps_jalur WHERE idps = p.idps AND pilihan = 3 LIMIT 1), 0) as pilihan3_status,
			p.self_konfirmation, p.status_berkas, p.catatan_berkas,
			au.jenjang, au.email,
			COALESCE(p.idjalur, au.idjalur) as idjalur,
			mj.nama_jalur,
			p.created_at, p.updated_at
		FROM ps_spmb p
		LEFT JOIN ms_sekolah s1 ON p.idsekolah1 = s1.id
		LEFT JOIN ms_sekolah s2 ON p.idsekolah2 = s2.id
		%s
		LEFT JOIN ms_kelurahan k ON p.idkelurahan = k.idkelurahan
		LEFT JOIN ms_agama ma ON p.idagama = ma.idagama
		LEFT JOIN auth_users au ON p.idps = au.id
		LEFT JOIN ms_jalurspmb mj ON mj.idjalur = COALESCE(p.idjalur, au.idjalur)
		LEFT JOIN ms_pekerjaan mpa ON p.pekerjaan_ayah = mpa.idpekerjaan
		LEFT JOIN ms_pendidikan mpda ON p.pendidikan_ayah = mpda.idpendidikan
		LEFT JOIN ms_pekerjaan mpi ON p.pekerjaan_ibu = mpi.idpekerjaan
		LEFT JOIN ms_pendidikan mpdi ON p.pendidikan_ibu = mpdi.idpendidikan
		LEFT JOIN ms_transport mtr ON p.transportasi = mtr.idtransport
		WHERE p.id = ?
		LIMIT 1
	`, kotaSelect, provinsiSelect, berasalDariTKSelect, asalTKSelect, genderConfirmSelect, idSekolah3Select, namaSekolah3Select, joinSekolah3), id).Scan(&result).Error

	if err != nil {
		return nil, fmt.Errorf("peserta not found")
	}
	if result.ID == 0 {
		return nil, fmt.Errorf("peserta not found")
	}

	// Fetch accepted school info from ps_jalur (status_spmb = 1 means accepted at that school)
	type AcceptedInfo struct {
		IDSekolah       int    `json:"idsekolah" gorm:"column:idsekolah"`
		SekolahDiterima string `json:"sekolah_diterima"`
		JalurDiterima   string `json:"jalur_diterima"`
		IDJalur         int    `json:"idjalur" gorm:"column:idjalur"`
		PilihanDiterima int    `json:"pilihan_diterima"` // 1, 2, or 3
	}
	var accepted AcceptedInfo
	_ = s.db.WithContext(ctx).Raw(`
		SELECT
			pj.idsekolah,
			COALESCE(ms.nama_sekolah, '') as sekolah_diterima,
			COALESCE(mj.nama_jalur, '') as jalur_diterima,
			pj.idjalur,
			COALESCE(pj.pilihan, 0) as pilihan_diterima
		FROM ps_jalur pj
		LEFT JOIN ms_sekolah ms ON pj.idsekolah = ms.id
		LEFT JOIN ms_jalurspmb mj ON pj.idjalur = mj.idjalur
		WHERE pj.idps = ? AND pj.status_spmb = 1
		LIMIT 1
	`, result.IDPS).Scan(&accepted)

	// Read choice status directly from ps_jalur so the detail response is not
	// dependent on a large JOIN scan for critical verification state.
	type ChoiceInfo struct {
		Pilihan     int     `gorm:"column:pilihan"`
		IDSekolah   int     `gorm:"column:idsekolah"`
		StatusSPMB  int     `gorm:"column:status_spmb"`
		NamaSekolah *string `gorm:"column:nama_sekolah"`
		NPSN        *string `gorm:"column:npsn"`
	}
	var choiceRows []ChoiceInfo
	_ = s.db.WithContext(ctx).Raw(`
		SELECT
			pj.pilihan,
			pj.idsekolah,
			pj.status_spmb,
			ms.nama_sekolah,
			ms.npsn
		FROM ps_jalur pj
		LEFT JOIN ms_sekolah ms ON pj.idsekolah = ms.id
		WHERE pj.idps = ? AND pj.pilihan IN (1, 2, 3)
		ORDER BY pj.pilihan ASC, pj.id DESC
	`, result.IDPS).Scan(&choiceRows)

	choiceStatus := map[int]int{
		1: result.Pilihan1Status,
		2: result.Pilihan2Status,
		3: result.Pilihan3Status,
	}
	for _, choice := range choiceRows {
		choiceStatus[choice.Pilihan] = choice.StatusSPMB
		switch choice.Pilihan {
		case 1:
			if result.IDSekolah1 == nil && choice.IDSekolah > 0 {
				id := choice.IDSekolah
				result.IDSekolah1 = &id
			}
			if result.NamaSekolah1 == nil && choice.NamaSekolah != nil {
				result.NamaSekolah1 = choice.NamaSekolah
			}
			if result.NPSN1 == nil && choice.NPSN != nil {
				result.NPSN1 = choice.NPSN
			}
		case 2:
			if result.IDSekolah2 == nil && choice.IDSekolah > 0 {
				id := choice.IDSekolah
				result.IDSekolah2 = &id
			}
			if result.NamaSekolah2 == nil && choice.NamaSekolah != nil {
				result.NamaSekolah2 = choice.NamaSekolah
			}
			if result.NPSN2 == nil && choice.NPSN != nil {
				result.NPSN2 = choice.NPSN
			}
		case 3:
			if choice.IDSekolah > 0 {
				id := choice.IDSekolah
				result.IDSekolah3 = &id
			}
			if choice.NamaSekolah != nil {
				result.NamaSekolah3 = choice.NamaSekolah
			}
		}
	}

	var prestasiSummary *models.Peserta
	if p, err := s.pesertaRepo.FindByIDPS(ctx, result.IDPS); err == nil && p != nil {
		prestasiSummary = p
	}

	decodePrestasi := func(raw string) []models.PrestasiItem {
		if strings.TrimSpace(raw) == "" {
			return nil
		}
		var items []models.PrestasiItem
		if err := json.Unmarshal([]byte(raw), &items); err != nil {
			return nil
		}
		return items
	}

	// Convert to map so handler can return as-is
	out := map[string]interface{}{
		"id":                 result.ID,
		"idps":               result.IDPS,
		"no_pendaftaran":     result.NoPendaftaran,
		"nik":                result.NIK,
		"nama_lengkap":       result.NamaLengkap,
		"nama_panggilan":     result.NamaPanggilan,
		"tempat_lahir":       result.TempatLahir,
		"tanggal_lahir":      result.TanggalLahir,
		"jenis_kelamin":      result.JenisKelamin,
		"idagama":            result.IDAgama,
		"agama":              result.Agama,
		"alamat":             result.Alamat,
		"idkelurahan":        result.IDKelurahan,
		"kelurahan":          result.Kelurahan,
		"kecamatan":          result.Kecamatan,
		"lat":                result.Lat,
		"long":               result.Long,
		"kota":               result.Kota,
		"provinsi":           result.Provinsi,
		"no_hp":              result.NoHP,
		"email":              result.Email,
		"nisn":               result.NISN,
		"asal_sekolah":       result.AsalSekolah,
		"nama_ayah":          result.NamaAyah,
		"nik_ayah":           result.NIKAyah,
		"no_hp_ayah":         result.NoHPAyah,
		"pekerjaan_ayah":     result.PekerjaanAyahName,
		"pendidikan_ayah":    result.PendidikanAyahName,
		"pekerjaan_ayah_id":  result.PekerjaanAyah,
		"pendidikan_ayah_id": result.PendidikanAyah,
		"alamat_ayah":        result.AlamatAyah,
		"nama_ibu":           result.NamaIbu,
		"nik_ibu":            result.NIKIbu,
		"no_hp_ibu":          result.NoHPIbu,
		"pekerjaan_ibu":      result.PekerjaanIbuName,
		"pendidikan_ibu":     result.PendidikanIbuName,
		"pekerjaan_ibu_id":   result.PekerjaanIbu,
		"pendidikan_ibu_id":  result.PendidikanIbu,
		"alamat_ibu":         result.AlamatIbu,
		"kurang_mampu":       result.KurangMampu,
		"desil":              result.Desil,
		"khusus":             result.Khusus,
		"complete_datadiri":  result.CompleteDataDiri,
		"complete_perwalian": result.CompletePerwalian,
		"complete_berkas":    result.CompleteBerkas,
		"idsekolah1":         result.IDSekolah1,
		"idsekolah2":         result.IDSekolah2,
		"idsekolah3":         result.IDSekolah3,
		"nama_sekolah1":      result.NamaSekolah1,
		"nama_sekolah2":      result.NamaSekolah2,
		"nama_sekolah3":      result.NamaSekolah3,
		"npsn1":              result.NPSN1,
		"npsn2":              result.NPSN2,
		"pilihan1_status":    choiceStatus[1],
		"pilihan2_status":    choiceStatus[2],
		"pilihan3_status":    choiceStatus[3],
		"self_konfirmation":  result.SelfKonfirmation,
		"status_berkas":      result.StatusBerkas,
		"catatan_berkas":     result.CatatanBerkas,
		"jenjang":            result.Jenjang,
		"idjalur_applied":    result.IDJalur,
		"nama_jalur_applied": result.NamaJalur,
		"updated_at":         result.UpdatedAt,
		"accepted_school_id": accepted.IDSekolah,
		"accepted_jalur_id":  accepted.IDJalur,
		"sekolah_diterima":   accepted.SekolahDiterima,
		"jalur_diterima":     accepted.JalurDiterima,
		"pilihan_diterima":   accepted.PilihanDiterima,
		"kip":                result.KIP,
		"pkh":                result.PKH,
		"transportasi":       result.Transportasi,
		"transportasi_name":  result.TransportasiName,
		"keterangan_khusus":  result.KeteranganKhusus,
		"alamat_no_hp":       result.AlamatNoHP,
		"berasal_dari_tk":    result.BerasalDariTK,
		"asal_tk":            result.AsalTK,
		"gender_confirm":     result.GenderConfirm,
		// Prestasi summary
		"nilai_rapor_avg":       0,
		"skor_akademik":         0,
		"skor_non_akademik":     0,
		"skor_tka":              0,
		"total_skor_prestasi":   0,
		"academic_selected":     false,
		"non_academic_selected": false,
		"rapor_band":            "",
		"tingkat_prestasi":      "",
		"jenis_juara":           "",
		"jenis_prestasi":        "",
		"kategori_prestasi":     "",
		"kategori_tka":          "",
		"prestasi_items":        []models.PrestasiItem{},
		// Berkas URLs
		"kk_url":              result.BerkasKK,
		"akte_url":            result.BerkasAkte,
		"kip_url":             result.BerkasKIP,
		"pkh_url":             result.BerkasPKH,
		"kurang_mampu_url":    result.BerkasKurangMampu,
		"raport_url":          result.BerkasRaport,
		"skl_url":             result.BerkasSKL,
		"sertifikat_prestasi": result.BerkasPrestasi,
		"sertifikat_url":      result.BerkasPrestasi, // Alias
	}
	if prestasiSummary != nil {
		out["nilai_rapor_avg"] = prestasiSummary.NilaiRaporAvg
		out["skor_akademik"] = prestasiSummary.SkorAkademik
		out["skor_non_akademik"] = prestasiSummary.SkorNonAkademik
		out["skor_tka"] = prestasiSummary.SkorTKA
		out["total_skor_prestasi"] = prestasiSummary.TotalSkorPrestasi
		out["academic_selected"] = prestasiSummary.AcademicSelected
		out["non_academic_selected"] = prestasiSummary.NonAcademicSelected
		out["rapor_band"] = prestasiSummary.RaporBand
		out["tingkat_prestasi"] = prestasiSummary.TingkatPrestasi
		out["jenis_juara"] = prestasiSummary.JenisJuara
		out["jenis_prestasi"] = prestasiSummary.JenisPrestasi
		out["kategori_prestasi"] = prestasiSummary.KategoriPrestasi
		out["kategori_tka"] = prestasiSummary.KategoriTKA
		out["prestasi_items"] = decodePrestasi(prestasiSummary.PrestasiItemsJSON)
	}
	return out, nil
}

// DeletePeserta menghapus peserta dari ps_spmb dan auth_users terkait
func (s *AdminSuperService) DeletePeserta(ctx context.Context, id int) error {
	// Ambil idps dulu dari ps_spmb
	var peserta struct {
		IDPS int `gorm:"column:idps"`
	}
	if err := s.db.WithContext(ctx).Table("ps_spmb").Select("idps").Where("id = ?", id).First(&peserta).Error; err != nil {
		return fmt.Errorf("peserta tidak ditemukan")
	}

	// Hapus dari ps_spmb
	if err := s.db.WithContext(ctx).Exec("DELETE FROM ps_spmb WHERE id = ?", id).Error; err != nil {
		return fmt.Errorf("gagal hapus data peserta: %w", err)
	}

	// Hapus akun auth_users terkait jika ada
	if peserta.IDPS > 0 {
		s.db.WithContext(ctx).Exec("DELETE FROM auth_users WHERE id = ?", peserta.IDPS)
	}

	return nil
}

// SyncAllQuotas recalculates ms_sekolah_kuota.terisi from ps_jalur status_spmb=1 counts.
// This fixes any discrepancy caused by manual status changes that bypassed the quota system.
func (s *AdminSuperService) SyncAllQuotas(ctx context.Context) (int64, error) {
	result := s.db.WithContext(ctx).Exec(`
		UPDATE ms_sekolah_kuota sk
		SET sk.terisi = (
			SELECT COUNT(*)
			FROM ps_jalur pj
			WHERE pj.idsekolah = sk.idsekolah
			  AND pj.idjalur   = sk.idjalur
			  AND pj.status_spmb = 1
		),
		sk.updated_at = NOW()
	`)
	if result.Error != nil {
		return 0, fmt.Errorf("gagal sync kuota: %w", result.Error)
	}
	return result.RowsAffected, nil
}

func (s *AdminSuperService) UpdatePeserta(ctx context.Context, id int, req *models.UpdatePesertaRequest) error {
	if req.Desil < 0 || req.Desil > 5 {
		return fmt.Errorf("desil DTSEN harus berada pada rentang 1 sampai 5")
	}
	if req.KurangMampu == 1 && req.Desil == 0 {
		return fmt.Errorf("desil DTSEN wajib dipilih untuk peserta afirmasi")
	}

	updates := map[string]interface{}{}

	if req.FullName != "" {
		updates["nama_lengkap"] = req.FullName
	}
	if req.NamaPanggilan != "" {
		updates["nama_panggilan"] = req.NamaPanggilan
	}
	if req.Phone != "" {
		req.Phone = normalizePhoneNumber(req.Phone)
		updates["no_hp"] = req.Phone
	}
	/* email is in auth_users, moved below */
	// if req.Email != "" {
	// 	updates["email"] = req.Email
	// }
	if req.Address != "" {
		updates["alamat"] = req.Address
	}
	if req.TempatLahir != "" {
		updates["tempat_lahir"] = req.TempatLahir
	}
	if req.TanggalLahir != "" {
		updates["tanggal_lahir"] = req.TanggalLahir
	}
	if req.JenisKelamin != "" {
		updates["jenis_kelamin"] = req.JenisKelamin
	}
	if req.NISN != "" {
		updates["nisn"] = req.NISN
	}
	if req.IDAgama > 0 {
		updates["idagama"] = req.IDAgama
	}
	if req.IDKelurahan > 0 {
		updates["idkelurahan"] = req.IDKelurahan
	}
	if req.Lat != 0 {
		updates["lat"] = req.Lat
	}
	if req.Long != 0 {
		updates["long"] = req.Long
	}
	if req.AsalSekolah != "" {
		updates["asal_sekolah"] = req.AsalSekolah
	}
	updates["kurang_mampu"] = req.KurangMampu
	updates["desil"] = req.Desil
	updates["khusus"] = req.Khusus
	if req.KeteranganKhusus != "" {
		updates["keterangan_khusus"] = req.KeteranganKhusus
	}

	if req.KIP != "" {
		updates["kip"] = req.KIP
	}
	if req.PKH != "" {
		updates["pkh"] = req.PKH
	}
	if req.Transportasi > 0 {
		updates["transportasi"] = req.Transportasi
	}
	if req.Kota != "" {
		updates["kota"] = req.Kota
	}
	if req.Provinsi != "" {
		updates["provinsi"] = req.Provinsi
	}
	if req.StatusAyah != "" {
		updates["status_ayah"] = req.StatusAyah
	}
	if req.StatusIbu != "" {
		updates["status_ibu"] = req.StatusIbu
	}
	if req.IDSekolah3 != nil && *req.IDSekolah3 > 0 {
		updates["idsekolah3"] = *req.IDSekolah3
	}

	// Parent - Ayah
	if req.NamaAyah != "" {
		updates["nama_ayah"] = req.NamaAyah
	}
	if req.NIKAyah != "" {
		updates["nik_ayah"] = req.NIKAyah
	}
	if req.PekerjaanAyah > 0 {
		updates["pekerjaan_ayah"] = req.PekerjaanAyah
	}
	if req.PendidikanAyah > 0 {
		updates["pendidikan_ayah"] = req.PendidikanAyah
	}
	if req.NoHPAyah != "" {
		updates["no_hp_ayah"] = req.NoHPAyah
	}
	if req.AlamatAyah != "" {
		updates["alamat_ayah"] = req.AlamatAyah
	}

	// Parent - Ibu
	if req.NamaIbu != "" {
		updates["nama_ibu"] = req.NamaIbu
	}
	if req.NIKIbu != "" {
		updates["nik_ibu"] = req.NIKIbu
	}
	if req.PekerjaanIbu > 0 {
		updates["pekerjaan_ibu"] = req.PekerjaanIbu
	}
	if req.PendidikanIbu > 0 {
		updates["pendidikan_ibu"] = req.PendidikanIbu
	}
	if req.NoHPIbu != "" {
		updates["no_hp_ibu"] = req.NoHPIbu
	}
	if req.AlamatIbu != "" {
		updates["alamat_ibu"] = req.AlamatIbu
	}

	// Emergency Contact / Secondary NoHP
	if req.NoHP != "" {
		updates["no_hp"] = req.NoHP
	}
	if req.AlamatNoHP != "" {
		updates["alamat_no_hp"] = req.AlamatNoHP
	}

	if req.StatusBerkas != "" {
		updates["status_berkas"] = req.StatusBerkas
	}
	if req.CatatanBerkas != "" {
		updates["catatan_berkas"] = req.CatatanBerkas
	}
	if req.CompleteDatadiri != nil {
		updates["complete_datadiri"] = *req.CompleteDatadiri
	}
	if req.CompletePerwalian != nil {
		updates["complete_perwalian"] = *req.CompletePerwalian
	}
	if req.CompleteBerkas != nil {
		updates["complete_berkas"] = *req.CompleteBerkas
	}
	if req.IDJalur != nil {
		updates["idjalur"] = *req.IDJalur
	}
	if req.IDSekolah1 != nil {
		updates["idsekolah1"] = *req.IDSekolah1
	}
	if req.IDSekolah2 != nil {
		updates["idsekolah2"] = *req.IDSekolah2
	}

	// Document URLs
	if req.KKURL != nil {
		updates["berkas_kk"] = *req.KKURL
	}
	if req.AkteURL != nil {
		updates["berkas_akte"] = *req.AkteURL
	}
	if req.KIPURL != nil {
		updates["berkas_kip"] = *req.KIPURL
	}
	if req.PKHURL != nil {
		updates["berkas_pkh"] = *req.PKHURL
	}
	if req.KurangMampuURL != nil {
		updates["berkas_kurang_mampu"] = *req.KurangMampuURL
	}
	if req.RaportURL != nil {
		updates["berkas_raport"] = *req.RaportURL
	}
	if req.SKLURL != nil {
		updates["berkas_skl"] = *req.SKLURL
	}
	if req.SertifikatPrestasi != nil {
		updates["berkas_sertifikat_prestasi"] = *req.SertifikatPrestasi
	}
	if req.NilaiRaporAvg != nil {
		updates["nilai_rapor_avg"] = *req.NilaiRaporAvg
	}
	if req.SkorAkademik != nil {
		updates["skor_akademik"] = *req.SkorAkademik
	}
	if req.SkorNonAkademik != nil {
		updates["skor_non_akademik"] = *req.SkorNonAkademik
	}
	if req.SkorTKA != nil {
		updates["skor_tka"] = *req.SkorTKA
	}
	if req.SkorOSIS != nil {
		updates["skor_osis"] = *req.SkorOSIS
	}
	if req.SkorPramuka != nil {
		updates["skor_pramuka"] = *req.SkorPramuka
	}
	if req.TotalSkorPrestasi != nil {
		updates["total_skor_prestasi"] = *req.TotalSkorPrestasi
	}

	updates["updated_at"] = time.Now()

	err := s.db.WithContext(ctx).Table("ps_spmb").Where("id = ?", id).Updates(updates).Error
	if err != nil {
		return fmt.Errorf("failed to update peserta: %w", err)
	}

	// Fetch idps to update auth_users if needed
	var p models.Peserta
	if err := s.db.WithContext(ctx).Table("ps_spmb").Where("id = ?", id).First(&p).Error; err == nil {
		idps := p.IDPS
		if req.IDJalur != nil {
			s.db.WithContext(ctx).Table("auth_users").Where("id = ?", idps).Update("idjalur", *req.IDJalur)
		}
		if req.Email != "" {
			s.db.WithContext(ctx).Table("auth_users").Where("id = ?", idps).Update("email", req.Email)
		}
	}

	// ----- CRITICAL: Sync quota and ps_jalur when status, school, or jalur changes -----
	if req.StatusBerkas != "" || req.IDSekolah1 != nil || req.IDJalur != nil {
		// Fetch peserta to know their idps and school choices (after updates)
		var p models.Peserta
		if err := s.db.WithContext(ctx).Table("ps_spmb").Where("id = ?", id).First(&p).Error; err == nil {
			idps := p.IDPS
			newStatus := strings.ToUpper(p.StatusBerkas)

			// 1. Identify OLD accepted school/jalur for cleanup
			var oldAccepted struct {
				IDSekolah int `gorm:"column:idsekolah"`
				IDJalur   int `gorm:"column:idjalur"`
			}
			s.db.WithContext(ctx).Raw(
				`SELECT idsekolah, idjalur FROM ps_jalur WHERE idps = ? AND status_spmb = 1 LIMIT 1`, idps,
			).Scan(&oldAccepted)

			// 2. Clear ALL accepted status in ps_jalur for this user
			s.db.WithContext(ctx).Exec(`UPDATE ps_jalur SET status_spmb = 0, metatime = NOW() WHERE idps = ?`, idps)

			// 3. Handle NEW status DITERIMA
			if newStatus == "DITERIMA" {
				currentJalurID := p.IDJalur
				if currentJalurID == nil {
					var auJalur *int32
					s.db.WithContext(ctx).Table("auth_users").Select("idjalur").Where("id = ?", idps).Scan(&auJalur)
					currentJalurID = auJalur
				}

				if currentJalurID != nil {
					sekolahID := 0
					pilihan := 1

					// Prioritize EXPLICIT accepted school from request
					if req.AcceptedSchoolID != nil && *req.AcceptedSchoolID > 0 {
						sekolahID = *req.AcceptedSchoolID
						if p.IDSekolah2 != nil && *p.IDSekolah2 == sekolahID {
							pilihan = 2
						}
					} else if p.IDSekolah1 != nil && *p.IDSekolah1 > 0 {
						sekolahID = *p.IDSekolah1
					} else if p.IDSekolah2 != nil && *p.IDSekolah2 > 0 {
						sekolahID = *p.IDSekolah2
						pilihan = 2
					}

					// Prioritize EXPLICIT accepted jalur from request
					if req.AcceptedJalurID != nil && *req.AcceptedJalurID > 0 {
						val := int32(*req.AcceptedJalurID)
						currentJalurID = &val
					}

					if sekolahID > 0 {
						// Upsert ps_jalur: mark as accepted
						var count int64
						s.db.WithContext(ctx).Raw(`SELECT COUNT(*) FROM ps_jalur WHERE idps = ? AND idsekolah = ?`, idps, sekolahID).Scan(&count)
						if count == 0 {
							s.db.WithContext(ctx).Exec(
								`INSERT INTO ps_jalur (idps, idjalur, idsekolah, pilihan, status_spmb, metatime) VALUES (?, ?, ?, ?, 1, NOW())`,
								idps, *currentJalurID, sekolahID, pilihan,
							)
						} else {
							s.db.WithContext(ctx).Exec(
								`UPDATE ps_jalur SET status_spmb = 1, idjalur = ?, metatime = NOW() WHERE idps = ? AND idsekolah = ?`,
								*currentJalurID, idps, sekolahID,
							)
						}

						// Recalculate NEW school quota
						s.db.WithContext(ctx).Exec(`
							UPDATE ms_sekolah_kuota sk
							SET sk.terisi = (
								SELECT COUNT(*) FROM ps_jalur pj
								WHERE pj.idsekolah = sk.idsekolah AND pj.idjalur = sk.idjalur AND pj.status_spmb = 1
							),
							sk.updated_at = NOW()
							WHERE sk.idsekolah = ? AND sk.idjalur = ?
						`, sekolahID, *currentJalurID)
					}
				}
			}

			// 4. Recalculate OLD school quota if it was different
			if oldAccepted.IDSekolah > 0 {
				s.db.WithContext(ctx).Exec(`
					UPDATE ms_sekolah_kuota sk
					SET sk.terisi = (
						SELECT COUNT(*) FROM ps_jalur pj
						WHERE pj.idsekolah = sk.idsekolah AND pj.idjalur = sk.idjalur AND pj.status_spmb = 1
					),
					sk.updated_at = NOW()
					WHERE sk.idsekolah = ? AND sk.idjalur = ?
				`, oldAccepted.IDSekolah, oldAccepted.IDJalur)
			}
		}
	}

	// Trigger Notification if status changed
	if req.StatusBerkas != "" && s.notificationService != nil {
		go func() {
			ctxBg := context.Background()
			var p models.Peserta
			if err := s.db.Table("ps_spmb").Where("id = ?", id).First(&p).Error; err == nil {
				// Get Parent Details
				parentDetails := make(map[string]string)
				if p.NoHPAyah != nil {
					parentDetails["no_hp_ayah"] = *p.NoHPAyah
				}
				if p.NoHPIbu != nil {
					parentDetails["no_hp_ibu"] = *p.NoHPIbu
				}

				nomorHP := ""
				if p.NoHP != nil && *p.NoHP != "" {
					nomorHP = *p.NoHP
				}

				var pdfData []byte
				var pdfName string
				// Generate PDF if complete
				if p.CompleteDataDiri == 1 && p.CompletePerwalian == 1 && p.CompleteBerkas == 1 && s.cetakService != nil {
					data, name, err := s.cetakService.GenerateBuktiRegistrasiPDF(ctxBg, p.ID)
					if err == nil {
						pdfData = data
						pdfName = name
					}
				}

				stepInfo := fmt.Sprintf("Update Status (%s)", req.StatusBerkas)
				_ = s.notificationService.SendRegistrationProgressNotification(
					ctxBg,
					"", // Email
					nomorHP,
					p.NamaLengkap,
					p.NIK,
					stepInfo,
					"",
					"",
					pdfData,
					pdfName,
					parentDetails,
				)
			}
		}()
	}

	return nil
}

// UpdatePesertaStatus updates peserta kelulusan status
func (s *AdminSuperService) UpdatePesertaStatus(ctx context.Context, id int, status string) error {
	var p models.Peserta
	if err := s.db.WithContext(ctx).Where("id = ?", id).First(&p).Error; err != nil {
		return fmt.Errorf("peserta not found: %w", err)
	}

	result := s.db.WithContext(ctx).Model(&models.Peserta{}).
		Where("id = ?", id).
		Updates(map[string]interface{}{
			"status_kelulusan": status,
			"updated_at":       time.Now(),
		})

	if result.Error != nil {
		return fmt.Errorf("failed to update peserta status: %w", result.Error)
	}

	if result.RowsAffected == 0 {
		return fmt.Errorf("peserta not found")
	}

	// Send Notification
	title := "Pembaruan Status Kelulusan"
	content := fmt.Sprintf("Status kelulusan Anda telah diperbarui menjadi: %s", status)
	if strings.ToUpper(status) == "LULUS" {
		title = "ðŸŽ‰ Selamat! Anda Lulus"
		content = "Selamat! Anda dinyatakan LULUS dalam seleksi SPMB. Silakan lakukan daftar ulang sesuai juknis."
	} else if strings.ToUpper(status) == "TIDAK LULUS" {
		title = "Pemberitahuan Seleksi"
		content = "Mohon maaf, Anda dinyatakan tidak lulus dalam seleksi kali ini. Tetap semangat!"
	}

	if s.notificationService != nil {
		go s.notificationService.CreateAppNotification(context.Background(), int(p.IDPS), title, content, "pendaftaran")
	}

	return nil
}

// GetAllJalur retrieves all jalur
func (s *AdminSuperService) GetAllJalur(ctx context.Context) ([]models.JalurSPMB, error) {
	var jalur []models.JalurSPMB
	err := s.db.WithContext(ctx).
		Order("urutan_tahap ASC, idjalur ASC").
		Find(&jalur).Error
	if err != nil {
		return nil, fmt.Errorf("failed to query jalur: %w", err)
	}
	return jalur, nil
}

// CreateJalurRequest defines structure for creating jalur
type CreateJalurRequest struct {
	NamaJalur         string `json:"nama_jalur"`
	Jenjang           string `json:"jenjang"`
	Kuota             int    `json:"kuota"`
	Deskripsi         string `json:"deskripsi"`
	IsActive          bool   `json:"is_active"`
	TanggalBuka       string `json:"tanggal_buka"`
	TanggalTutup      string `json:"tanggal_tutup"`
	TanggalPengumuman string `json:"tanggal_pengumuman"`
}

// CreateJalur creates new jalur
func (s *AdminSuperService) CreateJalur(ctx context.Context, req interface{}) error {
	// Parse request (using type assertion or JSON marshaling if interface)
	// For simplicity, assuming req is a map or struct passed from handler
	// Ideally handler passes concrete struct, but signature uses interface{}
	// We'll trust handler to pass correct data map, OR better, change signature.
	// But to avoid changing interface everywhere, we can marshal/unmarshal.

	// However, let's assume we receive map[string]interface{} from handler bind?
	// No, handler defined loose struct.
	// Let's change handler to pass specific struct, but here we can't change signature easily if it's an interface method.
	// Is AdminSuperService interface? No, it's struct.

	// We'll update the signature in next step if checking handler fails.
	// Actually, let's just use JSON roundtrip if type is unknown, but handler passes a struct "req".

	// Wait, the handler calls s.CreateJalur(ctx, req).
	// I will update the handler to pass generic map or specific struct.
	// For now, let's Assume req is map[string]interface{}.

	// Actually, let's implement validation and creation logic assumes CreateJalurRequest.
	// Since I can't easily import handler struct, I'll define DTO here or cast.

	data, ok := req.(CreateJalurRequest)
	if !ok {
		// Try to convert if it's map
		return fmt.Errorf("invalid request type")
	}

	// Generate ID and IDJalur
	var maxID, maxIDJalur int
	s.db.WithContext(ctx).Table("ms_jalurspmb").Select("COALESCE(MAX(id), 0)").Scan(&maxID)
	s.db.WithContext(ctx).Table("ms_jalurspmb").Select("COALESCE(MAX(idjalur), 0)").Scan(&maxIDJalur)

	newID := maxID + 1
	if newID < 1000 {
		newID = 2000
	} // Safety offset if needed

	newIDJalur := maxIDJalur + 1
	if newIDJalur < 100 {
		newIDJalur = 100
	} // Start from 100 if empty

	// Parsing dates
	tBuka, _ := time.Parse("2006-01-02", data.TanggalBuka)
	tTutup, _ := time.Parse("2006-01-02", data.TanggalTutup)
	tPengumuman, _ := time.Parse("2006-01-02", data.TanggalPengumuman)

	jalur := models.JalurSPMB{
		ID:                int32(newIDJalur), // Menggunakan logical ID sebagai Primary Key
		NamaJalur:         data.NamaJalur,
		Jenjang:           data.Jenjang,
		Status:            1,
		Kuota:             data.Kuota,
		Deskripsi:         data.Deskripsi,
		TanggalBuka:       tBuka,
		TanggalTutup:      tTutup,
		TanggalPengumuman: tPengumuman,
	}

	if !data.IsActive {
		jalur.Status = 0
	}

	if err := s.db.WithContext(ctx).Create(&jalur).Error; err != nil {
		return fmt.Errorf("failed to create jalur: %w", err)
	}

	// Propagate quota to schools
	s.propagateJalurQuota(ctx, &jalur)

	return nil
}

// propagateJalurQuota updates quotas for all schools based on Jalur settings
func (s *AdminSuperService) propagateJalurQuota(ctx context.Context, jalur *models.JalurSPMB) {
	name := strings.ToLower(jalur.NamaJalur)
	column := ""
	if strings.Contains(name, "zonasi") {
		column = "quota_zonasi"
	} else if strings.Contains(name, "afirmasi") {
		column = "quota_afirmasi"
	} else if strings.Contains(name, "perpindahan") || strings.Contains(name, "mutasi") {
		column = "quota_perpindahan"
	} else if strings.Contains(name, "prestasi") {
		column = "quota_prestasi"
	}

	if column != "" {
		err := s.db.WithContext(ctx).Model(&models.Sekolah{}).
			Where("jenjang = ?", jalur.Jenjang).
			Update(column, jalur.Kuota).Error
		if err != nil {
			fmt.Printf("Warning: Gagal sinkronisasi kuota ke sekolah: %v\n", err)
		}
	}
}

// UpdateJalur updates existing jalur
func (s *AdminSuperService) UpdateJalur(ctx context.Context, id int, req interface{}) error {
	data, ok := req.(CreateJalurRequest)
	if !ok {
		return fmt.Errorf("invalid request type")
	}

	var jalur models.JalurSPMB
	if err := s.db.WithContext(ctx).Where("id = ?", id).First(&jalur).Error; err != nil {
		return fmt.Errorf("jalur not found")
	}

	tBuka, _ := time.Parse("2006-01-02", data.TanggalBuka)
	tTutup, _ := time.Parse("2006-01-02", data.TanggalTutup)
	tPengumuman, _ := time.Parse("2006-01-02", data.TanggalPengumuman)

	jalur.NamaJalur = data.NamaJalur
	jalur.Jenjang = data.Jenjang
	jalur.Kuota = data.Kuota
	jalur.Deskripsi = data.Deskripsi
	jalur.TanggalBuka = tBuka
	jalur.TanggalTutup = tTutup
	jalur.TanggalPengumuman = tPengumuman
	jalur.Status = 1
	if !data.IsActive {
		jalur.Status = 0
	}

	if err := s.db.WithContext(ctx).Save(&jalur).Error; err != nil {
		return fmt.Errorf("failed to update jalur: %w", err)
	}

	// Propagate quota change to all schools of the same jenjang
	s.propagateJalurQuota(ctx, &jalur)

	return nil
}

// DeleteJalur deletes jalur
func (s *AdminSuperService) DeleteJalur(ctx context.Context, id int) error {
	if err := s.db.WithContext(ctx).Delete(&models.JalurSPMB{}, id).Error; err != nil {
		return fmt.Errorf("failed to delete jalur: %w", err)
	}
	return nil
}

func (s *AdminSuperService) ToggleJalur(ctx context.Context, id int) (bool, error) {
	var jalur models.JalurSPMB
	if err := s.db.WithContext(ctx).First(&jalur, id).Error; err != nil {
		return false, fmt.Errorf("jalur tidak ditemukan: %w", err)
	}
	newStatus := 0
	if jalur.Status == 0 {
		newStatus = 1
	}
	if err := s.db.WithContext(ctx).Model(&jalur).Update("status", newStatus).Error; err != nil {
		return false, fmt.Errorf("gagal toggle status jalur: %w", err)
	}
	return newStatus == 1, nil
}

// GetReports retrieves various reports
func (s *AdminSuperService) GetReports(ctx context.Context, reportType, jenjang, tahun, period string) (map[string]interface{}, error) {
	report := make(map[string]interface{})

	// Comprehensive dashboard report
	if reportType == "dashboard" || reportType == "all" {
		// Base condition for this year
		yearVal := tahun
		if yearVal == "" {
			yearVal = fmt.Sprintf("%d", time.Now().Year())
		}

		// 1. Key Metrics
		var totalPendaftar int64
		query := s.db.WithContext(ctx).Table("ps_spmb")
		if tahun != "" {
			query = query.Where("YEAR(created_at) = ?", tahun)
		}
		if err := query.Count(&totalPendaftar).Error; err != nil {
			return nil, fmt.Errorf("failed to count pendaftar: %w", err)
		}
		report["total_pendaftar"] = totalPendaftar

		// Growth calculation
		var prevPendaftar int64
		now := time.Now()
		currQuery := s.db.WithContext(ctx).Table("ps_spmb")
		prevQuery := s.db.WithContext(ctx).Table("ps_spmb")

		switch period {
		case "week":
			currQuery = currQuery.Where("created_at >= DATE_SUB(?, INTERVAL 7 DAY)", now)
			prevQuery = prevQuery.Where("created_at < DATE_SUB(?, INTERVAL 7 DAY) AND created_at >= DATE_SUB(?, INTERVAL 14 DAY)", now, now)
		case "year":
			currQuery = currQuery.Where("YEAR(created_at) = ?", now.Year())
			prevQuery = prevQuery.Where("YEAR(created_at) = ?", now.Year()-1)
		default: // month
			currQuery = currQuery.Where("created_at >= DATE_SUB(?, INTERVAL 30 DAY)", now)
			prevQuery = prevQuery.Where("created_at < DATE_SUB(?, INTERVAL 30 DAY) AND created_at >= DATE_SUB(?, INTERVAL 60 DAY)", now, now)
		}

		var currCount int64
		currQuery.Count(&currCount)
		prevQuery.Count(&prevPendaftar)

		growth := 0.0
		if prevPendaftar > 0 {
			growth = float64(currCount-prevPendaftar) / float64(prevPendaftar) * 100
		} else if currCount > 0 {
			growth = 100.0
		}
		report["growth_pendaftar"] = growth

		var totalVerifikasi int64
		verifQuery := s.db.WithContext(ctx).Table("ps_spmb").
			Where("status_berkas IN ('VERIFIED', 'DITERIMA', 'APPROVED') OR (complete_datadiri = 1 AND complete_perwalian = 1 AND complete_berkas = 1)")
		if tahun != "" {
			verifQuery = verifQuery.Where("YEAR(created_at) = ?", tahun)
		}
		if err := verifQuery.Count(&totalVerifikasi).Error; err != nil {
			return nil, fmt.Errorf("failed to count verifikasi: %w", err)
		}
		report["total_verifikasi"] = totalVerifikasi

		var totalSekolah int64
		if err := s.db.WithContext(ctx).Table("ms_sekolah").Count(&totalSekolah).Error; err != nil {
			return nil, fmt.Errorf("failed to count sekolah: %w", err)
		}
		report["total_sekolah"] = totalSekolah

		var totalSekolahSD int64
		if err := s.db.WithContext(ctx).Table("ms_sekolah").Where("jenjang = ?", "SD").Count(&totalSekolahSD).Error; err != nil {
			return nil, fmt.Errorf("failed to count sekolah SD: %w", err)
		}
		report["total_sekolah_sd"] = totalSekolahSD

		var totalSekolahSMP int64
		if err := s.db.WithContext(ctx).Table("ms_sekolah").Where("jenjang = ?", "SMP").Count(&totalSekolahSMP).Error; err != nil {
			return nil, fmt.Errorf("failed to count sekolah SMP: %w", err)
		}
		report["total_sekolah_smp"] = totalSekolahSMP

		var totalLulus int64
		lulusQuery := s.db.WithContext(ctx).Table("ps_spmb").Where("UPPER(status_berkas) = 'DITERIMA' OR UPPER(status_berkas) = 'APPROVED'")
		if tahun != "" {
			lulusQuery = lulusQuery.Where("YEAR(created_at) = ?", tahun)
		}
		if err := lulusQuery.Count(&totalLulus).Error; err != nil {
			return nil, fmt.Errorf("failed to count lulus: %w", err)
		}
		report["total_lulus"] = totalLulus

		// 2. Jalur Distribution (Real data from active participants)
		type JalurDist struct {
			Name  string `json:"name"`
			Value int64  `json:"value"`
		}
		var jalurDist []JalurDist
		distQuery := s.db.WithContext(ctx).Table("ps_spmb").
			Select("COALESCE(mj.nama_jalur, 'Unknown') as name, COUNT(ps_spmb.id) as value").
			Joins("LEFT JOIN ms_jalurspmb mj ON ps_spmb.idjalur = mj.idjalur")

		if tahun != "" {
			distQuery = distQuery.Where("YEAR(ps_spmb.created_at) = ?", tahun)
		}

		if err := distQuery.Group("mj.nama_jalur").Scan(&jalurDist).Error; err != nil {
			return nil, fmt.Errorf("failed to get jalur distribution: %w", err)
		}
		report["jalur_distribution"] = jalurDist

		// 3. Verifikasi Trend
		type TrendData struct {
			Date       string `json:"date"`
			Verified   int64  `json:"verified"`
			Unverified int64  `json:"unverified"`
		}
		var trendData []TrendData

		trendSQL := `
			SELECT
				DATE_FORMAT(created_at, '%Y-%m') as date,
				SUM(CASE WHEN complete_datadiri = 1 AND complete_perwalian = 1 AND complete_berkas = 1 THEN 1 ELSE 0 END) as verified,
				SUM(CASE WHEN complete_datadiri = 0 OR complete_perwalian = 0 OR complete_berkas = 0 THEN 1 ELSE 0 END) as unverified
			FROM ps_spmb
		`
		if tahun != "" {
			trendSQL += fmt.Sprintf(" WHERE YEAR(created_at) = %s ", tahun)
		} else {
			trendSQL += " WHERE created_at >= DATE_SUB(NOW(), INTERVAL 12 MONTH) "
		}
		trendSQL += " GROUP BY date ORDER BY date ASC "

		if err := s.db.WithContext(ctx).Raw(trendSQL).Scan(&trendData).Error; err != nil {
			return nil, fmt.Errorf("failed to get trend data: %w", err)
		}
		report["verifikasi_trend"] = trendData

		// 4. Sekolah Ranking
		type SekolahRank struct {
			Nama  string `json:"nama"`
			Total int64  `json:"total"`
			Lulus int64  `json:"lulus"`
		}
		var sekolahRank []SekolahRank
		rankQuery := s.db.WithContext(ctx).Table("ps_spmb").
			Select("ms_sekolah.nama_sekolah as nama, COUNT(ps_spmb.id) as total, SUM(CASE WHEN (ps_spmb.status_berkas = 'DITERIMA' OR ps_spmb.status_berkas = 'approved') THEN 1 ELSE 0 END) as lulus").
			Joins("JOIN ms_sekolah ON ps_spmb.idsekolah1 = ms_sekolah.id")

		if tahun != "" {
			rankQuery = rankQuery.Where("YEAR(ps_spmb.created_at) = ?", tahun)
		}

		if err := rankQuery.Group("ms_sekolah.id, ms_sekolah.nama_sekolah").
			Order("total DESC").Limit(10).Scan(&sekolahRank).Error; err != nil {
			return nil, fmt.Errorf("failed to get sekolah ranking: %w", err)
		}
		report["sekolah_ranking"] = sekolahRank

		// 5. Kelulusan Per Jalur (Real data from active participants)
		type KelulusanJalur struct {
			Jalur      string `json:"jalur"`
			Lulus      int64  `json:"lulus"`
			TidakLulus int64  `json:"tidak_lulus"`
		}
		var kelulusanJalur []KelulusanJalur
		lulusJQuery := s.db.WithContext(ctx).Table("ps_spmb").
			Select("COALESCE(mj.nama_jalur, 'Unknown') as jalur, " +
				"SUM(CASE WHEN (UPPER(ps_spmb.status_berkas) IN ('DITERIMA', 'APPROVED')) THEN 1 ELSE 0 END) as lulus, " +
				"SUM(CASE WHEN (UPPER(ps_spmb.status_berkas) NOT IN ('DITERIMA', 'APPROVED')) THEN 1 ELSE 0 END) as tidak_lulus").
			Joins("LEFT JOIN ms_jalurspmb mj ON ps_spmb.idjalur = mj.idjalur")

		if tahun != "" {
			lulusJQuery = lulusJQuery.Where("YEAR(ps_spmb.created_at) = ?", tahun)
		}

		if err := lulusJQuery.Group("mj.nama_jalur").Scan(&kelulusanJalur).Error; err != nil {
			return nil, fmt.Errorf("failed to get kelulusan jalur: %w", err)
		}
		report["kelulusan_per_jalur"] = kelulusanJalur

		return report, nil
	}

	// Fallback/Original specialized reports
	switch reportType {
	case "peserta":
		var peserta []models.Peserta
		query := s.db.WithContext(ctx).Table("ps_spmb").Where("self_konfirmation = ?", true)

		if jenjang != "" {
			// Note: Assuming jenjang filter via school relation
			query = query.Joins("LEFT JOIN ms_sekolah s ON (ps_spmb.idsekolah1 = s.id OR ps_spmb.idsekolah2 = s.id)").
				Where("s.jenjang = ?", jenjang)
		}

		if tahun != "" {
			query = query.Where("YEAR(ps_spmb.created_at) = ?", tahun)
		}

		// Map back to models.Peserta struct structure if needed or fetch raw
		// For now simple count or list? The frontend probably expects a list.
		// Since we changed the model to match ps_spmb columns, we should make sure models.Peserta is correct.
		// Assuming models.Peserta is mapped to ps_spmb.
		err := query.Find(&peserta).Error
		if err != nil {
			return nil, fmt.Errorf("failed to get peserta report: %w", err)
		}
		report["peserta"] = peserta

	case "sekolah":
		var sekolah []models.Sekolah
		query := s.db.WithContext(ctx).Table("ms_sekolah")

		if jenjang != "" {
			query = query.Where("jenjang = ?", jenjang)
		}

		err := query.Find(&sekolah).Error
		if err != nil {
			return nil, fmt.Errorf("failed to get sekolah report: %w", err)
		}
		report["sekolah"] = sekolah
	}

	return report, nil
}

// GetBulkActionStats retrieves statistics for bulk operations
func (s *AdminSuperService) GetBulkActionStats(ctx context.Context, entityType string) (map[string]interface{}, error) {
	stats := make(map[string]interface{})

	var total, pending, verified int64

	switch entityType {
	case "peserta":
		s.db.WithContext(ctx).Table("ps_spmb").Count(&total)
		s.db.WithContext(ctx).Table("ps_spmb").Where("status_berkas IS NULL OR status_berkas = 'PENDING'").Count(&pending)
		s.db.WithContext(ctx).Table("ps_spmb").Where("status_berkas = 'DITERIMA'").Count(&verified)

	case "sekolah":
		s.db.WithContext(ctx).Table("ms_sekolah").Count(&total)
		s.db.WithContext(ctx).Table("ms_sekolah").Where("status = ?", 1).Count(&verified)

	default:
		s.db.WithContext(ctx).Table("ps_spmb").Count(&total)
	}

	stats["total"] = total
	stats["pending"] = pending
	stats["verified"] = verified

	return stats, nil
}

// LogActivity records an activity to audit logs
func (s *AdminSuperService) LogActivity(ctx context.Context, action, entityType string, entityID int, details string) {
	// Extract admin info from context is tricky if not passed explicitly, but usually handled by middleware or passed in context.
	// But here I don't have easy access to admin info unless I pass it.
	// For now let's just create a basic log entry.
	// Actually, typically the User/Admin ID is in context values (set by middleware).

	adminID, _ := ctx.Value("admin_id").(float64) // JWT often parses numbers as float64
	adminUsername, _ := ctx.Value("username").(string)
	role, _ := ctx.Value("role").(string)

	log := models.AuditLog{
		Action:        action,
		EntityType:    entityType,
		EntityID:      entityID,
		AdminID:       int(adminID),
		AdminUsername: adminUsername,
		AdminRole:     role,
		Details:       details,
		CreatedAt:     time.Now(),
	}

	// Create in background or same transaction
	// Using a new goroutine might be safer for performance but we want ensuring it's logged?
	// Let's just do it synchronously for now.
	s.db.WithContext(ctx).Create(&log)
}

// ExecuteBulkAction performs bulk operations
func (s *AdminSuperService) ExecuteBulkAction(ctx context.Context, adminID int, req models.BulkActionRequest) (map[string]interface{}, error) {
	result := make(map[string]interface{})
	var affected int64

	tx := s.db.WithContext(ctx).Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	switch req.EntityType {
	case "peserta":
		query := tx.Model(&models.Peserta{}).Where("id IN ?", req.IDs)

		switch req.Action {
		case "delete":
			res := query.Delete(&models.Peserta{})
			if res.Error != nil {
				tx.Rollback()
				return nil, fmt.Errorf("gagal menghapus peserta: %w", res.Error)
			}
			affected = res.RowsAffected

		case "accept_choice", "reject_choice":
			params, ok := req.Params.(map[string]interface{})
			if !ok {
				tx.Rollback()
				return nil, fmt.Errorf("parameter aksi pilihan sekolah tidak valid")
			}
			choiceFloat, ok := params["choice"].(float64)
			if !ok {
				tx.Rollback()
				return nil, fmt.Errorf("pilihan sekolah wajib dikirim")
			}
			catatan := ""
			if params["catatan"] != nil {
				catatan, _ = params["catatan"].(string)
			}
			action := "accept"
			if req.Action == "reject_choice" {
				action = "reject"
			}

			successCount := 0
			failures := []string{}
			for _, id := range req.IDs {
				if err := s.processPesertaChoice(ctx, tx, adminID, id, int(choiceFloat), action, catatan); err != nil {
					failures = append(failures, fmt.Sprintf("peserta %d: %s", id, err.Error()))
					continue
				}
				successCount++
			}
			if successCount == 0 {
				tx.Rollback()
				if len(failures) > 0 {
					return nil, fmt.Errorf("tidak ada pilihan sekolah yang berhasil diproses: %s", strings.Join(failures, "; "))
				}
				return nil, fmt.Errorf("tidak ada pilihan sekolah yang berhasil diproses")
			}
			if err := tx.Commit().Error; err != nil {
				return nil, err
			}
			result["affected"] = successCount
			result["message"] = fmt.Sprintf("Berhasil memproses %d dari %d pilihan sekolah", successCount, len(req.IDs))
			if len(failures) > 0 {
				result["warning"] = strings.Join(failures, "; ")
			}
			return result, nil

		case "verify":
			// Assuming params contains status
			params, ok := req.Params.(map[string]interface{})
			status := "TERVERIFIKASI" // Default
			catatan := ""
			if ok {
				if params["status"] != nil {
					status = params["status"].(string)
				}
				if params["catatan"] != nil {
					catatan = params["catatan"].(string)
				}
			}

			verifyReq := &models.VerifyBerkasRequest{
				Status:  status,
				Catatan: catatan,
			}

			successCount := 0
			// Process each participant through unified logic
			for _, id := range req.IDs {
				targetSchoolID := 0
				_ = s.db.WithContext(ctx).Raw(`
					SELECT idsekolah
					FROM ps_jalur
					WHERE idps = (
						SELECT idps FROM ps_spmb WHERE id = ?
					)
					AND status_spmb = 0
					ORDER BY pilihan ASC, id ASC
					LIMIT 1
				`, id).Scan(&targetSchoolID)

				if targetSchoolID == 0 {
					p, errP := s.pesertaRepo.FindByID(ctx, id)
					if errP != nil {
						continue
					}
					if p.IDSekolah1 != nil {
						targetSchoolID = *p.IDSekolah1
					} else if p.IDSekolah2 != nil {
						targetSchoolID = *p.IDSekolah2
					}
				}

				if targetSchoolID == 0 {
					continue
				}

				errV := s.adminSekolahService.VerifyBerkas(ctx, id, targetSchoolID, adminID, "superadmin", verifyReq)
				if errV != nil {
					// We might want to log this but continue bulk action
					continue
				}
				successCount++
			}

			tx.Commit() // Commit what was done so far (VerifyBerkas handles its own transactions internally, so this might be tricky)
			// Actually, VerifyBerkas uses s.db.Transaction.
			// If we are ALREADY in a transaction from ExecuteBulkAction,
			// the inner Transaction will create a Savepoint.

			result["affected"] = successCount
			result["message"] = fmt.Sprintf("Berhasil memproses %d dari %d peserta", successCount, len(req.IDs))
			return result, nil

		default:
			tx.Rollback()
			return nil, fmt.Errorf("aksi tidak dikenal: %s", req.Action)
		}

	case "sekolah":
		query := tx.Model(&models.Sekolah{}).Where("id IN ?", req.IDs)

		switch req.Action {
		case "delete":
			res := query.Delete(&models.Sekolah{})
			if res.Error != nil {
				tx.Rollback()
				return nil, fmt.Errorf("gagal menghapus sekolah: %w", res.Error)
			}
			affected = res.RowsAffected

		case "activate":
			res := query.Updates(map[string]interface{}{"status": 1, "updated_at": time.Now()})
			if res.Error != nil {
				tx.Rollback()
				return nil, fmt.Errorf("gagal mengaktifkan sekolah: %w", res.Error)
			}
			affected = res.RowsAffected

		case "deactivate":
			res := query.Updates(map[string]interface{}{"status": 0, "updated_at": time.Now()})
			if res.Error != nil {
				tx.Rollback()
				return nil, fmt.Errorf("gagal menonaktifkan sekolah: %w", res.Error)
			}
			affected = res.RowsAffected

		default:
			tx.Rollback()
			return nil, fmt.Errorf("aksi tidak dikenal: %s", req.Action)
		}

	default:
		tx.Rollback()
		return nil, fmt.Errorf("entitas tidak dikenal: %s", req.EntityType)
	}

	if err := tx.Commit().Error; err != nil {
		return nil, fmt.Errorf("gagal menyimpan perubahan: %w", err)
	}

	result["affected"] = affected
	return result, nil
}

// GetBulkActionPreview previews bulk action results
func (s *AdminSuperService) GetBulkActionPreview(ctx context.Context, req interface{}) (map[string]interface{}, error) {
	preview := make(map[string]interface{})

	// For now, just return empty preview - implement properly later
	return preview, nil
}

// GetMasterData retrieves master data by type
func (s *AdminSuperService) GetMasterData(ctx context.Context, dataType string) (interface{}, error) {
	switch dataType {
	case "agama":
		var data []models.Agama
		err := s.db.WithContext(ctx).Find(&data).Error
		if err != nil {
			return nil, fmt.Errorf("failed to get agama: %w", err)
		}
		return data, nil

	case "pekerjaan":
		var data []models.Pekerjaan
		err := s.db.WithContext(ctx).Find(&data).Error
		if err != nil {
			return nil, fmt.Errorf("failed to get pekerjaan: %w", err)
		}
		return data, nil

	case "pendidikan":
		var data []models.Pendidikan
		err := s.db.WithContext(ctx).Find(&data).Error
		if err != nil {
			return nil, fmt.Errorf("failed to get pendidikan: %w", err)
		}
		return data, nil

	case "khusus":
		var data []models.Khusus
		err := s.db.WithContext(ctx).Find(&data).Error
		if err != nil {
			return nil, fmt.Errorf("failed to get khusus: %w", err)
		}
		return data, nil

	case "transport":
		var data []models.Transport
		err := s.db.WithContext(ctx).Find(&data).Error
		if err != nil {
			return nil, fmt.Errorf("failed to get transport: %w", err)
		}
		return data, nil

	case "kelurahan":
		var data []models.Kelurahan
		err := s.db.WithContext(ctx).Find(&data).Error
		if err != nil {
			return nil, fmt.Errorf("failed to get kelurahan: %w", err)
		}
		return data, nil

	case "kecamatan":
		var data []models.Kecamatan
		err := s.db.WithContext(ctx).Find(&data).Error
		if err != nil {
			return nil, fmt.Errorf("failed to get kecamatan: %w", err)
		}
		return data, nil

	case "irisan":
		var data []models.Irisan
		err := s.db.WithContext(ctx).Find(&data).Error
		if err != nil {
			return nil, fmt.Errorf("failed to get irisan: %w", err)
		}
		return data, nil

	case "jalur":
		var data []models.JalurSPMB
		err := s.db.WithContext(ctx).Find(&data).Error
		if err != nil {
			return nil, fmt.Errorf("failed to get jalur: %w", err)
		}
		return data, nil

	default:
		return []interface{}{}, fmt.Errorf("unknown data type: %s", dataType)
	}
}

// CreateMasterData creates new master data entry
func (s *AdminSuperService) CreateMasterData(ctx context.Context, dataType string, data interface{}) error {
	dataMap, ok := data.(map[string]interface{})
	if !ok {
		return fmt.Errorf("invalid data format")
	}

	// Safe string extraction helper
	getString := func(key string) string {
		if v, ok := dataMap[key]; ok && v != nil {
			if s, ok := v.(string); ok {
				return strings.TrimSpace(s)
			}
		}
		return ""
	}

	nama := getString("nama")
	if nama == "" {
		return fmt.Errorf("field 'nama' tidak boleh kosong")
	}

	switch dataType {
	case "agama":
		var count int64
		s.db.WithContext(ctx).Model(&models.Agama{}).Where("LOWER(nama_agama) = LOWER(?)", nama).Count(&count)
		if count > 0 {
			return fmt.Errorf("data sudah ada: %s", nama)
		}
		newData := models.Agama{
			IDAgama:   s.getNextID(ctx, "ms_agama", "idagama"),
			NamaAgama: nama,
		}
		return s.db.WithContext(ctx).Create(&newData).Error

	case "pekerjaan":
		var count int64
		s.db.WithContext(ctx).Model(&models.Pekerjaan{}).Where("LOWER(nama_pekerjaan) = LOWER(?)", nama).Count(&count)
		if count > 0 {
			return fmt.Errorf("data sudah ada: %s", nama)
		}
		newData := models.Pekerjaan{
			IDPekerjaan:   s.getNextID(ctx, "ms_pekerjaan", "idpekerjaan"),
			NamaPekerjaan: nama,
		}
		return s.db.WithContext(ctx).Create(&newData).Error

	case "pendidikan":
		var count int64
		s.db.WithContext(ctx).Model(&models.Pendidikan{}).Where("LOWER(nama_pendidikan) = LOWER(?)", nama).Count(&count)
		if count > 0 {
			return fmt.Errorf("data sudah ada: %s", nama)
		}
		newData := models.Pendidikan{
			IDPendidikan:   s.getNextID(ctx, "ms_pendidikan", "idpendidikan"),
			NamaPendidikan: nama,
		}
		return s.db.WithContext(ctx).Create(&newData).Error

	case "khusus":
		var count int64
		s.db.WithContext(ctx).Model(&models.Khusus{}).Where("LOWER(nama_khusus) = LOWER(?)", nama).Count(&count)
		if count > 0 {
			return fmt.Errorf("data sudah ada: %s", nama)
		}
		newData := models.Khusus{
			IDKhusus:   s.getNextID(ctx, "ms_khusus", "idkhusus"),
			NamaKhusus: nama,
		}
		return s.db.WithContext(ctx).Create(&newData).Error

	case "transport":
		var count int64
		s.db.WithContext(ctx).Model(&models.Transport{}).Where("LOWER(nama_transport) = LOWER(?)", nama).Count(&count)
		if count > 0 {
			return fmt.Errorf("data sudah ada: %s", nama)
		}
		newData := models.Transport{
			IDTransport:   s.getNextID(ctx, "ms_transport", "idtransport"),
			NamaTransport: nama,
		}
		return s.db.WithContext(ctx).Create(&newData).Error

	case "kelurahan":
		var count int64
		s.db.WithContext(ctx).Model(&models.Kelurahan{}).Where("LOWER(namekelurahan) = LOWER(?)", nama).Count(&count)
		if count > 0 {
			return fmt.Errorf("data sudah ada: %s", nama)
		}
		kelData := models.Kelurahan{
			ID:            s.getNextID(ctx, "ms_kelurahan", "id"),
			IDKelurahan:   s.getNextID(ctx, "ms_kelurahan", "idkelurahan"),
			IDKecamatan:   1, // Default to Batam Kota or similar if not provided
			NamaKelurahan: nama,
		}
		if idk, ok := dataMap["idkecamatan"].(float64); ok {
			kelData.IDKecamatan = int(idk)
		}
		// Attempt to fetch kecamatan name if IDKecamatan is provided
		if kelData.IDKecamatan != 0 {
			var kecamatan models.Kecamatan
			if err := s.db.WithContext(ctx).Where("idkecamatan = ?", kelData.IDKecamatan).First(&kecamatan).Error; err == nil {
				kelData.NamaKecamatan = &kecamatan.NamaKecamatan
			}
		}
		return s.db.WithContext(ctx).Create(&kelData).Error

	case "kecamatan":
		var count int64
		s.db.WithContext(ctx).Model(&models.Kecamatan{}).Where("LOWER(nama_kecamatan) = LOWER(?)", nama).Count(&count)
		if count > 0 {
			return fmt.Errorf("data sudah ada: %s", nama)
		}
		newData := models.Kecamatan{
			ID:            s.getNextID(ctx, "ms_kecamatan", "id"),
			IDKecamatan:   s.getNextID(ctx, "ms_kecamatan", "idkecamatan"),
			NamaKecamatan: nama,
		}
		return s.db.WithContext(ctx).Create(&newData).Error

	case "irisan":
		var count int64
		s.db.WithContext(ctx).Model(&models.Irisan{}).Where("LOWER(nama_irisan) = LOWER(?)", nama).Count(&count)
		if count > 0 {
			return fmt.Errorf("data sudah ada: %s", nama)
		}
		newData := models.Irisan{
			ID:         s.getNextID(ctx, "ms_irisan", "id"),
			IDIrisan:   s.getNextID(ctx, "ms_irisan", "idirisan"),
			NamaIrisan: nama,
		}
		return s.db.WithContext(ctx).Create(&newData).Error

	case "jalur":
		jenjang := getString("jenjang")
		if jenjang == "" {
			return fmt.Errorf("field 'jenjang' wajib diisi untuk data jalur (SD atau SMP)")
		}
		if jenjang != "SD" && jenjang != "SMP" {
			return fmt.Errorf("jenjang harus 'SD' atau 'SMP', diterima: '%s'", jenjang)
		}

		// Support for kuota and deskripsi
		var kuota int
		if v, ok := dataMap["kuota"]; ok {
			if f, ok := v.(float64); ok {
				kuota = int(f)
			} else if i, ok := v.(int); ok {
				kuota = i
			}
		}
		deskripsi := getString("deskripsi")

		var count int64
		s.db.WithContext(ctx).Model(&models.JalurSPMB{}).Where("LOWER(nama_jalur) = LOWER(?) AND jenjang = ?", nama, jenjang).Count(&count)
		if count > 0 {
			return fmt.Errorf("data jalur '%s' untuk jenjang '%s' sudah ada", nama, jenjang)
		}

		newData := models.JalurSPMB{
			ID:                int32(s.getNextID(ctx, "ms_jalurspmb", "idjalur")),
			NamaJalur:         nama,
			Jenjang:           jenjang,
			Kuota:             kuota,
			Deskripsi:         deskripsi,
			TanggalBuka:       time.Now(),
			TanggalTutup:      time.Now().AddDate(1, 0, 0),
			TanggalPengumuman: time.Now().AddDate(1, 0, 1),
			Status:            1,
		}
		return s.db.WithContext(ctx).Create(&newData).Error

	default:
		return fmt.Errorf("unknown data type: %s", dataType)
	}
}

// Helper function to get next ID
func (s *AdminSuperService) getNextID(ctx context.Context, table, idField string) int {
	var maxID int
	query := fmt.Sprintf("SELECT MAX(%s) as max_id FROM %s", idField, table)
	s.db.WithContext(ctx).Raw(query).Scan(&maxID)
	return maxID + 1
}

// UpdateMasterData updates master data entry
func (s *AdminSuperService) UpdateMasterData(ctx context.Context, dataType string, id int, data interface{}) error {
	dataMap, ok := data.(map[string]interface{})
	if !ok {
		return fmt.Errorf("invalid data format")
	}

	// Safe extraction helpers
	getString := func(key string) string {
		if v, ok := dataMap[key]; ok && v != nil {
			if s, ok := v.(string); ok {
				return strings.TrimSpace(s)
			}
		}
		return ""
	}

	updates := make(map[string]interface{})
	nama := getString("nama")
	if nama != "" {
		switch dataType {
		case "kelurahan":
			updates["namekelurahan"] = nama
		case "kecamatan":
			updates["nama_kecamatan"] = nama
		case "irisan":
			updates["nama_irisan"] = nama
		case "jalur":
			updates["nama_jalur"] = nama
		case "agama":
			updates["nama_agama"] = nama
		case "pekerjaan":
			updates["nama_pekerjaan"] = nama
		case "pendidikan":
			updates["nama_pendidikan"] = nama
		case "khusus":
			updates["nama_khusus"] = nama
		case "transport":
			updates["nama_transport"] = nama
		}
	}
	updates["updated_at"] = time.Now()

	switch dataType {
	case "agama":
		return s.db.WithContext(ctx).Model(&models.Agama{}).Where("id = ?", id).Updates(updates).Error
	case "pekerjaan":
		return s.db.WithContext(ctx).Model(&models.Pekerjaan{}).Where("id = ?", id).Updates(updates).Error
	case "pendidikan":
		return s.db.WithContext(ctx).Model(&models.Pendidikan{}).Where("id = ?", id).Updates(updates).Error
	case "khusus":
		return s.db.WithContext(ctx).Model(&models.Khusus{}).Where("id = ?", id).Updates(updates).Error
	case "transport":
		return s.db.WithContext(ctx).Model(&models.Transport{}).Where("id = ?", id).Updates(updates).Error
	case "kelurahan":
		if idk, ok := dataMap["idkecamatan"].(float64); ok {
			updates["idkecamatan"] = int(idk)
		}
		return s.db.WithContext(ctx).Model(&models.Kelurahan{}).Where("id = ?", id).Updates(updates).Error
	case "kecamatan":
		return s.db.WithContext(ctx).Model(&models.Kecamatan{}).Where("id = ?", id).Updates(updates).Error
	case "irisan":
		return s.db.WithContext(ctx).Model(&models.Irisan{}).Where("id = ?", id).Updates(updates).Error
	case "jalur":
		if jenjang := getString("jenjang"); jenjang != "" {
			updates["jenjang"] = jenjang
		}
		if v, ok := dataMap["kuota"]; ok {
			if f, ok := v.(float64); ok {
				updates["kuota"] = int(f)
			}
		}
		if desk := getString("deskripsi"); desk != "" {
			updates["deskripsi"] = desk
		}
		return s.db.WithContext(ctx).Model(&models.JalurSPMB{}).Where("id = ?", id).Updates(updates).Error
	default:
		return fmt.Errorf("unknown data type: %s", dataType)
	}
}

// DeleteMasterData deletes master data entry
func (s *AdminSuperService) DeleteMasterData(ctx context.Context, dataType string, id int) error {
	switch dataType {
	case "agama":
		result := s.db.WithContext(ctx).Where("id = ?", id).Delete(&models.Agama{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return fmt.Errorf("agama with ID %d not found", id)
		}
		return nil

	case "pekerjaan":
		result := s.db.WithContext(ctx).Where("id = ?", id).Delete(&models.Pekerjaan{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return fmt.Errorf("pekerjaan with ID %d not found", id)
		}
		return nil

	case "pendidikan":
		result := s.db.WithContext(ctx).Where("id = ?", id).Delete(&models.Pendidikan{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return fmt.Errorf("pendidikan with ID %d not found", id)
		}
		return nil

	case "khusus":
		result := s.db.WithContext(ctx).Where("id = ?", id).Delete(&models.Khusus{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return fmt.Errorf("khusus with ID %d not found", id)
		}
		return nil

	case "transport":
		result := s.db.WithContext(ctx).Where("id = ?", id).Delete(&models.Transport{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return fmt.Errorf("transport with ID %d not found", id)
		}
		return nil

	case "kelurahan":
		result := s.db.WithContext(ctx).Where("id = ?", id).Delete(&models.Kelurahan{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return fmt.Errorf("kelurahan with ID %d not found", id)
		}
		return nil

	case "kecamatan":
		result := s.db.WithContext(ctx).Where("id = ?", id).Delete(&models.Kecamatan{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return fmt.Errorf("kecamatan with ID %d not found", id)
		}
		return nil

	case "irisan":
		result := s.db.WithContext(ctx).Where("id = ?", id).Delete(&models.Irisan{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return fmt.Errorf("irisan with ID %d not found", id)
		}
		return nil

	case "jalur":
		result := s.db.WithContext(ctx).Where("id = ?", id).Delete(&models.JalurSPMB{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return fmt.Errorf("jalur with ID %d not found", id)
		}
		return nil

	default:
		return fmt.Errorf("unknown data type: %s", dataType)
	}
}

// GetExport exports data in various formats
func (s *AdminSuperService) GetExport(ctx context.Context, dataType, jenjang, format, year, statusVerifikasi, statusKelulusan string) ([]byte, error) {
	switch dataType {
	case "sekolah":
		return s.exportSekolah(ctx, jenjang, format)
	case "jalur":
		return s.exportJalur(ctx, jenjang, format)
	case "admin":
		return s.exportAdmin(ctx, format)
	case "peserta":
		return s.exportPeserta(ctx, jenjang, format, statusVerifikasi, statusKelulusan)
	default:
		return nil, fmt.Errorf("tipe data tidak dikenali: %s", dataType)
	}
}

// â”€â”€ Sekolah Export â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
func (s *AdminSuperService) exportSekolah(ctx context.Context, jenjang, format string) ([]byte, error) {
	var sekolah []models.Sekolah
	query := s.db.WithContext(ctx).Table("ms_sekolah").
		Select("ms_sekolah.*, ms_kelurahan.nama_kecamatan as kecamatan").
		Joins("LEFT JOIN ms_kelurahan ON ms_sekolah.idkelurahan = ms_kelurahan.idkelurahan")

	if jenjang != "" {
		query = query.Where("ms_sekolah.jenjang = ?", jenjang)
	}
	if err := query.Order("ms_sekolah.id ASC").Find(&sekolah).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil data sekolah: %w", err)
	}

	headers := []string{"ID", "NPSN", "Nama Sekolah", "Jenjang", "Kecamatan", "Alamat", "No Telp", "Website",
		"Total Kuota", "Kuota Zonasi", "Kuota Afirmasi", "Kuota Perpindahan", "Kuota Prestasi", "Status", "Dibuat"}

	var rows [][]string
	for _, s := range sekolah {
		alamat := ""
		if s.Alamat != nil {
			alamat = *s.Alamat
		}
		telp := ""
		if s.NoTelp != nil {
			telp = *s.NoTelp
		}
		web := ""
		if s.Website != nil {
			web = *s.Website
		}
		status := "Aktif"
		if s.Status != 1 {
			status = "Nonaktif"
		}
		rows = append(rows, []string{
			strconv.Itoa(s.ID), s.NPSN, s.NamaSekolah, s.Jenjang, s.Kecamatan,
			alamat, telp, web,
			strconv.Itoa(s.TotalQuota),
			strconv.Itoa(s.QuotaZonasi), strconv.Itoa(s.QuotaAfirmasi),
			strconv.Itoa(s.QuotaPerpindahan), strconv.Itoa(s.QuotaPrestasi),
			status, s.CreatedAt.Format("2006-01-02 15:04"),
		})
	}

	return buildFile(format, "Data Sekolah", headers, rows)
}

// â”€â”€ Jalur Export â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
func (s *AdminSuperService) exportJalur(ctx context.Context, jenjang, format string) ([]byte, error) {
	var jalur []models.JalurSPMB
	query := s.db.WithContext(ctx)
	if jenjang != "" {
		query = query.Where("jenjang = ?", jenjang)
	}
	if err := query.Order("id ASC").Find(&jalur).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil data jalur: %w", err)
	}

	headers := []string{"ID", "ID Jalur", "Nama Jalur", "Jenjang", "Kuota",
		"Tanggal Buka", "Tanggal Tutup", "Tanggal Pengumuman", "Status", "Deskripsi"}

	var rows [][]string
	for _, j := range jalur {
		status := "Aktif"
		if j.Status != 1 {
			status = "Nonaktif"
		}
		rows = append(rows, []string{
			strconv.Itoa(int(j.ID)), strconv.Itoa(int(j.ID)), j.NamaJalur, j.Jenjang,
			strconv.Itoa(j.Kuota),
			j.TanggalBuka.Format("2006-01-02"), j.TanggalTutup.Format("2006-01-02"),
			j.TanggalPengumuman.Format("2006-01-02"),
			status, j.Deskripsi,
		})
	}

	return buildFile(format, "Data Jalur", headers, rows)
}

// â”€â”€ Admin Export â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
func (s *AdminSuperService) exportAdmin(ctx context.Context, format string) ([]byte, error) {
	var admins []models.AdminUser
	if err := s.db.WithContext(ctx).Order("id ASC").Find(&admins).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil data admin: %w", err)
	}

	headers := []string{"ID", "Username", "Email", "Nama Lengkap", "Role", "Telepon",
		"Aktif", "Login Terakhir", "Dibuat"}

	var rows [][]string
	for _, a := range admins {
		aktif := "Ya"
		if !a.IsActive {
			aktif = "Tidak"
		}
		lastLogin := "-"
		if a.LastLogin != nil {
			lastLogin = a.LastLogin.Format("2006-01-02 15:04")
		}
		rows = append(rows, []string{
			strconv.Itoa(a.ID), a.Username, a.Email, a.FullName, a.Role, a.Phone,
			aktif, lastLogin, a.CreatedAt.Format("2006-01-02 15:04"),
		})
	}

	return buildFile(format, "Data Admin", headers, rows)
}

// â”€â”€ Peserta Export â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
func (s *AdminSuperService) exportPeserta(ctx context.Context, jenjang, format, statusVerifikasi, statusKelulusan string) ([]byte, error) {
	type PesertaRow struct {
		ID              int       `gorm:"column:id"`
		NoPendaftaran   string    `gorm:"column:no_pendaftaran"`
		Nama            string    `gorm:"column:nama_lengkap"`
		NIK             string    `gorm:"column:nik"`
		NISN            string    `gorm:"column:nisn"`
		JenisKelamin    string    `gorm:"column:jenis_kelamin"`
		TempatLahir     string    `gorm:"column:tempat_lahir"`
		TanggalLahir    string    `gorm:"column:tanggal_lahir"`
		Alamat          string    `gorm:"column:alamat"`
		Kecamatan       string    `gorm:"column:kecamatan"`
		AsalSekolah     string    `gorm:"column:asal_sekolah"`
		NamaJalur       string    `gorm:"column:nama_jalur"`
		NamaSekolah1    string    `gorm:"column:nama_sekolah1"`
		NamaSekolah2    string    `gorm:"column:nama_sekolah2"`
		SekolahDiterima string    `gorm:"column:sekolah_diterima"`
		StatusBerkas    string    `gorm:"column:status_berkas"`
		StatusOTP       string    `gorm:"column:status_otp"`
		CreatedAt       time.Time `gorm:"column:created_at"`
	}

	var peserta []PesertaRow
	query := s.db.WithContext(ctx).Table("ps_spmb").
		Select("ps_spmb.*, mj.nama_jalur, ms1.nama_sekolah as nama_sekolah1, ms2.nama_sekolah as nama_sekolah2, IF(au.otp_verified_at IS NULL, 'Belum', 'Sudah') as status_otp").
		Joins("LEFT JOIN ms_jalurspmb mj ON ps_spmb.idjalur = mj.idjalur").
		Joins("LEFT JOIN ms_sekolah ms1 ON ps_spmb.idsekolah1 = ms1.id").
		Joins("LEFT JOIN ms_sekolah ms2 ON ps_spmb.idsekolah2 = ms2.id").
		Joins("LEFT JOIN auth_users au ON ps_spmb.idps = au.id")

	if jenjang != "" {
		query = query.Where("(ms1.jenjang = ? OR ms2.jenjang = ?)", jenjang, jenjang)
	}

	if statusVerifikasi != "" {
		if statusVerifikasi == "verified" {
			query = query.Where("status_berkas = ?", "VERIFIED")
		} else {
			query = query.Where("status_berkas != ?", "VERIFIED")
		}
	}

	if statusKelulusan != "" {
		if statusKelulusan == "lulus" {
			query = query.Where("sekolah_diterima != ''")
		} else {
			query = query.Where("sekolah_diterima = ''")
		}
	}

	if err := query.Order("id ASC").Find(&peserta).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil data peserta: %w", err)
	}

	headers := []string{
		"ID", "No Pendaftaran", "Nama", "NIK", "NISN", "JK",
		"Tempat Lahir", "Tanggal Lahir", "Alamat", "Kecamatan",
		"Asal Sekolah", "Jalur", "Pilihan 1", "Pilihan 2",
		"Diterima Di", "Status Berkas", "Verif OTP", "Tanggal Daftar",
	}

	var rows [][]string
	for _, p := range peserta {
		rows = append(rows, []string{
			strconv.Itoa(p.ID), p.NoPendaftaran, p.Nama, p.NIK, p.NISN, p.JenisKelamin,
			p.TempatLahir, p.TanggalLahir, p.Alamat, p.Kecamatan,
			p.AsalSekolah, p.NamaJalur, p.NamaSekolah1, p.NamaSekolah2,
			p.SekolahDiterima, p.StatusBerkas, p.StatusOTP, p.CreatedAt.Format("2006-01-02 15:04"),
		})
	}

	return buildFile(format, "Data Peserta", headers, rows)
}

// â”€â”€ File Builder (Excel / CSV / JSON) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
func buildFile(format, sheetName string, headers []string, rows [][]string) ([]byte, error) {
	switch format {
	case "excel":
		return buildExcel(sheetName, headers, rows)
	case "csv":
		return buildCSV(headers, rows)
	default:
		return buildJSON(headers, rows)
	}
}

func buildExcel(sheetName string, headers []string, rows [][]string) ([]byte, error) {
	f := excelize.NewFile()
	defer f.Close()

	// Rename default sheet
	f.SetSheetName("Sheet1", sheetName)

	// Header style
	hdrStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Size: 11, Color: "#FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#1E293B"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
		Border: []excelize.Border{
			{Type: "bottom", Color: "#CBD5E1", Style: 1},
		},
	})

	// Write headers
	for i, h := range headers {
		cell, _ := excelize.CoordinatesToCellName(i+1, 1)
		f.SetCellValue(sheetName, cell, h)
		f.SetCellStyle(sheetName, cell, cell, hdrStyle)
	}

	// Data style
	dataStyle, _ := f.NewStyle(&excelize.Style{
		Alignment: &excelize.Alignment{Vertical: "center"},
		Border: []excelize.Border{
			{Type: "bottom", Color: "#E2E8F0", Style: 1},
		},
	})

	// Write rows
	for ri, row := range rows {
		for ci, val := range row {
			cell, _ := excelize.CoordinatesToCellName(ci+1, ri+2)
			f.SetCellValue(sheetName, cell, val)
			f.SetCellStyle(sheetName, cell, cell, dataStyle)
		}
	}

	// Auto-width columns
	for i := range headers {
		col, _ := excelize.ColumnNumberToName(i + 1)
		maxW := float64(len(headers[i])) + 4
		for _, row := range rows {
			if i < len(row) && float64(len(row[i]))+2 > maxW {
				maxW = float64(len(row[i])) + 2
			}
		}
		if maxW > 50 {
			maxW = 50
		}
		f.SetColWidth(sheetName, col, col, maxW)
	}

	var buf bytes.Buffer
	if err := f.Write(&buf); err != nil {
		return nil, fmt.Errorf("gagal menulis file excel: %w", err)
	}
	return buf.Bytes(), nil
}

func buildCSV(headers []string, rows [][]string) ([]byte, error) {
	var buf bytes.Buffer
	// UTF-8 BOM for Excel compatibility
	buf.Write([]byte{0xEF, 0xBB, 0xBF})
	w := csv.NewWriter(&buf)
	if err := w.Write(headers); err != nil {
		return nil, err
	}
	for _, row := range rows {
		if err := w.Write(row); err != nil {
			return nil, err
		}
	}
	w.Flush()
	if err := w.Error(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func buildJSON(headers []string, rows [][]string) ([]byte, error) {
	var result []map[string]string
	for _, row := range rows {
		entry := make(map[string]string)
		for i, h := range headers {
			if i < len(row) {
				entry[h] = row[i]
			}
		}
		result = append(result, entry)
	}
	return json.MarshalIndent(map[string]interface{}{"data": result, "total": len(result)}, "", "  ")
}

// GetExportCount gets count of records to be exported
func (s *AdminSuperService) GetExportCount(ctx context.Context, params map[string]string) (map[string]interface{}, error) {
	countMap := make(map[string]interface{})
	dataType := params["type"]
	jenjang := params["jenjang"]
	statusVerif := params["status_verifikasi"]
	statusLulus := params["status_kelulusan"]

	var total int64
	var err error

	switch dataType {
	case "peserta":
		query := s.db.WithContext(ctx).Table("ps_spmb")
		if jenjang != "" {
			query = query.Joins("LEFT JOIN ms_sekolah s1 ON ps_spmb.idsekolah1 = s1.id").
				Joins("LEFT JOIN ms_sekolah s2 ON ps_spmb.idsekolah2 = s2.id").
				Where("(s1.jenjang = ? OR s2.jenjang = ?)", jenjang, jenjang)
		}
		if statusVerif != "" {
			if statusVerif == "verified" {
				query = query.Where("status_berkas = ?", "VERIFIED")
			} else {
				query = query.Where("status_berkas != ?", "VERIFIED")
			}
		}
		if statusLulus != "" {
			if statusLulus == "lulus" {
				query = query.Where("sekolah_diterima != ''")
			} else {
				query = query.Where("sekolah_diterima = ''")
			}
		}
		err = query.Count(&total).Error

	case "sekolah":
		query := s.db.WithContext(ctx).Table("ms_sekolah")
		if jenjang != "" {
			query = query.Where("jenjang = ?", jenjang)
		}
		err = query.Count(&total).Error

	case "jalur":
		query := s.db.WithContext(ctx).Table("ms_jalurspmb")
		if jenjang != "" {
			query = query.Where("jenjang = ?", jenjang)
		}
		err = query.Count(&total).Error

	case "admin":
		err = s.db.WithContext(ctx).Table("admin_users").Count(&total).Error

	default:
		err = s.db.WithContext(ctx).Table("ps_spmb").Count(&total).Error
	}

	if err != nil {
		return nil, fmt.Errorf("failed to count data: %w", err)
	}

	countMap["count"] = total
	return countMap, nil
}

// GetSystemSettings retrieves system settings
func (s *AdminSuperService) GetSystemSettings(ctx context.Context) (map[string]interface{}, error) {
	var setting models.SystemSetting

	// Auto create table/columns if they don't exist
	s.db.WithContext(ctx).AutoMigrate(&models.SystemSetting{})

	err := s.db.WithContext(ctx).First(&setting).Error
	if err != nil {
		// Create default if not found
		setting = models.SystemSetting{
			RegistrationOpen:     true,
			CurrentYear:          "2025/2026",
			MaxSchools:           2,
			MaintenanceMode:      false,
			SdMinAgeYears:        6,
			SdPriorityAgeYears:   7,
			SdSpecialMinMonths:   66,
			SmpMaxAgeYears:       15,
			AgeValidationEnabled: true,
			AllowAgeOverride:     true,
		}
		s.db.WithContext(ctx).Create(&setting)
	}

	// Helper to format date string from DB (often RFC3339) to YYYY-MM-DD for frontend
	formatDate := func(dateStr string) string {
		if len(dateStr) >= 10 {
			return dateStr[:10]
		}
		return dateStr
	}

	settings := map[string]interface{}{
		"registration_open":        setting.RegistrationOpen,
		"current_year":             setting.CurrentYear,
		"site_name":                setting.SiteName,
		"site_description":         setting.SiteDescription,
		"academic_year_start":      formatDate(setting.AcademicYearStart),
		"academic_year_end":        formatDate(setting.AcademicYearEnd),
		"registration_start":       formatDate(setting.RegistrationStart),
		"registration_end":         formatDate(setting.RegistrationEnd),
		"registration_cutoff_date": formatDate(setting.RegistrationCutoffDate),
		"max_schools":              setting.MaxSchools,
		"allow_multiple_choices":   setting.AllowMultipleChoices,
		"max_school_choices":       setting.MaxSchoolChoices,
		"sd_min_age_years":         setting.SdMinAgeYears,
		"sd_priority_age_years":    setting.SdPriorityAgeYears,
		"sd_special_min_months":    setting.SdSpecialMinMonths,
		"smp_max_age_years":        setting.SmpMaxAgeYears,
		"age_validation_enabled":   setting.AgeValidationEnabled,
		"allow_age_override":       setting.AllowAgeOverride,
		"maintenance_mode":         setting.MaintenanceMode,
		"maintenance_message":      setting.MaintenanceMessage,
		"enable_captcha":           setting.EnableCaptcha,
		"session_timeout":          setting.SessionTimeout,
		"max_login_attempts":       setting.MaxLoginAttempts,
		"password_min_length":      setting.PasswordMinLength,
		"email_notifications":      setting.EmailNotifications,
		"sms_notifications":        setting.SmsNotifications,
		"admin_email":              setting.AdminEmail,
		"notification_email":       setting.NotificationEmail,
		"smtp_host":                setting.SmtpHost,
		"smtp_port":                setting.SmtpPort,
		"smtp_username":            setting.SmtpUsername,
		"timezone":                 setting.Timezone,
		"date_format":              setting.DateFormat,
		"time_format":              setting.TimeFormat,
		"language":                 setting.Language,
		"items_per_page":           setting.ItemsPerPage,
		"enable_audit_logs":        setting.EnableAuditLogs,
		"log_retention_days":       setting.LogRetentionDays,
		"auto_verify_account":      setting.AutoVerifyAccount,
		"enable_api":               setting.EnableApi,
		"api_rate_limit":           setting.ApiRateLimit,
		"enable_cache":             setting.EnableCache,
		"cache_ttl":                setting.CacheTTL,
		"backup_enabled":           setting.BackupEnabled,
		"backup_schedule":          setting.BackupSchedule,
		"backup_retention":         setting.BackupRetention,
		"ai_enabled":               setting.AiEnabled,
		"ai_provider":              setting.AiProvider,
		"ai_model":                 setting.AiModel,
		"ai_url":                   setting.AiUrl,
		"ai_api_key":               setting.AiApiKey,
		"verification_mode_kk":     setting.VerificationModeKK,
		"ollama_model":             setting.OllamaModel,
		"ollama_url":               setting.OllamaUrl,
		"gemini_model":             setting.GeminiModel,
		"gemini_api_key":           setting.GeminiApiKey,
		"navbar_logo":              setting.NavbarLogo,
		"footer_logo":              setting.FooterLogo,
		"sidebar_logo":             setting.SidebarLogo,
		"admin_logo":               setting.AdminLogo,
		"login_logo":               setting.LoginLogo,
		"text_navbar":              setting.TextNavbar,
		"text_footer":              setting.TextFooter,
		"copyright":                setting.Copyright,
		"running_text":             setting.RunningText,
		"facebook_url":             setting.FacebookURL,
		"instagram_url":            setting.InstagramURL,
		"youtube_url":              setting.YoutubeURL,
		"email_url":                setting.EmailURL,
		"website_url":              setting.WebsiteURL,
		"whatsapp_url":             setting.WhatsappURL,
		"privacy_url":              setting.PrivacyURL,
		"terms_url":                setting.TermsURL,
		"faq_url":                  setting.FaqURL,
		"privacy_content":          setting.PrivacyContent,
		"terms_content":            setting.TermsContent,
		"about_us":                 setting.AboutUs,
		"contact_info":             setting.ContactInfo,
		"greeting_video_url":       setting.GreetingVideoURL,
	}
	return settings, nil
}

// WhatsApp Service Methods - Enhanced Multi-Session Support

// GetAllWhatsAppSessions retrieves all WhatsApp sessions
func (s *AdminSuperService) GetAllWhatsAppSessions(ctx context.Context) (*models.WhatsAppSessionList, error) {
	if s.waClient == nil {
		return &models.WhatsAppSessionList{
			Sessions:    []models.WhatsAppSession{},
			TotalActive: 0,
			MaxSessions: 1,
			CanAddMore:  true,
		}, nil
	}

	status := "disconnected"
	if s.waClient.IsConnected() {
		status = "connected"
	} else if s.currentQR != "" {
		status = "scanning"
	}

	s.waMutex.RLock()
	qrCode := s.currentQR
	s.waMutex.RUnlock()

	sessions := []models.WhatsAppSession{
		{
			ID:             "primary",
			Name:           "Main WhatsApp",
			PhoneNumber:    s.waClient.GetBusinessNumber(),
			Status:         status,
			BusinessNumber: s.waClient.GetBusinessNumber(),
			QRCode:         qrCode,
			CreatedAt:      time.Now().Format(time.RFC3339),
			IsDefault:      true,
		},
	}

	activeCount := 0
	if status == "connected" {
		activeCount = 1
	}

	return &models.WhatsAppSessionList{
		Sessions:    sessions,
		TotalActive: activeCount,
		MaxSessions: 1,
		CanAddMore:  !s.waClient.IsConnected(),
	}, nil
}

// GetWhatsAppSession retrieves a specific WhatsApp session by ID
func (s *AdminSuperService) GetWhatsAppSession(ctx context.Context, sessionID string) (*models.WhatsAppSession, error) {
	if s.waClient == nil {
		return nil, fmt.Errorf("WhatsApp client not initialized")
	}

	status := "disconnected"
	if s.waClient.IsConnected() {
		status = "connected"
	} else if s.currentQR != "" {
		status = "scanning"
	}

	s.waMutex.RLock()
	qrCode := s.currentQR
	s.waMutex.RUnlock()

	return &models.WhatsAppSession{
		ID:             "primary",
		Name:           "Main WhatsApp",
		PhoneNumber:    s.waClient.GetBusinessNumber(),
		Status:         status,
		BusinessNumber: s.waClient.GetBusinessNumber(),
		QRCode:         qrCode,
		CreatedAt:      time.Now().Format(time.RFC3339),
		IsDefault:      true,
	}, nil
}

// ConnectWhatsApp initiates a new WhatsApp connection
func (s *AdminSuperService) ConnectWhatsApp(ctx context.Context, name, method string) (*models.WhatsAppSession, error) {
	if s.waClient == nil {
		return nil, fmt.Errorf("WhatsApp client not initialized (waClient is nil)")
	}

	if s.waClient.IsConnected() {
		return s.GetWhatsAppSession(ctx, "primary")
	}

	// Use background context for the connection so it survives the HTTP request
	qrChan, err := s.waClient.Connect(context.Background())
	if err != nil {
		return nil, fmt.Errorf("failed to connect: %w", err)
	}

	if qrChan != nil {
		go func() {
			for item := range qrChan {
				switch item.Event {
				case "code":
					s.waMutex.Lock()
					s.currentQR = item.Code
					s.waMutex.Unlock()
					fmt.Println("New QR code generated for WhatsMeow")
				case "success":
					s.waMutex.Lock()
					s.currentQR = ""
					s.waMutex.Unlock()
					fmt.Println("WhatsApp successfully paired via QR")
				}
			}
		}()

		// Wait a bit for the first QR code to be generated
		time.Sleep(2 * time.Second)
	}

	return s.GetWhatsAppSession(ctx, "primary")
}

// DisconnectWhatsApp disconnects from WhatsApp
func (s *AdminSuperService) DisconnectWhatsApp(ctx context.Context, sessionID string) error {
	if s.waClient == nil {
		return fmt.Errorf("WhatsApp client not initialized (waClient is nil)")
	}
	return s.waClient.Disconnect(ctx)
}

// DeleteWhatsAppSession logs out from WhatsApp
func (s *AdminSuperService) DeleteWhatsAppSession(ctx context.Context, sessionID string) error {
	if s.waClient == nil {
		return fmt.Errorf("WhatsApp client not initialized (waClient is nil)")
	}
	return s.waClient.Logout(ctx)
}

// RenameWhatsAppSession is not required for Fonnte
func (s *AdminSuperService) RenameWhatsAppSession(ctx context.Context, sessionID, newName string) error {
	return fmt.Errorf("manual session renaming not required for Fonnte Gateway")
}

// SetDefaultWhatsAppSession is not required for Fonnte
func (s *AdminSuperService) SetDefaultWhatsAppSession(ctx context.Context, sessionID string) error {
	return nil // Always default for Fonnte
}

// ToggleWhatsAppSessionStatus is not required for Fonnte
func (s *AdminSuperService) ToggleWhatsAppSessionStatus(ctx context.Context, sessionID string, active bool) error {
	return fmt.Errorf("session toggling not required for Fonnte Gateway")
}

// GetWhatsAppConfig retrieves WhatsApp configuration
func (s *AdminSuperService) GetWhatsAppConfig(ctx context.Context) (*models.WhatsAppConfig, error) {
	// TODO: Implement config retrieval from database or environment variables
	config := &models.WhatsAppConfig{
		BusinessNumber: "",
		DatabasePath:   "./whatsapp-session",
		AutoReconnect:  true,
		WebhookURL:     "",
		MaxSessions:    0, // 0 = unlimited
	}

	return config, nil
}

// UpdateWhatsAppConfig updates WhatsApp configuration
func (s *AdminSuperService) UpdateWhatsAppConfig(ctx context.Context, req *models.WhatsAppConfig) error {
	// TODO: Implement config update
	// This would:
	// 1. Validate the configuration
	// 2. Store in database or environment file
	// 3. Apply changes to WhatsApp client if running

	return nil
}

// SendWhatsAppTestMessage sends a test message
func (s *AdminSuperService) SendWhatsAppTestMessage(ctx context.Context, sessionID, to, message string) error {
	if s.waClient == nil {
		return fmt.Errorf("WhatsApp client not initialized")
	}

	if !s.waClient.IsConnected() {
		return fmt.Errorf("WhatsApp client is not connected (check FONNTE_TOKEN)")
	}

	// Use the real WhatsApp client to send the message
	err := s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
		Number:  to,
		Message: message,
	})
	if err != nil {
		return fmt.Errorf("failed to send message via Fonnte: %w", err)
	}

	fmt.Printf("âœ… WhatsApp Test Message sent to %s\n", to)
	return nil
}

// SendParticipantChat sends a message to participant via WA/Email and creates a Pengaduan record
func (s *AdminSuperService) SendParticipantChat(ctx context.Context, id int, message string) error {
	var peserta models.Peserta
	if err := s.db.WithContext(ctx).First(&peserta, id).Error; err != nil {
		return fmt.Errorf("peserta tidak ditemukan")
	}

	// 1. Create Pengaduan record in DB
	noHP := ""
	if peserta.NoHP != nil {
		noHP = *peserta.NoHP
	}

	pengaduan := models.Pengaduan{
		NIK:          peserta.NIK,
		Nama:         peserta.NamaLengkap,
		NoHP:         noHP,
		IsiPengaduan: "[PESAN ADMIN] " + message,
		Status:       "OPEN",
		Target:       "DINAS",
		Subjek:       "Pesan Admin ke Peserta",
		Balasan:      "Pesan terkirim secara otomatis via sistem.",
		CreatedAt:    time.Now(),
	}

	if err := s.db.WithContext(ctx).Create(&pengaduan).Error; err != nil {
		fmt.Printf("âš ï¸ Gagal simpan pengaduan ke DB: %v\n", err)
	}

	// 2. Send Notifications - collect all unique phone numbers (peserta, ayah, ibu)
	if s.notificationService != nil {
		msg := fmt.Sprintf("ðŸ“¢ *PESAN DARI PANITIA SPMB*\n\nHalo *%s*,\n\nAda pesan penting terkait pendaftaran Anda:\n\n\"%s\"\n\nSilakan cek dashboard pendaftaran Anda untuk detail lebih lanjut.\n\n_Pesan ini dikirim secara otomatis, mohon tidak membalas._", peserta.NamaLengkap, message)

		// Collect all phone numbers (peserta + ayah + ibu)
		phoneSet := make(map[string]bool)
		if peserta.NoHP != nil && *peserta.NoHP != "" {
			phoneSet[*peserta.NoHP] = true
		}
		if peserta.NoHPAyah != nil && *peserta.NoHPAyah != "" {
			phoneSet[*peserta.NoHPAyah] = true
		}
		if peserta.NoHPIbu != nil && *peserta.NoHPIbu != "" {
			phoneSet[*peserta.NoHPIbu] = true
		}

		var phones []string
		for phone := range phoneSet {
			phones = append(phones, phone)
		}

		if len(phones) > 0 {
			err := s.notificationService.BroadcastNotification(ctx, "Pesan dari Panitia SPMB", msg, phones)
			if err != nil {
				fmt.Printf("âš ï¸ Gagal kirim notifikasi: %v\n", err)
			}
			fmt.Printf("ðŸ“¨ Pesan admin terkirim ke %d nomor: %v\n", len(phones), phones)
		}
	}

	return nil
}

// ===== CMS Management (Timeline, Requirements, Flow) =====

// GetTimelines retrieves all timeline entries
func (s *AdminSuperService) GetTimelines(ctx context.Context) ([]models.Timeline, error) {
	var timelines []models.Timeline
	err := s.db.WithContext(ctx).Order("urutan ASC, created_at ASC").Find(&timelines).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get timelines: %w", err)
	}
	return timelines, nil
}

// CreateTimeline creates a new timeline entry
func (s *AdminSuperService) CreateTimeline(ctx context.Context, req *models.CreateTimelineRequest) error {
	timeline := models.Timeline{
		Tanggal:   req.Tanggal,
		Judul:     req.Judul,
		Deskripsi: req.Deskripsi,
		Status:    req.Status,
		Urutan:    req.Urutan,
	}

	err := s.db.WithContext(ctx).Create(&timeline).Error
	if err != nil {
		return fmt.Errorf("failed to create timeline: %w", err)
	}
	return nil
}

// UpdateTimeline updates an existing timeline entry
func (s *AdminSuperService) UpdateTimeline(ctx context.Context, id int, updates map[string]interface{}) error {
	result := s.db.WithContext(ctx).Model(&models.Timeline{}).Where("id = ?", id).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("failed to update timeline: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("timeline entry not found")
	}
	return nil
}

// DeleteTimeline deletes a timeline entry
func (s *AdminSuperService) DeleteTimeline(ctx context.Context, id int) error {
	result := s.db.WithContext(ctx).Delete(&models.Timeline{}, id)
	if result.Error != nil {
		return fmt.Errorf("failed to delete timeline: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("timeline entry not found")
	}
	return nil
}

// GetRequirements retrieves all requirements
func (s *AdminSuperService) GetRequirements(ctx context.Context) ([]models.Requirement, error) {
	var requirements []models.Requirement
	err := s.db.WithContext(ctx).Order("urutan ASC, created_at ASC").Find(&requirements).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get requirements: %w", err)
	}
	return requirements, nil
}

// CreateRequirement creates a new requirement
func (s *AdminSuperService) CreateRequirement(ctx context.Context, req *models.CreateRequirementRequest) error {
	requirement := models.Requirement{
		Judul:     req.Judul,
		Deskripsi: req.Deskripsi,
		Icon:      req.Icon,
		Urutan:    req.Urutan,
		IsActive:  true,
	}

	err := s.db.WithContext(ctx).Create(&requirement).Error
	if err != nil {
		return fmt.Errorf("failed to create requirement: %w", err)
	}
	return nil
}

// UpdateRequirement updates an existing requirement
func (s *AdminSuperService) UpdateRequirement(ctx context.Context, id int, updates map[string]interface{}) error {
	result := s.db.WithContext(ctx).Model(&models.Requirement{}).Where("id = ?", id).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("failed to update requirement: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("requirement not found")
	}
	return nil
}

// DeleteRequirement deletes a requirement
func (s *AdminSuperService) DeleteRequirement(ctx context.Context, id int) error {
	result := s.db.WithContext(ctx).Delete(&models.Requirement{}, id)
	if result.Error != nil {
		return fmt.Errorf("failed to delete requirement: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("requirement not found")
	}
	return nil
}

// GetRegistrationFlows retrieves all registration flow steps
func (s *AdminSuperService) GetRegistrationFlows(ctx context.Context) ([]models.RegistrationFlow, error) {
	var flows []models.RegistrationFlow
	err := s.db.WithContext(ctx).Order("langkah ASC, urutan ASC").Find(&flows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get registration flows: %w", err)
	}
	return flows, nil
}

// CreateRegistrationFlow creates a new registration flow step
func (s *AdminSuperService) CreateRegistrationFlow(ctx context.Context, req *models.CreateFlowRequest) error {
	flow := models.RegistrationFlow{
		Langkah:   req.Langkah,
		Judul:     req.Judul,
		Deskripsi: req.Deskripsi,
		Urutan:    req.Urutan,
	}

	err := s.db.WithContext(ctx).Create(&flow).Error
	if err != nil {
		return fmt.Errorf("failed to create registration flow: %w", err)
	}
	return nil
}

// UpdateRegistrationFlow updates an existing registration flow step
func (s *AdminSuperService) UpdateRegistrationFlow(ctx context.Context, id int, updates map[string]interface{}) error {
	result := s.db.WithContext(ctx).Model(&models.RegistrationFlow{}).Where("id = ?", id).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("failed to update registration flow: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("registration flow step not found")
	}
	return nil
}

// DeleteRegistrationFlow deletes a registration flow step
func (s *AdminSuperService) DeleteRegistrationFlow(ctx context.Context, id int) error {
	result := s.db.WithContext(ctx).Delete(&models.RegistrationFlow{}, id)
	if result.Error != nil {
		return fmt.Errorf("failed to delete registration flow: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("registration flow step not found")
	}
	return nil
}

// DeleteAllTimelines deletes all timeline entries
func (s *AdminSuperService) DeleteAllTimelines(ctx context.Context) error {
	return s.db.WithContext(ctx).Exec("DELETE FROM ms_jadwal").Error
}

// DeleteAllRequirements deletes all requirements
func (s *AdminSuperService) DeleteAllRequirements(ctx context.Context) error {
	return s.db.WithContext(ctx).Exec("DELETE FROM ms_persyaratan").Error
}

// DeleteAllFlows deletes all registration flows
func (s *AdminSuperService) DeleteAllFlows(ctx context.Context) error {
	return s.db.WithContext(ctx).Exec("DELETE FROM ms_alur").Error
}

// GetFAQs retrieves all FAQs
func (s *AdminSuperService) GetFAQs(ctx context.Context) ([]models.FAQ, error) {
	var faqs []models.FAQ
	err := s.db.WithContext(ctx).Order("urutan ASC, created_at ASC").Find(&faqs).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get FAQs: %w", err)
	}
	return faqs, nil
}

// CreateFAQ creates a new FAQ
func (s *AdminSuperService) CreateFAQ(ctx context.Context, req *models.CreateFAQRequest) error {
	faq := models.FAQ{
		Pertanyaan: req.Pertanyaan,
		Jawaban:    req.Jawaban,
		Kategori:   req.Kategori,
		Urutan:     req.Urutan,
		IsActive:   true,
	}

	if req.IsActive != nil {
		faq.IsActive = *req.IsActive
	}

	err := s.db.WithContext(ctx).Create(&faq).Error
	if err != nil {
		return fmt.Errorf("failed to create FAQ: %w", err)
	}
	return nil
}

// UpdateFAQ updates an existing FAQ
func (s *AdminSuperService) UpdateFAQ(ctx context.Context, id int, updates map[string]interface{}) error {
	result := s.db.WithContext(ctx).Model(&models.FAQ{}).Where("id = ?", id).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("failed to update FAQ: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("FAQ not found")
	}
	return nil
}

// DeleteFAQ deletes a FAQ
func (s *AdminSuperService) DeleteFAQ(ctx context.Context, id int) error {
	result := s.db.WithContext(ctx).Delete(&models.FAQ{}, id)
	if result.Error != nil {
		return fmt.Errorf("failed to delete FAQ: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("FAQ not found")
	}
	return nil
}

// DeleteAllFAQs deletes all FAQs
func (s *AdminSuperService) DeleteAllFAQs(ctx context.Context) error {
	return s.db.WithContext(ctx).Exec("DELETE FROM ms_faq").Error
}

// GetJuknis retrieves all Juknis
func (s *AdminSuperService) GetJuknis(ctx context.Context) ([]models.Juknis, error) {
	var juknis []models.Juknis
	err := s.db.WithContext(ctx).Order("urutan ASC, created_at ASC").Find(&juknis).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get Juknis: %w", err)
	}

	// Populate Deskripsi for frontend compatibility
	for i := range juknis {
		juknis[i].Deskripsi = juknis[i].Konten
	}

	return juknis, nil
}

func (s *AdminSuperService) CreateJuknis(ctx context.Context, req *models.CreateJuknisRequest) error {
	konten := req.Konten
	if konten == "" && req.Deskripsi != "" {
		konten = req.Deskripsi
	}

	juknis := models.Juknis{
		Judul:    req.Judul,
		Konten:   konten,
		FileURL:  req.FileURL,
		Kategori: req.Kategori,
		Urutan:   req.Urutan,
		IsActive: true,
	}

	if req.IsActive != nil {
		juknis.IsActive = *req.IsActive
	}

	err := s.db.WithContext(ctx).Create(&juknis).Error
	if err != nil {
		return fmt.Errorf("failed to create Juknis: %w", err)
	}
	return nil
}

// UpdateJuknis updates an existing Juknis
func (s *AdminSuperService) UpdateJuknis(ctx context.Context, id int, updates map[string]interface{}) error {
	// Handle deskripsi alias for konten
	if deskripsi, ok := updates["deskripsi"]; ok {
		if _, exists := updates["konten"]; !exists {
			updates["konten"] = deskripsi
		}
		delete(updates, "deskripsi")
	}

	result := s.db.WithContext(ctx).Model(&models.Juknis{}).Where("id = ?", id).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("failed to update Juknis: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("Juknis not found")
	}
	return nil
}

// DeleteJuknis deletes a Juknis
func (s *AdminSuperService) DeleteJuknis(ctx context.Context, id int) error {
	result := s.db.WithContext(ctx).Delete(&models.Juknis{}, id)
	if result.Error != nil {
		return fmt.Errorf("failed to delete Juknis: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("Juknis not found")
	}
	return nil
}

// DeleteAllJuknis deletes all Juknis
func (s *AdminSuperService) DeleteAllJuknis(ctx context.Context) error {
	return s.db.WithContext(ctx).Exec("DELETE FROM ms_juknis").Error
}

// GetUnverifiedOTPUsers retrieves users waiting for internal account verification.
func (s *AdminSuperService) GetUnverifiedOTPUsers(ctx context.Context) ([]models.UnverifiedUser, error) {
	var results []models.UnverifiedUser
	statusExpr := s.accountVerificationStatusExpr("auth_users")
	reasonExpr := s.accountVerificationReasonExpr("auth_users")
	verifiedAtExpr := s.accountVerifiedAtExpr("auth_users")
	err := s.db.WithContext(ctx).Table("auth_users").
		Select(fmt.Sprintf(`
			id,
			nik,
			email,
			phone,
			jenjang,
			created_at,
			%s AS account_verification_status,
			%s AS account_verification_reason,
			%s AS account_verified_at
		`, statusExpr, reasonExpr, verifiedAtExpr)).
		Where(statusExpr+" = ?", "pending").
		Order("created_at DESC").
		Scan(&results).Error
	if err != nil {
		return nil, fmt.Errorf("failed to fetch pending account verifications: %w", err)
	}
	return results, nil
}

// BulkVerifyOTP handles account verification approval for compatibility with existing route names.
func (s *AdminSuperService) BulkVerifyOTP(ctx context.Context, ids []int) error {
	return s.BulkUpdateAccountVerification(ctx, ids, "verified", nil)
}

func (s *AdminSuperService) BulkUpdateAccountVerification(ctx context.Context, ids []int, status string, reason *string) error {
	if len(ids) == 0 {
		return nil
	}

	now := time.Now()
	updates := map[string]interface{}{
		"updated_at": now,
	}
	if s.hasUserColumn("account_verification_status") {
		updates["account_verification_status"] = status
	}
	if status == "verified" {
		updates["otp_verified"] = 1
		updates["otp_verified_at"] = now
		if s.hasUserColumn("account_verified_at") {
			updates["account_verified_at"] = now
		}
		if s.hasUserColumn("account_verification_reason") {
			updates["account_verification_reason"] = nil
		}
	} else {
		updates["otp_verified"] = 0
		if s.hasUserColumn("account_verified_at") {
			updates["account_verified_at"] = nil
		}
		if s.hasUserColumn("account_verification_reason") {
			updates["account_verification_reason"] = reason
		}
	}

	result := s.db.WithContext(ctx).Table("auth_users").
		Where("id IN ?", ids).
		Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("failed to update account verification: %w", result.Error)
	}
	return nil
}

// GetComplaints retrieves complaints, optionally filtered by sekolahID (0 = all)
func (s *AdminSuperService) GetComplaints(ctx context.Context, sekolahID int) ([]models.Pengaduan, error) {
	var complaints []models.Pengaduan
	q := s.db.WithContext(ctx).
		Table("pengaduan p").
		Select("p.*, a.full_name AS admin_name, a.email AS admin_email").
		Joins("LEFT JOIN admin_users a ON p.admin_id = a.id").
		Order("p.created_at DESC")
	if sekolahID > 0 {
		q = q.Where("p.sekolah_id = ?", sekolahID)
	}
	err := q.Find(&complaints).Error
	return complaints, err
}

// UpdateComplaint updates a complaint status and balasan
func (s *AdminSuperService) UpdateComplaint(ctx context.Context, id int, status int, balasan string, adminID int) error {
	return s.db.WithContext(ctx).Table("pengaduan").Where("id = ?", id).Updates(map[string]interface{}{
		"status":   status,
		"balasan":  balasan,
		"admin_id": adminID,
	}).Error
}

// DeleteComplaint deletes a complaint
func (s *AdminSuperService) DeleteComplaint(ctx context.Context, id int) error {
	return s.db.WithContext(ctx).Table("pengaduan").Where("id = ?", id).Delete(nil).Error
}

// GetInformations retrieves all informations for admin
func (s *AdminSuperService) GetInformations(ctx context.Context) ([]models.Information, error) {
	var results []models.Information
	err := s.db.WithContext(ctx).Order("urutan ASC, created_at DESC").Find(&results).Error
	return results, err
}

// CreateInformation creates new information entry
func (s *AdminSuperService) CreateInformation(ctx context.Context, req *models.CreateInformationRequest) error {
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	info := models.Information{
		Judul:    req.Judul,
		Konten:   req.Konten,
		ImageURL: req.ImageURL,
		VideoURL: req.VideoURL,
		Urutan:   req.Urutan,
		IsActive: isActive,
	}
	return s.db.WithContext(ctx).Create(&info).Error
}

// UpdateInformation updates existing information entry
func (s *AdminSuperService) UpdateInformation(ctx context.Context, id int, req *models.CreateInformationRequest) error {
	updates := map[string]interface{}{
		"judul":      req.Judul,
		"konten":     req.Konten,
		"image_url":  req.ImageURL,
		"video_url":  req.VideoURL,
		"urutan":     req.Urutan,
		"updated_at": time.Now(),
	}
	if req.IsActive != nil {
		updates["is_active"] = *req.IsActive
	}
	return s.db.WithContext(ctx).Model(&models.Information{}).Where("id = ?", id).Updates(updates).Error
}

// DeleteInformation deletes an information entry
func (s *AdminSuperService) DeleteInformation(ctx context.Context, id int) error {
	return s.db.WithContext(ctx).Delete(&models.Information{}, id).Error
}

// DeleteAllInformations deletes all information entries
func (s *AdminSuperService) DeleteAllInformations(ctx context.Context) error {
	return s.db.WithContext(ctx).Exec("DELETE FROM ms_informasi").Error
}

// GetVideoTutorials retrieves all VideoTutorials
func (s *AdminSuperService) GetVideoTutorials(ctx context.Context) ([]models.VideoTutorial, error) {
	var videos []models.VideoTutorial
	err := s.db.WithContext(ctx).Order("urutan ASC, created_at ASC").Find(&videos).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get VideoTutorials: %w", err)
	}
	return videos, nil
}

// CreateVideoTutorial creates a new VideoTutorial
func (s *AdminSuperService) CreateVideoTutorial(ctx context.Context, req *models.CreateVideoTutorialRequest) error {
	video := models.VideoTutorial{
		Type:      req.Type,
		Judul:     req.Judul,
		Deskripsi: req.Deskripsi,
		VideoURL:  req.VideoURL,
		Thumbnail: req.Thumbnail,
		Urutan:    req.Urutan,
		IsActive:  true,
	}

	if video.Type == "" {
		video.Type = "youtube"
	}

	if req.IsActive != nil {
		video.IsActive = *req.IsActive
	}

	err := s.db.WithContext(ctx).Create(&video).Error
	if err != nil {
		return fmt.Errorf("failed to create VideoTutorial: %w", err)
	}
	return nil
}

// UpdateVideoTutorial updates an existing VideoTutorial
func (s *AdminSuperService) UpdateVideoTutorial(ctx context.Context, id int, updates map[string]interface{}) error {
	result := s.db.WithContext(ctx).Model(&models.VideoTutorial{}).Where("id = ?", id).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("failed to update VideoTutorial: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("VideoTutorial not found")
	}
	return nil
}

// DeleteVideoTutorial deletes a VideoTutorial
func (s *AdminSuperService) DeleteVideoTutorial(ctx context.Context, id int) error {
	result := s.db.WithContext(ctx).Delete(&models.VideoTutorial{}, id)
	if result.Error != nil {
		return fmt.Errorf("failed to delete VideoTutorial: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("VideoTutorial not found")
	}
	return nil
}

// DeleteAllVideoTutorials deletes all VideoTutorials
func (s *AdminSuperService) DeleteAllVideoTutorials(ctx context.Context) error {
	return s.db.WithContext(ctx).Exec("DELETE FROM ms_video_tutorial").Error
}

// ImportAdminResult holds the result of one row import
type ImportAdminResult struct {
	Row     int    `json:"row"`
	Success bool   `json:"success"`
	Message string `json:"message"`
	Data    string `json:"data"`
}

// ImportAdminsFromExcel parses an Excel file and bulk-creates admin accounts.
// Expected columns: username, email, password, full_name, role, phone, sekolah_id (optional)
func (s *AdminSuperService) ImportAdminsFromExcel(ctx context.Context, fileBytes []byte) ([]ImportAdminResult, error) {
	f, err := excelize.OpenReader(bytes.NewReader(fileBytes))
	if err != nil {
		return nil, fmt.Errorf("gagal membaca file Excel: %w", err)
	}
	defer f.Close()

	sheetName := f.GetSheetName(0)
	rows, err := f.GetRows(sheetName)
	if err != nil || len(rows) < 2 {
		return nil, fmt.Errorf("file Excel kosong atau format tidak valid")
	}

	var results []ImportAdminResult
	for i, row := range rows[1:] { // skip header
		rowNum := i + 2
		if len(row) < 4 {
			results = append(results, ImportAdminResult{Row: rowNum, Success: false, Message: "kolom tidak lengkap"})
			continue
		}
		username := strings.TrimSpace(row[0])
		email := strings.TrimSpace(row[1])
		password := strings.TrimSpace(row[2])
		fullName := strings.TrimSpace(row[3])
		role := "sekolah"
		if len(row) > 4 && strings.TrimSpace(row[4]) != "" {
			role = strings.TrimSpace(row[4])
		}
		phone := ""
		if len(row) > 5 {
			phone = strings.TrimSpace(row[5])
		}
		var sekolahID *int
		if len(row) > 6 && strings.TrimSpace(row[6]) != "" {
			if id, err2 := strconv.Atoi(strings.TrimSpace(row[6])); err2 == nil {
				sekolahID = &id
			}
		}

		if username == "" || email == "" || password == "" || fullName == "" {
			results = append(results, ImportAdminResult{Row: rowNum, Success: false, Message: "username/email/password/nama wajib diisi", Data: username})
			continue
		}

		req := &models.CreateAdminRequest{
			Username:  username,
			Email:     email,
			Password:  password,
			FullName:  fullName,
			Role:      role,
			Phone:     phone,
			SekolahID: sekolahID,
		}
		if err := s.adminAuthService.CreateAdmin(ctx, req); err != nil {
			results = append(results, ImportAdminResult{Row: rowNum, Success: false, Message: err.Error(), Data: username})
		} else {
			results = append(results, ImportAdminResult{Row: rowNum, Success: true, Message: "berhasil dibuat", Data: username})
		}
	}
	return results, nil
}

// End of file trigger
