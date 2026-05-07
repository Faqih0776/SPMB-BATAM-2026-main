package ratelimit

import (
	"fmt"
	"sync"
	"time"
)

// GeminiLimiter is a sliding-window rate limiter for the Gemini API.
// Default: 10 requests per minute, 2 concurrent.
type GeminiLimiter struct {
	mu         sync.Mutex
	timestamps []time.Time
	maxPerMin  int
	semaphore  chan struct{}
}

var globalGeminiLimiter *GeminiLimiter
var once sync.Once

// GetGeminiLimiter returns the singleton rate limiter.
func GetGeminiLimiter() *GeminiLimiter {
	once.Do(func() {
		globalGeminiLimiter = newGeminiLimiter(10, 2)
	})
	return globalGeminiLimiter
}

func newGeminiLimiter(maxPerMin, maxConcurrent int) *GeminiLimiter {
	return &GeminiLimiter{
		timestamps: make([]time.Time, 0, maxPerMin),
		maxPerMin:  maxPerMin,
		semaphore:  make(chan struct{}, maxConcurrent),
	}
}

// Allow checks sliding window and returns (allowed, secondsToWait, error).
func (l *GeminiLimiter) Allow() (bool, int) {
	l.mu.Lock()
	defer l.mu.Unlock()

	now := time.Now()
	cutoff := now.Add(-time.Minute)

	// Remove timestamps older than 1 minute
	valid := l.timestamps[:0]
	for _, ts := range l.timestamps {
		if ts.After(cutoff) {
			valid = append(valid, ts)
		}
	}
	l.timestamps = valid

	if len(l.timestamps) >= l.maxPerMin {
		// Time until the oldest entry expires
		waitSec := int(l.timestamps[0].Add(time.Minute).Sub(now).Seconds()) + 1
		return false, waitSec
	}

	l.timestamps = append(l.timestamps, now)
	return true, 0
}

// AcquireConcurrent blocks until a concurrent slot is available (respects context).
// Returns a release function to call when done.
func (l *GeminiLimiter) AcquireConcurrent(timeoutSec int) (release func(), err error) {
	select {
	case l.semaphore <- struct{}{}:
		return func() { <-l.semaphore }, nil
	case <-time.After(time.Duration(timeoutSec) * time.Second):
		return nil, fmt.Errorf("timeout menunggu slot AI tersedia (max %d detik). Coba lagi sebentar", timeoutSec)
	}
}

// Stats returns current usage stats.
func (l *GeminiLimiter) Stats() map[string]interface{} {
	l.mu.Lock()
	defer l.mu.Unlock()

	now := time.Now()
	cutoff := now.Add(-time.Minute)
	count := 0
	for _, ts := range l.timestamps {
		if ts.After(cutoff) {
			count++
		}
	}
	return map[string]interface{}{
		"requests_last_minute": count,
		"max_per_minute":       l.maxPerMin,
		"concurrent_slots":     cap(l.semaphore),
		"concurrent_in_use":    len(l.semaphore),
	}
}
