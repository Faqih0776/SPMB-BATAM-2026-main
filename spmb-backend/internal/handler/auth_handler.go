package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/pkg/logger"
	"github.com/spmb/backend/internal/service"
)

// AuthHandler adalah handler untuk autentikasi
type AuthHandler struct {
	authService service.AuthService
}

// NewAuthHandler membuat AuthHandler baru
func NewAuthHandler(authService service.AuthService) *AuthHandler {
	return &AuthHandler{
		authService: authService,
	}
}

// Register godoc
// @Summary      Register new user
// @Description  Register a new user for SPMB registration
// @Tags         auth
// @Accept       json
// @Produce      json
// @Param        request body models.RegisterRequest true "Registration request"
// @Success      200  {object}  object{status=bool,data=models.AuthResponse} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Router       /register [post]
func (h *AuthHandler) Register(c *gin.Context) {
	// 1. Bind request
	var req models.RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	// 2. Set IP address dari request
	req.IPAddress = c.ClientIP()

	// 3. Call service
	response, err := h.authService.Register(c.Request.Context(), &req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	// 4. Return response
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   response,
	})
}

// Login godoc
// @Summary      User login
// @Description  Login with NIK and password
// @Tags         auth
// @Accept       json
// @Produce      json
// @Param        request body models.LoginRequest true "Login request"
// @Success      200  {object}  object{status=bool,data=models.AuthResponse} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /login [post]
func (h *AuthHandler) Login(c *gin.Context) {
	// 1. Bind request
	var req models.LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	// 2. Set device ID dari request
	req.DeviceID = c.ClientIP()

	// 3. Call service
	response, err := h.authService.Login(c.Request.Context(), &req)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	// 4. Return response
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   response,
	})
}

// Logout godoc
// @Summary      User logout
// @Description  Logout the current user
// @Tags         auth
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /logout [post]
func (h *AuthHandler) Logout(c *gin.Context) {
	// 1. Get user ID dari context (JWT middleware)
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// 2. Get token dari Authorization header
	token := extractTokenFromHeader(c.GetHeader("Authorization"))

	// 3. Call service
	err = h.authService.Logout(c.Request.Context(), userID, token)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal logout: " + err.Error(),
		})
		return
	}

	// 4. Return response
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Logout berhasil",
	})
}

// RefreshToken godoc
// @Summary      Refresh JWT token
// @Description  Refresh an expired JWT token
// @Tags         auth
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  object{status=bool,data=object{token=string,expires=int64}} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /refresh [post]
func (h *AuthHandler) RefreshToken(c *gin.Context) {
	// 1. Get token dari Authorization header
	token := extractTokenFromHeader(c.GetHeader("Authorization"))
	if token == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Token diperlukan",
		})
		return
	}

	// 2. Call service
	newToken, expiresAt, err := h.authService.RefreshToken(token)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Gagal refresh token: " + err.Error(),
		})
		return
	}

	// 3. Return response
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data": gin.H{
			"token":   newToken,
			"expires": expiresAt,
		},
	})
}

// VerifyOTP godoc
// @Summary      Verify OTP code
// @Description  Verify the OTP code sent to user
// @Tags         auth
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.VerifyOTPRequest true "Verify OTP request"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /verify-otp [post]
func (h *AuthHandler) VerifyOTP(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	var req models.VerifyOTPRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err = h.authService.VerifyOTP(c.Request.Context(), userID, req.OTPCode)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Verifikasi OTP berhasil",
	})
}

// ForgotPassword godoc
// @Summary      Forgot password
// @Description  Send password reset link via email or waist
// @Tags         auth
// @Accept       json
// @Produce      json
// @Param        request body models.ForgotPasswordRequest true "Forgot password request"
// @Success      200  {object}  object{status=bool,message=string} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Router       /forgot-password [post]
func (h *AuthHandler) ForgotPassword(c *gin.Context) {
	var req models.ForgotPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	err := h.authService.ForgotPassword(c.Request.Context(), req.Identifier)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Link reset password telah dikirim ke perangkat Anda",
	})
}

// VerifyResetToken godoc
// @Summary      Verify reset password token
// @Description  Verify if password reset token is valid
// @Tags         auth
// @Accept       json
// @Produce      json
// @Param        request body map[string]string true "Token"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Router       /verify-reset-token [post]
func (h *AuthHandler) VerifyResetToken(c *gin.Context) {
	var req struct {
		Token string `json:"token" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Token tidak diberikan",
		})
		return
	}

	err := h.authService.VerifyResetToken(req.Token)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Token valid",
	})
}

// ResetPassword godoc
// @Summary      Reset password
// @Description  Reset password using a token
// @Tags         auth
// @Accept       json
// @Produce      json
// @Param        request body map[string]string true "Reset Password request"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Router       /reset-password [post]
func (h *AuthHandler) ResetPassword(c *gin.Context) {
	var req struct {
		Token                string `json:"token" binding:"required"`
		Password             string `json:"password" binding:"required,min=8"`
		PasswordConfirmation string `json:"password_confirmation" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	if req.Password != req.PasswordConfirmation {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Password and konfirmasi tidak cocok",
		})
		return
	}

	err := h.authService.ResetPassword(c.Request.Context(), req.Token, req.Password)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Password berhasil direset",
	})
}

// ResendOTP godoc
// @Summary      Resend OTP code
// @Description  Resend the OTP code to user
// @Tags         auth
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /resend-otp [post]
func (h *AuthHandler) ResendOTP(c *gin.Context) {
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	err = h.authService.ResendOTP(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "OTP baru berhasil dikirim ulang",
	})
}

// GetProfile godoc
// @Summary      Get user profile
// @Description  Get the current user's profile
// @Tags         auth
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /me [get]
func (h *AuthHandler) GetProfile(c *gin.Context) {
	// 1. Cek apakah ada admin_id di context
	adminID, adminExists := c.Get("admin_id")
	role, _ := c.Get("role")
	
	if adminExists && adminID != nil {
		logger.Info("✅ PROFILE: Serving Admin Profile", "admin_id", adminID, "role", role)
		c.JSON(http.StatusOK, gin.H{
			"status": true,
			"data": gin.H{
				"id":       adminID,
				"role":     role,
				"type":     "admin",
				"is_admin": true,
			},
		})
		return
	}

	// 2. Jika bukan admin, proses sebagai Peserta
	userID, err := getUserIDFromContext(c)
	if err != nil {
		logger.Warn("⚠️ PROFILE: Unauthorized Access attempt", "error", err.Error())
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Sesi tidak valid, silakan login kembali",
		})
		return
	}

	logger.Info("👤 PROFILE: Serving User Profile", "user_id", userID)

	// 3. Ambil data profil peserta
	user, err := h.authService.GetUserByID(c.Request.Context(), userID)
	if err != nil {
		logger.Error("❌ PROFILE: User not found in database", err, "user_id", userID)
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Profil peserta tidak ditemukan",
		})
		return
	}

	// 3. Return response (tanpa password)
	user.Password = ""
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   user,
	})
}

// UpdateProfile godoc
// @Summary      Update user profile
// @Description  Update the current user's profile
// @Tags         auth
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.UpdateProfileRequest true "Update profile request"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /me [put]
func (h *AuthHandler) UpdateProfile(c *gin.Context) {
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
	var req models.UpdateProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	// 3. Call service
	updatedUser, err := h.authService.UpdateProfile(c.Request.Context(), userID, &req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	// 5. Return success
	updatedUser.Password = "" // Hide password
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Profil berhasil diupdate",
		"data":    updatedUser,
	})
}

// DeleteAccount godoc
// @Summary      Delete user account
// @Description  Delete the current user's account
// @Tags         auth
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Router       /me [delete]
func (h *AuthHandler) DeleteAccount(c *gin.Context) {
	// 1. Get user ID dari context
	userID, err := getUserIDFromContext(c)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"status":  false,
			"message": "Unauthorized",
		})
		return
	}

	// 2. Call service to delete account
	err = h.authService.DeleteAccount(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Akun berhasil dihapus",
	})
}

// ChangePassword godoc
// @Summary      Change user password
// @Description  Change the current user's password
// @Tags         auth
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Param        request body models.ChangePasswordRequest true "Change password request"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Router       /change-password [post]
func (h *AuthHandler) ChangePassword(c *gin.Context) {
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
	var req models.ChangePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Request tidak valid: " + err.Error(),
		})
		return
	}

	// 3. Call service
	err = h.authService.ChangePassword(c.Request.Context(), userID, &req)
	if err != nil {
		// If error is "password saat ini salah", return 400
		if err.Error() == "password saat ini salah" {
			c.JSON(http.StatusBadRequest, gin.H{
				"status":  false,
				"message": err.Error(),
			})
			return
		}

		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": err.Error(),
		})
		return
	}

	// 4. Return response
	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Password berhasil diubah",
	})
}

func extractTokenFromHeader(authHeader string) string {
	// Format: "Bearer <token>"
	if authHeader == "" {
		return ""
	}
	parts := splitString(authHeader, " ")
	if len(parts) != 2 || parts[0] != "Bearer" {
		return ""
	}
	return parts[1]
}

func splitString(s, sep string) []string {
	var result []string
	current := ""

	for _, char := range s {
		if string(char) == sep {
			if current != "" {
				result = append(result, current)
				current = ""
			}
		} else {
			current += string(char)
		}
	}

	if current != "" {
		result = append(result, current)
	}

	return result
}
