package middleware

import (
	"context"
	"fmt"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/pkg/auth"
)

// AdminAuthMiddleware validates admin JWT tokens
func AdminAuthMiddleware(jwtMgr *auth.JWTManager) gin.HandlerFunc {
	return func(c *gin.Context) {
		// 1. Get token from Header or Query
		token := ""
		authHeader := c.GetHeader("Authorization")
		if authHeader != "" {
			parts := strings.SplitN(authHeader, " ", 2)
			if len(parts) == 2 && parts[0] == "Bearer" {
				token = parts[1]
			}
		}

		if token == "" {
			token = c.Query("token")
		}

		if token == "" {
			c.JSON(http.StatusUnauthorized, gin.H{
				"status":  false,
				"message": "Authorization token diperlukan (Header atau Query)",
			})
			c.Abort()
			return
		}

		// 3. Validate token and extract claims
		claims, err := jwtMgr.ValidateAdminToken(token)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{
				"status":  false,
				"message": "Token tidak valid: " + err.Error(),
			})
			c.Abort()
			return
		}

		// 4. Check if token is for admin (not regular user)
		if claims.Type != "admin" {
			c.JSON(http.StatusUnauthorized, gin.H{
				"status":  false,
				"message": "Token tidak valid. Bukan token admin",
			})
			c.Abort()
			return
		}

		// 5. Set admin info to context and keys
		ctx := c.Request.Context()
		ctx = context.WithValue(ctx, "admin_id", claims.AdminID)
		ctx = context.WithValue(ctx, "role", claims.Role)
		ctx = context.WithValue(ctx, "username", claims.Username)
		ctx = context.WithValue(ctx, "email", claims.Email)
		ctx = context.WithValue(ctx, "full_name", claims.FullName)
		if claims.SekolahID != nil {
			ctx = context.WithValue(ctx, "sekolah_id", *claims.SekolahID)
		}
		c.Request = c.Request.WithContext(ctx)

		c.Set("admin_id", claims.AdminID)
		c.Set("role", claims.Role)
		c.Set("username", claims.Username)
		c.Set("email", claims.Email)
		c.Set("full_name", claims.FullName)

		if claims.SekolahID != nil {
			c.Set("sekolah_id", *claims.SekolahID)
		}

		// 6. Continue to next handler
		c.Next()
	}
}

// RoleMiddleware checks if user has required role
func RoleMiddleware(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		// Get role from context (set by AdminAuthMiddleware)
		roleInterface, exists := c.Get("role")
		if !exists {
			c.JSON(http.StatusForbidden, gin.H{
				"status":  false,
				"message": "Role tidak ditemukan di context",
			})
			c.Abort()
			return
		}

		role := roleInterface.(string)

		// Check if role is allowed
		allowed := false
		for _, allowedRole := range allowedRoles {
			if role == allowedRole {
				allowed = true
				break
			}
		}

		if !allowed {
			c.JSON(http.StatusForbidden, gin.H{
				"status":  false,
				"message": "Akses ditolak. Role tidak memiliki akses",
			})
			c.Abort()
			return
		}

		// Continue to next handler
		c.Next()
	}
}

// SekolahAccessMiddleware ensures admin can only access their own sekolah
func SekolahAccessMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Get role and sekolah_id from context
		roleInterface, exists := c.Get("role")
		if !exists {
			c.JSON(http.StatusForbidden, gin.H{
				"status":  false,
				"message": "Role tidak ditemukan",
			})
			c.Abort()
			return
		}

		role := roleInterface.(string)

		// Skip check for dinas and superadmin
		if role == "dinas" || role == "superadmin" {
			c.Next()
			return
		}

		// For sekolah/kepala_sekolah role, check if they have sekolah_id
		if role == "sekolah" || role == "kepala_sekolah" {
			sekolahIDInterface, exists := c.Get("sekolah_id")
			if !exists {
				c.JSON(http.StatusForbidden, gin.H{
					"status":  false,
					"message": "Admin sekolah tidak memiliki sekolah_id",
				})
				c.Abort()
				return
			}

			// Optionally check sekolah_id parameter matches their sekolah
			if sekolahIDParam := c.Param("sekolah_id"); sekolahIDParam != "" {
				sekolahID := sekolahIDInterface.(int)
				paramID := 0
				if _, err := fmt.Sscanf(sekolahIDParam, "%d", &paramID); err == nil {
					if sekolahID != paramID {
						c.JSON(http.StatusForbidden, gin.H{
							"status":  false,
							"message": "Akses ditolak. Anda hanya dapat mengakses data sekolah sendiri",
						})
						c.Abort()
						return
					}
				}
			}
		}

		c.Next()
	}
}
