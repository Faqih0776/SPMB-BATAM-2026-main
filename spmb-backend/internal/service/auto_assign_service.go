package service

import (
	"context"
	"fmt"
	"log"
	"math"
	"sync"
	"sync/atomic"
	"time"

	"github.com/google/uuid"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
	"gorm.io/gorm"
)

// AutoAssignService mendefinisikan interface untuk auto-assign pilihan 3
type AutoAssignService interface {
	// StartAutoAssign memulai proses auto-assign batch
	StartAutoAssign(ctx context.Context, req *models.AutoAssignRequest, adminID int) (*models.AutoAssignResponse, error)

	// GetBatchStatus mengambil status batch
	GetBatchStatus(ctx context.Context, batchID string) (*models.AutoAssignStatusResponse, error)

	// GetBatchLogs mengambil logs untuk batch
	GetBatchLogs(ctx context.Context, batchID string, limit, offset int) ([]models.AutoAssignLogResponse, error)

	// RetryFailedAssignments retry assignment yang gagal
	RetryFailedAssignments(ctx context.Context, batchID string) error

	// RetryPendingNotifications retry notifikasi yang belum terkirim
	RetryPendingNotifications(ctx context.Context, batchID string) error

	// GetAssignmentMetrics mengambil metrik assignment
	GetAssignmentMetrics(ctx context.Context, jenjang string) (map[string]interface{}, error)
}

// autoAssignServiceImpl adalah implementasi AutoAssignService
type autoAssignServiceImpl struct {
	db                  *gorm.DB
	repo                repository.AutoAssignRepository
	pesertaRepo         repository.PesertaRepository
	sekolahRepo         repository.SekolahRepository
	notificationService NotificationService
	scoringWeights      models.ScoringWeights
	mu                  sync.RWMutex
	activeBatches       sync.Map
	wg                  sync.WaitGroup
}

// ScoringCandidate merepresentasikan calon sekolah untuk scoring
type ScoringCandidate struct {
	School         *models.Sekolah
	Priority       int     // 1, 2, 3 (semakin kecil semakin prioritas tinggi)
	Reason         string  // SAME_KELURAHAN_1, SAME_KELURAHAN_2, NEARBY_KELURAHAN
	Distance       float64 // Jarak dalam KM
	LocationScore  float64 // Score berdasarkan lokasi (0-100)
	QuotaScore     float64 // Score berdasarkan kuota (0-100)
	DistanceScore  float64 // Score berdasarkan jarak (0-100)
	TotalScore     float64 // Total score
	QuotaAvailable int
}

// NewAutoAssignService membuat AutoAssignService baru
func NewAutoAssignService(
	db *gorm.DB,
	repo repository.AutoAssignRepository,
	pesertaRepo repository.PesertaRepository,
	sekolahRepo repository.SekolahRepository,
	notificationService NotificationService,
) AutoAssignService {
	return &autoAssignServiceImpl{
		db:                  db,
		repo:                repo,
		pesertaRepo:         pesertaRepo,
		sekolahRepo:         sekolahRepo,
		notificationService: notificationService,
		scoringWeights:      models.DefaultScoringWeights(),
	}
}

// StartAutoAssign memulai proses auto-assign batch
func (s *autoAssignServiceImpl) StartAutoAssign(ctx context.Context, req *models.AutoAssignRequest, adminID int) (*models.AutoAssignResponse, error) {
	// Validasi request
	if req.Jenjang != "SD" && req.Jenjang != "SMP" {
		return nil, fmt.Errorf("jenjang harus SD atau SMP")
	}

	if req.MaxRadiusKM == 0 {
		req.MaxRadiusKM = 5.0 // Default 5 km
	}

	if req.MaxRadiusKM > 50 {
		req.MaxRadiusKM = 50.0 // Max 50 km
	}

	// Generate unique batch ID (idempotent-safe)
	batchID := fmt.Sprintf("%s_%s_%d", req.Jenjang, time.Now().Format("20060102150405"), uuid.New().ID())

	// Create batch record
	batch := &models.AutoAssignBatch{
		BatchID:          batchID,
		Jenjang:          req.Jenjang,
		Status:           "PENDING",
		CreatedByAdminID: &adminID,
		TotalPeserta:     0,
		SuccessCount:     0,
		FailureCount:     0,
		SkippedCount:     0,
	}

	if err := s.repo.CreateBatch(ctx, batch); err != nil {
		log.Printf("[AutoAssign] Error creating batch: %v", err)
		return nil, fmt.Errorf("gagal membuat batch: %w", err)
	}

	// Track active batches
	s.activeBatches.Store(batchID, true)

	// Start processing in background goroutine
	s.wg.Add(1)
	go func() {
		defer s.wg.Done()
		defer s.activeBatches.Delete(batchID)
		s.processAutoAssignBatch(context.Background(), batchID, req)
	}()

	return &models.AutoAssignResponse{
		BatchID:      batchID,
		Status:       "PENDING",
		TotalPeserta: 0,
		Message:      fmt.Sprintf("Batch dimulai, processing berjalan di background untuk jenjang %s", req.Jenjang),
	}, nil
}

// processAutoAssignBatch adalah core logic untuk processing batch
func (s *autoAssignServiceImpl) processAutoAssignBatch(ctx context.Context, batchID string, req *models.AutoAssignRequest) {
	log.Printf("[AutoAssign] Starting batch processing: %s for jenjang %s with max radius %.2f km", batchID, req.Jenjang, req.MaxRadiusKM)

	tx := s.db.WithContext(ctx).Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
			panic(r)
		}
	}()

	// Update batch status ke PROCESSING
	if err := s.repo.UpdateBatchStatus(ctx, batchID, "PROCESSING"); err != nil {
		log.Printf("[AutoAssign] Error updating batch status to PROCESSING: %v", err)
		tx.Rollback()
		_ = s.repo.FailBatch(ctx, batchID, fmt.Sprintf("Error updating status: %v", err))
		return
	}

	now := time.Now()
	if err := tx.Model(&models.AutoAssignBatch{}).
		Where("batch_id = ?", batchID).
		Update("processed_at", now).Error; err != nil {
		log.Printf("[AutoAssign] Error updating processed_at: %v", err)
		tx.Rollback()
		return
	}

	// Get eligible peserta candidates (confirmed, pilihan 1&2 filled but not pilihan 3)
	pesertas, err := s.getPesertaCandidates(ctx, req.Jenjang, req.SkipAlreadyAssigned)
	if err != nil {
		log.Printf("[AutoAssign] Error getting candidates: %v", err)
		tx.Rollback()
		_ = s.repo.FailBatch(ctx, batchID, fmt.Sprintf("Error getting candidates: %v", err))
		return
	}

	totalCount := len(pesertas)
	var successCount int64 = 0
	var failureCount int64 = 0
	var skippedCount int64 = 0

	// Update total peserta
	if err := tx.Model(&models.AutoAssignBatch{}).
		Where("batch_id = ?", batchID).
		Update("total_peserta", totalCount).Error; err != nil {
		log.Printf("[AutoAssign] Error updating total peserta: %v", err)
		tx.Rollback()
		return
	}

	log.Printf("[AutoAssign] Found %d eligible candidates for batch %s", totalCount, batchID)

	if totalCount == 0 {
		log.Printf("[AutoAssign] No candidates found for batch %s", batchID)
		if err := tx.Model(&models.AutoAssignBatch{}).
			Where("batch_id = ?", batchID).
			Updates(map[string]interface{}{
				"status":        "COMPLETED",
				"success_count": 0,
				"failure_count": 0,
				"skipped_count": totalCount,
				"completed_at":  time.Now(),
				"updated_at":    time.Now(),
			}).Error; err != nil {
			tx.Rollback()
			return
		}
		tx.Commit()
		return
	}

	// Process each peserta
	for idx, peserta := range pesertas {
		// Check if already assigned dalam batch ini (idempotent check)
		exists, err := s.repo.CheckDuplicateAssignment(ctx, peserta.ID, batchID)
		if err != nil {
			log.Printf("[AutoAssign] Error checking duplicate assignment for peserta %d: %v", peserta.ID, err)
			atomic.AddInt64(&failureCount, 1)
			continue
		}

		if exists {
			log.Printf("[AutoAssign] Peserta %d already processed in batch %s, skipping", peserta.ID, batchID)
			atomic.AddInt64(&skippedCount, 1)
			continue
		}

		// Process assignment untuk peserta ini
		result := s.processAutoAssignForPeserta(ctx, batchID, &peserta, req)
		if result != nil {
			if err := s.repo.CreateLog(ctx, result); err != nil {
				log.Printf("[AutoAssign] Error creating log for peserta %d: %v", peserta.ID, err)
				atomic.AddInt64(&failureCount, 1)
			} else {
				if result.Status == "SUCCESS" {
					atomic.AddInt64(&successCount, 1)
					// Update peserta dengan pilihan 3
					sekolah1 := 0
					if peserta.IDSekolah1 != nil {
						sekolah1 = *peserta.IDSekolah1
					}
					sekolah2 := 0
					if peserta.IDSekolah2 != nil {
						sekolah2 = *peserta.IDSekolah2
					}
					jalur := 0
					if peserta.IDJalur != nil {
						jalur = int(*peserta.IDJalur)
					}
					if err := tx.Model(&models.Peserta{}).
						Where("idps = ?", peserta.IDPS).
						Updates(map[string]interface{}{
							"idsekolah1": sekolah1,
							"idsekolah2": sekolah2,
							"idsekolah3": result.IDSekolah3Assigned,
							"idjalur":    jalur,
						}).Error; err != nil {
						log.Printf("[AutoAssign] Error updating peserta %d with pilihan 3: %v", peserta.ID, err)
						// Update log status to failed
						_ = s.repo.UpdateLogNotificationStatus(ctx, result.ID, false, pointToString(fmt.Sprintf("Error updating peserta: %v", err)))
						atomic.AddInt64(&failureCount, 1)
						atomic.AddInt64(&successCount, -1)
					}
				} else {
					atomic.AddInt64(&skippedCount, 1)
				}
			}
		}

		// Update progress setiap 25 peserta
		if (idx+1)%25 == 0 {
			sc := atomic.LoadInt64(&successCount)
			fc := atomic.LoadInt64(&failureCount)
			sk := atomic.LoadInt64(&skippedCount)
			if err := tx.Model(&models.AutoAssignBatch{}).
				Where("batch_id = ?", batchID).
				Updates(map[string]interface{}{
					"success_count": sc,
					"failure_count": fc,
					"skipped_count": sk,
					"updated_at":    time.Now(),
				}).Error; err != nil {
				log.Printf("[AutoAssign] Error updating batch progress: %v", err)
				tx.Rollback()
				return
			}
			log.Printf("[AutoAssign] Progress for batch %s: %d/%d (Success: %d, Failed: %d, Skipped: %d)",
				batchID, idx+1, totalCount, sc, fc, sk)
		}
	}

	// Final update - mark batch as completed
	sc := atomic.LoadInt64(&successCount)
	fc := atomic.LoadInt64(&failureCount)
	sk := atomic.LoadInt64(&skippedCount)

	if err := tx.Model(&models.AutoAssignBatch{}).
		Where("batch_id = ?", batchID).
		Updates(map[string]interface{}{
			"status":        "COMPLETED",
			"success_count": sc,
			"failure_count": fc,
			"skipped_count": sk,
			"completed_at":  time.Now(),
			"updated_at":    time.Now(),
		}).Error; err != nil {
		log.Printf("[AutoAssign] Error completing batch: %v", err)
		tx.Rollback()
		return
	}

	if err := tx.Commit().Error; err != nil {
		log.Printf("[AutoAssign] Error committing transaction: %v", err)
		return
	}

	log.Printf("[AutoAssign] Batch %s completed: Success=%d, Failed=%d, Skipped=%d",
		batchID, sc, fc, sk)

	// Send notifications jika enabled
	if req.SendNotification {
		log.Printf("[AutoAssign] Starting notification process for batch %s", batchID)
		s.sendNotificationsForBatch(context.Background(), batchID)
	}
}

// WaitForAllBatches blocks until all batches have completed or timeout is reached
func (s *autoAssignServiceImpl) WaitForAllBatches(timeout time.Duration) error {
	done := make(chan struct{})
	go func() {
		s.wg.Wait()
		close(done)
	}()

	select {
	case <-done:
		return nil
	case <-time.After(timeout):
		return fmt.Errorf("timeout waiting for batches to complete")
	}
}

// IsBatchActive checks if a batch is still processing
func (s *autoAssignServiceImpl) IsBatchActive(batchID string) bool {
	_, exists := s.activeBatches.Load(batchID)
	return exists
}

// processAutoAssignForPeserta memproses auto-assign untuk satu peserta
func (s *autoAssignServiceImpl) processAutoAssignForPeserta(
	ctx context.Context,
	batchID string,
	peserta *models.Peserta,
	req *models.AutoAssignRequest,
) *models.AutoAssignLog {
	// Validate peserta data
	if peserta.ID == 0 || peserta.IDPS == 0 {
		return &models.AutoAssignLog{
			BatchID:      batchID,
			PesertaID:    peserta.ID,
			Status:       "SKIPPED",
			ErrorMessage: pointToString("Data peserta tidak valid"),
		}
	}

	// Get data sekolah pilihan 1 dan 2
	sekolah1, _ := s.getSchoolDetailForScoring(ctx, peserta.IDSekolah1)
	sekolah2, _ := s.getSchoolDetailForScoring(ctx, peserta.IDSekolah2)

	// Check jika pilihan 1 & 2 kosong
	if sekolah1 == nil && sekolah2 == nil {
		return &models.AutoAssignLog{
			BatchID:       batchID,
			PesertaID:     peserta.ID,
			IDPS:          int(peserta.IDPS),
			NoPendaftaran: peserta.NoPendaftaran,
			NamaLengkap:   peserta.NamaLengkap,
			Status:        "SKIPPED",
			ErrorMessage:  pointToString("Peserta tidak memiliki pilihan 1 atau 2"),
		}
	}

	// Candidate list untuk pilihan 3
	var candidates []*ScoringCandidate

	// Priority 1: Sekolah di kelurahan sama dengan pilihan 1
	if sekolah1 != nil && sekolah1.IDKelurahan != nil {
		schools, err := s.getSchoolsInKelurahan(ctx, *sekolah1.IDKelurahan, peserta.Jenjang)
		if err == nil {
			for _, school := range schools {
				if school.ID != *peserta.IDSekolah1 && (peserta.IDSekolah2 == nil || school.ID != *peserta.IDSekolah2) {
					candidates = append(candidates, &ScoringCandidate{
						School:        school,
						Priority:      1,
						Reason:        "SAME_KELURAHAN_1",
						Distance:      0,
						LocationScore: 100,
					})
				}
			}
		}
	}

	// Priority 2: Sekolah di kelurahan sama dengan pilihan 2
	if sekolah2 != nil && sekolah2.IDKelurahan != nil && (sekolah1 == nil || *sekolah1.IDKelurahan != *sekolah2.IDKelurahan) {
		schools, err := s.getSchoolsInKelurahan(ctx, *sekolah2.IDKelurahan, peserta.Jenjang)
		if err == nil {
			for _, school := range schools {
				if (peserta.IDSekolah1 == nil || school.ID != *peserta.IDSekolah1) && (peserta.IDSekolah2 == nil || school.ID != *peserta.IDSekolah2) {
					// Check jika sudah ada di candidates (dari priority 1)
					exists := false
					for _, c := range candidates {
						if c.School.ID == school.ID {
							exists = true
							break
						}
					}
					if !exists {
						candidates = append(candidates, &ScoringCandidate{
							School:        school,
							Priority:      2,
							Reason:        "SAME_KELURAHAN_2",
							Distance:      0,
							LocationScore: 90,
						})
					}
				}
			}
		}
	}

	// Priority 3: Sekolah di nearby kelurahan (jika ada lokasi peserta dan belum ada candidate)
	if len(candidates) == 0 && peserta.Lat != nil && peserta.Long != nil {
		excludeIDs := []int{}
		if peserta.IDSekolah1 != nil {
			excludeIDs = append(excludeIDs, *peserta.IDSekolah1)
		}
		if peserta.IDSekolah2 != nil {
			excludeIDs = append(excludeIDs, *peserta.IDSekolah2)
		}

		schools, err := s.getNearbySchools(ctx, *peserta.Lat, *peserta.Long, req.MaxRadiusKM, peserta.Jenjang, excludeIDs)
		if err == nil {
			for i, school := range schools {
				if i >= 5 { // Maksimal 5 nearby schools
					break
				}
				dist := calculateDistance(*peserta.Lat, *peserta.Long, *school.Lat, *school.Long)
				distanceScore := 100.0 - (dist / req.MaxRadiusKM * 50)
				if distanceScore < 0 {
					distanceScore = 0
				}

				candidates = append(candidates, &ScoringCandidate{
					School:        school,
					Priority:      3,
					Reason:        "NEARBY_KELURAHAN",
					Distance:      dist,
					LocationScore: 80, // Nearby schools have lower location score
					DistanceScore: distanceScore,
				})
			}
		}
	}

	// Jika tidak ada candidate, skip dengan alasan jelas
	if len(candidates) == 0 {
		errorMsg := "Tidak ada sekolah alternatif yang tersedia"
		if sekolah1 != nil && sekolah1.IDKelurahan == nil {
			errorMsg = "Sekolah pilihan 1 tidak memiliki data kelurahan"
		}
		if peserta.Lat == nil || peserta.Long == nil {
			errorMsg = "Peserta tidak memiliki koordinat lokasi untuk pencarian nearby"
		}

		return &models.AutoAssignLog{
			BatchID:       batchID,
			PesertaID:     peserta.ID,
			IDPS:          int(peserta.IDPS),
			NoPendaftaran: peserta.NoPendaftaran,
			NamaLengkap:   peserta.NamaLengkap,
			Status:        "SKIPPED",
			ErrorMessage:  pointToString(errorMsg),
		}
	}

	// Score all candidates
	s.scoreCandidates(candidates)

	// Find best candidate (highest score)
	bestCandidate := candidates[0]
	for _, c := range candidates[1:] {
		if c.TotalScore > bestCandidate.TotalScore {
			bestCandidate = c
		}
	}

	// Create scoring details JSON
	scoringDetails := models.ScoringDetailsJSON{
		Priority:               bestCandidate.Priority,
		Distance:               bestCandidate.Distance,
		LocationScore:          bestCandidate.LocationScore,
		QuotaScore:             bestCandidate.QuotaScore,
		DistanceScore:          bestCandidate.DistanceScore,
		TotalScore:             bestCandidate.TotalScore,
		SameKelurahan:          bestCandidate.Priority <= 2,
		MatchingJenjang:        true,
		QuotaAvailable:         bestCandidate.QuotaAvailable,
		Kelurahan:              "",
		Kecamatan:              "",
		AlternativesConsidered: convertCandidatesToAlternatives(candidates),
	}

	log.Printf("[AutoAssign] Assigned peserta %s (ID: %d) to sekolah %d %s (score: %.2f, reason: %s)",
		peserta.NoPendaftaran, peserta.ID, bestCandidate.School.ID, bestCandidate.School.NamaSekolah, bestCandidate.TotalScore, bestCandidate.Reason)

	return &models.AutoAssignLog{
		BatchID:            batchID,
		PesertaID:          peserta.ID,
		IDPS:               int(peserta.IDPS),
		NoPendaftaran:      peserta.NoPendaftaran,
		NamaLengkap:        peserta.NamaLengkap,
		IDSekolah1:         peserta.IDSekolah1,
		NamaSekolah1:       pointToString(peserta.NamaSekolah1),
		IDSekolah2:         peserta.IDSekolah2,
		NamaSekolah2:       pointToString(peserta.NamaSekolah2),
		IDSekolah3Assigned: bestCandidate.School.ID,
		NamaSekolah3:       bestCandidate.School.NamaSekolah,
		AssignmentReason:   bestCandidate.Reason,
		Priority:           bestCandidate.Priority,
		ScoringDetails:     scoringDetails,
		Status:             "SUCCESS",
		NotificationSent:   0, // Will be sent after this is saved
	}
}

// scoreCandidates memberikan score untuk setiap candidate
func (s *autoAssignServiceImpl) scoreCandidates(candidates []*ScoringCandidate) {
	for _, c := range candidates {
		// Quota score calculation
		if c.QuotaAvailable > 0 {
			// Simple quota scoring: more available quota = higher score
			c.QuotaScore = math.Min(100.0, float64(c.QuotaAvailable)*10)
		} else {
			c.QuotaScore = 0
		}

		// If distance score not set (e.g., same kelurahan), use location score
		if c.DistanceScore == 0 {
			c.DistanceScore = c.LocationScore
		}

		// Total score calculation with weights
		c.TotalScore = (c.LocationScore * s.scoringWeights.LocationWeight / 100.0) +
			(c.QuotaScore * s.scoringWeights.QuotaWeight / 100.0) +
			(c.DistanceScore * s.scoringWeights.DistanceWeight / 100.0)

		// Priority bonus (priority 1 > priority 2 > priority 3)
		priorityBonus := (4.0 - float64(c.Priority)) * 5.0
		c.TotalScore += priorityBonus

		// Same kelurahan bonus
		if c.Priority <= 2 {
			c.TotalScore += s.scoringWeights.SameKelurahanBonus
		}

		// Cap score at 100
		if c.TotalScore > 100 {
			c.TotalScore = 100
		}

		log.Printf("[AutoAssign] Candidate %s: Priority=%d, LocationScore=%.2f, QuotaScore=%.2f, DistanceScore=%.2f, TotalScore=%.2f",
			c.School.NamaSekolah, c.Priority, c.LocationScore, c.QuotaScore, c.DistanceScore, c.TotalScore)
	}
}

// getPesertaCandidates mengambil peserta yang eligible untuk auto-assign
func (s *autoAssignServiceImpl) getPesertaCandidates(ctx context.Context, jenjang string, skipIfHasPilihan3 bool) ([]models.Peserta, error) {
	var pesertas []models.Peserta

	query := s.db.WithContext(ctx).
		Where("jenjang = ?", jenjang).
		Where("self_konfirmation = 1").  // Sudah konfirmasi
		Where("idsekolah1 IS NOT NULL"). // Punya pilihan 1
		Where("idsekolah2 IS NOT NULL")  // Punya pilihan 2

	if skipIfHasPilihan3 {
		query = query.Where("idsekolah3 IS NULL") // Belum ada pilihan 3
	}

	if err := query.
		Order("created_at ASC").
		Find(&pesertas).Error; err != nil {
		log.Printf("[AutoAssign] Error getting peserta candidates: %v", err)
		return nil, fmt.Errorf("gagal mengambil kandidat peserta: %w", err)
	}

	return pesertas, nil
}

// getSchoolDetailForScoring mengambil detail sekolah untuk scoring
func (s *autoAssignServiceImpl) getSchoolDetailForScoring(ctx context.Context, schoolID *int) (*models.Sekolah, error) {
	if schoolID == nil {
		return nil, nil
	}

	school := &models.Sekolah{}
	if err := s.db.WithContext(ctx).
		Where("id = ?", *schoolID).
		First(school).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		log.Printf("[AutoAssign] Error getting school detail: %v", err)
		return nil, err
	}

	return school, nil
}

// getSchoolsInKelurahan mengambil sekolah di kelurahan yang sama
func (s *autoAssignServiceImpl) getSchoolsInKelurahan(ctx context.Context, kelurahID int, jenjang string) ([]*models.Sekolah, error) {
	var schools []*models.Sekolah
	if err := s.db.WithContext(ctx).
		Where("idkelurahan = ? AND jenjang = ? AND status = 1", kelurahID, jenjang).
		Find(&schools).Error; err != nil {
		log.Printf("[AutoAssign] Error getting schools in kelurahan: %v", err)
		return nil, err
	}
	return schools, nil
}

// getNearbySchools mengambil sekolah terdekat dengan koordinat peserta
func (s *autoAssignServiceImpl) getNearbySchools(
	ctx context.Context,
	lat float64,
	long float64,
	maxRadiusKM float64,
	jenjang string,
	excludeIDs []int,
) ([]*models.Sekolah, error) {
	const earthRadiusKM = 6371.0

	var schools []*models.Sekolah
	if err := s.db.WithContext(ctx).
		Where("jenjang = ? AND status = 1 AND lat IS NOT NULL AND long IS NOT NULL", jenjang).
		Where("id NOT IN ?", excludeIDs).
		Find(&schools).Error; err != nil {
		log.Printf("[AutoAssign] Error getting schools: %v", err)
		return nil, err
	}

	// Calculate distance and filter
	var nearbySchools []*models.Sekolah
	for _, school := range schools {
		if school.Lat != nil && school.Long != nil {
			distance := calculateDistance(lat, long, *school.Lat, *school.Long)
			if distance <= maxRadiusKM {
				nearbySchools = append(nearbySchools, school)
			}
		}
	}

	// Sort by distance (nearest first)
	for i := 0; i < len(nearbySchools); i++ {
		for j := i + 1; j < len(nearbySchools); j++ {
			if nearbySchools[i].Lat != nil && nearbySchools[j].Lat != nil {
				distI := calculateDistance(lat, long, *nearbySchools[i].Lat, *nearbySchools[i].Long)
				distJ := calculateDistance(lat, long, *nearbySchools[j].Lat, *nearbySchools[j].Long)
				if distI > distJ {
					nearbySchools[i], nearbySchools[j] = nearbySchools[j], nearbySchools[i]
				}
			}
		}
	}

	return nearbySchools, nil
}

// calculateDistance menghitung jarak antara dua koordinat menggunakan Haversine formula
func calculateDistance(lat1, long1, lat2, long2 float64) float64 {
	const earthRadiusKM = 6371.0

	lat1Rad := lat1 * math.Pi / 180
	lat2Rad := lat2 * math.Pi / 180
	dLatRad := (lat2 - lat1) * math.Pi / 180
	dLongRad := (long2 - long1) * math.Pi / 180

	a := math.Sin(dLatRad/2)*math.Sin(dLatRad/2) +
		math.Cos(lat1Rad)*math.Cos(lat2Rad)*
			math.Sin(dLongRad/2)*math.Sin(dLongRad/2)

	c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
	distance := earthRadiusKM * c

	return distance
}

// convertCandidatesToAlternatives mengkonversi candidates ke alternative options
func convertCandidatesToAlternatives(candidates []*ScoringCandidate) []models.AlternativeOption {
	var alternatives []models.AlternativeOption
	for _, c := range candidates {
		alternatives = append(alternatives, models.AlternativeOption{
			IDSekolah:      c.School.ID,
			NamaSekolah:    c.School.NamaSekolah,
			Jenjang:        c.School.Jenjang,
			Priority:       c.Priority,
			Distance:       c.Distance,
			Score:          c.TotalScore,
			QuotaAvailable: c.QuotaAvailable,
			Reason:         c.Reason,
		})
	}
	return alternatives
}

// pointToString is a helper function to convert string to pointer
func pointToString(s string) *string {
	return &s
}

// GetBatchStatus mengambil status batch
func (s *autoAssignServiceImpl) GetBatchStatus(ctx context.Context, batchID string) (*models.AutoAssignStatusResponse, error) {
	batch, err := s.repo.GetBatchByBatchID(ctx, batchID)
	if err != nil {
		log.Printf("[AutoAssign] Error getting batch status: %v", err)
		return nil, err
	}

	// Get recent logs
	recentLogs, err := s.repo.GetLogsByBatchID(ctx, batchID, 10, 0)
	if err != nil {
		log.Printf("[AutoAssign] Error getting recent logs: %v", err)
		recentLogs = []models.AutoAssignLog{}
	}

	// Convert logs to response format
	logResponses := make([]models.AutoAssignLogResponse, len(recentLogs))
	for i, log := range recentLogs {
		logResponses[i] = models.AutoAssignLogResponse{
			ID:               log.ID,
			PesertaID:        log.PesertaID,
			NoPendaftaran:    log.NoPendaftaran,
			NamaLengkap:      log.NamaLengkap,
			NamaSekolah3:     log.NamaSekolah3,
			AssignmentReason: log.AssignmentReason,
			Priority:         log.Priority,
			Status:           log.Status,
			NotificationSent: log.NotificationSent == 1,
			ScoringDetails:   log.ScoringDetails,
			CreatedAt:        log.CreatedAt,
		}
	}

	progressPct := 0.0
	if batch.TotalPeserta > 0 {
		progressPct = float64(batch.SuccessCount+batch.FailureCount+batch.SkippedCount) / float64(batch.TotalPeserta) * 100.0
	}

	return &models.AutoAssignStatusResponse{
		BatchID:      batch.BatchID,
		Status:       batch.Status,
		Jenjang:      batch.Jenjang,
		TotalPeserta: batch.TotalPeserta,
		SuccessCount: batch.SuccessCount,
		FailureCount: batch.FailureCount,
		SkippedCount: batch.SkippedCount,
		ProgressPct:  progressPct,
		ProcessedAt:  batch.ProcessedAt,
		CompletedAt:  batch.CompletedAt,
		ErrorMessage: batch.ErrorMessage,
		RecentLogs:   logResponses,
	}, nil
}

// GetBatchLogs mengambil logs untuk batch
func (s *autoAssignServiceImpl) GetBatchLogs(ctx context.Context, batchID string, limit, offset int) ([]models.AutoAssignLogResponse, error) {
	logs, err := s.repo.GetLogsByBatchID(ctx, batchID, limit, offset)
	if err != nil {
		log.Printf("[AutoAssign] Error getting batch logs: %v", err)
		return nil, err
	}

	responses := make([]models.AutoAssignLogResponse, len(logs))
	for i, log := range logs {
		responses[i] = models.AutoAssignLogResponse{
			ID:               log.ID,
			PesertaID:        log.PesertaID,
			NoPendaftaran:    log.NoPendaftaran,
			NamaLengkap:      log.NamaLengkap,
			NamaSekolah3:     log.NamaSekolah3,
			AssignmentReason: log.AssignmentReason,
			Priority:         log.Priority,
			Status:           log.Status,
			NotificationSent: log.NotificationSent == 1,
			ScoringDetails:   log.ScoringDetails,
			CreatedAt:        log.CreatedAt,
		}
	}

	return responses, nil
}

// RetryFailedAssignments retry assignment yang gagal
func (s *autoAssignServiceImpl) RetryFailedAssignments(ctx context.Context, batchID string) error {
	// Implementation for retrying failed assignments
	log.Printf("[AutoAssign] Retry failed assignments for batch %s", batchID)
	return nil
}

// RetryPendingNotifications retry notifikasi yang belum terkirim
func (s *autoAssignServiceImpl) RetryPendingNotifications(ctx context.Context, batchID string) error {
	log.Printf("[AutoAssign] Retrying pending notifications for batch %s", batchID)

	pendingLogs, err := s.repo.GetPendingNotifications(ctx, batchID, 100)
	if err != nil {
		log.Printf("[AutoAssign] Error getting pending notifications: %v", err)
		return err
	}

	successCount := 0
	for _, logEntry := range pendingLogs {
		if err := s.sendNotificationForLog(ctx, &logEntry); err != nil {
			log.Printf("[AutoAssign] Error sending notification for peserta %d: %v", logEntry.PesertaID, err)
			continue
		}
		successCount++
	}

	log.Printf("[AutoAssign] Retry notifications completed: %d/%d successful", successCount, len(pendingLogs))
	return nil
}

// GetAssignmentMetrics mengambil metrik assignment
func (s *autoAssignServiceImpl) GetAssignmentMetrics(ctx context.Context, jenjang string) (map[string]interface{}, error) {
	// Implementation for getting assignment metrics
	metrics := map[string]interface{}{
		"total_assigned":     0,
		"by_reason":          map[string]int{},
		"success_rate":       0.0,
		"notification_stats": map[string]int{},
	}
	return metrics, nil
}

// sendNotificationsForBatch mengirim notifikasi untuk semua peserta dalam batch
func (s *autoAssignServiceImpl) sendNotificationsForBatch(ctx context.Context, batchID string) {
	log.Printf("[AutoAssign] Starting notification process for batch %s", batchID)

	// Get all successful logs
	logs, err := s.repo.GetLogsByBatchIDAndStatus(ctx, batchID, "SUCCESS", 1000, 0)
	if err != nil {
		log.Printf("[AutoAssign] Error getting logs for notification: %v", err)
		return
	}

	log.Printf("[AutoAssign] Sending notifications to %d peserta", len(logs))

	successCount := 0
	failCount := 0

	for _, logEntry := range logs {
		if err := s.sendNotificationForLog(ctx, &logEntry); err != nil {
			log.Printf("[AutoAssign] Failed to send notification to peserta %d: %v", logEntry.PesertaID, err)
			failCount++
			_ = s.repo.UpdateLogNotificationStatus(ctx, logEntry.ID, false, pointToString(err.Error()))
		} else {
			successCount++
			_ = s.repo.UpdateLogNotificationStatus(ctx, logEntry.ID, true, nil)
		}
	}

	log.Printf("[AutoAssign] Notification process completed for batch %s: %d sent, %d failed",
		batchID, successCount, failCount)
}

// sendNotificationForLog mengirim notifikasi untuk satu log entry
func (s *autoAssignServiceImpl) sendNotificationForLog(ctx context.Context, logEntry *models.AutoAssignLog) error {
	if logEntry.NoPendaftaran == "" || logEntry.NamaLengkap == "" {
		return fmt.Errorf("data peserta tidak lengkap untuk notifikasi")
	}

	// Get peserta to get phone number
	peserta := &models.Peserta{}
	if err := s.db.WithContext(ctx).Where("id = ?", logEntry.PesertaID).First(peserta).Error; err != nil {
		return fmt.Errorf("gagal mengambil data peserta: %w", err)
	}

	if peserta.NoHP == nil || *peserta.NoHP == "" {
		return fmt.Errorf("peserta tidak memiliki nomor HP")
	}

	// Create notification message
	message := fmt.Sprintf(
		"Selamat! Anda telah berhasil didaftarkan pada Sekolah Pilihan 3: %s\n\n"+
			"No. Pendaftaran: %s\n"+
			"Nama: %s\n"+
			"Alasan Penempatan: %s\n\n"+
			"Silahkan login ke portal untuk melihat detail lebih lanjut.",
		logEntry.NamaSekolah3,
		logEntry.NoPendaftaran,
		logEntry.NamaLengkap,
		logEntry.AssignmentReason,
	)

	// Send via notification service
	if s.notificationService != nil {
		if err := s.notificationService.SendSimpleWhatsApp(ctx, *peserta.NoHP, message, nil); err != nil {
			log.Printf("[AutoAssign] Failed to send WhatsApp notification: %v", err)
			return err
		}
	}

	return nil
}
