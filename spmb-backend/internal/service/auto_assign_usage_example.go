package service

import (
	"context"
	"fmt"
	"log"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
	"gorm.io/gorm"
)

// This file provides usage examples and integration patterns for the AutoAssignService
// These are NOT meant to be executed directly, but serve as documentation and reference

// ============================================================================
// EXAMPLE 1: Initialize AutoAssignService
// ============================================================================

func ExampleInitializeAutoAssignService(
	db *gorm.DB,
	autoAssignRepo repository.AutoAssignRepository,
	pesertaRepo repository.PesertaRepository,
	sekolahRepo repository.SekolahRepository,
	notificationService NotificationService,
) AutoAssignService {
	// Create a new AutoAssignService instance
	service := NewAutoAssignService(
		db,
		autoAssignRepo,
		pesertaRepo,
		sekolahRepo,
		notificationService,
	)

	return service
}

// ============================================================================
// EXAMPLE 2: Start Auto-Assign Batch (Minimal)
// ============================================================================

func ExampleStartAutoAssignMinimal(ctx context.Context, service AutoAssignService) error {
	request := &models.AutoAssignRequest{
		Jenjang: "SD",
	}

	adminID := 1 // From authenticated context

	response, err := service.StartAutoAssign(ctx, request, adminID)
	if err != nil {
		log.Printf("Error starting auto-assign: %v", err)
		return err
	}

	log.Printf("Batch started: %s", response.BatchID)
	log.Printf("Status: %s", response.Status)
	log.Printf("Message: %s", response.Message)

	return nil
}

// ============================================================================
// EXAMPLE 3: Start Auto-Assign Batch (Full Configuration)
// ============================================================================

func ExampleStartAutoAssignFull(ctx context.Context, service AutoAssignService) error {
	request := &models.AutoAssignRequest{
		Jenjang:             "SMP",
		SendNotification:    true, // Send WhatsApp notifications after assignment
		MaxRadiusKM:         10.0, // Search within 10km for nearby schools
		SkipAlreadyAssigned: true, // Don't re-assign if already has choice 3
		CheckQuotaFullOnly:  true, // Only assign when choice 1&2 are full
	}

	adminID := 1

	response, err := service.StartAutoAssign(ctx, request, adminID)
	if err != nil {
		return fmt.Errorf("gagal memulai auto-assign: %w", err)
	}

	fmt.Printf("Batch %s berhasil dibuat\n", response.BatchID)
	fmt.Printf("Status: %s\n", response.Status)

	// Batch runs in background, you can check status with GetBatchStatus
	return nil
}

// ============================================================================
// EXAMPLE 4: Monitor Batch Progress
// ============================================================================

func ExampleMonitorBatchProgress(
	ctx context.Context,
	service AutoAssignService,
	batchID string,
) error {
	// Poll batch status periodically
	for i := 0; i < 10; i++ {
		status, err := service.GetBatchStatus(ctx, batchID)
		if err != nil {
			log.Printf("Error getting batch status: %v", err)
			return err
		}

		fmt.Printf("Batch: %s\n", status.BatchID)
		fmt.Printf("Status: %s\n", status.Status)
		fmt.Printf("Progress: %.1f%%\n", status.ProgressPct)
		fmt.Printf("Success: %d, Failed: %d, Skipped: %d\n",
			status.SuccessCount, status.FailureCount, status.SkippedCount)

		// Check if completed
		if status.Status == "COMPLETED" || status.Status == "FAILED" {
			fmt.Printf("Batch selesai dengan status: %s\n", status.Status)
			break
		}

		// Wait before next check (in production, use ticker or websocket)
		// time.Sleep(5 * time.Second)
	}

	return nil
}

// ============================================================================
// EXAMPLE 5: Get and Process Batch Logs
// ============================================================================

func ExampleProcessBatchLogs(
	ctx context.Context,
	service AutoAssignService,
	batchID string,
) error {
	// Get successful assignments
	logs, err := service.GetBatchLogs(ctx, batchID, 50, 0)
	if err != nil {
		return fmt.Errorf("gagal mengambil logs: %w", err)
	}

	successCount := 0
	skippedCount := 0

	for _, log := range logs {
		switch log.Status {
		case "SUCCESS":
			fmt.Printf("✅ %s: Assigned to %s (score: %.2f)\n",
				log.NoPendaftaran,
				log.NamaSekolah3,
				log.ScoringDetails.TotalScore,
			)
			successCount++
		case "SKIPPED":
			fmt.Printf("⏭️  %s: Skipped - %s\n",
				log.NoPendaftaran,
				*log.ErrorMessage,
			)
			skippedCount++
		}
	}

	fmt.Printf("\nTotal Success: %d, Skipped: %d\n", successCount, skippedCount)

	return nil
}

// ============================================================================
// EXAMPLE 6: Handle Assignment Details
// ============================================================================

func ExampleHandleAssignmentDetails(
	ctx context.Context,
	service AutoAssignService,
	batchID string,
) error {
	logs, err := service.GetBatchLogs(ctx, batchID, 1, 0)
	if err != nil || len(logs) == 0 {
		return err
	}

	log := logs[0]
	details := log.ScoringDetails

	fmt.Printf("Peserta: %s\n", log.NamaLengkap)
	fmt.Printf("No. Pendaftaran: %s\n", log.NoPendaftaran)
	fmt.Printf("\nSekolah Pilihan:\n")
	if log.NamaSekolah1 != nil {
		fmt.Printf("1. %s\n", *log.NamaSekolah1)
	} else {
		fmt.Printf("1. -\n")
	}
	if log.NamaSekolah2 != nil {
		fmt.Printf("2. %s\n", *log.NamaSekolah2)
	} else {
		fmt.Printf("2. -\n")
	}
	fmt.Printf("3. %s (AUTO-ASSIGNED)\n", log.NamaSekolah3)

	fmt.Printf("\nAlasan Penempatan: %s\n", log.AssignmentReason)
	fmt.Printf("Prioritas: %d\n", log.Priority)

	fmt.Printf("\nSkor Penempatan:\n")
	fmt.Printf("  Location Score: %.2f\n", details.LocationScore)
	fmt.Printf("  Quota Score: %.2f\n", details.QuotaScore)
	fmt.Printf("  Distance Score: %.2f\n", details.DistanceScore)
	fmt.Printf("  Total Score: %.2f/100\n", details.TotalScore)

	if details.Distance > 0 {
		fmt.Printf("  Jarak dari rumah: %.2f km\n", details.Distance)
	}

	return nil
}

// ============================================================================
// EXAMPLE 7: Retry Failed Assignments
// ============================================================================

func ExampleRetryFailedAssignments(
	ctx context.Context,
	service AutoAssignService,
	batchID string,
) error {
	// Retry any failed assignments
	err := service.RetryFailedAssignments(ctx, batchID)
	if err != nil {
		return fmt.Errorf("gagal retry failed assignments: %w", err)
	}

	log.Printf("Failed assignments retry initiated")
	return nil
}

// ============================================================================
// EXAMPLE 8: Retry Pending Notifications
// ============================================================================

func ExampleRetryPendingNotifications(
	ctx context.Context,
	service AutoAssignService,
	batchID string,
) error {
	// Retry any pending notifications
	err := service.RetryPendingNotifications(ctx, batchID)
	if err != nil {
		return fmt.Errorf("gagal retry pending notifications: %w", err)
	}

	log.Printf("Pending notifications retry initiated")
	return nil
}

// ============================================================================
// EXAMPLE 9: Get Assignment Metrics
// ============================================================================

func ExampleGetAssignmentMetrics(
	ctx context.Context,
	service AutoAssignService,
) error {
	metrics, err := service.GetAssignmentMetrics(ctx, "SD")
	if err != nil {
		return fmt.Errorf("gagal mengambil metrics: %w", err)
	}

	fmt.Printf("Assignment Metrics:\n")
	for key, value := range metrics {
		fmt.Printf("%s: %v\n", key, value)
	}

	return nil
}

// ============================================================================
// EXAMPLE 10: Integration with Handler Layer
// ============================================================================

func ExampleHandlerIntegration(
	ctx context.Context,
	service AutoAssignService,
	request *models.AutoAssignRequest,
	adminID int,
) (map[string]interface{}, error) {
	// This is how it would be called from a handler

	// 1. Validate request
	if request.Jenjang != "SD" && request.Jenjang != "SMP" {
		return nil, fmt.Errorf("jenjang harus 'SD' atau 'SMP'")
	}

	// 2. Set defaults
	if request.MaxRadiusKM <= 0 {
		request.MaxRadiusKM = 5.0
	}
	if request.MaxRadiusKM > 50 {
		request.MaxRadiusKM = 50.0
	}

	// 3. Call service
	response, err := service.StartAutoAssign(ctx, request, adminID)
	if err != nil {
		return nil, err
	}

	// 4. Return response
	return map[string]interface{}{
		"status": true,
		"data":   response,
	}, nil
}

// ============================================================================
// EXAMPLE 11: Batch Monitoring Loop (For API)
// ============================================================================

func ExampleBatchMonitoringLoop(
	ctx context.Context,
	service AutoAssignService,
	batchID string,
) {
	// This demonstrates how to implement a monitoring mechanism
	// In production, this would use channels or websockets

	maxAttempts := 60 // 5 minutes with 5 second intervals
	attempt := 0

	for attempt < maxAttempts {
		select {
		case <-ctx.Done():
			log.Printf("Monitoring cancelled")
			return
		default:
			status, err := service.GetBatchStatus(ctx, batchID)
			if err != nil {
				log.Printf("Error getting status: %v", err)
				attempt++
				continue
			}

			log.Printf("[%d/%d] Status: %s, Progress: %.1f%%, Success: %d, Failed: %d, Skipped: %d",
				attempt+1, maxAttempts,
				status.Status, status.ProgressPct,
				status.SuccessCount, status.FailureCount, status.SkippedCount,
			)

			if status.Status == "COMPLETED" || status.Status == "FAILED" {
				log.Printf("Batch processing finished with status: %s", status.Status)
				return
			}

			// time.Sleep(5 * time.Second)
			attempt++
		}
	}

	log.Printf("Monitoring timeout reached")
}

// ============================================================================
// EXAMPLE 12: Error Handling Patterns
// ============================================================================

func ExampleErrorHandling(
	ctx context.Context,
	service AutoAssignService,
	request *models.AutoAssignRequest,
	adminID int,
) error {
	// Start batch
	response, err := service.StartAutoAssign(ctx, request, adminID)
	if err != nil {
		// Handle different error types
		if err.Error() == "gagal membuat batch" {
			// Retry logic
			log.Printf("Batch creation failed, retrying...")
			// Could retry here
		} else if err.Error() == "jenjang harus SD atau SMP" {
			// Validation error - return 400
			return fmt.Errorf("validation error: %w", err)
		}
		return err
	}

	batchID := response.BatchID

	// Poll for completion
	for i := 0; i < 120; i++ {
		status, err := service.GetBatchStatus(ctx, batchID)
		if err != nil {
			// Handle not found
			if err.Error() == "batch tidak ditemukan" {
				return fmt.Errorf("batch not found: %w", err)
			}
			// Handle other errors
			log.Printf("Error getting status: %v", err)
			continue
		}

		if status.Status == "FAILED" {
			// Batch failed, extract error message
			if status.ErrorMessage != nil {
				return fmt.Errorf("batch failed: %s", *status.ErrorMessage)
			}
			return fmt.Errorf("batch failed for unknown reason")
		}

		if status.Status == "COMPLETED" {
			log.Printf("Batch completed successfully")
			log.Printf("Success: %d, Failed: %d, Skipped: %d",
				status.SuccessCount, status.FailureCount, status.SkippedCount)
			return nil
		}

		// time.Sleep(time.Second)
	}

	return fmt.Errorf("batch monitoring timeout")
}

// ============================================================================
// EXAMPLE 13: Logging Best Practices
// ============================================================================

func ExampleLoggingBestPractices(
	ctx context.Context,
	service AutoAssignService,
	batchID string,
) error {
	// Structured logging for debugging

	log.Printf("[AutoAssign] Starting status check for batch: %s", batchID)

	status, err := service.GetBatchStatus(ctx, batchID)
	if err != nil {
		log.Printf("[AutoAssign] ERROR getting status: %v", err)
		return err
	}

	log.Printf("[AutoAssign] Batch: %s, Status: %s, Progress: %.1f%%",
		status.BatchID, status.Status, status.ProgressPct)

	if status.Status == "COMPLETED" {
		log.Printf("[AutoAssign] Batch completed with results:")
		log.Printf("[AutoAssign]   - Success: %d", status.SuccessCount)
		log.Printf("[AutoAssign]   - Failed: %d", status.FailureCount)
		log.Printf("[AutoAssign]   - Skipped: %d", status.SkippedCount)

		successRate := 0.0
		total := status.SuccessCount + status.FailureCount + status.SkippedCount
		if total > 0 {
			successRate = float64(status.SuccessCount) / float64(total) * 100
		}
		log.Printf("[AutoAssign]   - Success Rate: %.2f%%", successRate)
	}

	return nil
}

// ============================================================================
// EXAMPLE 14: Database Transaction Pattern
// ============================================================================

func ExampleTransactionPattern(
	ctx context.Context,
	db *gorm.DB,
	service AutoAssignService,
) error {
	// If you need to perform auto-assign within a larger transaction

	tx := db.Begin()
	if tx.Error != nil {
		return tx.Error
	}

	// Create batch in transaction
	batch := &models.AutoAssignBatch{
		BatchID: "test_batch",
		Jenjang: "SD",
		Status:  "PENDING",
	}

	if err := tx.Create(batch).Error; err != nil {
		tx.Rollback()
		return err
	}

	// If additional operations were needed, they'd go here
	// For now, service handles its own transactions

	if err := tx.Commit().Error; err != nil {
		return err
	}

	return nil
}

// ============================================================================
// EXAMPLE 15: Monitoring and Dashboard Data
// ============================================================================

func ExampleDashboardData(
	ctx context.Context,
	service AutoAssignService,
) map[string]interface{} {
	// Collect data for admin dashboard

	dashboard := map[string]interface{}{
		"last_updated": nil,
		"stats":        map[string]interface{}{},
	}

	// Get metrics for SD
	metricsSD, _ := service.GetAssignmentMetrics(ctx, "SD")
	dashboard["sd_metrics"] = metricsSD

	// Get metrics for SMP
	metricsSMP, _ := service.GetAssignmentMetrics(ctx, "SMP")
	dashboard["smp_metrics"] = metricsSMP

	return dashboard
}

// ============================================================================
// EXAMPLE 16: Concurrent Batch Processing
// ============================================================================

func ExampleConcurrentBatchProcessing(
	ctx context.Context,
	service AutoAssignService,
) error {
	// Start multiple batches concurrently

	batchIDSD := "batch_sd_001"
	batchIDSMP := "batch_smp_001"

	// Channel for results
	results := make(chan error, 2)

	// Start SD batch
	go func() {
		req := &models.AutoAssignRequest{Jenjang: "SD", SendNotification: true}
		_, err := service.StartAutoAssign(ctx, req, 1)
		results <- err
	}()

	// Start SMP batch
	go func() {
		req := &models.AutoAssignRequest{Jenjang: "SMP", SendNotification: true}
		_, err := service.StartAutoAssign(ctx, req, 1)
		results <- err
	}()

	// Wait for both
	for i := 0; i < 2; i++ {
		if err := <-results; err != nil {
			log.Printf("Batch error: %v", err)
		}
	}

	log.Printf("Batches %s and %s started", batchIDSD, batchIDSMP)
	return nil
}

// ============================================================================
// NOTES FOR DEVELOPERS
// ============================================================================

/*
INTEGRATION CHECKLIST:

1. ✅ Initialize service in main.go or dependency injection container
   - Ensure all repositories are provided
   - Ensure notification service is available

2. ✅ Register handler in routes
   - Use middleware for auth (admin/dinas/superadmin)
   - Set up proper error handling

3. ✅ Database setup
   - Ensure tr_auto_assign_batch table exists
   - Ensure tr_auto_assign_log table exists
   - Create indexes for performance

4. ✅ WhatsApp integration
   - Ensure WhatsApp service is initialized
   - Test notification sending
   - Set up notification templates

5. ✅ Monitoring & logging
   - Set up proper logging infrastructure
   - Create dashboard for batch monitoring
   - Set up alerts for failures

6. ✅ Performance tuning
   - Profile database queries
   - Monitor memory usage during batch processing
   - Adjust chunk sizes based on performance

7. ✅ Testing
   - Unit test scoring algorithm
   - Integration test with database
   - Load test with many candidates
   - Test error scenarios

KEY PATTERNS:

- IDEMPOTENT: Duplicate requests return same result (batch already exists)
- ASYNC: Batch processing runs in background (use goroutine)
- MONITORED: Status can be checked via API during processing
- RECOVERABLE: Failed notifications can be retried
- TRANSACTIONAL: Each assignment is logged for audit trail

COMMON ISSUES & SOLUTIONS:

Issue: Batch stuck in PROCESSING
- Check if goroutine is running
- Check database connection
- Check memory availability

Issue: Low success rate
- Verify location data quality
- Check school kelurahan assignments
- Review scoring weights
- Check quota availability

Issue: Notifications not sent
- Verify WhatsApp service status
- Check peserta phone numbers
- Retry with retry-notifications endpoint
- Check notification service logs

*/
