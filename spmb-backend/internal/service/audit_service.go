package service

import (
	"context"
	"strings"
	"time"

	"github.com/spmb/backend/internal/models"
	"gorm.io/gorm"
)

// AuditService handles writing and reading audit logs
type AuditService struct {
	db *gorm.DB
}

// NewAuditService creates new AuditService
func NewAuditService(db *gorm.DB) *AuditService {
	return &AuditService{db: db}
}

// AuditLogParams holds parameters for writing a log entry
type AuditLogParams struct {
	Action        string
	EntityType    string
	EntityID      int
	AdminID       int
	AdminUsername string
	AdminRole     string
	SekolahID     int
	IPAddress     string
	UserAgent     string
	Details       string
}

// Log writes an audit log entry asynchronously (non-blocking)
func (s *AuditService) Log(params AuditLogParams) {
	go func() {
		entry := models.AuditLog{
			Action:        params.Action,
			EntityType:    params.EntityType,
			EntityID:      params.EntityID,
			AdminID:       params.AdminID,
			AdminUsername: params.AdminUsername,
			AdminRole:     params.AdminRole,
			SekolahID:     params.SekolahID,
			IPAddress:     params.IPAddress,
			UserAgent:     params.UserAgent,
			Details:       params.Details,
			CreatedAt:     time.Now(),
		}
		s.db.Create(&entry)
	}()
}

// GetLogs fetches audit logs with pagination and optional filters.
// If sekolahID > 0, only logs created by admins of that sekolah are returned.
func (s *AuditService) GetLogs(ctx context.Context, page, perPage int, filter, role string, sekolahID int) ([]models.AuditLog, int64, error) {
	if perPage <= 0 {
		perPage = 20
	}
	if page <= 0 {
		page = 1
	}

	q := s.db.WithContext(ctx).Model(&models.AuditLog{}).
		Select("audit_logs.*, " +
			"COALESCE(p.nama_lengkap, '') as nama_peserta, " +
			"COALESCE(mj.nama_jalur, '') as jalur, " +
			"COALESCE(mk.namekelurahan, '') as kelurahan").
		Joins("LEFT JOIN ps_spmb p ON audit_logs.entity_type = 'peserta' AND audit_logs.entity_id = p.id").
		Joins("LEFT JOIN ms_jalurspmb mj ON p.idjalur = mj.idjalur").
		Joins("LEFT JOIN ms_kelurahan mk ON p.idkelurahan = mk.idkelurahan")

	// Role-scoped filter
	if sekolahID > 0 {
		// Sekolah role: only their own sekolah's logs
		q = q.Where("sekolah_id = ?", sekolahID)
	} else if role == "dinas" {
		// Dinas: all logs (no further restriction)
	}
	// superadmin: all logs

	if filter != "" {
		like := "%" + strings.ToLower(filter) + "%"
		q = q.Where("LOWER(action) LIKE ? OR LOWER(admin_username) LIKE ? OR LOWER(entity_type) LIKE ? OR LOWER(details) LIKE ?",
			like, like, like, like)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	var logs []models.AuditLog
	offset := (page - 1) * perPage
	if err := q.Order("created_at DESC").Limit(perPage).Offset(offset).Find(&logs).Error; err != nil {
		return nil, 0, err
	}

	return logs, total, nil
}

// GetTodayCount returns number of audit logs created today
func (s *AuditService) GetTodayCount(ctx context.Context) int64 {
	var count int64
	today := time.Now().Truncate(24 * time.Hour)
	s.db.WithContext(ctx).Model(&models.AuditLog{}).Where("created_at >= ?", today).Count(&count)
	return count
}

// GetWeekCount returns number of audit logs in the last 7 days
func (s *AuditService) GetWeekCount(ctx context.Context) int64 {
	var count int64
	week := time.Now().Add(-7 * 24 * time.Hour)
	s.db.WithContext(ctx).Model(&models.AuditLog{}).Where("created_at >= ?", week).Count(&count)
	return count
}

// GetActiveAdminCount returns number of unique admins who have acted in last 7 days
func (s *AuditService) GetActiveAdminCount(ctx context.Context) int64 {
	var count int64
	week := time.Now().Add(-7 * 24 * time.Hour)
	s.db.WithContext(ctx).Model(&models.AuditLog{}).
		Where("created_at >= ?", week).
		Distinct("admin_id").Count(&count)
	return count
}

// GetEntityLogs fetches audit logs for a specific entity (e.g., peserta)
func (s *AuditService) GetEntityLogs(ctx context.Context, entityType string, entityID int) ([]models.AuditLog, error) {
	var logs []models.AuditLog
	if err := s.db.WithContext(ctx).
		Where("entity_type = ? AND entity_id = ?", entityType, entityID).
		Order("created_at DESC").
		Find(&logs).Error; err != nil {
		return nil, err
	}
	return logs, nil
}
