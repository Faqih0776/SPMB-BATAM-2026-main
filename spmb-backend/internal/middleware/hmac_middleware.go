package middleware

import (
	"bytes"
	"io"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/pkg/crypto"
)

// HMACSignatureMiddleware adalah middleware untuk validasi HMAC signature
func HMACSignatureMiddleware(hmacManager *crypto.HMACManager) gin.HandlerFunc {
	return func(c *gin.Context) {
		// 1. Extract signature dari header
		signatureHeader := c.GetHeader("X-Signature")
		if signatureHeader == "" {
			c.JSON(http.StatusUnauthorized, gin.H{
				"status":  false,
				"message": "Signature header diperlukan. Sertakan header X-Signature",
			})
			c.Abort()
			return
		}

		// 2. Extract timestamp dari header
		timestamp := c.GetHeader("X-Timestamp")
		if timestamp == "" {
			c.JSON(http.StatusUnauthorized, gin.H{
				"status":  false,
				"message": "Timestamp header diperlukan. Sertakan header X-Timestamp",
			})
			c.Abort()
			return
		}

		// 3. Read request body untuk validasi signature
		// Kita perlu membaca body dan menyimpannya kembali agar bisa dibaca lagi di handler
		bodyBytes, err := io.ReadAll(c.Request.Body)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"status":  false,
				"message": "Gagal membaca request body",
			})
			c.Abort()
			return
		}

		// Restore body untuk dibaca lagi di handler
		c.Request.Body = io.NopCloser(bytes.NewBuffer(bodyBytes))

		// 4. Validasi signature
		method := c.Request.Method
		path := c.Request.URL.Path
		queryString := c.Request.URL.RawQuery
		body := string(bodyBytes)

		err = hmacManager.VerifyRequest(method, path, queryString, body, timestamp, signatureHeader)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{
				"status":  false,
				"message": "Signature tidak valid: " + err.Error(),
			})
			c.Abort()
			return
		}

		// 5. Signature valid, lanjutkan ke handler berikutnya
		c.Next()
	}
}

// GenerateSignatureForResponse adalah helper untuk generate signature untuk response
// Bisa digunakan di handler untuk menambahkan signature ke response
func GenerateSignatureForResponse(hmacManager *crypto.HMACManager, method, path, body, timestamp string) string {
	return hmacManager.GenerateSignatureForHeader(method, path, body, timestamp)
}

// HMACMiddlewareConfig adalah konfigurasi untuk HMAC middleware
type HMACMiddlewareConfig struct {
	SecretKey      string
	RequiredRoutes []string // Routes yang tidak memerlukan HMAC signature
	EnableAll      bool     // Jika true, semua routes memerlukan HMAC signature
}

// NewHMACMiddleware membuat HMAC middleware dengan konfigurasi
func NewHMACMiddleware(config *HMACMiddlewareConfig) gin.HandlerFunc {
	hmacManager := crypto.NewHMACManager(config.SecretKey)

	return func(c *gin.Context) {
		// Cek apakah route ini memerlukan signature
		if !config.EnableAll {
			// Jika route tidak di RequiredRoutes, skip validation
			if len(config.RequiredRoutes) > 0 && !isInRequiredRoutes(c.Request.URL.Path, config.RequiredRoutes) {
				c.Next()
				return
			}
		}

		// Jalankan HMAC validation
		HMACSignatureMiddleware(hmacManager)(c)
	}
}

// isInRequiredRoutes cek apakah path ada di required routes
func isInRequiredRoutes(path string, requiredRoutes []string) bool {
	for _, route := range requiredRoutes {
		if path == route {
			return true
		}
	}
	return false
}

// SkipHMACForRoutes adalah middleware untuk skip HMAC validation untuk specific routes
func SkipHMACForRoutes(routes ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		for _, route := range routes {
			if c.Request.URL.Path == route {
				// Skip HMAC validation untuk route ini
				c.Next()
				return
			}
		}
		// Jika tidak match dengan route mana pun, jalankan HMAC middleware
		c.Next()
	}
}

// OptionalHMACMiddleware adalah HMAC middleware yang optional
// Jika signature ada, validasi. Jika tidak ada, lanjutkan.
func OptionalHMACMiddleware(hmacManager *crypto.HMACManager) gin.HandlerFunc {
	return func(c *gin.Context) {
		signatureHeader := c.GetHeader("X-Signature")

		// Jika tidak ada signature header, skip validation
		if signatureHeader == "" {
			c.Next()
			return
		}

		// Jika ada signature, jalankan validasi
		HMACSignatureMiddleware(hmacManager)(c)
	}
}
