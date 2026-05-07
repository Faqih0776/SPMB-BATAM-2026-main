package repository

import (
	"context"
	"fmt"
	"math"
	"strings"

	"gorm.io/gorm"

	"github.com/spmb/backend/internal/models"
)

// SekolahRepository mendefinisikan interface untuk operasi data sekolah
type SekolahRepository interface {
	// FindAll mendapatkan semua sekolah berdasarkan jenjang dan pencarian
	FindAll(ctx context.Context, jenjang string, search string) ([]*models.Sekolah, error)

	// FindByID mendapatkan sekolah berdasarkan ID
	FindByID(ctx context.Context, id int) (*models.Sekolah, error)

	// FindByKelurahan mendapatkan sekolah berdasarkan kelurahan
	FindByKelurahan(ctx context.Context, idKelurahan int, jenjang string) ([]*models.Sekolah, error)

	// FindNearby mendapatkan sekolah terdekat berdasarkan koordinat
	FindNearby(ctx context.Context, lat, long float64, jenjang string, radiusKm float64) ([]*models.SekolahDistance, error)

	// GetRecommendedSchools mendapatkan rekomendasi sekolah berdasarkan jarak dan pencarian
	GetRecommendedSchools(ctx context.Context, lat, long float64, jenjang string, search string, idKelurahan *int, ignoreIrisan bool) ([]*models.SekolahDistance, error)

	// GetQuota mendapatkan quota sekolah untuk jalur tertentu
	GetQuota(ctx context.Context, idSekolah int, jalur string) (int, error)

	// UpdateQuota mengupdate quota sekolah
	UpdateQuota(ctx context.Context, idSekolah int, jalur string, quota int) error

	// GetZones mendapatkan zona (kelurahan) sekolah
	GetZones(ctx context.Context, idSekolah int) ([]*models.Kelurahan, error)

	// CountPesertaBySchool menghitung jumlah peserta per sekolah
	CountPesertaBySchool(ctx context.Context, idSekolah int, jalur string) (int, error)

	// AtomicDecrementPathQuota atomically decrements quota in ms_sekolah_kuota
	AtomicDecrementPathQuota(ctx context.Context, sekolahID int, jalurID int) (int, error)

	// AtomicIncrementPathQuota increments quota in ms_sekolah_kuota
	AtomicIncrementPathQuota(ctx context.Context, sekolahID int, jalurID int) error

	// GetPathQuotas mendapatkan semua kuota per jalur untuk sekolah tertentu
	GetPathQuotas(ctx context.Context, sekolahID int) ([]models.SekolahPathQuota, error)

	// GetPathQuotasBatch mendapatkan kuota untuk banyak sekolah dalam 1 query
	GetPathQuotasBatch(ctx context.Context, sekolahIDs []int) (map[int][]models.SekolahPathQuota, error)

	// FindNearbyWithQuota mendapatkan sekolah terdekat yang memiliki kuota sisa untuk jalur tertentu
	FindNearbyWithQuota(ctx context.Context, lat, long float64, jenjang string, jalurID int) ([]*models.SekolahDistance, error)

	// FindAvailableWithQuota mendapatkan kandidat sekolah aktif dengan sisa kuota, opsional dibatasi irisan kelurahan
	FindAvailableWithQuota(ctx context.Context, jenjang string, jalurID int, idKelurahan *int, excludeIDs []int, ignoreIrisan bool) ([]*models.SekolahDistance, error)

	// GetTopSchools mendapatkan sekolah dengan pendaftar terbanyak
	GetTopSchools(ctx context.Context, jenjang string, limit int) ([]map[string]interface{}, error)
}

// sekolahRepositoryImpl adalah implementasi dari SekolahRepository
type sekolahRepositoryImpl struct {
	db *gorm.DB
}

// NewSekolahRepository membuat SekolahRepository baru
func NewSekolahRepository(db *gorm.DB) SekolahRepository {
	return &sekolahRepositoryImpl{
		db: db,
	}
}

func (r *sekolahRepositoryImpl) FindAll(ctx context.Context, jenjang string, search string) ([]*models.Sekolah, error) {
	var sekolahs []*models.Sekolah
	query := r.db.WithContext(ctx).
		Table("ms_sekolah").
		Select("ms_sekolah.*, ms_kelurahan.nama_kecamatan as kecamatan").
		Joins("LEFT JOIN ms_kelurahan ON ms_kelurahan.idkelurahan = ms_sekolah.idkelurahan")

	if jenjang != "" {
		query = query.Where("ms_sekolah.jenjang = ?", jenjang)
	}

	if search != "" {
		query = query.Where("ms_sekolah.nama_sekolah LIKE ?", "%"+search+"%")
	}

	result := query.Order("ms_sekolah.id ASC").
		Find(&sekolahs)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal find all sekolah: %w", result.Error)
	}
	return sekolahs, nil
}

func (r *sekolahRepositoryImpl) FindByID(ctx context.Context, id int) (*models.Sekolah, error) {
	var sekolah models.Sekolah
	result := r.db.WithContext(ctx).
		Table("ms_sekolah").
		Select("ms_sekolah.*, ms_kelurahan.nama_kecamatan as kecamatan").
		Joins("LEFT JOIN ms_kelurahan ON ms_kelurahan.idkelurahan = ms_sekolah.idkelurahan").
		Where("ms_sekolah.id = ?", id).
		First(&sekolah)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("sekolah dengan ID %d tidak ditemukan", id)
		}
		return nil, fmt.Errorf("gagal find sekolah by ID: %w", result.Error)
	}
	return &sekolah, nil
}

func (r *sekolahRepositoryImpl) FindByKelurahan(ctx context.Context, idKelurahan int, jenjang string) ([]*models.Sekolah, error) {
	var sekolahs []*models.Sekolah
	// Untuk FIND_IN_SET, kita perlu menggunakan raw SQL
	result := r.db.WithContext(ctx).
		Table("ms_sekolah").
		Select("ms_sekolah.*, ms_kelurahan.nama_kecamatan as kecamatan").
		Joins("LEFT JOIN ms_kelurahan ON ms_kelurahan.idkelurahan = ms_sekolah.idkelurahan").
		Where("ms_sekolah.jenjang = ? AND ms_sekolah.status = 1 AND FIND_IN_SET(?, ms_sekolah.irisan) <> 0", jenjang, idKelurahan).
		Order("ms_sekolah.id ASC").
		Find(&sekolahs)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal find sekolah by kelurahan: %w", result.Error)
	}
	return sekolahs, nil
}

func (r *sekolahRepositoryImpl) FindNearby(ctx context.Context, lat, long float64, jenjang string, radiusKm float64) ([]*models.SekolahDistance, error) {
	var results []*models.SekolahDistance

	err := r.db.WithContext(ctx).Table("ms_sekolah").
		Select("ms_sekolah.*, (6371 * ACOS(LEAST(1.0, GREATEST(-1.0, COS(RADIANS(?)) * COS(RADIANS(lat)) * COS(RADIANS(`long`) - RADIANS(?)) + SIN(RADIANS(?)) * SIN(RADIANS(lat)))))) AS jarak_km", lat, long, lat).
		Where("jenjang = ? AND status = 1 AND lat IS NOT NULL AND `long` IS NOT NULL", jenjang).
		Having("jarak_km < ?", radiusKm).
		Order("jarak_km ASC").
		Find(&results).Error

	if err != nil {
		return nil, fmt.Errorf("gagal find nearby sekolah: %w", err)
	}
	return results, nil
}

func (r *sekolahRepositoryImpl) GetRecommendedSchools(ctx context.Context, lat, long float64, jenjang string, search string, idKelurahan *int, ignoreIrisan bool) ([]*models.SekolahDistance, error) {
	results := []*models.SekolahDistance{}

	query := r.db.WithContext(ctx).Table("ms_sekolah").
		Select("ms_sekolah.*, (6371 * ACOS(LEAST(1.0, GREATEST(-1.0, COS(RADIANS(?)) * COS(RADIANS(lat)) * COS(RADIANS(`long`) - RADIANS(?)) + SIN(RADIANS(?)) * SIN(RADIANS(lat)))))) AS jarak_km", lat, long, lat).
		Where("jenjang = ? AND status = 1 AND lat IS NOT NULL AND `long` IS NOT NULL", jenjang)

	if !ignoreIrisan && idKelurahan != nil && *idKelurahan > 0 {
		query = query.Where("FIND_IN_SET(?, ms_sekolah.irisan) <> 0", *idKelurahan)
	}

	if search != "" {
		query = query.Where("nama_sekolah LIKE ?", "%"+search+"%")
	}

	err := query.Order("jarak_km ASC").Find(&results).Error
	if err != nil {
		return nil, fmt.Errorf("gagal get recommended schools: %w", err)
	}

	if search == "" && len(results) < 5 {
		// Fallback: If results are empty or too few, add more schools from the same jenjang without irisan filter
		var additionalResults []*models.SekolahDistance
		fallbackQuery := r.db.WithContext(ctx).Table("ms_sekolah").
			Select("ms_sekolah.*, (6371 * ACOS(LEAST(1.0, GREATEST(-1.0, COS(RADIANS(?)) * COS(RADIANS(lat)) * COS(RADIANS(`long`) - RADIANS(?)) + SIN(RADIANS(?)) * SIN(RADIANS(lat)))))) AS jarak_km", lat, long, lat).
			Where("jenjang = ? AND status = 1 AND lat IS NOT NULL AND `long` IS NOT NULL", jenjang)

		if len(results) > 0 {
			ids := make([]int, 0, len(results))
			for _, r := range results {
				ids = append(ids, r.Sekolah.ID)
			}
			fallbackQuery = fallbackQuery.Where("ms_sekolah.id NOT IN ?", ids)
		}

		fallbackQuery.Order("jarak_km ASC").
			Limit(10 - len(results)).
			Find(&additionalResults)
		
		results = append(results, additionalResults...)
	}

	// Final Fallback: If still empty (e.g., all schools have no lat/long), just show any schools of that jenjang
	if len(results) == 0 {
		var sekolahs []*models.Sekolah
		r.db.WithContext(ctx).
			Table("ms_sekolah").
			Where("jenjang = ? AND status = 1", jenjang).
			Limit(10).
			Find(&sekolahs)

		for _, s := range sekolahs {
			results = append(results, &models.SekolahDistance{
				Sekolah: *s,
				Jarak:   0,
			})
		}
	}

	return results, nil
}

func (r *sekolahRepositoryImpl) GetQuota(ctx context.Context, idSekolah int, jalur string) (int, error) {
	var sekolah models.Sekolah
	result := r.db.WithContext(ctx).Where("id = ?", idSekolah).First(&sekolah)
	if result.Error != nil {
		return 0, fmt.Errorf("gagal get quota: %w", result.Error)
	}

	switch jalur {
	case "zonasi", "domisili":
		return sekolah.QuotaZonasi, nil
	case "afirmasi":
		return sekolah.QuotaAfirmasi, nil
	case "perpindahan", "mutasi":
		return sekolah.QuotaPerpindahan, nil
	case "prestasi":
		return sekolah.QuotaPrestasi, nil
	default:
		return 0, fmt.Errorf("jalur tidak valid: %s", jalur)
	}
}

func (r *sekolahRepositoryImpl) UpdateQuota(ctx context.Context, idSekolah int, jalur string, quota int) error {
	var field string
	switch jalur {
	case "zonasi", "domisili":
		field = "quota_zonasi"
	case "afirmasi":
		field = "quota_afirmasi"
	case "perpindahan", "mutasi":
		field = "quota_perpindahan"
	case "prestasi":
		field = "quota_prestasi"
	default:
		return fmt.Errorf("jalur tidak valid: %s", jalur)
	}

	result := r.db.WithContext(ctx).
		Model(&models.Sekolah{}).
		Where("id = ?", idSekolah).
		Update(field, quota)
	if result.Error != nil {
		return fmt.Errorf("gagal update quota: %w", result.Error)
	}
	return nil
}

func (r *sekolahRepositoryImpl) GetZones(ctx context.Context, idSekolah int) ([]*models.Kelurahan, error) {
	var sekolah models.Sekolah
	result := r.db.WithContext(ctx).Where("id = ?", idSekolah).First(&sekolah)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal get sekolah: %w", result.Error)
	}

	// Parse irisan field (comma-separated idkelurahan)
	if sekolah.Irisan == nil || *sekolah.Irisan == "" {
		return []*models.Kelurahan{}, nil
	}

	// Query kelurahan dengan FIND_IN_SET
	var kelurahans []*models.Kelurahan
	result = r.db.WithContext(ctx).
		Where("FIND_IN_SET(idkelurahan, ?) <> 0", *sekolah.Irisan).
		Order("namekelurahan ASC").
		Find(&kelurahans)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal get zones: %w", result.Error)
	}
	return kelurahans, nil
}

func (r *sekolahRepositoryImpl) CountPesertaBySchool(ctx context.Context, idSekolah int, jalur string) (int, error) {
	var count int64
	result := r.db.WithContext(ctx).
		Model(&models.Jalur{}).
		Where("idsekolah = ? AND pilihan = 1", idSekolah).
		Count(&count)
	if result.Error != nil {
		return 0, fmt.Errorf("gagal count peserta: %w", result.Error)
	}
	return int(count), nil
}

// CalculateDistance menghitung jarak antara dua koordinat (Haversine formula)
func CalculateDistance(lat1, lon1, lat2, lon2 float64) float64 {
	const earthRadius = 6371.0 // Radius bumi dalam km

	// Konversi ke radian
	lat1Rad := lat1 * math.Pi / 180
	lat2Rad := lat2 * math.Pi / 180
	deltaLat := (lat2 - lat1) * math.Pi / 180
	deltaLon := (lon2 - lon1) * math.Pi / 180

	// Haversine formula
	a := math.Sin(deltaLat/2)*math.Sin(deltaLat/2) +
		math.Cos(lat1Rad)*math.Cos(lat2Rad)*
			math.Sin(deltaLon/2)*math.Sin(deltaLon/2)
	c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))

	return earthRadius * c
}

// ValidateCoordinates memvalidasi koordinat latitude dan longitude
func ValidateCoordinates(lat, long float64) error {
	if lat < -90 || lat > 90 {
		return fmt.Errorf("latitude harus antara -90 dan 90")
	}
	if long < -180 || long > 180 {
		return fmt.Errorf("longitude harus antara -180 dan 180")
	}
	return nil
}

// AtomicDecrementPathQuota atomically decrements quota in ms_sekolah_kuota
func (r *sekolahRepositoryImpl) AtomicDecrementPathQuota(ctx context.Context, sekolahID int, jalurID int) (int, error) {
	var remainingQuota int

	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var current models.SekolahKuota
		err := tx.Raw(`
			SELECT id, kuota, terisi
			FROM ms_sekolah_kuota
			WHERE idsekolah = ? AND idjalur = ?
			FOR UPDATE
		`, sekolahID, jalurID).Scan(&current).Error

		if err != nil {
			return fmt.Errorf("quota data not found: %w", err)
		}
		if current.ID == 0 {
			var fallback struct {
				TotalQuota       int
				QuotaZonasi      int
				QuotaAfirmasi    int
				QuotaPerpindahan int
				QuotaPrestasi    int
				NamaJalur        string
			}
			if err := tx.Raw(`
				SELECT
					s.total_quota,
					s.quota_zonasi,
					s.quota_afirmasi,
					s.quota_perpindahan,
					s.quota_prestasi,
					COALESCE(j.nama_jalur, '') AS nama_jalur
				FROM ms_sekolah s
				LEFT JOIN ms_jalurspmb j ON j.idjalur = ?
				WHERE s.id = ?
				LIMIT 1
			`, jalurID, sekolahID).Scan(&fallback).Error; err != nil {
				return fmt.Errorf("quota data not found: %w", err)
			}

			quota := fallback.TotalQuota
			jalurName := strings.ToUpper(fallback.NamaJalur)
			switch {
			case strings.Contains(jalurName, "DOMISILI") || strings.Contains(jalurName, "ZONASI"):
				if fallback.QuotaZonasi > 0 {
					quota = fallback.QuotaZonasi
				}
			case strings.Contains(jalurName, "AFIRMASI"):
				if fallback.QuotaAfirmasi > 0 {
					quota = fallback.QuotaAfirmasi
				}
			case strings.Contains(jalurName, "PERPINDAHAN") || strings.Contains(jalurName, "MUTASI"):
				if fallback.QuotaPerpindahan > 0 {
					quota = fallback.QuotaPerpindahan
				}
			case strings.Contains(jalurName, "PRESTASI"):
				if fallback.QuotaPrestasi > 0 {
					quota = fallback.QuotaPrestasi
				}
			}

			if quota <= 0 {
				return fmt.Errorf("quota jalur ini belum diset")
			}
			if err := tx.Exec(`
				INSERT INTO ms_sekolah_kuota (idsekolah, idjalur, kuota, terisi, created_at, updated_at)
				VALUES (?, ?, ?, 0, NOW(), NOW())
			`, sekolahID, jalurID, quota).Error; err != nil {
				return err
			}
			current.Kuota = quota
			current.Terisi = 0
		}

		remainingQuota = current.Kuota - current.Terisi
		if remainingQuota <= 0 {
			return fmt.Errorf("quota jalur ini sudah penuh")
		}

		result := tx.Exec(`
			UPDATE ms_sekolah_kuota
			SET terisi = terisi + 1,
				updated_at = NOW()
			WHERE idsekolah = ? AND idjalur = ? AND terisi < kuota
		`, sekolahID, jalurID)

		if result.Error != nil {
			return result.Error
		}

		if result.RowsAffected == 0 {
			return fmt.Errorf("gagal update kuota (mungkin sudah penuh)")
		}

		remainingQuota--
		return nil
	})

	return remainingQuota, err
}

// AtomicIncrementPathQuota increments quota in ms_sekolah_kuota
func (r *sekolahRepositoryImpl) AtomicIncrementPathQuota(ctx context.Context, sekolahID int, jalurID int) error {
	return r.db.WithContext(ctx).Exec(`
		UPDATE ms_sekolah_kuota
		SET terisi = GREATEST(terisi - 1, 0),
			updated_at = NOW()
		WHERE idsekolah = ? AND idjalur = ? AND terisi > 0
	`, sekolahID, jalurID).Error
}
func (r *sekolahRepositoryImpl) GetPathQuotas(ctx context.Context, sekolahID int) ([]models.SekolahPathQuota, error) {
	var results []models.SekolahPathQuota

	query := `
		SELECT
			ms_sekolah_kuota.idjalur,
			ms_jalurspmb.nama_jalur,
			ms_sekolah_kuota.kuota,
			ms_sekolah_kuota.terisi
		FROM ms_sekolah_kuota
		JOIN ms_jalurspmb ON ms_jalurspmb.idjalur = ms_sekolah_kuota.idjalur
		WHERE ms_sekolah_kuota.idsekolah = ?
	`

	err := r.db.WithContext(ctx).Raw(query, sekolahID).Scan(&results).Error
	if err != nil {
		return nil, fmt.Errorf("gagal mendapatkan path quotas: %w", err)
	}

	return results, nil
}

// GetPathQuotasBatch mengambil kuota semua sekolah dalam 1 query (anti N+1)
func (r *sekolahRepositoryImpl) GetPathQuotasBatch(ctx context.Context, sekolahIDs []int) (map[int][]models.SekolahPathQuota, error) {
	result := make(map[int][]models.SekolahPathQuota)
	if len(sekolahIDs) == 0 {
		return result, nil
	}

	type batchRow struct {
		IDSekolah int    `gorm:"column:idsekolah"`
		IDJalur   int    `gorm:"column:idjalur"`
		NamaJalur string `gorm:"column:nama_jalur"`
		Kuota     int    `gorm:"column:kuota"`
		Terisi    int    `gorm:"column:terisi"`
	}

	var rows []batchRow
	err := r.db.WithContext(ctx).Raw(`
		SELECT
			ms_sekolah_kuota.idsekolah,
			ms_sekolah_kuota.idjalur,
			ms_jalurspmb.nama_jalur,
			ms_sekolah_kuota.kuota,
			ms_sekolah_kuota.terisi
		FROM ms_sekolah_kuota
		JOIN ms_jalurspmb ON ms_jalurspmb.idjalur = ms_sekolah_kuota.idjalur
		WHERE ms_sekolah_kuota.idsekolah IN ?
	`, sekolahIDs).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("gagal batch get path quotas: %w", err)
	}

	for _, row := range rows {
		result[row.IDSekolah] = append(result[row.IDSekolah], models.SekolahPathQuota{
			IDJalur:   row.IDJalur,
			NamaJalur: row.NamaJalur,
			Kuota:     row.Kuota,
			Terisi:    row.Terisi,
		})
	}

	return result, nil
}

func (r *sekolahRepositoryImpl) FindNearbyWithQuota(ctx context.Context, lat, long float64, jenjang string, jalurID int) ([]*models.SekolahDistance, error) {
	var results []*models.SekolahDistance

	// Query schools with distance calculation and join with ms_sekolah_kuota to check sisa
	err := r.db.WithContext(ctx).Table("ms_sekolah").
		Select("ms_sekolah.*, (6371 * ACOS(LEAST(1.0, GREATEST(-1.0, COS(RADIANS(?)) * COS(RADIANS(ms_sekolah.lat)) * COS(RADIANS(ms_sekolah.`long`) - RADIANS(?)) + SIN(RADIANS(?)) * SIN(RADIANS(ms_sekolah.lat)))))) AS jarak_km", lat, long, lat).
		Joins("JOIN ms_sekolah_kuota sk ON sk.idsekolah = ms_sekolah.id").
		Where("ms_sekolah.jenjang = ? AND ms_sekolah.status = 1 AND ms_sekolah.lat IS NOT NULL AND ms_sekolah.`long` IS NOT NULL", jenjang).
		Where("sk.idjalur = ? AND (sk.kuota - sk.terisi) > 0", jalurID).
		Order("jarak_km ASC").
		Find(&results).Error

	if err != nil {
		return nil, fmt.Errorf("gagal find nearby with quota: %w", err)
	}

	return results, nil
}

func (r *sekolahRepositoryImpl) FindAvailableWithQuota(ctx context.Context, jenjang string, jalurID int, idKelurahan *int, excludeIDs []int, ignoreIrisan bool) ([]*models.SekolahDistance, error) {
	var results []*models.SekolahDistance

	query := r.db.WithContext(ctx).
		Table("ms_sekolah").
		Select("ms_sekolah.*, 0 AS jarak_km").
		Joins("JOIN ms_sekolah_kuota sk ON sk.idsekolah = ms_sekolah.id").
		Where("ms_sekolah.jenjang = ? AND ms_sekolah.status = 1", jenjang).
		Where("sk.idjalur = ? AND (sk.kuota - sk.terisi) > 0", jalurID)

	if !ignoreIrisan && idKelurahan != nil && *idKelurahan > 0 {
		query = query.Where("FIND_IN_SET(?, ms_sekolah.irisan) <> 0", *idKelurahan)
	}

	if len(excludeIDs) > 0 {
		query = query.Where("ms_sekolah.id NOT IN ?", excludeIDs)
	}

	err := query.
		Order("ms_sekolah.nama_sekolah ASC").
		Find(&results).Error
	if err != nil {
		return nil, fmt.Errorf("gagal find available with quota: %w", err)
	}

	return results, nil
}

func (r *sekolahRepositoryImpl) GetTopSchools(ctx context.Context, jenjang string, limit int) ([]map[string]interface{}, error) {
	results := []map[string]interface{}{}
	
	// Query to count pendaftar per school from ps_spmb where self_konfirmation = 1
	// and join with ms_sekolah to get school name
	err := r.db.WithContext(ctx).Table("ps_spmb").
		Select("ms_sekolah.id, ms_sekolah.nama_sekolah, COUNT(ps_spmb.id) as count, ms_sekolah.total_quota").
		Joins("JOIN ms_sekolah ON ms_sekolah.id = ps_spmb.idsekolah1").
		Where("LOWER(ms_sekolah.jenjang) = LOWER(?)", jenjang).
		Group("ms_sekolah.id").
		Order("count DESC").
		Limit(limit).
		Scan(&results).Error

	if err != nil {
		return nil, err
	}
	return results, nil
}
