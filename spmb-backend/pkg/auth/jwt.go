package auth

import (
	"errors"
	"fmt"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// JWTManager mengelola operasi JWT
type JWTManager struct {
	secretKey     string
	tokenDuration time.Duration
}

// Claims merepresentasikan JWT claims
type Claims struct {
	UserID  int    `json:"user_id"`
	NIK     string `json:"nik"`
	Jenjang string `json:"jenjang"`
	Email   string `json:"email,omitempty"`
	jwt.RegisteredClaims
}

// AdminClaims merepresentasikan JWT claims untuk admin
type AdminClaims struct {
	AdminID   int    `json:"admin_id"`
	Username  string `json:"username"`
	Role      string `json:"role"`
	FullName  string `json:"full_name,omitempty"`
	Email     string `json:"email,omitempty"`
	SekolahID *int   `json:"sekolah_id,omitempty"`
	Type      string `json:"type"` // "admin" to distinguish from user tokens
	jwt.RegisteredClaims
}

// NewJWTManager membuat JWTManager baru
func NewJWTManager(secretKey string, tokenDuration time.Duration) *JWTManager {
	return &JWTManager{
		secretKey:     secretKey,
		tokenDuration: tokenDuration,
	}
}

// GenerateToken generate JWT token untuk user
func (j *JWTManager) GenerateToken(userID int, nik, jenjang string, email string) (string, int64, error) {
	// Buat claims
	claims := &Claims{
		UserID:  userID,
		NIK:     nik,
		Jenjang: jenjang,
		Email:   email,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(j.tokenDuration)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			NotBefore: jwt.NewNumericDate(time.Now()),
		},
	}

	// Buat token dengan claims
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)

	// Sign token
	tokenString, err := token.SignedString([]byte(j.secretKey))
	if err != nil {
		return "", 0, fmt.Errorf("gagal generate token: %w", err)
	}

	// Return token dan expiry time (Unix timestamp)
	expiresAt := time.Now().Add(j.tokenDuration).Unix()
	return tokenString, expiresAt, nil
}

// ValidateToken memvalidasi JWT token
func (j *JWTManager) ValidateToken(tokenString string) (*Claims, error) {
	// Parse token
	token, err := jwt.ParseWithClaims(tokenString, &Claims{}, func(token *jwt.Token) (interface{}, error) {
		// Validasi signing method
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return []byte(j.secretKey), nil
	})

	if err != nil {
		return nil, fmt.Errorf("gagal parse token: %w", err)
	}

	// Extract claims
	claims, ok := token.Claims.(*Claims)
	if !ok || !token.Valid {
		return nil, errors.New("token tidak valid")
	}

	// Cek expiry
	if time.Now().Unix() > claims.ExpiresAt.Unix() {
		return nil, errors.New("token sudah expired")
	}

	return claims, nil
}

// RefreshToken me-refresh token dengan token lama yang masih valid
func (j *JWTManager) RefreshToken(tokenString string) (string, int64, error) {
	// Validasi token lama
	claims, err := j.ValidateToken(tokenString)
	if err != nil {
		return "", 0, fmt.Errorf("token tidak valid: %w", err)
	}

	// Generate token baru
	newToken, expiresAt, err := j.GenerateToken(claims.UserID, claims.NIK, claims.Jenjang, claims.Email)
	if err != nil {
		return "", 0, err
	}

	return newToken, expiresAt, nil
}

// GenerateAdminToken generate JWT token untuk admin
func (j *JWTManager) GenerateAdminToken(adminID int, username, role, fullName string, sekolahID *int) (string, int64, error) {
	// Buat claims
	claims := &AdminClaims{
		AdminID:   adminID,
		Username:  username,
		Role:      role,
		FullName:  fullName,
		SekolahID: sekolahID,
		Type:      "admin",
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(j.tokenDuration)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			NotBefore: jwt.NewNumericDate(time.Now()),
		},
	}

	// Buat token dengan claims
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)

	// Sign token
	tokenString, err := token.SignedString([]byte(j.secretKey))
	if err != nil {
		return "", 0, fmt.Errorf("gagal generate admin token: %w", err)
	}

	// Return token dan expiry time (Unix timestamp)
	expiresAt := time.Now().Add(j.tokenDuration).Unix()
	return tokenString, expiresAt, nil
}

// ValidateAdminToken memvalidasi JWT token untuk admin
func (j *JWTManager) ValidateAdminToken(tokenString string) (*AdminClaims, error) {
	// Parse token
	token, err := jwt.ParseWithClaims(tokenString, &AdminClaims{}, func(token *jwt.Token) (interface{}, error) {
		// Validasi signing method
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return []byte(j.secretKey), nil
	})

	if err != nil {
		return nil, fmt.Errorf("gagal parse admin token: %w", err)
	}

	// Extract claims
	claims, ok := token.Claims.(*AdminClaims)
	if !ok || !token.Valid {
		return nil, errors.New("admin token tidak valid")
	}

	// Cek expiry
	if time.Now().Unix() > claims.ExpiresAt.Unix() {
		return nil, errors.New("admin token sudah expired")
	}

	return claims, nil
}

// ExtractUserID mengextract user ID dari token tanpa validasi penuh
// Untuk penggunaan cepat di middleware
func (j *JWTManager) ExtractUserID(tokenString string) (int, error) {
	claims, err := j.ValidateToken(tokenString)
	if err != nil {
		return 0, err
	}
	return claims.UserID, nil
}

// ExtractNIK mengextract NIK dari token
func (j *JWTManager) ExtractNIK(tokenString string) (string, error) {
	claims, err := j.ValidateToken(tokenString)
	if err != nil {
		return "", err
	}
	return claims.NIK, nil
}

// GetTokenExpiration mendapatkan waktu expiration token
func (j *JWTManager) GetTokenExpiration(tokenString string) (time.Time, error) {
	claims, err := j.ValidateToken(tokenString)
	if err != nil {
		return time.Time{}, err
	}
	return claims.ExpiresAt.Time, nil
}

// IsTokenExpired cek apakah token sudah expired
func (j *JWTManager) IsTokenExpired(tokenString string) bool {
	_, err := j.ValidateToken(tokenString)
	return err != nil
}
