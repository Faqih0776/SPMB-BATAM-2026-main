package models

import (
	"database/sql/driver"
	"encoding/json"
	"time"
)

// AutoAssignBatch merepresentasikan batch processing untuk auto-assign pilihan 3
// Digunakan untuk tracking proses auto-assignment secara keseluruhan
type AutoAssignBatch struct {
	ID               int        `json:"id" gorm:"column:id;primaryKey;autoIncrement"`
	BatchID          string     `json:"batch_id" gorm:"column:batch_id;uniqueIndex;not null;size:50"`
	Jenjang          string     `json:"jenjang" gorm:"column:jenjang;not null;size:10"`
	Status           string     `json:"status" gorm:"column:status;not null;size:20;default:PENDING"` // PENDING, PROCESSING, COMPLETED, FAILED
	TotalPeserta     int        `json:"total_peserta" gorm:"column:total_peserta;default:0"`
	SuccessCount     int        `json:"success_count" gorm:"column:success_count;default:0"`
	FailureCount     int        `json:"failure_count" gorm:"column:failure_count;default:0"`
	SkippedCount     int        `json:"skipped_count" gorm:"column:skipped_count;default:0"`
	ErrorMessage     *string    `json:"error_message,omitempty" gorm:"column:error_message;type:text"`
	ProcessedAt      *time.Time `json:"processed_at,omitempty" gorm:"column:processed_at"`
	CompletedAt      *time.Time `json:"completed_at,omitempty" gorm:"column:completed_at"`
	CreatedByAdminID *int       `json:"created_by_admin_id,omitempty" gorm:"column:created_by_admin_id"`
	CreatedAt        time.Time  `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt        time.Time  `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
	Version          int        `json:"version" gorm:"column:version;not null;default:1"`
}

// TableName specifies the table name for AutoAssignBatch model
func (AutoAssignBatch) TableName() string {
	return "tr_auto_assign_batch"
}

// AutoAssignLog merepresentasikan log detail untuk setiap peserta yang di-auto-assign
// Setiap assignment ke pilihan 3 dicatat dengan alasan dan scoring
type AutoAssignLog struct {
	ID                 int                `json:"id" gorm:"column:id;primaryKey;autoIncrement"`
	BatchID            string             `json:"batch_id" gorm:"column:batch_id;not null;index;size:50"`
	PesertaID          int                `json:"peserta_id" gorm:"column:peserta_id;not null;index"`
	IDPS               int                `json:"idps" gorm:"column:idps;not null"`
	NoPendaftaran      string             `json:"no_pendaftaran" gorm:"column:no_pendaftaran;size:50"`
	NamaLengkap        string             `json:"nama_lengkap" gorm:"column:nama_lengkap;size:100"`
	IDSekolah1         *int               `json:"idsekolah1,omitempty" gorm:"column:idsekolah1"`
	NamaSekolah1       *string            `json:"nama_sekolah1,omitempty" gorm:"column:nama_sekolah1;size:100"`
	IDSekolah2         *int               `json:"idsekolah2,omitempty" gorm:"column:idsekolah2"`
	NamaSekolah2       *string            `json:"nama_sekolah2,omitempty" gorm:"column:nama_sekolah2;size:100"`
	IDSekolah3Assigned int                `json:"idsekolah3_assigned" gorm:"column:idsekolah3_assigned;not null;index"`
	NamaSekolah3       string             `json:"nama_sekolah3" gorm:"column:nama_sekolah3;size:100;not null"`
	AssignmentReason   string             `json:"assignment_reason" gorm:"column:assignment_reason;size:50;not null"` // SAME_KELURAHAN_1, SAME_KELURAHAN_2, NEARBY_KELURAHAN
	Priority           int                `json:"priority" gorm:"column:priority;not null"`                           // 1, 2, 3
	ScoringDetails     ScoringDetailsJSON `json:"scoring_details" gorm:"column:scoring_details;type:json"`
	Status             string             `json:"status" gorm:"column:status;size:20;default:SUCCESS"` // SUCCESS, FAILED, SKIPPED
	ErrorMessage       *string            `json:"error_message,omitempty" gorm:"column:error_message;type:text"`
	NotificationSent   int                `json:"notification_sent" gorm:"column:notification_sent;default:0"`
	NotificationError  *string            `json:"notification_error,omitempty" gorm:"column:notification_error;type:text"`
	CreatedAt          time.Time          `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt          time.Time          `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
}

// TableName specifies the table name for AutoAssignLog model
func (AutoAssignLog) TableName() string {
	return "tr_auto_assign_log"
}

// ScoringDetailsJSON merepresentasikan detail scoring dalam format JSON
// Berisi informasi tentang bagaimana sekolah dipilih dan scoring breakdown
type ScoringDetailsJSON struct {
	Priority               int                 `json:"priority"`         // 1, 2, 3
	Distance               float64             `json:"distance_km"`      // Jarak dalam KM
	QuotaAvailable         int                 `json:"quota_available"`  // Kuota tersisa
	SameKelurahan          bool                `json:"same_kelurahan"`   // Apakah di kelurahan sama
	MatchingJenjang        bool                `json:"matching_jenjang"` // Apakah jenjang sesuai
	LocationScore          float64             `json:"location_score"`   // Score berdasarkan lokasi (0-100)
	QuotaScore             float64             `json:"quota_score"`      // Score berdasarkan kuota (0-100)
	DistanceScore          float64             `json:"distance_score"`   // Score berdasarkan jarak (0-100)
	TotalScore             float64             `json:"total_score"`      // Total score
	Kelurahan              string              `json:"kelurahan"`
	Kecamatan              string              `json:"kecamatan"`
	AlternativesConsidered []AlternativeOption `json:"alternatives_considered"`
}

// Scan implements sql.Scanner interface untuk membaca JSON dari database
func (s *ScoringDetailsJSON) Scan(value interface{}) error {
	bytes, ok := value.([]byte)
	if !ok {
		return nil
	}
	return json.Unmarshal(bytes, &s)
}

// Value implements driver.Valuer interface untuk menulis JSON ke database
func (s ScoringDetailsJSON) Value() (driver.Value, error) {
	return json.Marshal(s)
}

// AlternativeOption merepresentasikan opsi alternatif sekolah yang dipertimbangkan
type AlternativeOption struct {
	IDSekolah      int     `json:"idsekolah"`
	NamaSekolah    string  `json:"nama_sekolah"`
	Jenjang        string  `json:"jenjang"`
	Priority       int     `json:"priority"` // 1, 2, 3 (semakin kecil semakin baik)
	Distance       float64 `json:"distance_km"`
	Score          float64 `json:"score"`
	Kelurahan      string  `json:"kelurahan"`
	SameKelurahan  bool    `json:"same_kelurahan"`
	QuotaAvailable int     `json:"quota_available"`
	Reason         string  `json:"reason"`
}

// AutoAssignRequest merepresentasikan request untuk memulai auto-assign
type AutoAssignRequest struct {
	Jenjang             string  `json:"jenjang" binding:"required,oneof=SD SMP"`
	SendNotification    bool    `json:"send_notification" binding:""`
	MaxRadiusKM         float64 `json:"max_radius_km" binding:""`         // Default 5
	SkipAlreadyAssigned bool    `json:"skip_already_assigned" binding:""` // Jangan re-assign jika sudah punya pilihan 3
	CheckQuotaFullOnly  bool    `json:"check_quota_full_only" binding:""` // Hanya assign jika pilihan 1&2 full
}

// AutoAssignResponse merepresentasikan response untuk auto-assign
type AutoAssignResponse struct {
	BatchID      string `json:"batch_id"`
	Status       string `json:"status"`
	TotalPeserta int    `json:"total_peserta"`
	SuccessCount int    `json:"success_count"`
	FailureCount int    `json:"failure_count"`
	SkippedCount int    `json:"skipped_count"`
	Message      string `json:"message"`
}

// AutoAssignStatusResponse merepresentasikan response untuk status batch
type AutoAssignStatusResponse struct {
	BatchID      string                  `json:"batch_id"`
	Status       string                  `json:"status"`
	Jenjang      string                  `json:"jenjang"`
	TotalPeserta int                     `json:"total_peserta"`
	SuccessCount int                     `json:"success_count"`
	FailureCount int                     `json:"failure_count"`
	SkippedCount int                     `json:"skipped_count"`
	ProgressPct  float64                 `json:"progress_pct"`
	ProcessedAt  *time.Time              `json:"processed_at,omitempty"`
	CompletedAt  *time.Time              `json:"completed_at,omitempty"`
	ErrorMessage *string                 `json:"error_message,omitempty"`
	RecentLogs   []AutoAssignLogResponse `json:"recent_logs,omitempty"`
}

// AutoAssignLogResponse merepresentasikan log dalam response
type AutoAssignLogResponse struct {
	ID               int                `json:"id"`
	PesertaID        int                `json:"peserta_id"`
	NoPendaftaran    string             `json:"no_pendaftaran"`
	NamaLengkap      string             `json:"nama_lengkap"`
	NamaSekolah1     *string            `json:"nama_sekolah1,omitempty"`
	NamaSekolah2     *string            `json:"nama_sekolah2,omitempty"`
	NamaSekolah3     string             `json:"nama_sekolah3"`
	AssignmentReason string             `json:"assignment_reason"`
	Priority         int                `json:"priority"`
	Status           string             `json:"status"`
	ErrorMessage     *string            `json:"error_message,omitempty"`
	NotificationSent bool               `json:"notification_sent"`
	ScoringDetails   ScoringDetailsJSON `json:"scoring_details"`
	CreatedAt        time.Time          `json:"created_at"`
}

// QuotaCheckResult merepresentasikan hasil pengecekan kuota
type QuotaCheckResult struct {
	Sekolah1Full bool
	Sekolah2Full bool
	BothFull     bool
}

// AssignmentCriteria merepresentasikan kriteria untuk assignment
type AssignmentCriteria struct {
	Confirmed         bool   // self_konfirmation = 1
	Sekolah1QuotaFull bool   // Pilihan 1 kuota penuh
	Sekolah2QuotaFull bool   // Pilihan 2 kuota penuh
	Jenjang           string // SD atau SMP
	IDKelurahan       *int   // Kelurahan peserta
	Lat               *float64
	Long              *float64
	MaxRadiusKM       float64 // Max jarak untuk nearby
	SkipIfHasPilihan3 bool    // Skip jika sudah punya pilihan 3
}

// ScoringWeights merepresentasikan bobot untuk scoring algorithm
type ScoringWeights struct {
	LocationWeight     float64 // Bobot lokasi (semakin tinggi semakin penting lokasi)
	QuotaWeight        float64 // Bobot ketersediaan kuota
	DistanceWeight     float64 // Bobot jarak
	JenjangMatch       float64 // Bonus untuk jenjang match
	SameKelurahanBonus float64 // Bonus untuk kelurahan sama
}

// DefaultScoringWeights mengembalikan bobot default
func DefaultScoringWeights() ScoringWeights {
	return ScoringWeights{
		LocationWeight:     40.0,
		QuotaWeight:        30.0,
		DistanceWeight:     20.0,
		JenjangMatch:       10.0,
		SameKelurahanBonus: 25.0,
	}
}

// AutoAssignStats merepresentasikan statistik auto-assign
type AutoAssignStats struct {
	TotalCandidates        int
	AssignedSameKelurahan1 int
	AssignedSameKelurahan2 int
	AssignedNearby         int
	SkippedAlreadyHas      int
	SkippedNoAlternative   int
	FailedAssignment       int
	NotificationSent       int
	NotificationFailed     int
}
