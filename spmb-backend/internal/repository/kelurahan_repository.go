package repository

import (
	"context"
	"fmt"

	"gorm.io/gorm"

	"github.com/spmb/backend/internal/models"
)

// KelurahanRepository mendefinisikan interface untuk operasi data kelurahan
type KelurahanRepository interface {
	// FindAll mendapatkan semua kelurahan
	FindAll(ctx context.Context) ([]*models.Kelurahan, error)

	// FindByID mendapatkan kelurahan berdasarkan ID
	FindByID(ctx context.Context, id int) (*models.Kelurahan, error)

	// FindByKecamatan mendapatkan kelurahan berdasarkan kecamatan
	FindByKecamatan(ctx context.Context, idKecamatan int) ([]*models.Kelurahan, error)

	// FindByName mencari kelurahan berdasarkan nama (partial match)
	FindByName(ctx context.Context, nama string) ([]*models.Kelurahan, error)
}

// kelurahanRepositoryImpl adalah implementasi dari KelurahanRepository
type kelurahanRepositoryImpl struct {
	db *gorm.DB
}

// NewKelurahanRepository membuat KelurahanRepository baru
func NewKelurahanRepository(db *gorm.DB) KelurahanRepository {
	return &kelurahanRepositoryImpl{
		db: db,
	}
}

func (r *kelurahanRepositoryImpl) FindAll(ctx context.Context) ([]*models.Kelurahan, error) {
	var kelurahans []*models.Kelurahan
	result := r.db.WithContext(ctx).
		Order("namekelurahan ASC").
		Find(&kelurahans)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal find all kelurahan: %w", result.Error)
	}
	return kelurahans, nil
}

func (r *kelurahanRepositoryImpl) FindByID(ctx context.Context, id int) (*models.Kelurahan, error) {
	var kelurahan models.Kelurahan
	result := r.db.WithContext(ctx).Where("id = ?", id).First(&kelurahan)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("kelurahan dengan ID %d tidak ditemukan", id)
		}
		return nil, fmt.Errorf("gagal find kelurahan by ID: %w", result.Error)
	}
	return &kelurahan, nil
}

func (r *kelurahanRepositoryImpl) FindByKecamatan(ctx context.Context, idKecamatan int) ([]*models.Kelurahan, error) {
	var kelurahans []*models.Kelurahan
	result := r.db.WithContext(ctx).
		Where("idkecamatan = ?", idKecamatan).
		Order("namekelurahan ASC").
		Find(&kelurahans)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal find kelurahan by kecamatan: %w", result.Error)
	}
	return kelurahans, nil
}

func (r *kelurahanRepositoryImpl) FindByName(ctx context.Context, nama string) ([]*models.Kelurahan, error) {
	var kelurahans []*models.Kelurahan
	result := r.db.WithContext(ctx).
		Where("namekelurahan LIKE ?", "%"+nama+"%").
		Order("namekelurahan ASC").
		Find(&kelurahans)
	if result.Error != nil {
		return nil, fmt.Errorf("gagal find kelurahan by name: %w", result.Error)
	}
	return kelurahans, nil
}
