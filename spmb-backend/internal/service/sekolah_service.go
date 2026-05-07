package service

import (
	"context"
	"errors"
	"fmt"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
)

// SekolahService mendefinisikan interface untuk service sekolah
type SekolahService interface {
	// GetAllSekolah mendapatkan semua sekolah berdasarkan jenjang dan pencarian
	GetAllSekolah(ctx context.Context, jenjang string, search string) ([]*models.Sekolah, error)

	// GetSekolahByID mendapatkan sekolah berdasarkan ID
	GetSekolahByID(ctx context.Context, id int) (*models.Sekolah, error)

	// GetSekolahByKelurahan mendapatkan sekolah berdasarkan kelurahan
	GetSekolahByKelurahan(ctx context.Context, idKelurahan int, jenjang string) ([]*models.Sekolah, error)

	// GetRecommendedSchools mendapatkan rekomendasi sekolah berdasarkan lokasi dan pencarian
	GetRecommendedSchools(ctx context.Context, lat, long float64, jenjang string, search string, idKelurahan *int, idJalur int) ([]*models.SekolahDistance, error)

	// GetSekolahZones mendapatkan zona (kelurahan) sekolah
	GetSekolahZones(ctx context.Context, idSekolah int) ([]*models.Kelurahan, error)

	// ValidateSchoolQuota memvalidasi quota sekolah
	ValidateSchoolQuota(ctx context.Context, idSekolah int, jalur string) error

	// GetSekolahWithQuota mendapatkan sekolah dengan info quota
	GetSekolahWithQuota(ctx context.Context, jenjang string) ([]*models.SekolahWithQuota, error)
}

// sekolahServiceImpl adalah implementasi dari SekolahService
type sekolahServiceImpl struct {
	sekolahRepo repository.SekolahRepository
	jalurRepo   repository.JalurRepository
}

// NewSekolahService membuat SekolahService baru
func NewSekolahService(
	sekolahRepo repository.SekolahRepository,
	jalurRepo repository.JalurRepository,
) SekolahService {
	return &sekolahServiceImpl{
		sekolahRepo: sekolahRepo,
		jalurRepo:   jalurRepo,
	}
}

// GetAllSekolah mendapatkan semua sekolah
func (s *sekolahServiceImpl) GetAllSekolah(ctx context.Context, jenjang string, search string) ([]*models.Sekolah, error) {
	sekolahs, err := s.sekolahRepo.FindAll(ctx, jenjang, search)
	if err != nil {
		return nil, fmt.Errorf("gagal mendapatkan sekolah: %w", err)
	}

	// Kumpulkan semua ID sekolah
	ids := make([]int, 0, len(sekolahs))
	for _, s := range sekolahs {
		ids = append(ids, s.ID)
	}

	// Ambil semua kuota dalam 1 query batch (bukan N+1)
	quotaMap, err := s.sekolahRepo.GetPathQuotasBatch(ctx, ids)
	if err == nil {
		for _, sekolah := range sekolahs {
			sekolah.JalurQuotas = quotaMap[sekolah.ID]
		}
	}

	return sekolahs, nil
}

// GetSekolahByID mendapatkan sekolah berdasarkan ID
func (s *sekolahServiceImpl) GetSekolahByID(ctx context.Context, id int) (*models.Sekolah, error) {
	sekolah, err := s.sekolahRepo.FindByID(ctx, id)
	if err != nil {
		return nil, fmt.Errorf("gagal mendapatkan sekolah: %w", err)
	}

	// Fetch path quotas
	quotas, err := s.sekolahRepo.GetPathQuotas(ctx, id)
	if err == nil {
		sekolah.JalurQuotas = quotas
	}

	return sekolah, nil
}

// GetSekolahByKelurahan mendapatkan sekolah berdasarkan kelurahan
func (s *sekolahServiceImpl) GetSekolahByKelurahan(ctx context.Context, idKelurahan int, jenjang string) ([]*models.Sekolah, error) {
	sekolahs, err := s.sekolahRepo.FindByKelurahan(ctx, idKelurahan, jenjang)
	if err != nil {
		return nil, fmt.Errorf("gagal mendapatkan sekolah per kelurahan: %w", err)
	}

	return sekolahs, nil
}

// GetRecommendedSchools mendapatkan rekomendasi sekolah
func (s *sekolahServiceImpl) GetRecommendedSchools(ctx context.Context, lat, long float64, jenjang string, search string, idKelurahan *int, idJalur int) ([]*models.SekolahDistance, error) {
	if err := repository.ValidateCoordinates(lat, long); err != nil {
		return nil, fmt.Errorf("koordinat tidak valid: %w", err)
	}
	if jenjang != "SD" && jenjang != "SMP" {
		return nil, errors.New("jenjang harus SD atau SMP")
	}

	ignoreIrisan := false
	if idJalur > 0 {
		jalur, _ := s.jalurRepo.FindByID(ctx, idJalur)
		if jalur != nil {
			ignoreIrisan = !isIrisanBasedJalur(jalur.NamaJalur)
		}
	}

	sekolahs, err := s.sekolahRepo.GetRecommendedSchools(ctx, lat, long, jenjang, search, idKelurahan, ignoreIrisan)
	if err != nil {
		return nil, fmt.Errorf("gagal mendapatkan rekomendasi sekolah: %w", err)
	}

	// Ambil semua kuota dalam 1 query batch (bukan N+1)
	ids := make([]int, 0, len(sekolahs))
	for _, sd := range sekolahs {
		ids = append(ids, sd.Sekolah.ID)
	}
	if len(ids) > 0 {
		quotaMap, err := s.sekolahRepo.GetPathQuotasBatch(ctx, ids)
		if err == nil {
			for _, sd := range sekolahs {
				sd.Sekolah.JalurQuotas = quotaMap[sd.Sekolah.ID]
			}
		}
	}

	return sekolahs, nil
}

// GetSekolahZones mendapatkan zona sekolah
func (s *sekolahServiceImpl) GetSekolahZones(ctx context.Context, idSekolah int) ([]*models.Kelurahan, error) {
	zones, err := s.sekolahRepo.GetZones(ctx, idSekolah)
	if err != nil {
		return nil, fmt.Errorf("gagal mendapatkan zona sekolah: %w", err)
	}

	return zones, nil
}

// ValidateSchoolQuota memvalidasi quota sekolah
func (s *sekolahServiceImpl) ValidateSchoolQuota(ctx context.Context, idSekolah int, jalur string) error {
	quota, err := s.sekolahRepo.GetQuota(ctx, idSekolah, jalur)
	if err != nil {
		return fmt.Errorf("gagal mendapatkan quota: %w", err)
	}

	if quota <= 0 {
		return fmt.Errorf("quota untuk jalur %s sudah penuh", jalur)
	}

	// Cek jumlah peserta yang sudah terdaftar
	count, err := s.sekolahRepo.CountPesertaBySchool(ctx, idSekolah, jalur)
	if err != nil {
		return fmt.Errorf("gagal menghitung peserta: %w", err)
	}

	if count >= quota {
		return fmt.Errorf("quota untuk jalur %s sudah penuh", jalur)
	}

	return nil
}

// GetSekolahWithQuota mendapatkan sekolah dengan info quota
func (s *sekolahServiceImpl) GetSekolahWithQuota(ctx context.Context, jenjang string) ([]*models.SekolahWithQuota, error) {
	// Get semua sekolah
	sekolahs, err := s.sekolahRepo.FindAll(ctx, jenjang, "")
	if err != nil {
		return nil, fmt.Errorf("gagal mendapatkan sekolah: %w", err)
	}

	// Convert ke SekolahWithQuota dan hitung jumlah pendaftar
	results := make([]*models.SekolahWithQuota, 0, len(sekolahs))

	for _, sekolah := range sekolahs {
		sekolahWithQuota := &models.SekolahWithQuota{
			Sekolah: *sekolah,
		}

		// Hitung jumlah pendaftar untuk setiap jalur
		count, err := s.sekolahRepo.CountPesertaBySchool(ctx, sekolah.ID, "zonasi")
		if err == nil {
			sekolahWithQuota.JumlahTerdaftar = count
		}

		results = append(results, sekolahWithQuota)
	}

	return results, nil
}

