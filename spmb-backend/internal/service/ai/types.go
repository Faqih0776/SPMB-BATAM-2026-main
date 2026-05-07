package ai

import (
	"time"
)

// DocumentQuality represents document quality assessment
type DocumentQuality struct {
	IsBlurry              bool
	IsIncomplete          bool
	IsUpscaled            bool
	MultipleFacesDetected bool
	FaceCount             int
	DocumentClarity       float64 // 0-1 scale
	OCRConfidence         float64 // 0-1 scale
	ReadabilityScore      float64 // 0-1 scale
	QualityIssues         []string
}

// EdgeCaseResult represents edge case detection and handling
type EdgeCaseResult struct {
	IsEdgeCase     bool
	EdgeCaseTypes  []string // blurry_document, incomplete_document, multiple_faces, low_ocr, data_mismatch
	Severity       string   // low, medium, high, critical
	Recommendation string   // auto_reject, manual_review, escalate
	Details        map[string]interface{}
}

// VerificationResult represents complete verification result
type VerificationResult struct {
	ID                  string
	Timestamp           time.Time
	Status              string // SUCCESS, PENDING, FAILED, VERIFIED, REJECTED
	Mode                string // ai_only, manual_only, hybrid
	Confidence          float64
	ConfidenceBreakdown *ConfidenceBreakdown
	Decision            string // auto_verify, manual_review, reject
	ExtractedFields     map[string]interface{}
	MatchedFields       map[string]bool
	Quality             DocumentQuality
	EdgeCase            EdgeCaseResult
	ProcessingMetrics   ProcessingMetrics
	ErrorDetails        *ErrorDetail
}

// ProcessingMetrics tracks processing performance
type ProcessingMetrics struct {
	StartTime        time.Time
	EndTime          time.Time
	TotalDuration    float64 // seconds
	OCRDuration      float64
	MatchingDuration float64
	ScoringDuration  float64
	TokensUsed       int
	CostEstimate     float64 // in USD
	Provider         string  // ollama, gemini
	Model            string
	Retries          int
	CacheHit         bool
}

// ErrorDetail provides detailed error information
type ErrorDetail struct {
	ErrorCode    string
	ErrorMessage string
	ErrorType    string // network, invalid_format, timeout, rate_limit, internal
	StackTrace   string
	Recoverable  bool
	Suggestion   string
}

// OCRResult represents OCR extraction result
type OCRResult struct {
	RawText           string
	CleanedText       string
	StructuredData    map[string]string
	Confidence        float64
	DetectedLanguages []string
	Quality           float64
	Issues            []string
}

// MatchingResult represents field matching result
type MatchingResult struct {
	FieldName      string
	ExtractedValue string
	DatabaseValue  string
	MatchScore     float64
	MatchType      string // exact, partial, semantic, none
	MatchThreshold float64
	IsMatch        bool
	Reason         string
}

// ModeConfig represents mode-specific configuration
type ModeConfig struct {
	Mode                     string  // ai_only, manual_only, hybrid
	AutoVerifyThreshold      float64 // >= this value = auto verify
	ManualReviewThreshold    float64 // >= this value for soft threshold
	RejectThreshold          float64 // < this value = reject
	RequireExactNameMatch    bool
	RequireExactNIKMatch     bool
	AllowPartialMatches      bool
	ManualReviewQueueEnabled bool
	NotificationEnabled      bool
	EscalationEnabled        bool
	MaxRetries               int
	TimeoutSeconds           int
}

// DefaultModeConfigs returns default configurations for each mode
func DefaultModeConfigs() map[string]ModeConfig {
	return map[string]ModeConfig{
		"ai_only": {
			Mode:                     "ai_only",
			AutoVerifyThreshold:      0.85,
			ManualReviewThreshold:    0.70,
			RejectThreshold:          0.50,
			RequireExactNameMatch:    false,
			RequireExactNIKMatch:     true,
			AllowPartialMatches:      true,
			ManualReviewQueueEnabled: false,
			NotificationEnabled:      true,
			EscalationEnabled:        true,
			MaxRetries:               3,
			TimeoutSeconds:           60,
		},
		"manual_only": {
			Mode:                     "manual_only",
			AutoVerifyThreshold:      1.0, // Never auto-verify
			ManualReviewThreshold:    0.0, // All go to manual
			RejectThreshold:          0.0,
			RequireExactNameMatch:    false,
			RequireExactNIKMatch:     false,
			AllowPartialMatches:      true,
			ManualReviewQueueEnabled: true,
			NotificationEnabled:      true,
			EscalationEnabled:        false,
			MaxRetries:               1,
			TimeoutSeconds:           30,
		},
		"hybrid": {
			Mode:                     "hybrid",
			AutoVerifyThreshold:      0.85,
			ManualReviewThreshold:    0.60,
			RejectThreshold:          0.40,
			RequireExactNameMatch:    false,
			RequireExactNIKMatch:     true,
			AllowPartialMatches:      true,
			ManualReviewQueueEnabled: true,
			NotificationEnabled:      true,
			EscalationEnabled:        true,
			MaxRetries:               3,
			TimeoutSeconds:           45,
		},
	}
}

// ValidationRule defines custom validation rules
type ValidationRule struct {
	RuleID     string
	RuleName   string
	FieldName  string
	RuleType   string // regex, range, custom_function
	Expression string // regex pattern or expression
	ErrorMsg   string
	Enabled    bool
	Priority   int // higher = checked first
}

// DocumentTypeConfig represents configuration for specific document types
type DocumentTypeConfig struct {
	DocumentType           string
	RequiredFields         []string
	OptionalFields         []string
	CustomWeights          *ScoringWeights
	ValidationRules        []ValidationRule
	MinConfidenceThreshold float64
	MaxProcessingTime      int // seconds
	AllowedProviders       []string
}

// AnalysisRequest represents a document analysis request
type AnalysisRequest struct {
	ID                string
	DocumentType      string
	Mode              string
	Priority          string // low, medium, high
	ExpectedData      ExpectedData
	EnableDetailedLog bool
	CustomWeights     *ScoringWeights
	Timeout           int // seconds
	RetryPolicy       RetryPolicy
}

// RetryPolicy defines retry strategy
type RetryPolicy struct {
	MaxRetries            int
	InitialBackoffSeconds int
	MaxBackoffSeconds     int
	BackoffMultiplier     float64
	RetryableErrors       []string
}

// AnalysisResponse represents response from analysis
type AnalysisResponse struct {
	RequestID    string
	Status       string
	Result       *VerificationResult
	Errors       []ErrorDetail
	Warnings     []string
	ProcessedAt  time.Time
	CachedResult bool
}

// ComparisonResult represents comparison between extracted and expected data
type ComparisonResult struct {
	OverallMatch       bool
	MatchPercentage    float64
	FieldComparisons   map[string]MatchingResult
	Mismatches         []string
	CriticalMismatches []string
	Warnings           []string
}

// ConfidenceTrend tracks confidence score trends
type ConfidenceTrend struct {
	DocumentID       string
	Scores           []float64
	Timestamps       []time.Time
	TrendDirection   string // up, down, stable
	ChangePercentage float64
	AnomalyDetected  bool
}

// BatchVerificationRequest represents batch verification request
type BatchVerificationRequest struct {
	BatchID          string
	RequestCount     int
	Mode             string
	Priority         string
	ParallelWorkers  int
	TimeoutSeconds   int
	NotifyOnComplete bool
}

// BatchVerificationResult represents batch verification result
type BatchVerificationResult struct {
	BatchID           string
	TotalRequests     int
	SuccessCount      int
	FailureCount      int
	PendingCount      int
	AverageConfidence float64
	ProcessingTime    float64
	StartTime         time.Time
	EndTime           time.Time
	Results           []*VerificationResult
}
