package handler

import (
	"bytes"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/service"
)

var _ = models.PesertaWithBerkas{}

// AdminDinasHandler handles admin dinas operations
type AdminDinasHandler struct {
	dinasService   *service.AdminDinasService
	pesertaService service.PesertaService
	auditSvc       *service.AuditService
}

// NewAdminDinasHandler creates new admin dinas handler
func NewAdminDinasHandler(dinasService *service.AdminDinasService, pesertaService service.PesertaService, auditSvc *service.AuditService) *AdminDinasHandler {
	return &AdminDinasHandler{
		dinasService:   dinasService,
		pesertaService: pesertaService,
		auditSvc:       auditSvc,
	}
}

// isDinasOrSuper helper: izinkan role dinas dan superadmin
func isDinasOrSuper(c *gin.Context) bool {
	roleInterface, exists := c.Get("role")
	if !exists {
		return false
	}
	role := roleInterface.(string)
	return role == "dinas" || role == "superadmin"
}

// GetAllSekolah godoc
// @Summary      Get all sekolah with statistics (admin dinas)
// @Tags         admin_dinas
// @Produce      json
// @Security     Bearer
// @Param        jenjang query string true "Jenjang (SD/SMP)"
// @Success      200  {object}  object{status=bool,data=[]models.Sekolah,count=int} "success"
// @Router       /admin/dinas/sekolah [get]
func (h *AdminDinasHandler) GetAllSekolah(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}
	jenjang := strings.TrimSpace(c.Query("jenjang"))
	if strings.EqualFold(jenjang, "ALL") {
		jenjang = ""
	}
	kecamatan := c.Query("kecamatan")

	sekolahs, err := h.dinasService.GetAllSekolah(c.Request.Context(), jenjang, kecamatan)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil data sekolah: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": sekolahs, "count": len(sekolahs)})
}

// GetGlobalStatistics godoc
// @Summary      Get global statistics (admin dinas)
// @Tags         admin_dinas
// @Produce      json
// @Security     Bearer
// @Param        jenjang query string true "Jenjang (SD/SMP)"
// @Router       /admin/dinas/statistik [get]
func (h *AdminDinasHandler) GetGlobalStatistics(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}
	jenjang := c.Query("jenjang")
	if jenjang == "" {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Parameter jenjang diperlukan (SD/SMP)"})
		return
	}
	stat, err := h.dinasService.GetGlobalStatistics(c.Request.Context(), jenjang)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil statistik: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": stat})
}

// GetAllPeserta godoc
// @Summary      Get all peserta (admin dinas)
// @Tags         admin_dinas
// @Produce      json
// @Security     Bearer
// @Param        jenjang query string false "Jenjang (SD/SMP), default: SMP"
// @Param        limit query int false "Limit data, default: 10"
// @Param        offset query int false "Offset data, default: 0"
// @Param        sekolah_id query int false "Filter by Sekolah ID"
// @Param        jalur_id query int false "Filter by Jalur ID"
// @Param        status query string false "Filter by Status (DITERIMA/CADANGAN/TIDAK_DITERIMA/ALL), default: ALL"
// @Param        kecamatan query string false "Filter by Kecamatan"
// @Success      200  {object}  object{status=bool,data=[]models.PesertaWithBerkas,count=int,limit=int,offset=int} "success"
// @Router       /admin/dinas/peserta [get]
func (h *AdminDinasHandler) GetAllPeserta(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}
	jenjang := c.DefaultQuery("jenjang", "SMP")
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
	sekolahID, _ := strconv.Atoi(c.DefaultQuery("sekolah_id", "0"))
	jalurID, _ := strconv.Atoi(c.DefaultQuery("jalur_id", "0"))
	status := c.DefaultQuery("status", "ALL")
	kecamatan := c.Query("kecamatan")

	pesertas, err := h.dinasService.GetAllPeserta(c.Request.Context(), jenjang, limit, offset, sekolahID, jalurID, status, kecamatan)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil data peserta: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": pesertas, "count": len(pesertas), "limit": limit, "offset": offset})
}

// GetSekolahDetail godoc
// @Summary      Get sekolah detail with peserta (admin dinas)
// @Tags         admin_dinas
// @Produce      json
// @Security     Bearer
// @Param        id path int true "Sekolah ID"
// @Router       /admin/dinas/sekolah/{id}/detail [get]
func (h *AdminDinasHandler) GetSekolahDetail(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}
	idInt, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID sekolah tidak valid"})
		return
	}
	detail, err := h.dinasService.GetSekolahDetail(c.Request.Context(), idInt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil detail sekolah: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": detail})
}

// GetLaporanPerJalur godoc
// @Summary      Get laporan per jalur (admin dinas)
// @Tags         admin_dinas
// @Produce      json
// @Security     Bearer
// @Param        jenjang query string false "Jenjang (SD/SMP)"
// @Router       /admin/dinas/laporan-jalur [get]
func (h *AdminDinasHandler) GetLaporanPerJalur(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}
	jenjang := c.DefaultQuery("jenjang", "SMP")
	laporan, err := h.dinasService.GetLaporanPerJalur(c.Request.Context(), jenjang)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil laporan jalur: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": laporan, "count": len(laporan)})
}

// GetTrendAnalysis godoc
// @Summary      Get trend analysis pendaftaran (admin dinas)
// @Tags         admin_dinas
// @Produce      json
// @Security     Bearer
// @Param        jenjang query string false "Jenjang (SD/SMP)"
// @Param        kecamatan query string false "Nama Kecamatan"
// @Router       /admin/dinas/trend [get]
func (h *AdminDinasHandler) GetTrendAnalysis(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}
	jenjang := c.Query("jenjang")
	kecamatan := c.Query("kecamatan")
	trend, err := h.dinasService.GetTrendAnalysis(c.Request.Context(), jenjang, kecamatan)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil data trend: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": trend})
}

// GetAuditTrail godoc
// @Summary      Get audit trail (admin dinas)
// @Tags         admin_dinas
// @Produce      json
// @Security     Bearer
// @Router       /admin/dinas/audit [get]
func (h *AdminDinasHandler) GetAuditTrail(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	pageStr := c.DefaultQuery("page", "1")
	page, _ := strconv.Atoi(pageStr)
	filter := c.Query("filter")

	logs, total, err := h.auditSvc.GetLogs(c.Request.Context(), page, 50, filter, "dinas", 0)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mengambil audit trail: " + err.Error()})
		return
	}

	todayCount := h.auditSvc.GetTodayCount(c.Request.Context())
	weekCount := h.auditSvc.GetWeekCount(c.Request.Context())
	activeAdmins := h.auditSvc.GetActiveAdminCount(c.Request.Context())

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   logs,
		"count":  len(logs),
		"total":  total,
		"page":   page,
		"stats": gin.H{
			"total":         total,
			"today":         todayCount,
			"week":          weekCount,
			"active_admins": activeAdmins,
		},
	})
}

// CompareSchools godoc
// @Summary      Compare two schools statistics (admin dinas)
// @Tags         admin_dinas
// @Produce      json
// @Security     Bearer
// @Param        sekolah1 query int true "Sekolah 1 ID"
// @Param        sekolah2 query int true "Sekolah 2 ID"
// @Router       /admin/dinas/compare [get]
func (h *AdminDinasHandler) CompareSchools(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}
	s1, err := strconv.Atoi(c.Query("sekolah1"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Parameter sekolah1 tidak valid"})
		return
	}
	s2, err := strconv.Atoi(c.Query("sekolah2"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Parameter sekolah2 tidak valid"})
		return
	}
	result, err := h.dinasService.CompareSchools(c.Request.Context(), s1, s2)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal membandingkan sekolah: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": result})
}

// ExportLaporan godoc
// @Summary      Export laporan gabungan (admin dinas)
// @Tags         admin_dinas
// @Produce      json
// @Security     Bearer
// @Param        jenjang query string false "Jenjang (SD/SMP), default: SMP"
// @Param        format query string false "Format (excel/csv/json), default: json"
// @Param        type query string false "Tipe Data (sekolah/peserta/jalur), default: all"
// @Router       /admin/dinas/export-laporan [get]
func (h *AdminDinasHandler) ExportLaporan(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}
	jenjang := c.DefaultQuery("jenjang", "SMP")
	format := c.DefaultQuery("format", "json")
	exportType := c.DefaultQuery("type", "all")
	sekolahID, _ := strconv.Atoi(c.DefaultQuery("sekolah_id", "0"))
	jalurID, _ := strconv.Atoi(c.DefaultQuery("jalur_id", "0"))
	status := c.DefaultQuery("status", "ALL")

	// Jika format excel atau csv, panggil service export langsung
	if format == "excel" || format == "csv" {
		if exportType == "all" {
			exportType = "sekolah" // Default ke sekolah jika all tapi minta file
		}

		kecamatan := c.Query("kecamatan")

		data, err := h.dinasService.GetExport(c.Request.Context(), exportType, jenjang, format, sekolahID, jalurID, status, kecamatan)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal export: " + err.Error()})
			return
		}

		filename := fmt.Sprintf("Laporan_%s_%s", exportType, jenjang)
		if sekolahID > 0 {
			filename += fmt.Sprintf("_Sekolah%d", sekolahID)
		}
		if jalurID > 0 {
			filename += fmt.Sprintf("_Jalur%d", jalurID)
		}
		if status != "ALL" {
			filename += fmt.Sprintf("_%s", status)
		}
		filename += "_" + time.Now().Format("20060102")
		contentType := "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
		ext := ".xlsx"
		if format == "csv" {
			contentType = "text/csv"
			ext = ".csv"
		}

		c.Header("Content-Description", "File Transfer")
		c.Header("Content-Transfer-Encoding", "binary")
		c.Header("Content-Disposition", "attachment; filename="+filename+ext)
		c.Header("Content-Type", contentType)
		c.Data(http.StatusOK, contentType, data)
		return
	}

	// Default: Return JSON statistics
	stat, _ := h.dinasService.GetGlobalStatistics(c.Request.Context(), jenjang)
	laporan, _ := h.dinasService.GetLaporanPerJalur(c.Request.Context(), jenjang)
	sekolahs, _ := h.dinasService.GetAllSekolah(c.Request.Context(), jenjang, "")
	jalurMaster, _ := h.dinasService.GetJalurMaster(c.Request.Context(), jenjang)

	c.JSON(http.StatusOK, gin.H{
		"status":        true,
		"jenjang":       jenjang,
		"statistik":     stat,
		"laporan_jalur": laporan,
		"sekolah":       sekolahs,
		"jalur_master":  jalurMaster,
	})
}

// GetKuotaDetail returns utilisasi daya tampung per jenjang × jalur × sekolah
func (h *AdminDinasHandler) GetKuotaDetail(c *gin.Context) {
	jenjang := c.DefaultQuery("jenjang", "")
	rows, err := h.dinasService.GetKuotaDetail(c.Request.Context(), jenjang)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": rows, "count": len(rows)})
}

// GetLinks returns list of links managed by dinas
func (h *AdminDinasHandler) GetLinks(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   []interface{}{},
	})
}

// CreateLink creates a new link
func (h *AdminDinasHandler) CreateLink(c *gin.Context) {
	var req gin.H
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{
		"status":  true,
		"message": "Tautan berhasil dibuat",
		"data": gin.H{
			"id": 1,
		},
	})
}

// UpdateLink updates an existing link
func (h *AdminDinasHandler) UpdateLink(c *gin.Context) {
	var req gin.H
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Tautan berhasil diperbarui",
	})
}

// DeleteLink deletes a link
func (h *AdminDinasHandler) DeleteLink(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Tautan berhasil dihapus",
	})
}

// GetDinasAdmins returns list of dinas admins
func (h *AdminDinasHandler) GetDinasAdmins(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	admins, err := h.dinasService.GetDinasAdmins(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil data admin: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   admins,
		"count":  len(admins),
	})
}

// CreateDinasAdmin creates a new dinas admin
func (h *AdminDinasHandler) CreateDinasAdmin(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	var req service.DinasAdminFormRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	if err := h.dinasService.CreateDinasAdmin(c.Request.Context(), &req); err != nil {
		status := http.StatusBadRequest
		if err == service.ErrAdminExists || err == service.ErrEmailExists || err == service.ErrPhoneExists {
			status = http.StatusConflict
		}
		c.JSON(status, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"status": true, "message": "Admin berhasil dibuat"})
}

// UpdateDinasAdmin updates an existing dinas admin
func (h *AdminDinasHandler) UpdateDinasAdmin(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	idInt, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID admin tidak valid"})
		return
	}

	var req service.DinasAdminFormRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	if err := h.dinasService.UpdateDinasAdmin(c.Request.Context(), idInt, &req); err != nil {
		status := http.StatusBadRequest
		if err == service.ErrAdminNotFound {
			status = http.StatusNotFound
		} else if err == service.ErrAdminExists || err == service.ErrEmailExists || err == service.ErrPhoneExists {
			status = http.StatusConflict
		}
		c.JSON(status, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Admin berhasil diperbarui"})
}

// DeleteDinasAdmin deletes a dinas admin
func (h *AdminDinasHandler) DeleteDinasAdmin(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	idInt, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID admin tidak valid"})
		return
	}

	if err := h.dinasService.DeleteDinasAdmin(c.Request.Context(), idInt); err != nil {
		status := http.StatusInternalServerError
		if err == service.ErrAdminNotFound {
			status = http.StatusNotFound
		}
		c.JSON(status, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Admin berhasil dihapus"})
}

// ResetDinasAdminPassword resets an existing dinas admin password
func (h *AdminDinasHandler) ResetDinasAdminPassword(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	idInt, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID admin tidak valid"})
		return
	}

	var req struct {
		NewPassword string `json:"new_password" binding:"required,min=6"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Request tidak valid: " + err.Error()})
		return
	}

	if err := h.dinasService.ResetDinasAdminPassword(c.Request.Context(), idInt, req.NewPassword); err != nil {
		status := http.StatusInternalServerError
		if err == service.ErrAdminNotFound {
			status = http.StatusNotFound
		}
		c.JSON(status, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Password berhasil direset"})
}

// ImportDinasAdminsFromExcel handles Excel upload for bulk dinas admin creation
func (h *AdminDinasHandler) ImportDinasAdminsFromExcel(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	file, _, err := c.Request.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "file tidak ditemukan di form"})
		return
	}
	defer file.Close()

	buf := new(bytes.Buffer)
	if _, err := buf.ReadFrom(file); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "gagal membaca file"})
		return
	}

	results, err := h.dinasService.ImportDinasAdminsFromExcel(c.Request.Context(), buf.Bytes())
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	success := 0
	for _, r := range results {
		if r.Success {
			success++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": fmt.Sprintf("%d dari %d admin berhasil diimport", success, len(results)),
		"data":    results,
	})
}

// UpdatePesertaGranularStatus godoc
// @Summary      Update verification status per section (biodata/orangtua/alamat)
// @Tags         admin_dinas
// @Produce      json
// @Security     Bearer
// @Param        id path int true "Peserta IDPS"
// @Router       /admin/dinas/peserta/{id}/status-bagian [put]
func (h *AdminDinasHandler) UpdatePesertaGranularStatus(c *gin.Context) {
	if !isDinasOrSuper(c) {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	idInt, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID peserta tidak valid"})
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
