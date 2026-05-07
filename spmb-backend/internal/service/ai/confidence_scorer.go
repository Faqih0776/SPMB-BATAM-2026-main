package ai

import (
	"fmt"
	"math"
	"regexp"
	"strings"
)

// ConfidenceBreakdown represents detailed confidence scoring breakdown
type ConfidenceBreakdown struct {
	OverallScore      float64                `json:"overall_score"`
	ComponentScores   map[string]float64     `json:"component_scores"`
	WeightedScores    map[string]float64     `json:"weighted_scores"`
	Weights           map[string]float64     `json:"weights"`
	MatchDetails      map[string]MatchDetail `json:"match_details"`
	QualityMetrics    QualityMetrics         `json:"quality_metrics"`
	ThresholdDecision ThresholdDecision      `json:"threshold_decision"`
	RawScores         map[string]float64     `json:"raw_scores"`
}

// MatchDetail provides details about a specific field match
type MatchDetail struct {
	ExtractedValue   string  `json:"extracted_value"`
	ExpectedValue    string  `json:"expected_value"`
	SimilarityScore  float64 `json:"similarity_score"`
	IsExactMatch     bool    `json:"is_exact_match"`
	IsSimilarMatch   bool    `json:"is_similar_match"`
	MatchType        string  `json:"match_type"` // exact, partial, semantic, none
	ConfidenceReason string  `json:"confidence_reason"`
}

// QualityMetrics tracks document and OCR quality
type QualityMetrics struct {
	OCRQuality         float64  `json:"ocr_quality"`        // Based on readability
	DocumentClarity    float64  `json:"document_clarity"`   // Based on content completeness
	FieldCompleteness  float64  `json:"field_completeness"` // % of required fields present
	DataConsistency    float64  `json:"data_consistency"`   // Cross-field validation
	AnomalyDetected    bool     `json:"anomaly_detected"`
	AnomalyDescription string   `json:"anomaly_description"`
	RedFlagCount       int      `json:"red_flag_count"`
	WarningMessages    []string `json:"warning_messages"`
}

// ThresholdDecision represents decision based on confidence thresholds
type ThresholdDecision struct {
	HighConfidence       bool    `json:"high_confidence"`        // >= 0.85
	MediumConfidence     bool    `json:"medium_confidence"`      // 0.70-0.84
	LowConfidence        bool    `json:"low_confidence"`         // 0.50-0.69
	FailedValidation     bool    `json:"failed_validation"`      // < 0.50
	ManualReviewRequired bool    `json:"manual_review_required"` // 0.60-0.80
	RecommendedAction    string  `json:"recommended_action"`     // auto_verify, manual_review, reject
	Confidence           float64 `json:"confidence"`
}

// ExtractedData represents extracted fields from document
type ExtractedData struct {
	Name        string
	NIK         string
	NISN        string
	DateOfBirth string
	Address     string
	Phone       string
	Email       string
	Gender      string
}

// ExpectedData represents expected/database data
type ExpectedData struct {
	Name        string
	NIK         string
	NISN        string
	DateOfBirth string
	Address     string
	Phone       string
	Email       string
	Gender      string
}

// ScoringWeights defines weights for different fields
type ScoringWeights struct {
	NameWeight    float64
	NIKWeight     float64
	NISNWeight    float64
	DOBWeight     float64
	AddressWeight float64
	PhoneWeight   float64
	EmailWeight   float64
	GenderWeight  float64
	OCRQuality    float64
	FieldComplete float64
}

// DefaultWeights returns standard scoring weights
func DefaultWeights() ScoringWeights {
	return ScoringWeights{
		NameWeight:    0.30, // Most important - primary identifier
		NIKWeight:     0.35, // Very important - unique government ID
		NISNWeight:    0.15, // Important - student ID
		DOBWeight:     0.10, // Moderately important - validation
		AddressWeight: 0.05, // Less important - can vary
		PhoneWeight:   0.03,
		EmailWeight:   0.02,
		GenderWeight:  0.02,
		OCRQuality:    0.08, // Penalizer for poor OCR
		FieldComplete: 0.05, // Penalizer for missing fields
	}
}

// ConfidenceScorer handles confidence calculation
type ConfidenceScorer struct {
	weights ScoringWeights
}

// NewConfidenceScorer creates a new scorer with default weights
func NewConfidenceScorer() *ConfidenceScorer {
	return &ConfidenceScorer{
		weights: DefaultWeights(),
	}
}

// NewConfidenceScorerWithWeights creates a new scorer with custom weights
func NewConfidenceScorerWithWeights(weights ScoringWeights) *ConfidenceScorer {
	return &ConfidenceScorer{
		weights: weights,
	}
}

// CalculateConfidence computes confidence score with detailed breakdown
func (cs *ConfidenceScorer) CalculateConfidence(
	extracted ExtractedData,
	expected ExpectedData,
	ocrConfidence float64,
) *ConfidenceBreakdown {

	breakdown := &ConfidenceBreakdown{
		ComponentScores: make(map[string]float64),
		WeightedScores:  make(map[string]float64),
		Weights:         make(map[string]float64),
		MatchDetails:    make(map[string]MatchDetail),
		RawScores:       make(map[string]float64),
		QualityMetrics:  cs.calculateQualityMetrics(extracted, expected, ocrConfidence),
	}

	// Calculate individual field scores
	nameScore := cs.calculateNameScore(extracted.Name, expected.Name)
	nikScore := cs.calculateNIKScore(extracted.NIK, expected.NIK)
	nisnScore := cs.calculateNISNScore(extracted.NISN, expected.NISN)
	dobScore := cs.calculateDOBScore(extracted.DateOfBirth, expected.DateOfBirth)
	addressScore := cs.calculateAddressScore(extracted.Address, expected.Address)
	phoneScore := cs.calculatePhoneScore(extracted.Phone, expected.Phone)
	emailScore := cs.calculateEmailScore(extracted.Email, expected.Email)
	genderScore := cs.calculateGenderScore(extracted.Gender, expected.Gender)

	// Store raw scores
	breakdown.RawScores["name"] = nameScore
	breakdown.RawScores["nik"] = nikScore
	breakdown.RawScores["nisn"] = nisnScore
	breakdown.RawScores["dob"] = dobScore
	breakdown.RawScores["address"] = addressScore
	breakdown.RawScores["phone"] = phoneScore
	breakdown.RawScores["email"] = emailScore
	breakdown.RawScores["gender"] = genderScore

	// Store component scores (normalized 0-1)
	breakdown.ComponentScores["name"] = nameScore
	breakdown.ComponentScores["nik"] = nikScore
	breakdown.ComponentScores["nisn"] = nisnScore
	breakdown.ComponentScores["dob"] = dobScore
	breakdown.ComponentScores["address"] = addressScore
	breakdown.ComponentScores["phone"] = phoneScore
	breakdown.ComponentScores["email"] = emailScore
	breakdown.ComponentScores["gender"] = genderScore

	// Store weights
	breakdown.Weights["name"] = cs.weights.NameWeight
	breakdown.Weights["nik"] = cs.weights.NIKWeight
	breakdown.Weights["nisn"] = cs.weights.NISNWeight
	breakdown.Weights["dob"] = cs.weights.DOBWeight
	breakdown.Weights["address"] = cs.weights.AddressWeight
	breakdown.Weights["phone"] = cs.weights.PhoneWeight
	breakdown.Weights["email"] = cs.weights.EmailWeight
	breakdown.Weights["gender"] = cs.weights.GenderWeight

	// Calculate weighted scores
	breakdown.WeightedScores["name"] = nameScore * cs.weights.NameWeight
	breakdown.WeightedScores["nik"] = nikScore * cs.weights.NIKWeight
	breakdown.WeightedScores["nisn"] = nisnScore * cs.weights.NISNWeight
	breakdown.WeightedScores["dob"] = dobScore * cs.weights.DOBWeight
	breakdown.WeightedScores["address"] = addressScore * cs.weights.AddressWeight
	breakdown.WeightedScores["phone"] = phoneScore * cs.weights.PhoneWeight
	breakdown.WeightedScores["email"] = emailScore * cs.weights.EmailWeight
	breakdown.WeightedScores["gender"] = genderScore * cs.weights.GenderWeight

	// Add match details
	breakdown.MatchDetails["name"] = cs.getNameMatchDetail(extracted.Name, expected.Name, nameScore)
	breakdown.MatchDetails["nik"] = cs.getNIKMatchDetail(extracted.NIK, expected.NIK, nikScore)
	breakdown.MatchDetails["nisn"] = cs.getNISNMatchDetail(extracted.NISN, expected.NISN, nisnScore)
	breakdown.MatchDetails["dob"] = cs.getDOBMatchDetail(extracted.DateOfBirth, expected.DateOfBirth, dobScore)
	breakdown.MatchDetails["address"] = cs.getAddressMatchDetail(extracted.Address, expected.Address, addressScore)

	// Sum weighted scores
	totalWeighted := 0.0
	for _, score := range breakdown.WeightedScores {
		totalWeighted += score
	}

	// Apply quality penalties
	qualityPenalty := (1.0 - breakdown.QualityMetrics.OCRQuality) * cs.weights.OCRQuality
	completePenalty := (1.0 - breakdown.QualityMetrics.FieldCompleteness) * cs.weights.FieldComplete

	// Calculate final score
	finalScore := totalWeighted - qualityPenalty - completePenalty

	// Clamp to 0-1 range
	if finalScore < 0 {
		finalScore = 0
	}
	if finalScore > 1 {
		finalScore = 1
	}

	breakdown.OverallScore = finalScore
	breakdown.ThresholdDecision = cs.makeThresholdDecision(finalScore, breakdown.QualityMetrics)

	return breakdown
}

// calculateNameScore compares names with fuzzy matching
func (cs *ConfidenceScorer) calculateNameScore(extracted, expected string) float64 {
	if expected == "" {
		return 0.0
	}

	extracted = strings.TrimSpace(strings.ToLower(extracted))
	expected = strings.TrimSpace(strings.ToLower(expected))

	if extracted == "" {
		return 0.0
	}

	// Check for invalid markers
	if extracted == "..." || extracted == "tidak" || strings.Contains(extracted, "tidak ada") {
		return 0.0
	}

	// Exact match
	if extracted == expected {
		return 1.0
	}

	// Partial match - contains key parts
	if strings.Contains(expected, extracted) || strings.Contains(extracted, expected) {
		return 0.85
	}

	// Fuzzy matching using Levenshtein-like similarity
	similarity := cs.calculateStringSimilarity(extracted, expected)
	if similarity > 0.75 {
		return similarity * 0.95
	}

	// Word-by-word matching for composite names
	extractedWords := strings.Fields(extracted)
	expectedWords := strings.Fields(expected)

	matchedWords := 0
	for _, ew := range extractedWords {
		for _, expw := range expectedWords {
			if ew == expw || cs.calculateStringSimilarity(ew, expw) > 0.85 {
				matchedWords++
				break
			}
		}
	}

	if len(expectedWords) > 0 {
		wordMatchRatio := float64(matchedWords) / float64(len(expectedWords))
		if wordMatchRatio >= 0.7 {
			return wordMatchRatio * 0.85
		}
	}

	return similarity * 0.7
}

// calculateNIKScore validates NIK format and match
func (cs *ConfidenceScorer) calculateNIKScore(extracted, expected string) float64 {
	if expected == "" {
		return 0.0
	}

	extracted = strings.TrimSpace(extracted)
	expected = strings.TrimSpace(expected)

	if extracted == "" || extracted == "..." {
		return 0.0
	}

	// NIK must be 16 digits
	if !regexp.MustCompile(`^\d{16}$`).MatchString(extracted) {
		return 0.1 // Slight score for partial attempt
	}

	// Exact match
	if extracted == expected {
		return 1.0
	}

	// NIK mismatch is critical
	return 0.0
}

// calculateNISNScore validates NISN format and match
func (cs *ConfidenceScorer) calculateNISNScore(extracted, expected string) float64 {
	if expected == "" {
		return 0.5 // NISN is optional
	}

	extracted = strings.TrimSpace(extracted)
	expected = strings.TrimSpace(expected)

	if extracted == "" || extracted == "..." {
		return 0.0
	}

	// NISN should be at least 8 digits
	if !regexp.MustCompile(`^\d{8,}$`).MatchString(extracted) {
		return 0.1
	}

	// Exact match
	if extracted == expected {
		return 1.0
	}

	// NISN mismatch is significant but not critical
	return 0.2
}

// calculateDOBScore validates date format and match
func (cs *ConfidenceScorer) calculateDOBScore(extracted, expected string) float64 {
	if expected == "" {
		return 0.5 // DOB is optional for some docs
	}

	extracted = strings.TrimSpace(extracted)
	expected = strings.TrimSpace(expected)

	if extracted == "" || extracted == "..." {
		return 0.0
	}

	// Normalize date formats
	extracted = cs.normalizeDateFormat(extracted)
	expected = cs.normalizeDateFormat(expected)

	// Exact match
	if extracted == expected {
		return 1.0
	}

	// Partial match (e.g., same year but different month)
	if cs.compareDatesPartial(extracted, expected) {
		return 0.7
	}

	return 0.0
}

// calculateAddressScore with fuzzy matching
func (cs *ConfidenceScorer) calculateAddressScore(extracted, expected string) float64 {
	if expected == "" {
		return 0.5 // Address is optional
	}

	extracted = strings.TrimSpace(strings.ToLower(extracted))
	expected = strings.TrimSpace(strings.ToLower(expected))

	if extracted == "" || extracted == "..." {
		return 0.0
	}

	// Exact match
	if extracted == expected {
		return 1.0
	}

	// Substring match
	if strings.Contains(expected, extracted) || strings.Contains(extracted, expected) {
		return 0.7
	}

	// Word overlap
	similarity := cs.calculateStringSimilarity(extracted, expected)
	return similarity * 0.65
}

// calculatePhoneScore validates phone format
func (cs *ConfidenceScorer) calculatePhoneScore(extracted, expected string) float64 {
	if expected == "" {
		return 0.3 // Phone is less critical
	}

	extracted = strings.TrimSpace(regexp.MustCompile(`\D`).ReplaceAllString(extracted, ""))
	expected = strings.TrimSpace(regexp.MustCompile(`\D`).ReplaceAllString(expected, ""))

	if extracted == "" {
		return 0.0
	}

	// Match last 10 digits
	if len(extracted) >= 10 && len(expected) >= 10 {
		if extracted[len(extracted)-10:] == expected[len(expected)-10:] {
			return 0.95
		}
	}

	if extracted == expected {
		return 1.0
	}

	return 0.1
}

// calculateEmailScore validates email match
func (cs *ConfidenceScorer) calculateEmailScore(extracted, expected string) float64 {
	if expected == "" {
		return 0.2
	}

	extracted = strings.TrimSpace(strings.ToLower(extracted))
	expected = strings.TrimSpace(strings.ToLower(expected))

	if extracted == "" {
		return 0.0
	}

	if extracted == expected {
		return 1.0
	}

	// Domain match
	if strings.Contains(extracted, "@") && strings.Contains(expected, "@") {
		extDomain := extracted[strings.Index(extracted, "@"):]
		expDomain := expected[strings.Index(expected, "@"):]
		if extDomain == expDomain {
			return 0.6
		}
	}

	return 0.0
}

// calculateGenderScore validates gender match
func (cs *ConfidenceScorer) calculateGenderScore(extracted, expected string) float64 {
	if expected == "" {
		return 0.5
	}

	extracted = strings.ToLower(strings.TrimSpace(extracted))
	expected = strings.ToLower(strings.TrimSpace(expected))

	if extracted == "" {
		return 0.0
	}

	// Normalize gender values
	genderMap := map[string]string{
		"l": "laki-laki", "m": "male", "male": "laki-laki", "laki": "laki-laki",
		"p": "perempuan", "f": "female", "female": "perempuan", "wanita": "perempuan",
	}

	normalizedExtracted := genderMap[extracted]
	if normalizedExtracted == "" {
		normalizedExtracted = extracted
	}

	normalizedExpected := genderMap[expected]
	if normalizedExpected == "" {
		normalizedExpected = expected
	}

	if normalizedExtracted == normalizedExpected || extracted == expected {
		return 1.0
	}

	return 0.0
}

// calculateQualityMetrics evaluates document and OCR quality
func (cs *ConfidenceScorer) calculateQualityMetrics(
	extracted ExtractedData,
	expected ExpectedData,
	ocrConfidence float64,
) QualityMetrics {
	metrics := QualityMetrics{
		OCRQuality:        math.Min(1.0, math.Max(0.0, ocrConfidence)),
		FieldCompleteness: 0.0,
		DataConsistency:   0.0,
		RedFlagCount:      0,
		WarningMessages:   []string{},
	}

	// Calculate field completeness
	presentFields := 0
	requiredFields := 0

	if expected.Name != "" {
		requiredFields++
		if extracted.Name != "" && extracted.Name != "..." {
			presentFields++
		}
	}
	if expected.NIK != "" {
		requiredFields++
		if extracted.NIK != "" && extracted.NIK != "..." {
			presentFields++
		}
	}
	if expected.NISN != "" {
		requiredFields++
		if extracted.NISN != "" && extracted.NISN != "..." {
			presentFields++
		}
	}

	if requiredFields > 0 {
		metrics.FieldCompleteness = float64(presentFields) / float64(requiredFields)
	}

	// Check for anomalies
	if len(extracted.Name) > 100 {
		metrics.AnomalyDetected = true
		metrics.AnomalyDescription = "Name field unusually long"
		metrics.RedFlagCount++
		metrics.WarningMessages = append(metrics.WarningMessages, "Name field exceeds normal length (>100 chars)")
	}

	if extracted.NIK != "" && !regexp.MustCompile(`^\d{16}$`).MatchString(extracted.NIK) {
		metrics.RedFlagCount++
		metrics.WarningMessages = append(metrics.WarningMessages, "NIK format invalid")
	}

	if ocrConfidence < 0.5 {
		metrics.AnomalyDetected = true
		metrics.RedFlagCount++
		metrics.WarningMessages = append(metrics.WarningMessages, "Very low OCR confidence (< 0.5)")
	}

	// Data consistency check
	metrics.DataConsistency = 1.0 - float64(metrics.RedFlagCount)*0.1
	if metrics.DataConsistency < 0 {
		metrics.DataConsistency = 0
	}

	return metrics
}

// calculateStringSimilarity uses normalized Levenshtein distance
func (cs *ConfidenceScorer) calculateStringSimilarity(s1, s2 string) float64 {
	if s1 == s2 {
		return 1.0
	}
	if len(s1) == 0 || len(s2) == 0 {
		return 0.0
	}

	maxLen := len(s1)
	if len(s2) > maxLen {
		maxLen = len(s2)
	}

	distance := cs.levenshteinDistance(s1, s2)
	similarity := 1.0 - (float64(distance) / float64(maxLen))

	return math.Max(0.0, similarity)
}

// levenshteinDistance calculates edit distance between two strings
func (cs *ConfidenceScorer) levenshteinDistance(s1, s2 string) int {
	if len(s1) < len(s2) {
		s1, s2 = s2, s1
	}

	if len(s2) == 0 {
		return len(s1)
	}

	prev := make([]int, len(s2)+1)
	curr := make([]int, len(s2)+1)

	for i := 0; i <= len(s2); i++ {
		prev[i] = i
	}

	for i := 1; i <= len(s1); i++ {
		curr[0] = i
		for j := 1; j <= len(s2); j++ {
			cost := 0
			if s1[i-1] != s2[j-1] {
				cost = 1
			}
			curr[j] = min(
				curr[j-1]+1,
				min(prev[j]+1, prev[j-1]+cost),
			)
		}
		prev, curr = curr, prev
	}

	return prev[len(s2)]
}

// normalizeDateFormat converts various date formats to YYYY-MM-DD
func (cs *ConfidenceScorer) normalizeDateFormat(dateStr string) string {
	dateStr = strings.TrimSpace(dateStr)
	// Simple normalization - in production, use time.Parse with multiple layouts
	return dateStr
}

// compareDatesPartial checks if dates match partially
func (cs *ConfidenceScorer) compareDatesPartial(date1, date2 string) bool {
	// Extract year components
	year1 := ""
	year2 := ""

	parts1 := strings.FieldsFunc(date1, func(r rune) bool { return r == '-' || r == '/' })
	parts2 := strings.FieldsFunc(date2, func(r rune) bool { return r == '-' || r == '/' })

	if len(parts1) > 0 {
		year1 = parts1[len(parts1)-1]
	}
	if len(parts2) > 0 {
		year2 = parts2[len(parts2)-1]
	}

	return year1 != "" && year1 == year2
}

// getNameMatchDetail provides match detail for name field
func (cs *ConfidenceScorer) getNameMatchDetail(extracted, expected string, score float64) MatchDetail {
	detail := MatchDetail{
		ExtractedValue:  extracted,
		ExpectedValue:   expected,
		SimilarityScore: score,
	}

	extracted = strings.ToLower(strings.TrimSpace(extracted))
	expected = strings.ToLower(strings.TrimSpace(expected))

	if extracted == expected {
		detail.IsExactMatch = true
		detail.MatchType = "exact"
		detail.ConfidenceReason = "Exact name match"
	} else if score > 0.75 {
		detail.IsSimilarMatch = true
		detail.MatchType = "partial"
		detail.ConfidenceReason = fmt.Sprintf("Similar name match (%.2f%% similarity)", score*100)
	} else {
		detail.MatchType = "none"
		detail.ConfidenceReason = fmt.Sprintf("Name mismatch (%.2f%% similarity)", score*100)
	}

	return detail
}

// getNIKMatchDetail provides match detail for NIK field
func (cs *ConfidenceScorer) getNIKMatchDetail(extracted, expected string, score float64) MatchDetail {
	detail := MatchDetail{
		ExtractedValue:  extracted,
		ExpectedValue:   expected,
		SimilarityScore: score,
	}

	if extracted == expected {
		detail.IsExactMatch = true
		detail.MatchType = "exact"
		detail.ConfidenceReason = "Exact NIK match"
	} else if score > 0 {
		detail.MatchType = "partial"
		detail.ConfidenceReason = fmt.Sprintf("NIK format valid but values differ")
	} else {
		detail.MatchType = "none"
		detail.ConfidenceReason = "NIK mismatch or invalid format"
	}

	return detail
}

// getNISNMatchDetail provides match detail for NISN field
func (cs *ConfidenceScorer) getNISNMatchDetail(extracted, expected string, score float64) MatchDetail {
	detail := MatchDetail{
		ExtractedValue:  extracted,
		ExpectedValue:   expected,
		SimilarityScore: score,
	}

	if extracted == expected {
		detail.IsExactMatch = true
		detail.MatchType = "exact"
		detail.ConfidenceReason = "Exact NISN match"
	} else if score > 0 {
		detail.MatchType = "partial"
		detail.ConfidenceReason = fmt.Sprintf("NISN values differ (score: %.2f)", score)
	} else {
		detail.MatchType = "none"
		detail.ConfidenceReason = "NISN mismatch or missing"
	}

	return detail
}

// getDOBMatchDetail provides match detail for date of birth
func (cs *ConfidenceScorer) getDOBMatchDetail(extracted, expected string, score float64) MatchDetail {
	detail := MatchDetail{
		ExtractedValue:  extracted,
		ExpectedValue:   expected,
		SimilarityScore: score,
	}

	if extracted == expected {
		detail.IsExactMatch = true
		detail.MatchType = "exact"
		detail.ConfidenceReason = "Exact date of birth match"
	} else if score > 0.5 {
		detail.MatchType = "partial"
		detail.ConfidenceReason = "Partial date match (year or month matches)"
	} else {
		detail.MatchType = "none"
		detail.ConfidenceReason = "Date of birth mismatch"
	}

	return detail
}

// getAddressMatchDetail provides match detail for address
func (cs *ConfidenceScorer) getAddressMatchDetail(extracted, expected string, score float64) MatchDetail {
	detail := MatchDetail{
		ExtractedValue:  extracted,
		ExpectedValue:   expected,
		SimilarityScore: score,
	}

	if extracted == expected {
		detail.IsExactMatch = true
		detail.MatchType = "exact"
		detail.ConfidenceReason = "Exact address match"
	} else if score > 0.65 {
		detail.MatchType = "partial"
		detail.ConfidenceReason = fmt.Sprintf("Partial address match (%.2f%% similarity)", score*100)
	} else {
		detail.MatchType = "none"
		detail.ConfidenceReason = "Address mismatch"
	}

	return detail
}

// makeThresholdDecision determines action based on confidence score
func (cs *ConfidenceScorer) makeThresholdDecision(
	confidence float64,
	metrics QualityMetrics,
) ThresholdDecision {
	decision := ThresholdDecision{
		Confidence: confidence,
	}

	// Adjust thresholds based on quality metrics
	adjustedConfidence := confidence * metrics.DataConsistency

	if adjustedConfidence >= 0.85 {
		decision.HighConfidence = true
		decision.RecommendedAction = "auto_verify"
	} else if adjustedConfidence >= 0.70 {
		decision.MediumConfidence = true
		if adjustedConfidence < 0.80 && metrics.RedFlagCount > 0 {
			decision.ManualReviewRequired = true
			decision.RecommendedAction = "manual_review"
		} else {
			decision.RecommendedAction = "auto_verify"
		}
	} else if adjustedConfidence >= 0.50 {
		decision.LowConfidence = true
		if adjustedConfidence >= 0.60 {
			decision.ManualReviewRequired = true
		}
		decision.RecommendedAction = "manual_review"
	} else {
		decision.FailedValidation = true
		decision.RecommendedAction = "reject"
	}

	// Override if anomalies detected
	if metrics.AnomalyDetected && metrics.RedFlagCount >= 2 {
		decision.ManualReviewRequired = true
		if decision.RecommendedAction != "reject" {
			decision.RecommendedAction = "manual_review"
		}
	}

	return decision
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}
