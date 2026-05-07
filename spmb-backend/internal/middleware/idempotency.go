package middleware

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

const (
	IdempotencyKeyHeader = "Idempotency-Key"
	idempotencyTTL       = 24 * time.Hour
)

// IdempotencyRecord represents an idempotency key record in database
type IdempotencyRecord struct {
	ID           int       `gorm:"column:id;primaryKey"`
	KeyHash      string    `gorm:"column:key_hash;uniqueIndex"`
	UserID       int       `gorm:"column:user_id"`
	Endpoint     string    `gorm:"column:endpoint"`
	RequestHash  string    `gorm:"column:request_hash"`
	ResponseData string    `gorm:"column:response_data"`
	CreatedAt    time.Time `gorm:"column:created_at"`
	ExpiresAt    time.Time `gorm:"column:expires_at"`
}

// TableName specifies the table name for IdempotencyRecord
func (IdempotencyRecord) TableName() string {
	return "idempotency_keys"
}

// IdempotencyMiddleware handles idempotency for POST/PUT/PATCH requests
type IdempotencyMiddleware struct {
	db *gorm.DB
}

// NewIdempotencyMiddleware creates a new idempotency middleware instance
func NewIdempotencyMiddleware(db *gorm.DB) *IdempotencyMiddleware {
	return &IdempotencyMiddleware{db: db}
}

// Handler returns the gin.HandlerFunc for idempotency
func (m *IdempotencyMiddleware) Handler() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Only apply to POST/PUT/PATCH requests
		if !strings.Contains("POST,PUT,PATCH", c.Request.Method) {
			c.Next()
			return
		}

		// Get idempotency key from header
		idempotencyKey := c.GetHeader(IdempotencyKeyHeader)
		if idempotencyKey == "" {
			c.Next()
			return
		}

		// Get user ID from context (set by auth middleware)
		userID, exists := c.Get("user_id")
		if !exists {
			c.Next()
			return
		}

		// Generate key hash
		keyHashBytes := sha256.Sum256([]byte(idempotencyKey))
		keyHashStr := hex.EncodeToString(keyHashBytes[:])

		// Generate request hash (method + path)
		requestStr := c.Request.Method + ":" + c.Request.URL.Path
		requestHashBytes := sha256.Sum256([]byte(requestStr))
		requestHashStr := hex.EncodeToString(requestHashBytes[:])

		// Check for existing idempotency record
		var existingRecord IdempotencyRecord
		err := m.db.WithContext(c).Where("key_hash = ?", keyHashStr).First(&existingRecord).Error

		if err == nil {
			// Idempotency key exists - check if expired
			if time.Now().Before(existingRecord.ExpiresAt) {
				// Return cached response
				var responseData map[string]interface{}
				if err := json.Unmarshal([]byte(existingRecord.ResponseData), &responseData); err == nil {
					c.Header("X-Idempotent-Replayed", "true")
					c.JSON(http.StatusOK, responseData)
					c.Abort()
					return
				}
			} else {
				// Expired - delete and continue
				m.db.Delete(&existingRecord)
			}
		}

		// No existing valid record - create response writer wrapper
		writer := &idempotencyResponseWriter{
			ResponseWriter: c.Writer,
			body:           []byte{},
		}
		c.Writer = writer

		// Proceed to next handler
		c.Next()

		// After request completes, save idempotency record on success
		if c.Writer.Status() >= 200 && c.Writer.Status() < 300 {
			record := IdempotencyRecord{
				KeyHash:      keyHashStr,
				UserID:       userID.(int),
				Endpoint:     c.Request.URL.Path,
				RequestHash:  requestHashStr,
				ResponseData: string(writer.body),
				CreatedAt:    time.Now(),
				ExpiresAt:    time.Now().Add(idempotencyTTL),
			}

			// Ignore errors on idempotency record creation
			m.db.Create(&record)
		}
	}
}

// idempotencyResponseWriter wraps gin.ResponseWriter to capture response body
type idempotencyResponseWriter struct {
	gin.ResponseWriter
	body []byte
}

// Write captures the response body
func (w *idempotencyResponseWriter) Write(b []byte) (int, error) {
	w.body = append(w.body, b...)
	return w.ResponseWriter.Write(b)
}
