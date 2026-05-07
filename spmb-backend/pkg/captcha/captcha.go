package captcha

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/base64"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
	"github.com/steambap/captcha"
)

type CaptchaManager struct {
	redisClient *redis.Client
	prefix      string
	// Fallback memory store
	memStore    map[string]string
	memMutex    sync.RWMutex
}

type CaptchaResponse struct {
	ID    string `json:"id"`
	Image string `json:"image"`
}

func NewCaptchaManager(redisClient *redis.Client) *CaptchaManager {
	return &CaptchaManager{
		redisClient: redisClient,
		prefix:      "captcha:",
		memStore:    make(map[string]string),
	}
}

func (m *CaptchaManager) Generate() (*CaptchaResponse, error) {
	// Generate random ID
	b := make([]byte, 16)
	rand.Read(b)
	id := base64.URLEncoding.EncodeToString(b)

	// Create captcha
	data, err := captcha.New(150, 64)
	if err != nil {
		return nil, err
	}

	// Write to buffer then encode to B64
	var buf bytes.Buffer
	if err := data.WriteImage(&buf); err != nil {
		return nil, err
	}
	imgBase64 := "data:image/png;base64," + base64.StdEncoding.EncodeToString(buf.Bytes())

	text := data.Text

	// Save to redis (expire in 5 minutes)
	redisCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	
	err = m.redisClient.Set(redisCtx, m.prefix+id, text, 5*time.Minute).Err()
	if err != nil {
		// FALLBACK TO MEMORY if Redis fails
		m.memMutex.Lock()
		m.memStore[id] = text
		m.memMutex.Unlock()
		
		// Auto cleanup after 5 minutes
		go func(cid string) {
			time.Sleep(5 * time.Minute)
			m.memMutex.Lock()
			delete(m.memStore, cid)
			m.memMutex.Unlock()
		}(id)
	}

	return &CaptchaResponse{
		ID:    id,
		Image: imgBase64,
	}, nil
}

func (m *CaptchaManager) Verify(id string, answer string, deleteAfter bool) bool {
	if id == "" || answer == "" {
		return false
	}

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	key := m.prefix + id

	val, err := m.redisClient.Get(ctx, key).Result()
	if err != nil {
		// Try memory fallback
		m.memMutex.RLock()
		valMem, exists := m.memStore[id]
		m.memMutex.RUnlock()
		
		if exists && valMem == answer {
			if deleteAfter {
				m.memMutex.Lock()
				delete(m.memStore, id)
				m.memMutex.Unlock()
			}
			return true
		}
		return false
	}
	
	// Delete after use if requested
	if deleteAfter {
		m.redisClient.Del(ctx, key)
	}

	return val == answer
}
