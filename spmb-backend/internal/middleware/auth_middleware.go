package middleware

import (
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/pkg/logger"
	"github.com/spmb/backend/pkg/auth"
)

// AuthMiddleware adalah middleware untuk autentikasi JWT
func AuthMiddleware(jwtManager *auth.JWTManager) gin.HandlerFunc {
	return func(c *gin.Context) {
		// 1. Extract token dari Authorization header atau query param atau cookie
		token := ""
		authHeader := c.GetHeader("Authorization")
		if authHeader != "" {
			parts := strings.SplitN(authHeader, " ", 2)
			if len(parts) == 2 && parts[0] == "Bearer" {
				token = parts[1]
			}
		}

		// Fallback ke query parameter
		if token == "" {
			token = c.Query("token")
		}

		// Fallback ke cookie
		if token == "" {
			t, err := c.Cookie("token")
			if err == nil {
				token = t
			}
		}

		if token == "" {
			c.JSON(http.StatusUnauthorized, gin.H{
				"status":  false,
				"message": "Autentikasi diperlukan. Silakan sertakan token di header, query, atau cookie.",
			})
			c.Abort()
			return
		}

		// 3. Validasi token - Cek Admin dulu (Prioritas Utama)
		adminClaims, adminErr := jwtManager.ValidateAdminToken(token)
		if adminErr == nil && (adminClaims.Type == "admin" || adminClaims.AdminID > 0) {
			logger.Info("🔑 AUTH: Admin Identity Verified", "admin_id", adminClaims.AdminID, "role", adminClaims.Role)
			c.Set("admin_id", adminClaims.AdminID)
			c.Set("role", adminClaims.Role)
			c.Set("is_admin_token", true)
			c.Next()
			return
		}

		// 4. Jika bukan admin, cek sebagai pendaftar (user)
		claims, err := jwtManager.ValidateToken(token)
		if err != nil {
			logger.Warn("❌ AUTH: Token Rejected", "error", err.Error())
			c.JSON(http.StatusUnauthorized, gin.H{
				"status":  false,
				"message": "Sesi berakhir atau token tidak valid",
			})
			c.Abort()
			return
		}

		// Keamanan tambahan: Jika ini token user, pastikan ID > 0
		if claims.UserID <= 0 {
			logger.Warn("⚠️ AUTH: Invalid User ID detected (0)", "token", token[:10]+"...")
			c.JSON(http.StatusUnauthorized, gin.H{
				"status":  false,
				"message": "Identitas tidak dikenali",
			})
			c.Abort()
			return
		}

		logger.Info("👤 AUTH: User Identity Verified", "user_id", claims.UserID)
		c.Set("user_id", claims.UserID)
		c.Set("user_nik", claims.NIK)
		c.Set("user_jenjang", claims.Jenjang)
		c.Set("user_email", claims.Email)
		c.Set("is_admin_token", false)

		c.Next()
	}
}

// APIKeyMiddleware adalah middleware untuk validasi API Key
func APIKeyMiddleware(apiKeys []string) gin.HandlerFunc {
	return func(c *gin.Context) {
		// 1. Extract API key dari header
		apiKey := c.GetHeader("X-API-KEY")
		if apiKey == "" {
			c.JSON(http.StatusUnauthorized, gin.H{
				"status":  false,
				"message": "API Key diperlukan. Sertakan header X-API-KEY",
			})
			c.Abort()
			return
		}

		// 2. Validasi API key
		valid := false
		for _, key := range apiKeys {
			if apiKey == key {
				valid = true
				break
			}
		}

		if !valid {
			c.JSON(http.StatusUnauthorized, gin.H{
				"status":  false,
				"message": "API Key tidak valid",
			})
			c.Abort()
			return
		}

		c.Next()
	}
}

// OptionalAuthMiddleware adalah middleware yang tidak mengharuskan token
// Jika token ada, set user info. Jika tidak, lanjutkan saja.
func OptionalAuthMiddleware(jwtManager *auth.JWTManager) gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			// Tidak ada token, lanjutkan saja
			c.Next()
			return
		}

		// Parse token
		parts := strings.SplitN(authHeader, " ", 2)
		if len(parts) != 2 || parts[0] != "Bearer" {
			c.Next()
			return
		}

		token := parts[1]

		// Validasi token
		claims, err := jwtManager.ValidateToken(token)
		if err != nil {
			// Token tidak valid, tapi jangan abort karena ini optional
			c.Next()
			return
		}

		// Set user info ke context
		c.Set("user_id", claims.UserID)
		c.Set("user_nik", claims.NIK)
		c.Set("user_jenjang", claims.Jenjang)
		c.Set("user_email", claims.Email)

		c.Next()
	}
}

// GetUserIDFromContext mengambil user ID dari context
func GetUserIDFromContext(c *gin.Context) (int, error) {
	userID, exists := c.Get("user_id")
	if !exists {
		return 0, errors.New("user ID tidak ditemukan di context")
	}

	id, ok := userID.(int)
	if !ok {
		return 0, errors.New("user ID tidak valid")
	}

	return id, nil
}

// GetUserNIKFromContext mengambil user NIK dari context
func GetUserNIKFromContext(c *gin.Context) (string, error) {
	userNIK, exists := c.Get("user_nik")
	if !exists {
		return "", errors.New("user NIK tidak ditemukan di context")
	}

	nik, ok := userNIK.(string)
	if !ok {
		return "", errors.New("user NIK tidak valid")
	}

	return nik, nil
}

// GetUserJenjangFromContext mengambil user jenjang dari context
func GetUserJenjangFromContext(c *gin.Context) (string, error) {
	userJenjang, exists := c.Get("user_jenjang")
	if !exists {
		return "", errors.New("user jenjang tidak ditemukan di context")
	}

	jenjang, ok := userJenjang.(string)
	if !ok {
		return "", errors.New("user jenjang tidak valid")
	}

	return jenjang, nil
}
