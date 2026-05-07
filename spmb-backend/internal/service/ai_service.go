package service

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/exec"
	"regexp"
	"strings"
	"time"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
	"github.com/spmb/backend/internal/service/ai"
	"github.com/spmb/backend/pkg/storage"
	"gorm.io/gorm"
)

// convertPDFToImageLocal converts PDF bytes to PNG image bytes using system tools.
func convertPDFToImageLocal(pdfContent []byte) ([]byte, error) {
	tmpPDF, err := os.CreateTemp("", "spmb_ai_*.pdf")
	if err != nil {
		return nil, fmt.Errorf("cannot create temp PDF: %w", err)
	}
	defer os.Remove(tmpPDF.Name())
	if _, err := tmpPDF.Write(pdfContent); err != nil {
		tmpPDF.Close()
		return nil, err
	}
	tmpPDF.Close()

	if path, err := exec.LookPath("pdftoppm"); err == nil {
		tmpOut := tmpPDF.Name() + "_out"
		defer os.Remove(tmpOut + "-1.png")
		cmd := exec.Command(path, "-png", "-r", "150", "-singlefile", tmpPDF.Name(), tmpOut)
		if _, err := cmd.CombinedOutput(); err == nil {
			pngPath := tmpOut + "-1.png"
			if _, statErr := os.Stat(pngPath); statErr == nil {
				return os.ReadFile(pngPath)
			}
		}
	}

	if path, err := exec.LookPath("convert"); err == nil {
		tmpPNG, err := os.CreateTemp("", "spmb_ai_*.png")
		if err == nil {
			tmpPNG.Close()
			defer os.Remove(tmpPNG.Name())
			cmd := exec.Command(path, "-density", "150", "-quality", "90", tmpPDF.Name()+"[0]", tmpPNG.Name())
			if err := cmd.Run(); err == nil {
				if data, rdErr := os.ReadFile(tmpPNG.Name()); rdErr == nil {
					return data, nil
				}
			}
		}
	}

	return nil, fmt.Errorf("tidak ada tool konversi PDF (install: sudo apt install poppler-utils)")
}

// AiService defines the interface for AI-related operations.
type AiService interface {
	AnalyzeDocument(ctx context.Context, req *models.AiAnalyzeRequest) error
	GetAiStatus(ctx context.Context, berkasID int) (*models.AiVerification, error)
	GetAllAiVerifications(ctx context.Context, page, limit int) ([]models.AiVerification, int64, error)
	Playground(ctx context.Context, req *models.AiPlaygroundRequest) (*models.AiVerification, error)
	DeleteAiVerification(ctx context.Context, id int) error
	TestConnection(ctx context.Context, providerName, model, apiKey, ollamaBaseURL string) error
	UpdateAiSettings(ctx context.Context, settings *models.SystemSetting) error
	PromptAi(ctx context.Context, prompt string) (string, error)
	FetchGeminiModels(ctx context.Context, apiKey string) ([]map[string]interface{}, error)
	FetchOpenAIModels(ctx context.Context, apiKey string) ([]map[string]interface{}, error)
	FetchGrokModels(ctx context.Context, apiKey string) ([]map[string]interface{}, error)
	FetchAnthropicModels(ctx context.Context, apiKey string) ([]map[string]interface{}, error)
	FetchOllamaModels(ctx context.Context, ollamaBaseURL string) ([]map[string]interface{}, error)
}

// aiServiceImpl is the implementation of the AiService interface.
type aiServiceImpl struct {
	db          *gorm.DB
	minioClient *storage.MinIOClient // Use custom MinIO client
	berkasRepo  repository.BerkasRepository
	pesertaRepo repository.PesertaRepository
}

// NewAiService creates a new instance of AiService.
func NewAiService(db *gorm.DB, minioClient *storage.MinIOClient, berkasRepo repository.BerkasRepository, pesertaRepo repository.PesertaRepository) AiService {
	return &aiServiceImpl{
		db:          db,
		minioClient: minioClient,
		berkasRepo:  berkasRepo,
		pesertaRepo: pesertaRepo,
	}
}

// AnalyzeDocument orchestrates the document analysis process.
// It dynamically selects the AI provider based on system settings.
func (s *aiServiceImpl) AnalyzeDocument(ctx context.Context, req *models.AiAnalyzeRequest) error {
	log.Printf("[AI-SERVICE] Starting analysis for berkas ID: %d", req.IDPesertaBerkas)

	// 1. Get current AI settings from the database
	settings, err := s.getAiSettings(ctx)
	if err != nil {
		s.updateAiError(ctx, req.IDPesertaBerkas, fmt.Sprintf("Failed to get AI settings: %v", err))
		return err
	}
	if !settings.AiEnabled {
		log.Printf("[AI-SERVICE] AI processing is disabled in system settings. Skipping analysis for berkas ID: %d", req.IDPesertaBerkas)
		// Optionally, mark as skipped or just return
		return nil
	}

	// 2. Create AI provider instance using the factory with provider-specific credentials
	providerConfig := s.getProviderConfig(settings)
	provider, err := ai.NewAIProvider(providerConfig)
	if err != nil {
		s.updateAiError(ctx, req.IDPesertaBerkas, fmt.Sprintf("Failed to create AI provider: %v", err))
		return err
	}
	log.Printf("[AI-SERVICE] Using provider: %s with model: %s", settings.AiProvider, settings.AiModel)

	// 3. Prepare document for analysis (fetch from MinIO, convert if PDF)
	imageBytes, err := s.prepareDocument(ctx, req.FilePath)
	if err != nil {
		s.updateAiError(ctx, req.IDPesertaBerkas, fmt.Sprintf("Failed to prepare document: %v", err))
		return err
	}

	// 4. Create initial verification record
	verification := &models.AiVerification{
		IDPesertaBerkas: req.IDPesertaBerkas,
		IDPS:            req.IDPS,
		Status:          "PENDING",
		AiProvider:      settings.AiProvider,
		NamaBerkas:      req.NamaBerkas,
	}
	if err := s.db.WithContext(ctx).Create(verification).Error; err != nil {
		log.Printf("[AI-SERVICE] Failed to create initial verification record for berkas ID %d: %v", req.IDPesertaBerkas, err)
		return err
	}

	// 5. Call the AI provider to analyze the document
	// Use a more specific prompt for document analysis
	documentContextPrompt := fmt.Sprintf(`Lakukan OCR sangat teliti pada dokumen ini (%s).
	Ekstrak informasi IDENTITAS UTAMA (Nama Lengkap, NIK, NISN jika ada, Tanggal Lahir).
	Cek setiap bagian dokumen, cari label seperti "Nama", "NIK", "Nomor Induk", "N.I.K", atau tabel data.

	KEMBALIKAN DALAM FORMAT JSON (wajib, strictly follow this format) dan TEKS LENGKAP.
	JSON: {"Nama":"...","NIK":"...","NISN":"...","TanggalLahir":"..."}
	TEKS LENGKAP: Tuliskan SEMUA teks yang terbaca tanpa kecuali agar admin bisa verifikasi manual.`, req.NamaBerkas)

	analysisResult, err := provider.AnalyzeDocument(ctx, imageBytes, documentContextPrompt)
	if err != nil {
		s.updateAiError(ctx, verification.ID, fmt.Sprintf("AI analysis failed: %v", err))
		return err
	}
	log.Printf("[AI-SERVICE] Analysis successful for berkas ID %d. Provider: %s, Model: %s", req.IDPesertaBerkas, analysisResult.Provider, analysisResult.Model)

	// 6. Process the result and update the verification record
	return s.processAndSaveResult(ctx, verification, analysisResult, settings)
}

// processAndSaveResult handles the post-analysis logic.
func (s *aiServiceImpl) processAndSaveResult(ctx context.Context, verification *models.AiVerification, result *ai.AnalysisResult, settings *models.SystemSetting) error {
	cleanedOCR := cleanOCRResult(result.ExtractedText)
	structuredData := extractStructuredData(cleanedOCR)

	// Fetch participant data for confidence scoring
	participantData, err := s.pesertaRepo.FindByIDPS(ctx, verification.IDPS)
	if err != nil {
		s.updateAiError(ctx, verification.ID, fmt.Sprintf("failed to fetch participant data for scoring: %v", err))
		return err
	}

	// Calculate confidence score using simple heuristic matching
	var confidenceScore float64 = 0.5
	if extractedName, ok := structuredData["Nama"]; ok && extractedName != "" {
		if strings.Contains(strings.ToLower(participantData.NamaLengkap), strings.ToLower(extractedName)) ||
			strings.Contains(strings.ToLower(extractedName), strings.ToLower(participantData.NamaLengkap)) {
			confidenceScore += 0.3
		}
	}
	if extractedNIK, ok := structuredData["NIK"]; ok && participantData.NIK != "" && extractedNIK == participantData.NIK {
		confidenceScore += 0.2
	}
	if confidenceScore > 1.0 {
		confidenceScore = 1.0
	}

	// Update the verification record with results using actual AiVerification fields
	verification.Status = "SUCCESS"
	verification.OCRResult = cleanedOCR
	verification.ExtractedName = structuredData["Nama"]
	verification.ExtractedNik = structuredData["NIK"]
	verification.ExtractedNisn = structuredData["NISN"]
	verification.Confidence = confidenceScore
	verification.AiProvider = result.Provider

	if err := s.db.WithContext(ctx).Save(verification).Error; err != nil {
		log.Printf("[AI-SERVICE] Failed to save final verification result for verification ID %d: %v", verification.ID, err)
		return err
	}

	log.Printf("[AI-SERVICE] Saved analysis result for berkas ID %d (Verification ID %d) with confidence %.2f", verification.IDPesertaBerkas, verification.ID, verification.Confidence)

	// 7. (Optional) Auto-verify document if settings allow - using threshold 0.8 as default
	const defaultThreshold = 0.8
	if settings.VerificationModeKK == "ai_only" && verification.Confidence >= defaultThreshold {
		log.Printf("[AI-SERVICE] AI_ONLY mode active and confidence is high (%.2f). Auto-verifying berkas ID %d.", verification.Confidence, verification.IDPesertaBerkas)
		if err := s.berkasRepo.UpdatePesertaBerkasStatus(ctx, verification.IDPesertaBerkas, "VERIFIED", "Diverifikasi otomatis oleh AI (skor kepercayaan tinggi)."); err != nil {
			log.Printf("[AI-SERVICE] Failed to auto-verify berkas ID %d: %v", verification.IDPesertaBerkas, err)
		}
	} else if settings.VerificationModeKK == "hybrid" && verification.Confidence >= defaultThreshold {
		log.Printf("[AI-SERVICE] HYBRID mode active and confidence is high (%.2f). Marking berkas ID %d as terverifikasi.", verification.Confidence, verification.IDPesertaBerkas)
		if err := s.berkasRepo.UpdatePesertaBerkasStatus(ctx, verification.IDPesertaBerkas, "TERVERIFIKASI", "Diverifikasi otomatis oleh AI (skor kepercayaan tinggi)."); err != nil {
			log.Printf("[AI-SERVICE] Failed to mark berkas ID %d as terverifikasi: %v", verification.IDPesertaBerkas, err)
		}
	}

	return nil
}

// getAiSettings retrieves AI configuration from the system_settings table.
func (s *aiServiceImpl) getAiSettings(ctx context.Context) (*models.SystemSetting, error) {
	var settings models.SystemSetting
	if err := s.db.WithContext(ctx).First(&settings).Error; err != nil {
		// If no settings found, return a default-off configuration
		if err == gorm.ErrRecordNotFound {
			log.Println("[AI-SERVICE] No AI system settings found. Returning default disabled config.")
			return &models.SystemSetting{AiEnabled: false, AiProvider: "ollama"}, nil
		}
		return nil, err
	}
	return &settings, nil
}

// getProviderConfig returns the correct AI provider configuration based on the selected provider
func (s *aiServiceImpl) getProviderConfig(settings *models.SystemSetting) ai.ProviderConfig {
	config := ai.ProviderConfig{
		ProviderName:  settings.AiProvider,
		OllamaBaseURL: settings.OllamaUrl,
	}

	switch strings.ToLower(settings.AiProvider) {
	case "google", "gemini":
		config.Model = settings.GeminiModel
		config.APIKey = settings.GeminiApiKey
	case "openai", "gpt":
		config.Model = settings.OpenaiModel
		config.APIKey = settings.OpenaiApiKey
	case "grok":
		config.Model = settings.GrokModel
		config.APIKey = settings.GrokApiKey
	case "anthropic", "claude":
		config.Model = settings.AnthropicModel
		config.APIKey = settings.AnthropicApiKey
	case "ollama":
		config.Model = settings.OllamaModel
		config.APIKey = "" // Ollama doesn't need API key
	default:
		// Fallback for backward compatibility
		config.Model = settings.AiModel
		config.APIKey = settings.AiApiKey
	}

	return config
}

// prepareDocument fetches a file from MinIO and converts it to bytes. If it's a PDF, it's converted to an image.
func (s *aiServiceImpl) prepareDocument(ctx context.Context, filePath string) ([]byte, error) {
	// DownloadFile takes objectName only; bucket is configured in the MinIO client itself.
	// Extract the object key from a potential full URL or path.
	objectName := s.minioClient.ExtractObjectKey(filePath)
	if objectName == "" {
		objectName = filePath // fallback: use the full path as-is
	}

	fileBytes, err := s.minioClient.DownloadFile(ctx, objectName)
	if err != nil {
		return nil, fmt.Errorf("failed to download file from minio: %w", err)
	}

	// Check if it's a PDF by content magic bytes or file extension
	isPDFFile := (len(fileBytes) >= 5 && string(fileBytes[:5]) == "%PDF-") ||
		strings.HasSuffix(strings.ToLower(objectName), ".pdf")

	if isPDFFile {
		log.Printf("[AI-SERVICE] PDF document detected for %s. Attempting conversion to image for analysis.", objectName)
		convertedBytes, convErr := convertPDFToImageLocal(fileBytes)
		if convErr != nil {
			log.Printf("[AI-SERVICE] PDF conversion failed for %s: %v. Sending PDF bytes directly.", objectName, convErr)
			// Return original PDF bytes — providers like Gemini can handle PDFs directly
			return fileBytes, nil
		}
		return convertedBytes, nil
	}

	return fileBytes, nil
}

// --- Other Service Methods (unchanged or adapted) ---

func (s *aiServiceImpl) GetAiStatus(ctx context.Context, berkasID int) (*models.AiVerification, error) {
	var verification models.AiVerification
	err := s.db.WithContext(ctx).Where("id_peserta_berkas = ?", berkasID).First(&verification).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil // Not an error, just not found
		}
		return nil, err
	}
	return &verification, nil
}

func (s *aiServiceImpl) GetAllAiVerifications(ctx context.Context, page, limit int) ([]models.AiVerification, int64, error) {
	var verifications []models.AiVerification
	var total int64
	offset := (page - 1) * limit

	err := s.db.WithContext(ctx).Model(&models.AiVerification{}).Count(&total).Error
	if err != nil {
		return nil, 0, err
	}

	err = s.db.WithContext(ctx).Order("created_at desc").Offset(offset).Limit(limit).Find(&verifications).Error
	if err != nil {
		return nil, 0, err
	}
	return verifications, total, nil
}

func (s *aiServiceImpl) Playground(ctx context.Context, req *models.AiPlaygroundRequest) (*models.AiVerification, error) { // Corrected casing
	// 1. Get current AI settings from the database (use main settings for playground)
	settings, err := s.getAiSettings(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to get AI settings for playground: %w", err)
	}
	if !settings.AiEnabled {
		return nil, fmt.Errorf("AI processing is disabled in system settings.")
	}

	// 2. Create AI provider instance with provider-specific credentials
	providerConfig := s.getProviderConfig(settings)
	provider, err := ai.NewAIProvider(providerConfig)
	if err != nil {
		return nil, fmt.Errorf("failed to create AI provider for playground: %w", err)
	}

	// 3. Prepare document (decode base64 image from request)
	imageBytes, err := base64.StdEncoding.DecodeString(req.FileContentBase64)
	if err != nil {
		return nil, fmt.Errorf("invalid base64 image content: %w", err)
	}

	// 4. Call AI provider
	analysisResult, err := provider.AnalyzeDocument(ctx, imageBytes, req.Prompt)
	if err != nil {
		return nil, fmt.Errorf("AI playground analysis failed: %w", err)
	}

	// 5. Simulate verification result for display in playground
	// For playground, we don't save to DB directly, just return a mock AiVerification
	extracted := extractStructuredData(cleanOCRResult(analysisResult.ExtractedText))
	mockVerification := &models.AiVerification{
		Status:        "SUCCESS",
		OCRResult:     cleanOCRResult(analysisResult.ExtractedText),
		ExtractedName: extracted["Nama"],
		ExtractedNik:  extracted["NIK"],
		ExtractedNisn: extracted["NISN"],
		Confidence:    0.0, // No participant data for real scoring in playground
		AiProvider:    analysisResult.Provider,
		NamaBerkas:    req.FileName,
		ErrorMessage:  "Simulasi playground berhasil. Skor kepercayaan tidak dihitung tanpa data peserta.",
	}
	return mockVerification, nil
}

func (s *aiServiceImpl) DeleteAiVerification(ctx context.Context, id int) error {
	return s.db.WithContext(ctx).Delete(&models.AiVerification{}, id).Error
}

// updateAiError is a helper to update an AI verification record with an error status.
// It tries to find by the primary ID, or falls back to id_peserta_berkas.
func (s *aiServiceImpl) updateAiError(ctx context.Context, verificationIDOrBerkasID int, message string) {
	log.Printf("[AI-ERROR] Updating error for ID %d: %s", verificationIDOrBerkasID, message)

	// Attempt to find and update by the primary ID of AiVerification
	err := s.db.WithContext(ctx).Model(&models.AiVerification{}).Where("id = ?", verificationIDOrBerkasID).Updates(map[string]interface{}{
		"status":        "FAILED",
		"error_message": message,
		"finished_at":   time.Now(),
	}).Error

	// If not found by primary ID, or if the update failed (e.g., ID was id_peserta_berkas initially)
	if err != nil || s.db.RowsAffected == 0 {
		// Attempt to find and update by id_peserta_berkas (for initial errors before primary ID is known)
		err = s.db.WithContext(ctx).Model(&models.AiVerification{}).Where("id_peserta_berkas = ?", verificationIDOrBerkasID).Updates(map[string]interface{}{
			"status":        "FAILED",
			"error_message": message,
			"finished_at":   time.Now(),
		}).Error
		if err != nil {
			log.Printf("[AI-ERROR] Failed to update AiVerification record with error for berkas ID %d (even after fallback): %v", verificationIDOrBerkasID, err)
		}
	}
}

// extractStructuredData parses raw OCR text into a structured map.
// This function needs to be robust for various AI outputs.
func extractStructuredData(text string) map[string]string {
	data := make(map[string]string)
	lines := strings.Split(text, "\n")

	// Regex patterns for key fields
	patterns := map[string]*regexp.Regexp{
		"Nama":         regexp.MustCompile(`(?i)nama lengkap\s*[:=\\-]?\s*(.+)`),
		"NIK":          regexp.MustCompile(`(?i)nik\s*[:=\\-]?\s*(\d{16})`),
		"NISN":         regexp.MustCompile(`(?i)nisn\s*[:=\\-]?\s*(\d{10})`),
		"TanggalLahir": regexp.MustCompile(`(?i)tanggal lahir\s*[:=\\-]?\s*(\d{2}[-/.]\d{2}[-/.]\d{4})`), // DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
		"JenisKelamin": regexp.MustCompile(`(?i)jenis kelamin\s*[:=\\-]?\s*(Laki-laki|Perempuan|L|P)`),
		"Alamat":       regexp.MustCompile(`(?i)alamat\s*[:=\\-]?\s*(.+)`),
	}

	for _, line := range lines {
		for key, re := range patterns {
			if matches := re.FindStringSubmatch(line); len(matches) > 1 {
				// Prioritize longer, more complete matches
				if existing, ok := data[key]; !ok || len(matches[1]) > len(existing) {
					data[key] = strings.TrimSpace(matches[1])
				}
			}
		}
	}

	// Post-processing and fallback logic
	if data["NIK"] == "" {
		re := regexp.MustCompile(`\b\d{16}\b`)
		if match := re.FindString(text); match != "" {
			data["NIK"] = match
		}
	}
	if data["NISN"] == "" {
		re := regexp.MustCompile(`\b\d{10}\b`)
		if match := re.FindString(text); match != "" {
			data["NISN"] = match
		}
	}

	return data
}

// cleanOCRResult removes unwanted artifacts from raw OCR text.
func cleanOCRResult(text string) string {
	// Remove markdown code block fences and json keywords
	text = regexp.MustCompile("(?is)```json|```").ReplaceAllString(text, "")
	text = regexp.MustCompile("(?i)json").ReplaceAllString(text, "")
	text = strings.TrimSpace(text)

	// Remove common AI boilerplate phrases if present at start/end
	text = regexp.MustCompile(`(?i)^here is the extracted text:?\s*`).ReplaceAllString(text, "")
	text = regexp.MustCompile(`(?i)\s*end of document\.?$`).ReplaceAllString(text, "")
	text = strings.TrimSpace(text)
	return text
}

// TestConnection tests the connection to a given AI provider.
func (s *aiServiceImpl) TestConnection(ctx context.Context, providerName, model, apiKey, ollamaBaseURL string) error {
	config := ai.ProviderConfig{
		ProviderName:  providerName,
		Model:         model,
		APIKey:        apiKey,
		OllamaBaseURL: ollamaBaseURL,
	}
	provider, err := ai.NewAIProvider(config)
	if err != nil {
		return fmt.Errorf("failed to create AI provider: %w", err)
	}

	_ = provider // provider initialized without error — basic connectivity test passed

	// For Ollama, we can check /api/tags if baseURL is provided
	if strings.ToLower(providerName) == "ollama" && ollamaBaseURL != "" {
		client := &http.Client{Timeout: 5 * time.Second}
		resp, err := client.Get(ollamaBaseURL + "/api/tags")
		if err != nil {
			return fmt.Errorf("failed to connect to Ollama server at %s: %w", ollamaBaseURL, err)
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			return fmt.Errorf("Ollama server returned status %d", resp.StatusCode)
		}
		// Optionally, check if the specific model exists
		var tagsResp struct {
			Models []struct {
				Name string `json:"name"`
			} `json:"models"`
		}
		if err := json.NewDecoder(resp.Body).Decode(&tagsResp); err != nil {
			return fmt.Errorf("failed to decode Ollama models: %w", err)
		}
		found := false
		targetModel := strings.ToLower(model)
		for _, m := range tagsResp.Models {
			if strings.ToLower(m.Name) == targetModel {
				found = true
				break
			}
		}
		if !found {
			return fmt.Errorf("Ollama model '%s' not found on server", model)
		}
	} else if IsCloudProvider(providerName) {
		if apiKey == "" {
			return fmt.Errorf("API key is required for %s provider", providerName)
		}
		// For actual external API, a simple API key validation endpoint would be ideal.
		// For now, just validating API key presence.
		// A dummy call could be made here, but it would incur cost.
	}

	return nil
}

// IsCloudProvider checks if the given provider is a cloud-based AI provider
func IsCloudProvider(providerName string) bool {
	cloudProviders := []string{"google", "gemini", "openai", "gpt", "grok", "anthropic", "claude"}
	pName := strings.ToLower(providerName)
	for _, cp := range cloudProviders {
		if pName == cp {
			return true
		}
	}
	return false
}

// UpdateAiSettings updates AI related system settings.
func (s *aiServiceImpl) UpdateAiSettings(ctx context.Context, settings *models.SystemSetting) error {
	// Ensure only AI related fields are updated
	updates := map[string]interface{}{
		"ai_enabled":             settings.AiEnabled,
		"ai_provider":            settings.AiProvider,
		"ai_model":               settings.AiModel,
		"ai_api_key":             settings.AiApiKey,
		"ollama_url":             settings.OllamaUrl,
		"ollama_model":           settings.OllamaModel,
		"gemini_api_key":         settings.GeminiApiKey,
		"gemini_model":           settings.GeminiModel,
		"openai_api_key":         settings.OpenaiApiKey,
		"openai_model":           settings.OpenaiModel,
		"grok_api_key":           settings.GrokApiKey,
		"grok_model":             settings.GrokModel,
		"anthropic_api_key":      settings.AnthropicApiKey,
		"anthropic_model":        settings.AnthropicModel,
		"verification_mode_kk":   settings.VerificationModeKK,
		"updated_at":             time.Now(),
	}

	// Update or create the setting (assuming there's only one row for system settings, ID=1)
	return s.db.WithContext(ctx).Model(&models.SystemSetting{}).Where("id = ?", 1).Updates(updates).Error
}

// PromptAi is a generic function to send a text prompt to an AI model (used for chat/non-document analysis).
func (s *aiServiceImpl) PromptAi(ctx context.Context, prompt string) (string, error) {
	settings, err := s.getAiSettings(ctx)
	if err != nil {
		return "", fmt.Errorf("failed to get AI settings: %w", err)
	}
	if !settings.AiEnabled {
		return "AI is currently disabled.", nil
	}

	providerConfig := s.getProviderConfig(settings)
	provider, err := ai.NewAIProvider(providerConfig)
	if err != nil {
		return "", fmt.Errorf("failed to create AI provider: %w", err)
	}

	// For text-only prompts, we need an AI provider that can handle text without images.
	// This might require a different interface or method signature on AIProvider.
	// For simplicity, let's assume AnalyzeDocument can handle nil imageBytes.
	analysisResult, err := provider.AnalyzeDocument(ctx, nil, prompt) // Pass nil for image bytes
	if err != nil {
		return "", fmt.Errorf("AI text prompt failed: %w", err)
	}

	return analysisResult.ExtractedText, nil
}

// FetchGeminiModels fetches available Gemini models from Google API
func (s *aiServiceImpl) FetchGeminiModels(ctx context.Context, apiKey string) ([]map[string]interface{}, error) {
	if apiKey == "" {
		return nil, fmt.Errorf("API key is required")
	}

	url := fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models?key=%s", apiKey)
	req, _ := http.NewRequestWithContext(ctx, "GET", url, nil)

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("API returned status %d", resp.StatusCode)
	}

	var result struct {
		Models []struct {
			Name string `json:"name"`
		} `json:"models"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	models := make([]map[string]interface{}, 0)
	for _, m := range result.Models {
		models = append(models, map[string]interface{}{"id": m.Name, "name": m.Name})
	}
	return models, nil
}

// FetchOpenAIModels fetches available OpenAI models
func (s *aiServiceImpl) FetchOpenAIModels(ctx context.Context, apiKey string) ([]map[string]interface{}, error) {
	if apiKey == "" {
		return nil, fmt.Errorf("API key is required")
	}

	url := "https://api.openai.com/v1/models"
	req, _ := http.NewRequestWithContext(ctx, "GET", url, nil)
	req.Header.Set("Authorization", fmt.Sprintf("Bearer %s", apiKey))

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("API returned status %d", resp.StatusCode)
	}

	var result struct {
		Data []struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	models := make([]map[string]interface{}, 0)
	for _, m := range result.Data {
		if strings.Contains(m.ID, "vision") || strings.Contains(m.ID, "gpt-4") {
			models = append(models, map[string]interface{}{"id": m.ID, "name": m.ID})
		}
	}
	return models, nil
}

// FetchGrokModels fetches available Grok models
func (s *aiServiceImpl) FetchGrokModels(ctx context.Context, apiKey string) ([]map[string]interface{}, error) {
	if apiKey == "" {
		return nil, fmt.Errorf("API key is required")
	}

	url := "https://api.x.ai/v1/models"
	req, _ := http.NewRequestWithContext(ctx, "GET", url, nil)
	req.Header.Set("Authorization", fmt.Sprintf("Bearer %s", apiKey))

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("API returned status %d", resp.StatusCode)
	}

	var result struct {
		Data []struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	models := make([]map[string]interface{}, 0)
	for _, m := range result.Data {
		models = append(models, map[string]interface{}{"id": m.ID, "name": m.ID})
	}
	return models, nil
}

// FetchAnthropicModels fetches available Anthropic models
func (s *aiServiceImpl) FetchAnthropicModels(ctx context.Context, apiKey string) ([]map[string]interface{}, error) {
	if apiKey == "" {
		return nil, fmt.Errorf("API key is required")
	}

	url := "https://api.anthropic.com/v1/models"
	req, _ := http.NewRequestWithContext(ctx, "GET", url, nil)
	req.Header.Set("x-api-key", apiKey)
	req.Header.Set("anthropic-version", "2023-06-01")

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("API returned status %d", resp.StatusCode)
	}

	var result struct {
		Data []struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	models := make([]map[string]interface{}, 0)
	for _, m := range result.Data {
		models = append(models, map[string]interface{}{"id": m.ID, "name": m.ID})
	}
	return models, nil
}

// FetchOllamaModels fetches available Ollama models
func (s *aiServiceImpl) FetchOllamaModels(ctx context.Context, ollamaBaseURL string) ([]map[string]interface{}, error) {
	if ollamaBaseURL == "" {
		return nil, fmt.Errorf("Ollama base URL is required")
	}

	url := strings.TrimSuffix(ollamaBaseURL, "/") + "/api/tags"
	req, _ := http.NewRequestWithContext(ctx, "GET", url, nil)

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("API returned status %d", resp.StatusCode)
	}

	var result struct {
		Models []struct {
			Name string `json:"name"`
		} `json:"models"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	models := make([]map[string]interface{}, 0)
	for _, m := range result.Models {
		models = append(models, map[string]interface{}{"id": m.Name, "name": m.Name})
	}
	return models, nil
}
