package crypto

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"strings"
)

// HMACManager mengelola operasi HMAC-SHA256
type HMACManager struct {
	secretKey string
}

// NewHMACManager membuat HMACManager baru
func NewHMACManager(secretKey string) *HMACManager {
	return &HMACManager{
		secretKey: secretKey,
	}
}

// GenerateSignature generate HMAC-SHA256 signature
// Format: method + path + body + timestamp
func (h *HMACManager) GenerateSignature(method, path, body, timestamp string) string {
	// Buat payload: method:path:body:timestamp
	payload := fmt.Sprintf("%s:%s:%s:%s", method, path, body, timestamp)

	// Buat HMAC-SHA256
	mac := hmac.New(sha256.New, []byte(h.secretKey))
	mac.Write([]byte(payload))

	// Return hex encoded signature
	return hex.EncodeToString(mac.Sum(nil))
}

// VerifySignature memverifikasi HMAC signature
func (h *HMACManager) VerifySignature(method, path, body, timestamp, signature string) bool {
	// Generate signature dari payload
	expectedSignature := h.GenerateSignature(method, path, body, timestamp)

	// Constant-time comparison untuk mencegah timing attacks
	return hmac.Equal([]byte(signature), []byte(expectedSignature))
}

// GenerateSignatureFromRequest generate signature dari request components
func (h *HMACManager) GenerateSignatureFromRequest(method, path, queryString, body, timestamp string) string {
	// Tambah query string ke path jika ada
	fullPath := path
	if queryString != "" {
		fullPath = fmt.Sprintf("%s?%s", path, queryString)
	}

	return h.GenerateSignature(method, fullPath, body, timestamp)
}

// GenerateSignatureForHeader generate signature untuk HTTP header
// Format signature yang akan dikirim: X-Signature: <signature>
func (h *HMACManager) GenerateSignatureForHeader(method, path, body, timestamp string) string {
	signature := h.GenerateSignature(method, path, body, timestamp)
	return fmt.Sprintf("HMAC-SHA256 %s", signature)
}

// ParseSignatureHeader parse signature dari header
// Format: "HMAC-SHA256 <signature>"
func ParseSignatureHeader(header string) (string, error) {
	if header == "" {
		return "", fmt.Errorf("signature header kosong")
	}

	// Cek prefix
	prefix := "HMAC-SHA256 "
	if !strings.HasPrefix(header, prefix) {
		return "", fmt.Errorf("format signature tidak valid, harus diawali dengan 'HMAC-SHA256 '")
	}

	// Extract signature
	signature := strings.TrimPrefix(header, prefix)
	if signature == "" {
		return "", fmt.Errorf("signature kosong")
	}

	return signature, nil
}

// VerifyRequest memverifikasi signature dari request components
func (h *HMACManager) VerifyRequest(method, path, queryString, body, timestamp, signatureHeader string) error {
	// Parse signature header
	signature, err := ParseSignatureHeader(signatureHeader)
	if err != nil {
		return fmt.Errorf("gagal parse signature header: %w", err)
	}

	// Generate expected signature
	fullPath := path
	if queryString != "" {
		fullPath = fmt.Sprintf("%s?%s", path, queryString)
	}

	// Verify signature
	if !h.VerifySignature(method, fullPath, body, timestamp, signature) {
		return fmt.Errorf("signature tidak valid")
	}

	return nil
}

// HashSHA256 meng-hash data dengan SHA256
func HashSHA256(data string) string {
	hash := sha256.Sum256([]byte(data))
	return hex.EncodeToString(hash[:])
}

// HashSHA256WithSecret meng-hash data dengan SHA256 menggunakan secret (HMAC tanpa output)
func HashSHA256WithSecret(data, secret string) string {
	h := hmac.New(sha256.New, []byte(secret))
	h.Write([]byte(data))
	return hex.EncodeToString(h.Sum(nil))
}
