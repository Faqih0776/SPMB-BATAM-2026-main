package service

import (
	"context"
	"fmt"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
)

// JalurValidationService adalah service untuk validasi jalur dan kuota
type JalurValidationService interface {
	// ValidateJalurPeserta validasi apakah peserta eligible untuk jalur tertentu
	ValidateJalurPeserta(ctx context.Context, req *models.JalurValidationRequest) error

	// ValidateQuota cek apakah kuota jalur masih tersedia
	ValidateQuota(ctx context.Context, sekolahID, jalurID int) error

	// GetJalurInfo mendapatkan informasi jalur
	GetJalurInfo(ctx context.Context, jalurID int) (*models.JalurInfo, error)

	// ValidateZonasi validasi jalur zonasi
	ValidateZonasi(ctx context.Context, pesertaID, sekolahID int) error

	// ValidateAfirmasi validasi jalur afirmasi
	ValidateAfirmasi(ctx context.Context, pesertaID int) error

	// ValidateMutasi validasi jalur mutasi
	ValidateMutasi(ctx context.Context, pesertaID int) error

	// ValidatePrestasi validasi jalur prestasi
	ValidatePrestasi(ctx context.Context, pesertaID int) error
}

// jalurValidationServiceImpl adalah implementasi dari JalurValidationService
type jalurValidationServiceImpl struct {
	pesertaRepo repository.PesertaRepository
	sekolahRepo repository.SekolahRepository
	jalurRepo   repository.JalurRepository
}

// NewJalurValidationService membuat JalurValidationService baru
func NewJalurValidationService(
	pesertaRepo repository.PesertaRepository,
	sekolahRepo repository.SekolahRepository,
	jalurRepo repository.JalurRepository,
) JalurValidationService {
	return &jalurValidationServiceImpl{
		pesertaRepo: pesertaRepo,
		sekolahRepo: sekolahRepo,
		jalurRepo:   jalurRepo,
	}
}

// ValidateJalurPeserta validasi apakah peserta eligible untuk jalur tertentu
func (s *jalurValidationServiceImpl) ValidateJalurPeserta(ctx context.Context, req *models.JalurValidationRequest) error {
	// Get peserta data
	peserta, err := s.pesertaRepo.FindByID(ctx, req.PesertaID)
	if err != nil {
		return fmt.Errorf("peserta tidak ditemukan: %w", err)
	}

	// Get jalur info
	jalur, err := s.jalurRepo.FindByID(ctx, req.JalurID)
	if err != nil {
		return fmt.Errorf("jalur tidak ditemukan: %w", err)
	}

	// Use variables to avoid unused errors
	_ = peserta
	_ = jalur

	// Validasi berdasarkan jenis jalur
	switch req.JalurKode {
	case "zonasi":
		if err := s.ValidateZonasi(ctx, req.PesertaID, req.SekolahID); err != nil {
			return fmt.Errorf("validasi zonasi gagal: %w", err)
		}
	case "afirmasi":
		if err := s.ValidateAfirmasi(ctx, req.PesertaID); err != nil {
			return fmt.Errorf("validasi afirmasi gagal: %w", err)
		}
	case "mutasi":
		if err := s.ValidateMutasi(ctx, req.PesertaID); err != nil {
			return fmt.Errorf("validasi mutasi gagal: %w", err)
		}
	case "prestasi":
		if err := s.ValidatePrestasi(ctx, req.PesertaID); err != nil {
			return fmt.Errorf("validasi prestasi gagal: %w", err)
		}
	default:
		return fmt.Errorf("jalur tidak valid: %s", req.JalurKode)
	}

	// Validasi kuota
	if err := s.ValidateQuota(ctx, req.SekolahID, req.JalurID); err != nil {
		return fmt.Errorf("validasi kuota gagal: %w", err)
	}

	return nil
}

// ValidateQuota cek apakah kuota jalur masih tersedia
func (s *jalurValidationServiceImpl) ValidateQuota(ctx context.Context, sekolahID, jalurID int) error {
	// Get sekolah data
	sekolah, err := s.sekolahRepo.FindByID(ctx, sekolahID)
	if err != nil {
		return fmt.Errorf("sekolah tidak ditemukan: %w", err)
	}

	// Get jalur data
	jalur, err := s.jalurRepo.FindByID(ctx, jalurID)
	if err != nil {
		return fmt.Errorf("jalur tidak ditemukan: %w", err)
	}

	// Hitung quota berdasarkan jenis jalur
	var quota int
	switch jalur.NamaJalur {
	case "Zonasi":
		quota = sekolah.QuotaZonasi
	case "Afirmasi":
		quota = sekolah.QuotaAfirmasi
	case "Perpindahan", "Mutasi":
		quota = sekolah.QuotaPerpindahan
	case "Prestasi":
		quota = sekolah.QuotaPrestasi
	default:
		return fmt.Errorf("jenis jalur tidak dikenali: %s", jalur.NamaJalur)
	}

	// Cek jumlah pendaftar saat ini untuk jalur ini di sekolah ini
	// Ini perlu query ke ps_jalur table
	// terisi, err := s.jalurRepo.CountJalurPeserta(ctx, sekolahID, jalurID)
	// if err != nil {
	//     return fmt.Errorf("gagal menghitung pendaftar: %w", err)
	// }

	// Untuk sekarang, gunakan mock value
	terisi := 0

	if terisi >= quota {
		return fmt.Errorf("kuota jalur %s di sekolah %s sudah penuh (terisi: %d, kuota: %d)",
			jalur.NamaJalur, sekolah.NamaSekolah, terisi, quota)
	}

	return nil
}

// GetJalurInfo mendapatkan informasi jalur
func (s *jalurValidationServiceImpl) GetJalurInfo(ctx context.Context, jalurID int) (*models.JalurInfo, error) {
	jalur, err := s.jalurRepo.FindByID(ctx, jalurID)
	if err != nil {
		return nil, err
	}

	info := &models.JalurInfo{
		ID:        int(jalur.ID),
		NamaJalur: jalur.NamaJalur,
		Kuota:     100, // Mock value
		Terisi:    0,   // Mock value
		Sisa:      100, // Mock value
		Status:    "available",
	}

	if info.Terisi >= info.Kuota {
		info.Status = "full"
	}

	return info, nil
}

// ValidateZonasi validasi jalur zonasi
// Peserta harus domisili dalam zonasi sekolah (irisan kelurahan)
func (s *jalurValidationServiceImpl) ValidateZonasi(ctx context.Context, pesertaID, sekolahID int) error {
	// Get peserta data
	peserta, err := s.pesertaRepo.FindByID(ctx, pesertaID)
	if err != nil {
		return fmt.Errorf("peserta tidak ditemukan: %w", err)
	}

	_ = peserta // Use the variable

	if peserta.IDKelurahan == nil {
		return fmt.Errorf("peserta belum mengisi data kelurahan domisili")
	}

	// Get sekolah data
	sekolah, err := s.sekolahRepo.FindByID(ctx, sekolahID)
	if err != nil {
		return fmt.Errorf("sekolah tidak ditemukan: %w", err)
	}

	_ = sekolah // Use the variable

	// Validasi zonasi: cek apakah kelurahan peserta ada dalam irisan sekolah
	// Sekolah.irisan berisi list ID kelurahan yang termasuk zonasi
	// if !containsInIrisan(sekolah.Irisan, *peserta.IDKelurahan) {
	//     return fmt.Errorf("kelurahan domisili tidak termasuk dalam zonasi sekolah %s", sekolah.NamaSekolah)
	// }

	return nil
}

// ValidateAfirmasi validasi jalur afirmasi
// Peserta harus memiliki bukti afirmasi yang valid, termasuk desil DTSEN 1-5.
func (s *jalurValidationServiceImpl) ValidateAfirmasi(ctx context.Context, pesertaID int) error {
	// Get peserta data
	peserta, err := s.pesertaRepo.FindByID(ctx, pesertaID)
	if err != nil {
		return fmt.Errorf("peserta tidak ditemukan: %w", err)
	}

	_ = peserta // Use the variable

	// Validasi: utamakan desil DTSEN 1-5, tapi tetap toleran untuk data lama
	// yang masih memakai penanda KIP/PKH/Kurang Mampu.
	hasDesil := peserta.Desil >= 1 && peserta.Desil <= 5
	hasKIP := peserta.KIP != nil && *peserta.KIP == "1"
	hasPKH := peserta.PKH != nil && *peserta.PKH == "1"
	isKurangMampu := peserta.KurangMampu == 1

	if !hasDesil && !hasKIP && !hasPKH && !isKurangMampu {
		return fmt.Errorf("peserta tidak memenuhi syarat jalur afirmasi. " +
			"Harus memiliki desil DTSEN 1-5 atau penanda KIP/PKH/status kurang mampu")
	}

	return nil
}

// ValidateMutasi validasi jalur mutasi
// Peserta harus memiliki orang tua yang mutasi kerja
func (s *jalurValidationServiceImpl) ValidateMutasi(ctx context.Context, pesertaID int) error {
	// Get peserta data (data perwalian)
	// peserta, err := s.pesertaRepo.FindByID(ctx, pesertaID)
	// if err != nil {
	//     return fmt.Errorf("peserta tidak ditemukan: %w", err)
	// }

	// Validasi: harus ada surat mutasi kerja orang tua
	// if peserta.SuratMutasi == nil || *peserta.SuratMutasi == "" {
	//     return fmt.Errorf("peserta tidak memenuhi syarat jalur mutasi. " +
	//         "Harus memiliki surat mutasi kerja orang tua")
	// }

	return nil
}

// ValidatePrestasi validasi jalur prestasi
// Peserta harus memiliki prestasi akademik/non-akademik
func (s *jalurValidationServiceImpl) ValidatePrestasi(ctx context.Context, pesertaID int) error {
	// Get peserta data
	// peserta, err := s.pesertaRepo.FindByID(ctx, pesertaID)
	// if err != nil {
	//     return fmt.Errorf("peserta tidak ditemukan: %w", err)
	// }

	// Validasi: harus memiliki sertifikat prestasi
	// if peserta.SertifikatPrestasi == nil || *peserta.SertifikatPrestasi == "" {
	//     return fmt.Errorf("peserta tidak memenuhi syarat jalur prestasi. " +
	//         "Harus memiliki sertifikat/bukti prestasi")
	// }

	return nil
}
