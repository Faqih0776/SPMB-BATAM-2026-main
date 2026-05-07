package middleware

import (
	"context"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
)

// RateLimitMiddleware adalah middleware untuk rate limiting menggunakan Redis
func RateLimitMiddleware(redisClient *redis.Client, requestsPerMinute int) gin.HandlerFunc {
	return func(c *gin.Context) {
		// 1. Get identifier (IP address atau user ID jika ada token)
		identifier := c.ClientIP()

		// Jika user sudah authenticated, gunakan user ID
		if userID, exists := c.Get("user_id"); exists {
			if id, ok := userID.(int); ok {
				identifier = fmt.Sprintf("user:%d", id)
			}
		}

		// 2. Redis key untuk rate limiting
		// Format: rate_limit:{identifier}:{route}
		key := fmt.Sprintf("rate_limit:%s:%s", identifier, c.FullPath())

		ctx := context.Background()

		// 3. Get current count
		count, err := redisClient.Get(ctx, key).Int()
		if err != nil && err != redis.Nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"status":  false,
				"message": "Gagal mengecek rate limit",
			})
			c.Abort()
			return
		}

		// 4. Cek apakah sudah melebihi limit
		if count >= requestsPerMinute {
			// Get TTL untuk header info
			ttl := redisClient.TTL(ctx, key).Val()

			c.Header("X-RateLimit-Limit", strconv.Itoa(requestsPerMinute))
			c.Header("X-RateLimit-Remaining", "0")
			c.Header("X-RateLimit-Reset", strconv.FormatInt(ttl.Milliseconds(), 10))

			c.JSON(http.StatusTooManyRequests, gin.H{
				"status":  false,
				"message": "Rate limit exceeded. Silakan coba lagi dalam 1 menit",
			})
			c.Abort()
			return
		}

		// 5. Increment count
		pipe := redisClient.Pipeline()
		pipe.Incr(ctx, key)
		pipe.Expire(ctx, key, 1*time.Minute)
		_, err = pipe.Exec(ctx)

		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"status":  false,
				"message": "Gagal update rate limit",
			})
			c.Abort()
			return
		}

		// 6. Set headers untuk rate limit info
		remaining := requestsPerMinute - (count + 1)
		c.Header("X-RateLimit-Limit", strconv.Itoa(requestsPerMinute))
		c.Header("X-RateLimit-Remaining", strconv.Itoa(remaining))
		c.Header("X-RateLimit-Reset", "60") // Reset dalam 60 detik

		c.Next()
	}
}

// IPRateLimitMiddleware adalah rate limiting berdasarkan IP saja
func IPRateLimitMiddleware(redisClient *redis.Client, requestsPerMinute int) gin.HandlerFunc {
	return func(c *gin.Context) {
		ip := c.ClientIP()
		key := fmt.Sprintf("rate_limit:ip:%s", ip)

		ctx := context.Background()

		count, err := redisClient.Get(ctx, key).Int()
		if err != nil && err != redis.Nil {
			c.Next()
			return
		}

		if count >= requestsPerMinute {
			c.JSON(http.StatusTooManyRequests, gin.H{
				"status":  false,
				"message": "Terlalu banyak request dari IP ini. Silakan coba lagi dalam 1 menit",
			})
			c.Abort()
			return
		}

		// Increment
		pipe := redisClient.Pipeline()
		pipe.Incr(ctx, key)
		pipe.Expire(ctx, key, 1*time.Minute)
		pipe.Exec(ctx)

		c.Next()
	}
}

// LoginRateLimitMiddleware adalah rate limiting khusus untuk login endpoint
// Lebih strict untuk mencegah brute force attack
func LoginRateLimitMiddleware(redisClient *redis.Client, maxAttempts int) gin.HandlerFunc {
	return func(c *gin.Context) {
		ip := c.ClientIP()
		key := fmt.Sprintf("login_attempts:%s", ip)

		ctx := context.Background()

		count, err := redisClient.Get(ctx, key).Int()
		if err != nil && err != redis.Nil {
			c.Next()
			return
		}

		if count >= maxAttempts {
			ttl := redisClient.TTL(ctx, key).Val()

			c.Header("Retry-After", strconv.FormatInt(int64(ttl.Seconds()), 10))

			c.JSON(http.StatusTooManyRequests, gin.H{
				"status":  false,
				"message": fmt.Sprintf("Terlalu banyak percobaan login gagal. Silakan coba lagi dalam %d menit", int(ttl.Minutes())),
			})
			c.Abort()
			return
		}

		c.Next()
	}
}

// RecordFailedLogin merekam percobaan login gagal
func RecordFailedLogin(redisClient *redis.Client, ip string) error {
	ctx := context.Background()
	key := fmt.Sprintf("login_attempts:%s", ip)

	pipe := redisClient.Pipeline()
	pipe.Incr(ctx, key)
	pipe.Expire(ctx, key, 15*time.Minute) // Reset dalam 15 menit
	_, err := pipe.Exec(ctx)

	return err
}

// ResetFailedLogin me-reset counter percobaan login setelah berhasil
func ResetFailedLogin(redisClient *redis.Client, ip string) error {
	ctx := context.Background()
	key := fmt.Sprintf("login_attempts:%s", ip)

	return redisClient.Del(ctx, key).Err()
}

// RateLimitConfig adalah konfigurasi untuk rate limiting
type RateLimitConfig struct {
	RequestsPerMinute int
	LoginAttempts     int
	BurstLimit        int // Untuk burst traffic
}

// DefaultRateLimitConfig adalah konfigurasi default
var DefaultRateLimitConfig = &RateLimitConfig{
	RequestsPerMinute: 60, // 60 request per menit
	LoginAttempts:     5,  // 5 percobaan login
	BurstLimit:        10, // 10 request burst
}

// CustomRateLimitMiddleware membuat rate limit middleware dengan konfigurasi custom
func CustomRateLimitMiddleware(redisClient *redis.Client, config *RateLimitConfig) gin.HandlerFunc {
	return RateLimitMiddleware(redisClient, config.RequestsPerMinute)
}
