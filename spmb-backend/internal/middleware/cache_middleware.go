package middleware

import (
	"bytes"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type cacheItem struct {
	content   []byte
	contentType string
	expiresAt time.Time
}

var (
	cache = make(map[string]cacheItem)
	mutex sync.RWMutex
)

// PublicCacheMiddleware menyimpan response di memori untuk mengurangi beban CPU
// Cocok untuk API publik yang datanya jarang berubah (faq, statistics, school quota)
func PublicCacheMiddleware(duration time.Duration) gin.HandlerFunc {
	return func(c *gin.Context) {
		// Hanya cache method GET
		if c.Request.Method != http.MethodGet {
			c.Next()
			return
		}

		// Buat key berdasarkan URL dan Query Param (misal: /api/v1/sekolah/quota?jenjang=SMP)
		key := c.Request.URL.String()

		// Cek apakah ada di cache
		mutex.RLock()
		item, found := cache[key]
		mutex.RUnlock()

		if found && time.Now().Before(item.expiresAt) {
			// Cache hit! Kirim data dari memori
			c.Header("X-Cache", "HIT")
			c.Data(http.StatusOK, item.contentType, item.content)
			c.Abort()
			return
		}

		// Cache miss! Kita tangkap responnya
		w := &responseBodyWriter{body: &bytes.Buffer{}, ResponseWriter: c.Writer}
		c.Writer = w

		c.Next()

		// Simpan ke cache jika statusnya 200 OK
		if c.Writer.Status() == http.StatusOK {
			mutex.Lock()
			cache[key] = cacheItem{
				content:   w.body.Bytes(),
				contentType: c.Writer.Header().Get("Content-Type"),
				expiresAt: time.Now().Add(duration),
			}
			mutex.Unlock()
		}
	}
}

type responseBodyWriter struct {
	gin.ResponseWriter
	body *bytes.Buffer
}

func (w responseBodyWriter) Write(b []byte) (int, error) {
	w.body.Write(b)
	return w.ResponseWriter.Write(b)
}
