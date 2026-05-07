package middleware

import (
	"bytes"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/spmb/backend/internal/pkg/logger"
)

var (
	geoCache = make(map[string]map[string]interface{})
	cacheMu  sync.RWMutex
)

type GeoResponse struct {
	Status  string  `json:"status"`
	Country string  `json:"country"`
	City    string  `json:"city"`
	Lat     float64 `json:"lat"`
	Lon     float64 `json:"lon"`
	Isp     string  `json:"isp"`
}

func getGeoInfo(ip string) map[string]interface{} {
	if ip == "::1" || ip == "127.0.0.1" {
		return map[string]interface{}{
			"city":    "Batam (Testing)",
			"country": "Indonesia",
			"isp":     "Local Loopback",
			"lat":     -1.1285,
			"lon":     104.0305,
		}
	}

	cacheMu.RLock()
	if info, ok := geoCache[ip]; ok {
		cacheMu.RUnlock()
		return info
	}
	cacheMu.RUnlock()

	// Async lookup (untuk log berikutnya)
	go func() {
		resp, err := http.Get("http://ip-api.com/json/" + ip)
		if err != nil {
			return
		}
		defer resp.Body.Close()

		var geo GeoResponse
		if err := json.NewDecoder(resp.Body).Decode(&geo); err == nil && geo.Status == "success" {
			info := map[string]interface{}{
				"city":    geo.City,
				"country": geo.Country,
				"lat":     geo.Lat,
				"lon":     geo.Lon,
				"isp":     geo.Isp,
			}
			cacheMu.Lock()
			geoCache[ip] = info
			cacheMu.Unlock()
		}
	}()

	return nil
}

// ObservabilityMiddleware menggabungkan Request ID, Logging, dan Recovery
func ObservabilityMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()

		// 1. Generate atau Ambil Request ID
		requestID := c.GetHeader("X-Request-ID")
		if requestID == "" {
			requestID = uuid.New().String()
		}
		c.Header("X-Request-ID", requestID)
		c.Set("request_id", requestID)

		// 2. Body logging (Opsional & Aman)
		// Kita hanya log body jika method POST/PUT dan ukurannya kecil
		var body []byte
		if (c.Request.Method == http.MethodPost || c.Request.Method == http.MethodPut) && c.Request.ContentLength < 1024 {
			body, _ = io.ReadAll(c.Request.Body)
			c.Request.Body = io.NopCloser(bytes.NewBuffer(body))
		}

		// 3. Recovery dari Panic
		defer func() {
			if err := recover(); err != nil {
				// Log Panic dengan Stack Trace
				logger.TracePanic(err)

				c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{
					"status":     false,
					"message":    "Internal Server Error (Panic Recovered)",
					"request_id": requestID,
				})
			}
		}()

		// Lanjutkan request
		c.Next()

		// 4. Log Request setelah selesai
		latency := time.Since(start)
		statusCode := c.Writer.Status()
		
		// Ambil info lokasi berdasarkan IP
		geoInfo := getGeoInfo(c.ClientIP())

		// Pilih level log berdasarkan status code
		l := logger.Get().With(
			slog.String("request_id", requestID),
			slog.String("method", c.Request.Method),
			slog.String("path", c.Request.URL.Path),
			slog.Int("status", statusCode),
			slog.String("ip", c.ClientIP()),
			slog.Duration("latency", latency),
			slog.Int64("latency_us", latency.Microseconds()),
			slog.String("user_agent", c.Request.UserAgent()),
		)

		// Masukkan data Geo jika tersedia
		if geoInfo != nil {
			for k, v := range geoInfo {
				l = l.With(slog.Any(k, v))
			}
		}

		// Tambahkan User ID jika ada
		if uid, exists := c.Get("user_id"); exists {
			l = l.With(slog.Any("user_id", uid))
		}

		msg := "HTTP Request"
		if len(c.Errors) > 0 {
			l = l.With(slog.String("gin_errors", c.Errors.String()))
		}

		if statusCode >= 500 {
			l.Error(msg)
		} else if statusCode >= 400 {
			l.Warn(msg)
		} else {
			l.Info(msg)
		}
	}
}
