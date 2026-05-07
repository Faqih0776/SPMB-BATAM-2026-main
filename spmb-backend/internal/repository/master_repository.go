package repository

import (
	"context"
	"fmt"
	"strings"

	"gorm.io/gorm"

	"github.com/spmb/backend/internal/models"
)

// JalurStat merepresentasikan statistik per jalur pendaftaran
type JalurStat struct {
	IDJalur   int    `json:"id_jalur"`
	NamaJalur string `json:"nama_jalur"`
	Jenjang   string `json:"jenjang"`
	Count     int64  `json:"count"`
}

// MasterRepository menggabungkan semua repository untuk data master/master data
type MasterRepository interface {
	// Agama methods
	GetAllAgama(ctx context.Context) ([]*models.Agama, error)

	// Pekerjaan methods
	GetAllPekerjaan(ctx context.Context) ([]*models.Pekerjaan, error)

	// Pendidikan methods
	GetAllPendidikan(ctx context.Context) ([]*models.Pendidikan, error)

	// Khusus methods
	GetAllKhusus(ctx context.Context) ([]*models.Khusus, error)

	// Transport methods
	GetAllTransport(ctx context.Context) ([]*models.Transport, error)

	// Global Statistics for public homepage
	GetGlobalStatistics(ctx context.Context) (totalSchools, smpQuota, sdQuota, totalRegistered, sdRegistered, smpRegistered int64, jalurStats []JalurStat, err error)

	// GetSystemSettings
	GetSystemSettings(ctx context.Context) (*models.SystemSetting, error)
	// GetAnnouncementConfigFor resolves most-specific announcement config for jalur+jenjang.
	// Returns (nil, nil) if no config exists.
	GetAnnouncementConfigFor(ctx context.Context, jalurID *int, jenjang string) (*models.AnnouncementConfig, error)

	// CMS Methods
	GetTimelines(ctx context.Context) ([]models.Timeline, error)
	GetRequirements(ctx context.Context) ([]models.Requirement, error)
	GetRegistrationFlows(ctx context.Context) ([]models.RegistrationFlow, error)
	GetFAQs(ctx context.Context) ([]models.FAQ, error)
	GetJuknis(ctx context.Context) ([]models.Juknis, error)
	GetInformations(ctx context.Context) ([]models.Information, error)
	GetVideoTutorials(ctx context.Context) ([]models.VideoTutorial, error)

	// Name Getters
	GetPekerjaanName(ctx context.Context, id int) (string, error)
	GetPendidikanName(ctx context.Context, id int) (string, error)
}

// masterRepositoryImpl adalah implementasi dari MasterRepository
type masterRepositoryImpl struct {
	db *gorm.DB
}

// NewMasterRepository membuat MasterRepository baru
func NewMasterRepository(db *gorm.DB) MasterRepository {
	return &masterRepositoryImpl{
		db: db,
	}
}

func (r *masterRepositoryImpl) GetAllAgama(ctx context.Context) ([]*models.Agama, error) {
	var agamas []*models.Agama
	result := r.db.WithContext(ctx).
		Order("idagama ASC").
		Find(&agamas)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal get all agama: %w", result.Error)
	}
	return agamas, nil
}

func (r *masterRepositoryImpl) GetAllPekerjaan(ctx context.Context) ([]*models.Pekerjaan, error) {
	var pekerjaans []*models.Pekerjaan
	result := r.db.WithContext(ctx).
		Order("idpekerjaan ASC").
		Find(&pekerjaans)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal get all pekerjaan: %w", result.Error)
	}
	return pekerjaans, nil
}

func (r *masterRepositoryImpl) GetAllPendidikan(ctx context.Context) ([]*models.Pendidikan, error) {
	var pendidikans []*models.Pendidikan
	result := r.db.WithContext(ctx).
		Order("idpendidikan ASC").
		Find(&pendidikans)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal get all pendidikan: %w", result.Error)
	}
	return pendidikans, nil
}

func (r *masterRepositoryImpl) GetAllKhusus(ctx context.Context) ([]*models.Khusus, error) {
	var khusus []*models.Khusus
	result := r.db.WithContext(ctx).
		Order("idkhusus ASC").
		Find(&khusus)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal get all khusus: %w", result.Error)
	}
	return khusus, nil
}

func (r *masterRepositoryImpl) GetAllTransport(ctx context.Context) ([]*models.Transport, error) {
	var transports []*models.Transport
	result := r.db.WithContext(ctx).
		Order("idtransport ASC").
		Find(&transports)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal get all transport: %w", result.Error)
	}
	return transports, nil
}

func (r *masterRepositoryImpl) GetGlobalStatistics(ctx context.Context) (int64, int64, int64, int64, int64, int64, []JalurStat, error) {
	var totalSchools, smpQuota, sdQuota, totalRegistered, sdRegistered, smpRegistered int64
	var jalurStats []JalurStat

	// 1. Total Sekolah Negeri (ms_sekolah)
	err := r.db.WithContext(ctx).Table("ms_sekolah").Where("status = 1").Count(&totalSchools).Error
	if err != nil {
		return 0, 0, 0, 0, 0, 0, nil, fmt.Errorf("failed to count schools: %w", err)
	}

	// 2. Total Kuota SMP Tersedia
	err = r.db.WithContext(ctx).Table("ms_sekolah").
		Where("jenjang = ? AND status = 1", "SMP").
		Select("COALESCE(SUM(total_quota), 0)").
		Row().Scan(&smpQuota)
	if err != nil {
		return 0, 0, 0, 0, 0, 0, nil, fmt.Errorf("failed to sum smp quotas: %w", err)
	}

	// 3. Total Kuota SD Tersedia
	err = r.db.WithContext(ctx).Table("ms_sekolah").
		Where("jenjang = ? AND status = 1", "SD").
		Select("COALESCE(SUM(total_quota), 0)").
		Row().Scan(&sdQuota)
	if err != nil {
		return 0, 0, 0, 0, 0, 0, nil, fmt.Errorf("failed to sum sd quotas: %w", err)
	}

	// 4. Total Pendaftar Terdaftar (ps_spmb confirmed)
	err = r.db.WithContext(ctx).Table("ps_spmb").
		Where("self_konfirmation = 1").
		Count(&totalRegistered).Error
	if err != nil {
		return 0, 0, 0, 0, 0, 0, nil, fmt.Errorf("failed to count registered: %w", err)
	}

	// 5. Total Pendaftar SD
	r.db.WithContext(ctx).Table("ps_spmb").
		Joins("JOIN auth_users ON ps_spmb.idps = auth_users.id").
		Where("ps_spmb.self_konfirmation = 1 AND auth_users.jenjang = ?", "SD").
		Count(&sdRegistered)

	// 6. Total Pendaftar SMP
	r.db.WithContext(ctx).Table("ps_spmb").
		Joins("JOIN auth_users ON ps_spmb.idps = auth_users.id").
		Where("ps_spmb.self_konfirmation = 1 AND auth_users.jenjang = ?", "SMP").
		Count(&smpRegistered)

	// 7. Statistik per Jalur
	err = r.db.WithContext(ctx).Raw(`
		SELECT 
			mj.idjalur as id_jalur, 
			mj.nama_jalur, 
			mj.jenjang,
			COUNT(p.id) as count
		FROM ms_jalurspmb mj
		LEFT JOIN ps_spmb p ON p.idjalur = mj.idjalur AND p.self_konfirmation = 1
		GROUP BY mj.idjalur, mj.nama_jalur, mj.jenjang
		ORDER BY mj.jenjang DESC, mj.idjalur ASC
	`).Scan(&jalurStats).Error
	if err != nil {
		jalurStats = []JalurStat{}
	}

	return totalSchools, smpQuota, sdQuota, totalRegistered, sdRegistered, smpRegistered, jalurStats, nil
}

func (r *masterRepositoryImpl) GetSystemSettings(ctx context.Context) (*models.SystemSetting, error) {
	var setting models.SystemSetting
	err := r.db.WithContext(ctx).First(&setting).Error
	if err != nil {
		// Return default settings if none exist
		return &models.SystemSetting{
			RadiusZonasiKm:   3.0,
			RegistrationOpen: true,
			CurrentYear:      "2025/2026",
			MaxSchools:       2,
			MaintenanceMode:  false,
			SiteName:         "SPMB Kota Batam",
			SdMinAgeYears:       6,
			SdPriorityAgeYears:  7,
			SdSpecialMinMonths:  66,
			SmpMaxAgeYears:      15,
			AgeValidationEnabled: true,
			AllowAgeOverride:     true,
			WhatsappURL:      "https://wa.me/6281234567890",
			EmailURL:         "helpdesk@spmbbatam.go.id",
			WebsiteURL:       "https://spmbbatam.go.id",
			InstagramURL:     "https://instagram.com/spmbbatam",
			FacebookURL:      "https://facebook.com/spmbbatam",
			YoutubeURL:       "https://youtube.com/spmbbatam",
		}, nil
	}
	return &setting, nil
}

func (r *masterRepositoryImpl) GetAnnouncementConfigFor(ctx context.Context, jalurID *int, jenjang string) (*models.AnnouncementConfig, error) {
	// If the table doesn't exist yet, treat as no config.
	if !r.db.Migrator().HasTable(&models.AnnouncementConfig{}) {
		return nil, nil
	}

	jalur := 0
	if jalurID != nil && *jalurID > 0 {
		jalur = *jalurID
	}
	jenjang = strings.TrimSpace(strings.ToUpper(jenjang))

	var cfg models.AnnouncementConfig
	err := r.db.WithContext(ctx).Raw(`
		SELECT *
		FROM sys_announcement_config
		WHERE (jalur_id IS NULL OR jalur_id = ?)
		  AND (jenjang = '' OR UPPER(jenjang) = ?)
		ORDER BY
		  CASE WHEN jalur_id = ? THEN 2 WHEN jalur_id IS NULL THEN 1 ELSE 0 END DESC,
		  CASE WHEN UPPER(jenjang) = ? THEN 2 WHEN jenjang = '' THEN 1 ELSE 0 END DESC,
		  id DESC
		LIMIT 1
	`, jalur, jenjang, jalur, jenjang).Scan(&cfg).Error
	if err != nil {
		return nil, err
	}
	if cfg.ID == 0 {
		return nil, nil
	}
	return &cfg, nil
}

func (r *masterRepositoryImpl) GetTimelines(ctx context.Context) ([]models.Timeline, error) {
	var timelines []models.Timeline
	err := r.db.WithContext(ctx).Order("urutan ASC, created_at ASC").Find(&timelines).Error
	return timelines, err
}

func (r *masterRepositoryImpl) GetRequirements(ctx context.Context) ([]models.Requirement, error) {
	var requirements []models.Requirement
	err := r.db.WithContext(ctx).Where("is_active = ?", true).Order("urutan ASC, created_at ASC").Find(&requirements).Error
	return requirements, err
}

func (r *masterRepositoryImpl) GetRegistrationFlows(ctx context.Context) ([]models.RegistrationFlow, error) {
	var flows []models.RegistrationFlow
	err := r.db.WithContext(ctx).Order("langkah ASC, urutan ASC").Find(&flows).Error
	return flows, err
}

func (r *masterRepositoryImpl) GetFAQs(ctx context.Context) ([]models.FAQ, error) {
	var faqs []models.FAQ
	err := r.db.WithContext(ctx).Where("is_active = ?", true).Order("urutan ASC, created_at ASC").Find(&faqs).Error
	return faqs, err
}

func (r *masterRepositoryImpl) GetJuknis(ctx context.Context) ([]models.Juknis, error) {
	var juknis []models.Juknis
	err := r.db.WithContext(ctx).Where("is_active = ?", true).Order("urutan ASC, created_at ASC").Find(&juknis).Error
	if err == nil {
		for i := range juknis {
			juknis[i].Deskripsi = juknis[i].Konten
		}
	}
	return juknis, err
}

func (r *masterRepositoryImpl) GetInformations(ctx context.Context) ([]models.Information, error) {
	var results []models.Information
	err := r.db.WithContext(ctx).Where("is_active = ?", true).Order("urutan ASC, created_at DESC").Find(&results).Error
	return results, err
}

func (r *masterRepositoryImpl) GetVideoTutorials(ctx context.Context) ([]models.VideoTutorial, error) {
	var results []models.VideoTutorial
	err := r.db.WithContext(ctx).Where("is_active = ?", true).Order("urutan ASC, created_at DESC").Find(&results).Error
	return results, err
}

func (r *masterRepositoryImpl) GetPekerjaanName(ctx context.Context, id int) (string, error) {
	var name string
	err := r.db.WithContext(ctx).Table("ms_pekerjaan").Select("nama_pekerjaan").Where("idpekerjaan = ?", id).Scan(&name).Error
	return name, err
}

func (r *masterRepositoryImpl) GetPendidikanName(ctx context.Context, id int) (string, error) {
	var name string
	err := r.db.WithContext(ctx).Table("ms_pendidikan").Select("nama_pendidikan").Where("idpendidikan = ?", id).Scan(&name).Error
	return name, err
}
