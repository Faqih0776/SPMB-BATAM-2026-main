package ai

import (
	"context"
	"fmt"
	"log"
	"sync"
	"time"
)

// VerificationMetrics tracks metrics for a single verification
type VerificationMetrics struct {
	ID                    string
	Timestamp             time.Time
	ConfidenceScore       float64
	VerificationMode      string
	DecisionSource        string
	Status                string
	ProcessingTimeSeconds float64
	OCRProvider           string
	TokensUsed            int
	FieldsExtracted       int
	FieldsMatched         int
	AnomaliesDetected     int
	QualityScore          float64
}

// AggregatedMetrics holds time-series aggregated metrics
type AggregatedMetrics struct {
	TimeWindow              time.Time
	TotalVerifications      int64
	SuccessfulVerifications int64
	FailedVerifications     int64
	AverageConfidence       float64
	MedianConfidence        float64
	MinConfidence           float64
	MaxConfidence           float64
	HighConfidenceCount     int64 // >= 0.85
	MediumConfidenceCount   int64 // 0.70-0.84
	LowConfidenceCount      int64 // 0.50-0.69
	FailedValidationCount   int64 // < 0.50
	ManualReviewCount       int64
	AutoVerifiedCount       int64
	AverageProcessingTime   float64
	TotalTokensUsed         int64
	FalsePositives          int64
	FalseNegatives          int64
	TruePositives           int64
	TrueNegatives           int64
	Precision               float64 // TP / (TP + FP)
	Recall                  float64 // TP / (TP + FN)
	F1Score                 float64 // 2 * (Precision * Recall) / (Precision + Recall)
	AccuracyRate            float64 // (TP + TN) / Total
	OllamaUsageCount        int64
	GeminiUsageCount        int64
	AverageOCRQuality       float64
	AnomaliesDetectedCount  int64
}

// AlertThresholds defines thresholds for triggering alerts
type AlertThresholds struct {
	MinConfidenceThreshold     float64
	MaxFailureRateThreshold    float64
	MaxProcessingTimeSeconds   float64
	MinAccuracyRate            float64
	AnomalyDetectionThreshold  int
	FalsePositiveRateThreshold float64
}

// DefaultAlertThresholds returns standard alert thresholds
func DefaultAlertThresholds() AlertThresholds {
	return AlertThresholds{
		MinConfidenceThreshold:     0.50,
		MaxFailureRateThreshold:    0.20, // 20% failure rate
		MaxProcessingTimeSeconds:   60.0, // 60 seconds
		MinAccuracyRate:            0.75, // 75% accuracy
		AnomalyDetectionThreshold:  5,    // More than 5 anomalies in window
		FalsePositiveRateThreshold: 0.10, // 10% false positive rate
	}
}

// Alert represents a monitoring alert
type Alert struct {
	ID             string
	Timestamp      time.Time
	Severity       string // info, warning, critical
	AlertType      string // confidence_drop, high_failure_rate, processing_delay, accuracy_drop, anomaly_spike, false_positive_increase
	Message        string
	Details        map[string]interface{}
	Acknowledged   bool
	AcknowledgedBy string
	AcknowledgedAt time.Time
}

// MonitoringLogger handles logging for AI verification
type MonitoringLogger struct {
	mu              sync.RWMutex
	alertThresholds AlertThresholds
	currentMetrics  *AggregatedMetrics
	alerts          []Alert
	verificationLog []VerificationMetrics
}

// NewMonitoringLogger creates a new monitoring logger
func NewMonitoringLogger() *MonitoringLogger {
	return &MonitoringLogger{
		alertThresholds: DefaultAlertThresholds(),
		currentMetrics:  &AggregatedMetrics{},
		alerts:          make([]Alert, 0),
		verificationLog: make([]VerificationMetrics, 0),
	}
}

// LogVerification logs a single verification result
func (ml *MonitoringLogger) LogVerification(ctx context.Context, metrics VerificationMetrics) {
	metrics.Timestamp = time.Now()
	ml.mu.Lock()
	ml.verificationLog = append(ml.verificationLog, metrics)
	ml.mu.Unlock()

	logMsg := fmt.Sprintf(
		"[AI-VERIFICATION] ID=%s Mode=%s Confidence=%.2f Status=%s ProcessTime=%.2fs Provider=%s",
		metrics.ID,
		metrics.VerificationMode,
		metrics.ConfidenceScore,
		metrics.Status,
		metrics.ProcessingTimeSeconds,
		metrics.OCRProvider,
	)

	if metrics.ConfidenceScore < ml.alertThresholds.MinConfidenceThreshold {
		log.Printf("[AI-WARNING] Low confidence score: %s", logMsg)
	} else {
		log.Printf("[AI-INFO] %s", logMsg)
	}
}

// UpdateAggregatedMetrics updates hourly/daily aggregated metrics
func (ml *MonitoringLogger) UpdateAggregatedMetrics(ctx context.Context, breakdown *ConfidenceBreakdown, status string, processingTime float64, provider string) {
	ml.mu.Lock()
	defer ml.mu.Unlock()
	metrics := ml.currentMetrics

	metrics.TotalVerifications++

	if status == "SUCCESS" || status == "VERIFIED" {
		metrics.SuccessfulVerifications++
	} else if status == "FAILED" {
		metrics.FailedVerifications++
	}

	// Confidence distribution
	confidence := breakdown.OverallScore
	if metrics.AverageConfidence == 0 {
		metrics.AverageConfidence = confidence
	} else {
		metrics.AverageConfidence = (metrics.AverageConfidence*(float64(metrics.TotalVerifications)-1) + confidence) / float64(metrics.TotalVerifications)
	}

	if confidence >= 0.85 {
		metrics.HighConfidenceCount++
	} else if confidence >= 0.70 {
		metrics.MediumConfidenceCount++
	} else if confidence >= 0.50 {
		metrics.LowConfidenceCount++
	} else {
		metrics.FailedValidationCount++
	}

	// Decision tracking
	decision := breakdown.ThresholdDecision
	if decision.RecommendedAction == "auto_verify" {
		metrics.AutoVerifiedCount++
	} else if decision.ManualReviewRequired {
		metrics.ManualReviewCount++
	}

	// Processing metrics
	metrics.AverageProcessingTime = (metrics.AverageProcessingTime*(float64(metrics.TotalVerifications)-1) + processingTime) / float64(metrics.TotalVerifications)

	// Provider usage
	if provider == "ollama" {
		metrics.OllamaUsageCount++
	} else if provider == "gemini" {
		metrics.GeminiUsageCount++
	}

	// Quality metrics
	metrics.AverageOCRQuality = (metrics.AverageOCRQuality*(float64(metrics.TotalVerifications)-1) + breakdown.QualityMetrics.OCRQuality) / float64(metrics.TotalVerifications)

	if breakdown.QualityMetrics.AnomalyDetected {
		metrics.AnomaliesDetectedCount++
	}

	// Calculate derived metrics
	ml.calculateDerivedMetrics()
}

// calculateDerivedMetrics computes precision, recall, F1, accuracy
func (ml *MonitoringLogger) calculateDerivedMetrics() {
	metrics := ml.currentMetrics

	// Precision: TP / (TP + FP)
	if metrics.TruePositives+metrics.FalsePositives > 0 {
		metrics.Precision = float64(metrics.TruePositives) / float64(metrics.TruePositives+metrics.FalsePositives)
	}

	// Recall: TP / (TP + FN)
	if metrics.TruePositives+metrics.FalseNegatives > 0 {
		metrics.Recall = float64(metrics.TruePositives) / float64(metrics.TruePositives+metrics.FalseNegatives)
	}

	// F1 Score: 2 * (Precision * Recall) / (Precision + Recall)
	if metrics.Precision+metrics.Recall > 0 {
		metrics.F1Score = 2 * (metrics.Precision * metrics.Recall) / (metrics.Precision + metrics.Recall)
	}

	// Accuracy: (TP + TN) / Total
	if metrics.TotalVerifications > 0 {
		metrics.AccuracyRate = float64(metrics.TruePositives+metrics.TrueNegatives) / float64(metrics.TotalVerifications)
	}
}

// CheckAlerts evaluates current metrics against thresholds
func (ml *MonitoringLogger) CheckAlerts(ctx context.Context) []Alert {
	ml.mu.Lock()
	defer ml.mu.Unlock()
	newAlerts := make([]Alert, 0)
	metrics := ml.currentMetrics
	thresholds := ml.alertThresholds

	// Check confidence trend
	if metrics.AverageConfidence < thresholds.MinConfidenceThreshold {
		alert := Alert{
			ID:        fmt.Sprintf("CONF_DROP_%d", time.Now().Unix()),
			Timestamp: time.Now(),
			Severity:  "warning",
			AlertType: "confidence_drop",
			Message:   fmt.Sprintf("Average confidence score below threshold: %.2f < %.2f", metrics.AverageConfidence, thresholds.MinConfidenceThreshold),
			Details: map[string]interface{}{
				"average_confidence": metrics.AverageConfidence,
				"threshold":          thresholds.MinConfidenceThreshold,
				"recent_count":       metrics.TotalVerifications,
			},
		}
		newAlerts = append(newAlerts, alert)
	}

	// Check failure rate
	if metrics.TotalVerifications > 0 {
		failureRate := float64(metrics.FailedVerifications) / float64(metrics.TotalVerifications)
		if failureRate > thresholds.MaxFailureRateThreshold {
			alert := Alert{
				ID:        fmt.Sprintf("FAIL_RATE_%d", time.Now().Unix()),
				Timestamp: time.Now(),
				Severity:  "critical",
				AlertType: "high_failure_rate",
				Message:   fmt.Sprintf("Failure rate exceeds threshold: %.2f%% > %.2f%%", failureRate*100, thresholds.MaxFailureRateThreshold*100),
				Details: map[string]interface{}{
					"failure_rate": failureRate,
					"threshold":    thresholds.MaxFailureRateThreshold,
					"failed_count": metrics.FailedVerifications,
					"total_count":  metrics.TotalVerifications,
				},
			}
			newAlerts = append(newAlerts, alert)
		}
	}

	// Check processing time
	if metrics.AverageProcessingTime > thresholds.MaxProcessingTimeSeconds {
		alert := Alert{
			ID:        fmt.Sprintf("PROC_TIME_%d", time.Now().Unix()),
			Timestamp: time.Now(),
			Severity:  "warning",
			AlertType: "processing_delay",
			Message:   fmt.Sprintf("Average processing time exceeds threshold: %.2fs > %.2fs", metrics.AverageProcessingTime, thresholds.MaxProcessingTimeSeconds),
			Details: map[string]interface{}{
				"average_time": metrics.AverageProcessingTime,
				"threshold":    thresholds.MaxProcessingTimeSeconds,
			},
		}
		newAlerts = append(newAlerts, alert)
	}

	// Check accuracy rate
	if metrics.AccuracyRate > 0 && metrics.AccuracyRate < thresholds.MinAccuracyRate {
		alert := Alert{
			ID:        fmt.Sprintf("ACC_DROP_%d", time.Now().Unix()),
			Timestamp: time.Now(),
			Severity:  "critical",
			AlertType: "accuracy_drop",
			Message:   fmt.Sprintf("Accuracy rate below threshold: %.2f%% < %.2f%%", metrics.AccuracyRate*100, thresholds.MinAccuracyRate*100),
			Details: map[string]interface{}{
				"accuracy_rate":  metrics.AccuracyRate,
				"threshold":      thresholds.MinAccuracyRate,
				"true_positives": metrics.TruePositives,
				"true_negatives": metrics.TrueNegatives,
				"total":          metrics.TotalVerifications,
			},
		}
		newAlerts = append(newAlerts, alert)
	}

	// Check anomaly spike
	if metrics.AnomaliesDetectedCount > int64(thresholds.AnomalyDetectionThreshold) {
		alert := Alert{
			ID:        fmt.Sprintf("ANOM_SPIKE_%d", time.Now().Unix()),
			Timestamp: time.Now(),
			Severity:  "warning",
			AlertType: "anomaly_spike",
			Message:   fmt.Sprintf("Anomaly detection spike: %d > %d", metrics.AnomaliesDetectedCount, thresholds.AnomalyDetectionThreshold),
			Details: map[string]interface{}{
				"anomalies_count": metrics.AnomaliesDetectedCount,
				"threshold":       thresholds.AnomalyDetectionThreshold,
			},
		}
		newAlerts = append(newAlerts, alert)
	}

	// Check false positive rate
	totalPositives := metrics.TruePositives + metrics.FalsePositives
	if totalPositives > 0 {
		fpRate := float64(metrics.FalsePositives) / float64(totalPositives)
		if fpRate > thresholds.FalsePositiveRateThreshold {
			alert := Alert{
				ID:        fmt.Sprintf("FP_RATE_%d", time.Now().Unix()),
				Timestamp: time.Now(),
				Severity:  "warning",
				AlertType: "false_positive_increase",
				Message:   fmt.Sprintf("False positive rate increase: %.2f%% > %.2f%%", fpRate*100, thresholds.FalsePositiveRateThreshold*100),
				Details: map[string]interface{}{
					"fp_rate":         fpRate,
					"threshold":       thresholds.FalsePositiveRateThreshold,
					"false_positives": metrics.FalsePositives,
					"total_positives": totalPositives,
				},
			}
			newAlerts = append(newAlerts, alert)
		}
	}

	ml.alerts = append(ml.alerts, newAlerts...)
	return newAlerts
}

// LogAlert logs an alert to the system
func (ml *MonitoringLogger) LogAlert(alert Alert) {
	logLevel := "INFO"
	if alert.Severity == "critical" {
		logLevel = "CRITICAL"
	} else if alert.Severity == "warning" {
		logLevel = "WARNING"
	}

	log.Printf("[AI-ALERT-%s] %s: %s (Type: %s)", logLevel, alert.ID, alert.Message, alert.AlertType)

	for key, val := range alert.Details {
		log.Printf("[AI-ALERT-DETAIL] %s: %v", key, val)
	}
}

// GetCurrentMetrics returns the current aggregated metrics
func (ml *MonitoringLogger) GetCurrentMetrics() *AggregatedMetrics {
	ml.mu.RLock()
	defer ml.mu.RUnlock()
	return ml.currentMetrics
}

// ResetMetrics resets the current metrics
func (ml *MonitoringLogger) ResetMetrics() {
	ml.mu.Lock()
	defer ml.mu.Unlock()
	ml.currentMetrics = &AggregatedMetrics{
		TimeWindow: time.Now(),
	}
}

// LogConfidenceBreakdown logs detailed confidence breakdown
func (ml *MonitoringLogger) LogConfidenceBreakdown(ctx context.Context, breakdown *ConfidenceBreakdown, docID string) {
	log.Printf("[AI-CONFIDENCE] DocID=%s OverallScore=%.3f", docID, breakdown.OverallScore)

	log.Printf("[AI-COMPONENTS] Name=%.3f NIK=%.3f NISN=%.3f DOB=%.3f Address=%.3f",
		breakdown.ComponentScores["name"],
		breakdown.ComponentScores["nik"],
		breakdown.ComponentScores["nisn"],
		breakdown.ComponentScores["dob"],
		breakdown.ComponentScores["address"],
	)

	log.Printf("[AI-QUALITY] OCR=%.3f Completeness=%.3f Consistency=%.3f RedFlags=%d",
		breakdown.QualityMetrics.OCRQuality,
		breakdown.QualityMetrics.FieldCompleteness,
		breakdown.QualityMetrics.DataConsistency,
		breakdown.QualityMetrics.RedFlagCount,
	)

	log.Printf("[AI-DECISION] Action=%s Confidence=%.3f HighConfidence=%v ManualReviewRequired=%v",
		breakdown.ThresholdDecision.RecommendedAction,
		breakdown.ThresholdDecision.Confidence,
		breakdown.ThresholdDecision.HighConfidence,
		breakdown.ThresholdDecision.ManualReviewRequired,
	)

	for fieldName, detail := range breakdown.MatchDetails {
		log.Printf("[AI-MATCH] Field=%s Type=%s Score=%.3f Reason=%s",
			fieldName,
			detail.MatchType,
			detail.SimilarityScore,
			detail.ConfidenceReason,
		)
	}

	for _, warning := range breakdown.QualityMetrics.WarningMessages {
		log.Printf("[AI-WARNING] %s", warning)
	}
}

// GetMetricsReport returns a human-readable metrics report
func (ml *MonitoringLogger) GetMetricsReport() string {
	m := ml.currentMetrics
	report := fmt.Sprintf(`
===== AI VERIFICATION METRICS REPORT =====
Time Window: %s

VERIFICATION COUNTS:
  Total Verifications:  %d
  Successful:          %d (%.2f%%)
  Failed:              %d (%.2f%%)

CONFIDENCE DISTRIBUTION:
  Average Confidence:   %.3f
  Median Confidence:    %.3f
  Min:                 %.3f
  Max:                 %.3f
  High (≥0.85):        %d (%.2f%%)
  Medium (0.70-0.84):  %d (%.2f%%)
  Low (0.50-0.69):     %d (%.2f%%)
  Failed (<0.50):      %d (%.2f%%)

DECISION DISTRIBUTION:
  Auto-Verified:       %d (%.2f%%)
  Manual Review:       %d (%.2f%%)

PERFORMANCE METRICS:
  Avg Processing Time: %.2f seconds
  Total Tokens Used:   %d
  Avg OCR Quality:     %.3f

PROVIDER USAGE:
  Ollama:  %d (%.2f%%)
  Gemini:  %d (%.2f%%)

ACCURACY METRICS:
  True Positives:  %d
  False Positives: %d
  True Negatives:  %d
  False Negatives: %d
  Precision:       %.3f
  Recall:          %.3f
  F1 Score:        %.3f
  Accuracy:        %.3f (%.2f%%)

QUALITY INDICATORS:
  Anomalies Detected:  %d

==========================================
`,
		m.TimeWindow.Format(time.RFC3339),
		m.TotalVerifications,
		m.SuccessfulVerifications,
		float64(m.SuccessfulVerifications)/float64(m.TotalVerifications)*100,
		m.FailedVerifications,
		float64(m.FailedVerifications)/float64(m.TotalVerifications)*100,
		m.AverageConfidence,
		m.MedianConfidence,
		m.MinConfidence,
		m.MaxConfidence,
		m.HighConfidenceCount,
		float64(m.HighConfidenceCount)/float64(m.TotalVerifications)*100,
		m.MediumConfidenceCount,
		float64(m.MediumConfidenceCount)/float64(m.TotalVerifications)*100,
		m.LowConfidenceCount,
		float64(m.LowConfidenceCount)/float64(m.TotalVerifications)*100,
		m.FailedValidationCount,
		float64(m.FailedValidationCount)/float64(m.TotalVerifications)*100,
		m.AutoVerifiedCount,
		float64(m.AutoVerifiedCount)/float64(m.TotalVerifications)*100,
		m.ManualReviewCount,
		float64(m.ManualReviewCount)/float64(m.TotalVerifications)*100,
		m.AverageProcessingTime,
		m.TotalTokensUsed,
		m.AverageOCRQuality,
		m.OllamaUsageCount,
		float64(m.OllamaUsageCount)/float64(m.TotalVerifications)*100,
		m.GeminiUsageCount,
		float64(m.GeminiUsageCount)/float64(m.TotalVerifications)*100,
		m.TruePositives,
		m.FalsePositives,
		m.TrueNegatives,
		m.FalseNegatives,
		m.Precision,
		m.Recall,
		m.F1Score,
		m.AccuracyRate,
		m.AccuracyRate*100,
		m.AnomaliesDetectedCount,
	)
	return report
}
