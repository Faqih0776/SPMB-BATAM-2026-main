package handler

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
	"github.com/spmb/backend/internal/service"
)

func normalizePrestasiKategoriSertifikat(value string) (string, bool) {
	normalized := strings.ToUpper(strings.TrimSpace(value))
	switch normalized {
	case "KOMPETITIF":
		return "KOMPETITIF", true
	case "NON_KOMPETITIF", "NON-KOMPETITIF", "NON KOMPETITIF":
		return "NON_KOMPETITIF", true
	default:
		return "", false
	}
}

type PrestasiDocHandler struct {
	prestasiDocRepo repository.PrestasiDocRepository
	pesertaService  service.PesertaService
}

func NewPrestasiDocHandler(
	prestasiDocRepo repository.PrestasiDocRepository,
	pesertaService service.PesertaService,
) *PrestasiDocHandler {
	return &PrestasiDocHandler{
		prestasiDocRepo: prestasiDocRepo,
		pesertaService:  pesertaService,
	}
}

// GetPesertaPrestasiDocs godoc
// @Summary      Get prestasi documents for a peserta
// @Description  Get all prestasi documents (certificates) uploaded by peserta
// @Tags         prestasi_doc
// @Security     Bearer
// @Param        peserta_id path int true "Peserta ID (IDPS)"
// @Success      200 {object} map[string]interface{}
// @Failure      400 {object} map[string]interface{}
// @Failure      401 {object} map[string]interface{}
// @Router       /admin/sekolah/prestasi-doc/{peserta_id} [get]
func (h *PrestasiDocHandler) GetPesertaPrestasiDocs(c *gin.Context) {
	pesertaIDStr := c.Param("peserta_id")
	pesertaID, err := strconv.Atoi(pesertaIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID peserta tidak valid"})
		return
	}

	docs, err := h.prestasiDocRepo.FindByIDPS(c.Request.Context(), pesertaID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil data prestasi dokumen"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   docs,
	})
}

// GetPesertaPrestasiDocsGrouped godoc
// @Summary      Get prestasi documents grouped by competition type
// @Description  Get prestasi documents with deduplication logic - only highest score per competition type
// @Tags         prestasi_doc
// @Security     Bearer
// @Param        peserta_id path int true "Peserta ID (IDPS)"
// @Success      200 {object} map[string]interface{}
// @Failure      400 {object} map[string]interface{}
// @Failure      401 {object} map[string]interface{}
// @Router       /admin/sekolah/prestasi-doc-grouped/{peserta_id} [get]
func (h *PrestasiDocHandler) GetPesertaPrestasiDocsGrouped(c *gin.Context) {
	pesertaIDStr := c.Param("peserta_id")
	pesertaID, err := strconv.Atoi(pesertaIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID peserta tidak valid"})
		return
	}

	grouped, err := h.prestasiDocRepo.FindByIDPSGrouped(c.Request.Context(), pesertaID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil data prestasi dokumen"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   grouped,
	})
}

// UpdatePrestasiDoc godoc
// @Summary      Update prestasi document with operator classification
// @Description  School operator selects competitive/non-competitive and sets score value
// @Tags         prestasi_doc
// @Security     Bearer
// @Param        doc_id path int true "Document ID"
// @Param        request body models.PrestasiDocRequest true "Request body"
// @Success      200 {object} map[string]interface{}
// @Failure      400 {object} map[string]interface{}
// @Failure      401 {object} map[string]interface{}
// @Failure      404 {object} map[string]interface{}
// @Router       /admin/sekolah/prestasi-doc/{doc_id} [put]
func (h *PrestasiDocHandler) UpdatePrestasiDoc(c *gin.Context) {
	docIDStr := c.Param("doc_id")
	docID, err := strconv.Atoi(docIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID dokumen tidak valid"})
		return
	}

	var req models.PrestasiDocRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	// Fetch existing doc
	doc, err := h.prestasiDocRepo.FindByID(c.Request.Context(), docID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil data dokumen"})
		return
	}
	if doc == nil {
		c.JSON(http.StatusNotFound, gin.H{"status": false, "message": "Dokumen tidak ditemukan"})
		return
	}

	// Update fields
	now := time.Now()

	// Handle simple VERIFIED / REJECTED status update
	if req.Status == "VERIFIED" {
		doc.SekolahVerified = true
		doc.SekolahVerifiedAt = &now
		doc.OperatorNilaiSet = true
		// Hapus catatan penolakan lama saat diverifikasi
		empty := ""
		doc.SekolahNotes = &empty
		if req.Catatan != nil && *req.Catatan != "" {
			doc.SekolahNotes = req.Catatan
		}
		// Set nilai operator jika dikirim, atau gunakan nilai existing sebagai fallback
		if req.SekolahSelectedValue != nil {
			doc.SekolahSelectedValue = req.SekolahSelectedValue
			doc.Nilai = *req.SekolahSelectedValue
		} else if doc.SekolahSelectedValue == nil && doc.Nilai > 0 {
			// Promosikan nilai existing ke sekolah_selected_value
			doc.SekolahSelectedValue = &doc.Nilai
		}
	} else if req.Status == "REJECTED" {
		doc.SekolahVerified = false
		doc.SekolahVerifiedAt = nil
		doc.OperatorNilaiSet = false
		doc.SekolahSelectedValue = nil
		doc.Nilai = 0
		// Wajib ada catatan untuk penolakan
		if req.Catatan != nil && *req.Catatan != "" {
			doc.SekolahNotes = req.Catatan
		}
	} else {
		// Full operator classification (kategori + nilai)
		if req.KategoriSertifikat != "" {
			normalized, ok := normalizePrestasiKategoriSertifikat(req.KategoriSertifikat)
			if !ok {
				c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Kategori sertifikat tidak valid"})
				return
			}
			doc.KategoriSertifikat = &normalized
		}
		doc.SekolahSelectedValue = req.SekolahSelectedValue
		doc.OperatorNilaiSet = true
		doc.SekolahVerified = true
		doc.SekolahVerifiedAt = &now
		if req.Catatan != nil {
			doc.SekolahNotes = req.Catatan
		}

		// Update nilai to match selected value
		if req.SekolahSelectedValue != nil {
			doc.Nilai = *req.SekolahSelectedValue
		}
	}

	if err := h.prestasiDocRepo.Update(c.Request.Context(), docID, doc); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengupdate dokumen"})
		return
	}

	// Recalculate peserta scores
	if h.pesertaService != nil {
		_ = h.pesertaService.RecalculatePrestasiScore(c.Request.Context(), doc.IDPS)
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Dokumen prestasi berhasil diupdate",
		"data":    doc,
	})
}

// DeletePrestasiDoc godoc
// @Summary      Delete prestasi document
// @Description  Delete a prestasi document and recalculate peserta score
// @Tags         prestasi_doc
// @Security     Bearer
// @Param        doc_id path int true "Document ID"
// @Success      200 {object} map[string]interface{}
// @Failure      401 {object} map[string]interface{}
// @Failure      404 {object} map[string]interface{}
// @Router       /admin/sekolah/prestasi-doc/{doc_id} [delete]
func (h *PrestasiDocHandler) DeletePrestasiDoc(c *gin.Context) {
	docIDStr := c.Param("doc_id")
	docID, err := strconv.Atoi(docIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID dokumen tidak valid"})
		return
	}

	// Get doc before deleting
	doc, err := h.prestasiDocRepo.FindByID(c.Request.Context(), docID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil data dokumen"})
		return
	}
	if doc == nil {
		c.JSON(http.StatusNotFound, gin.H{"status": false, "message": "Dokumen tidak ditemukan"})
		return
	}

	idps := doc.IDPS

	// Delete
	if err := h.prestasiDocRepo.Delete(c.Request.Context(), docID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal menghapus dokumen"})
		return
	}

	// Recalculate peserta scores
	if h.pesertaService != nil {
		_ = h.pesertaService.RecalculatePrestasiScore(c.Request.Context(), idps)
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Dokumen prestasi berhasil dihapus",
	})
}
