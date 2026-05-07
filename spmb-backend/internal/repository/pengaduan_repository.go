package repository

import (
	"context"
	"fmt"

	"gorm.io/gorm"

	"github.com/spmb/backend/internal/models"
)

// PengaduanRepository mendefinisikan interface untuk operasi data pengaduan
type PengaduanRepository interface {
	Create(ctx context.Context, pengaduan *models.Pengaduan) error
	FindAll(ctx context.Context) ([]*models.Pengaduan, error)
	FindByID(ctx context.Context, id int) (*models.Pengaduan, error)
	FindByNIK(ctx context.Context, nik string) ([]*models.Pengaduan, error)
	FindByIDPS(ctx context.Context, idps int) ([]*models.Pengaduan, error)
	UpdateStatus(ctx context.Context, id int, status string) error
	FindBySekolahID(ctx context.Context, sekolahID int) ([]*models.Pengaduan, error)
	UpdateBulkStatus(ctx context.Context, ids []int, status string) error
	AddResponse(ctx context.Context, res *models.PengaduanResponse) error
	DeleteResponse(ctx context.Context, replyID int) error
	Delete(ctx context.Context, id int) error
}

// pengaduanRepositoryImpl adalah implementasi dari PengaduanRepository
type pengaduanRepositoryImpl struct {
	db *gorm.DB
}

// NewPengaduanRepository membuat PengaduanRepository baru
func NewPengaduanRepository(db *gorm.DB) PengaduanRepository {
	return &pengaduanRepositoryImpl{
		db: db,
	}
}

func (r *pengaduanRepositoryImpl) Create(ctx context.Context, pengaduan *models.Pengaduan) error {
	result := r.db.WithContext(ctx).Create(pengaduan)
	if result.Error != nil {
		return fmt.Errorf("gagal create pengaduan: %w", result.Error)
	}
	return nil
}

func (r *pengaduanRepositoryImpl) FindAll(ctx context.Context) ([]*models.Pengaduan, error) {
	var pengaduans []*models.Pengaduan
	result := r.db.WithContext(ctx).
		Order("created_at DESC").
		Find(&pengaduans)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal find all pengaduan: %w", result.Error)
	}
	return pengaduans, nil
}

func (r *pengaduanRepositoryImpl) FindByID(ctx context.Context, id int) (*models.Pengaduan, error) {
	var pengaduan models.Pengaduan
	result := r.db.WithContext(ctx).
		Preload("Responses", func(db *gorm.DB) *gorm.DB {
			return db.Order("created_at ASC")
		}).
		Where("id = ?", id).
		First(&pengaduan)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("pengaduan dengan ID %d tidak ditemukan", id)
		}
		return nil, fmt.Errorf("gagal find pengaduan by ID: %w", result.Error)
	}
	return &pengaduan, nil
}

func (r *pengaduanRepositoryImpl) FindByNIK(ctx context.Context, nik string) ([]*models.Pengaduan, error) {
	var pengaduans []*models.Pengaduan
	result := r.db.WithContext(ctx).
		Where("nik = ?", nik).
		Order("created_at DESC").
		Find(&pengaduans)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal find pengaduan by NIK: %w", result.Error)
	}
	return pengaduans, nil
}

func (r *pengaduanRepositoryImpl) FindByIDPS(ctx context.Context, idps int) ([]*models.Pengaduan, error) {
	var pengaduans []*models.Pengaduan
	err := r.db.WithContext(ctx).Where("idps = ?", idps).Order("created_at DESC").Find(&pengaduans).Error
	return pengaduans, err
}

func (r *pengaduanRepositoryImpl) UpdateStatus(ctx context.Context, id int, status string) error {
	return r.db.WithContext(ctx).Model(&models.Pengaduan{}).Where("id = ?", id).Update("status", status).Error
}

func (r *pengaduanRepositoryImpl) FindBySekolahID(ctx context.Context, sekolahID int) ([]*models.Pengaduan, error) {
	var pengaduans []*models.Pengaduan
	result := r.db.WithContext(ctx).
		Where("sekolah_id = ?", sekolahID).
		Order("created_at DESC").
		Find(&pengaduans)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal find pengaduan by sekolah_id: %w", result.Error)
	}
	return pengaduans, nil
}

func (r *pengaduanRepositoryImpl) UpdateBulkStatus(ctx context.Context, ids []int, status string) error {
	result := r.db.WithContext(ctx).
		Model(&models.Pengaduan{}).
		Where("id IN ?", ids).
		Update("status", status)
	if result.Error != nil {
		return fmt.Errorf("gagal update bulk status pengaduan: %w", result.Error)
	}
	return nil
}

func (r *pengaduanRepositoryImpl) AddResponse(ctx context.Context, res *models.PengaduanResponse) error {
	return r.db.WithContext(ctx).Create(res).Error
}

func (r *pengaduanRepositoryImpl) DeleteResponse(ctx context.Context, replyID int) error {
	result := r.db.WithContext(ctx).Delete(&models.PengaduanResponse{}, replyID)
	if result.Error != nil {
		return fmt.Errorf("gagal hapus balasan: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("balasan dengan ID %d tidak ditemukan", replyID)
	}
	return nil
}

func (r *pengaduanRepositoryImpl) Delete(ctx context.Context, id int) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Hapus semua response terkait
		if err := tx.Where("pengaduan_id = ?", id).Delete(&models.PengaduanResponse{}).Error; err != nil {
			return err
		}
		// Hapus tiketnya
		if err := tx.Delete(&models.Pengaduan{}, id).Error; err != nil {
			return err
		}
		return nil
	})
}
