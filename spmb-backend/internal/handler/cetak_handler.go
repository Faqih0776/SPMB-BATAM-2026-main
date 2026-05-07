package handler

import (
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/repository"
	"github.com/spmb/backend/internal/service"
)

// CetakHandler adalah handler untuk generate PDF
type CetakHandler struct {
	pesertaRepo  repository.PesertaRepository
	cetakService service.CetakService
}

// NewCetakHandler membuat CetakHandler baru
func NewCetakHandler(
	pesertaRepo repository.PesertaRepository,
	cetakService service.CetakService,
) *CetakHandler {
	return &CetakHandler{
		pesertaRepo:  pesertaRepo,
		cetakService: cetakService,
	}
}

// BuktiRegistrasi godoc
// @Summary      Generate registration proof PDF
// @Description  Generate and download registration proof PDF
// @Tags         cetak
// @Accept       json
// @Produce      application/pdf
// @Security     Bearer
// @Success      200  {file} file "PDF file"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /cetak/bukti-registrasi [get]
func (h *CetakHandler) BuktiRegistrasi(c *gin.Context) {
	// 1. Get user ID dari context (JWT)
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// 2. Get data peserta
	peserta, err := h.pesertaRepo.FindByIDPS(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Data peserta tidak ditemukan",
		})
		return
	}

	// 3. Cek apakah data sudah lengkap
	if peserta.SelfKonfirmation != 1 {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Data pendaftaran belum lengkap",
		})
		return
	}

	// 4. Generate PDF
	pdfBytes, fileName, err := h.cetakService.GenerateBuktiRegistrasiPDF(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal generate PDF: " + err.Error(),
		})
		return
	}

	// 5. Return PDF
	c.Header("Content-Type", "application/pdf")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s", fileName))
	c.Data(http.StatusOK, "application/pdf", pdfBytes)
}

// Pengumuman godoc
// @Summary      Generate admission announcement PDF
// @Description  Generate and download admission announcement PDF
// @Tags         cetak
// @Accept       json
// @Produce      application/pdf
// @Security     Bearer
// @Success      200  {file} file "PDF file"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /cetak/pengumuman [get]
func (h *CetakHandler) Pengumuman(c *gin.Context) {
	// 1. Get user ID
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// 2. Get data peserta (minimal check)
	_, err = h.pesertaRepo.FindByIDPS(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Data peserta tidak ditemukan",
		})
		return
	}

	// 4. Generate PDF
	pdfBytes, fileName, err := h.cetakService.GeneratePengumumanPDF(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal generate PDF: " + err.Error(),
		})
		return
	}

	// 5. Return PDF
	c.Header("Content-Type", "application/pdf")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s", fileName))
	c.Data(http.StatusOK, "application/pdf", pdfBytes)
}

// DownloadBukti godoc
// @Summary      View registration proof PDF (inline)
// @Description  View registration proof PDF inline in browser
// @Tags         cetak
// @Accept       json
// @Produce      application/pdf
// @Security     Bearer
// @Success      200  {file} file "PDF file"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /cetak/bukti-registrasi/download [get]
func (h *CetakHandler) DownloadBukti(c *gin.Context) {
	// Sama dengan BuktiRegistrasi tapi inline
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	peserta, err := h.pesertaRepo.FindByIDPS(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Data peserta tidak ditemukan",
		})
		return
	}

	if peserta.SelfKonfirmation != 1 {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Data pendaftaran belum lengkap",
		})
		return
	}

	// Generate PDF
	pdfBytes, fileName, err := h.cetakService.GenerateBuktiRegistrasiPDF(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal generate PDF: " + err.Error(),
		})
		return
	}

	// Return PDF inline
	c.Header("Content-Type", "application/pdf")
	c.Header("Content-Disposition", fmt.Sprintf("inline; filename=%s", fileName))
	c.Data(http.StatusOK, "application/pdf", pdfBytes)
}

// Helper functions

func getUserIDFromContext(c *gin.Context) (int, error) {
	userID, exists := c.Get("user_id")
	if !exists {
		return 0, fmt.Errorf("user ID tidak ditemukan di context")
	}

	id, ok := userID.(int)
	if !ok {
		return 0, fmt.Errorf("user ID tidak valid")
	}

	return id, nil
}
