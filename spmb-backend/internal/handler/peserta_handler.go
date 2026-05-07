package handler

import (
	"encoding/json"
	"fmt"
	"mime/multipart"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/service"
	"github.com/spmb/backend/pkg/storage"
)

// PesertaHandler adalah handler untuk operasi peserta
type PesertaHandler struct {
	pesertaService service.PesertaService
	minioClient    *storage.MinIOClient
}

// NewPesertaHandler membuat PesertaHandler baru
func NewPesertaHandler(pesertaService service.PesertaService, minioClient *storage.MinIOClient) *PesertaHandler {
	return &PesertaHandler{
		pesertaService: pesertaService,
		minioClient:    minioClient,
	}
}

// GetProfile godoc
// @Summary      Get participant profile
// @Description  Get the current user's participant profile
// @Tags         peserta
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=models.Peserta} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /peserta/profile [get]
func (h *PesertaHandler) GetProfile(c *gin.Context) {
	// 1. Get user ID dari context
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// 2. Call service
	peserta, err := h.pesertaService.GetProfile(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Data peserta tidak ditemukan",
		})
		return
	}

	// 3. Return response
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   peserta,
	})
}

// UpdateDataDiri godoc
// @Summary      Update personal data
// @Description  Update participant's personal information
// @Tags         peserta
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.DataDiriRequest true "Personal data request"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /peserta/data-diri [put]
func (h *PesertaHandler) UpdateDataDiri(c *gin.Context) {
	// 1. Get user ID dari context
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// 2. Bind request
	var req models.DataDiriRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	// 3. Call service
	err = h.pesertaService.UpdateDataDiri(c.Request.Context(), userID, &req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	// 4. Return status info for realtime sync
	status, _ := h.pesertaService.GetStatus(c.Request.Context(), userID)

	// 5. Return response
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Data diri berhasil diupdate",
		"data":    status,
	})
}

func (h *PesertaHandler) UpdatePrestasi(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	var req models.PrestasiRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	if err := h.pesertaService.UpdatePrestasi(c.Request.Context(), userID, &req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	status, _ := h.pesertaService.GetStatus(c.Request.Context(), userID)
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Data prestasi berhasil diupdate",
		"data":    status,
	})
}

func (h *PesertaHandler) UpdatePrestasiSelection(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	var req struct {
		AcademicSelected    bool `json:"academic_selected"`
		NonAcademicSelected bool `json:"non_academic_selected"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Invalid request"})
		return
	}

	if err := h.pesertaService.UpdatePrestasiSelection(c.Request.Context(), userID, req.AcademicSelected, req.NonAcademicSelected); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Selection updated"})
}

// UploadPrestasiDoc godoc
// @Summary      Upload prestasi document
// @Description  Upload prestasi certificate/document for verification
// @Tags         peserta
// @Accept       multipart/form-data
// @Produce      json
// @Security     Bearer
// @Param        file formData file true "Prestasi document (PDF/JPG/PNG)"
// @Success      200  {object}  object{status=bool,message=string,data=models.PrestasiDocStatus} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /peserta/prestasi/upload-doc [post]
func (h *PesertaHandler) UploadPrestasiDoc(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "File tidak ditemukan"})
		return
	}

	peserta, _ := h.pesertaService.GetProfile(c.Request.Context(), userID)
	pesertaNIK := ""
	if peserta != nil {
		pesertaNIK = peserta.NIK
	}

	fileInfo := h.processFileUpload(c, file, "prestasi_doc", userID, pesertaNIK)
	if fileInfo == nil {
		return
	}

	parseFloat := func(value string) float64 {
		v, _ := strconv.ParseFloat(strings.TrimSpace(value), 64)
		return v
	}

	trim := func(key string) string {
		return strings.TrimSpace(c.PostForm(key))
	}

	clientID := trim("client_id")
	if clientID == "" {
		clientID = fmt.Sprintf("prestasi-%d-%d", userID, time.Now().UnixNano())
	}

	doc := &models.PrestasiDoc{
		IDPS:             userID,
		ClientID:         clientID,
		ItemName:         trim("item_name"),
		Section:          trim("section"),
		JenisPrestasi:    trim("jenis_prestasi"),
		TingkatPrestasi:  trim("tingkat_prestasi"),
		JenisJuara:       trim("jenis_juara"),
		KategoriPrestasi: trim("kategori_prestasi"),
		KategoriTKA:      trim("kategori_tka"),
		GroupKey:         trim("group_key"),
		Nilai:            parseFloat(trim("nilai")),
		FileURL:          fileInfo.FilePath,
		OriginalFilename: file.Filename,
	}
	if doc.ItemName == "" {
		doc.ItemName = file.Filename
	}
	if catatan := trim("catatan"); catatan != "" {
		doc.Catatan = &catatan
	}

	// Update academic/non-academic selected status at user level only
	acadSel := trim("academic_selected") == "1"
	nonAcadSel := trim("non_academic_selected") == "1"

	// Note: Selection flags are user-level preferences, not document properties.
	// The document's section field is authoritative for categorization.
	// Document-level flags should not be set as they cause documents to move
	// between sections when user selections change.

	if err := h.pesertaService.SavePrestasiDocWithSelection(c.Request.Context(), userID, doc, acadSel, nonAcadSel); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal menyimpan dokumen: " + err.Error()})
		return
	}

	// Mark prestasi step as complete after successful upload
	_ = h.pesertaService.SetCompletePrestasiStatus(c.Request.Context(), userID, 1)

	docStatus, _ := h.pesertaService.GetPrestasiDocStatus(c.Request.Context(), userID)
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Dokumen prestasi berhasil diunggah",
		"data":    docStatus,
	})
}

func (h *PesertaHandler) DeletePrestasiDoc(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	docID := c.Param("id")
	if docID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Document ID diperlukan"})
		return
	}

	if err := h.pesertaService.DeletePrestasiDoc(c.Request.Context(), userID, docID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal menghapus dokumen: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Dokumen prestasi berhasil dihapus",
	})
}

// UploadPhoto godoc
// @Summary      Upload profile photo
// @Description  Upload participant's profile photo
// @Tags         peserta
// @Accept       multipart/form-data
// @Produce      json
// @Security     Bearer
// @Param        photo formData file true "Profile photo file"
// @Success      200  {object}  object{status=bool,message=string,url=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /peserta/photo [put]
func (h *PesertaHandler) UploadPhoto(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	file, err := c.FormFile("photo")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Foto tidak ditemukan di request"})
		return
	}

	peserta, _ := h.pesertaService.GetProfile(c.Request.Context(), userID)
	pesertaNIK := ""
	if peserta != nil {
		pesertaNIK = peserta.NIK
	}

	// Reuse processFileUpload (max size 512KB, allows jpg/png/pdf)
	fileInfo := h.processFileUpload(c, file, "photo_profile", userID, pesertaNIK)
	if fileInfo == nil {
		// Response already handled by processFileUpload
		return
	}

	// Update record in database
	if err := h.pesertaService.UpdatePhoto(c.Request.Context(), userID, fileInfo.FilePath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal update database: " + err.Error()})
		return
	}

	status, _ := h.pesertaService.GetStatus(c.Request.Context(), userID)

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Foto profil berhasil diunggah",
		"url":     fileInfo.FilePath,
		"data":    status,
	})
}

// UpdatePerwalian godoc
// @Summary      Update parent/guardian data
// @Description  Update participant's parent/guardian information
// @Tags         peserta
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.PerwalianRequest true "Parent data request"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /peserta/perwalian [put]
func (h *PesertaHandler) UpdatePerwalian(c *gin.Context) {
	// 1. Get user ID dari context
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// 2. Bind request
	var req models.PerwalianRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	// 3. Call service
	err = h.pesertaService.UpdatePerwalian(c.Request.Context(), userID, &req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	// 4. Return status info for realtime sync
	status, _ := h.pesertaService.GetStatus(c.Request.Context(), userID)

	// 5. Return response
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Data perwalian berhasil diupdate",
		"data":    status,
	})
}

// UploadBerkas godoc
// @Summary      Upload documents
// @Description  Upload participant's required documents
// @Tags         peserta
// @Accept       multipart/form-data
// @Produce      json
// @Security     Bearer
// @Param        kk formData file false "Kartu Keluarga file"
// @Param        akte formData file false "Akte Kelahiran file"
// @Param        kip formData file false "KIP file (optional)"
// @Param        pkh formData file false "PKH file (optional)"
// @Success      200  {object}  object{status=bool,message=string,data=models.BerkasRequest} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /peserta/berkas [put]
func (h *PesertaHandler) UploadBerkas(c *gin.Context) {
	// 1. Get user ID dari context
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// 2. Parse multipart form
	form, err := c.MultipartForm()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Gagal parse form: " + err.Error(),
		})
		return
	}

	peserta, _ := h.pesertaService.GetProfile(c.Request.Context(), userID)
	pesertaNIK := ""
	if peserta != nil {
		pesertaNIK = peserta.NIK
	}

	// 3. Process files
	berkas := &models.BerkasRequest{}

	// Process each file type
	if kk, ok := form.File["kk"]; ok && len(kk) > 0 {
		fileInfo := h.processFileUpload(c, kk[0], "kk", userID, pesertaNIK)
		if fileInfo != nil {
			berkas.KK = fileInfo
		}
	}

	if akte, ok := form.File["akte"]; ok && len(akte) > 0 {
		fileInfo := h.processFileUpload(c, akte[0], "akte", userID, pesertaNIK)
		if fileInfo != nil {
			berkas.Akte = fileInfo
		}
	}

	if kip, ok := form.File["kip"]; ok && len(kip) > 0 {
		fileInfo := h.processFileUpload(c, kip[0], "kip", userID, pesertaNIK)
		if fileInfo != nil {
			berkas.KIP = fileInfo
		}
	}

	if pkh, ok := form.File["pkh"]; ok && len(pkh) > 0 {
		fileInfo := h.processFileUpload(c, pkh[0], "pkh", userID, pesertaNIK)
		if fileInfo != nil {
			berkas.PKH = fileInfo
		}
	}

	if kurangMampu, ok := form.File["kurang_mampu"]; ok && len(kurangMampu) > 0 {
		fileInfo := h.processFileUpload(c, kurangMampu[0], "kurang_mampu", userID, pesertaNIK)
		if fileInfo != nil {
			berkas.KurangMampu = fileInfo
		}
	}

	if raport, ok := form.File["raport"]; ok && len(raport) > 0 {
		fileInfo := h.processFileUpload(c, raport[0], "raport", userID, pesertaNIK)
		if fileInfo != nil {
			berkas.Raport = fileInfo
		}
	}

	if skl, ok := form.File["skl"]; ok && len(skl) > 0 {
		fileInfo := h.processFileUpload(c, skl[0], "skl", userID, pesertaNIK)
		if fileInfo != nil {
			berkas.SKL = fileInfo
		}
	}

	if sertifikat, ok := form.File["sertifikat_prestasi"]; ok && len(sertifikat) > 0 {
		fileInfo := h.processFileUpload(c, sertifikat[0], "sertifikat_prestasi", userID, pesertaNIK)
		if fileInfo != nil {
			berkas.SertifikatPrestasi = fileInfo
		}
	}

	// Update prestasi selection flags if provided (e.g. during Raport upload in Prestasi page)
	acadSel := c.PostForm("academic_selected")
	nonAcadSel := c.PostForm("non_academic_selected")
	if acadSel != "" || nonAcadSel != "" {
		if p, err := h.pesertaService.GetProfile(c.Request.Context(), userID); err == nil && p != nil {
			if acadSel != "" {
				p.AcademicSelected = acadSel == "1"
			}
			if nonAcadSel != "" {
				p.NonAcademicSelected = nonAcadSel == "1"
			}
			// We need a way to save these flags. RecalculatePrestasiScore or a dedicated update can work.
			// Let's use RecalculatePrestasiScore since it updates ps_spmb and it's safe to call.
			_ = h.pesertaService.UpdatePrestasiSelection(c.Request.Context(), userID, p.AcademicSelected, p.NonAcademicSelected)
		}
	}

	// 4. Call service
	err = h.pesertaService.UploadBerkas(c.Request.Context(), userID, berkas)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	// 5. Return status info for realtime sync
	status, _ := h.pesertaService.GetStatus(c.Request.Context(), userID)

	// 6. Return response
	c.JSON(http.StatusOK, gin.H{
		"status":      true,
		"message":     "Berkas berhasil diupload",
		"data":        berkas,
		"status_info": status,
	})
}

// SelectSchool godoc
// @Summary      Select preferred schools
// @Description  Select participant's preferred schools
// @Tags         peserta
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.SchoolSelectionRequest true "School selection request"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /peserta/sekolah [put]
func (h *PesertaHandler) SelectSchool(c *gin.Context) {
	// 1. Get user ID dari context
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// 2. Bind request
	var req models.SchoolSelectionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	// 3. Call service
	err = h.pesertaService.SelectSchool(c.Request.Context(), userID, &req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	// 4. Return status info for realtime sync
	status, _ := h.pesertaService.GetStatus(c.Request.Context(), userID)

	// 5. Return response
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Pilihan sekolah berhasil disimpan",
		"data":    status,
	})
}

// KonfirmasiPendaftaran godoc
// @Summary      Confirm registration
// @Description  Confirm participant's registration
// @Tags         peserta
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /peserta/konfirmasi [post]
func (h *PesertaHandler) KonfirmasiPendaftaran(c *gin.Context) {
	// 1. Get user ID dari context
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// 2. Call service
	err = h.pesertaService.KonfirmasiPendaftaran(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	// 3. Status info
	status, _ := h.pesertaService.GetStatus(c.Request.Context(), userID)

	// 4. Return response
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Pendaftaran berhasil dikonfirmasi",
		"data":    status,
	})
}

// SelectJalur godoc
// @Summary      Select registration jalur
// @Description  Peserta memilih jalur pendaftaran (wajib langkah pertama)
// @Tags         peserta
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        body body object true "IDJalur"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /peserta/jalur [put]
func (h *PesertaHandler) SelectJalur(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	var req struct {
		IDJalur int `json:"id_jalur" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "IDJalur diperlukan"})
		return
	}

	if err := h.pesertaService.SelectJalur(c.Request.Context(), userID, req.IDJalur); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	status, _ := h.pesertaService.GetStatus(c.Request.Context(), userID)

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Jalur berhasil dipilih",
		"data":    status,
	})
}

// GetStatus godoc
// @Summary      Get registration status
// @Description  Get participant's registration status
// @Tags         peserta
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=models.StatusResponse} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /peserta/status [get]
func (h *PesertaHandler) GetStatus(c *gin.Context) {
	// 1. Get user ID dari context
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// 2. Call service
	status, err := h.pesertaService.GetStatus(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Status tidak ditemukan",
		})
		return
	}

	// 3. Return response
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   status,
	})
}

// GetStatusDiterima godoc
// @Summary      Get admission status
// @Description  Get participant's school admission result
// @Tags         peserta
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=models.SekolahDiterima} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /peserta/kelulusan [get]
func (h *PesertaHandler) GetStatusDiterima(c *gin.Context) {
	// 1. Get user ID dari context
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// 2. Call service
	sekolah, err := h.pesertaService.GetStatusDiterima(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Belum ada pengumuman",
		})
		return
	}

	// 3. Return response
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   sekolah,
	})
}

// ResendNotification godoc
// @Summary      Resend registration notification with PDF
// @Description  Resend the registration completion/progress notification with PDF attachment to WhatsApp
// @Tags         peserta
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /peserta/resend-notif [post]
func (h *PesertaHandler) ResendNotification(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	h.pesertaService.SyncAndNotify(c.Request.Context(), userID, "Cetak Bukti")

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Notifikasi sedang dikirim ke WhatsApp Anda",
	})
}

// GetMyRanking godoc
// @Summary      Get my ranking position
// @Description  Get peserta's current ranking position in their selected jalur and sekolah
// @Tags         peserta
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=models.MyRankingResponse} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /peserta/ranking [get]
func (h *PesertaHandler) GetMyRanking(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	result, err := h.pesertaService.GetMyRanking(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "data": result})
}

func (h *PesertaHandler) processFileUpload(c *gin.Context, fileHeader *multipart.FileHeader, fileType string, userID int, nik string) *models.BerkasUpload {
	// 1. Validasi ukuran file
	const maxUploadSize = 100 * 1024 * 1024 // 100 MB
	if fileHeader.Size > maxUploadSize {
		maxSizeMB := maxUploadSize / (1024 * 1024)
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Ukuran file " + fileType + " terlalu besar. Maksimal " + strconv.Itoa(maxSizeMB) + " MB",
		})
		return nil
	}

	// 2. Validasi tipe file
	ext := filepath.Ext(fileHeader.Filename)
	allowedTypes := []string{".jpg", ".jpeg", ".png", ".pdf"}
	allowed := false
	for _, t := range allowedTypes {
		if ext == t {
			allowed = true
			break
		}
	}

	if !allowed {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Tipe file " + fileType + " tidak valid. Hanya JPG, PNG, atau PDF",
		})
		return nil
	}

	// 3. Open file
	file, err := fileHeader.Open()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal membuka file " + fileType,
		})
		return nil
	}
	defer file.Close()

	// 4. Generate object name untuk MinIO
	objectName := storage.GenerateObjectName(userID, fileType, fileHeader.Filename)
	if nik != "" {
		_ = h.minioClient.EnsureFolder(c.Request.Context(), fmt.Sprintf("peserta/%s/", nik))
		objectName = storage.GenerateObjectNameByNIK(nik, fileType, fileHeader.Filename)
	}

	// 5. Get content type
	contentType := storage.GetContentType(fileHeader.Filename)

	// 6. Upload ke MinIO
	// Upload ke MinIO menggunakan MinIO client dari handler
	filePath, err := h.minioClient.UploadFile(c.Request.Context(), objectName, file, fileHeader.Size, contentType)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal upload file " + fileType + " ke MinIO: " + err.Error(),
		})
		return nil
	}

	return &models.BerkasUpload{
		NamaBerkas: fileType,
		FilePath:   filePath,
		FileSize:   fileHeader.Size,
		FileType:   contentType,
	}
}

// GetParentData godoc
// @Summary      Get parent data by NIK
// @Description  Search for existing parent record by NIK to auto-fill forms
// @Tags         peserta
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        nik   path      string  true  "Parent NIK"
// @Success      200  {object}  object{status=bool,data=map[string]interface{}} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /peserta/parent/{nik} [get]
func (h *PesertaHandler) GetParentData(c *gin.Context) {
	nik := c.Param("nik")
	if nik == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "NIK diperlukan",
		})
		return
	}

	data, err := h.pesertaService.GetParentData(c.Request.Context(), nik)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Data orang tua tidak ditemukan",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   data,
	})
}

func (h *PesertaHandler) GetAllPrestasiDocs(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	docs, err := h.pesertaService.GetAllPrestasiDocs(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil data dokumen prestasi",
		})
		return
	}

	for i := range docs {
		if docs[i].UploadedAt.IsZero() && !docs[i].CreatedAt.IsZero() {
			docs[i].UploadedAt = docs[i].CreatedAt
		}
		if docs[i].UpdatedAt.IsZero() && !docs[i].CreatedAt.IsZero() {
			docs[i].UpdatedAt = docs[i].CreatedAt
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   docs,
	})
}

func (h *PesertaHandler) GetPrestasiNilai(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	data, err := h.pesertaService.GetPrestasiNilai(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil data nilai prestasi",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   data,
	})
}

func (h *PesertaHandler) BatchUploadPrestasiDoc(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// Parse metadata JSON array
	var metaList []models.PrestasiDocBatchMetadata
	if metaStr := c.PostForm("metadata"); metaStr != "" {
		if err := json.Unmarshal([]byte(metaStr), &metaList); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"status":  false,
				"message": "Format metadata tidak valid",
			})
			return
		}
	}

	form, err := c.MultipartForm()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Gagal membaca form data",
		})
		return
	}

	files := form.File["files"]
	if len(files) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Tidak ada file yang diunggah",
		})
		return
	}

	peserta, _ := h.pesertaService.GetProfile(c.Request.Context(), userID)
	pesertaNIK := ""
	if peserta != nil {
		pesertaNIK = peserta.NIK
	}

	var results []models.PrestasiDocStatus
	var uploadErrors []string

	for i, file := range files {
		// Get metadata for this file (use index match, or use first if single metadata)
		meta := models.PrestasiDocBatchMetadata{}
		if i < len(metaList) {
			meta = metaList[i]
		} else if len(metaList) == 1 {
			meta = metaList[0]
		}

		fileInfo := h.processFileUpload(c, file, "prestasi_doc", userID, pesertaNIK)
		if fileInfo == nil {
			uploadErrors = append(uploadErrors, fmt.Sprintf("file %d: upload gagal", i+1))
			continue
		}

		clientID := meta.ClientID
		if clientID == "" {
			clientID = fmt.Sprintf("prestasi-%d-%d-%d", userID, i, time.Now().UnixNano())
		}

		doc := &models.PrestasiDoc{
			IDPS:             userID,
			ClientID:         clientID,
			ItemName:         meta.ItemName,
			Section:          meta.Section,
			JenisPrestasi:    meta.JenisPrestasi,
			TingkatPrestasi:  meta.TingkatPrestasi,
			JenisJuara:       meta.JenisJuara,
			KategoriPrestasi: meta.KategoriPrestasi,
			KategoriTKA:      meta.KategoriTKA,
			GroupKey:         meta.GroupKey,
			Nilai:            meta.Nilai,
			FileURL:          fileInfo.FilePath,
			OriginalFilename: file.Filename,
		}
		if meta.Catatan != "" {
			doc.Catatan = &meta.Catatan
		}
		if doc.ItemName == "" {
			doc.ItemName = file.Filename
		}

		if err := h.pesertaService.SavePrestasiDoc(c.Request.Context(), userID, doc); err != nil {
			uploadErrors = append(uploadErrors, fmt.Sprintf("file %d: gagal simpan", i+1))
			continue
		}

		status := &models.PrestasiDocStatus{
			ID:               doc.ID,
			FileURL:          doc.FileURL,
			OriginalFilename: doc.OriginalFilename,
			ItemName:         doc.ItemName,
			JenisPrestasi:    doc.JenisPrestasi,
		}
		results = append(results, *status)
	}

	// Mark prestasi step as complete if at least one file was successfully uploaded
	if len(results) > 0 {
		_ = h.pesertaService.SetCompletePrestasiStatus(c.Request.Context(), userID, 1)
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": fmt.Sprintf("%d file berhasil diunggah", len(results)),
		"data":    results,
		"errors":  uploadErrors,
	})
}

func (h *PesertaHandler) UpdatePrestasiDocSelection(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	docID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID dokumen tidak valid",
		})
		return
	}

	var req models.PrestasiDocSelectionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	if err := h.pesertaService.UpdatePrestasiDocSelection(c.Request.Context(), userID, docID, &req); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Pilihan dokumen berhasil diupdate",
	})
}
