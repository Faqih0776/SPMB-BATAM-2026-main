package handler

import (
	"context"
	"encoding/base64"
	"io"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/service"
)

var _ = models.AiVerification{}

type AiHandler struct {
	aiService service.AiService
}

func NewAiHandler(aiService service.AiService) *AiHandler {
	return &AiHandler{aiService: aiService}
}

// GetAiStatus retrieves OCR results for a specific document
func (h *AiHandler) GetAiStatus(c *gin.Context) {
	berkasIDStr := c.Param("berkas_id")
	berkasID, err := strconv.Atoi(berkasIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID Berkas tidak valid"})
		return
	}

	result, err := h.aiService.GetAiStatus(c.Request.Context(), berkasID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"status": false, "message": "Hasil AI tidak ditemukan untuk berkas ini"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   result,
	})
}

// AnalyzeDocument triggers document analysis in background
func (h *AiHandler) AnalyzeDocument(c *gin.Context) {
	var body struct {
		IDPS            int    `json:"idps" binding:"required"`
		IDPesertaBerkas int    `json:"id_peserta_berkas" binding:"required"`
		FilePath        string `json:"file_path" binding:"required"`
		NamaBerkas      string `json:"nama_berkas"`
	}

	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	req := &models.AiAnalyzeRequest{
		IDPS:            body.IDPS,
		IDPesertaBerkas: body.IDPesertaBerkas,
		FilePath:        body.FilePath,
		NamaBerkas:      body.NamaBerkas,
	}

	// Run in background and return success immediately
	go func() {
		h.aiService.AnalyzeDocument(context.Background(), req)
	}()

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Proses analisis AI telah dimulai di latar belakang",
	})
}

// GetAllAiVerifications retrieves paginated list of AI analyses
func (h *AiHandler) GetAllAiVerifications(c *gin.Context) {
	pageStr := c.DefaultQuery("page", "1")
	limitStr := c.DefaultQuery("limit", "20")

	page, _ := strconv.Atoi(pageStr)
	limit, _ := strconv.Atoi(limitStr)
	if page < 1 {
		page = 1
	}
	if limit <= 0 || limit > 100 {
		limit = 20
	}

	results, total, err := h.aiService.GetAllAiVerifications(c.Request.Context(), page, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil riwayat AI: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   results,
		"total":  total,
		"page":   page,
		"limit":  limit,
	})
}

// UpdateAiSettings updates AI related settings (enable/disable, provider, model, etc.)
func (h *AiHandler) UpdateAiSettings(c *gin.Context) {
	var req struct {
		Enabled                 bool    `json:"ai_enabled"`
		Provider                string  `json:"ai_provider"`
		Model                   string  `json:"ai_model"`
		ApiKey                  string  `json:"ai_api_key"`
		OllamaBaseURL           string  `json:"ollama_base_url"`
		VerificationModeKK      string  `json:"verification_mode_kk"`
		AiConfidenceThreshold   float64 `json:"ai_confidence_threshold"`
		AiManualReviewThreshold float64 `json:"ai_manual_review_threshold"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Request tidak valid: " + err.Error()})
		return
	}

	settings := &models.SystemSetting{
		AiEnabled:          req.Enabled,
		AiProvider:         req.Provider,
		AiModel:            req.Model,
		AiApiKey:           req.ApiKey,
		OllamaUrl:          req.OllamaBaseURL,
		VerificationModeKK: req.VerificationModeKK,
	}

	if err := h.aiService.UpdateAiSettings(c.Request.Context(), settings); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal update pengaturan AI: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Pengaturan AI berhasil diupdate",
	})
}

// TestConnection tests the AI provider configuration
func (h *AiHandler) TestConnection(c *gin.Context) {
	var req struct {
		Provider      string `json:"ai_provider"`
		Model         string `json:"ai_model"`
		ApiKey        string `json:"ai_api_key"`
		OllamaBaseURL string `json:"ollama_base_url"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Request tidak valid"})
		return
	}

	if req.Provider == "both" {
		// Test Ollama
		if errOllama := h.aiService.TestConnection(c.Request.Context(), "ollama", req.Model, "", req.OllamaBaseURL); errOllama != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{
				"status":  false,
				"message": "Ollama Gagal: " + errOllama.Error(),
			})
			return
		}
		// Test Gemini
		if errGemini := h.aiService.TestConnection(c.Request.Context(), "google", req.Model, req.ApiKey, ""); errGemini != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{
				"status":  false,
				"message": "Gemini Gagal: " + errGemini.Error(),
			})
			return
		}
	} else {
		if err := h.aiService.TestConnection(c.Request.Context(), req.Provider, req.Model, req.ApiKey, req.OllamaBaseURL); err != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{
				"status":  false,
				"message": "Koneksi gagal: " + err.Error(),
			})
			return
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Koneksi berhasil! Provider dan Model ditemukan.",
	})
}

// Playground tests the AI with a direct file upload
func (h *AiHandler) Playground(c *gin.Context) {
	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "File tidak ditemukan dalam request"})
		return
	}

	f, err := file.Open()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal membuka file"})
		return
	}
	defer f.Close()

	content, err := io.ReadAll(f)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal membaca file"})
		return
	}

	prompt := c.DefaultPostForm("prompt", "Lakukan OCR dan ekstrak semua teks dari dokumen ini.")

	req := &models.AiPlaygroundRequest{
		FileContentBase64: base64.StdEncoding.EncodeToString(content),
		FileName:          file.Filename,
		Prompt:            prompt,
	}

	result, err := h.aiService.Playground(c.Request.Context(), req)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": false, "message": "Analisis gagal: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   result,
	})
}

// DeleteAiVerification deletes a single AI verification record
func (h *AiHandler) DeleteAiVerification(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID tidak valid"})
		return
	}

	if err := h.aiService.DeleteAiVerification(c.Request.Context(), id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal menghapus riwayat AI: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Riwayat AI berhasil dihapus",
	})
}

// BulkDeleteAiVerifications deletes multiple AI verification records one by one
func (h *AiHandler) BulkDeleteAiVerifications(c *gin.Context) {
	var req struct {
		IDs []int `json:"ids" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Request tidak valid"})
		return
	}

	deletedCount := 0
	var lastErr error
	for _, id := range req.IDs {
		if err := h.aiService.DeleteAiVerification(c.Request.Context(), id); err != nil {
			lastErr = err
			continue
		}
		deletedCount++
	}

	if deletedCount == 0 && lastErr != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus riwayat AI: " + lastErr.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Berhasil menghapus " + strconv.Itoa(deletedCount) + " dari " + strconv.Itoa(len(req.IDs)) + " riwayat AI",
	})
}

// GetGeminiModels fetches available Gemini models from Google
func (h *AiHandler) GetGeminiModels(c *gin.Context) {
	apiKey := c.Query("api_key")
	if apiKey == "" {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "API key diperlukan"})
		return
	}

	models, err := h.aiService.FetchGeminiModels(c.Request.Context(), apiKey)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": false, "message": "Gagal fetch models: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "data": models})
}

// GetOpenAIModels fetches available OpenAI models
func (h *AiHandler) GetOpenAIModels(c *gin.Context) {
	apiKey := c.Query("api_key")
	if apiKey == "" {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "API key diperlukan"})
		return
	}

	models, err := h.aiService.FetchOpenAIModels(c.Request.Context(), apiKey)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": false, "message": "Gagal fetch models: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "data": models})
}

// GetGrokModels fetches available Grok models
func (h *AiHandler) GetGrokModels(c *gin.Context) {
	apiKey := c.Query("api_key")
	if apiKey == "" {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "API key diperlukan"})
		return
	}

	models, err := h.aiService.FetchGrokModels(c.Request.Context(), apiKey)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": false, "message": "Gagal fetch models: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "data": models})
}

// GetAnthropicModels fetches available Anthropic models
func (h *AiHandler) GetAnthropicModels(c *gin.Context) {
	apiKey := c.Query("api_key")
	if apiKey == "" {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "API key diperlukan"})
		return
	}

	models, err := h.aiService.FetchAnthropicModels(c.Request.Context(), apiKey)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": false, "message": "Gagal fetch models: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "data": models})
}

// GetOllamaModels fetches available Ollama models
func (h *AiHandler) GetOllamaModels(c *gin.Context) {
	ollamaBaseURL := c.Query("ollama_base_url")
	if ollamaBaseURL == "" {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Ollama base URL diperlukan"})
		return
	}

	models, err := h.aiService.FetchOllamaModels(c.Request.Context(), ollamaBaseURL)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": false, "message": "Gagal fetch models: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "data": models})
}
