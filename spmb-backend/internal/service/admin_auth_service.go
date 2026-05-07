package service

import (
	"context"
	"errors"
	"time"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/pkg/auth"
	"github.com/spmb/backend/pkg/captcha"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

var (
	ErrAdminNotFound      = errors.New("admin not found")
	ErrPesertaNotFound    = errors.New("peserta not found")
	ErrAdminInactive      = errors.New("admin is inactive")
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrAdminExists        = errors.New("username sudah digunakan admin lain")
	ErrEmailExists        = errors.New("email sudah digunakan admin lain")
	ErrPhoneExists        = errors.New("nomor HP sudah digunakan admin lain")
	ErrCaptchaRequired    = errors.New("captcha_required")
	ErrCaptchaInvalid     = errors.New("captcha_invalid")
)

// AdminAuthService handles admin authentication operations
type AdminAuthService struct {
	db         *gorm.DB
	jwtMgr     *auth.JWTManager
	captchaMgr *captcha.CaptchaManager
}

// NewAdminAuthService creates new admin auth service
func NewAdminAuthService(db *gorm.DB, captchaMgr *captcha.CaptchaManager) *AdminAuthService {
	return &AdminAuthService{
		db:         db,
		captchaMgr: captchaMgr,
	}
}

// SetJWTManager sets the JWT manager
func (s *AdminAuthService) SetJWTManager(jwtMgr *auth.JWTManager) {
	s.jwtMgr = jwtMgr
}

// DB returns the underlying database instance (for handler-level use)
func (s *AdminAuthService) DB() *gorm.DB {
	return s.db
}

// Login validates admin credentials and returns JWT token
func (s *AdminAuthService) Login(ctx context.Context, req *models.AdminLoginRequest) (*models.AdminLoginResponse, error) {
	// 0. Verify Captcha if enabled
	var settings models.SystemSetting
	if err := s.db.WithContext(ctx).First(&settings).Error; err == nil {
		if settings.EnableCaptcha {
			if req.CaptchaID == "" || req.CaptchaAnswer == "" {
				return nil, ErrCaptchaRequired
			}
			if !s.captchaMgr.Verify(req.CaptchaID, req.CaptchaAnswer, true) {
				return nil, ErrCaptchaInvalid
			}
		}
	}

	// 1. Get admin by username / email / phone
	var admin models.AdminUser
	err := s.db.WithContext(ctx).Where(
		"username = ? OR email = ? OR phone = ?",
		req.Identifier, req.Identifier, req.Identifier,
	).First(&admin).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrAdminNotFound
		}
		return nil, err
	}

	// 2. Check if admin is active
	if !admin.IsActive {
		return nil, ErrAdminInactive
	}

	// 3. Verify password
	err = bcrypt.CompareHashAndPassword([]byte(admin.PasswordHash), []byte(req.Password))
	if err != nil {
		return nil, ErrInvalidCredentials
	}

	// 4. Update last login
	now := time.Now()
	s.db.WithContext(ctx).Model(&admin).Update("last_login", now)

	// 5. Generate JWT token
	if s.jwtMgr == nil {
		return nil, errors.New("JWT manager not initialized")
	}

	token, _, err := s.jwtMgr.GenerateAdminToken(admin.ID, admin.Username, admin.Role, admin.FullName, admin.SekolahID)
	if err != nil {
		return nil, err
	}

	// 6. Get Sekolah Name & Jenjang if applicable (sekolah & kepala_sekolah)
	sekolahName := ""
	jenjang := ""
	if (admin.Role == "sekolah" || admin.Role == "kepala_sekolah") && admin.SekolahID != nil {
		var sekolah models.Sekolah
		if err := s.db.WithContext(ctx).Table("ms_sekolah").Select("nama_sekolah, jenjang").Where("id = ?", *admin.SekolahID).First(&sekolah).Error; err == nil {
			sekolahName = sekolah.NamaSekolah
			jenjang = sekolah.Jenjang
		}
	}

	return &models.AdminLoginResponse{
		Token: token,
		User: models.AdminUserInfo{
			ID:          admin.ID,
			Username:    admin.Username,
			Email:       admin.Email,
			FullName:    admin.FullName,
			Role:        admin.Role,
			SekolahID:   admin.SekolahID,
			SekolahName: sekolahName,
			Jenjang:     jenjang,
		},
	}, nil
}

// GetAdminByID retrieves admin by ID
func (s *AdminAuthService) GetAdminByID(ctx context.Context, id int) (*models.AdminUser, error) {
	var admin models.AdminUser
	err := s.db.WithContext(ctx).Where("id = ?", id).First(&admin).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrAdminNotFound
		}
		return nil, err
	}
	return &admin, nil
}

// CreateAdmin creates new admin user
func (s *AdminAuthService) CreateAdmin(ctx context.Context, req *models.CreateAdminRequest) error {
	// Normalize phone
	req.Phone = normalizePhoneNumber(req.Phone)

	// Check if username, email or phone already exists
	var count int64
	s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("username = ?", req.Username).Count(&count)
	if count > 0 {
		return ErrAdminExists
	}

	s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("email = ?", req.Email).Count(&count)
	if count > 0 {
		return ErrEmailExists
	}

	if req.Phone != "" {
		s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("phone = ?", req.Phone).Count(&count)
		if count > 0 {
			return ErrPhoneExists
		}
	}

	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	admin := models.AdminUser{
		Username:     req.Username,
		Email:        req.Email,
		PasswordHash: string(hashedPassword),
		FullName:     req.FullName,
		Role:         req.Role,
		SekolahID:    req.SekolahID,
		Phone:        req.Phone,
		IsActive:     true,
	}

	return s.db.WithContext(ctx).Create(&admin).Error
}
