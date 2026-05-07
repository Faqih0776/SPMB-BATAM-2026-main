package handler

import (
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/service"
)

// AutoAssignHandler handles auto-assign operations
type AutoAssignHandler struct {
	autoAssignService service.AutoAssignService
}

// NewAutoAssignHandler creates new auto-assign handler
func NewAutoAssignHandler(autoAssignService service.AutoAssignService) *AutoAssignHandler {
	return &AutoAssignHandler{
		autoAssignService: autoAssignService,
	}
}

// isDinasAdminForAutoAssign helper: check if user is dinas or superadmin
func isDinasAdminForAutoAssign(c *gin.Context) bool {
	roleInterface, exists := c.Get("role")
	if !exists {
		return false
	}
	role := roleInterface.(string)
	return role == "dinas" || role == "superadmin"
}

// getAdminID helper: extract admin ID from context
func getAdminID(c *gin.Context) int {
	adminIDInterface, exists := c.Get("admin_id")
	if !exists {
		return 0
	}
	adminID, ok := adminIDInterface.(int)
	if !ok {
		return 0
	}
	return adminID
}

// StartAutoAssignPilihan3 godoc
// @Summary      Start auto-assign pilihan 3 batch
// @Description  Memulai proses auto-assignment pilihan 3 untuk peserta yang kuota pilihan 1&2 penuh
// @Tags         auto_assign
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.AutoAssignRequest true "Auto-assign request"
// @Success      200  {object}  object{status=bool,data=models.AutoAssignResponse} "success"
// @Failure      400  {object}  object{status=bool,message=string} "bad request"
// @Failure      401  {object}  object{status=bool,message=string} "unauthorized"
// @Failure      500  {object}  object{status=bool,message=string} "internal server error"
// @Router       /admin/dinas/auto-assign-pilihan-3 [post]
func (h *AutoAssignHandler) StartAutoAssignPilihan3(c *gin.Context) {
	// Check authorization
	if !isDinasAdminForAutoAssign(c) {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya admin dinas atau superadmin yang dapat melakukan auto-assign",
		})
		return
	}

	// Parse request
	var req models.AutoAssignRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": fmt.Sprintf("Request tidak valid: %v", err),
		})
		return
	}

	// Validate request
	if req.Jenjang != "SD" && req.Jenjang != "SMP" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Jenjang harus 'SD' atau 'SMP'",
		})
		return
	}

	// Set defaults
	if req.MaxRadiusKM <= 0 {
		req.MaxRadiusKM = 5.0
	}
	if req.MaxRadiusKM > 50 {
		req.MaxRadiusKM = 50.0 // Max 50 km
	}

	// Get admin ID
	adminID := getAdminID(c)

	// Start auto-assign batch
	response, err := h.autoAssignService.StartAutoAssign(c.Request.Context(), &req, adminID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": fmt.Sprintf("Gagal memulai auto-assign: %v", err),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   response,
	})
}

// GetAutoAssignBatchStatus godoc
// @Summary      Get auto-assign batch status
// @Description  Mengambil status dan progress batch auto-assign
// @Tags         auto_assign
// @Produce      json
// @Security     Bearer
// @Param        batch_id path string true "Batch ID"
// @Success      200  {object}  object{status=bool,data=models.AutoAssignStatusResponse} "success"
// @Failure      400  {object}  object{status=bool,message=string} "bad request"
// @Failure      401  {object}  object{status=bool,message=string} "unauthorized"
// @Failure      404  {object}  object{status=bool,message=string} "not found"
// @Failure      500  {object}  object{status=bool,message=string} "internal server error"
// @Router       /admin/dinas/auto-assign-pilihan-3/status/:batch_id [get]
func (h *AutoAssignHandler) GetAutoAssignBatchStatus(c *gin.Context) {
	// Check authorization
	if !isDinasAdminForAutoAssign(c) {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak",
		})
		return
	}

	batchID := c.Param("batch_id")
	if batchID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "batch_id tidak boleh kosong",
		})
		return
	}

	// Get batch status
	status, err := h.autoAssignService.GetBatchStatus(c.Request.Context(), batchID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": fmt.Sprintf("Batch tidak ditemukan: %v", err),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   status,
	})
}

// GetAutoAssignBatchLogs godoc
// @Summary      Get auto-assign batch logs
// @Description  Mengambil detail logs untuk setiap peserta dalam batch
// @Tags         auto_assign
// @Produce      json
// @Security     Bearer
// @Param        batch_id path string true "Batch ID"
// @Param        limit query int false "Limit (default: 20)"
// @Param        offset query int false "Offset (default: 0)"
// @Param        status query string false "Filter by status (SUCCESS/FAILED/SKIPPED)"
// @Success      200  {object}  object{status=bool,data=[]models.AutoAssignLogResponse,count=int,limit=int,offset=int} "success"
// @Failure      400  {object}  object{status=bool,message=string} "bad request"
// @Failure      401  {object}  object{status=bool,message=string} "unauthorized"
// @Failure      404  {object}  object{status=bool,message=string} "not found"
// @Failure      500  {object}  object{status=bool,message=string} "internal server error"
// @Router       /admin/dinas/auto-assign-pilihan-3/logs/:batch_id [get]
func (h *AutoAssignHandler) GetAutoAssignBatchLogs(c *gin.Context) {
	// Check authorization
	if !isDinasAdminForAutoAssign(c) {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak",
		})
		return
	}

	batchID := c.Param("batch_id")
	if batchID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "batch_id tidak boleh kosong",
		})
		return
	}

	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))

	// Validate pagination
	if limit <= 0 || limit > 100 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}

	// Get logs
	logs, err := h.autoAssignService.GetBatchLogs(c.Request.Context(), batchID, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": fmt.Sprintf("Gagal mengambil logs: %v", err),
		})
		return
	}

	if logs == nil {
		logs = make([]models.AutoAssignLogResponse, 0)
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   logs,
		"count":  len(logs),
		"limit":  limit,
		"offset": offset,
	})
}

// RetryAutoAssignNotifications godoc
// @Summary      Retry auto-assign notifications
// @Description  Mengirim ulang notifikasi yang belum terkirim
// @Tags         auto_assign
// @Produce      json
// @Security     Bearer
// @Param        batch_id path string true "Batch ID"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  object{status=bool,message=string} "bad request"
// @Failure      401  {object}  object{status=bool,message=string} "unauthorized"
// @Failure      500  {object}  object{status=bool,message=string} "internal server error"
// @Router       /admin/dinas/auto-assign-pilihan-3/retry-notifications/:batch_id [post]
func (h *AutoAssignHandler) RetryAutoAssignNotifications(c *gin.Context) {
	// Check authorization
	if !isDinasAdminForAutoAssign(c) {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak",
		})
		return
	}

	batchID := c.Param("batch_id")
	if batchID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "batch_id tidak boleh kosong",
		})
		return
	}

	// Retry notifications
	err := h.autoAssignService.RetryPendingNotifications(c.Request.Context(), batchID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": fmt.Sprintf("Gagal retry notifikasi: %v", err),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Notifikasi diproses ulang",
	})
}

// GetAutoAssignHistory godoc
// @Summary      Get auto-assign batch history
// @Description  Mengambil riwayat batch auto-assign
// @Tags         auto_assign
// @Produce      json
// @Security     Bearer
// @Param        jenjang query string false "Filter by jenjang (SD/SMP)"
// @Param        limit query int false "Limit (default: 20)"
// @Param        offset query int false "Offset (default: 0)"
// @Success      200  {object}  object{status=bool,data=[]object,count=int} "success"
// @Failure      401  {object}  object{status=bool,message=string} "unauthorized"
// @Failure      500  {object}  object{status=bool,message=string} "internal server error"
// @Router       /admin/dinas/auto-assign-pilihan-3/history [get]
func (h *AutoAssignHandler) GetAutoAssignHistory(c *gin.Context) {
	// Check authorization
	if !isDinasAdminForAutoAssign(c) {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak",
		})
		return
	}

	jenjang := c.Query("jenjang")
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))

	// Validate pagination
	if limit <= 0 || limit > 100 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}

	// TODO: Implement history retrieval from repository
	// For now, return empty list
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   []interface{}{},
		"count":  0,
		"limit":  limit,
		"offset": offset,
		"filters": gin.H{
			"jenjang": jenjang,
		},
	})
}

// GetAutoAssignStatistics godoc
// @Summary      Get auto-assign statistics
// @Description  Mengambil statistik auto-assign untuk periode tertentu
// @Tags         auto_assign
// @Produce      json
// @Security     Bearer
// @Param        jenjang query string false "Filter by jenjang (SD/SMP)"
// @Param        start_date query string false "Start date (YYYY-MM-DD)"
// @Param        end_date query string false "End date (YYYY-MM-DD)"
// @Success      200  {object}  object{status=bool,data=object} "success"
// @Failure      401  {object}  object{status=bool,message=string} "unauthorized"
// @Failure      500  {object}  object{status=bool,message=string} "internal server error"
// @Router       /admin/dinas/auto-assign-pilihan-3/statistics [get]
func (h *AutoAssignHandler) GetAutoAssignStatistics(c *gin.Context) {
	// Check authorization
	if !isDinasAdminForAutoAssign(c) {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak",
		})
		return
	}

	jenjang := c.Query("jenjang")
	startDateStr := c.Query("start_date")
	endDateStr := c.Query("end_date")

	// Parse dates jika ada
	var startDate, endDate time.Time
	if startDateStr != "" {
		if t, err := time.Parse("2006-01-02", startDateStr); err == nil {
			startDate = t
		}
	}
	if endDateStr != "" {
		if t, err := time.Parse("2006-01-02", endDateStr); err == nil {
			endDate = t
		}
	}

	// TODO: Implement statistics calculation
	stats := gin.H{
		"total_batches":       0,
		"total_assigned":      0,
		"total_failed":        0,
		"total_skipped":       0,
		"success_rate":        0.0,
		"avg_processing_time": 0,
		"by_reason": gin.H{
			"same_kelurahan_1": 0,
			"same_kelurahan_2": 0,
			"nearby_kelurahan": 0,
		},
		"notification_status": gin.H{
			"sent":    0,
			"failed":  0,
			"pending": 0,
		},
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   stats,
		"filters": gin.H{
			"jenjang":    jenjang,
			"start_date": startDate.Format("2006-01-02"),
			"end_date":   endDate.Format("2006-01-02"),
		},
	})
}

// ExportAutoAssignReport godoc
// @Summary      Export auto-assign report
// @Description  Export report auto-assign dalam format Excel/CSV
// @Tags         auto_assign
// @Produce      octet-stream
// @Security     Bearer
// @Param        batch_id path string true "Batch ID"
// @Param        format query string false "Format (excel/csv, default: excel)"
// @Success      200  "success"
// @Failure      400  {object}  object{status=bool,message=string} "bad request"
// @Failure      401  {object}  object{status=bool,message=string} "unauthorized"
// @Failure      500  {object}  object{status=bool,message=string} "internal server error"
// @Router       /admin/dinas/auto-assign-pilihan-3/export/:batch_id [get]
func (h *AutoAssignHandler) ExportAutoAssignReport(c *gin.Context) {
	// Check authorization
	if !isDinasAdminForAutoAssign(c) {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak",
		})
		return
	}

	batchID := c.Param("batch_id")
	if batchID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "batch_id tidak boleh kosong",
		})
		return
	}

	format := c.DefaultQuery("format", "excel")
	if format != "excel" && format != "csv" {
		format = "excel"
	}

	// Get batch logs
	_, err := h.autoAssignService.GetBatchLogs(c.Request.Context(), batchID, 10000, 0)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": fmt.Sprintf("Gagal export report: %v", err),
		})
		return
	}

	// TODO: Implement export logic
	// For now, return placeholder
	filename := fmt.Sprintf("AutoAssign_%s_%s", batchID[:10], time.Now().Format("20060102150405"))
	if format == "csv" {
		c.Header("Content-Type", "text/csv")
		c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s.csv", filename))
	} else {
		c.Header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
		c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s.xlsx", filename))
	}

	c.String(http.StatusOK, "No Pendaftaran,Nama,Sekolah Pilihan 1,Sekolah Pilihan 2,Sekolah Pilihan 3,Alasan,Status\n")
}

// HealthCheck godoc
// @Summary      Health check for auto-assign service
// @Description  Check if auto-assign service is running
// @Tags         auto_assign
// @Produce      json
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Router       /admin/dinas/auto-assign-pilihan-3/health [get]
func (h *AutoAssignHandler) HealthCheck(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Auto-assign service is running",
	})
}
