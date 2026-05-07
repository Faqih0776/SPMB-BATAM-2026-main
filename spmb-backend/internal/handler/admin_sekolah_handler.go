package handler

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/service"
)

func (h *AdminSekolahHandler) resolveSekolahID(c *gin.Context) (int, bool) {
	if sekolahIDVal, exists := c.Get("sekolah_id"); exists && sekolahIDVal != nil {
		if sekolahID, ok := sekolahIDVal.(int); ok && sekolahID > 0 {
			return sekolahID, true
		}
	}

	// Fallback: derive sekolah_id from admin_id (useful if token is missing sekolah_id claim)
	adminIDVal, exists := c.Get("admin_id")
	if !exists || adminIDVal == nil {
		return 0, false
	}
	adminID, ok := adminIDVal.(int)
	if !ok || adminID <= 0 {
		return 0, false
	}

	db := h.sekolahService.GetDB()
	var admin models.AdminUser
	if err := db.WithContext(c.Request.Context()).Select("sekolah_id").First(&admin, adminID).Error; err != nil {
		return 0, false
	}
	if admin.SekolahID == nil || *admin.SekolahID <= 0 {
		return 0, false
	}

	c.Set("sekolah_id", *admin.SekolahID)
	return *admin.SekolahID, true
}

// GetPesertaByJalur returns peserta filtered by jalur for this sekolah
func (h *AdminSekolahHandler) GetPesertaByJalur(c *gin.Context) {
	sekolahID, exists := c.Get("sekolah_id")
	if !exists {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "sekolah_id tidak ditemukan"})
		return
	}
	jalurID, err := strconv.Atoi(c.Param("jalurId"))
	if err != nil || jalurID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "jalurId tidak valid"})
		return
	}
	pesertas, err := h.sekolahService.GetPesertaByJalur(c.Request.Context(), sekolahID.(int), jalurID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": pesertas})
}

// GetPesertaLogs returns audit logs for a specific peserta
func (h *AdminSekolahHandler) GetPesertaLogs(c *gin.Context) {
	pesertaID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "id tidak valid"})
		return
	}

	logs, err := h.auditSvc.GetEntityLogs(c.Request.Context(), "peserta", pesertaID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "data": logs})
}

// GetOperators lists all operators (role=sekolah) for the caller's school
func (h *AdminSekolahHandler) GetOperators(c *gin.Context) {
	sekolahID, exists := c.Get("sekolah_id")
	if !exists {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "sekolah_id tidak ditemukan"})
		return
	}
	operators, err := h.sekolahService.GetOperators(c.Request.Context(), sekolahID.(int))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": operators})
}

// CreateOperator allows kepala_sekolah to create a new operator for their school
func (h *AdminSekolahHandler) CreateOperator(c *gin.Context) {
	adminID, _ := c.Get("admin_id")
	sekolahID, exists := c.Get("sekolah_id")
	if !exists {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "sekolah_id tidak ditemukan"})
		return
	}
	var req service.CreateOperatorRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}
	if err := h.sekolahService.CreateOperator(c.Request.Context(), adminID.(int), sekolahID.(int), &req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"status": true, "message": "Operator berhasil dibuat"})
}

// DeleteOperator removes an operator by kepala_sekolah
func (h *AdminSekolahHandler) DeleteOperator(c *gin.Context) {
	adminID, _ := c.Get("admin_id")
	sekolahID, exists := c.Get("sekolah_id")
	if !exists {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "sekolah_id tidak ditemukan"})
		return
	}
	operatorID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "id tidak valid"})
		return
	}
	if err := h.sekolahService.DeleteOperator(c.Request.Context(), adminID.(int), sekolahID.(int), operatorID); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Operator berhasil dihapus"})
}

// UpdateOperator handles updating operator status by kepala_sekolah
func (h *AdminSekolahHandler) UpdateOperator(c *gin.Context) {
	adminID, _ := c.Get("admin_id")
	sekolahID, exists := c.Get("sekolah_id")
	if !exists {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "sekolah_id tidak ditemukan"})
		return
	}
	operatorID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "id tidak valid"})
		return
	}
	var req service.UpdateOperatorRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}
	if err := h.sekolahService.UpdateOperator(c.Request.Context(), adminID.(int), sekolahID.(int), operatorID, &req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Data operator diperbarui"})
}

// ResetOperatorPassword handles resetting operator password by kepala_sekolah
func (h *AdminSekolahHandler) ResetOperatorPassword(c *gin.Context) {
	adminID, _ := c.Get("admin_id")
	sekolahID, exists := c.Get("sekolah_id")
	if !exists {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "sekolah_id tidak ditemukan"})
		return
	}
	operatorID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "id tidak valid"})
		return
	}
	var req struct {
		NewPassword string `json:"new_password" binding:"required,min=6"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}
	if err := h.sekolahService.ResetOperatorPassword(c.Request.Context(), adminID.(int), sekolahID.(int), operatorID, req.NewPassword); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Password operator berhasil direset"})
}

// LockPenetapanJalur handles final graduation for a jalur by Kepala Sekolah
func (h *AdminSekolahHandler) LockPenetapanJalur(c *gin.Context) {
	adminID, _ := c.Get("admin_id")
	sekolahID, exists := c.Get("sekolah_id")
	if !exists {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "sekolah_id tidak ditemukan"})
		return
	}

	jalurID, err := strconv.Atoi(c.Param("jalurId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "jalurId tidak valid"})
		return
	}

	if err := h.sekolahService.LockPenetapanJalur(c.Request.Context(), adminID.(int), sekolahID.(int), jalurID); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Penetapan kelulusan berhasil dikunci"})
}

// GetJalur returns jalur list.
// For role sekolah/kepala_sekolah, it is automatically filtered by sekolah jenjang.
func (h *AdminSekolahHandler) GetJalur(c *gin.Context) {
	db := h.sekolahService.GetDB()

	normalizeJenjang := func(v string) string {
		v = strings.ToUpper(strings.TrimSpace(v))
		switch {
		case strings.HasPrefix(v, "SD"):
			return "SD"
		case strings.HasPrefix(v, "SMP"):
			return "SMP"
		default:
			return v
		}
	}

	jenjang := normalizeJenjang(c.Query("jenjang"))
	role, _ := c.Get("role")

	// Auto-filter by sekolah jenjang for sekolah/kepala_sekolah if query not provided
	if jenjang == "" {
		if roleStr, ok := role.(string); ok && (roleStr == "sekolah" || roleStr == "kepala_sekolah") {
			if sekolahID, ok := h.resolveSekolahID(c); ok {
				var sekolah models.Sekolah
				if err := db.WithContext(c.Request.Context()).Select("jenjang").First(&sekolah, sekolahID).Error; err == nil {
					jenjang = normalizeJenjang(sekolah.Jenjang)
				}
			}
		}
	}

	type jalurItem struct {
		IDJalur           int    `json:"idjalur" gorm:"column:idjalur"`
		NamaJalur         string `json:"nama_jalur" gorm:"column:nama_jalur"`
		Jenjang           string `json:"jenjang" gorm:"column:jenjang"`
		Status            int    `json:"status" gorm:"column:status"`
		TanggalBuka       string `json:"tanggal_buka" gorm:"column:tanggal_buka"`
		TanggalTutup      string `json:"tanggal_tutup" gorm:"column:tanggal_tutup"`
		TanggalPengumuman string `json:"tanggal_pengumuman" gorm:"column:tanggal_pengumuman"`
		Deskripsi         string `json:"deskripsi" gorm:"column:deskripsi"`
	}

	q := db.WithContext(c.Request.Context()).Table(models.JalurSPMB{}.TableName()).Select("idjalur, nama_jalur, jenjang, status, tanggal_buka, tanggal_tutup, tanggal_pengumuman, deskripsi")
	q = q.Where("idjalur > 0")
	if jenjang != "" {
		q = q.Where("(jenjang IS NULL OR jenjang = '' OR UPPER(jenjang) = UPPER(?))", jenjang)
	}

	var jalurs []jalurItem
	if err := q.Order("urutan_tahap ASC, idjalur ASC").Find(&jalurs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil data jalur"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   jalurs,
	})
}

// GetAnnouncementConfigs returns all announcement configs (kepala sekolah only)
func (h *AdminSekolahHandler) GetAnnouncementConfigs(c *gin.Context) {
	db := h.sekolahService.GetDB()
	_ = db.AutoMigrate(&models.AnnouncementConfig{})

	sekolahID, ok := h.resolveSekolahID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Sekolah ID tidak ditemukan"})
		return
	}

	var configs []models.AnnouncementConfig
	if err := db.WithContext(c.Request.Context()).
		Where("sekolah_id = ?", sekolahID).
		Order("id DESC").Find(&configs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": configs})
}

// UpsertAnnouncementConfig creates or updates an announcement config (kepala sekolah only)
func (h *AdminSekolahHandler) UpsertAnnouncementConfig(c *gin.Context) {
	db := h.sekolahService.GetDB()
	_ = db.AutoMigrate(&models.AnnouncementConfig{})

	type reqBody struct {
		ID               int    `json:"id"`
		JalurID          *int   `json:"jalur_id"`
		Jenjang          string `json:"jenjang"`
		IsOpen           bool   `json:"is_open"`
		TanggalKelulusan string `json:"tanggal_kelulusan"`
		TanggalDiterima  string `json:"tanggal_diterima"`
		TanggalDitolak   string `json:"tanggal_ditolak"`
		Keterangan       string `json:"keterangan"`
	}

	parseDateOnly := func(value string) (*time.Time, error) {
		value = strings.TrimSpace(value)
		if value == "" {
			return nil, nil
		}
		t, err := time.Parse("2006-01-02", value)
		if err != nil {
			return nil, err
		}
		return &t, nil
	}

	var body reqBody
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	if idStr := c.Param("id"); idStr != "" {
		if id, err := strconv.Atoi(idStr); err == nil && id > 0 {
			body.ID = id
		}
	}

	if body.JalurID == nil || *body.JalurID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "jalur_id wajib dipilih"})
		return
	}

	// Normalize jenjang to max 10 chars (DB column size:10)
	normalizeJenjang := func(v string) string {
		v = strings.ToUpper(strings.TrimSpace(v))
		switch {
		case strings.HasPrefix(v, "SD"):
			return "SD"
		case strings.HasPrefix(v, "SMP"):
			return "SMP"
		default:
			if len(v) > 10 {
				return v[:10]
			}
			return v
		}
	}
	body.Jenjang = normalizeJenjang(body.Jenjang)

	tKelulusan, err := parseDateOnly(body.TanggalKelulusan)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "tanggal_kelulusan tidak valid"})
		return
	}
	tDiterima, err := parseDateOnly(body.TanggalDiterima)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "tanggal_diterima tidak valid"})
		return
	}
	tDitolak, err := parseDateOnly(body.TanggalDitolak)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "tanggal_ditolak tidak valid"})
		return
	}

	sekolahID, ok := h.resolveSekolahID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Sekolah ID tidak ditemukan. Pastikan akun Anda terkait dengan sekolah."})
		return
	}

	req := models.AnnouncementConfig{
		ID:               body.ID,
		SekolahID:        sekolahID,
		JalurID:          body.JalurID,
		Jenjang:          body.Jenjang,
		IsOpen:           body.IsOpen,
		TanggalKelulusan: tKelulusan,
		TanggalDiterima:  tDiterima,
		TanggalDitolak:   tDitolak,
		Keterangan:       body.Keterangan,
	}

	if req.ID > 0 {
		if err := db.WithContext(c.Request.Context()).Save(&req).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
			return
		}
	} else {
		if err := db.WithContext(c.Request.Context()).Create(&req).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
			return
		}
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Konfigurasi pengumuman disimpan", "data": req})
}

// DeleteAnnouncementConfig removes an announcement config (kepala sekolah only)
func (h *AdminSekolahHandler) DeleteAnnouncementConfig(c *gin.Context) {
	db := h.sekolahService.GetDB()
	_ = db.AutoMigrate(&models.AnnouncementConfig{})

	id := c.Param("id")
	sekolahID, ok := h.resolveSekolahID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Sekolah ID tidak ditemukan"})
		return
	}

	if err := db.WithContext(c.Request.Context()).
		Where("id = ? AND sekolah_id = ?", id, sekolahID).
		Delete(&models.AnnouncementConfig{}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Konfigurasi pengumuman dihapus"})
}

// AdminSekolahHandler handles admin sekolah operations
type AdminSekolahHandler struct {
	sekolahService *service.AdminSekolahService
	pesertaService service.PesertaService
	auditSvc       *service.AuditService
}

// NewAdminSekolahHandler creates new admin sekolah handler
func NewAdminSekolahHandler(sekolahService *service.AdminSekolahService, pesertaService service.PesertaService, auditSvc *service.AuditService) *AdminSekolahHandler {
	return &AdminSekolahHandler{
		sekolahService: sekolahService,
		pesertaService: pesertaService,
		auditSvc:       auditSvc,
	}
}

// GetPendingPeserta godoc
// @Summary      Get pending peserta for verification
// @Description  Get list of peserta waiting for berkas verification (admin sekolah only)
// @Tags         admin_sekolah
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=[]models.PesertaWithBerkas,count=int} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/sekolah/peserta/pending [get]
func (h *AdminSekolahHandler) GetPendingPeserta(c *gin.Context) {
	// Check role
	roleInterface, _ := c.Get("role")
	role := roleInterface.(string)

	var sekolahID int
	if role == "sekolah" || role == "kepala_sekolah" {
		sekolahIDInterface, exists := c.Get("sekolah_id")
		if !exists {
			c.JSON(http.StatusForbidden, gin.H{
				"status":  false,
				"message": "Akses ditolak. Admin sekolah tidak memiliki sekolah_id",
			})
			return
		}
		sekolahID = sekolahIDInterface.(int)
	} else {
		// For superadmin/dinas, use 0 to signal "all sekolah"
		sekolahID = 0
	}

	// Get jalurid filter if any
	jalurID, _ := strconv.Atoi(c.Query("jalur_id"))

	// Get pending peserta
	pesertas, err := h.sekolahService.GetPesertaBySekolah(c.Request.Context(), sekolahID, jalurID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil data peserta: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   pesertas,
		"count":  len(pesertas),
	})
}

// GetVerifiedPeserta godoc
// @Summary      Get verified peserta
// @Description  Get list of verified peserta (accepted/rejected)
// @Tags         admin_sekolah
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=[]models.PesertaWithBerkas,count=int} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/sekolah/peserta/verified [get]
func (h *AdminSekolahHandler) GetVerifiedPeserta(c *gin.Context) {
	// Check role
	roleInterface, _ := c.Get("role")
	role := roleInterface.(string)

	var sekolahID int
	if role == "sekolah" || role == "kepala_sekolah" {
		sekolahIDInterface, exists := c.Get("sekolah_id")
		if !exists {
			c.JSON(http.StatusForbidden, gin.H{
				"status":  false,
				"message": "Akses ditolak. Admin sekolah tidak memiliki sekolah_id",
			})
			return
		}
		sekolahID = sekolahIDInterface.(int)
	} else {
		sekolahID = 0
	}

	// Get filter
	filter := c.DefaultQuery("filter", "ALL")

	// Get verified peserta
	pesertas, err := h.sekolahService.GetVerifiedPeserta(c.Request.Context(), sekolahID, filter)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil data peserta: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   pesertas,
		"count":  len(pesertas),
	})
}

// GetPesertaDetail godoc
// @Summary      Get peserta detail
// @Description  Get detailed information about a specific peserta
// @Tags         admin_sekolah
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Peserta ID"
// @Success      200  {object}  object{status=bool,data=models.PesertaWithBerkas} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/sekolah/peserta/{id} [get]
func (h *AdminSekolahHandler) GetPesertaDetail(c *gin.Context) {
	// Check role
	roleInterface, _ := c.Get("role")
	role := roleInterface.(string)

	// 1. Resolve sekolah_id (with fallback to DB if not in token)
	sekolahID, ok := h.resolveSekolahID(c)
	if !ok && (role == "sekolah" || role == "kepala_sekolah") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Admin sekolah tidak memiliki sekolah_id yang valid",
		})
		return
	}

	// For non-school roles, sekolahID remains 0 from resolveSekolahID or default
	if role != "sekolah" && role != "kepala_sekolah" {
		sekolahID = 0
	}

	// 2. Get peserta ID from URL parameter
	id := c.Param("id")
	if id == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID peserta diperlukan",
		})
		return
	}

	// 3. Convert ID to int
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID peserta tidak valid",
		})
		return
	}

	// 4. Get peserta detail (with sekolah authorization)
	peserta, err := h.sekolahService.GetPesertaDetail(c.Request.Context(), idInt, sekolahID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Peserta tidak ditemukan atau Anda tidak memiliki akses ke pendaftar ini",
			"error":   err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   peserta,
	})
}

// UpdatePeserta godoc
// @Summary      Update peserta data
// @Description  Update participant profile, documents, and flags for school-owned peserta
// @Tags         admin_sekolah
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Peserta ID"
// @Param        request body models.UpdatePesertaRequest true "Request body"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/sekolah/peserta/{id} [put]
func (h *AdminSekolahHandler) UpdatePeserta(c *gin.Context) {
	roleInterface, _ := c.Get("role")
	role := roleInterface.(string)
	if role != "sekolah" && role != "kepala_sekolah" {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya sekolah atau kepala sekolah yang dapat memperbarui data peserta",
		})
		return
	}

	sekolahID, ok := h.resolveSekolahID(c)
	if !ok {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Admin sekolah tidak memiliki sekolah_id",
		})
		return
	}

	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID peserta tidak valid",
		})
		return
	}

	var req models.UpdatePesertaRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	if err := h.sekolahService.UpdatePeserta(c.Request.Context(), id, sekolahID, &req); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update peserta: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Peserta berhasil diperbarui",
	})
}

// VerifyBerkas godoc
// @Summary      Verify peserta berkas
// @Description  Verify peserta berkas (TERIMA/TOLAK)
// @Tags         admin_sekolah
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Peserta ID"
// @Param        request body models.VerifyBerkasRequest true "Verification request"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/sekolah/peserta/{id}/verify [put]
func (h *AdminSekolahHandler) VerifyBerkas(c *gin.Context) {
	// Check role
	roleInterface, _ := c.Get("role")
	role := roleInterface.(string)

	var sekolahID int
	if role == "sekolah" || role == "kepala_sekolah" {
		sekolahIDInterface, exists := c.Get("sekolah_id")
		if !exists {
			c.JSON(http.StatusForbidden, gin.H{
				"status":  false,
				"message": "Akses ditolak. Admin sekolah tidak memiliki sekolah_id",
			})
			return
		}
		sekolahID = sekolahIDInterface.(int)
	} else {
		sekolahID = 0
	}

	// Get peserta ID from URL parameter
	id := c.Param("id")
	if id == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID peserta diperlukan",
		})
		return
	}

	// Convert ID to int
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID peserta tidak valid",
		})
		return
	}

	// Bind request
	var req models.VerifyBerkasRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	// Get admin_id from context
	adminIDInterface, _ := c.Get("admin_id")
	adminID := adminIDInterface.(int)

	// Verify berkas
	err = h.sekolahService.VerifyBerkas(c.Request.Context(), idInt, sekolahID, adminID, role, &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal verifikasi berkas: " + err.Error(),
		})
		return
	}

	// Simpan status ke context agar audit middleware bisa include di action name
	c.Set("audit_berkas_status", strings.ToUpper(req.Status))
	c.Set("audit_details", fmt.Sprintf("peserta_id=%d status=%s catatan=%s", idInt, req.Status, req.Catatan))

	// Prepare message
	var message string
	statusUpper := strings.ToUpper(req.Status)
	switch statusUpper {
	case "APPROVED", "TERVERIFIKASI":
		message = "Berkas peserta berhasil TERVERIFIKASI"
	case "DITERIMA":
		message = "Peserta berhasil dinyatakan DITERIMA"
	case "REVISI":
		if len(req.DokumenRevisi) > 0 {
			message = fmt.Sprintf("Berkas peserta perlu REVISI. Dokumen: %s. Catatan: %s",
				strings.Join(req.DokumenRevisi, ", "), req.Catatan)
		} else {
			message = fmt.Sprintf("Berkas peserta perlu REVISI. Catatan: %s", req.Catatan)
		}
	default:
		message = fmt.Sprintf("Berkas peserta DITOLAK. Alasan: %s", req.Catatan)
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": message,
	})
}

// UpdatePesertaGranularStatus godoc
// @Summary      Update verification status per section (biodata/orangtua/alamat)
// @Tags         admin_sekolah
// @Produce      json
// @Security     Bearer
// @Param        id path int true "Peserta IDPS"
// @Router       /admin/sekolah/peserta/{id}/status-bagian [put]
func (h *AdminSekolahHandler) UpdatePesertaGranularStatus(c *gin.Context) {
	role, _ := c.Get("role")
	roleStr, _ := role.(string)
	roleStr = strings.TrimSpace(roleStr)
	if roleStr != "sekolah" && roleStr != "kepala_sekolah" {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	sekolahID, ok := h.resolveSekolahID(c)
	if !ok {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak. Admin sekolah tidak memiliki sekolah_id"})
		return
	}

	idInt, err := strconv.Atoi(c.Param("id"))
	if err != nil || idInt <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID peserta tidak valid"})
		return
	}

	if _, err := h.sekolahService.GetPesertaDetail(c.Request.Context(), idInt, sekolahID); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"status": false, "message": "Peserta tidak ditemukan atau Anda tidak memiliki akses ke pendaftar ini", "error": err.Error()})
		return
	}

	var req struct {
		Category string `json:"category" binding:"required"`
		Status   string `json:"status" binding:"required"`
		Reason   string `json:"reason"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	if err := h.pesertaService.UpdateGranularStatus(c.Request.Context(), idInt, req.Category, req.Status, req.Reason); err != nil {
		statusCode := http.StatusInternalServerError
		if strings.Contains(strings.ToLower(err.Error()), "tidak valid") || strings.Contains(strings.ToLower(err.Error()), "wajib diisi") {
			statusCode = http.StatusBadRequest
		}
		c.JSON(statusCode, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Status bagian berhasil diperbarui"})
}

// GetSekolahStatistics godoc
// @Summary      Get sekolah statistics
// @Description  Get statistics for current sekolah
// @Tags         admin_sekolah
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=models.SekolahStat} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/sekolah/statistik [get]
func (h *AdminSekolahHandler) GetSekolahStatistics(c *gin.Context) {
	// Check role
	roleInterface, _ := c.Get("role")
	role := roleInterface.(string)

	var sekolahID int
	if role == "sekolah" || role == "kepala_sekolah" {
		sekolahIDInterface, exists := c.Get("sekolah_id")
		if !exists {
			c.JSON(http.StatusForbidden, gin.H{
				"status":  false,
				"message": "Akses ditolak. Admin sekolah tidak memiliki sekolah_id",
			})
			return
		}
		sekolahID = sekolahIDInterface.(int)
	} else {
		// For superadmin/dinas, allow getting sekolah_id from query param
		sID := c.Query("sekolah_id")
		if sID != "" {
			sekolahID, _ = strconv.Atoi(sID)
		} else {
			// If no query param, they might be viewing a default or it might be an error
			// for now return error if they don't specify which school stats they want
			c.JSON(http.StatusBadRequest, gin.H{
				"status":  false,
				"message": "sekolah_id diperlukan untuk role ini",
			})
			return
		}
	}

	// Get statistics
	stat, err := h.sekolahService.GetSekolahStatistics(c.Request.Context(), sekolahID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil statistik: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   stat,
	})
}

// GetMySekolah godoc
// @Summary      Get my school detail
// @Description  Get detailed information about the school owned by current admin
// @Tags         admin_sekolah
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=models.Sekolah} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/sekolah/my [get]
func (h *AdminSekolahHandler) GetMySekolah(c *gin.Context) {
	sekolahID, _ := c.Get("sekolah_id")
	if sekolahID == nil {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	sekolah, err := h.sekolahService.GetMySekolah(c.Request.Context(), sekolahID.(int))
	if err != nil {
		errStr := strings.ToLower(err.Error())
		if strings.Contains(errStr, "ditemukan") || strings.Contains(errStr, "not found") || strings.Contains(errStr, "266") {
			c.JSON(http.StatusNotFound, gin.H{"status": false, "message": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "data": sekolah})
}

// GetMyCoverage returns read-only kelurahan coverage for the current school.
func (h *AdminSekolahHandler) GetMyCoverage(c *gin.Context) {
	sekolahID, _ := c.Get("sekolah_id")
	if sekolahID == nil {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	sekolah, err := h.sekolahService.GetMySekolah(c.Request.Context(), sekolahID.(int))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	ids := parseIrisanIDs(stringValue(sekolah.Irisan))
	kelurahans := []map[string]interface{}{}
	if len(ids) > 0 {
		h.sekolahService.GetDB().
			Table("ms_kelurahan").
			Select("idkelurahan, namekelurahan, nama_kecamatan").
			Where("idkelurahan IN ?", ids).
			Order("nama_kecamatan ASC, namekelurahan ASC").
			Find(&kelurahans)
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data": gin.H{
			"school_id":      sekolah.ID,
			"school_name":    sekolah.NamaSekolah,
			"coverage_count": len(kelurahans),
			"kelurahans":     kelurahans,
		},
	})
}

// UpdateMySekolah godoc
// @Summary      Update my school detail
// @Description  Update detailed information about the school owned by current admin
// @Tags         admin_sekolah
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.Sekolah true "School data to update"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/sekolah/my [put]
func (h *AdminSekolahHandler) UpdateMySekolah(c *gin.Context) {
	sekolahID, _ := c.Get("sekolah_id")
	if sekolahID == nil {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	var sekolah models.Sekolah
	if err := c.ShouldBindJSON(&sekolah); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	err := h.sekolahService.UpdateMySekolah(c.Request.Context(), sekolahID.(int), &sekolah)
	if err != nil {
		errStr := strings.ToLower(err.Error())
		if strings.Contains(errStr, "ditemukan") || strings.Contains(errStr, "not found") {
			c.JSON(http.StatusNotFound, gin.H{"status": false, "message": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Data sekolah berhasil diperbarui"})
}

// GetSekolahSetting returns per-school configurable settings.
// @Summary      Get school operational settings
// @Description  Get per-school configurable settings (jam buka, jam tutup, etc.)
// @Tags         admin_sekolah
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=object{jam_buka=string,jam_tutup=string,notifikasi_enabled=bool,pesan_welcome=string}} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      500  {object}  map[string]interface{} "internal server error"
// @Router       /admin/sekolah/settings [get]
func (h *AdminSekolahHandler) GetSekolahSetting(c *gin.Context) {
	sekolahIDRaw, exists := c.Get("sekolah_id")
	if !exists || sekolahIDRaw == nil {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Unauthorized: sekolah_id tidak ditemukan"})
		return
	}
	sekolahID := sekolahIDRaw.(int)

	sekolah, err := h.sekolahService.GetMySekolah(c.Request.Context(), sekolahID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	// Default values
	setting := map[string]interface{}{
		// Jam verifikasi dibuat 24 jam (sesuai requirement)
		"jam_buka":           "00:00",
		"jam_tutup":          "23:59",
		"notifikasi_enabled": true,
		"pesan_welcome":      "",
	}

	// Override from irisan if stored there (jam buka/tutup tetap dipaksa 24 jam)
	if sekolah.Irisan != nil && *sekolah.Irisan != "" {
		var stored map[string]interface{}
		if err2 := json.Unmarshal([]byte(*sekolah.Irisan), &stored); err2 == nil {
			if v, ok := stored["_setting"]; ok {
				if settingMap, ok := v.(map[string]interface{}); ok {
					if val, ok := settingMap["notifikasi_enabled"]; ok {
						setting["notifikasi_enabled"] = val
					}
					if val, ok := settingMap["pesan_welcome"]; ok {
						setting["pesan_welcome"] = val
					}
				}
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "data": setting})
}

// UpdateSekolahSetting updates per-school operational settings.
// @Summary      Update school operational settings
// @Description  Update per-school operational settings (jam buka, jam tutup, etc.)
// @Tags         admin_sekolah
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body object{jam_buka=string,jam_tutup=string,notifikasi_enabled=bool,pesan_welcome=string} true "Settings"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      500  {object}  map[string]interface{} "internal server error"
// @Router       /admin/sekolah/settings [put]
func (h *AdminSekolahHandler) UpdateSekolahSetting(c *gin.Context) {
	sekolahIDRaw, exists := c.Get("sekolah_id")
	if !exists || sekolahIDRaw == nil {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Unauthorized: sekolah_id tidak ditemukan"})
		return
	}
	sekolahID := sekolahIDRaw.(int)

	var req struct {
		JamBuka           string `json:"jam_buka"`
		JamTutup          string `json:"jam_tutup"`
		NotifikasiEnabled bool   `json:"notifikasi_enabled"`
		PesanWelcome      string `json:"pesan_welcome"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	// Load current sekolah
	sekolah, err := h.sekolahService.GetMySekolah(c.Request.Context(), sekolahID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	// Merge setting into existing irisan JSON
	existing := map[string]interface{}{}
	if sekolah.Irisan != nil && *sekolah.Irisan != "" {
		_ = json.Unmarshal([]byte(*sekolah.Irisan), &existing)
	}
	existing["_setting"] = map[string]interface{}{
		// Jam verifikasi dibuat 24 jam (dipaksa)
		"jam_buka":           "00:00",
		"jam_tutup":          "23:59",
		"notifikasi_enabled": req.NotifikasiEnabled,
		"pesan_welcome":      req.PesanWelcome,
	}
	newIrisan, _ := json.Marshal(existing)
	irisanStr := string(newIrisan)
	sekolah.Irisan = &irisanStr

	if err := h.sekolahService.UpdateMySekolah(c.Request.Context(), sekolahID, sekolah); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Pengaturan sekolah berhasil disimpan"})
}

// SyncQuota godoc
// @Summary      Sync school quota based on total capacity (admin sekolah)
// @Description  Calculate and sync per-path quotas based on school total_quota and master percentages
// @Tags         admin_sekolah
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        sekolah_id query int false "School ID (required for dinas/superadmin)"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/sekolah/sync-quota [post]
func (h *AdminSekolahHandler) SyncQuota(c *gin.Context) {
	var sekolahID int
	// Try to resolve sekolah_id from context or query parameter
	if sekolahIDRaw, exists := c.Get("sekolah_id"); exists && sekolahIDRaw != nil {
		sekolahID = sekolahIDRaw.(int)
	} else if qID := c.Query("sekolah_id"); qID != "" {
		// Allow dinas/superadmin to pass sekolah_id as query param
		sekolahID, _ = strconv.Atoi(qID)
	}

	if sekolahID == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "sekolah_id diperlukan"})
		return
	}

	if err := h.sekolahService.SyncSchoolQuotas(c.Request.Context(), sekolahID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Kuota berhasil disinkronisasi berdasarkan daya tampung total"})
}

// GetRankingPeserta godoc
// @Summary      Get ranking peserta by jalur
// @Description  Get a ranked list of peserta for a specific sekolah and jalur.
//
//	Sorting strategy:
//	  - Domisili / Zonasi / Afirmasi → distance ASC  (nearest = rank 1)
//	  - Prestasi / others            → created_at ASC (earliest = rank 1)
//
// @Tags         admin_sekolah
// @Produce      json
// @Security     Bearer
// @Param        jalur_id query  int true  "ID Jalur (idjalur dari ms_jalurspmb)"
// @Param        id       path   int false "Sekolah ID – required for dinas/super routes"
// @Success      200  {object}  object{status=bool,data=models.RankingResult} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/sekolah/peserta/ranking [get]
func (h *AdminSekolahHandler) GetRankingPeserta(c *gin.Context) {
	roleInterface, _ := c.Get("role")
	role := roleInterface.(string)

	// ── Resolve sekolahID ────────────────────────────────────────────────────
	// URL param :id takes priority (used by dinas & super routes)
	var sekolahID int
	if idParam := c.Param("id"); idParam != "" {
		sekolahID, _ = strconv.Atoi(idParam)
	}
	// Fall back to the sekolah bound to the current admin account
	if sekolahID == 0 {
		if role == "sekolah" || role == "kepala_sekolah" {
			sekolahIDRaw, exists := c.Get("sekolah_id")
			if !exists {
				c.JSON(http.StatusForbidden, gin.H{
					"status":  false,
					"message": "Akses ditolak: Admin sekolah tidak memiliki sekolah_id",
				})
				return
			}
			sekolahID = sekolahIDRaw.(int)
		} else {
			// dinas/superadmin must supply ?sekolah_id= or use the /:id route
			if qID := c.Query("sekolah_id"); qID != "" {
				sekolahID, _ = strconv.Atoi(qID)
			}
		}
	}

	if sekolahID == 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Parameter sekolah_id diperlukan",
		})
		return
	}

	// ── Resolve jalurID ──────────────────────────────────────────────────────
	jalurIDStr := c.Query("jalur_id")
	if jalurIDStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Parameter jalur_id diperlukan",
		})
		return
	}
	jalurID, err := strconv.Atoi(jalurIDStr)
	if err != nil || jalurID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Parameter jalur_id tidak valid",
		})
		return
	}

	// ── Fetch ranking ────────────────────────────────────────────────────────
	result, err := h.sekolahService.GetRankingPeserta(c.Request.Context(), sekolahID, jalurID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil data ranking: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   result,
	})
}

// GetSekolahNotifikasi returns real notifications for this sekolah.
func (h *AdminSekolahHandler) GetSekolahNotifikasi(c *gin.Context) {
	var sekolahID int

	sekolahIDRaw, exists := c.Get("sekolah_id")
	if exists && sekolahIDRaw != nil {
		sekolahID = sekolahIDRaw.(int)
	} else {
		// Allow dinas/superadmin to pass sekolah_id as query param
		qID := c.Query("sekolah_id")
		if qID != "" {
			sekolahID, _ = strconv.Atoi(qID)
		}
	}

	// If still no sekolah_id, return empty list gracefully
	if sekolahID == 0 {
		c.JSON(http.StatusOK, gin.H{
			"status": true,
			"data":   []interface{}{},
			"count":  0,
		})
		return
	}

	type Notifikasi struct {
		ID        int    `json:"id"`
		Tipe      string `json:"tipe"`
		Judul     string `json:"judul"`
		Pesan     string `json:"pesan"`
		Waktu     string `json:"waktu"`
		IsRead    bool   `json:"is_read"`
		PesertaID *int   `json:"peserta_id,omitempty"`
	}

	notifs := []Notifikasi{}
	notifID := 1

	// 1. Notif for pending verifications (last 10)
	type PendingItem struct {
		ID            int    `gorm:"column:id"`
		Nama          string `gorm:"column:nama"`
		NoPendaftaran string `gorm:"column:no_pendaftaran"`
		CreatedAt     string `gorm:"column:created_at"`
		StatusBerkas  string `gorm:"column:status_berkas"`
		CatatanBerkas string `gorm:"column:catatan_berkas"`
		DokumenRevisi string `gorm:"column:dokumen_revisi"`
	}

	var pendingItems []PendingItem
	h.sekolahService.GetDB().Raw(`
		SELECT
			p.idps as id,
			p.nama_lengkap as nama,
			p.no_pendaftaran,
			DATE_FORMAT(p.updated_at, '%%Y-%%m-%%d %%H:%%i:%%s') as created_at,
			COALESCE(UPPER(p.status_berkas), 'PENDING') as status_berkas,
			COALESCE(p.catatan_berkas, '') as catatan_berkas,
			COALESCE((
				SELECT GROUP_CONCAT(DISTINCT mb.nama_berkas ORDER BY mb.nama_berkas SEPARATOR ', ')
				FROM tr_peserta_berkas tb
				LEFT JOIN ms_berkas mb ON tb.id_berkas = mb.id
				WHERE tb.idps = p.idps
				  AND UPPER(tb.status) IN ('REJECTED', 'DITOLAK')
			), '') as dokumen_revisi
		FROM ps_spmb p
		WHERE p.idsekolah1 = ?
		  AND (
			p.status_berkas IS NULL
			OR UPPER(p.status_berkas) NOT IN ('DITERIMA', 'DITOLAK', 'TERVERIFIKASI', 'APPROVED')
		  )
		ORDER BY p.created_at DESC
		LIMIT 10
	`, sekolahID).Scan(&pendingItems)

	for _, item := range pendingItems {
		idCopy := item.ID
		tipe := "PENDING"
		judul := "Verifikasi Menunggu"
		pesan := fmt.Sprintf("%s membutuhkan verifikasi berkas", item.Nama)

		if strings.ToUpper(strings.TrimSpace(item.StatusBerkas)) == "REVISI" {
			tipe = "REVISI"
			judul = "Berkas Perlu Revisi"
			switch {
			case strings.TrimSpace(item.DokumenRevisi) != "" && strings.TrimSpace(item.CatatanBerkas) != "":
				pesan = fmt.Sprintf("%s perlu revisi pada %s. Catatan: %s", item.Nama, item.DokumenRevisi, item.CatatanBerkas)
			case strings.TrimSpace(item.DokumenRevisi) != "":
				pesan = fmt.Sprintf("%s perlu revisi pada %s", item.Nama, item.DokumenRevisi)
			case strings.TrimSpace(item.CatatanBerkas) != "":
				pesan = fmt.Sprintf("%s perlu revisi. Catatan: %s", item.Nama, item.CatatanBerkas)
			}
		}

		notifs = append(notifs, Notifikasi{
			ID:        notifID,
			Tipe:      tipe,
			Judul:     judul,
			Pesan:     pesan,
			Waktu:     item.CreatedAt,
			IsRead:    false,
			PesertaID: &idCopy,
		})
		notifID++
	}

	// 2. Notif for recent verifications (last 5)
	type VerifiedItem struct {
		ID           int    `gorm:"column:id"`
		Nama         string `gorm:"column:nama"`
		StatusBerkas string `gorm:"column:status_berkas"`
		VerifiedBy   string `gorm:"column:verified_by"`
		UpdatedAt    string `gorm:"column:updated_at"`
	}

	var verifiedItems []VerifiedItem
	h.sekolahService.GetDB().Raw(`
		SELECT p.idps as id, p.nama_lengkap as nama, p.status_berkas, COALESCE(au.username, 'Admin') as verified_by, p.updated_at
		FROM ps_spmb p
		LEFT JOIN admin_users au ON p.verified_by_id = au.id
		WHERE p.idsekolah1 = ?
		  AND p.status_berkas IN ('DITERIMA', 'DITOLAK')
		ORDER BY p.updated_at DESC
		LIMIT 5
	`, sekolahID).Scan(&verifiedItems)

	for _, item := range verifiedItems {
		idCopy := item.ID
		tipe := "DITERIMA"
		judul := "Berkas Diterima"
		if item.StatusBerkas == "DITOLAK" {
			tipe = "DITOLAK"
			judul = "Berkas Ditolak"
		}
		notifs = append(notifs, Notifikasi{
			ID:        notifID,
			Tipe:      tipe,
			Judul:     judul,
			Pesan:     fmt.Sprintf("Berkas %s telah %s oleh %s", item.Nama, item.StatusBerkas, item.VerifiedBy),
			Waktu:     item.UpdatedAt,
			IsRead:    true,
			PesertaID: &idCopy,
		})
		notifID++
	}

	// 3. Quota check notification
	type QuotaInfo struct {
		TotalQuota int `gorm:"column:total_quota"`
		Terisi     int `gorm:"column:terisi"`
	}
	var qi QuotaInfo
	h.sekolahService.GetDB().Raw(`
		SELECT s.total_quota,
			COALESCE((SELECT COUNT(*) FROM ps_spmb WHERE idsekolah1 = s.id AND status_berkas = 'DITERIMA'), 0) as terisi
		FROM ms_sekolah s WHERE s.id = ?
	`, sekolahID).Scan(&qi)

	if qi.TotalQuota > 0 {
		usedPct := (qi.Terisi * 100) / qi.TotalQuota
		if usedPct >= 80 {
			notifs = append(notifs, Notifikasi{
				ID:     notifID,
				Tipe:   "KUOTA",
				Judul:  "Peringatan Kuota",
				Pesan:  fmt.Sprintf("Kuota sekolah sudah terisi %d%% (%d dari %d)", usedPct, qi.Terisi, qi.TotalQuota),
				Waktu:  "",
				IsRead: false,
			})
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   notifs,
		"count":  len(notifs),
	})
}

// GetAuditLogs returns audit logs scoped to this sekolah.
// Sekolah role: hanya log milik sekolah sendiri.
// Dinas/superadmin: semua log (tanpa filter sekolah).
func (h *AdminSekolahHandler) GetAuditLogs(c *gin.Context) {
	roleRaw, _ := c.Get("role")
	role, _ := roleRaw.(string)

	sekolahID := 0
	if role == "sekolah" {
		raw, exists := c.Get("sekolah_id")
		if !exists {
			c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak: sekolah_id tidak ditemukan"})
			return
		}
		sekolahID = raw.(int)
	}

	pageStr := c.DefaultQuery("page", "1")
	page, _ := strconv.Atoi(pageStr)
	filter := c.Query("filter")

	logs, total, err := h.auditSvc.GetLogs(c.Request.Context(), page, 30, filter, role, sekolahID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil audit logs: " + err.Error()})
		return
	}

	perPage := 30
	totalPages := (int(total) + perPage - 1) / perPage

	todayCount := h.auditSvc.GetTodayCount(c.Request.Context())
	weekCount := h.auditSvc.GetWeekCount(c.Request.Context())

	c.JSON(http.StatusOK, gin.H{
		"status":     true,
		"data":       logs,
		"count":      len(logs),
		"total":      total,
		"page":       page,
		"totalPages": totalPages,
		"stats": gin.H{
			"total": total,
			"today": todayCount,
			"week":  weekCount,
		},
	})
}

// GetNilaiPrestasi returns nilai prestasi for a peserta
func (h *AdminSekolahHandler) GetNilaiPrestasi(c *gin.Context) {
	idps, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(400, gin.H{"status": false, "message": "ID tidak valid"})
		return
	}
	data, err := h.sekolahService.GetNilaiPrestasi(c.Request.Context(), idps)
	if err != nil {
		c.JSON(500, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(200, gin.H{"status": true, "data": data})
}

// UpsertNilaiPrestasi saves/replaces nilai prestasi for a peserta
func (h *AdminSekolahHandler) UpsertNilaiPrestasi(c *gin.Context) {
	idps, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(400, gin.H{"status": false, "message": "ID tidak valid"})
		return
	}
	adminIDRaw, _ := c.Get("admin_id")
	adminID, _ := adminIDRaw.(int)

	var req models.UpsertPrestasiNilaiRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{"status": false, "message": "Request tidak valid: " + err.Error()})
		return
	}
	if err := h.sekolahService.UpsertNilaiPrestasi(c.Request.Context(), idps, adminID, req); err != nil {
		c.JSON(500, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(200, gin.H{"status": true, "message": "Nilai prestasi berhasil disimpan"})
}

// GetExport exports verified peserta data for the current sekolah
func (h *AdminSekolahHandler) GetExport(c *gin.Context) {
	sekolahIDRaw, exists := c.Get("sekolah_id")
	if !exists {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "sekolah_id tidak ditemukan"})
		return
	}
	sekolahID := sekolahIDRaw.(int)
	format := c.DefaultQuery("format", "excel")

	data, err := h.sekolahService.ExportPeserta(c.Request.Context(), sekolahID, format)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengekspor data: " + err.Error()})
		return
	}

	ext := "xlsx"
	contentType := "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
	if format == "csv" {
		ext = "csv"
		contentType = "text/csv"
	}
	filename := fmt.Sprintf("laporan-peserta-%s.%s", time.Now().Format("2006-01-02"), ext)
	c.Header("Content-Disposition", "attachment; filename="+filename)
	c.Data(http.StatusOK, contentType, data)
}
