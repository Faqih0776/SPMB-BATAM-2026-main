package handler

import (
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/database"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/service"
	"github.com/spmb/backend/pkg/storage"
	"gorm.io/gorm"
)

type BerkasHandler struct {
	berkasService  service.BerkasService
	pesertaService service.PesertaService
	minioClient    *storage.MinIOClient
	db             *gorm.DB
}

func NewBerkasHandler(berkasService service.BerkasService, pesertaService service.PesertaService, minioClient *storage.MinIOClient) *BerkasHandler {
	return &BerkasHandler{
		berkasService:  berkasService,
		pesertaService: pesertaService,
		db:             database.DB,
		minioClient:    minioClient,
	}
}

// Master Berkas (Public/Peserta) — filter berdasarkan jalur peserta dari JWT
func (h *BerkasHandler) GetAllMasterBerkas(c *gin.Context) {
	// Coba baca jalur dari context (set oleh middleware JWT jika user terautentikasi)
	var jalurID *int
	if jalurInterface, exists := c.Get("id_jalur"); exists {
		if jid, ok := jalurInterface.(int); ok && jid > 0 {
			jalurID = &jid
		}
	}
	// Juga coba dari query param (opsional untuk public)
	if q := c.Query("id_jalur"); q != "" {
		if jid, err := strconv.Atoi(q); err == nil && jid > 0 {
			jalurID = &jid
		}
	}

	list, err := h.berkasService.GetAllMasterBerkas(c.Request.Context(), true, jalurID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": list, "id_jalur": jalurID})
}

// Master Berkas (Super Admin) — tampilkan semua berkas tanpa filter jalur
func (h *BerkasHandler) GetAllMasterBerkasAdmin(c *gin.Context) {
	list, err := h.berkasService.GetAllMasterBerkas(c.Request.Context(), false, nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": list})
}

func (h *BerkasHandler) CreateMasterBerkas(c *gin.Context) {
	var req models.MasterBerkasRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	if err := h.berkasService.CreateMasterBerkas(c.Request.Context(), &req); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Master berkas berhasil dibuat"})
}

func (h *BerkasHandler) UpdateMasterBerkas(c *gin.Context) {
	id, _ := strconv.Atoi(c.Param("id"))
	var req models.MasterBerkasRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	if err := h.berkasService.UpdateMasterBerkas(c.Request.Context(), id, &req); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Master berkas berhasil diupdate"})
}

func (h *BerkasHandler) DeleteMasterBerkas(c *gin.Context) {
	id, _ := strconv.Atoi(c.Param("id"))
	if err := h.berkasService.DeleteMasterBerkas(c.Request.Context(), id); err != nil {
		// Memberikan status code 400 untuk error validasi/business logic
		statusCode := http.StatusInternalServerError
		if strings.Contains(err.Error(), "tidak dapat menghapus") {
			statusCode = http.StatusBadRequest
		}
		c.JSON(statusCode, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Master berkas berhasil dihapus"})
}

// Peserta Berkas
func (h *BerkasHandler) GetPesertaBerkas(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	list, err := h.berkasService.GetPesertaBerkas(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": list})
}

// UploadPesertaBerkas handles uploading a single file for a specific master berkas
func (h *BerkasHandler) UploadPesertaBerkas(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	idBerkas, _ := strconv.Atoi(c.PostForm("id_berkas"))
	if idBerkas == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "id_berkas is required"})
		return
	}

	// 1. Get Master Berkas info for validation (nil = semua jalur, validasi id berkas)
	masterBerkas, err := h.berkasService.GetAllMasterBerkas(c.Request.Context(), true, nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Failed to get master berkas settings"})
		return
	}

	var currentMaster *models.MasterBerkas
	for _, b := range masterBerkas {
		if b.ID == idBerkas {
			currentMaster = b
			break
		}
	}

	if currentMaster == nil {
		c.JSON(http.StatusNotFound, gin.H{"status": false, "message": "Master berkas not found"})
		return
	}

	// 2. Get file from request
	file, fileHeader, err := c.Request.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "File is required"})
		return
	}
	defer file.Close()

	// 3. Validation
	// Size check
	if fileHeader.Size > int64(currentMaster.MaxSizeKB*1024) {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": fmt.Sprintf("File too large. Max %d KB", currentMaster.MaxSizeKB)})
		return
	}

	// 4. Generate object name — format: peserta/{NIK}/{NIK}_{namaDokumen}.{ext}
	var pesertaNIK string
	h.db.Raw("SELECT nik FROM ps_spmb WHERE idps = ?", userID).Scan(&pesertaNIK)
	if pesertaNIK == "" {
		pesertaNIK = fmt.Sprintf("%d", userID)
	}
	_ = h.minioClient.EnsureFolder(c.Request.Context(), fmt.Sprintf("peserta/%s/", pesertaNIK))
	objectName := storage.GenerateObjectNameByNIK(pesertaNIK, currentMaster.NamaBerkas, fileHeader.Filename)
	contentType := storage.GetContentType(fileHeader.Filename)

	// 5. Upload to MinIO
	filePath, err := h.minioClient.UploadFile(c.Request.Context(), objectName, file, fileHeader.Size, contentType)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Failed to upload to storage: " + err.Error()})
		return
	}

	// 6. Save to database
	err = h.berkasService.UploadBerkas(c.Request.Context(), userID, idBerkas, filePath, int(fileHeader.Size))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Failed to save file info to database: " + err.Error()})
		return
	}

	// 6.b Sync Status & Notify
	h.pesertaService.SyncAndNotify(c.Request.Context(), userID, "Unggah Berkas: "+currentMaster.NamaBerkas)

	// 7. Fetch updated berkas list for notification
	var jalurID *int
	if jalurInterface, exists := c.Get("id_jalur"); exists {
		if jid, ok := jalurInterface.(int); ok && jid > 0 {
			jalurID = &jid
		}
	}
	allUploaded, _ := h.berkasService.GetPesertaBerkas(c.Request.Context(), userID)
	allMaster, _ := h.berkasService.GetAllMasterBerkas(c.Request.Context(), true, jalurID)

	uploadedMap := make(map[int]bool)
	for _, ub := range allUploaded {
		uploadedMap[ub.IDBerkas] = true
	}

	missingBerkas := ""
	for _, master := range allMaster {
		if !uploadedMap[master.ID] {
			if master.IsRequired {
				missingBerkas += fmt.Sprintf("❌ %s (WAJIB)\n", master.NamaBerkas)
			} else {
				missingBerkas += fmt.Sprintf("⚠️  %s (Opsional)\n", master.NamaBerkas)
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "File " + currentMaster.NamaBerkas + " berhasil diunggah",
		"data": gin.H{
			"file_path":      filePath,
			"file_size":      fileHeader.Size,
			"total_uploaded": len(allUploaded),
			"total_required": len(allMaster),
			"missing_berkas": missingBerkas,
		},
	})
}

// GetPesertaBerkasAdmin allows admin to view berkas of a specific peserta by ID
func (h *BerkasHandler) GetPesertaBerkasAdmin(c *gin.Context) {
	idParam := c.Param("id")
	if idParam == "" {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID peserta diperlukan"})
		return
	}
	idInt, err := strconv.Atoi(idParam)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID peserta tidak valid"})
		return
	}

	var idps int
	err = database.DB.WithContext(c.Request.Context()).Table("ps_spmb").
		Select("idps").
		Where("id = ? OR idps = ?", idInt, idInt).
		Limit(1).
		Scan(&idps).Error

	if err != nil || idps == 0 {
		idps = idInt
	}

	list, err := h.berkasService.GetPesertaBerkas(c.Request.Context(), idps)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": list})
}

// UpdatePesertaBerkasAdmin updates individual berkas file status
func (h *BerkasHandler) UpdatePesertaBerkasAdmin(c *gin.Context) {
	berkasIDStr := c.Param("berkas_id")
	berkasID, err := strconv.Atoi(berkasIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID berkas tidak valid"})
		return
	}

	var req struct {
		Status  string `json:"status" binding:"required,oneof=PENDING VERIFIED REJECTED"`
		Catatan string `json:"catatan_admin"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	if err := h.berkasService.UpdateBerkasStatus(c.Request.Context(), berkasID, req.Status, req.Catatan); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal update status berkas: " + err.Error()})
		return
	}

	if berkas, err := h.berkasService.GetPesertaBerkasByID(c.Request.Context(), berkasID); err == nil && berkas != nil && h.pesertaService != nil {
		_ = h.pesertaService.NotifyBerkasStatusChange(
			c.Request.Context(),
			berkas.IDPS,
			berkas.MasterBerkas.NamaBerkas,
			req.Status,
			req.Catatan,
		)
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Status berkas berhasil diupdate"})
}

// DeletePesertaBerkasAdmin deletes an individual uploaded berkas record
func (h *BerkasHandler) DeletePesertaBerkasAdmin(c *gin.Context) {
	berkasIDStr := c.Param("berkas_id")
	berkasID, err := strconv.Atoi(berkasIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID berkas tidak valid"})
		return
	}

	if err := h.berkasService.DeletePesertaBerkasAdmin(c.Request.Context(), berkasID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal hapus berkas: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Berkas berhasil dihapus"})
}

// GetFile serves the actual file content from MinIO
func (h *BerkasHandler) GetFile(c *gin.Context) {
	idParam := c.Param("id")
	id, err := strconv.Atoi(idParam)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID berkas tidak valid"})
		return
	}

	// Get berkas info from DB
	berkas, err := h.berkasService.GetPesertaBerkasByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"status": false, "message": "Berkas tidak ditemukan"})
		return
	}

	// Download from MinIO
	data, err := h.minioClient.DownloadFile(c.Request.Context(), berkas.FilePath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil file dari storage"})
		return
	}

	// Get content type
	contentType := storage.GetContentType(berkas.FilePath)

	// Set headers for inline display
	c.Header("Content-Type", contentType)
	c.Header("Content-Disposition", "inline")
	c.Header("Cache-Control", "public, max-age=3600")

	// Serve the file
	c.Data(http.StatusOK, contentType, data)
}
