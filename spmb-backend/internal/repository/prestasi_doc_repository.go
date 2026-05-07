package repository

import (
	"context"

	"github.com/spmb/backend/internal/models"
	"gorm.io/gorm"
)

type PrestasiDocRepository interface {
	FindByID(ctx context.Context, id int) (*models.PrestasiDoc, error)
	FindByIDPS(ctx context.Context, idps int) ([]models.PrestasiDoc, error)
	FindByIDPSGrouped(ctx context.Context, idps int) ([]models.PrestasiDocGrouped, error)
	Update(ctx context.Context, id int, doc *models.PrestasiDoc) error
	UpdateByIDPS(ctx context.Context, idps int, updates map[string]interface{}) error
	UpdateSelection(ctx context.Context, id int, academicSelected bool, nonAcademicSelected bool) error
	Delete(ctx context.Context, id int) error
	Create(ctx context.Context, doc *models.PrestasiDoc) error
	FindAcademicByIDPS(ctx context.Context, idps int) ([]models.PrestasiDoc, error)
	FindVerifiedTKAByIDPS(ctx context.Context, idps int) (*models.PrestasiDoc, error)
}

type prestasiDocRepositoryImpl struct {
	db *gorm.DB
}

func NewPrestasiDocRepository(db *gorm.DB) PrestasiDocRepository {
	return &prestasiDocRepositoryImpl{db: db}
}

func (r *prestasiDocRepositoryImpl) FindByID(ctx context.Context, id int) (*models.PrestasiDoc, error) {
	var doc models.PrestasiDoc
	if err := r.db.WithContext(ctx).Where("id = ?", id).First(&doc).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &doc, nil
}

func (r *prestasiDocRepositoryImpl) FindByIDPS(ctx context.Context, idps int) ([]models.PrestasiDoc, error) {
	var docs []models.PrestasiDoc
	if err := r.db.WithContext(ctx).
		Where("idps = ?", idps).
		Order("uploaded_at DESC").
		Find(&docs).Error; err != nil {
		return nil, err
	}
	return docs, nil
}

// FindByIDPSGrouped returns non-academic prestasi docs grouped by type with deduplication logic.
// Only the highest score in the same group is counted once.
func (r *prestasiDocRepositoryImpl) FindByIDPSGrouped(ctx context.Context, idps int) ([]models.PrestasiDocGrouped, error) {
	var docs []models.PrestasiDoc
	if err := r.db.WithContext(ctx).
		Where("idps = ? AND sekolah_verified = true AND operator_nilai_set = true AND section = 'olahraga_seni'", idps).
		Order("COALESCE(group_key, ''), sekolah_selected_value DESC").
		Find(&docs).Error; err != nil {
		return nil, err
	}

	groupMap := make(map[string]*models.PrestasiDocGrouped)
	for _, doc := range docs {
		key := doc.GroupKey
		if key == "" {
			key = "ungrouped"
		}

		if _, exists := groupMap[key]; !exists {
			groupMap[key] = &models.PrestasiDocGrouped{
				GroupKey:         key,
				JenisPrestasi:    doc.JenisPrestasi,
				TingkatPrestasi:  doc.TingkatPrestasi,
				KategoriPrestasi: doc.KategoriPrestasi,
				Items:            []models.PrestasiDoc{},
				SelectedValue:    0,
				Catatan:          doc.Catatan,
			}
		}

		group := groupMap[key]
		group.Items = append(group.Items, doc)

		// For same group, only count the highest score once
		if len(group.Items) == 1 {
			if doc.SekolahSelectedValue != nil && *doc.SekolahSelectedValue > 0 {
				group.SelectedValue = *doc.SekolahSelectedValue
			} else if doc.Nilai > 0 {
				group.SelectedValue = doc.Nilai
			}
		}
	}

	result := make([]models.PrestasiDocGrouped, 0, len(groupMap))
	for _, group := range groupMap {
		result = append(result, *group)
	}

	return result, nil
}

func (r *prestasiDocRepositoryImpl) Update(ctx context.Context, id int, doc *models.PrestasiDoc) error {
	// Gunakan Save agar field boolean false (sekolah_verified=false) tetap disimpan
	doc.ID = id
	return r.db.WithContext(ctx).Save(doc).Error
}

func (r *prestasiDocRepositoryImpl) UpdateByIDPS(ctx context.Context, idps int, updates map[string]interface{}) error {
	return r.db.WithContext(ctx).Model(&models.PrestasiDoc{}).Where("idps = ?", idps).Updates(updates).Error
}

func (r *prestasiDocRepositoryImpl) UpdateSelection(ctx context.Context, id int, academicSelected bool, nonAcademicSelected bool) error {
	return r.db.WithContext(ctx).Model(&models.PrestasiDoc{}).Where("id = ?", id).
		Updates(map[string]interface{}{
			"student_academic_selected":     academicSelected,
			"student_non_academic_selected": nonAcademicSelected,
		}).Error
}

func (r *prestasiDocRepositoryImpl) FindAcademicByIDPS(ctx context.Context, idps int) ([]models.PrestasiDoc, error) {
	var docs []models.PrestasiDoc
	// Include documents from academic sections (olympiad only) that have been verified and scored
	// Note: raport and tka scoring come from separate fields (NilaiRaporAvg, KategoriTKA)
	err := r.db.WithContext(ctx).
		Where("idps = ? AND section = 'olimpiade' AND operator_nilai_set = true", idps).
		Find(&docs).Error
	return docs, err
}

func (r *prestasiDocRepositoryImpl) FindVerifiedTKAByIDPS(ctx context.Context, idps int) (*models.PrestasiDoc, error) {
	var doc models.PrestasiDoc
	err := r.db.WithContext(ctx).
		Where("idps = ? AND section = 'tka' AND sekolah_verified = true", idps).
		First(&doc).Error
	if err != nil {
		return nil, err
	}
	return &doc, nil
}

func (r *prestasiDocRepositoryImpl) Delete(ctx context.Context, id int) error {
	return r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.PrestasiDoc{}).Error
}

func (r *prestasiDocRepositoryImpl) Create(ctx context.Context, doc *models.PrestasiDoc) error {
	return r.db.WithContext(ctx).Create(doc).Error
}
