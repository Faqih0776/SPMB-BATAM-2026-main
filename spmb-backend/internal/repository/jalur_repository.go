package repository

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"

	"github.com/spmb/backend/internal/models"
)

// JalurRepository mendefinisikan interface untuk operasi data jalur
type JalurRepository interface {
	// FindAll mendapatkan semua jalur
	FindAll(ctx context.Context) ([]*models.JalurSPMB, error)

	// FindByID mendapatkan jalur berdasarkan ID
	FindByID(ctx context.Context, id int) (*models.JalurSPMB, error)

	// FindByJenjang mendapatkan jalur berdasarkan jenjang
	FindByJenjang(ctx context.Context, jenjang string) ([]*models.JalurSPMB, error)

	// GetActiveJalur mendapatkan jalur yang aktif pada tanggal tertentu
	GetActiveJalur(ctx context.Context, jenjang string, tanggal time.Time) ([]*models.JalurSPMB, error)

	// IsRegistrationOpen cek apakah pendaftaran dibuka untuk jenjang dan tanggal tertentu
	IsRegistrationOpen(ctx context.Context, jenjang string, tanggal time.Time) (bool, error)

	// CreateJalurPeserta membuat record jalur untuk peserta
	CreateJalurPeserta(ctx context.Context, idps, idjalur, idsekolah, pilihan int) error

	// GetJalurPeserta mendapatkan jalur peserta
	GetJalurPeserta(ctx context.Context, idps int) ([]struct {
		IDJalur     int    `json:"idjalur"`
		NamaJalur   string `json:"nama_jalur"`
		IDSekolah   int    `json:"idsekolah"`
		NamaSekolah string `json:"nama_sekolah"`
		Pilihan     int    `json:"pilihan"`
	}, error)
}

// jalurRepositoryImpl adalah implementasi dari JalurRepository
type jalurRepositoryImpl struct {
	db *gorm.DB
}

// NewJalurRepository membuat JalurRepository baru
func NewJalurRepository(db *gorm.DB) JalurRepository {
	return &jalurRepositoryImpl{
		db: db,
	}
}

func (r *jalurRepositoryImpl) FindAll(ctx context.Context) ([]*models.JalurSPMB, error) {
	var jalurs []*models.JalurSPMB
	result := r.db.WithContext(ctx).
		Where("status = 1").
		Order("urutan_tahap ASC, idjalur ASC").
		Find(&jalurs)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal find all jalur: %w", result.Error)
	}
	return jalurs, nil
}

func (r *jalurRepositoryImpl) FindByID(ctx context.Context, id int) (*models.JalurSPMB, error) {
	var jalur models.JalurSPMB
	result := r.db.WithContext(ctx).Where("idjalur = ?", id).First(&jalur)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("jalur dengan ID %d tidak ditemukan", id)
		}
		return nil, fmt.Errorf("gagal find jalur by ID: %w", result.Error)
	}
	return &jalur, nil
}

func (r *jalurRepositoryImpl) FindByJenjang(ctx context.Context, jenjang string) ([]*models.JalurSPMB, error) {
	var jalurs []*models.JalurSPMB
	result := r.db.WithContext(ctx).
		Where("jenjang = ? AND status = 1", jenjang).
		Order("urutan_tahap ASC, idjalur ASC").
		Find(&jalurs)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal find jalur by jenjang: %w", result.Error)
	}
	return jalurs, nil
}

func (r *jalurRepositoryImpl) GetActiveJalur(ctx context.Context, jenjang string, tanggal time.Time) ([]*models.JalurSPMB, error) {
	var jalurs []*models.JalurSPMB
	result := r.db.WithContext(ctx).
		Where("jenjang = ? AND status = 1 AND tanggal_buka <= ? AND tanggal_tutup >= ?", jenjang, tanggal, tanggal).
		Order("urutan_tahap ASC, idjalur ASC").
		Find(&jalurs)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal get active jalur: %w", result.Error)
	}
	return jalurs, nil
}

func (r *jalurRepositoryImpl) IsRegistrationOpen(ctx context.Context, jenjang string, tanggal time.Time) (bool, error) {
	jalurs, err := r.GetActiveJalur(ctx, jenjang, tanggal)
	if err != nil {
		return false, err
	}
	return len(jalurs) > 0, nil
}

func (r *jalurRepositoryImpl) CreateJalurPeserta(ctx context.Context, idps, idjalur, idsekolah, pilihan int) error {
	// Note: We need to map properly - create ps_jalur record directly
	result := r.db.WithContext(ctx).Exec(`
		INSERT INTO ps_jalur (idps, idjalur, idsekolah, pilihan, metatime)
		VALUES (?, ?, ?, ?, NOW())
	`, idps, idjalur, idsekolah, pilihan)
	if result.Error != nil {
		return fmt.Errorf("gagal create jalur peserta: %w", result.Error)
	}
	return nil
}

func (r *jalurRepositoryImpl) GetJalurPeserta(ctx context.Context, idps int) ([]struct {
	IDJalur     int    `json:"idjalur"`
	NamaJalur   string `json:"nama_jalur"`
	IDSekolah   int    `json:"idsekolah"`
	NamaSekolah string `json:"nama_sekolah"`
	Pilihan     int    `json:"pilihan"`
}, error) {
	var results []struct {
		IDJalur     int    `json:"idjalur"`
		NamaJalur   string `json:"nama_jalur"`
		IDSekolah   int    `json:"idsekolah"`
		NamaSekolah string `json:"nama_sekolah"`
		Pilihan     int    `json:"pilihan"`
	}

	query := `
		SELECT j.idjalur, mj.nama_jalur, j.idsekolah, s.nama_sekolah, j.pilihan
		FROM ps_jalur j
		INNER JOIN ms_sekolah s ON j.idsekolah = s.id
		INNER JOIN ms_jalurspmb mj ON j.idjalur = mj.idjalur
		WHERE j.idps = ?
		ORDER BY j.pilihan ASC
	`

	result := r.db.WithContext(ctx).Raw(query, idps).Scan(&results)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal get jalur peserta: %w", result.Error)
	}
	return results, nil
}
