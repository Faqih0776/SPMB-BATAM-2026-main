package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/service"
)

// AdminAuthHandler handles admin authentication
type AdminAuthHandler struct {
	adminAuthService *service.AdminAuthService
}

// NewAdminAuthHandler creates new admin auth handler
func NewAdminAuthHandler(adminAuthService *service.AdminAuthService) *AdminAuthHandler {
	return &AdminAuthHandler{
		adminAuthService: adminAuthService,
	}
}

// AdminLogin godoc
// @Summary      Admin login
// @Description  Login for admin users (sekolah, dinas, superadmin)
// @Tags         admin_auth
// @Accept       json
// @Produce      json
// @Param        request body models.AdminLoginRequest true "Login credentials"
// @Success      200  {object}  object{status=bool,data=models.AdminLoginResponse,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /admin/auth/login [post]
func (h *AdminAuthHandler) AdminLogin(c *gin.Context) {
	// 1. Bind request
	var req models.AdminLoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	// 2. Call service
	result, err := h.adminAuthService.Login(c.Request.Context(), &req)
	if err != nil {
		status := http.StatusUnauthorized
		message := "Username atau password salah"

		switch err {
		case service.ErrAdminInactive:
			message = "Akun admin tidak aktif"
		case service.ErrCaptchaRequired:
			status = http.StatusBadRequest
			message = "Kode captcha harus diisi"
		case service.ErrCaptchaInvalid:
			status = http.StatusBadRequest
			message = "Kode captcha tidak valid"
		}

		c.JSON(status, gin.H{
			"status":  false,
			"message": message,
		})
		return
	}

	// 3. Return response
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"data":    result,
		"message": "Login berhasil",
	})
}

// GetAdminProfile godoc
// @Summary      Get current admin profile
// @Description  Get currently logged in admin profile
// @Tags         admin_auth
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=models.AdminUser} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /admin/auth/me [get]
func (h *AdminAuthHandler) GetAdminProfile(c *gin.Context) {
	// Get admin_id from context (set by auth middleware)
	adminIDInterface, exists := c.Get("admin_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	adminID := adminIDInterface.(int)

	// Get admin details
	admin, err := h.adminAuthService.GetAdminByID(c.Request.Context(), adminID)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Admin not found",
		})
		return
	}

	// Fetch sekolah name if the admin is a school admin
	sekolahName := ""
	jenjang := ""
	sekolahLogo := ""
	if admin.SekolahID != nil {
		var sekolah struct {
			NamaSekolah string `gorm:"column:nama_sekolah"`
			Jenjang     string `gorm:"column:jenjang"`
			Logo        string `gorm:"column:logo"`
		}
		// Gunakan ms_sekolah sesuai daftar tabel tadi
		if errSekolah := h.adminAuthService.DB().Table("ms_sekolah").
			Select("nama_sekolah, jenjang, logo").
			Where("id = ?", *admin.SekolahID).
			First(&sekolah).Error; errSekolah == nil {
			sekolahName = sekolah.NamaSekolah
			jenjang = sekolah.Jenjang
			sekolahLogo = sekolah.Logo
		}
	}

	// Return response
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data": gin.H{
			"id":           admin.ID,
			"username":     admin.Username,
			"email":        admin.Email,
			"full_name":    admin.FullName,
			"role":         admin.Role,
			"sekolah_id":   admin.SekolahID,
			"sekolah_name": sekolahName,
			"sekolah_logo": sekolahLogo,
			"jenjang":      jenjang, // Field krusial untuk dropdown
			"phone":        admin.Phone,
			"is_active":    admin.IsActive,
			"last_login":   admin.LastLogin,
		},
	})
}

// AdminLogout godoc
// @Summary      Admin logout
// @Description  Logout current admin user
// @Tags         admin_auth
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Router       /admin/auth/logout [post]
func (h *AdminAuthHandler) AdminLogout(c *gin.Context) {
	// For JWT-based auth, logout is handled client-side by removing token
	// Just return success
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Logout berhasil",
	})
}
