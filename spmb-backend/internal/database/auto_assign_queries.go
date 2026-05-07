package database

import (
	"context"
	"fmt"
	"log"

	"github.com/spmb/backend/internal/models"
	"gorm.io/gorm"
)

// AutoAssignQueries provides helper functions for auto-assign operations
type AutoAssignQueries struct {
	db *gorm.DB
}

// NewAutoAssignQueries creates a new AutoAssignQueries instance
func NewAutoAssignQueries(db *gorm.DB) *AutoAssignQueries {
	return &AutoAssignQueries{db: db}
}

// CheckSchoolQuotaAvailable checks if a school has available quota for a given jalur
func (q *AutoAssignQueries) CheckSchoolQuotaAvailable(ctx context.Context, schoolID, jalurID int) (bool, int, error) {
	var quota models.SekolahKuota

	err := q.db.WithContext(ctx).
		Where("idsekolah = ? AND idjalur = ?", schoolID, jalurID).
		First(&quota).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			// No quota record means unlimited
			return true, 999999, nil
		}
		log.Printf("[AutoAssign] Error checking quota: %v", err)
		return false, 0, err
	}

	available := quota.Kuota - quota.Terisi
	return available > 0, available, nil
}

// GetSchoolTotalQuotaAvailable gets total available quota for a school
func (q *AutoAssignQueries) GetSchoolTotalQuotaAvailable(ctx context.Context, schoolID int) (int, error) {
	var result struct {
		TotalQuota int
		TotalUsed  int
	}

	err := q.db.WithContext(ctx).
		Model(&models.SekolahKuota{}).
		Select("COALESCE(SUM(kuota), 0) as total_quota, COALESCE(SUM(terisi), 0) as total_used").
		Where("idsekolah = ?", schoolID).
		Scan(&result).Error

	if err != nil {
		log.Printf("[AutoAssign] Error getting school quota: %v", err)
		return 0, err
	}

	available := result.TotalQuota - result.TotalUsed
	if available < 0 {
		available = 0
	}

	return available, nil
}

// GetPesertaEligibleForAutoAssign gets peserta that are eligible for auto-assignment
func (q *AutoAssignQueries) GetPesertaEligibleForAutoAssign(
	ctx context.Context,
	jenjang string,
	limit int,
	offset int,
) ([]models.Peserta, error) {
	var pesertas []models.Peserta

	err := q.db.WithContext(ctx).
		Where("jenjang = ?", jenjang).
		Where("self_konfirmation = 1").                  // Confirmed by peserta
		Where("idsekolah1 IS NOT NULL").                 // Has choice 1
		Where("idsekolah2 IS NOT NULL").                 // Has choice 2
		Where("(idsekolah3 IS NULL OR idsekolah3 = 0)"). // No choice 3 yet
		Where("status_berkas = 'DITERIMA'").             // Accepted documents
		Order("created_at ASC").
		Limit(limit).
		Offset(offset).
		Find(&pesertas).Error

	if err != nil {
		log.Printf("[AutoAssign] Error getting eligible peserta: %v", err)
		return nil, err
	}

	return pesertas, nil
}

// CountPesertaEligibleForAutoAssign counts peserta eligible for auto-assignment
func (q *AutoAssignQueries) CountPesertaEligibleForAutoAssign(ctx context.Context, jenjang string) (int64, error) {
	var count int64

	err := q.db.WithContext(ctx).
		Model(&models.Peserta{}).
		Where("jenjang = ?", jenjang).
		Where("self_konfirmation = 1").
		Where("idsekolah1 IS NOT NULL").
		Where("idsekolah2 IS NOT NULL").
		Where("(idsekolah3 IS NULL OR idsekolah3 = 0)").
		Where("status_berkas = 'DITERIMA'").
		Count(&count).Error

	if err != nil {
		log.Printf("[AutoAssign] Error counting eligible peserta: %v", err)
		return 0, err
	}

	return count, nil
}

// GetSchoolsInKelurahan gets all schools in a specific kelurahan
func (q *AutoAssignQueries) GetSchoolsInKelurahan(
	ctx context.Context,
	kelurahID int,
	jenjang string,
) ([]models.Sekolah, error) {
	var schools []models.Sekolah

	err := q.db.WithContext(ctx).
		Where("idkelurahan = ?", kelurahID).
		Where("jenjang = ?", jenjang).
		Where("status = 1").
		Order("nama_sekolah ASC").
		Find(&schools).Error

	if err != nil {
		log.Printf("[AutoAssign] Error getting schools in kelurahan: %v", err)
		return nil, err
	}

	return schools, nil
}

// GetNearbySchools gets schools near a coordinate within radius
func (q *AutoAssignQueries) GetNearbySchools(
	ctx context.Context,
	lat float64,
	long float64,
	radiusKM float64,
	jenjang string,
	excludeIDs []int,
) ([]models.Sekolah, error) {
	var schools []models.Sekolah

	// Haversine formula for distance calculation
	// Approximate: 1 degree = 111 km
	latDelta := radiusKM / 111.0
	longDelta := radiusKM / (111.0 * 0.7) // Approximate for this latitude

	minLat := lat - latDelta
	maxLat := lat + latDelta
	minLong := long - longDelta
	maxLong := long + longDelta

	query := q.db.WithContext(ctx).
		Where("jenjang = ?", jenjang).
		Where("status = 1").
		Where("lat IS NOT NULL AND long IS NOT NULL").
		Where("lat BETWEEN ? AND ?", minLat, maxLat).
		Where("long BETWEEN ? AND ?", minLong, maxLong)

	if len(excludeIDs) > 0 {
		query = query.Where("id NOT IN ?", excludeIDs)
	}

	err := query.
		Order("nama_sekolah ASC").
		Limit(20).
		Find(&schools).Error

	if err != nil {
		log.Printf("[AutoAssign] Error getting nearby schools: %v", err)
		return nil, err
	}

	return schools, nil
}

// CheckPesertaHasPilihan3 checks if peserta already has choice 3 assigned
func (q *AutoAssignQueries) CheckPesertaHasPilihan3(ctx context.Context, pesertaID int) (bool, error) {
	var count int64

	err := q.db.WithContext(ctx).
		Model(&models.Peserta{}).
		Where("id = ? AND idsekolah3 IS NOT NULL AND idsekolah3 != 0", pesertaID).
		Count(&count).Error

	if err != nil {
		log.Printf("[AutoAssign] Error checking pilihan 3: %v", err)
		return false, err
	}

	return count > 0, nil
}

// CheckPesertaAlreadyAssignedInBatch checks if peserta was already assigned in this batch
func (q *AutoAssignQueries) CheckPesertaAlreadyAssignedInBatch(
	ctx context.Context,
	pesertaID int,
	batchID string,
) (bool, error) {
	var count int64

	err := q.db.WithContext(ctx).
		Model(&models.AutoAssignLog{}).
		Where("peserta_id = ? AND batch_id = ?", pesertaID, batchID).
		Count(&count).Error

	if err != nil {
		log.Printf("[AutoAssign] Error checking batch assignment: %v", err)
		return false, err
	}

	return count > 0, nil
}

// GetPesertaPilihan1Full checks if peserta's choice 1 quota is full
func (q *AutoAssignQueries) GetPesertaPilihan1Full(ctx context.Context, pesertaID int) (bool, error) {
	var peserta struct {
		IDSekolah1 int
	}

	// Get peserta's choice 1 school
	err := q.db.WithContext(ctx).
		Model(&models.Peserta{}).
		Select("idsekolah1").
		Where("id = ?", pesertaID).
		Scan(&peserta).Error

	if err != nil {
		log.Printf("[AutoAssign] Error getting peserta choice 1: %v", err)
		return false, err
	}

	if peserta.IDSekolah1 == 0 {
		return false, nil
	}

	// Check if choice 1 has available quota
	// Simple check: count how many already assigned to this school
	var assignedCount int64
	err = q.db.WithContext(ctx).
		Model(&models.Peserta{}).
		Where("idsekolah1 = ?", peserta.IDSekolah1).
		Where("self_konfirmation = 1").
		Count(&assignedCount).Error

	if err != nil {
		log.Printf("[AutoAssign] Error checking school quota: %v", err)
		return false, err
	}

	// Assume quota is around 50-100 per school (can be improved with actual quota table)
	// This is a simple heuristic
	return assignedCount > 80, nil
}

// GetSchoolDetail gets detailed info about a school
func (q *AutoAssignQueries) GetSchoolDetail(ctx context.Context, schoolID int) (*models.Sekolah, error) {
	school := &models.Sekolah{}

	err := q.db.WithContext(ctx).
		Where("id = ?", schoolID).
		First(school).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("sekolah tidak ditemukan")
		}
		log.Printf("[AutoAssign] Error getting school detail: %v", err)
		return nil, err
	}

	return school, nil
}

// UpdatePesertaPilihan3 updates peserta's choice 3
func (q *AutoAssignQueries) UpdatePesertaPilihan3(
	ctx context.Context,
	pesertaID int,
	schoolID int,
) error {
	result := q.db.WithContext(ctx).
		Model(&models.Peserta{}).
		Where("id = ?", pesertaID).
		Update("idsekolah3", schoolID).
		Update("updated_at", gorm.Expr("CURRENT_TIMESTAMP"))

	if result.Error != nil {
		log.Printf("[AutoAssign] Error updating peserta pilihan 3: %v", result.Error)
		return result.Error
	}

	if result.RowsAffected == 0 {
		return fmt.Errorf("peserta tidak ditemukan")
	}

	return nil
}

// GetAutoAssignBatchStats gets statistics for a batch
func (q *AutoAssignQueries) GetAutoAssignBatchStats(ctx context.Context, batchID string) (map[string]interface{}, error) {
	batch := &models.AutoAssignBatch{}

	err := q.db.WithContext(ctx).
		Where("batch_id = ?", batchID).
		First(batch).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("batch tidak ditemukan")
		}
		log.Printf("[AutoAssign] Error getting batch stats: %v", err)
		return nil, err
	}

	// Get reason breakdown
	var reasonBreakdown []struct {
		Reason string
		Count  int64
	}

	q.db.WithContext(ctx).
		Model(&models.AutoAssignLog{}).
		Select("assignment_reason as reason, COUNT(*) as count").
		Where("batch_id = ?", batchID).
		Where("status = 'SUCCESS'").
		Group("assignment_reason").
		Scan(&reasonBreakdown)

	reasonMap := make(map[string]int64)
	for _, r := range reasonBreakdown {
		reasonMap[r.Reason] = r.Count
	}

	stats := map[string]interface{}{
		"batch_id":      batchID,
		"jenjang":       batch.Jenjang,
		"status":        batch.Status,
		"total_peserta": batch.TotalPeserta,
		"success_count": batch.SuccessCount,
		"failure_count": batch.FailureCount,
		"skipped_count": batch.SkippedCount,
		"created_at":    batch.CreatedAt,
		"completed_at":  batch.CompletedAt,
		"processed_at":  batch.ProcessedAt,
		"by_reason": map[string]interface{}{
			"same_kelurahan_1": reasonMap["SAME_KELURAHAN_1"],
			"same_kelurahan_2": reasonMap["SAME_KELURAHAN_2"],
			"nearby_kelurahan": reasonMap["NEARBY_KELURAHAN"],
		},
	}

	return stats, nil
}

// GetFailedAssignments gets logs with failed status
func (q *AutoAssignQueries) GetFailedAssignments(ctx context.Context, batchID string, limit int) ([]models.AutoAssignLog, error) {
	var logs []models.AutoAssignLog

	err := q.db.WithContext(ctx).
		Where("batch_id = ? AND status = ?", batchID, "FAILED").
		Order("created_at DESC").
		Limit(limit).
		Find(&logs).Error

	if err != nil {
		log.Printf("[AutoAssign] Error getting failed assignments: %v", err)
		return nil, err
	}

	return logs, nil
}

// GetNotificationStatus gets notification delivery status for a batch
func (q *AutoAssignQueries) GetNotificationStatus(ctx context.Context, batchID string) (map[string]interface{}, error) {
	var stats struct {
		Sent    int64
		Failed  int64
		Pending int64
	}

	// Sent
	q.db.WithContext(ctx).
		Model(&models.AutoAssignLog{}).
		Where("batch_id = ? AND notification_sent = 1", batchID).
		Count(&stats.Sent)

	// Failed
	q.db.WithContext(ctx).
		Model(&models.AutoAssignLog{}).
		Where("batch_id = ? AND notification_sent = -1", batchID).
		Count(&stats.Failed)

	// Pending
	q.db.WithContext(ctx).
		Model(&models.AutoAssignLog{}).
		Where("batch_id = ? AND notification_sent = 0 AND status = ?", batchID, "SUCCESS").
		Count(&stats.Pending)

	return map[string]interface{}{
		"sent":    stats.Sent,
		"failed":  stats.Failed,
		"pending": stats.Pending,
	}, nil
}

// GetPesertaWithLocationData gets peserta with valid location coordinates
func (q *AutoAssignQueries) GetPesertaWithLocationData(
	ctx context.Context,
	jenjang string,
	limit int,
) ([]models.Peserta, error) {
	var pesertas []models.Peserta

	err := q.db.WithContext(ctx).
		Where("jenjang = ?", jenjang).
		Where("lat IS NOT NULL AND long IS NOT NULL").
		Where("self_konfirmation = 1").
		Where("idsekolah1 IS NOT NULL").
		Where("idsekolah2 IS NOT NULL").
		Where("(idsekolah3 IS NULL OR idsekolah3 = 0)").
		Order("RAND()").
		Limit(limit).
		Find(&pesertas).Error

	if err != nil {
		log.Printf("[AutoAssign] Error getting peserta with location data: %v", err)
		return nil, err
	}

	return pesertas, nil
}

// BulkUpdatePesertaPilihan3 updates multiple peserta with choice 3
func (q *AutoAssignQueries) BulkUpdatePesertaPilihan3(
	ctx context.Context,
	updates []struct {
		PesertaID int
		SchoolID  int
	},
) error {
	if len(updates) == 0 {
		return nil
	}

	for _, update := range updates {
		if err := q.UpdatePesertaPilihan3(ctx, update.PesertaID, update.SchoolID); err != nil {
			log.Printf("[AutoAssign] Error bulk updating peserta %d: %v", update.PesertaID, err)
			return err
		}
	}

	return nil
}

// GetAssignmentLogDetails gets detailed log entry
func (q *AutoAssignQueries) GetAssignmentLogDetails(ctx context.Context, logID int) (*models.AutoAssignLog, error) {
	log := &models.AutoAssignLog{}

	err := q.db.WithContext(ctx).
		Where("id = ?", logID).
		First(log).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("log tidak ditemukan")
		}
		return nil, err
	}

	return log, nil
}
