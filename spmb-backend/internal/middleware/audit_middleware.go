package middleware

import (
	"bytes"
	"fmt"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/service"
)

// auditResponseWriter wraps gin.ResponseWriter to capture HTTP status code
type auditResponseWriter struct {
	gin.ResponseWriter
	statusCode int
}

func (w *auditResponseWriter) WriteHeader(code int) {
	w.statusCode = code
	w.ResponseWriter.WriteHeader(code)
}

func (w *auditResponseWriter) WriteString(s string) (int, error) {
	return w.ResponseWriter.WriteString(s)
}

func (w *auditResponseWriter) Write(b []byte) (int, error) {
	return w.ResponseWriter.Write(b)
}

// AuditMiddleware returns a gin middleware that writes audit logs for all
// mutating admin actions (POST/PUT/PATCH/DELETE) that return HTTP 2xx.
func AuditMiddleware(auditSvc *service.AuditService) gin.HandlerFunc {
	return func(c *gin.Context) {
		method := c.Request.Method

		// Only log mutating requests
		if method != "POST" && method != "PUT" && method != "PATCH" && method != "DELETE" {
			c.Next()
			return
		}

		// Wrap writer to capture status code
		arw := &auditResponseWriter{ResponseWriter: c.Writer, statusCode: 200}
		c.Writer = arw

		c.Next() // execute handler

		// Only log successful responses
		if arw.statusCode < 200 || arw.statusCode >= 300 {
			return
		}

		// Extract admin info from context (set by AdminAuthMiddleware)
		adminID, _ := c.Get("admin_id")
		username, _ := c.Get("username")
		role, _ := c.Get("role")
		sekolahIDCtx, _ := c.Get("sekolah_id")

		adminIDInt, _ := adminID.(int)
		if adminIDInt == 0 {
			return // not an authenticated admin request
		}
		usernameStr, _ := username.(string)
		roleStr, _ := role.(string)
		sekolahIDInt, _ := sekolahIDCtx.(int)

		path := c.FullPath()
		if path == "" {
			path = c.Request.URL.Path
		}

		// Map request to action + entity_type + entity_id
		action, entityType, entityID := mapAction(method, path, c)

		if action == "" {
			return // unrecognised / not worth logging
		}

		// Details: IP + User-Agent summary
		ip := c.ClientIP()
		ua := c.Request.UserAgent()
		details := buildDetails(c, action)

		auditSvc.Log(service.AuditLogParams{
			Action:        action,
			EntityType:    entityType,
			EntityID:      entityID,
			AdminID:       adminIDInt,
			AdminUsername: usernameStr,
			AdminRole:     roleStr,
			SekolahID:     sekolahIDInt,
			IPAddress:     ip,
			UserAgent:     ua,
			Details:       details,
		})
	}
}

// mapAction maps HTTP method + gin fullPath to (action, entityType, entityID)
func mapAction(method, path string, c *gin.Context) (action, entityType string, entityID int) {
	p := strings.ToLower(path)

	// ── AUTH ──────────────────────────────────────────────────────────────────
	if strings.Contains(p, "/auth/login") {
		return "LOGIN", "auth", 0
	}
	if strings.Contains(p, "/auth/logout") {
		return "LOGOUT", "auth", 0
	}

	// ── ADMIN MANAGEMENT ─────────────────────────────────────────────────────
	if strings.Contains(p, "/admins") {
		entityType = "admin"
		entityID = paramInt(c, "id")
		if strings.Contains(p, "reset-password") {
			return "RESET_PASSWORD", entityType, entityID
		}
		return methodToVerb(method) + "_ADMIN", entityType, entityID
	}

	// ── PESERTA ───────────────────────────────────────────────────────────────
	if strings.Contains(p, "/peserta") {
		entityType = "peserta"
		entityID = paramInt(c, "id")
		if strings.Contains(p, "/verify") {
			// VerifyBerkas — get actual status from context if set
			status, _ := c.Get("audit_berkas_status")
			statusStr, _ := status.(string)
			if statusStr == "" {
				statusStr = "VERIFY"
			}
			return "BERKAS_" + strings.ToUpper(statusStr), entityType, entityID
		}
		if strings.Contains(p, "/berkas") {
			bID := paramInt(c, "berkas_id")
			if bID > 0 {
				entityID = bID
			}
			return methodToVerb(method) + "_BERKAS", entityType, entityID
		}
		if strings.Contains(p, "/chat") {
			return "SEND_CHAT_PESERTA", entityType, entityID
		}
		if strings.Contains(p, "bulk-action") || strings.Contains(p, "bulk-preview") {
			return "BULK_ACTION_PESERTA", entityType, 0
		}
		return methodToVerb(method) + "_PESERTA", entityType, entityID
	}

	// ── BULK OTP / ACCOUNT VERIFICATION ─────────────────────────────────────
	if strings.Contains(p, "bulk-verify-otp") {
		return "BULK_VERIFY_OTP", "auth", 0
	}
	if strings.Contains(p, "bulk-update") && strings.Contains(p, "account") {
		return "BULK_UPDATE_ACCOUNT", "auth", 0
	}

	// ── SEKOLAH ───────────────────────────────────────────────────────────────
	if strings.Contains(p, "/sekolah") {
		entityType = "sekolah"
		entityID = paramInt(c, "id")

		if strings.Contains(p, "/zones") || strings.Contains(p, "zones/import") {
			return "UPDATE_SEKOLAH_ZONES", entityType, entityID
		}
		if strings.Contains(p, "decree-import") {
			return "IMPORT_SEKOLAH_DECREE", entityType, 0
		}
		if strings.Contains(p, "/setting") {
			return "UPDATE_SEKOLAH_SETTING", entityType, entityID
		}
		if strings.Contains(p, "/my") {
			return "UPDATE_SEKOLAH_PROFILE", entityType, entityID
		}
		if strings.Contains(p, "sync-quota") {
			return "SYNC_QUOTA", entityType, entityID
		}
		return methodToVerb(method) + "_SEKOLAH", entityType, entityID
	}

	// ── COVERAGE / KELURAHAN ─────────────────────────────────────────────────
	if strings.Contains(p, "/coverage") || strings.Contains(p, "/kelurahan") {
		entityID = paramInt(c, "id")
		return "UPDATE_COVERAGE", "kelurahan", entityID
	}

	// ── JALUR ─────────────────────────────────────────────────────────────────
	if strings.Contains(p, "/jalur") {
		entityType = "jalur"
		entityID = paramInt(c, "id")
		return methodToVerb(method) + "_JALUR", entityType, entityID
	}

	// ── MASTER DATA ───────────────────────────────────────────────────────────
	if strings.Contains(p, "/master-data") {
		entityType = "master_data"
		entityID = paramInt(c, "id")
		dataType := c.Param("type")
		verb := methodToVerb(method)
		if dataType != "" {
			return verb + "_MASTER_" + strings.ToUpper(dataType), entityType, entityID
		}
		return verb + "_MASTER_DATA", entityType, entityID
	}

	// ── SETTINGS ──────────────────────────────────────────────────────────────
	if strings.Contains(p, "/settings") {
		if strings.Contains(p, "/logo") {
			return "UPLOAD_LOGO", "settings", 0
		}
		if strings.Contains(p, "/video") {
			return "UPLOAD_VIDEO", "settings", 0
		}
		return "UPDATE_SETTINGS", "settings", 0
	}

	// ── CMS ───────────────────────────────────────────────────────────────────
	if strings.Contains(p, "/cms") {
		entityID = paramInt(c, "id")
		entityType = "cms"
		cmsType := cmsTypeFromPath(p)
		return methodToVerb(method) + "_CMS_" + cmsType, entityType, entityID
	}

	// ── BERKAS / MASTER BERKAS ────────────────────────────────────────────────
	if strings.Contains(p, "/berkas") {
		entityID = paramInt(c, "id")
		return methodToVerb(method) + "_MASTER_BERKAS", "berkas", entityID
	}

	// ── WHATSAPP ──────────────────────────────────────────────────────────────
	if strings.Contains(p, "/whatsapp") {
		if strings.Contains(p, "/connect") {
			return "WA_CONNECT", "whatsapp", 0
		}
		if strings.Contains(p, "/disconnect") {
			return "WA_DISCONNECT", "whatsapp", 0
		}
		if strings.Contains(p, "/send") {
			return "WA_SEND_TEST", "whatsapp", 0
		}
		return methodToVerb(method) + "_WHATSAPP", "whatsapp", 0
	}

	// ── BACKUP / RESTORE ──────────────────────────────────────────────────────
	if strings.Contains(p, "/backup") || strings.Contains(p, "/restore") {
		if strings.Contains(p, "/restore") {
			return "RESTORE_BACKUP", "backup", 0
		}
		if method == "DELETE" {
			return "DELETE_BACKUP", "backup", 0
		}
		return "CREATE_BACKUP", "backup", 0
	}

	// ── ADUAN / COMPLAINTS ────────────────────────────────────────────────────
	if strings.Contains(p, "/aduan") {
		entityID = paramInt(c, "id")
		return methodToVerb(method) + "_ADUAN", "aduan", entityID
	}

	// ── SYNC QUOTA (top-level) ────────────────────────────────────────────────
	if strings.Contains(p, "sync-quota") {
		return "SYNC_QUOTA", "quota", 0
	}

	return "", "", 0
}

func methodToVerb(method string) string {
	switch method {
	case "POST":
		return "CREATE"
	case "PUT", "PATCH":
		return "UPDATE"
	case "DELETE":
		return "DELETE"
	}
	return method
}

func cmsTypeFromPath(p string) string {
	for _, t := range []string{"timeline", "requirements", "flow", "faq", "juknis", "information", "video-tutorial"} {
		if strings.Contains(p, t) {
			return strings.ToUpper(strings.ReplaceAll(t, "-", "_"))
		}
	}
	return "CONTENT"
}

func paramInt(c *gin.Context, key string) int {
	v := c.Param(key)
	if v == "" {
		return 0
	}
	n := 0
	fmt.Sscanf(v, "%d", &n)
	return n
}

func buildDetails(c *gin.Context, action string) string {
	var buf bytes.Buffer
	buf.WriteString(action)
	buf.WriteString(" | ")
	buf.WriteString(c.Request.Method)
	buf.WriteString(" ")
	buf.WriteString(c.Request.URL.Path)

	// Append extra details if set by handler via c.Set("audit_details", "...")
	if extra, exists := c.Get("audit_details"); exists {
		if s, ok := extra.(string); ok && s != "" {
			buf.WriteString(" | ")
			buf.WriteString(s)
		}
	}
	return buf.String()
}
