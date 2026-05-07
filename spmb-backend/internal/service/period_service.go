package service

import (
	"context"
	"fmt"
	"time"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
)

// PeriodService adalah service untuk validasi periode pendaftaran
type PeriodService interface {
	// IsRegistrationOpen cek apakah periode pendaftaran masih dibuka
	IsRegistrationOpen(ctx context.Context, jenjang string) (bool, error)

	// IsAnnouncementOpen cek apakah periode pengumuman sudah dibuka
	IsAnnouncementOpen(ctx context.Context, jenjang string) (bool, error)

	// GetRegistrationDates mendapatkan tanggal periode pendaftaran
	GetRegistrationDates(ctx context.Context, jenjang string) (*models.PeriodDates, error)

	// GetAnnouncementDate mendapatkan tanggal pengumuman
	GetAnnouncementDate(ctx context.Context, jenjang string) (time.Time, error)

	// ValidateJalurPeriod cek apakah jalur masih dibuka pada periode ini
	ValidateJalurPeriod(ctx context.Context, jalurID int, jenjang string) error
}

// periodServiceImpl adalah implementasi dari PeriodService
type periodServiceImpl struct {
	jalurRepo  repository.JalurRepository
	masterRepo repository.MasterRepository
}

// NewPeriodService membuat PeriodService baru
func NewPeriodService(jalurRepo repository.JalurRepository, masterRepo repository.MasterRepository) PeriodService {
	return &periodServiceImpl{
		jalurRepo:  jalurRepo,
		masterRepo: masterRepo,
	}
}

// IsRegistrationOpen cek apakah periode pendaftaran masih dibuka
func (s *periodServiceImpl) IsRegistrationOpen(ctx context.Context, jenjang string) (bool, error) {
	settings, err := s.masterRepo.GetSystemSettings(ctx)
	if err == nil {
		if !settings.RegistrationOpen {
			return false, nil
		}
	}

	dates, err := s.GetRegistrationDates(ctx, jenjang)
	if err != nil {
		return false, err
	}

	now := time.Now()
	startDate, _ := time.Parse("2006-01-02", dates.StartDate)
	endDate, _ := time.Parse("2006-01-02", dates.EndDate)

	if startDate.IsZero() { startDate, _ = time.Parse("2006-01-02", "2020-01-01") }
	if endDate.IsZero() { endDate, _ = time.Parse("2006-01-02", "2030-12-31") }

	// Cek apakah sekarang dalam periode pendaftaran
	return now.After(startDate) && now.Before(endDate.Add(24*time.Hour)), nil
}

// IsAnnouncementOpen cek apakah periode pengumuman sudah dibuka
func (s *periodServiceImpl) IsAnnouncementOpen(ctx context.Context, jenjang string) (bool, error) {
	announcementDate, err := s.GetAnnouncementDate(ctx, jenjang)
	if err != nil {
		return false, err
	}

	now := time.Now()
	return now.After(announcementDate) || now.Equal(announcementDate), nil
}

func (s *periodServiceImpl) GetRegistrationDates(ctx context.Context, jenjang string) (*models.PeriodDates, error) {
	settings, err := s.masterRepo.GetSystemSettings(ctx)
	if err != nil {
		// Fallback to broad dates if settings not found
		return &models.PeriodDates{
			StartDate: "2020-01-01",
			EndDate:   "2030-12-31",
		}, nil
	}

	dates := &models.PeriodDates{
		StartDate: settings.RegistrationStart,
		EndDate:   settings.RegistrationEnd,
	}

	// Ensure dates are not empty
	if dates.StartDate == "" {
		dates.StartDate = "2020-01-01"
	}
	if dates.EndDate == "" {
		dates.EndDate = "2030-12-31"
	}

	return dates, nil
}

func (s *periodServiceImpl) GetAnnouncementDate(ctx context.Context, jenjang string) (time.Time, error) {
	// Try to get from System Settings
	settings, err := s.masterRepo.GetSystemSettings(ctx)
	if err == nil && settings.AcademicYearEnd != "" {
		t, err := time.Parse("2006-01-02", settings.AcademicYearEnd)
		if err == nil {
			return t, nil
		}
	}

	// Fallback
	return time.Parse("2006-01-02", "2025-07-01")
}

// ValidateJalurPeriod cek apakah jalur masih dibuka pada periode ini
func (s *periodServiceImpl) ValidateJalurPeriod(ctx context.Context, jalurID int, jenjang string) error {
	// Get jalur data - JalurSPMB has TanggalBuka and TanggalTutup instead of TanggalMulai/TanggalSelesai
	jalur, err := s.jalurRepo.FindByID(ctx, jalurID)
	if err != nil {
		return fmt.Errorf("jalur tidak ditemukan: %w", err)
	}

	// Cek apakah jalur aktif untuk jenjang ini
	if jalur.Jenjang != jenjang {
		fmt.Printf("❌ DEBUG Jenjang Mismatch: Jalur.Jenjang='%s', Param.Jenjang='%s'\n", jalur.Jenjang, jenjang)
		return fmt.Errorf("jalur %s tidak tersedia untuk jenjang %s", jalur.NamaJalur, jenjang)
	}

	now := time.Now()
	fmt.Printf("🔍 DEBUG ValidateJalurPeriod: JalurID=%d, JalurName='%s', Now=%v\n", jalurID, jalur.NamaJalur, now)

	// Cek periode aktif jalur - use TanggalBuka and TanggalTutup from JalurSPMB
	if !jalur.TanggalBuka.IsZero() {
		startDate := jalur.TanggalBuka
		if now.Before(startDate) {
			fmt.Printf("❌ DEBUG: Too early! Now %v < Start %v\n", now, startDate)
			return fmt.Errorf("pendaftaran untuk jalur %s belum dibuka. Dibuka tanggal: %s",
				jalur.NamaJalur, startDate.Format("02-01-2006"))
		}
	}

	if !jalur.TanggalTutup.IsZero() {
		endDate := jalur.TanggalTutup
		if now.After(endDate) {
			fmt.Printf("❌ DEBUG: Too late! Now %v > End %v\n", now, endDate)
			return fmt.Errorf("pendaftaran untuk jalur %s sudah ditutup. Ditutup tanggal: %s",
				jalur.NamaJalur, endDate.Format("02-01-2006"))
		}
	}

	return nil
}
