package repository

import (
	"context"
	"fmt"
	"time"

	"github.com/spmb/backend/internal/models"
	"gorm.io/gorm"
)

// AutoAssignRepository mendefinisikan interface untuk operasi auto-assign
type AutoAssignRepository interface {
	// CreateBatch membuat batch baru untuk auto-assign
	CreateBatch(ctx context.Context, batch *models.AutoAssignBatch) error

	// GetBatchByID mengambil batch berdasarkan ID
	GetBatchByID(ctx context.Context, id int) (*models.AutoAssignBatch, error)

	// GetBatchByBatchID mengambil batch berdasarkan batch_id
	GetBatchByBatchID(ctx context.Context, batchID string) (*models.AutoAssignBatch, error)

	// UpdateBatchStatus mengupdate status batch
	UpdateBatchStatus(ctx context.Context, batchID string, status string) error

	// UpdateBatchProgress mengupdate progress counters
	UpdateBatchProgress(ctx context.Context, batchID string, successCount, failureCount, skippedCount int) error

	// CompleteBatch menandai batch sebagai selesai
	CompleteBatch(ctx context.Context, batchID string, successCount, failureCount, skippedCount int) error

	// FailBatch menandai batch sebagai gagal dengan error message
	FailBatch(ctx context.Context, batchID string, errorMsg string) error

	// CreateLog membuat log baru untuk peserta
	CreateLog(ctx context.Context, log *models.AutoAssignLog) error

	// GetLogsByBatchID mengambil logs berdasarkan batch_id
	GetLogsByBatchID(ctx context.Context, batchID string, limit, offset int) ([]models.AutoAssignLog, error)

	// GetLogsByBatchIDAndStatus mengambil logs berdasarkan batch_id dan status
	GetLogsByBatchIDAndStatus(ctx context.Context, batchID string, status string, limit, offset int) ([]models.AutoAssignLog, error)

	// CountLogsByBatchID menghitung total logs per batch
	CountLogsByBatchID(ctx context.Context, batchID string) (int64, error)

	// UpdateLogNotificationStatus mengupdate status notifikasi log
	UpdateLogNotificationStatus(ctx context.Context, logID int, sent bool, errorMsg *string) error

	// GetLogByPesertaAndBatch mengambil log berdasarkan peserta dan batch
	GetLogByPesertaAndBatch(ctx context.Context, pesertaID int, batchID string) (*models.AutoAssignLog, error)

	// GetRecentBatches mengambil batch terbaru
	GetRecentBatches(ctx context.Context, jenjang string, limit int) ([]models.AutoAssignBatch, error)

	// CheckDuplicateAssignment mengecek apakah peserta sudah di-assign di batch ini
	CheckDuplicateAssignment(ctx context.Context, pesertaID int, batchID string) (bool, error)

	// GetBatchStats mengambil statistik batch
	GetBatchStats(ctx context.Context, batchID string) (*models.AutoAssignBatch, error)

	// GetPendingNotifications mengambil logs yang belum terkirim notifikasinya
	GetPendingNotifications(ctx context.Context, batchID string, limit int) ([]models.AutoAssignLog, error)

	// UpdateMultipleLogsNotification mengupdate notification status untuk multiple logs
	UpdateMultipleLogsNotification(ctx context.Context, logIDs []int, sent bool) error

	// GetLogsByStatus mengambil logs dengan status tertentu
	GetLogsByStatus(ctx context.Context, status string, limit, offset int) ([]models.AutoAssignLog, error)

	// CountPesertaCandidates menghitung jumlah peserta yang eligible untuk auto-assign
	CountPesertaCandidates(ctx context.Context, jenjang string, confirmOnly bool) (int64, error)

	// GetPesertaCandidates mengambil peserta yang eligible untuk auto-assign
	GetPesertaCandidates(ctx context.Context, jenjang string, confirmOnly bool, limit, offset int) ([]models.Peserta, error)
}

// autoAssignRepositoryImpl adalah implementasi dari AutoAssignRepository
type autoAssignRepositoryImpl struct {
	db *gorm.DB
}

// NewAutoAssignRepository membuat AutoAssignRepository baru
func NewAutoAssignRepository(db *gorm.DB) AutoAssignRepository {
	return &autoAssignRepositoryImpl{
		db: db,
	}
}

// CreateBatch membuat batch baru
func (r *autoAssignRepositoryImpl) CreateBatch(ctx context.Context, batch *models.AutoAssignBatch) error {
	if err := r.db.WithContext(ctx).Create(batch).Error; err != nil {
		return fmt.Errorf("gagal membuat batch: %w", err)
	}
	return nil
}

// GetBatchByID mengambil batch berdasarkan ID
func (r *autoAssignRepositoryImpl) GetBatchByID(ctx context.Context, id int) (*models.AutoAssignBatch, error) {
	batch := &models.AutoAssignBatch{}
	if err := r.db.WithContext(ctx).Where("id = ?", id).First(batch).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("batch tidak ditemukan")
		}
		return nil, fmt.Errorf("gagal mengambil batch: %w", err)
	}
	return batch, nil
}

// GetBatchByBatchID mengambil batch berdasarkan batch_id
func (r *autoAssignRepositoryImpl) GetBatchByBatchID(ctx context.Context, batchID string) (*models.AutoAssignBatch, error) {
	batch := &models.AutoAssignBatch{}
	if err := r.db.WithContext(ctx).Where("batch_id = ?", batchID).First(batch).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("batch %s tidak ditemukan", batchID)
		}
		return nil, fmt.Errorf("gagal mengambil batch: %w", err)
	}
	return batch, nil
}

// UpdateBatchStatus mengupdate status batch
func (r *autoAssignRepositoryImpl) UpdateBatchStatus(ctx context.Context, batchID string, status string) error {
	if err := r.db.WithContext(ctx).Model(&models.AutoAssignBatch{}).
		Where("batch_id = ?", batchID).
		Update("status", status).
		Update("updated_at", time.Now()).Error; err != nil {
		return fmt.Errorf("gagal update status batch: %w", err)
	}
	return nil
}

// UpdateBatchProgress mengupdate progress counters
func (r *autoAssignRepositoryImpl) UpdateBatchProgress(ctx context.Context, batchID string, successCount, failureCount, skippedCount int) error {
	if err := r.db.WithContext(ctx).Model(&models.AutoAssignBatch{}).
		Where("batch_id = ?", batchID).
		Updates(map[string]interface{}{
			"success_count": successCount,
			"failure_count": failureCount,
			"skipped_count": skippedCount,
			"updated_at":    time.Now(),
		}).Error; err != nil {
		return fmt.Errorf("gagal update progress batch: %w", err)
	}
	return nil
}

// CompleteBatch menandai batch sebagai selesai
func (r *autoAssignRepositoryImpl) CompleteBatch(ctx context.Context, batchID string, successCount, failureCount, skippedCount int) error {
	if err := r.db.WithContext(ctx).Model(&models.AutoAssignBatch{}).
		Where("batch_id = ?", batchID).
		Updates(map[string]interface{}{
			"status":        "COMPLETED",
			"success_count": successCount,
			"failure_count": failureCount,
			"skipped_count": skippedCount,
			"completed_at":  time.Now(),
			"updated_at":    time.Now(),
		}).Error; err != nil {
		return fmt.Errorf("gagal complete batch: %w", err)
	}
	return nil
}

// FailBatch menandai batch sebagai gagal
func (r *autoAssignRepositoryImpl) FailBatch(ctx context.Context, batchID string, errorMsg string) error {
	if err := r.db.WithContext(ctx).Model(&models.AutoAssignBatch{}).
		Where("batch_id = ?", batchID).
		Updates(map[string]interface{}{
			"status":        "FAILED",
			"error_message": errorMsg,
			"completed_at":  time.Now(),
			"updated_at":    time.Now(),
		}).Error; err != nil {
		return fmt.Errorf("gagal fail batch: %w", err)
	}
	return nil
}

// CreateLog membuat log baru
func (r *autoAssignRepositoryImpl) CreateLog(ctx context.Context, log *models.AutoAssignLog) error {
	if err := r.db.WithContext(ctx).Create(log).Error; err != nil {
		return fmt.Errorf("gagal membuat log: %w", err)
	}
	return nil
}

// GetLogsByBatchID mengambil logs berdasarkan batch_id
func (r *autoAssignRepositoryImpl) GetLogsByBatchID(ctx context.Context, batchID string, limit, offset int) ([]models.AutoAssignLog, error) {
	var logs []models.AutoAssignLog
	if err := r.db.WithContext(ctx).
		Where("batch_id = ?", batchID).
		Order("created_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&logs).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil logs: %w", err)
	}
	return logs, nil
}

// GetLogsByBatchIDAndStatus mengambil logs berdasarkan batch_id dan status
func (r *autoAssignRepositoryImpl) GetLogsByBatchIDAndStatus(ctx context.Context, batchID string, status string, limit, offset int) ([]models.AutoAssignLog, error) {
	var logs []models.AutoAssignLog
	if err := r.db.WithContext(ctx).
		Where("batch_id = ? AND status = ?", batchID, status).
		Order("created_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&logs).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil logs: %w", err)
	}
	return logs, nil
}

// CountLogsByBatchID menghitung total logs per batch
func (r *autoAssignRepositoryImpl) CountLogsByBatchID(ctx context.Context, batchID string) (int64, error) {
	var count int64
	if err := r.db.WithContext(ctx).
		Model(&models.AutoAssignLog{}).
		Where("batch_id = ?", batchID).
		Count(&count).Error; err != nil {
		return 0, fmt.Errorf("gagal count logs: %w", err)
	}
	return count, nil
}

// UpdateLogNotificationStatus mengupdate status notifikasi log
func (r *autoAssignRepositoryImpl) UpdateLogNotificationStatus(ctx context.Context, logID int, sent bool, errorMsg *string) error {
	updates := map[string]interface{}{
		"updated_at": time.Now(),
	}
	if sent {
		updates["notification_sent"] = 1
		updates["notification_error"] = nil
	} else {
		updates["notification_sent"] = -1
		updates["notification_error"] = errorMsg
	}

	if err := r.db.WithContext(ctx).Model(&models.AutoAssignLog{}).
		Where("id = ?", logID).
		Updates(updates).Error; err != nil {
		return fmt.Errorf("gagal update notification status: %w", err)
	}
	return nil
}

// GetLogByPesertaAndBatch mengambil log berdasarkan peserta dan batch
func (r *autoAssignRepositoryImpl) GetLogByPesertaAndBatch(ctx context.Context, pesertaID int, batchID string) (*models.AutoAssignLog, error) {
	log := &models.AutoAssignLog{}
	if err := r.db.WithContext(ctx).
		Where("peserta_id = ? AND batch_id = ?", pesertaID, batchID).
		First(log).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, fmt.Errorf("gagal mengambil log: %w", err)
	}
	return log, nil
}

// GetRecentBatches mengambil batch terbaru
func (r *autoAssignRepositoryImpl) GetRecentBatches(ctx context.Context, jenjang string, limit int) ([]models.AutoAssignBatch, error) {
	var batches []models.AutoAssignBatch
	query := r.db.WithContext(ctx)
	if jenjang != "" {
		query = query.Where("jenjang = ?", jenjang)
	}
	if err := query.
		Order("created_at DESC").
		Limit(limit).
		Find(&batches).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil batches: %w", err)
	}
	return batches, nil
}

// CheckDuplicateAssignment mengecek duplikasi assignment
func (r *autoAssignRepositoryImpl) CheckDuplicateAssignment(ctx context.Context, pesertaID int, batchID string) (bool, error) {
	var count int64
	if err := r.db.WithContext(ctx).
		Model(&models.AutoAssignLog{}).
		Where("peserta_id = ? AND batch_id = ?", pesertaID, batchID).
		Count(&count).Error; err != nil {
		return false, fmt.Errorf("gagal check duplicate: %w", err)
	}
	return count > 0, nil
}

// GetBatchStats mengambil statistik batch
func (r *autoAssignRepositoryImpl) GetBatchStats(ctx context.Context, batchID string) (*models.AutoAssignBatch, error) {
	batch := &models.AutoAssignBatch{}
	if err := r.db.WithContext(ctx).Where("batch_id = ?", batchID).First(batch).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, fmt.Errorf("gagal mengambil stats: %w", err)
	}
	return batch, nil
}

// GetPendingNotifications mengambil logs yang belum terkirim notifikasinya
func (r *autoAssignRepositoryImpl) GetPendingNotifications(ctx context.Context, batchID string, limit int) ([]models.AutoAssignLog, error) {
	var logs []models.AutoAssignLog
	if err := r.db.WithContext(ctx).
		Where("batch_id = ? AND notification_sent = 0 AND status = ?", batchID, "SUCCESS").
		Limit(limit).
		Order("created_at ASC").
		Find(&logs).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil pending notifications: %w", err)
	}
	return logs, nil
}

// UpdateMultipleLogsNotification mengupdate notification status untuk multiple logs
func (r *autoAssignRepositoryImpl) UpdateMultipleLogsNotification(ctx context.Context, logIDs []int, sent bool) error {
	if len(logIDs) == 0 {
		return nil
	}

	status := 1
	if !sent {
		status = -1
	}

	if err := r.db.WithContext(ctx).Model(&models.AutoAssignLog{}).
		Where("id IN ?", logIDs).
		Update("notification_sent", status).
		Update("updated_at", time.Now()).Error; err != nil {
		return fmt.Errorf("gagal update multiple notifications: %w", err)
	}
	return nil
}

// GetLogsByStatus mengambil logs dengan status tertentu
func (r *autoAssignRepositoryImpl) GetLogsByStatus(ctx context.Context, status string, limit, offset int) ([]models.AutoAssignLog, error) {
	var logs []models.AutoAssignLog
	if err := r.db.WithContext(ctx).
		Where("status = ?", status).
		Order("created_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&logs).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil logs by status: %w", err)
	}
	return logs, nil
}

// CountPesertaCandidates menghitung jumlah peserta yang eligible untuk auto-assign
func (r *autoAssignRepositoryImpl) CountPesertaCandidates(ctx context.Context, jenjang string, confirmOnly bool) (int64, error) {
	var count int64
	query := r.db.WithContext(ctx).
		Model(&models.Peserta{}).
		Where("jenjang = ?", jenjang)

	if confirmOnly {
		query = query.Where("self_konfirmation = 1")
	}

	if err := query.Count(&count).Error; err != nil {
		return 0, fmt.Errorf("gagal count candidates: %w", err)
	}
	return count, nil
}

// GetPesertaCandidates mengambil peserta yang eligible untuk auto-assign
func (r *autoAssignRepositoryImpl) GetPesertaCandidates(ctx context.Context, jenjang string, confirmOnly bool, limit, offset int) ([]models.Peserta, error) {
	var pesertas []models.Peserta
	query := r.db.WithContext(ctx).
		Where("jenjang = ?", jenjang)

	if confirmOnly {
		query = query.Where("self_konfirmation = 1")
	}

	if err := query.
		Order("created_at ASC").
		Limit(limit).
		Offset(offset).
		Find(&pesertas).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil candidates: %w", err)
	}
	return pesertas, nil
}
