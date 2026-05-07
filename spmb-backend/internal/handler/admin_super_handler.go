package handler

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"errors"
	"fmt"
	"hash/fnv"
	"log"
	"mime/multipart"
	"net/http"
	"os"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/database"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/service"
	"github.com/xuri/excelize/v2"
	"gorm.io/gorm"
)

// AdminSuperHandler handles super admin operations
type AdminSuperHandler struct {
	superService *service.AdminSuperService
	auditSvc     *service.AuditService
}

// NewAdminSuperHandler creates new admin super handler
func NewAdminSuperHandler(superService *service.AdminSuperService, auditSvc *service.AuditService) *AdminSuperHandler {
	return &AdminSuperHandler{
		superService: superService,
		auditSvc:     auditSvc,
	}
}

// GetAllAdmins godoc
// @Summary      Get all admin users (super admin only)
// @Description  Get list of all admin users
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=[]models.AdminUser,count=int} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/admins [get]
func (h *AdminSuperHandler) GetAllAdmins(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	admins, err := h.superService.GetAllAdmins(c.Request.Context())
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

// GetAdminByID godoc
// @Summary      Get admin user by ID (super admin only)
// @Description  Get specific admin user detail
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Admin ID"
// @Success      200  {object}  object{status=bool,data=models.AdminUser} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/super/admins/{id} [get]
func (h *AdminSuperHandler) GetAdminByID(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	// Get admin ID
	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID admin tidak valid",
		})
		return
	}

	admin, err := h.superService.GetAdminByID(c.Request.Context(), idInt)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Admin tidak ditemukan",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   admin,
	})
}

// CreateAdmin godoc
// @Summary      Create new admin user (super admin only)
// @Description  Create new admin user
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.CreateAdminRequest true "Admin data"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/admins [post]
func (h *AdminSuperHandler) CreateAdmin(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	var req models.CreateAdminRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err := h.superService.CreateAdmin(c.Request.Context(), &req)
	if err != nil {
		status := http.StatusBadRequest
		message := "Gagal membuat admin"

		if err == service.ErrAdminExists {
			message = "Username atau email sudah terdaftar"
		}

		c.JSON(status, gin.H{
			"status":  false,
			"message": message + ": " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Admin berhasil dibuat",
	})
}

// UpdateAdmin godoc
// @Summary      Update admin user (super admin only)
// @Description  Update existing admin user
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Admin ID"
// @Param        request body models.UpdateAdminRequest true "Admin data"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/super/admins/{id} [put]
func (h *AdminSuperHandler) UpdateAdmin(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	// Get admin ID
	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID admin tidak valid",
		})
		return
	}

	var req models.UpdateAdminRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err = h.superService.UpdateAdmin(c.Request.Context(), idInt, &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update admin: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Admin berhasil diupdate",
	})
}

// DeleteAdmin godoc
// @Summary      Delete admin user (super admin only)
// @Description  Delete admin user
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Admin ID"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/super/admins/{id} [delete]
func (h *AdminSuperHandler) DeleteAdmin(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	// Get admin ID
	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID admin tidak valid",
		})
		return
	}

	// Prevent deleting self
	adminIDInterface, _ := c.Get("admin_id")
	if adminIDInterface.(int) == idInt {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Tidak dapat menghapus diri sendiri",
		})
		return
	}

	err = h.superService.DeleteAdmin(c.Request.Context(), idInt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus admin: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Admin berhasil dihapus",
	})
}

// ResetAdminPassword godoc
// @Summary      Reset admin password (super admin only)
// @Description  Reset admin password
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Admin ID"
// @Param        request body object{new_password:string} true "New password"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/admins/{id}/reset-password [post]
func (h *AdminSuperHandler) ResetAdminPassword(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	// Get admin ID
	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID admin tidak valid",
		})
		return
	}

	var req struct {
		NewPassword string `json:"new_password" binding:"required,min=6"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err = h.superService.ResetAdminPassword(c.Request.Context(), idInt, req.NewPassword)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal reset password: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Password berhasil direset",
	})
}

// GetSystemStats godoc
// @Summary      Get system statistics (super admin only)
// @Description  Get overall system statistics
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=models.SystemStatsResponse} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/statistik [get]
func (h *AdminSuperHandler) GetSystemStats(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	stats, err := h.superService.GetSystemStats(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil statistik: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   stats,
	})
}

// GetSekolahDetail godoc
// @Summary      Get sekolah detail (super admin)
// @Description  Get detailed information about a specific sekolah with admins
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Sekolah ID"
// @Success      200  {object}  object{status=bool,data=models.SekolahDetailAdmin} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/super/sekolah/{id} [get]
func (h *AdminSuperHandler) GetSekolahDetail(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	// Get sekolah ID from URL parameter
	id := c.Param("id")
	if id == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID sekolah diperlukan",
		})
		return
	}

	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID sekolah tidak valid",
		})
		return
	}

	// Get sekolah detail with admins
	detail, err := h.superService.GetSekolahDetail(c.Request.Context(), idInt)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Sekolah tidak ditemukan",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   detail,
	})
}

// CreateSekolah godoc
// @Summary      Create new sekolah (super admin)
// @Description  Create new sekolah
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.CreateSekolahRequest true "Sekolah data"
// @Success      200  {object}  object{status=bool,message=string,data=models.Sekolah} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/sekolah [post]
func (h *AdminSuperHandler) CreateSekolah(c *gin.Context) {
	// Check if user is superadmin or dinas
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Endpoint ini hanya untuk superadmin atau dinas",
		})
		return
	}

	var req models.CreateSekolahRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	sekolah, err := h.superService.CreateSekolah(c.Request.Context(), &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal membuat sekolah: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Sekolah berhasil dibuat",
		"data":    sekolah,
	})
}

// UpdateSekolah godoc
// @Summary      Update sekolah (super admin)
// @Description  Update existing sekolah
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Sekolah ID"
// @Param        request body models.UpdateSekolahRequest true "Sekolah data"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/sekolah/{id} [put]
func (h *AdminSuperHandler) UpdateSekolah(c *gin.Context) {
	// Check if user is superadmin or dinas
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Endpoint ini hanya untuk superadmin atau dinas",
		})
		return
	}

	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID sekolah tidak valid",
		})
		return
	}

	var req models.UpdateSekolahRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err = h.superService.UpdateSekolah(c.Request.Context(), idInt, &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update sekolah: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Sekolah berhasil diupdate",
	})
}

// UpdateSekolahZones godoc
// @Summary      Update sekolah zones (super admin)
// @Description  Update the zone (kelurahan irisan) for a sekolah
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Sekolah ID"
// @Param        request body object{irisan=string} true "Zone data"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Router       /admin/super/sekolah/{id}/zones [put]
func (h *AdminSuperHandler) UpdateSekolahZones(c *gin.Context) {
	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID sekolah tidak valid",
		})
		return
	}

	var req struct {
		Irisan string `json:"irisan"` // comma-separated idkelurahan or JSON array
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	// Update irisan field in ms_sekolah
	result := h.superService.GetDB().
		Table("ms_sekolah").
		Where("id = ?", idInt).
		Update("irisan", req.Irisan)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update zone sekolah: " + result.Error.Error(),
		})
		return
	}

	// Cek apakah data benar-benar ada (agar bedakan dengan RowsAffected == 0 karena data kembar di MySQL)
	var count int64
	h.superService.GetDB().Table("ms_sekolah").Where("id = ?", idInt).Count(&count)
	if count == 0 {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Sekolah tidak ditemukan",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Peta zonasi sekolah berhasil diperbarui",
	})
}

// GetSekolahZones godoc for admin
// @Summary      Get sekolah zones (admin)
// @Description  Get the zone kelurahan list for a sekolah
// @Tags         admin_super
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Sekolah ID"
// @Success      200  {object}  object{status=bool,data=[]models.Kelurahan,irisan=string} "success"
// @Router       /admin/super/sekolah/{id}/zones [get]
func (h *AdminSuperHandler) GetSekolahZonesAdmin(c *gin.Context) {
	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID sekolah tidak valid",
		})
		return
	}

	// Get current irisan value
	var sekolah struct {
		ID     int    `gorm:"column:id"`
		Irisan string `gorm:"column:irisan"`
	}
	if err := h.superService.GetDB().Table("ms_sekolah").
		Select("id, irisan").
		Where("id = ?", idInt).
		Scan(&sekolah).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan data sekolah: " + err.Error(),
		})
		return
	}

	// Get kelurahan details from the irisan
	var kelurahans []map[string]interface{}
	if sekolah.Irisan != "" {
		h.superService.GetDB().
			Table("ms_kelurahan").
			Select("idkelurahan, namekelurahan, nama_kecamatan").
			Where("FIND_IN_SET(idkelurahan, ?) <> 0", sekolah.Irisan).
			Order("namekelurahan ASC").
			Find(&kelurahans)
	}

	// Also get all kelurahan for the dropdown
	var allKelurahans []map[string]interface{}
	h.superService.GetDB().
		Table("ms_kelurahan").
		Select("idkelurahan, namekelurahan, nama_kecamatan").
		Order("nama_kecamatan ASC, namekelurahan ASC").
		Find(&allKelurahans)

	c.JSON(http.StatusOK, gin.H{
		"status":        true,
		"irisan":        sekolah.Irisan,
		"data":          kelurahans,
		"all_kelurahan": allKelurahans,
	})
}

type decreeImportRequest struct {
	RawText            string `json:"raw_text"`
	Mode               string `json:"mode"`
	AllowCreateMissing bool   `json:"allow_create_missing"`
}

type decreeSchoolImportRow struct {
	Jenjang        string
	Kecamatan      string
	NamaSekolah    string
	KelurahanBasis string
	Rombel         int
	SiswaPerRombel int
	Kapasitas      int
	Cakupan        []string
	Metode         string
}

func normalizeImportHeader(value string) string {
	value = strings.TrimSpace(strings.ToLower(value))
	replacer := strings.NewReplacer(" ", "_", "-", "_")
	return replacer.Replace(value)
}

func getImportValue(row map[string]string, keys ...string) string {
	for _, key := range keys {
		if value := strings.TrimSpace(row[key]); value != "" {
			return value
		}
	}
	return ""
}

func parseZoneImportRows(fileHeader *multipart.FileHeader) ([]map[string]string, error) {
	file, err := fileHeader.Open()
	if err != nil {
		return nil, err
	}
	defer file.Close()

	filename := strings.ToLower(fileHeader.Filename)
	if strings.HasSuffix(filename, ".csv") {
		reader := csv.NewReader(file)
		reader.FieldsPerRecord = -1
		records, err := reader.ReadAll()
		if err != nil {
			return nil, err
		}
		if len(records) < 2 {
			return nil, fmt.Errorf("file CSV kosong atau tidak memiliki baris data")
		}
		headers := make([]string, len(records[0]))
		for i, header := range records[0] {
			headers[i] = normalizeImportHeader(header)
		}

		rows := make([]map[string]string, 0, len(records)-1)
		for _, record := range records[1:] {
			row := map[string]string{}
			for i, header := range headers {
				if i < len(record) {
					row[header] = strings.TrimSpace(record[i])
				}
			}
			rows = append(rows, row)
		}
		return rows, nil
	}

	xl, err := excelize.OpenReader(file)
	if err != nil {
		return nil, err
	}
	defer func() { _ = xl.Close() }()

	sheets := xl.GetSheetList()
	if len(sheets) == 0 {
		return nil, fmt.Errorf("sheet excel tidak ditemukan")
	}
	records, err := xl.GetRows(sheets[0])
	if err != nil {
		return nil, err
	}
	if len(records) < 2 {
		return nil, fmt.Errorf("file excel kosong atau tidak memiliki baris data")
	}

	headers := make([]string, len(records[0]))
	for i, header := range records[0] {
		headers[i] = normalizeImportHeader(header)
	}

	rows := make([]map[string]string, 0, len(records)-1)
	for _, record := range records[1:] {
		row := map[string]string{}
		for i, header := range headers {
			if i < len(record) {
				row[header] = strings.TrimSpace(record[i])
			}
		}
		rows = append(rows, row)
	}

	return rows, nil
}

func normalizeSpacing(value string) string {
	return strings.Join(strings.Fields(strings.TrimSpace(value)), " ")
}

func normalizeAlias(value string) string {
	value = strings.ToLower(normalizeSpacing(value))
	replacer := strings.NewReplacer(
		".", " ",
		",", " ",
		";", " ",
		":", " ",
		"/", " ",
		"-", " ",
		"(", " ",
		")", " ",
		"tj ", "tanjung ",
		"tj. ", "tanjung ",
		"sei ", "sungai ",
		"sei. ", "sungai ",
		"sg ", "sungai ",
		"kp ", "kampung ",
		"kp. ", "kampung ",
		"bel. ", "belakang ",
		"lubuk. ", "lubuk ",
	)
	value = replacer.Replace(value)
	value = strings.ReplaceAll(value, "sungai beduk", "sei beduk")
	value = strings.ReplaceAll(value, "sei beduk", "sungai beduk")
	value = strings.ReplaceAll(value, "setotok", "setokok")
	value = strings.ReplaceAll(value, "pantai kelam", "pantai gelam")
	value = strings.ReplaceAll(value, "sekota batam", "se kota batam")
	value = normalizeSpacing(value)
	parts := strings.Fields(value)
	for index, part := range parts {
		if matched, _ := regexp.MatchString(`^\d+$`, part); matched {
			parts[index] = strconv.Itoa(mustAtoi(part))
		}
	}
	return strings.Join(parts, " ")
}

func normalizeSchoolAlias(value string) string {
	value = normalizeAlias(value)
	replacer := strings.NewReplacer(
		"sdn ", "sd negeri ",
		"smpn ", "smp negeri ",
		"sd negeri.", "sd negeri ",
		"smp negeri.", "smp negeri ",
	)
	value = replacer.Replace(value)
	return normalizeSpacing(value)
}

func buildAutoNPSN(jenjang, name string) string {
	normalized := normalizeSchoolAlias(jenjang + " " + name)
	hash := fnv.New32a()
	_, _ = hash.Write([]byte(normalized))
	return fmt.Sprintf("AUTO-%s-%06x", strings.ToUpper(jenjang), hash.Sum32()%0xffffff)
}

func mustAtoi(value string) int {
	parsed, _ := strconv.Atoi(value)
	return parsed
}

func splitCakupanNames(value string) []string {
	value = strings.TrimSpace(value)
	if value == "" {
		return nil
	}
	parts := strings.Split(value, ",")
	result := make([]string, 0, len(parts))
	seen := map[string]struct{}{}
	for _, part := range parts {
		part = normalizeSpacing(part)
		if part == "" {
			continue
		}
		key := normalizeAlias(part)
		if _, exists := seen[key]; exists {
			continue
		}
		seen[key] = struct{}{}
		result = append(result, part)
	}
	return result
}

func parseDecreeImportRows(rawText string, schoolNamesByJenjang map[string][]string) ([]decreeSchoolImportRow, error) {
	rawText = strings.ReplaceAll(rawText, "\r\n", "\n")
	rawText = strings.ReplaceAll(rawText, "\r", "\n")
	lines := strings.Split(rawText, "\n")

	var rows []decreeSchoolImportRow
	var jenjang string
	var kecamatan string
	for index := 0; index < len(lines); index++ {
		line := normalizeSpacing(lines[index])
		if line == "" {
			continue
		}

		lineUpper := strings.ToUpper(line)
		switch {
		case strings.Contains(lineUpper, "A. DAYA TAMPUNG") && strings.Contains(lineUpper, "SD"):
			jenjang = "SD"
			continue
		case strings.Contains(lineUpper, "B. DAYA TAMPUNG") && strings.Contains(lineUpper, "SMP"):
			jenjang = "SMP"
			continue
		case strings.HasPrefix(strings.ToLower(line), "kecamatan"):
			kecamatan = normalizeSpacing(strings.TrimSpace(strings.TrimPrefix(line, "Kecamatan")))
			if kecamatan == line {
				kecamatan = normalizeSpacing(strings.TrimSpace(strings.TrimPrefix(line, "Kecamatan ")))
			}
			continue
		}

		if !regexp.MustCompile(`^\d+\s+`).MatchString(line) || jenjang == "" {
			continue
		}

		blockLines := []string{line}
		for next := index + 1; next < len(lines); next++ {
			candidate := normalizeSpacing(lines[next])
			if candidate == "" {
				continue
			}
			candidateLower := strings.ToLower(candidate)
			if regexp.MustCompile(`^\d+\s+`).MatchString(candidate) ||
				strings.HasPrefix(candidateLower, "jumlah") ||
				strings.HasPrefix(candidateLower, "kecamatan") ||
				strings.HasPrefix(candidateLower, "total rencana") ||
				strings.HasPrefix(candidateLower, "b.") ||
				strings.HasPrefix(candidateLower, "c.") ||
				strings.HasPrefix(candidateLower, "d.") {
				break
			}
			blockLines = append(blockLines, candidate)
			index = next
		}

		block := normalizeSpacing(strings.Join(blockLines, " "))
		withoutNumber := strings.TrimSpace(regexp.MustCompile(`^\d+\s+`).ReplaceAllString(block, ""))
		schoolNames := schoolNamesByJenjang[jenjang]
		schoolName := ""
		matchedPrefix := ""
		normalizedBlock := normalizeSchoolAlias(withoutNumber)
		for _, candidate := range schoolNames {
			candidateKey := normalizeSchoolAlias(candidate)
			if strings.HasPrefix(normalizedBlock, candidateKey+" ") || normalizedBlock == candidateKey {
				schoolName = candidate
				matchedPrefix = candidateKey
				break
			}
		}
		remainder := ""
		match := []string{}
		if schoolName != "" {
			remainder = strings.TrimSpace(normalizedBlock[len(matchedPrefix):])
			match = regexp.MustCompile(`^(.+?)\s+(\d+)\s+(\d+)\s+(\d+)\s*(.*)$`).FindStringSubmatch(remainder)
		}

		if schoolName == "" || len(match) != 6 {
			fallback := regexp.MustCompile(`^((SDN|SMPN)\s+\d+\s+.+?)\s+(.+?)\s+(\d+)\s+(\d+)\s+(\d+)\s*(.*)$`).FindStringSubmatch(withoutNumber)
			if len(fallback) != 8 {
				continue
			}
			schoolName = normalizeSpacing(fallback[1])
			match = []string{"", fallback[3], fallback[4], fallback[5], fallback[6], fallback[7]}
		}

		method := ""
		trailing := normalizeSpacing(match[5])
		trailingLower := strings.ToLower(trailing)
		switch {
		case strings.HasSuffix(trailingLower, "daring"):
			method = "Daring"
			trailing = normalizeSpacing(strings.TrimSpace(trailing[:len(trailing)-len("Daring")]))
		case strings.HasSuffix(trailingLower, "luring"):
			method = "Luring"
			trailing = normalizeSpacing(strings.TrimSpace(trailing[:len(trailing)-len("Luring")]))
		}

		cakupan := splitCakupanNames(trailing)
		if len(cakupan) == 0 {
			cakupan = []string{match[1]}
		}

		rows = append(rows, decreeSchoolImportRow{
			Jenjang:        jenjang,
			Kecamatan:      kecamatan,
			NamaSekolah:    schoolName,
			KelurahanBasis: normalizeSpacing(match[1]),
			Rombel:         mustAtoi(match[2]),
			SiswaPerRombel: mustAtoi(match[3]),
			Kapasitas:      mustAtoi(match[4]),
			Cakupan:        cakupan,
			Metode:         method,
		})
	}

	if len(rows) == 0 {
		return nil, fmt.Errorf("tidak ada baris sekolah yang berhasil dikenali dari lampiran")
	}
	return rows, nil
}

type coverageSekolahItem struct {
	ID            int    `json:"id"`
	NamaSekolah   string `json:"nama_sekolah"`
	Jenjang       string `json:"jenjang"`
	Status        int    `json:"status"`
	Kecamatan     string `json:"kecamatan,omitempty"`
	CoverageCount int    `json:"coverage_count"`
}

type coverageKelurahanSummary struct {
	IDKelurahan   int                   `json:"idkelurahan"`
	NameKelurahan string                `json:"namekelurahan"`
	NamaKecamatan string                `json:"nama_kecamatan"`
	SchoolCount   int                   `json:"school_count"`
	Schools       []coverageSekolahItem `json:"schools"`
}

type coverageKecamatanSummary struct {
	Kecamatan     string  `json:"kecamatan"`
	SchoolCount   int     `json:"school_count"`
	TotalCapacity int     `json:"total_capacity"`
	AvgCapacity   float64 `json:"avg_capacity"`
}

func parseIrisanIDs(raw string) []int {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil
	}

	ids := map[int]struct{}{}

	if strings.HasPrefix(raw, "[") {
		var arr []int
		if err := json.Unmarshal([]byte(raw), &arr); err == nil {
			for _, id := range arr {
				if id > 0 {
					ids[id] = struct{}{}
				}
			}
		} else {
			var arrString []string
			if err2 := json.Unmarshal([]byte(raw), &arrString); err2 == nil {
				for _, item := range arrString {
					if parsed, convErr := strconv.Atoi(strings.TrimSpace(item)); convErr == nil && parsed > 0 {
						ids[parsed] = struct{}{}
					}
				}
			}
		}
	}

	if len(ids) == 0 {
		for _, part := range strings.Split(raw, ",") {
			part = strings.TrimSpace(part)
			if part == "" {
				continue
			}
			if parsed, err := strconv.Atoi(part); err == nil && parsed > 0 {
				ids[parsed] = struct{}{}
			}
		}
	}

	result := make([]int, 0, len(ids))
	for id := range ids {
		result = append(result, id)
	}
	sort.Ints(result)
	return result
}

func buildIrisanString(ids []int) string {
	if len(ids) == 0 {
		return ""
	}
	sort.Ints(ids)
	parts := make([]string, 0, len(ids))
	seen := map[int]struct{}{}
	for _, id := range ids {
		if id <= 0 {
			continue
		}
		if _, exists := seen[id]; exists {
			continue
		}
		seen[id] = struct{}{}
		parts = append(parts, strconv.Itoa(id))
	}
	return strings.Join(parts, ",")
}

func containsIrisanID(ids []int, target int) bool {
	for _, id := range ids {
		if id == target {
			return true
		}
	}
	return false
}

func removeIrisanID(ids []int, target int) []int {
	filtered := make([]int, 0, len(ids))
	for _, id := range ids {
		if id != target {
			filtered = append(filtered, id)
		}
	}
	return filtered
}

func (h *AdminSuperHandler) buildKelurahanCoverageList(c *gin.Context) ([]coverageKelurahanSummary, error) {
	db := h.superService.GetDB().WithContext(c.Request.Context())

	var kelurahans []models.Kelurahan
	if err := db.
		Table("ms_kelurahan").
		Select("idkelurahan, namekelurahan, nama_kecamatan").
		Order("nama_kecamatan ASC, namekelurahan ASC").
		Find(&kelurahans).Error; err != nil {
		return nil, err
	}

	var sekolahs []models.Sekolah
	if err := db.
		Table("ms_sekolah s").
		Select("s.id, s.nama_sekolah, s.jenjang, s.status, s.irisan, COALESCE(k.nama_kecamatan, '') as kecamatan").
		Joins("LEFT JOIN ms_kelurahan k ON s.idkelurahan = k.idkelurahan").
		Order("s.jenjang ASC, s.nama_sekolah ASC").
		Find(&sekolahs).Error; err != nil {
		return nil, err
	}

	coverageMap := make(map[int][]coverageSekolahItem, len(kelurahans))
	for _, sekolah := range sekolahs {
		ids := parseIrisanIDs(stringValue(sekolah.Irisan))
		coverageCount := len(ids)
		for _, kelurahanID := range ids {
			coverageMap[kelurahanID] = append(coverageMap[kelurahanID], coverageSekolahItem{
				ID:            sekolah.ID,
				NamaSekolah:   sekolah.NamaSekolah,
				Jenjang:       sekolah.Jenjang,
				Status:        sekolah.Status,
				Kecamatan:     sekolah.Kecamatan,
				CoverageCount: coverageCount,
			})
		}
	}

	rows := make([]coverageKelurahanSummary, 0, len(kelurahans))
	for _, kelurahan := range kelurahans {
		schools := coverageMap[kelurahan.IDKelurahan]
		sort.SliceStable(schools, func(i, j int) bool {
			if schools[i].Jenjang == schools[j].Jenjang {
				return schools[i].NamaSekolah < schools[j].NamaSekolah
			}
			return schools[i].Jenjang < schools[j].Jenjang
		})
		rows = append(rows, coverageKelurahanSummary{
			IDKelurahan:   kelurahan.IDKelurahan,
			NameKelurahan: kelurahan.NamaKelurahan,
			NamaKecamatan: stringValue(kelurahan.NamaKecamatan),
			SchoolCount:   len(schools),
			Schools:       schools,
		})
	}

	return rows, nil
}

func stringValue(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}

// GetKelurahanCoverageList returns school coverage grouped by kelurahan.
func (h *AdminSuperHandler) GetKelurahanCoverageList(c *gin.Context) {
	rows, err := h.buildKelurahanCoverageList(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal memuat cakupan kelurahan: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   rows,
		"count":  len(rows),
	})
}

// GetKelurahanCoverageDetail returns coverage detail and editable school options for a kelurahan.
func (h *AdminSuperHandler) GetKelurahanCoverageDetail(c *gin.Context) {
	kelurahanID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID kelurahan tidak valid"})
		return
	}

	db := h.superService.GetDB().WithContext(c.Request.Context())

	var kelurahan models.Kelurahan
	if err := db.Where("idkelurahan = ?", kelurahanID).First(&kelurahan).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"status": false, "message": "Kelurahan tidak ditemukan"})
		return
	}

	var sekolahs []models.Sekolah
	if err := db.
		Table("ms_sekolah s").
		Select("s.id, s.nama_sekolah, s.jenjang, s.status, s.irisan, COALESCE(k.nama_kecamatan, '') as kecamatan").
		Joins("LEFT JOIN ms_kelurahan k ON s.idkelurahan = k.idkelurahan").
		Order("s.jenjang ASC, s.nama_sekolah ASC").
		Find(&sekolahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal memuat daftar sekolah: " + err.Error()})
		return
	}

	covered := make([]coverageSekolahItem, 0)
	available := make([]coverageSekolahItem, 0)
	selectedIDs := make([]int, 0)

	for _, sekolah := range sekolahs {
		ids := parseIrisanIDs(stringValue(sekolah.Irisan))
		item := coverageSekolahItem{
			ID:            sekolah.ID,
			NamaSekolah:   sekolah.NamaSekolah,
			Jenjang:       sekolah.Jenjang,
			Status:        sekolah.Status,
			Kecamatan:     sekolah.Kecamatan,
			CoverageCount: len(ids),
		}
		if containsIrisanID(ids, kelurahanID) {
			covered = append(covered, item)
			selectedIDs = append(selectedIDs, sekolah.ID)
			continue
		}
		available = append(available, item)
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data": gin.H{
			"kelurahan": gin.H{
				"idkelurahan":    kelurahan.IDKelurahan,
				"namekelurahan":  kelurahan.NamaKelurahan,
				"nama_kecamatan": stringValue(kelurahan.NamaKecamatan),
			},
			"selected_school_ids": selectedIDs,
			"covered_schools":     covered,
			"available_schools":   available,
			"school_count":        len(covered),
		},
	})
}

// UpdateKelurahanCoverage updates school coverage membership for one kelurahan.
func (h *AdminSuperHandler) UpdateKelurahanCoverage(c *gin.Context) {
	kelurahanID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID kelurahan tidak valid"})
		return
	}

	var req struct {
		SchoolIDs []int `json:"school_ids"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Request tidak valid: " + err.Error()})
		return
	}

	selected := map[int]struct{}{}
	for _, id := range req.SchoolIDs {
		if id > 0 {
			selected[id] = struct{}{}
		}
	}

	db := h.superService.GetDB().WithContext(c.Request.Context())
	var kelurahanCount int64
	if err := db.Table("ms_kelurahan").Where("idkelurahan = ?", kelurahanID).Count(&kelurahanCount).Error; err != nil || kelurahanCount == 0 {
		c.JSON(http.StatusNotFound, gin.H{"status": false, "message": "Kelurahan tidak ditemukan"})
		return
	}

	var sekolahs []models.Sekolah
	if err := db.Select("id, irisan").Find(&sekolahs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal memuat sekolah: " + err.Error()})
		return
	}

	updatedCount := 0
	if err := db.Transaction(func(tx *gorm.DB) error {
		for _, sekolah := range sekolahs {
			current := parseIrisanIDs(stringValue(sekolah.Irisan))
			hasKelurahan := containsIrisanID(current, kelurahanID)
			_, shouldHave := selected[sekolah.ID]

			if hasKelurahan == shouldHave {
				continue
			}

			if shouldHave {
				current = append(current, kelurahanID)
			} else {
				current = removeIrisanID(current, kelurahanID)
			}

			newValue := buildIrisanString(current)
			if err := tx.Table("ms_sekolah").Where("id = ?", sekolah.ID).Update("irisan", newValue).Error; err != nil {
				return err
			}
			updatedCount++
		}
		return nil
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal memperbarui cakupan kelurahan: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Cakupan kelurahan berhasil diperbarui",
		"data": gin.H{
			"updated_schools": updatedCount,
			"school_ids":      req.SchoolIDs,
		},
	})
}

// GetCoverageSummary returns per-kecamatan capacity summaries for dashboard widgets.
func (h *AdminSuperHandler) GetCoverageSummary(c *gin.Context) {
	db := h.superService.GetDB().WithContext(c.Request.Context())

	var summaries []struct {
		Jenjang       string `gorm:"column:jenjang"`
		Kecamatan     string `gorm:"column:kecamatan"`
		SchoolCount   int    `gorm:"column:school_count"`
		TotalCapacity int    `gorm:"column:total_capacity"`
	}

	if err := db.Raw(`
		SELECT 
			s.jenjang,
			COALESCE(k.nama_kecamatan, 'Tanpa Kecamatan') AS kecamatan,
			COUNT(*) AS school_count,
			COALESCE(SUM(s.total_quota), 0) AS total_capacity
		FROM ms_sekolah s
		LEFT JOIN ms_kelurahan k ON s.idkelurahan = k.idkelurahan
		WHERE s.status = 1
		GROUP BY s.jenjang, COALESCE(k.nama_kecamatan, 'Tanpa Kecamatan')
		ORDER BY s.jenjang ASC, total_capacity DESC, kecamatan ASC
	`).Scan(&summaries).Error; err != nil {
		log.Printf("Error: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal memuat ringkasan cakupan: " + err.Error()})
		return
	}

	result := map[string][]coverageKecamatanSummary{
		"sd":  {},
		"smp": {},
	}

	for _, row := range summaries {
		summary := coverageKecamatanSummary{
			Kecamatan:     row.Kecamatan,
			SchoolCount:   row.SchoolCount,
			TotalCapacity: row.TotalCapacity,
		}
		if row.SchoolCount > 0 {
			summary.AvgCapacity = float64(row.TotalCapacity) / float64(row.SchoolCount)
		}
		if strings.EqualFold(row.Jenjang, "SD") {
			result["sd"] = append(result["sd"], summary)
		} else if strings.EqualFold(row.Jenjang, "SMP") {
			result["smp"] = append(result["smp"], summary)
		}
	}

	os.WriteFile("debug_coverage.log", []byte(fmt.Sprintf("Result SD: %d items, SMP: %d items\nData: %+v\n", len(result["sd"]), len(result["smp"]), result)), 0644)

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   result,
	})
}

// ImportSekolahZones godoc
// @Summary      Import cakupan kelurahan sekolah dari CSV/Excel
// @Description  Bulk import mapping sekolah ke kelurahan untuk field ms_sekolah.irisan
// @Tags         admin_super
// @Accept       multipart/form-data
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /admin/sekolah/zones/import [post]
func (h *AdminSuperHandler) ImportSekolahZones(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	fileHeader, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "File import wajib diunggah"})
		return
	}

	mode := strings.ToLower(strings.TrimSpace(c.DefaultPostForm("mode", "replace")))
	if mode != "replace" && mode != "append" {
		mode = "replace"
	}

	rows, err := parseZoneImportRows(fileHeader)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Gagal membaca file import: " + err.Error()})
		return
	}

	db := h.superService.GetDB().WithContext(c.Request.Context())
	assignments := map[int]map[int]struct{}{}
	errorsList := []string{}

	for index, row := range rows {
		lineNumber := index + 2
		schoolIDValue := getImportValue(row, "idsekolah", "school_id", "id_sekolah")
		npsnValue := getImportValue(row, "npsn")
		schoolNameValue := getImportValue(row, "nama_sekolah", "sekolah", "school_name")
		kelurahanIDValue := getImportValue(row, "idkelurahan", "kelurahan_id", "id_kelurahan")
		kelurahanNameValue := getImportValue(row, "namekelurahan", "nama_kelurahan", "kelurahan")

		var sekolah models.Sekolah
		switch {
		case schoolIDValue != "":
			schoolID, convErr := strconv.Atoi(schoolIDValue)
			if convErr != nil {
				errorsList = append(errorsList, fmt.Sprintf("Baris %d: idsekolah tidak valid", lineNumber))
				continue
			}
			if err := db.Where("id = ?", schoolID).First(&sekolah).Error; err != nil {
				errorsList = append(errorsList, fmt.Sprintf("Baris %d: sekolah dengan id %d tidak ditemukan", lineNumber, schoolID))
				continue
			}
		case npsnValue != "":
			if err := db.Where("npsn = ?", npsnValue).First(&sekolah).Error; err != nil {
				errorsList = append(errorsList, fmt.Sprintf("Baris %d: sekolah dengan NPSN %s tidak ditemukan", lineNumber, npsnValue))
				continue
			}
		case schoolNameValue != "":
			if err := db.Where("LOWER(nama_sekolah) = LOWER(?)", schoolNameValue).First(&sekolah).Error; err != nil {
				errorsList = append(errorsList, fmt.Sprintf("Baris %d: sekolah %s tidak ditemukan", lineNumber, schoolNameValue))
				continue
			}
		default:
			errorsList = append(errorsList, fmt.Sprintf("Baris %d: kolom sekolah tidak lengkap", lineNumber))
			continue
		}

		var kelurahan models.Kelurahan
		switch {
		case kelurahanIDValue != "":
			kelurahanID, convErr := strconv.Atoi(kelurahanIDValue)
			if convErr != nil {
				errorsList = append(errorsList, fmt.Sprintf("Baris %d: idkelurahan tidak valid", lineNumber))
				continue
			}
			if err := db.Where("idkelurahan = ?", kelurahanID).First(&kelurahan).Error; err != nil {
				errorsList = append(errorsList, fmt.Sprintf("Baris %d: kelurahan dengan ID %d tidak ditemukan", lineNumber, kelurahanID))
				continue
			}
		case kelurahanNameValue != "":
			if err := db.Where("LOWER(namekelurahan) = LOWER(?)", kelurahanNameValue).First(&kelurahan).Error; err != nil {
				errorsList = append(errorsList, fmt.Sprintf("Baris %d: kelurahan %s tidak ditemukan", lineNumber, kelurahanNameValue))
				continue
			}
		default:
			errorsList = append(errorsList, fmt.Sprintf("Baris %d: kolom kelurahan tidak lengkap", lineNumber))
			continue
		}

		if _, exists := assignments[sekolah.ID]; !exists {
			assignments[sekolah.ID] = map[int]struct{}{}
		}
		assignments[sekolah.ID][kelurahan.IDKelurahan] = struct{}{}
	}

	updatedSchools := 0
	for schoolID, idsSet := range assignments {
		finalIDs := make([]int, 0, len(idsSet))
		for id := range idsSet {
			finalIDs = append(finalIDs, id)
		}

		if mode == "append" {
			var current string
			_ = db.Table("ms_sekolah").Select("irisan").Where("id = ?", schoolID).Scan(&current).Error
			for _, value := range strings.Split(current, ",") {
				value = strings.TrimSpace(value)
				if value == "" {
					continue
				}
				if parsed, convErr := strconv.Atoi(value); convErr == nil {
					idsSet[parsed] = struct{}{}
				}
			}
			finalIDs = finalIDs[:0]
			for id := range idsSet {
				finalIDs = append(finalIDs, id)
			}
		}

		sort.Ints(finalIDs)
		parts := make([]string, 0, len(finalIDs))
		for _, id := range finalIDs {
			parts = append(parts, strconv.Itoa(id))
		}

		if err := db.Table("ms_sekolah").Where("id = ?", schoolID).Update("irisan", strings.Join(parts, ",")).Error; err != nil {
			errorsList = append(errorsList, fmt.Sprintf("Sekolah ID %d gagal diperbarui: %v", schoolID, err))
			continue
		}
		updatedSchools++
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data": gin.H{
			"mode":            mode,
			"processed_rows":  len(rows),
			"updated_schools": updatedSchools,
			"error_count":     len(errorsList),
			"errors":          errorsList,
		},
		"message": "Import cakupan kelurahan selesai",
	})
}

// ImportSekolahDecree godoc
// @Summary      Import lampiran daya tampung sekolah dari teks keputusan
// @Description  Bulk import kapasitas, kelurahan basis, dan cakupan kelurahan sekolah lalu sinkron kuota per jalur
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /admin/sekolah/decree-import [post]
func (h *AdminSuperHandler) ImportSekolahDecree(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	var req decreeImportRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Request import tidak valid: " + err.Error()})
		return
	}

	req.Mode = strings.ToLower(strings.TrimSpace(req.Mode))
	if req.Mode != "append" && req.Mode != "replace" {
		req.Mode = "replace"
	}
	req.RawText = strings.TrimSpace(req.RawText)
	if req.RawText == "" {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Lampiran teks wajib diisi"})
		return
	}

	db := h.superService.GetDB().WithContext(c.Request.Context())

	var schools []models.Sekolah
	if err := db.Find(&schools).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal membaca data sekolah: " + err.Error()})
		return
	}

	schoolNamesByJenjang := map[string][]string{"SD": {}, "SMP": {}}
	schoolByKey := map[string]models.Sekolah{}
	for _, school := range schools {
		key := normalizeSchoolAlias(school.NamaSekolah)
		schoolByKey[strings.ToUpper(school.Jenjang)+"::"+key] = school
		schoolNamesByJenjang[strings.ToUpper(school.Jenjang)] = append(schoolNamesByJenjang[strings.ToUpper(school.Jenjang)], school.NamaSekolah)
	}
	for jenjang := range schoolNamesByJenjang {
		sort.Slice(schoolNamesByJenjang[jenjang], func(i, j int) bool {
			return len(schoolNamesByJenjang[jenjang][i]) > len(schoolNamesByJenjang[jenjang][j])
		})
	}

	rows, err := parseDecreeImportRows(req.RawText, schoolNamesByJenjang)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Gagal membaca lampiran: " + err.Error()})
		return
	}

	var kelurahans []models.Kelurahan
	if err := db.Find(&kelurahans).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal membaca data kelurahan: " + err.Error()})
		return
	}

	kelurahanByKey := map[string]models.Kelurahan{}
	kelurahanByCompositeKey := map[string]models.Kelurahan{}
	for _, kelurahan := range kelurahans {
		nameKey := normalizeAlias(kelurahan.NamaKelurahan)
		kecName := ""
		if kelurahan.NamaKecamatan != nil {
			kecName = normalizeAlias(*kelurahan.NamaKecamatan)
		}
		kelurahanByKey[nameKey] = kelurahan
		if kecName != "" {
			kelurahanByCompositeKey[kecName+"::"+nameKey] = kelurahan
		}
	}

	type decreeImportSummary struct {
		Mode            string   `json:"mode"`
		ProcessedRows   int      `json:"processed_rows"`
		UpdatedSchools  int      `json:"updated_schools"`
		SyncedQuotas    int      `json:"synced_quotas"`
		ErrorCount      int      `json:"error_count"`
		Errors          []string `json:"errors"`
		MatchedSchools  int      `json:"matched_schools"`
		MatchedCoverage int      `json:"matched_coverage"`
	}

	result := decreeImportSummary{
		Mode:          req.Mode,
		ProcessedRows: len(rows),
		Errors:        []string{},
	}

	updatedSchoolIDs := map[int]struct{}{}

	for index, row := range rows {
		baseKelurahan, exists := kelurahanByCompositeKey[normalizeAlias(row.Kecamatan)+"::"+normalizeAlias(row.KelurahanBasis)]
		if !exists {
			baseKelurahan, exists = kelurahanByKey[normalizeAlias(row.KelurahanBasis)]
		}
		if !exists {
			result.Errors = append(result.Errors, fmt.Sprintf("Baris %d: kelurahan basis %s untuk sekolah %s tidak ditemukan", index+1, row.KelurahanBasis, row.NamaSekolah))
			continue
		}

		schoolKey := row.Jenjang + "::" + normalizeSchoolAlias(row.NamaSekolah)
		school, exists := schoolByKey[schoolKey]
		createdNow := false
		if !exists && !req.AllowCreateMissing {
			result.Errors = append(result.Errors, fmt.Sprintf("Baris %d: sekolah %s (%s) tidak ditemukan", index+1, row.NamaSekolah, row.Jenjang))
			continue
		}

		if exists {
			result.MatchedSchools++
		}

		coverageIDs := map[int]struct{}{baseKelurahan.IDKelurahan: {}}
		for _, coverageName := range row.Cakupan {
			if normalizeAlias(coverageName) == "se kota batam" {
				for _, kelurahan := range kelurahans {
					coverageIDs[kelurahan.IDKelurahan] = struct{}{}
				}
				continue
			}
			kelurahan, found := kelurahanByCompositeKey[normalizeAlias(row.Kecamatan)+"::"+normalizeAlias(coverageName)]
			if !found {
				kelurahan, found = kelurahanByKey[normalizeAlias(coverageName)]
			}
			if !found {
				result.Errors = append(result.Errors, fmt.Sprintf("Baris %d: cakupan kelurahan %s untuk sekolah %s tidak ditemukan", index+1, coverageName, row.NamaSekolah))
				continue
			}
			coverageIDs[kelurahan.IDKelurahan] = struct{}{}
		}

		finalCoverageIDs := make([]int, 0, len(coverageIDs))
		for id := range coverageIDs {
			finalCoverageIDs = append(finalCoverageIDs, id)
		}

		if exists && req.Mode == "append" && school.Irisan != nil {
			for _, existingID := range parseIrisanIDs(*school.Irisan) {
				coverageIDs[existingID] = struct{}{}
			}
			finalCoverageIDs = finalCoverageIDs[:0]
			for id := range coverageIDs {
				finalCoverageIDs = append(finalCoverageIDs, id)
			}
		}

		sort.Ints(finalCoverageIDs)
		coverageParts := make([]string, 0, len(finalCoverageIDs))
		for _, id := range finalCoverageIDs {
			coverageParts = append(coverageParts, strconv.Itoa(id))
		}

		if !exists && req.AllowCreateMissing {
			newSchool := map[string]interface{}{
				"npsn":         buildAutoNPSN(row.Jenjang, row.NamaSekolah),
				"nama_sekolah": row.NamaSekolah,
				"jenjang":      row.Jenjang,
				"status":       1,
				"total_quota":  row.Kapasitas,
				"idkelurahan":  baseKelurahan.IDKelurahan,
				"irisan":       strings.Join(coverageParts, ","),
				"updated_at":   time.Now(),
			}
			if err := db.Table("ms_sekolah").Create(newSchool).Error; err != nil {
				result.Errors = append(result.Errors, fmt.Sprintf("Baris %d: gagal membuat sekolah %s: %v", index+1, row.NamaSekolah, err))
				continue
			}
			createdNow = true
			if err := db.Table("ms_sekolah").Where("npsn = ?", newSchool["npsn"]).First(&school).Error; err != nil {
				result.Errors = append(result.Errors, fmt.Sprintf("Baris %d: gagal membaca sekolah baru %s: %v", index+1, row.NamaSekolah, err))
				continue
			}
			schoolByKey[schoolKey] = school
		}

		if err := db.Table("ms_sekolah").Where("id = ?", school.ID).Updates(map[string]interface{}{
			"idkelurahan": baseKelurahan.IDKelurahan,
			"total_quota": row.Kapasitas,
			"irisan":      strings.Join(coverageParts, ","),
			"updated_at":  time.Now(),
		}).Error; err != nil {
			result.Errors = append(result.Errors, fmt.Sprintf("Baris %d: gagal memperbarui sekolah %s: %v", index+1, row.NamaSekolah, err))
			continue
		}

		if err := h.superService.SyncSchoolQuotas(c.Request.Context(), school.ID); err != nil {
			result.Errors = append(result.Errors, fmt.Sprintf("Baris %d: kuota jalur sekolah %s gagal disinkronkan: %v", index+1, row.NamaSekolah, err))
			continue
		}

		result.MatchedCoverage += len(finalCoverageIDs)
		result.SyncedQuotas++
		if createdNow {
			result.MatchedSchools++
		}
		updatedSchoolIDs[school.ID] = struct{}{}
	}

	result.UpdatedSchools = len(updatedSchoolIDs)
	result.ErrorCount = len(result.Errors)

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"data":    result,
		"message": "Import lampiran daya tampung selesai",
	})
}

// DeleteSekolah godoc
// @Summary      Delete sekolah (super admin)
// @Description  Delete sekolah
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Sekolah ID"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/sekolah/{id} [delete]
func (h *AdminSuperHandler) DeleteSekolah(c *gin.Context) {
	// Check if user is superadmin or dinas
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Endpoint ini hanya untuk superadmin atau dinas",
		})
		return
	}

	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID sekolah tidak valid",
		})
		return
	}

	err = h.superService.DeleteSekolah(c.Request.Context(), idInt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus sekolah: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Sekolah berhasil dihapus",
	})
}

// GetSekolahImpact godoc
// @Summary      Get impact of deactivating sekolah (super admin)
// @Description  Check how many applicants will be affected if sekolah is deactivated
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Sekolah ID"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/sekolah/{id}/impact [get]
func (h *AdminSuperHandler) GetSekolahImpact(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID sekolah tidak valid",
		})
		return
	}

	impact, err := h.superService.GetSekolahImpact(c.Request.Context(), idInt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengecek impact sekolah: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   impact,
	})
}

// SyncQuota godoc
// @Summary      Sync school quota (super admin)
// @Description  Recalculates ms_sekolah_kuota.terisi from actual ps_jalur data
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,message=string,updated=int} "success"
// @Router       /admin/super/sync-quota [post]
func (h *AdminSuperHandler) SyncQuota(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini"})
		return
	}

	n, err := h.superService.SyncAllQuotas(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal sync kuota: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": fmt.Sprintf("Berhasil sync %d baris ms_sekolah_kuota", n),
		"updated": n,
	})
}

// GetAllSekolah godoc
// @Summary      Get all sekolah (super admin)
// @Description  Retrieve a list of all registered schools, with optional filtering by education level (jenjang).
// @Description  Enhanced by sanakcyber (sanak.co.id) and tegar-aja (tegar-src.xyz)
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        jenjang   query     string  false  "Filter by jenjang (SD/SMP)"
// @Success      200  {object}  object{status=bool,data=[]models.Sekolah,count=int} "Example: {status: true, data: [{id: 1, nama_sekolah: 'SD Negeri 01 Batam', npsn: '10101001', jenjang: 'SD', status: 1}], count: 1}"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/sekolah [get]
func (h *AdminSuperHandler) GetAllSekolah(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	// Get jenjang filter from query parameter
	jenjang := c.Query("jenjang")

	sekolahs, err := h.superService.GetAllSekolah(c.Request.Context(), jenjang)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil data sekolah: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   sekolahs,
		"count":  len(sekolahs),
	})
}

// UpdateSystemSettings godoc
// @Summary      Update system settings (super admin)
// @Description  Update system-wide settings
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.SystemSetting true "Settings"
// @Success      200  {object}  models.SystemSetting "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/settings [put]
func (h *AdminSuperHandler) UpdateSystemSettings(c *gin.Context) {
	// Let dinas also access this if configured via router
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin dan dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	var updates map[string]interface{}
	if err := c.ShouldBindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err := h.superService.UpdateSystemSettings(c.Request.Context(), updates)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update settings: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Settings berhasil diupdate",
	})
}

// UploadLogo godoc
// @Summary      Upload system logo (super admin)
// @Description  Upload various system logos (navbar, footer, sidebar, etc.)
// @Tags         admin_super
// @Accept       multipart/form-data
// @Produce      json
// @Security     Bearer
// @Param        type formData string true "Logo type (navbar, footer, sidebar, admin, login)"
// @Param        file formData file true "Logo file"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/settings/logo [post]
func (h *AdminSuperHandler) UploadLogo(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	logoType := c.PostForm("type")
	if logoType == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Tipe logo diperlukan",
		})
		return
	}

	file, header, err := c.Request.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "File tidak ditemukan: " + err.Error(),
		})
		return
	}
	defer file.Close()

	// Validate file size and type (optional but good)
	if header.Size > 2<<20 { // 2MB
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Ukuran file terlalu besar. Maksimal 2MB",
		})
		return
	}

	url, err := h.superService.UploadSystemLogo(c.Request.Context(), logoType, file, header)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal upload logo: " + err.Error(),
		})
		return
	}

	// Automagically update settings if logoType is valid field
	validTypes := map[string]string{
		"navbar":  "navbar_logo",
		"footer":  "footer_logo",
		"sidebar": "sidebar_logo",
		"admin":   "admin_logo",
		"login":   "login_logo",
	}

	if field, ok := validTypes[logoType]; ok {
		updates := map[string]interface{}{
			field: url,
		}
		_ = h.superService.UpdateSystemSettings(c.Request.Context(), updates)
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Logo berhasil diupload",
		"url":     url,
	})
}

// UploadGreetingVideo godoc
// @Summary      Upload greeting video (super admin)
// @Description  Upload greeting video that appears on the home page
// @Tags         admin_super
// @Accept       multipart/form-data
// @Produce      json
// @Security     Bearer
// @Param        file formData file true "Video file"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/settings/video [post]
func (h *AdminSuperHandler) UploadGreetingVideo(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	file, header, err := c.Request.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "File tidak ditemukan: " + err.Error(),
		})
		return
	}
	defer file.Close()

	// Validate file size (e.g., 50MB for video)
	if header.Size > 50<<20 {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Ukuran file terlalu besar. Maksimal 50MB",
		})
		return
	}

	url, err := h.superService.UploadSystemVideo(c.Request.Context(), "greeting", file, header)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal upload video: " + err.Error(),
		})
		return
	}

	// Automagically update settings
	updates := map[string]interface{}{
		"greeting_video_url": url,
	}
	_ = h.superService.UpdateSystemSettings(c.Request.Context(), updates)

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Video berhasil diupload",
		"url":     url,
	})
}

// GetAuditLogs godoc
// @Summary      Get audit logs (super admin)
// @Description  Get system-wide audit logs with pagination
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        page query int false "Page number (default: 1)"
// @Param        filter query string false "Filter by action or username"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/audit-logs [get]
func (h *AdminSuperHandler) GetAuditLogs(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	page := c.DefaultQuery("page", "1")
	pageInt, _ := strconv.Atoi(page)
	filter := c.Query("filter")

	logs, total, err := h.auditSvc.GetLogs(c.Request.Context(), pageInt, 20, filter, "superadmin", 0)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil audit logs: " + err.Error(),
		})
		return
	}

	perPage := 20
	totalPages := (int(total) + perPage - 1) / perPage

	todayCount := h.auditSvc.GetTodayCount(c.Request.Context())
	weekCount := h.auditSvc.GetWeekCount(c.Request.Context())
	activeAdmins := h.auditSvc.GetActiveAdminCount(c.Request.Context())

	c.JSON(http.StatusOK, gin.H{
		"status":     true,
		"data":       logs,
		"page":       pageInt,
		"totalPages": totalPages,
		"total":      total,
		"stats": gin.H{
			"total":         total,
			"today":         todayCount,
			"week":          weekCount,
			"active_admins": activeAdmins,
		},
	})
}

// CreateBackup godoc
// @Summary      Create database backup (super admin)
// @Description  Create a new database backup
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/backup [post]
func (h *AdminSuperHandler) CreateBackup(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	backup, err := h.superService.CreateBackup(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal create backup: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   backup,
	})
}

// GetBackups godoc
// @Summary      Get all backups (super admin)
// @Description  Get list of all database backups
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/backup [get]
func (h *AdminSuperHandler) GetBackups(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	backups, err := h.superService.GetBackups(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil backups: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   backups,
	})
}

// RestoreBackup godoc
// @Summary      Restore database from backup (super admin)
// @Description  Restore database from a backup file
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body object{filename:string} true "Backup filename"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/restore [post]
func (h *AdminSuperHandler) RestoreBackup(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	var req struct {
		Filename string `json:"filename" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err := h.superService.RestoreBackup(c.Request.Context(), req.Filename)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal restore backup: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Database berhasil direstore",
	})
}

// GetHealth godoc
// @Summary      Get system health (super admin)
// @Description  Get comprehensive system health including Redis, Database, and Services.
// @Description  Built by sanakcyber (sanak.co.id) and tegar-aja (tegar-src.xyz)
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "Example: {status: true, data: {db: 'ready', redis: 'ready', uptime: '1h 23m'}}"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/health [get]
func (h *AdminSuperHandler) GetHealth(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	health, err := h.superService.GetHealth(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil health status: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   health,
	})
}

// CreatePeserta godoc
// @Summary      Create new peserta (super admin)
// @Description  Manually create a participant record bypass OTP verification.
// @Description  Designed by sanakcyber (sanak.co.id) and tegar-aja (tegar-src.xyz)
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body object{nama_lengkap:string,nik:string,no_hp:string,email:string,password:string} true "Example: {nama_lengkap: 'Tegar Aja', nik: '3201010101010101', no_hp: '0812345678', email: 'tegar@example.com', password: 'password123'}"
// @Success      201  {object}  map[string]interface{} "Example: {status: true, message: 'Peserta berhasil dibuat'}"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/peserta [post]
func (h *AdminSuperHandler) CreatePeserta(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	var req service.CreatePesertaRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	if err := h.superService.CreatePesertaByAdmin(c.Request.Context(), &req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"status":  true,
		"message": "Peserta berhasil ditambahkan",
	})
}

// GetAllPeserta godoc
// @Summary      Get all peserta (super admin)
// @Description  Get a list of all participants with pagination, search, and status filtering.
// @Description  Powered by sanakcyber (sanak.co.id) and tegar-aja (tegar-src.xyz)
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        page    query     int     false  "Page number (default: 1)"
// @Param        limit   query     int     false  "Items per page (default: 50)"
// @Param        status  query     string  false  "Filter by status (PENDING, DITERIMA, DITOLAK)"
// @Success      200  {object}  map[string]interface{} "Example: {status: true, data: [{id: 1025, idps: 5001, no_pendaftaran: 'REG-2024-0001', nama_lengkap: 'Ahmad Tegar Rasyid', nik: '3201020304050607', nisn: '0012345678', sekolah_diterima: 'SMP Negeri 1 Padang', jalur_diterima: 'Zonasi', status_berkas: 'DITERIMA', created_at: '2024-03-08T10:00:00Z', nama_sekolah1: 'SMP Negeri 1 Padang', nama_sekolah2: 'SMP Negeri 5 Padang'}]}"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/peserta [get]
func (h *AdminSuperHandler) GetAllPeserta(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	page := c.DefaultQuery("page", "1")
	limit := c.DefaultQuery("limit", "50")
	status := c.Query("status")

	pageInt, _ := strconv.Atoi(page)
	limitInt, _ := strconv.Atoi(limit)

	peserta, err := h.superService.GetAllPeserta(c.Request.Context(), pageInt, limitInt, status)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil data peserta: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   peserta,
	})
}

// GetAllPesertaSuper godoc
// @Summary      Get all peserta for super admin
// @Description  Get all peserta regardless of sekolah or jenjang
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/all-peserta [get]
func (h *AdminSuperHandler) GetAllPesertaSuper(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	// Get jenjang filter from query parameter
	jenjang := c.Query("jenjang")

	// Query ps_spmb table with sekolah join and accepted school info
	var args []interface{}
	whereClause := ""
	if jenjang != "" {
		whereClause = "WHERE (s1.jenjang = ? OR s2.jenjang = ?)"
		args = append(args, jenjang, jenjang)
	}

	query := fmt.Sprintf(`
		SELECT
			p.id, p.idps, p.no_pendaftaran, p.nik, p.nama_lengkap, p.tempat_lahir,
			p.tanggal_lahir, p.jenis_kelamin, p.idagama, p.alamat, p.idkelurahan,
			p.lat, p.nama_ayah, p.nik_ayah, p.pekerjaan_ayah, p.pendidikan_ayah,
			p.nama_ibu, p.nik_ibu, p.pekerjaan_ibu, p.pendidikan_ibu, p.kurang_mampu, p.khusus,
			p.no_hp_ayah, p.alamat_ayah, p.no_hp_ibu, p.alamat_ibu,
			COALESCE(mpa.nama_pekerjaan, '') as pekerjaan_ayah_name,
			COALESCE(mpda.nama_pendidikan, '') as pendidikan_ayah_name,
			COALESCE(mpi.nama_pekerjaan, '') as pekerjaan_ibu_name,
			COALESCE(mpdi.nama_pendidikan, '') as pendidikan_ibu_name,
			p.complete_datadiri, p.complete_perwalian, p.complete_berkas,
			p.idsekolah1, p.idsekolah2, p.self_konfirmation, p.status_berkas,
			s1.nama_sekolah as nama_sekolah1, s2.nama_sekolah as nama_sekolah2,
			s1.npsn as npsn1, s2.npsn as npsn2,
			p.no_hp, p.nisn,
			p.created_at, p.updated_at,
			k.nama_kecamatan as kecamatan,
			COALESCE(sditerima.nama_sekolah, '') as sekolah_diterima,
			COALESCE(jditerima.nama_jalur, '') as jalur_diterima,
			COALESCE(pj_acc.idsekolah, 0) as idsekolah_diterima
		FROM ps_spmb p
		LEFT JOIN ms_sekolah s1 ON p.idsekolah1 = s1.id
		LEFT JOIN ms_sekolah s2 ON p.idsekolah2 = s2.id
		LEFT JOIN ms_kelurahan k ON p.idkelurahan = k.idkelurahan
		LEFT JOIN ps_jalur pj_acc ON pj_acc.idps = p.idps AND pj_acc.status_spmb = 1
		LEFT JOIN ms_sekolah sditerima ON pj_acc.idsekolah = sditerima.id
		LEFT JOIN ms_jalurspmb jditerima ON pj_acc.idjalur = jditerima.idjalur
		LEFT JOIN ms_pekerjaan mpa ON p.pekerjaan_ayah = mpa.idpekerjaan
		LEFT JOIN ms_pendidikan mpda ON p.pendidikan_ayah = mpda.idpendidikan
		LEFT JOIN ms_pekerjaan mpi ON p.pekerjaan_ibu = mpi.idpekerjaan
		LEFT JOIN ms_pendidikan mpdi ON p.pendidikan_ibu = mpdi.idpendidikan
		%s
		ORDER BY p.created_at DESC
		LIMIT 2000
	`, whereClause)

	type PesertaResult struct {
		ID            int      `json:"id"`
		IDPS          int      `json:"idps"`
		NoPendaftaran string   `json:"no_pendaftaran"`
		NIK           string   `json:"nik"`
		NamaLengkap   string   `json:"nama_lengkap"`
		TempatLahir   string   `json:"tempat_lahir"`
		TanggalLahir  string   `json:"tanggal_lahir"`
		JenisKelamin  string   `json:"jenis_kelamin"`
		IDAgama       int      `json:"idagama"`
		Alamat        *string  `json:"alamat"`
		IDKelurahan   *int     `json:"idkelurahan"`
		Lat           *float64 `json:"lat"`
		// Long              *float64 `json:"long"` // Temporarily removed due to SQL syntax issues
		NamaAyah           *string `json:"nama_ayah"`
		NIKAyah            *string `json:"nik_ayah"`
		PekerjaanAyah      int     `json:"pekerjaan_ayah_id" gorm:"column:pekerjaan_ayah"`
		PendidikanAyah     int     `json:"pendidikan_ayah_id" gorm:"column:pendidikan_ayah"`
		NamaIbu            *string `json:"nama_ibu"`
		NIKIbu             *string `json:"nik_ibu"`
		PekerjaanIbu       int     `json:"pekerjaan_ibu_id" gorm:"column:pekerjaan_ibu"`
		PendidikanIbu      int     `json:"pendidikan_ibu_id" gorm:"column:pendidikan_ibu"`
		NoHPAyah           *string `json:"no_hp_ayah"`
		AlamatAyah         *string `json:"alamat_ayah"`
		NoHPIbu            *string `json:"no_hp_ibu"`
		AlamatIbu          *string `json:"alamat_ibu"`
		PekerjaanAyahName  string  `json:"pekerjaan_ayah" gorm:"column:pekerjaan_ayah_name"`
		PendidikanAyahName string  `json:"pendidikan_ayah" gorm:"column:pendidikan_ayah_name"`
		PekerjaanIbuName   string  `json:"pekerjaan_ibu" gorm:"column:pekerjaan_ibu_name"`
		PendidikanIbuName  string  `json:"pendidikan_ibu" gorm:"column:pendidikan_ibu_name"`
		KurangMampu        int     `json:"kurang_mampu"`
		Khusus             int     `json:"khusus"`
		CompleteDataDiri   int     `json:"complete_datadiri"`
		CompletePerwalian  int     `json:"complete_perwalian"`
		CompleteBerkas     int     `json:"complete_berkas"`
		IDSekolah1         *int    `json:"idsekolah1"`
		IDSekolah2         *int    `json:"idsekolah2"`
		NamaSekolah1       *string `json:"nama_sekolah1"`
		NamaSekolah2       *string `json:"nama_sekolah2"`
		Npsn1              *string `json:"npsn1"`
		Npsn2              *string `json:"npsn2"`
		NoHp               *string `json:"no_hp"`
		Nisn               *string `json:"nisn"`
		SelfKonfirmation   int     `json:"self_konfirmation"`
		StatusBerkas       string  `json:"status_berkas"`
		CreatedAt          string  `json:"created_at"`
		UpdatedAt          string  `json:"updated_at"`
		Kecamatan          *string `json:"kecamatan"`
		// Accepted school info
		SekolahDiterima   string `json:"sekolah_diterima"`
		JalurDiterima     string `json:"jalur_diterima"`
		IDSekolahDiterima int    `json:"idsekolah_diterima"`
	}

	var peserta []PesertaResult
	err := database.DB.WithContext(c.Request.Context()).Raw(query, args...).Scan(&peserta).Error
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil data peserta: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   peserta,
	})
}

// GetPesertaDetailSuper godoc
// @Summary      Get peserta detail (super admin)
// @Description  Get detailed information about a participant including personal data, parents/guardians, choices, and document URLs.
// @Description  Built by sanakcyber (sanak.co.id) and tegar-aja (tegar-src.xyz)
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Peserta ID (e.g., 1025)"
// @Success      200  {object}  map[string]interface{} "Example: {status: true, data: {id: 1025, idps: 5001, nama_lengkap: 'Ahmad Tegar Rasyid', nik: '3201020304050607', tempat_lahir: 'Padang', tanggal_lahir: '2012-05-15', nama_ayah: 'Suryadi', nik_ayah: '3201020304050001', phone_ayah: '081266001122', nama_ibu: 'Siti Aminah', nik_ibu: '3201020304050002', scholarship: 'KIP-998877', address: 'Jl. Ahmad Yani No. 123, Padang', kk_url: 'https://cdn.sanak.co.id/docs/kk_1025.jpg', akte_url: 'https://cdn.tegar-src.xyz/docs/akte_1025.jpg', status_berkas: 'DITERIMA', sekolah_diterima: 'SMP Negeri 1 Padang'}}"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/super/peserta/{id} [get]
func (h *AdminSuperHandler) GetPesertaDetailSuper(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID peserta tidak valid",
		})
		return
	}

	peserta, err := h.superService.GetPesertaDetailSuper(c.Request.Context(), idInt)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Peserta tidak ditemukan",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   peserta,
	})
}

// DeletePeserta godoc
// @Summary      Delete peserta (super admin)
// @Description  Delete peserta and associated auth account
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Peserta ID"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/super/peserta/{id} [delete]
func (h *AdminSuperHandler) DeletePeserta(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID peserta tidak valid",
		})
		return
	}

	if err := h.superService.DeletePeserta(c.Request.Context(), idInt); err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Peserta berhasil dihapus",
	})
}

// UpdatePesertaStatus godoc
// @Summary      Update peserta status (super admin)
// @Description  Update peserta kelulusan status
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Peserta ID"
// @Param        request body object{status:string} true "Status data"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/peserta/{id} [put]
func (h *AdminSuperHandler) UpdatePeserta(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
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

	err = h.superService.UpdatePeserta(c.Request.Context(), idInt, &req)
	if err != nil {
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

// ResetPesertaPassword godoc
// @Summary      Reset participant password (super admin / dinas)
// @Description  Reset password akun login peserta
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Peserta ID"
// @Param        request body object{new_password:string} true "New password"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/peserta/{id}/reset-password [post]
func (h *AdminSuperHandler) ResetPesertaPassword(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID peserta tidak valid",
		})
		return
	}

	var req struct {
		NewPassword string `json:"new_password" binding:"required,min=6"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	if err := h.superService.ResetPesertaPassword(c.Request.Context(), idInt, req.NewPassword); err != nil {
		status := http.StatusInternalServerError
		if errors.Is(err, service.ErrPesertaNotFound) {
			status = http.StatusNotFound
		}
		c.JSON(status, gin.H{
			"status":  false,
			"message": "Gagal reset password peserta: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Password peserta berhasil direset",
	})
}

// SendParticipantChat godoc
// @Summary      Send chat to participant
// @Description  Send a message to participant via WA/Email and record it as a complaint
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Peserta ID"
// @Param        request body models.ChatParticipantRequest true "Chat message"
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /admin/super/peserta/{id}/chat [post]
func (h *AdminSuperHandler) SendParticipantChat(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	id := c.Param("id")
	idInt, _ := strconv.Atoi(id)

	var req models.ChatParticipantRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err := h.superService.SendParticipantChat(c.Request.Context(), idInt, req.Message)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal kirim pesan: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Pesan berhasil dikirim ke peserta dan tercatat di pengaduan",
	})
}

// GetAllJalur godoc
// @Summary      Get all jalur (super admin)
// @Description  Get list of all jalur pendaftaran
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/jalur [get]
func (h *AdminSuperHandler) GetAllJalur(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	role := ""
	if exists {
		role = roleInterface.(string)
	}

	if role != "superadmin" && role != "dinas" && role != "sekolah" && role != "kepala_sekolah" {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Anda tidak memiliki izin untuk mengakses endpoint ini",
		})
		return
	}

	jalur, err := h.superService.GetAllJalur(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil data jalur: " + err.Error(),
		})
		return
	}

	// Filter by Jenjang if user is from a school
	if role == "sekolah" || role == "kepala_sekolah" {
		sekolahIDInterface, _ := c.Get("sekolah_id")
		if sekolahIDInterface != nil {
			sekolahID := sekolahIDInterface.(int)
			var sekolah models.Sekolah
			if err := h.superService.GetDB().First(&sekolah, sekolahID).Error; err == nil {
				jenjangSekolah := strings.TrimSpace(strings.ToUpper(sekolah.Jenjang))
				filtered := []models.JalurSPMB{}
				for _, j := range jalur {
					jenjangJalur := strings.TrimSpace(strings.ToUpper(j.Jenjang))
					if jenjangJalur == jenjangSekolah || jenjangJalur == "ALL" || jenjangJalur == "" {
						filtered = append(filtered, j)
					}
				}
				fmt.Printf("[GetAllJalur] School: %s, Jenjang: %s, Found: %d, Filtered: %d\n", sekolah.NamaSekolah, jenjangSekolah, len(jalur), len(filtered))
				jalur = filtered
			} else {
				fmt.Printf("[GetAllJalur] School ID %d not found: %v\n", sekolahID, err)
			}
		} else {
			fmt.Println("[GetAllJalur] sekolah_id not found in context")
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   jalur,
	})
}

// CreateJalur godoc
// @Summary      Create new jalur (super admin)
// @Description  Create new jalur pendaftaran
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body object{nama_jalur:string,kuota:int,deskripsi:string,is_active:boolean} true "Jalur data"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/jalur [post]
func (h *AdminSuperHandler) CreateJalur(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	var req service.CreateJalurRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err := h.superService.CreateJalur(c.Request.Context(), req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal membuat jalur: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Jalur berhasil dibuat",
	})
}

// UpdateJalur godoc
// @Summary      Update jalur (super admin)
// @Description  Update existing jalur
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Jalur ID"
// @Param        request body object{name_jalur:string,kuota:int,deskripsi:string,is_active:boolean} true "Jalur data"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/jalur/{id} [put]
func (h *AdminSuperHandler) UpdateJalur(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID jalur tidak valid",
		})
		return
	}

	var req service.CreateJalurRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err = h.superService.UpdateJalur(c.Request.Context(), idInt, req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update jalur: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Jalur berhasil diupdate",
	})
}

// DeleteJalur godoc
// @Summary      Delete jalur (super admin)
// @Description  Delete jalur
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id   path      int  true  "Jalur ID"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/super/jalur/{id} [delete]
func (h *AdminSuperHandler) DeleteJalur(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID jalur tidak valid",
		})
		return
	}

	err = h.superService.DeleteJalur(c.Request.Context(), idInt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus jalur: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Jalur berhasil dihapus",
	})
}

// ToggleJalur godoc
// @Summary      Toggle jalur active status (super admin)
// @Tags         admin_super
// @Security     Bearer
// @Param        id path int true "Jalur ID"
// @Success      200  {object}  object{status=bool,is_active=bool,message=string}
// @Router       /admin/super/jalur/{id}/toggle [patch]
func (h *AdminSuperHandler) ToggleJalur(c *gin.Context) {
	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID jalur tidak valid"})
		return
	}
	isActive, err := h.superService.ToggleJalur(c.Request.Context(), idInt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	msg := "Jalur dinonaktifkan"
	if isActive {
		msg = "Jalur diaktifkan"
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "is_active": isActive, "message": msg})
}

// GetReports godoc
// @Summary      Get reports data (super admin)
// @Description  Get various reports and analytics
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        type query string false "Report type: peserta, sekolah, jalur, kelulusan"
// @Param        jenjang query string false "Filter by jenjang: SD, SMP"
// @Param        tahun query string false "Filter by tahun"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/reports [get]
func (h *AdminSuperHandler) GetReports(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	reportType := c.DefaultQuery("type", "peserta")
	jenjang := c.Query("jenjang")
	tahun := c.Query("tahun")
	period := c.DefaultQuery("period", "month")

	reports, err := h.superService.GetReports(c.Request.Context(), reportType, jenjang, tahun, period)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil laporan: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   reports,
	})
}

// GetBulkActionStats godoc
// @Summary      Get bulk action stats (super admin)
// @Description  Get statistics for bulk operations
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        entity_type query string false "Entity type: peserta, sekolah, jalur"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/stats [get]
func (h *AdminSuperHandler) GetBulkActionStats(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	entityType := c.DefaultQuery("entity_type", "peserta")

	stats, err := h.superService.GetBulkActionStats(c.Request.Context(), entityType)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil statistik: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   stats,
	})
}

// ExecuteBulkAction godoc
// @Summary      Execute bulk action (super admin)
// @Description  Perform mass operations (verify, delete, activate, etc.) on multiple entities at once.
// @Description  Powered by sanakcyber (sanak.co.id) and tegar-aja (tegar-src.xyz)
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body object{action:string,entity_type:string,ids:[]int,params:object} true "Example: {action: 'verify', entity_type: 'peserta', ids: [1025, 1026], params: {status: 'DITERIMA', catatan: 'Berkas lengkap'}}"
// @Success      200  {object}  map[string]interface{} "Example: {status: true, data: {affected: 2, message: 'Berhasil memproses 2 dari 2 peserta'}}"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/bulk-action [post]
func (h *AdminSuperHandler) ExecuteBulkAction(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	var req models.BulkActionRequest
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

	result, err := h.superService.ExecuteBulkAction(c.Request.Context(), adminID, req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal eksekusi bulk action: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Bulk action berhasil dieksekusi",
		"data":    result,
	})
}

// GetBulkActionPreview godoc
// @Summary      Preview bulk action (super admin)
// @Description  Preview which entities will be affected by bulk action
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body object{action:string,entity_type:string,filter:object} true "Preview data"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/bulk-preview [post]
func (h *AdminSuperHandler) GetBulkActionPreview(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	var req struct {
		Action     string                 `json:"action" binding:"required"`
		EntityType string                 `json:"entity_type" binding:"required"`
		Filter     map[string]interface{} `json:"filter"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	preview, err := h.superService.GetBulkActionPreview(c.Request.Context(), req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan preview: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   preview,
	})
}

// GetMasterData godoc
// @Summary      Get master data (super admin)
// @Description  Get master data by type
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        type path string true "Data type: jalur, kelurahan, agama, pekerjaan, pendidikan, khusus, transport"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/master-data/{type} [get]
func (h *AdminSuperHandler) GetMasterData(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	dataType := c.Param("type")
	if dataType == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Tipe data diperlukan",
		})
		return
	}

	data, err := h.superService.GetMasterData(c.Request.Context(), dataType)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil master data: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   data,
	})
}

// CreateMasterData godoc
// @Summary      Create master data (super admin)
// @Description  Create new master data entry
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        type path string true "Data type: jalur, kelurahan, agama, pekerjaan, pendidikan, khusus, transport"
// @Param        request body object{data:object} true "Data entry"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/master-data/{type} [post]
func (h *AdminSuperHandler) CreateMasterData(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	dataType := c.Param("type")
	if dataType == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Tipe data diperlukan",
		})
		return
	}

	var req struct {
		Data interface{} `json:"data" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err := h.superService.CreateMasterData(c.Request.Context(), dataType, req.Data)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal membuat master data: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Master data berhasil dibuat",
	})
}

// UpdateMasterData godoc
// @Summary      Update master data (super admin)
// @Description  Update existing master data entry
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        type path string true "Data type: jalur, kelurahan, agama, pekerjaan, pendidikan, khusus, transport"
// @Param        id path int true "Data ID"
// @Param        request body object{data:object} true "Data entry"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/master-data/{type}/{id} [put]
func (h *AdminSuperHandler) UpdateMasterData(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	dataType := c.Param("type")
	if dataType == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Tipe data diperlukan",
		})
		return
	}

	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID tidak valid",
		})
		return
	}

	var req struct {
		Data interface{} `json:"data" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err = h.superService.UpdateMasterData(c.Request.Context(), dataType, idInt, req.Data)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update master data: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Master data berhasil diupdate",
	})
}

// DeleteMasterData godoc
// @Summary      Delete master data (super admin)
// @Description  Delete master data entry
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        type path string true "Data type: jalur, kelurahan, agama, pekerjaan, pendidikan, khusus, transport"
// @Param        id path int true "Data ID"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/master-data/{type}/{id} [delete]
func (h *AdminSuperHandler) DeleteMasterData(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	dataType := c.Param("type")
	if dataType == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Tipe data diperlukan",
		})
		return
	}

	id := c.Param("id")
	idInt, err := strconv.Atoi(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID tidak valid",
		})
		return
	}

	err = h.superService.DeleteMasterData(c.Request.Context(), dataType, idInt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus master data: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Master data berhasil dihapus",
	})
}

// GetExport godoc
// @Summary      Get export data (super admin)
// @Description  Export data in various formats
// @Tags         admin_super
// @Accept       json
// @Produce      json, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
// @Security     Bearer
// @Param        format query string false "Export format: json, excel, csv"
// @Param        type query string false "Data type: peserta, sekolah, statistik"
// @Param        jenjang query string false "Filter by jenjang"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/export [get]
func (h *AdminSuperHandler) GetExport(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	format := c.DefaultQuery("format", "excel")
	dataType := c.DefaultQuery("type", "peserta")
	jenjang := c.Query("jenjang")
	year := c.DefaultQuery("year", fmt.Sprintf("%d", time.Now().Year()))
	statusVerifikasi := c.Query("status_verifikasi")
	statusKelulusan := c.Query("status_kelulusan")

	data, err := h.superService.GetExport(c.Request.Context(), dataType, jenjang, format, year, statusVerifikasi, statusKelulusan)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengekspor data: " + err.Error(),
		})
		return
	}

	filename := fmt.Sprintf("spmb_%s_%s", dataType, year)

	// Set content type based on format and send
	switch format {
	case "excel":
		contentType := "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
		c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s.xlsx", filename))
		c.Data(http.StatusOK, contentType, data)
	case "csv":
		contentType := "text/csv; charset=utf-8"
		c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s.csv", filename))
		c.Data(http.StatusOK, contentType, data)
	default:
		c.Data(http.StatusOK, "application/json; charset=utf-8", data)
	}
}

// GetExportCount godoc
// @Summary      Get export count (super admin)
// @Description  Get count of records that will be exported
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        type query string false "Data type: peserta, sekolah, jalur, admin"
// @Param        jenjang query string false "Filter by jenjang"
// @Param        year query string false "Filter by year"
// @Param        status_verifikasi query string false "Filter by verification status"
// @Param        status_kelulusan query string false "Filter by graduation status"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/export/count [get]
func (h *AdminSuperHandler) GetExportCount(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	params := map[string]string{
		"type":              c.DefaultQuery("type", "peserta"),
		"jenjang":           c.Query("jenjang"),
		"year":              c.Query("year"),
		"status_verifikasi": c.Query("status_verifikasi"),
		"status_kelulusan":  c.Query("status_kelulusan"),
	}

	count, err := h.superService.GetExportCount(c.Request.Context(), params)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghitung data: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data": gin.H{
			"count": count,
		},
	})
}

// DeleteBackup godoc
// @Summary      Delete backup file (super admin)
// @Description  Delete a database backup file
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        filename path string true "Backup filename"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/super/backups/{filename} [delete]
func (h *AdminSuperHandler) DeleteBackup(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	filename := c.Param("filename")
	if filename == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Filename diperlukan",
		})
		return
	}

	err := h.superService.DeleteBackup(c.Request.Context(), filename)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus backup: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Backup berhasil dihapus",
	})
}

// DownloadBackup godoc
// @Summary      Download backup file (super admin)
// @Description  Download a database backup file
// @Tags         admin_super
// @Accept       json
// @Produce      application/octet-stream
// @Security     Bearer
// @Param        filename path string true "Backup filename"
// @Success      200  {file} file "Backup file"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /admin/super/backups/{filename}/download [get]
func (h *AdminSuperHandler) DownloadBackup(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	filename := c.Param("filename")
	if filename == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Filename diperlukan",
		})
		return
	}

	fileData, err := h.superService.DownloadBackup(c.Request.Context(), filename)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendownload backup: " + err.Error(),
		})
		return
	}

	c.Header("Content-Type", "application/octet-stream")
	c.Header("Content-Disposition", "attachment; filename=\""+filename+"\"")
	c.Data(http.StatusOK, "application/octet-stream", fileData)
}

// GetSystemSettings godoc
// @Summary      Get system settings (super admin)
// @Description  Get system settings
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/settings [get]
func (h *AdminSuperHandler) GetSystemSettings(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	settings, err := h.superService.GetSystemSettings(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil settings: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   settings,
	})
}

// WhatsApp Session Management Handlers - Enhanced Multi-Session Support

// GetAllWhatsAppSessions godoc
// @Summary      Get all WhatsApp sessions (super admin only)
// @Description  Get list of all WhatsApp sessions
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/whatsapp/sessions [get]
func (h *AdminSuperHandler) GetAllWhatsAppSessions(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	sessions, err := h.superService.GetAllWhatsAppSessions(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil sesi WhatsApp: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   sessions,
	})
}

// GetWhatsAppSession godoc
// @Summary      Get specific WhatsApp session (super admin only)
// @Description  Get a specific WhatsApp session by ID
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id path string true "Session ID"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/whatsapp/session/{id} [get]
func (h *AdminSuperHandler) GetWhatsAppSession(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	sessionID := c.Param("id")
	if sessionID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Session ID is required",
		})
		return
	}

	session, err := h.superService.GetWhatsAppSession(c.Request.Context(), sessionID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil sesi WhatsApp: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   session,
	})
}

// ConnectWhatsApp godoc
// @Summary      Connect/initiate WhatsApp session (super admin only)
// @Description  Start WhatsApp connection with QR code, pairing code, or link
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body object{name:string,method:string} true "Connection details"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/whatsapp/connect [post]
func (h *AdminSuperHandler) ConnectWhatsApp(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	var req struct {
		Name   string `json:"name"`
		Method string `json:"method"` // "qr", "code", or "link"
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Invalid request body",
		})
		return
	}

	if req.Name == "" {
		req.Name = "WhatsApp Session " + time.Now().Format("2006-01-02 15:04")
	}

	session, err := h.superService.ConnectWhatsApp(c.Request.Context(), req.Name, req.Method)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal memulai koneksi WhatsApp: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "WhatsApp connection initiated",
		"data":    session,
	})
}

// DisconnectWhatsApp godoc
// @Summary      Disconnect WhatsApp session (super admin only)
// @Description  Disconnect a specific WhatsApp session
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id path string true "Session ID"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/whatsapp/disconnect [post]
func (h *AdminSuperHandler) DisconnectWhatsApp(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	var req struct {
		SessionID string `json:"session_id" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Session ID is required",
		})
		return
	}

	err := h.superService.DisconnectWhatsApp(c.Request.Context(), req.SessionID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal memutus koneksi WhatsApp: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "WhatsApp disconnected successfully",
	})
}

// DeleteWhatsAppSession godoc
// @Summary      Delete WhatsApp session (super admin only)
// @Description  Delete a WhatsApp session (requires re-scan)
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id path string true "Session ID"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/whatsapp/session/{id} [delete]
func (h *AdminSuperHandler) DeleteWhatsAppSession(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	sessionID := c.Param("id")
	if sessionID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Session ID is required",
		})
		return
	}

	err := h.superService.DeleteWhatsAppSession(c.Request.Context(), sessionID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus sesi WhatsApp: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "WhatsApp session deleted successfully",
	})
}

// RenameWhatsAppSession godoc
// @Summary      Rename WhatsApp session (super admin only)
// @Description  Rename a WhatsApp session
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id path string true "Session ID"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/whatsapp/session/{id}/rename [put]
func (h *AdminSuperHandler) RenameWhatsAppSession(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	sessionID := c.Param("id")
	if sessionID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Session ID is required",
		})
		return
	}

	var req struct {
		Name string `json:"name" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Name is required",
		})
		return
	}

	err := h.superService.RenameWhatsAppSession(c.Request.Context(), sessionID, req.Name)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal rename sesi WhatsApp: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "WhatsApp session renamed successfully",
	})
}

// SetDefaultWhatsAppSession godoc
// @Summary      Set default WhatsApp session (super admin only)
// @Description  Set a session as the default for sending messages
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id path string true "Session ID"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/whatsapp/session/{id}/set-default [put]
func (h *AdminSuperHandler) SetDefaultWhatsAppSession(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	sessionID := c.Param("id")
	if sessionID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Session ID is required",
		})
		return
	}

	err := h.superService.SetDefaultWhatsAppSession(c.Request.Context(), sessionID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal set default session: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Default session updated successfully",
	})
}

// ToggleWhatsAppSession godoc
// @Summary      Toggle WhatsApp session status (super admin only)
// @Description  Toggle a session between active and disconnected
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        id path string true "Session ID"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/whatsapp/session/{id}/toggle [put]
func (h *AdminSuperHandler) ToggleWhatsAppSession(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	sessionID := c.Param("id")
	if sessionID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Session ID is required",
		})
		return
	}

	var req struct {
		Active bool `json:"active"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Active status is required",
		})
		return
	}

	err := h.superService.ToggleWhatsAppSessionStatus(c.Request.Context(), sessionID, req.Active)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal toggle session: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Session status updated successfully",
	})
}

// GetWhatsAppConfig godoc
// @Summary      Get WhatsApp configuration (super admin only)
// @Description  Get current WhatsApp configuration
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/whatsapp/config [get]
func (h *AdminSuperHandler) GetWhatsAppConfig(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	config, err := h.superService.GetWhatsAppConfig(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil konfigurasi WhatsApp: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   config,
	})
}

// UpdateWhatsAppConfig godoc
// @Summary      Update WhatsApp configuration (super admin only)
// @Description  Update WhatsApp configuration
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body object{business_number:string,database_path:string,auto_reconnect:boolean,webhook_url:string,max_sessions:int} true "Config"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/whatsapp/config [put]
func (h *AdminSuperHandler) UpdateWhatsAppConfig(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	var req models.WhatsAppConfig

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Invalid request body",
		})
		return
	}

	err := h.superService.UpdateWhatsAppConfig(c.Request.Context(), &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengupdate konfigurasi WhatsApp: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Konfigurasi WhatsApp berhasil diupdate",
	})
}

// SendWhatsAppTestMessage godoc
// @Summary      Send test WhatsApp message (super admin only)
// @Description  Send a test message to verify WhatsApp connection
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body object{session_id:string,to:string,message:string} true "Message"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/whatsapp/send [post]
func (h *AdminSuperHandler) SendWhatsAppTestMessage(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin atau dinas yang dapat mengakses endpoint ini",
		})
		return
	}

	var req struct {
		SessionID string `json:"session_id"`
		To        string `json:"to" binding:"required"`
		Message   string `json:"message" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Invalid request body",
		})
		return
	}

	err := h.superService.SendWhatsAppTestMessage(c.Request.Context(), req.SessionID, req.To, req.Message)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengirim pesan test: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Pesan test berhasil dikirim",
	})
}

// ===== CMS Management Handlers (Timeline, Requirements, Flow) =====

// GetTimelines godoc
func (h *AdminSuperHandler) GetTimelines(c *gin.Context) {
	timelines, err := h.superService.GetTimelines(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil timeline: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   timelines,
	})
}

// CreateTimeline godoc
func (h *AdminSuperHandler) CreateTimeline(c *gin.Context) {
	var req models.CreateTimelineRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}
	err := h.superService.CreateTimeline(c.Request.Context(), &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal membuat timeline: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Timeline berhasil dibuat",
	})
}

// UpdateTimeline godoc
func (h *AdminSuperHandler) UpdateTimeline(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)
	var updates map[string]interface{}
	if err := c.ShouldBindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid",
		})
		return
	}
	err := h.superService.UpdateTimeline(c.Request.Context(), id, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update timeline: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Timeline berhasil diupdate",
	})
}

// DeleteTimeline godoc
func (h *AdminSuperHandler) DeleteTimeline(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)
	err := h.superService.DeleteTimeline(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus timeline: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Timeline berhasil dihapus",
	})
}

// GetRequirements godoc
func (h *AdminSuperHandler) GetRequirements(c *gin.Context) {
	requirements, err := h.superService.GetRequirements(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil persyaratan: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   requirements,
	})
}

// CreateRequirement godoc
func (h *AdminSuperHandler) CreateRequirement(c *gin.Context) {
	var req models.CreateRequirementRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid",
		})
		return
	}
	err := h.superService.CreateRequirement(c.Request.Context(), &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal membuat persyaratan: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Persyaratan berhasil dibuat",
	})
}

// UpdateRequirement godoc
func (h *AdminSuperHandler) UpdateRequirement(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)
	var updates map[string]interface{}
	if err := c.ShouldBindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid",
		})
		return
	}
	err := h.superService.UpdateRequirement(c.Request.Context(), id, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update persyaratan: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Persyaratan berhasil diupdate",
	})
}

// DeleteRequirement godoc
func (h *AdminSuperHandler) DeleteRequirement(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)
	err := h.superService.DeleteRequirement(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus persyaratan: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Persyaratan berhasil dihapus",
	})
}

// GetRegistrationFlows godoc
func (h *AdminSuperHandler) GetRegistrationFlows(c *gin.Context) {
	flows, err := h.superService.GetRegistrationFlows(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil alur pendaftaran: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   flows,
	})
}

// CreateRegistrationFlow godoc
func (h *AdminSuperHandler) CreateRegistrationFlow(c *gin.Context) {
	var req models.CreateFlowRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid",
		})
		return
	}
	err := h.superService.CreateRegistrationFlow(c.Request.Context(), &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal membuat alur pendaftaran: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Alur pendaftaran berhasil dibuat",
	})
}

// UpdateRegistrationFlow godoc
func (h *AdminSuperHandler) UpdateRegistrationFlow(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)
	var updates map[string]interface{}
	if err := c.ShouldBindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid",
		})
		return
	}
	err := h.superService.UpdateRegistrationFlow(c.Request.Context(), id, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update alur pendaftaran: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Alur pendaftaran berhasil diupdate",
	})
}

// DeleteRegistrationFlow godoc
func (h *AdminSuperHandler) DeleteRegistrationFlow(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)
	err := h.superService.DeleteRegistrationFlow(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus alur pendaftaran: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Alur pendaftaran berhasil dihapus",
	})
}

// DeleteAllTimelines godoc
func (h *AdminSuperHandler) DeleteAllTimelines(c *gin.Context) {
	err := h.superService.DeleteAllTimelines(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus semua timeline: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Seluruh timeline berhasil dihapus",
	})
}

// DeleteAllRequirements godoc
func (h *AdminSuperHandler) DeleteAllRequirements(c *gin.Context) {
	err := h.superService.DeleteAllRequirements(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus semua persyaratan: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Seluruh persyaratan berhasil dihapus",
	})
}

// DeleteAllFlows godoc
func (h *AdminSuperHandler) DeleteAllFlows(c *gin.Context) {
	err := h.superService.DeleteAllFlows(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus semua alur: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Seluruh alur berhasil dihapus",
	})
}

// GetFAQs godoc
func (h *AdminSuperHandler) GetFAQs(c *gin.Context) {
	faqs, err := h.superService.GetFAQs(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil faq: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   faqs,
	})
}

// CreateFAQ godoc
func (h *AdminSuperHandler) CreateFAQ(c *gin.Context) {
	var req models.CreateFAQRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid",
		})
		return
	}
	err := h.superService.CreateFAQ(c.Request.Context(), &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal membuat faq: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Faq berhasil dibuat",
	})
}

// UpdateFAQ godoc
func (h *AdminSuperHandler) UpdateFAQ(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)
	var updates map[string]interface{}
	if err := c.ShouldBindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid",
		})
		return
	}
	err := h.superService.UpdateFAQ(c.Request.Context(), id, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update faq: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Faq berhasil diupdate",
	})
}

// DeleteFAQ deletes a FAQ
func (h *AdminSuperHandler) DeleteFAQ(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)
	err := h.superService.DeleteFAQ(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus faq: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Faq berhasil dihapus",
	})
}

// DeleteAllFAQs godoc
func (h *AdminSuperHandler) DeleteAllFAQs(c *gin.Context) {
	err := h.superService.DeleteAllFAQs(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus semua faq: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Seluruh faq berhasil dihapus",
	})
}

// GetJuknis godoc
func (h *AdminSuperHandler) GetJuknis(c *gin.Context) {
	juknis, err := h.superService.GetJuknis(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil juknis: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   juknis,
	})
}

// CreateJuknis godoc
func (h *AdminSuperHandler) CreateJuknis(c *gin.Context) {
	var req models.CreateJuknisRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid",
		})
		return
	}
	err := h.superService.CreateJuknis(c.Request.Context(), &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal membuat juknis: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Juknis berhasil dibuat",
	})
}

// UpdateJuknis godoc
func (h *AdminSuperHandler) UpdateJuknis(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)
	var updates map[string]interface{}
	if err := c.ShouldBindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid",
		})
		return
	}
	err := h.superService.UpdateJuknis(c.Request.Context(), id, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update juknis: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Juknis berhasil diupdate",
	})
}

// DeleteJuknis godoc
func (h *AdminSuperHandler) DeleteJuknis(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)
	err := h.superService.DeleteJuknis(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus juknis: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Juknis berhasil dihapus",
	})
}

// DeleteAllJuknis godoc
func (h *AdminSuperHandler) DeleteAllJuknis(c *gin.Context) {
	err := h.superService.DeleteAllJuknis(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus semua juknis: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Seluruh juknis berhasil dihapus",
	})
}

// GetUnverifiedOTPUsers godoc
// @Summary      Get pending account verification users
// @Description  Get list of users who are still waiting for internal account verification
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /admin/super/unverified-otp [get]
func (h *AdminSuperHandler) GetUnverifiedOTPUsers(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	users, err := h.superService.GetUnverifiedOTPUsers(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal ambil data: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   users,
	})
}

// BulkVerifyOTP godoc
// @Summary      Bulk approve account verification
// @Description  Approve account verification for multiple users at once
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.BulkActionRequest true "User IDs"
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /admin/super/bulk-verify-otp [post]
func (h *AdminSuperHandler) BulkVerifyOTP(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	var req models.BulkActionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Request tidak valid"})
		return
	}

	err := h.superService.BulkVerifyOTP(c.Request.Context(), req.IDs)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal verifikasi bulk: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Berhasil memverifikasi akun peserta terpilih",
	})
}

// BulkUpdateAccountVerification godoc
// @Summary      Bulk update account verification status
// @Description  Update pending accounts to verified or rejected
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.AccountVerificationBulkRequest true "Bulk account verification update"
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /admin/account-verifications/bulk-update [post]
func (h *AdminSuperHandler) BulkUpdateAccountVerification(c *gin.Context) {
	roleInterface, exists := c.Get("role")
	if !exists || (roleInterface.(string) != "superadmin" && roleInterface.(string) != "dinas") {
		c.JSON(http.StatusForbidden, gin.H{"status": false, "message": "Akses ditolak"})
		return
	}

	var req models.AccountVerificationBulkRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Request tidak valid: " + err.Error()})
		return
	}

	if req.Status == "rejected" && (req.Reason == nil || *req.Reason == "") {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Alasan penolakan wajib diisi"})
		return
	}

	err := h.superService.BulkUpdateAccountVerification(c.Request.Context(), req.IDs, req.Status, req.Reason)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal memperbarui verifikasi akun: " + err.Error()})
		return
	}

	message := "Berhasil memperbarui verifikasi akun"
	switch req.Status {
	case "verified":
		message = "Berhasil menyetujui akun peserta terpilih"
	case "rejected":
		message = "Berhasil menolak akun peserta terpilih"
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": message,
	})
}

// GetComplaints godoc
func (h *AdminSuperHandler) GetComplaints(c *gin.Context) {
	var sekolahID int
	if qID := c.Query("sekolah_id"); qID != "" {
		sekolahID, _ = strconv.Atoi(qID)
	}
	complaints, err := h.superService.GetComplaints(c.Request.Context(), sekolahID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal ambil aduan: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": complaints})
}

// UpdateComplaint godoc
func (h *AdminSuperHandler) UpdateComplaint(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)

	var req struct {
		Status  int    `json:"status"`
		Balasan string `json:"balasan"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Request tidak valid"})
		return
	}

	adminIDInterface, exists := c.Get("admin_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Unauthorized"})
		return
	}

	var aid int
	switch v := adminIDInterface.(type) {
	case int:
		aid = v
	case float64:
		aid = int(v)
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Invalid admin ID type"})
		return
	}

	err := h.superService.UpdateComplaint(c.Request.Context(), id, req.Status, req.Balasan, aid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal update aduan: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Aduan berhasil diperbarui"})
}

// DeleteComplaint godoc
func (h *AdminSuperHandler) DeleteComplaint(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)

	err := h.superService.DeleteComplaint(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal hapus aduan: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Aduan berhasil dihapus"})
}

// GetInformations godoc
func (h *AdminSuperHandler) GetInformations(c *gin.Context) {
	results, err := h.superService.GetInformations(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal ambil informasi: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": results})
}

// CreateInformation godoc
func (h *AdminSuperHandler) CreateInformation(c *gin.Context) {
	var req models.CreateInformationRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Request tidak valid: " + err.Error()})
		return
	}

	err := h.superService.CreateInformation(c.Request.Context(), &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal simpan informasi: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Informasi berhasil disimpan"})
}

// UpdateInformation godoc
func (h *AdminSuperHandler) UpdateInformation(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)

	var req models.CreateInformationRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Request tidak valid: " + err.Error()})
		return
	}

	err := h.superService.UpdateInformation(c.Request.Context(), id, &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal update informasi: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Informasi berhasil diperbarui"})
}

// DeleteInformation godoc
func (h *AdminSuperHandler) DeleteInformation(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)

	err := h.superService.DeleteInformation(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal hapus informasi: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Informasi berhasil dihapus"})
}

// DeleteAllInformations godoc
func (h *AdminSuperHandler) DeleteAllInformations(c *gin.Context) {
	err := h.superService.DeleteAllInformations(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal hapus semua informasi: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Semua informasi berhasil dihapus"})
}

// UploadCMSMedia godoc
// @Summary      Upload media for CMS (image/video/document)
// @Description  Upload a file to be used in various CMS modules
// @Tags         cms
// @Accept       multipart/form-data
// @Produce      json
// @Param        module path    string  true  "CMS module (information, juknis, requirements, flow, video-tutorial)"
// @Param        media  formData  file    true  "Media file"
// @Param        type   formData  string  false "Media type (image/video/document)"
// @Success      200    {object}  map[string]interface{}
// @Router       /admin/super/cms/{module}/upload [post]
func (h *AdminSuperHandler) UploadCMSMedia(c *gin.Context) {
	module := c.Param("module")
	if module == "" {
		module = "information"
	}

	file, fileHeader, err := c.Request.FormFile("media")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Media tidak ditemukan"})
		return
	}
	defer file.Close()

	mediaType := c.DefaultPostForm("type", "image")

	url, err := h.superService.UploadCMSMedia(c.Request.Context(), module, mediaType, file, fileHeader)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Media berhasil diunggah",
		"url":     url,
	})
}

// GetVideoTutorials godoc
func (h *AdminSuperHandler) GetVideoTutorials(c *gin.Context) {
	videos, err := h.superService.GetVideoTutorials(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil video tutorial: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   videos,
	})
}

// CreateVideoTutorial godoc
func (h *AdminSuperHandler) CreateVideoTutorial(c *gin.Context) {
	var req models.CreateVideoTutorialRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid",
		})
		return
	}
	err := h.superService.CreateVideoTutorial(c.Request.Context(), &req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal membuat video tutorial: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Video tutorial berhasil dibuat",
	})
}

// UpdateVideoTutorial godoc
func (h *AdminSuperHandler) UpdateVideoTutorial(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)
	var updates map[string]interface{}
	if err := c.ShouldBindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid",
		})
		return
	}
	err := h.superService.UpdateVideoTutorial(c.Request.Context(), id, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal update video tutorial: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Video tutorial berhasil diupdate",
	})
}

// DeleteVideoTutorial godoc
func (h *AdminSuperHandler) DeleteVideoTutorial(c *gin.Context) {
	idStr := c.Param("id")
	id, _ := strconv.Atoi(idStr)
	err := h.superService.DeleteVideoTutorial(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus video tutorial: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Video tutorial berhasil dihapus",
	})
}

// DeleteAllVideoTutorials godoc
func (h *AdminSuperHandler) DeleteAllVideoTutorials(c *gin.Context) {
	err := h.superService.DeleteAllVideoTutorials(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal menghapus semua video tutorial: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Seluruh video tutorial berhasil dihapus",
	})
}

// GetAnnouncementConfigs returns all announcement configs
func (h *AdminSuperHandler) GetAnnouncementConfigs(c *gin.Context) {
	var configs []models.AnnouncementConfig
	if err := h.superService.GetDB().Order("id DESC").Find(&configs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "data": configs})
}

// UpsertAnnouncementConfig creates or updates an announcement config
func (h *AdminSuperHandler) UpsertAnnouncementConfig(c *gin.Context) {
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

	req := models.AnnouncementConfig{
		ID:               body.ID,
		JalurID:          body.JalurID,
		Jenjang:          body.Jenjang,
		IsOpen:           body.IsOpen,
		TanggalKelulusan: tKelulusan,
		TanggalDiterima:  tDiterima,
		TanggalDitolak:   tDitolak,
		Keterangan:       body.Keterangan,
	}

	if req.ID > 0 {
		if err := h.superService.GetDB().Save(&req).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
			return
		}
	} else {
		if err := h.superService.GetDB().Create(&req).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
			return
		}
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Konfigurasi pengumuman disimpan", "data": req})
}

// DeleteAnnouncementConfig removes an announcement config
func (h *AdminSuperHandler) DeleteAnnouncementConfig(c *gin.Context) {
	id := c.Param("id")
	if err := h.superService.GetDB().Delete(&models.AnnouncementConfig{}, id).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Konfigurasi pengumuman dihapus"})
}

// ImportAdminsFromExcel handles Excel upload for bulk admin creation
func (h *AdminSuperHandler) ImportAdminsFromExcel(c *gin.Context) {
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

	results, err := h.superService.ImportAdminsFromExcel(c.Request.Context(), buf.Bytes())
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
