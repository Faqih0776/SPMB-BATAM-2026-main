package repository

import (
	"context"
	"fmt"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"github.com/spmb/backend/internal/models"
)

// PesertaRepository mendefinisikan interface untuk operasi data peserta
type PesertaRepository interface {
	// Create membuat peserta baru
	Create(ctx context.Context, peserta *models.Peserta) error

	// FindByID mencari peserta berdasarkan ID
	FindByID(ctx context.Context, id int) (*models.Peserta, error)

	// FindByIDPS mencari peserta berdasarkan IDPS
	FindByIDPS(ctx context.Context, idps int) (*models.Peserta, error)

	// HardDeleteByIDPS menghapus permanen peserta berdasarkan IDPS
	HardDeleteByIDPS(ctx context.Context, idps int) error

	// FindByNIK mencari peserta berdasarkan NIK
	FindByNIK(ctx context.Context, nik string) (*models.Peserta, error)

	// FindByNoPendaftaran mencari peserta berdasarkan nomor pendaftaran
	FindByNoPendaftaran(ctx context.Context, noPendaftaran string) (*models.Peserta, error)

	// UpdateDataDiri mengupdate data diri peserta menggunakan model Peserta
	UpdateDataDiri(ctx context.Context, id int, peserta *models.Peserta) error

	UpdatePrestasi(ctx context.Context, id int, peserta *models.Peserta) error

	// UpdatePerwalian mengupdate data perwalian peserta
	UpdatePerwalian(ctx context.Context, id int, data *models.PerwalianRequest) error

	// UpdateBerkas mengupdate status berkas peserta
	UpdateBerkas(ctx context.Context, id int, berkas *models.BerkasRequest) error

	// UpdatePilihanSekolah mengupdate pilihan sekolah peserta
	UpdatePilihanSekolah(ctx context.Context, id int, sekolah1, sekolah2, sekolah3, jalur int) error

	// UpdateJalur mengupdate pilihan jalur peserta di ps_spmb
	UpdateJalur(ctx context.Context, id int, idJalur int) error

	// UpdateKonfirmasi mengupdate status konfirmasi peserta
	UpdateKonfirmasi(ctx context.Context, id int) error

	// UpdateStatusBerkas mengupdate status berkas (DITERIMA/DITOLAK/PENDING)
	UpdateStatusBerkas(ctx context.Context, id int, status, catatan string) error

	// UpdateGranularStatus mengupdate status verifikasi per bagian (biodata/orang_tua/alamat)
	UpdateGranularStatus(ctx context.Context, id int, category string, status string, reason string) error

	// FindByStatus mencari peserta berdasarkan status berkas
	FindByStatus(ctx context.Context, status string, jenjang string) ([]*models.Peserta, error)

	// GetStatusDiterima mendapatkan status kelulusan peserta
	GetStatusDiterima(ctx context.Context, idps int) (*models.SekolahDiterima, error)

	// CountByStatus menghitung jumlah peserta berdasarkan status
	CountByStatus(ctx context.Context, status string, jenjang string) (int64, error)

	// GetIncompleteData mendapatkan peserta dengan data tidak lengkap
	GetIncompleteData(ctx context.Context, jenjang string) ([]*models.Peserta, error)

	// FindPublicData mendapatkan data peserta untuk halaman publik (paginated)
	FindPublicData(ctx context.Context, jenjang string, page, limit int, search string) ([]*models.Peserta, int, error)

	// UpdateCompleteBerkasStatus mengupdate flag complete_berkas
	UpdateCompleteBerkasStatus(ctx context.Context, idps int, status int) error
	// UpdateCompletePrestasiStatus mengupdate flag complete_prestasi
	UpdateCompletePrestasiStatus(ctx context.Context, idps int, status int) error

	// UpdateCompletionFlags mengupdate flag complete_datadiri dan complete_perwalian
	UpdateCompletionFlags(ctx context.Context, idps int, completeDataDiri int, completePerwalian int) error

	// GetSekolahName mendapatkan nama sekolah berdasarkan ID
	GetSekolahName(ctx context.Context, id int) (string, error)

	// GetJalurName mendapatkan nama jalur berdasarkan ID
	GetJalurName(ctx context.Context, id int) (string, error)

	// UpdatePhoto mengupdate URL foto profil
	UpdatePhoto(ctx context.Context, idps int, photoURL string) error

	// ValidateAge memvalidasi umur peserta (SD/SMP)
	ValidateAge(tanggalLahir time.Time, jenjang string) error
	// EvaluateAge memvalidasi umur peserta dan mengembalikan flag special case
	EvaluateAge(ctx context.Context, tanggalLahir time.Time, jenjang string, override bool) (bool, error)

	// ValidateNIK memvalidasi NIK peserta (format, DOB, dan jenjang)
	ValidateNIK(nik, jenjang string, tanggalLahir *time.Time) error

	// ValidateIrisan memvalidasi apakah kelurahan masuk dalam irisan sekolah (Poin 22)
	ValidateIrisan(ctx context.Context, idSekolah int, idKelurahan int) (bool, error)

	// FindParentByNIK mencari data orang tua berdasarkan NIK (Poin 15)
	FindParentByNIK(ctx context.Context, nik string) (map[string]interface{}, error)

	// SavePrestasiDoc menyimpan dokumen prestasi peserta
	SavePrestasiDoc(ctx context.Context, doc *models.PrestasiDoc) error
	// DeletePrestasiDoc menghapus dokumen prestasi peserta
	DeletePrestasiDoc(ctx context.Context, idps int, docID string) error

	// GetPrestasiDocStatus mendapatkan status verifikasi dokumen prestasi (latest)
	GetPrestasiDocStatus(ctx context.Context, idps int) (*models.PrestasiDocStatus, error)
	// GetPrestasiDocStatuses mendapatkan semua status verifikasi dokumen prestasi
	GetPrestasiDocStatuses(ctx context.Context, idps int) ([]models.PrestasiDocStatus, error)
}

// pesertaRepositoryImpl adalah implementasi dari PesertaRepository
type pesertaRepositoryImpl struct {
	db *gorm.DB
}

func (r *pesertaRepositoryImpl) hasPesertaColumn(name string) bool {
	return r.db.Migrator().HasColumn(&models.Peserta{}, name)
}

func NewPesertaRepository(db *gorm.DB) PesertaRepository {
	return &pesertaRepositoryImpl{
		db: db,
	}
}

func (r *pesertaRepositoryImpl) Create(ctx context.Context, peserta *models.Peserta) error {
	fields := []string{
		"id",
		"idps",
		"no_pendaftaran",
		"token",
		"nik",
		"nisn",
		"nama_lengkap",
		"nama_panggilan",
		"tempat_lahir",
		"tanggal_lahir",
		"jenis_kelamin",
		"idagama",
		"alamat",
		"idkelurahan",
		"lat",
		"long",
		"asal_sekolah",
		"nama_ayah",
		"nik_ayah",
		"pekerjaan_ayah",
		"pendidikan_ayah",
		"nama_ibu",
		"nik_ibu",
		"pekerjaan_ibu",
		"pendidikan_ibu",
		"no_hp_ayah",
		"alamat_ayah",
		"no_hp_ibu",
		"alamat_ibu",
		"no_hp",
		"alamat_no_hp",
		"kip",
		"pkh",
		"kurang_mampu",
		"desil",
		"transportasi",
		"khusus",
		"keterangan_khusus",
		"complete_datadiri",
		"complete_perwalian",
		"complete_berkas",
		"berkas_kk",
		"berkas_akte",
		"berkas_kip",
		"berkas_pkh",
		"berkas_kurang_mampu",
		"berkas_raport",
		"berkas_skl",
		"berkas_sertifikat_prestasi",
		"idsekolah1",
		"idsekolah2",
		"idjalur",
		"self_konfirmation",
		"status_berkas",
		"catatan_berkas",
		"version",
		"verified_by_id",
		"foto",
		"nilai_rapor_avg",
		"skor_akademik",
		"skor_non_akademik",
		"tingkat_prestasi",
		"jenis_juara",
		"jenis_prestasi",
		"kategori_prestasi",
		"kategori_tka",
		"skor_tka",
		"total_skor_prestasi",
		"academic_selected",
		"non_academic_selected",
		"rapor_band",
		"prestasi_items_json",
	}
	optionalFields := []string{
		"idsekolah3",
		"age_special_case",
		"berasal_dari_tk",
		"asal_tk",
		"kota",
		"provinsi",
		"gender_confirm",
	}
	for _, field := range optionalFields {
		if r.hasPesertaColumn(field) {
			fields = append(fields, field)
		}
	}

	result := r.db.WithContext(ctx).Select(fields).Create(peserta)
	if result.Error != nil {
		return fmt.Errorf("gagal create peserta: %w", result.Error)
	}
	return nil
}

func (r *pesertaRepositoryImpl) FindByID(ctx context.Context, id int) (*models.Peserta, error) {
	var peserta models.Peserta
	result := r.db.WithContext(ctx).
		Table("ps_spmb").
		Select("ps_spmb.*, auth_users.jenjang AS jenjang").
		Joins("LEFT JOIN auth_users ON auth_users.id = ps_spmb.idps").
		Where("ps_spmb.id = ?", id).
		First(&peserta)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("peserta dengan ID %d tidak ditemukan", id)
		}
		return nil, fmt.Errorf("gagal find peserta by ID: %w", result.Error)
	}
	return &peserta, nil
}

func (r *pesertaRepositoryImpl) FindByIDPS(ctx context.Context, idps int) (*models.Peserta, error) {
	var peserta models.Peserta
	result := r.db.WithContext(ctx).
		Table("auth_users").
		Select(`
			auth_users.id as idps,
			auth_users.nik as nik,
			auth_users.idjalur as idjalur,
			auth_users.jenjang as jenjang,
			ps_spmb.*,
			COALESCE(ms_kelurahan.namekelurahan, '') AS kelurahan,
			COALESCE(ms_kelurahan.nama_kecamatan, '') AS kecamatan
		`).
		Joins("LEFT JOIN ps_spmb ON ps_spmb.idps = auth_users.id").
		Joins("LEFT JOIN ms_kelurahan ON ms_kelurahan.idkelurahan = ps_spmb.idkelurahan").
		Where("auth_users.id = ?", idps).
		First(&peserta)

	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("user dengan ID %d tidak ditemukan", idps)
		}
		return nil, fmt.Errorf("gagal find profile by user ID: %w", result.Error)
	}
	return &peserta, nil
}

func (r *pesertaRepositoryImpl) FindByNIK(ctx context.Context, nik string) (*models.Peserta, error) {
	var peserta models.Peserta
	result := r.db.WithContext(ctx).Where("nik = ?", nik).First(&peserta)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("peserta dengan NIK %s tidak ditemukan", nik)
		}
		return nil, fmt.Errorf("gagal find peserta by NIK: %w", result.Error)
	}
	return &peserta, nil
}

func (r *pesertaRepositoryImpl) HardDeleteByIDPS(ctx context.Context, idps int) error {
	result := r.db.WithContext(ctx).Unscoped().Where("idps = ?", idps).Delete(&models.Peserta{})
	if result.Error != nil {
		return fmt.Errorf("gagal hard delete peserta by IDPS: %w", result.Error)
	}
	return nil
}

func (r *pesertaRepositoryImpl) FindByNoPendaftaran(ctx context.Context, noPendaftaran string) (*models.Peserta, error) {
	var peserta models.Peserta
	result := r.db.WithContext(ctx).Where("no_pendaftaran = ?", noPendaftaran).First(&peserta)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("peserta dengan no pendaftaran %s tidak ditemukan", noPendaftaran)
		}
		return nil, fmt.Errorf("gagal find peserta by no pendaftaran: %w", result.Error)
	}
	return &peserta, nil
}

func (r *pesertaRepositoryImpl) UpdateDataDiri(ctx context.Context, id int, p *models.Peserta) error {
	updates := map[string]interface{}{
		"nama_lengkap":      p.NamaLengkap,
		"tempat_lahir":      p.TempatLahir,
		"tanggal_lahir":     p.TanggalLahir,
		"jenis_kelamin":     p.JenisKelamin,
		"idagama":           p.IDAgama,
		"alamat":            p.Alamat,
		"lat":               p.Lat,
		"long":              p.Long,
		"kurang_mampu":      p.KurangMampu,
		"desil":             p.Desil,
		"khusus":            p.Khusus,
		"nisn":              p.NISN,
		"asal_sekolah":      p.AsalSekolah,
		"idkelurahan":       p.IDKelurahan,
		"transportasi":      p.Transportasi,
		"complete_datadiri": 1,
		"status_biodata":    "PENDING",
		"status_alamat":     "PENDING",
		"alasan_biodata":    nil,
		"alasan_alamat":     nil,
		"updated_at":        time.Now(),
		// Achievement fields
		"nilai_rapor_avg":       p.NilaiRaporAvg,
		"skor_akademik":         p.SkorAkademik,
		"skor_non_akademik":     p.SkorNonAkademik,
		"tingkat_prestasi":      p.TingkatPrestasi,
		"jenis_juara":           p.JenisJuara,
		"jenis_prestasi":        p.JenisPrestasi,
		"kategori_prestasi":     p.KategoriPrestasi,
		"kategori_tka":          p.KategoriTKA,
		"skor_tka":              p.SkorTKA,
		"skor_osis":             p.SkorOSIS,
		"skor_pramuka":          p.SkorPramuka,
		"total_skor_prestasi":   p.TotalSkorPrestasi,
		"academic_selected":     p.AcademicSelected,
		"non_academic_selected": p.NonAcademicSelected,
		"rapor_band":            p.RaporBand,
		"prestasi_items_json":   p.PrestasiItemsJSON,
	}

	if r.hasPesertaColumn("berasal_dari_tk") {
		updates["berasal_dari_tk"] = p.BerasalDariTK
	}
	if r.hasPesertaColumn("asal_tk") {
		updates["asal_tk"] = p.AsalTK
	}
	if r.hasPesertaColumn("kota") {
		updates["kota"] = p.Kota
	}
	if r.hasPesertaColumn("provinsi") {
		updates["provinsi"] = p.Provinsi
	}
	if r.hasPesertaColumn("gender_confirm") {
		updates["gender_confirm"] = p.GenderConfirm
	}

	result := r.db.WithContext(ctx).Table("ps_spmb").Where("idps = ?", id).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("gagal update data diri: %w", result.Error)
	}
	return nil
}

func (r *pesertaRepositoryImpl) UpdatePrestasi(ctx context.Context, id int, p *models.Peserta) error {
	updates := map[string]interface{}{
		"nilai_rapor_avg":       p.NilaiRaporAvg,
		"skor_akademik":         p.SkorAkademik,
		"skor_non_akademik":     p.SkorNonAkademik,
		"tingkat_prestasi":      p.TingkatPrestasi,
		"jenis_juara":           p.JenisJuara,
		"jenis_prestasi":        p.JenisPrestasi,
		"kategori_prestasi":     p.KategoriPrestasi,
		"kategori_tka":          p.KategoriTKA,
		"skor_tka":              p.SkorTKA,
		"skor_osis":             p.SkorOSIS,
		"skor_pramuka":          p.SkorPramuka,
		"total_skor_prestasi":   p.TotalSkorPrestasi,
		"academic_selected":     p.AcademicSelected,
		"non_academic_selected": p.NonAcademicSelected,
		"rapor_band":            p.RaporBand,
		"prestasi_items_json":   p.PrestasiItemsJSON,
		"complete_prestasi":     p.CompletePrestasi,
		"updated_at":            time.Now(),
	}

	result := r.db.WithContext(ctx).Model(&models.Peserta{}).Where("idps = ?", id).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("gagal update data prestasi: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		var exists int64
		if err := r.db.WithContext(ctx).Model(&models.Peserta{}).Where("idps = ?", id).Count(&exists).Error; err != nil {
			return fmt.Errorf("gagal memverifikasi update data prestasi: %w", err)
		}
		if exists == 0 {
			return fmt.Errorf("peserta dengan IDPS %d tidak ditemukan", id)
		}
	}
	return nil
}

func (r *pesertaRepositoryImpl) UpdatePerwalian(ctx context.Context, id int, data *models.PerwalianRequest) error {
	updates := map[string]interface{}{
		"complete_perwalian": 1,
		"status_orang_tua":   "PENDING",
		"alasan_orang_tua":   nil,
		"updated_at":         time.Now(),
	}

	if data.NamaAyah != nil && *data.NamaAyah == "" {
		updates["nama_ayah"] = nil
	} else {
		updates["nama_ayah"] = data.NamaAyah
	}

	if data.NIKAyah != nil && *data.NIKAyah == "" {
		updates["nik_ayah"] = nil
	} else {
		updates["nik_ayah"] = data.NIKAyah
	}

	if data.StatusAyah != "" {
		updates["status_ayah"] = data.StatusAyah
	}
	if data.StatusIbu != "" {
		updates["status_ibu"] = data.StatusIbu
	}

	if data.NoHPAyah != nil && *data.NoHPAyah == "" {
		updates["no_hp_ayah"] = nil
	} else {
		updates["no_hp_ayah"] = data.NoHPAyah
	}

	if data.AlamatAyah != nil && *data.AlamatAyah == "" {
		updates["alamat_ayah"] = nil
	} else {
		updates["alamat_ayah"] = data.AlamatAyah
	}

	if data.NamaIbu != nil && *data.NamaIbu == "" {
		updates["nama_ibu"] = nil
	} else {
		updates["nama_ibu"] = data.NamaIbu
	}

	if data.NIKIbu != nil && *data.NIKIbu == "" {
		updates["nik_ibu"] = nil
	} else {
		updates["nik_ibu"] = data.NIKIbu
	}

	if data.NoHPIbu != nil && *data.NoHPIbu == "" {
		updates["no_hp_ibu"] = nil
	} else {
		updates["no_hp_ibu"] = data.NoHPIbu
	}

	if data.AlamatIbu != nil && *data.AlamatIbu == "" {
		updates["alamat_ibu"] = nil
	} else {
		updates["alamat_ibu"] = data.AlamatIbu
	}

	if data.NoHP != nil && *data.NoHP == "" {
		updates["no_hp"] = nil
	} else {
		updates["no_hp"] = data.NoHP
	}

	if data.AlamatNoHP != nil && *data.AlamatNoHP == "" {
		updates["alamat_no_hp"] = nil
	} else {
		updates["alamat_no_hp"] = data.AlamatNoHP
	}

	if data.PekerjaanAyah != nil && *data.PekerjaanAyah == 0 {
		updates["pekerjaan_ayah"] = nil
	} else {
		updates["pekerjaan_ayah"] = data.PekerjaanAyah
	}

	if data.PendidikanAyah != nil && *data.PendidikanAyah == 0 {
		updates["pendidikan_ayah"] = nil
	} else {
		updates["pendidikan_ayah"] = data.PendidikanAyah
	}

	if data.PekerjaanIbu != nil && *data.PekerjaanIbu == 0 {
		updates["pekerjaan_ibu"] = nil
	} else {
		updates["pekerjaan_ibu"] = data.PekerjaanIbu
	}

	if data.PendidikanIbu != nil && *data.PendidikanIbu == 0 {
		updates["pendidikan_ibu"] = nil
	} else {
		updates["pendidikan_ibu"] = data.PendidikanIbu
	}

	if strings.EqualFold(strings.TrimSpace(data.StatusAyah), "meninggal") {
		updates["nama_ayah"] = nil
		updates["nik_ayah"] = nil
		updates["pekerjaan_ayah"] = nil
		updates["pendidikan_ayah"] = nil
		updates["no_hp_ayah"] = nil
		updates["alamat_ayah"] = nil
	}

	if strings.EqualFold(strings.TrimSpace(data.StatusIbu), "meninggal") {
		updates["nama_ibu"] = nil
		updates["nik_ibu"] = nil
		updates["pekerjaan_ibu"] = nil
		updates["pendidikan_ibu"] = nil
		updates["no_hp_ibu"] = nil
		updates["alamat_ibu"] = nil
	}

	result := r.db.WithContext(ctx).Table("ps_spmb").Where("idps = ?", id).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("gagal update perwalian: %w", result.Error)
	}
	return nil
}

func (r *pesertaRepositoryImpl) UpdateBerkas(ctx context.Context, id int, berkas *models.BerkasRequest) error {
	updates := map[string]interface{}{
		"complete_berkas": 1,
		"updated_at":      time.Now(),
	}

	// Hanya update kolom yang file-nya di-upload (non-nil)
	// FilePath berisi URL file di MinIO/S3
	if berkas.KK != nil {
		updates["berkas_kk"] = berkas.KK.FilePath
	}
	if berkas.Akte != nil {
		updates["berkas_akte"] = berkas.Akte.FilePath
	}
	if berkas.KIP != nil {
		updates["berkas_kip"] = berkas.KIP.FilePath
	}
	if berkas.PKH != nil {
		updates["berkas_pkh"] = berkas.PKH.FilePath
	}
	if berkas.KurangMampu != nil {
		updates["berkas_kurang_mampu"] = berkas.KurangMampu.FilePath
	}
	if berkas.Raport != nil {
		updates["berkas_raport"] = berkas.Raport.FilePath
	}
	if berkas.SKL != nil {
		updates["berkas_skl"] = berkas.SKL.FilePath
	}
	if berkas.SertifikatPrestasi != nil {
		updates["berkas_sertifikat_prestasi"] = berkas.SertifikatPrestasi.FilePath
	}

	result := r.db.WithContext(ctx).Model(&models.Peserta{}).Where("idps = ?", id).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("gagal update berkas: %w", result.Error)
	}
	return nil
}

func (r *pesertaRepositoryImpl) UpdatePilihanSekolah(ctx context.Context, id int, sekolah1, sekolah2, sekolah3, jalur int) error {
	// id parameter di sini adalah IDPS (user ID), bukan PK tabel ps_spmb
	// Karena SelectSchool di service memanggil UpdatePilihanSekolah(ctx, userID, ...)
	// dan userID = ps_spmb.idps = auth_users.id

	// Update ps_spmb berdasarkan idps
	updates := map[string]interface{}{
		"updated_at": time.Now(),
	}

	if sekolah1 > 0 {
		updates["idsekolah1"] = sekolah1
	} else {
		updates["idsekolah1"] = nil
	}

	if sekolah2 > 0 {
		updates["idsekolah2"] = sekolah2
	} else {
		updates["idsekolah2"] = nil
	}

	if r.hasPesertaColumn("idsekolah3") {
		if sekolah3 > 0 {
			updates["idsekolah3"] = sekolah3
		} else {
			updates["idsekolah3"] = nil
		}
	}

	if jalur > 0 {
		updates["idjalur"] = jalur
	} else {
		updates["idjalur"] = nil
	}

	result := r.db.WithContext(ctx).Model(&models.Peserta{}).Where("idps = ?", id).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("gagal update pilihan sekolah: %w", result.Error)
	}

	// Hanya insert ke ps_jalur jika data valid
	if jalur > 0 && sekolah1 > 0 {
		// Hapus data jalur lama untuk idps ini (pilihan 1, 2, 3), lalu insert baru
		r.db.WithContext(ctx).Exec("DELETE FROM ps_jalur WHERE idps = ?", id)

		// Insert Choice 1
		err := r.db.WithContext(ctx).Exec(`
			INSERT INTO ps_jalur (idps, idjalur, idsekolah, pilihan, metatime)
			VALUES (?, ?, ?, 1, NOW())
		`, id, jalur, sekolah1).Error
		if err != nil {
			return fmt.Errorf("gagal insert ps_jalur 1: %w", err)
		}

		// Insert Choice 2 if exists
		if sekolah2 > 0 {
			err = r.db.WithContext(ctx).Exec(`
				INSERT INTO ps_jalur (idps, idjalur, idsekolah, pilihan, metatime)
				VALUES (?, ?, ?, 2, NOW())
			`, id, jalur, sekolah2).Error
			if err != nil {
				return fmt.Errorf("gagal insert ps_jalur 2: %w", err)
			}
		}

	}

	return nil
}

func (r *pesertaRepositoryImpl) UpdateJalur(ctx context.Context, id int, idJalur int) error {
	updates := map[string]interface{}{
		"idjalur":            idJalur,
		"idsekolah1":         nil,
		"idsekolah2":         nil,
		"self_konfirmation":  0,
	}

	return r.db.WithContext(ctx).
		Table("ps_spmb").
		Where("idps = ?", id).
		Updates(updates).Error
}

func (r *pesertaRepositoryImpl) UpdateKonfirmasi(ctx context.Context, id int) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Check current status first (idempotent)
		var currentStatus struct {
			SelfKonfirmation int
		}

		err := tx.Raw(`
			SELECT self_konfirmation
			FROM ps_spmb
			WHERE idps = ?
			FOR UPDATE
		`, id).Scan(&currentStatus).Error

		if err != nil {
			return fmt.Errorf("failed to get current status: %w", err)
		}

		// Idempotency: already confirmed
		if currentStatus.SelfKonfirmation == 1 {
			return nil // Already confirmed, no action needed
		}

		// Update with conditional WHERE (atomic)
		result := tx.Exec(`
			UPDATE ps_spmb
			SET self_konfirmation = 1,
				updated_at = NOW(),
				version = version + 1
			WHERE idps = ? AND self_konfirmation = 0
		`, id)

		if result.Error != nil {
			return fmt.Errorf("gagal update konfirmasi: %w", result.Error)
		}

		if result.RowsAffected == 0 {
			return fmt.Errorf("already confirmed or concurrent modification")
		}

		return nil
	})
}

func (r *pesertaRepositoryImpl) UpdateStatusBerkas(ctx context.Context, id int, status, catatan string) error {
	result := r.db.WithContext(ctx).Model(&models.Peserta{}).Where("idps = ?", id).Updates(map[string]interface{}{
		"status_berkas":  status,
		"catatan_berkas": catatan,
		"updated_at":     time.Now(),
	})
	if result.Error != nil {
		return fmt.Errorf("gagal update status berkas: %w", result.Error)
	}
	return nil
}

func (r *pesertaRepositoryImpl) UpdateGranularStatus(ctx context.Context, id int, category string, status string, reason string) error {
	updates := make(map[string]interface{})
	updates["updated_at"] = time.Now()

	switch category {
	case "biodata":
		updates["status_biodata"] = status
		if r.hasPesertaColumn("alasan_biodata") {
			updates["alasan_biodata"] = reason
		}
	case "orang_tua":
		updates["status_orang_tua"] = status
		if r.hasPesertaColumn("alasan_orang_tua") {
			updates["alasan_orang_tua"] = reason
		}
	case "alamat":
		updates["status_alamat"] = status
		if r.hasPesertaColumn("alasan_alamat") {
			updates["alasan_alamat"] = reason
		}
	default:
		return fmt.Errorf("kategori tidak valid: %s", category)
	}

	return r.db.WithContext(ctx).Model(&models.Peserta{}).Where("idps = ?", id).Updates(updates).Error
}

func (r *pesertaRepositoryImpl) UpdateCompletionFlags(ctx context.Context, idps int, completeDataDiri int, completePerwalian int) error {
	result := r.db.WithContext(ctx).Model(&models.Peserta{}).Where("idps = ?", idps).Updates(map[string]interface{}{
		"complete_datadiri":  completeDataDiri,
		"complete_perwalian": completePerwalian,
		"updated_at":         time.Now(),
	})
	if result.Error != nil {
		return fmt.Errorf("gagal update completion flags: %w", result.Error)
	}
	return nil
}

func (r *pesertaRepositoryImpl) FindByStatus(ctx context.Context, status string, jenjang string) ([]*models.Peserta, error) {
	var pesertas []*models.Peserta
	// Join with auth_users untuk filter jenjang
	query := `
		SELECT p.* FROM ps_spmb p
		INNER JOIN auth_users u ON p.idps = u.id
		WHERE p.status_berkas = ? AND u.jenjang = ?
		ORDER BY p.created_at DESC
	`
	result := r.db.WithContext(ctx).Raw(query, status, jenjang).Scan(&pesertas)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal find by status: %w", result.Error)
	}
	return pesertas, nil
}

func (r *pesertaRepositoryImpl) GetStatusDiterima(ctx context.Context, idps int) (*models.SekolahDiterima, error) {
	var result models.SekolahDiterima
	query := `
		SELECT s.id as idsekolah, s.nama_sekolah, mj.nama_jalur as jalur
		FROM ps_jalur jl
		INNER JOIN ms_sekolah s ON jl.idsekolah = s.id
		INNER JOIN ms_jalurspmb mj ON jl.idjalur = mj.idjalur
		WHERE jl.idps = ? AND jl.status_spmb = 1
	 LIMIT 1
	`
	dbResult := r.db.WithContext(ctx).Raw(query, idps).Scan(&result)
	if dbResult.Error != nil {
		return nil, fmt.Errorf("gagal get status diterima: %w", dbResult.Error)
	}
	if dbResult.RowsAffected == 0 {
		return nil, fmt.Errorf("peserta belum diterima")
	}
	return &result, nil
}

func (r *pesertaRepositoryImpl) CountByStatus(ctx context.Context, status string, jenjang string) (int64, error) {
	var count int64
	query := `
		SELECT COUNT(*) FROM ps_spmb p
		INNER JOIN auth_users u ON p.idps = u.id
		WHERE p.status_berkas = ? AND u.jenjang = ?
	`
	result := r.db.WithContext(ctx).Raw(query, status, jenjang).Scan(&count)
	if result.Error != nil {
		return 0, fmt.Errorf("gagal count by status: %w", result.Error)
	}
	return count, nil
}

func (r *pesertaRepositoryImpl) GetIncompleteData(ctx context.Context, jenjang string) ([]*models.Peserta, error) {
	var pesertas []*models.Peserta
	query := `
		SELECT p.* FROM ps_spmb p
		INNER JOIN auth_users u ON p.idps = u.id
		WHERE u.jenjang = ? AND (p.complete_datadiri = 0 OR p.complete_perwalian = 0 OR p.complete_berkas = 0)
		ORDER BY p.created_at DESC
	`
	result := r.db.WithContext(ctx).Raw(query, jenjang).Scan(&pesertas)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal get incomplete data: %w", result.Error)
	}
	return pesertas, nil
}

func (r *pesertaRepositoryImpl) FindPublicData(ctx context.Context, jenjang string, page, limit int, search string) ([]*models.Peserta, int, error) {
	var pesertas []*models.Peserta
	var total int64

	// Build parts
	selectClause := "SELECT p.*, u.jenjang"
	var selectArgs []interface{}
	if search != "" {
		selectClause += ", MATCH(p.nama_lengkap) AGAINST(? IN BOOLEAN MODE) as relevance"
		selectArgs = append(selectArgs, search)
	} else {
		selectClause += ", 0 as relevance"
	}

	fromClause := ` FROM ps_spmb p 
		INNER JOIN auth_users u ON p.idps = u.id 
		LEFT JOIN ms_sekolah s1 ON p.idsekolah1 = s1.id
		LEFT JOIN ms_sekolah s2 ON p.idsekolah2 = s2.id
		WHERE 1=1`
	var fromArgs []interface{}
	if jenjang != "" {
		fromClause += ` AND u.jenjang = ?`
		fromArgs = append(fromArgs, jenjang)
	}

	whereSearch := ""
	var searchArgs []interface{}
	if search != "" {
		whereSearch = ` AND (MATCH(p.nama_lengkap) AGAINST(? IN BOOLEAN MODE) > 0 
			OR p.no_pendaftaran LIKE CONCAT(?, '%') 
			OR u.nik LIKE CONCAT(?, '%') 
			OR s1.nama_sekolah LIKE CONCAT('%', ?, '%')
			OR s2.nama_sekolah LIKE CONCAT('%', ?, '%')
			OR u.phone LIKE CONCAT(?, '%') 
			OR u.email LIKE CONCAT(?, '%'))`
		searchArgs = append(searchArgs, search, search, search, search, search, search, search)
	}

	// 1. Count Total
	countQuery := "SELECT COUNT(*)" + fromClause + whereSearch
	var countArgs []interface{}
	countArgs = append(countArgs, fromArgs...)
	countArgs = append(countArgs, searchArgs...)

	if err := r.db.WithContext(ctx).Raw(countQuery, countArgs...).Scan(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("gagal count public data: %w", err)
	}

	// 2. Fetch Data
	offset := (page - 1) * limit
	dataQuery := selectClause + fromClause + whereSearch + ` ORDER BY relevance DESC, p.created_at DESC, p.id DESC LIMIT ? OFFSET ?`

	var dataArgs []interface{}
	dataArgs = append(dataArgs, selectArgs...)
	dataArgs = append(dataArgs, fromArgs...)
	dataArgs = append(dataArgs, searchArgs...)
	dataArgs = append(dataArgs, limit, offset)

	if err := r.db.WithContext(ctx).Raw(dataQuery, dataArgs...).Scan(&pesertas).Error; err != nil {
		return nil, 0, fmt.Errorf("gagal find public data: %w", err)
	}

	return pesertas, int(total), nil
}

// Helper functions untuk validasi

type ageSettings struct {
	cutoffDate           time.Time
	sdMinAgeYears        int
	sdPriorityAgeYears   int
	sdSpecialMinMonths   int
	smpMaxAgeYears       int
	ageValidationEnabled bool
	allowAgeOverride     bool
}

func parseDateYMD(dateStr string) (time.Time, bool) {
	if len(dateStr) < 10 {
		return time.Time{}, false
	}
	parsed, err := time.Parse("2006-01-02", dateStr[:10])
	if err != nil {
		return time.Time{}, false
	}
	return parsed, true
}

func (r *pesertaRepositoryImpl) getAgeSettings(ctx context.Context) ageSettings {
	defaults := ageSettings{
		cutoffDate:           time.Now(),
		sdMinAgeYears:        6,
		sdPriorityAgeYears:   7,
		sdSpecialMinMonths:   66,
		smpMaxAgeYears:       15,
		ageValidationEnabled: true,
		allowAgeOverride:     true,
	}

	var setting models.SystemSetting
	if err := r.db.WithContext(ctx).First(&setting).Error; err != nil {
		return defaults
	}

	cutoff := defaults.cutoffDate
	if parsed, ok := parseDateYMD(setting.RegistrationCutoffDate); ok {
		cutoff = parsed
	} else if parsed, ok := parseDateYMD(setting.RegistrationStart); ok {
		cutoff = parsed
	}

	sdMin := setting.SdMinAgeYears
	if sdMin <= 0 {
		sdMin = defaults.sdMinAgeYears
	}
	sdPriority := setting.SdPriorityAgeYears
	if sdPriority <= 0 {
		sdPriority = defaults.sdPriorityAgeYears
	}
	sdSpecialMonths := setting.SdSpecialMinMonths
	if sdSpecialMonths <= 0 {
		sdSpecialMonths = defaults.sdSpecialMinMonths
	}
	smpMax := setting.SmpMaxAgeYears
	if smpMax <= 0 {
		smpMax = defaults.smpMaxAgeYears
	}

	return ageSettings{
		cutoffDate:           cutoff,
		sdMinAgeYears:        sdMin,
		sdPriorityAgeYears:   sdPriority,
		sdSpecialMinMonths:   sdSpecialMonths,
		smpMaxAgeYears:       smpMax,
		ageValidationEnabled: setting.AgeValidationEnabled,
		allowAgeOverride:     setting.AllowAgeOverride,
	}
}

func calculateAgeAt(dob time.Time, cutoff time.Time) (int, int) {
	totalMonths := (cutoff.Year()-dob.Year())*12 + int(cutoff.Month()-dob.Month())
	if cutoff.Day() < dob.Day() {
		totalMonths--
	}
	if totalMonths < 0 {
		return 0, 0
	}
	return totalMonths / 12, totalMonths
}

func (r *pesertaRepositoryImpl) validateAgeWithSettings(ctx context.Context, tanggalLahir time.Time, jenjang string, override bool) (bool, error) {
	settings := r.getAgeSettings(ctx)
	if !settings.ageValidationEnabled {
		return false, nil
	}
	if override && settings.allowAgeOverride {
		return false, nil
	}

	years, totalMonths := calculateAgeAt(tanggalLahir, settings.cutoffDate)
	switch jenjang {
	case "SD":
		if years >= settings.sdMinAgeYears {
			return false, nil
		}
		if settings.sdSpecialMinMonths > 0 && totalMonths >= settings.sdSpecialMinMonths {
			return true, nil
		}
		return false, fmt.Errorf("usia peserta kurang dari %d tahun. Pendaftaran SD untuk usia di bawah %d tahun harus melalui Dinas Pendidikan setempat", settings.sdMinAgeYears, settings.sdMinAgeYears)
	case "SMP":
		if years <= settings.smpMaxAgeYears {
			return false, nil
		}
		return false, fmt.Errorf("usia maksimal untuk SMP adalah %d tahun", settings.smpMaxAgeYears)
	default:
		return false, fmt.Errorf("jenjang tidak valid")
	}
}

// ValidateAge memvalidasi umur berdasarkan tanggal lahir dan jenjang
func (r *pesertaRepositoryImpl) ValidateAge(tanggalLahir time.Time, jenjang string) error {
	_, err := r.validateAgeWithSettings(context.Background(), tanggalLahir, jenjang, false)
	return err
}

// EvaluateAge memvalidasi umur peserta dan mengembalikan flag special case
func (r *pesertaRepositoryImpl) EvaluateAge(ctx context.Context, tanggalLahir time.Time, jenjang string, override bool) (bool, error) {
	return r.validateAgeWithSettings(ctx, tanggalLahir, jenjang, override)
}

// ValidateNIK memvalidasi format dasar NIK dan umur berdasarkan jenjang.
func (r *pesertaRepositoryImpl) ValidateNIK(nik, jenjang string, tanggalLahir *time.Time) error {
	if len(nik) != 16 {
		return fmt.Errorf("NIK harus 16 digit")
	}

	if tanggalLahir != nil && !tanggalLahir.IsZero() {
		if _, err := r.validateAgeWithSettings(context.Background(), *tanggalLahir, jenjang, false); err != nil {
			return err
		}
	}

	return nil
}

// ExtractGenderFromNIK mendeteksi jenis kelamin dari NIK (L/P) (Poin 4)
func ExtractGenderFromNIK(nik string) string {
	if len(nik) < 8 {
		return "L"
	}
	dayPart, _ := strconv.Atoi(nik[6:8])
	if dayPart > 40 {
		return "P"
	}
	return "L"
}

func (r *pesertaRepositoryImpl) UpdateCompleteBerkasStatus(ctx context.Context, idps int, status int) error {
	return r.db.WithContext(ctx).Model(&models.Peserta{}).Where("idps = ?", idps).Update("complete_berkas", status).Error
}

func (r *pesertaRepositoryImpl) UpdateCompletePrestasiStatus(ctx context.Context, idps int, status int) error {
	return r.db.WithContext(ctx).Model(&models.Peserta{}).Where("idps = ?", idps).Update("complete_prestasi", status).Error
}

func (r *pesertaRepositoryImpl) GetSekolahName(ctx context.Context, id int) (string, error) {
	var name string
	err := r.db.WithContext(ctx).Table("ms_sekolah").Select("nama_sekolah").Where("id = ?", id).Scan(&name).Error
	return name, err
}

func (r *pesertaRepositoryImpl) GetJalurName(ctx context.Context, id int) (string, error) {
	var name string
	err := r.db.WithContext(ctx).Table("ms_jalurspmb").Select("nama_jalur").Where("idjalur = ?", id).Scan(&name).Error
	return name, err
}

// ValidateIrisan mengecek apakah ID kelurahan ada di dalam list irisan sekolah (Poin 22)
func (r *pesertaRepositoryImpl) ValidateIrisan(ctx context.Context, idSekolah int, idKelurahan int) (bool, error) {
	var irisan string
	err := r.db.WithContext(ctx).Table("ms_sekolah").Select("irisan").Where("id = ?", idSekolah).Scan(&irisan).Error
	if err != nil {
		return false, err
	}

	if irisan == "" {
		// Jika irisan kosong, asumsikan tidak ada batasan atau belum diset
		return false, nil
	}

	// Format irisan diharapkan: "ID1,ID2,ID3"
	kelurahanStr := strconv.Itoa(idKelurahan)
	list := strings.Split(irisan, ",")
	for _, id := range list {
		if strings.TrimSpace(id) == kelurahanStr {
			return true, nil
		}
	}

	return false, nil
}

func (r *pesertaRepositoryImpl) UpdatePhoto(ctx context.Context, idps int, photoURL string) error {
	return r.db.WithContext(ctx).Table("ps_spmb").Where("idps = ?", idps).Update("foto", photoURL).Error
}

// FindParentByNIK mencari data orang tua (ayah/ibu) yang sudah pernah terdaftar (Poin 15)
func (r *pesertaRepositoryImpl) FindParentByNIK(ctx context.Context, nik string) (map[string]interface{}, error) {
	var result struct {
		NamaAyah       string `gorm:"column:nama_ayah"`
		PekerjaanAyah  int    `gorm:"column:pekerjaan_ayah"`
		PendidikanAyah int    `gorm:"column:pendidikan_ayah"`
		NamaIbu        string `gorm:"column:nama_ibu"`
		PekerjaanIbu   int    `gorm:"column:pekerjaan_ibu"`
		PendidikanIbu  int    `gorm:"column:pendidikan_ibu"`
	}

	// Cari sebagai Ayah
	err := r.db.WithContext(ctx).Table("ps_spmb").
		Select("nama_ayah, pekerjaan_ayah, pendidikan_ayah").
		Where("nik_ayah = ?", nik).
		Order("id DESC").
		Limit(1).
		Scan(&result).Error

	if err == nil && result.NamaAyah != "" {
		return map[string]interface{}{
			"nama":       result.NamaAyah,
			"pekerjaan":  result.PekerjaanAyah,
			"pendidikan": result.PendidikanAyah,
			"role":       "ayah",
		}, nil
	}

	// Cari sebagai Ibu
	err = r.db.WithContext(ctx).Table("ps_spmb").
		Select("nama_ibu, pekerjaan_ibu, pendidikan_ibu").
		Where("nik_ibu = ?", nik).
		Order("id DESC").
		Limit(1).
		Scan(&result).Error

	if err == nil && result.NamaIbu != "" {
		return map[string]interface{}{
			"nama":       result.NamaIbu,
			"pekerjaan":  result.PekerjaanIbu,
			"pendidikan": result.PendidikanIbu,
			"role":       "ibu",
		}, nil
	}

	return nil, gorm.ErrRecordNotFound
}

func (r *pesertaRepositoryImpl) SavePrestasiDoc(ctx context.Context, doc *models.PrestasiDoc) error {
	if doc == nil {
		return fmt.Errorf("dokumen prestasi tidak boleh kosong")
	}
	if doc.UploadedAt.IsZero() {
		doc.UploadedAt = time.Now()
	}
	doc.PesertaUploaded = true
	if strings.TrimSpace(doc.ClientID) != "" {
		var existing models.PrestasiDoc
		err := r.db.WithContext(ctx).
			Where("idps = ? AND client_id = ?", doc.IDPS, doc.ClientID).
			First(&existing).Error
		if err == nil {
			updates := map[string]interface{}{
				"item_name":               doc.ItemName,
				"section":                 doc.Section,
				"jenis_prestasi":          doc.JenisPrestasi,
				"tingkat_prestasi":        doc.TingkatPrestasi,
				"jenis_juara":             doc.JenisJuara,
				"kategori_prestasi":       doc.KategoriPrestasi,
				"kategori_tka":            doc.KategoriTKA,
				"group_key":               doc.GroupKey,
				"nilai":                   doc.Nilai,
				"catatan":                 nil,
				"file_url":                doc.FileURL,
				"original_filename":       doc.OriginalFilename,
				"peserta_uploaded":        true,
				"sekolah_verified":        false,
				"sekolah_verified_at":     nil,
				"sekolah_notes":           nil,
				"dinas_verified":          false,
				"dinas_verified_at":       nil,
				"dinas_notes":             nil,
				"super_admin_verified":    false,
				"super_admin_verified_at": nil,
				"super_admin_notes":       nil,
				"updated_at":              time.Now(),
			}
			return r.db.WithContext(ctx).Model(&existing).Updates(updates).Error
		}
	}
	return r.db.WithContext(ctx).Create(doc).Error
}

func (r *pesertaRepositoryImpl) DeletePrestasiDoc(ctx context.Context, idps int, docID string) error {
	return r.db.WithContext(ctx).Where("id = ? AND idps = ?", docID, idps).Delete(&models.PrestasiDoc{}).Error
}

func (r *pesertaRepositoryImpl) GetPrestasiDocStatus(ctx context.Context, idps int) (*models.PrestasiDocStatus, error) {
	var prestasi models.PrestasiDoc
	err := r.db.WithContext(ctx).
		Where("idps = ?", idps).
		Order("uploaded_at DESC").
		Limit(1).
		First(&prestasi).Error

	if err != nil && err != gorm.ErrRecordNotFound {
		return nil, err
	}

	if err == gorm.ErrRecordNotFound {
		return &models.PrestasiDocStatus{
			PesertaUploaded:    false,
			SekolahVerified:    false,
			DinasVerified:      false,
			SuperAdminVerified: false,
		}, nil
	}

	return &models.PrestasiDocStatus{
		ID:                 prestasi.ID,
		PesertaUploaded:    prestasi.PesertaUploaded,
		SekolahVerified:    prestasi.SekolahVerified,
		DinasVerified:      prestasi.DinasVerified,
		SuperAdminVerified: prestasi.SuperAdminVerified,
		UploadedAt:         prestasi.UploadedAt,
		UpdatedAt:          prestasi.UpdatedAt,
		FileURL:            prestasi.FileURL,
		OriginalFilename:   prestasi.OriginalFilename,
		ClientID:           prestasi.ClientID,
		ItemName:           prestasi.ItemName,
		Section:            prestasi.Section,
		GroupKey:           prestasi.GroupKey,
		JenisPrestasi:      prestasi.JenisPrestasi,
		TingkatPrestasi:    prestasi.TingkatPrestasi,
		JenisJuara:         prestasi.JenisJuara,
		KategoriPrestasi:   prestasi.KategoriPrestasi,
		KategoriTKA:        prestasi.KategoriTKA,
		Nilai:              prestasi.Nilai,
		Catatan: func() string {
			if prestasi.Catatan != nil {
				return *prestasi.Catatan
			}
			return ""
		}(),
		SekolahNotes: func() string {
			if prestasi.SekolahNotes != nil {
				return *prestasi.SekolahNotes
			}
			return ""
		}(),
		DinasNotes: func() string {
			if prestasi.DinasNotes != nil {
				return *prestasi.DinasNotes
			}
			return ""
		}(),
		SuperAdminNotes: func() string {
			if prestasi.SuperAdminNotes != nil {
				return *prestasi.SuperAdminNotes
			}
			return ""
		}(),
	}, nil
}

func (r *pesertaRepositoryImpl) GetPrestasiDocStatuses(ctx context.Context, idps int) ([]models.PrestasiDocStatus, error) {
	var prestasis []models.PrestasiDoc
	err := r.db.WithContext(ctx).
		Where("idps = ?", idps).
		Order("uploaded_at DESC").
		Find(&prestasis).Error

	if err != nil && err != gorm.ErrRecordNotFound {
		return nil, err
	}

	var statuses []models.PrestasiDocStatus
	for _, prestasi := range prestasis {
		statuses = append(statuses, models.PrestasiDocStatus{
			ID:                         prestasi.ID,
			PesertaUploaded:            prestasi.PesertaUploaded,
			SekolahVerified:            prestasi.SekolahVerified,
			DinasVerified:              prestasi.DinasVerified,
			SuperAdminVerified:         prestasi.SuperAdminVerified,
			UploadedAt:                 prestasi.UploadedAt,
			UpdatedAt:                  prestasi.UpdatedAt,
			FileURL:                    prestasi.FileURL,
			OriginalFilename:           prestasi.OriginalFilename,
			ClientID:                   prestasi.ClientID,
			ItemName:                   prestasi.ItemName,
			Section:                    prestasi.Section,
			GroupKey:                   prestasi.GroupKey,
			JenisPrestasi:              prestasi.JenisPrestasi,
			TingkatPrestasi:            prestasi.TingkatPrestasi,
			JenisJuara:                 prestasi.JenisJuara,
			KategoriPrestasi:           prestasi.KategoriPrestasi,
			KategoriTKA:                prestasi.KategoriTKA,
			Nilai:                      prestasi.Nilai,
			StudentAcademicSelected:    prestasi.StudentAcademicSelected,
			StudentNonAcademicSelected: prestasi.StudentNonAcademicSelected,
			Catatan: func() string {
				if prestasi.Catatan != nil {
					return *prestasi.Catatan
				}
				return ""
			}(),
			SekolahNotes: func() string {
				if prestasi.SekolahNotes != nil {
					return *prestasi.SekolahNotes
				}
				return ""
			}(),
			DinasNotes: func() string {
				if prestasi.DinasNotes != nil {
					return *prestasi.DinasNotes
				}
				return ""
			}(),
			SuperAdminNotes: func() string {
				if prestasi.SuperAdminNotes != nil {
					return *prestasi.SuperAdminNotes
				}
				return ""
			}(),
		})
	}

	return statuses, nil
}
