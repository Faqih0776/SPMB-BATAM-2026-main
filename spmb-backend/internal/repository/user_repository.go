package repository

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"

	"github.com/spmb/backend/internal/models"
)

// UserRepository mendefinisikan interface untuk operasi data user
type UserRepository interface {
	// Create membuat user baru
	Create(ctx context.Context, user *models.User) error

	// FindByNIK mencari user berdasarkan NIK
	FindByNIK(ctx context.Context, nik string) (*models.User, error)

	// FindByID mencari user berdasarkan ID
	FindByID(ctx context.Context, id int) (*models.User, error)

	// FindByEmail mencari user berdasarkan email
	FindByEmail(ctx context.Context, email string) (*models.User, error)

	// FindByIdentifier mencari user berdasarkan email atau no_hp
	FindByIdentifier(ctx context.Context, identifier string) (*models.User, error)

	// Update mengupdate data user
	Update(ctx context.Context, user *models.User) error

	// Delete menghapus user (soft delete dengan set active = 0)
	Delete(ctx context.Context, id int) error

	// HardDelete menghapus user secara permanen dari database
	HardDelete(ctx context.Context, id int) error

	// IsNIKExists cek apakah NIK sudah terdaftar
	IsNIKExists(ctx context.Context, nik string) (bool, error)

	// IsEmailExists cek apakah email sudah terdaftar
	IsEmailExists(ctx context.Context, email string) (bool, error)

	// IsPhoneExists cek apakah nomor HP sudah terdaftar
	IsPhoneExists(ctx context.Context, phone string) (bool, error)

	// UpdateLastLogin mengupdate last login dan IP address
	UpdateLastLogin(ctx context.Context, userID int, ipAddress string) error

	// UpdateSchoolAndJalur mengupdate sekolah dan jalur pilihan user
	UpdateSchoolAndJalur(ctx context.Context, userID int, idSekolah, idJalur int) error

	// UpdateJalur mengupdate hanya jalur pilihan user (tanpa sekolah)
	UpdateJalur(ctx context.Context, userID int, idJalur int) error

	// UpdatePassword mengupdate password user
	UpdatePassword(ctx context.Context, userID int, hashedPassword string) error

	// SaveOTP menyimpan kode OTP untuk user
	SaveOTP(ctx context.Context, userID int, code string, expiresAt time.Time) error

	// VerifyOTP memeriksa apakah kode OTP valid dan belum kadaluarsa
	VerifyOTP(ctx context.Context, userID int, code string) (bool, error)

	// UpdateOTPVerified menandai bahwa user sudah memverifikasi OTP
	UpdateOTPVerified(ctx context.Context, userID int) error
}

// userRepositoryImpl adalah implementasi dari UserRepository menggunakan GORM
type userRepositoryImpl struct {
	db *gorm.DB
}

func (r *userRepositoryImpl) hasUserColumn(column string) bool {
	return r.db.Migrator().HasColumn(&models.User{}, column)
}

// NewUserRepository membuat UserRepository baru
func NewUserRepository(db *gorm.DB) UserRepository {
	_ = db.AutoMigrate(&models.User{})
	return &userRepositoryImpl{
		db: db,
	}
}

// Create membuat user baru
func (r *userRepositoryImpl) Create(ctx context.Context, user *models.User) error {
	fields := []string{
		"nik",
		"email",
		"phone",
		"password",
		"jenjang",
		"ip_address",
		"active",
		"otp_verified",
	}
	if r.hasUserColumn("account_verification_status") {
		fields = append(fields, "account_verification_status")
	}
	if r.hasUserColumn("account_verification_reason") {
		fields = append(fields, "account_verification_reason")
	}
	if r.hasUserColumn("account_verified_at") {
		fields = append(fields, "account_verified_at")
	}

	result := r.db.WithContext(ctx).Select(fields).Create(user)
	if result.Error != nil {
		return fmt.Errorf("gagal create user: %w", result.Error)
	}
	return nil
}

// FindByNIK mencari user berdasarkan NIK
func (r *userRepositoryImpl) FindByNIK(ctx context.Context, nik string) (*models.User, error) {
	var user models.User
	result := r.db.WithContext(ctx).Where("nik = ?", nik).First(&user)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("user dengan NIK %s tidak ditemukan", nik)
		}
		return nil, fmt.Errorf("gagal find user by NIK: %w", result.Error)
	}
	return &user, nil
}

// FindByID mencari user berdasarkan ID
func (r *userRepositoryImpl) FindByID(ctx context.Context, id int) (*models.User, error) {
	var user models.User
	result := r.db.WithContext(ctx).Where("id = ?", id).First(&user)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("user dengan ID %d tidak ditemukan", id)
		}
		return nil, fmt.Errorf("gagal find user by ID: %w", result.Error)
	}
	return &user, nil
}

// FindByEmail mencari user berdasarkan email
func (r *userRepositoryImpl) FindByEmail(ctx context.Context, email string) (*models.User, error) {
	var user models.User
	result := r.db.WithContext(ctx).Where("email = ?", email).First(&user)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, nil // Email tidak ditemukan, tapi bukan error
		}
		return nil, fmt.Errorf("gagal find user by email: %w", result.Error)
	}
	return &user, nil
}

// FindByIdentifier mencari user berdasarkan email atau nomor HP
func (r *userRepositoryImpl) FindByIdentifier(ctx context.Context, identifier string) (*models.User, error) {
	var user models.User
	result := r.db.WithContext(ctx).Where("email = ? OR phone = ? OR nik = ?", identifier, identifier, identifier).First(&user)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("user tidak ditemukan")
		}
		return nil, fmt.Errorf("gagal find user by identifier: %w", result.Error)
	}
	return &user, nil
}

// Update mengupdate data user
func (r *userRepositoryImpl) Update(ctx context.Context, user *models.User) error {
	result := r.db.WithContext(ctx).Model(user).Updates(map[string]interface{}{
		"email":      user.Email,
		"phone":      user.Phone,
		"updated_at": time.Now(),
	})
	if result.Error != nil {
		return fmt.Errorf("gagal update user: %w", result.Error)
	}
	return nil
}

// Delete menghapus user (soft delete dengan set active = 0)
func (r *userRepositoryImpl) Delete(ctx context.Context, id int) error {
	result := r.db.WithContext(ctx).Model(&models.User{}).Where("id = ?", id).Update("active", 0)
	if result.Error != nil {
		return fmt.Errorf("gagal delete user: %w", result.Error)
	}
	return nil
}

// HardDelete menghapus user secara permanen
func (r *userRepositoryImpl) HardDelete(ctx context.Context, id int) error {
	result := r.db.WithContext(ctx).Unscoped().Delete(&models.User{}, id)
	if result.Error != nil {
		return fmt.Errorf("gagal hard delete user: %w", result.Error)
	}
	return nil
}

// IsNIKExists cek apakah NIK sudah terdaftar
func (r *userRepositoryImpl) IsNIKExists(ctx context.Context, nik string) (bool, error) {
	var count int64
	result := r.db.WithContext(ctx).Model(&models.User{}).Where("nik = ? AND active = 1", nik).Count(&count)
	if result.Error != nil {
		return false, fmt.Errorf("gagal cek NIK: %w", result.Error)
	}
	return count > 0, nil
}

// IsEmailExists cek apakah email sudah terdaftar
func (r *userRepositoryImpl) IsEmailExists(ctx context.Context, email string) (bool, error) {
	var count int64
	result := r.db.WithContext(ctx).Model(&models.User{}).Where("email = ? AND active = 1", email).Count(&count)
	if result.Error != nil {
		return false, fmt.Errorf("gagal cek email: %w", result.Error)
	}
	return count > 0, nil
}

// IsPhoneExists cek apakah nomor HP sudah terdaftar
func (r *userRepositoryImpl) IsPhoneExists(ctx context.Context, phone string) (bool, error) {
	var count int64
	result := r.db.WithContext(ctx).Model(&models.User{}).Where("phone = ? AND active = 1", phone).Count(&count)
	if result.Error != nil {
		return false, fmt.Errorf("gagal cek nomor HP: %w", result.Error)
	}
	return count > 0, nil
}

// UpdateLastLogin mengupdate last login dan IP address
func (r *userRepositoryImpl) UpdateLastLogin(ctx context.Context, userID int, ipAddress string) error {
	now := time.Now()
	result := r.db.WithContext(ctx).Model(&models.User{}).Where("id = ?", userID).Updates(map[string]interface{}{
		"last_login": now,
		"ip_address": ipAddress,
	})
	if result.Error != nil {
		return fmt.Errorf("gagal update last login: %w", result.Error)
	}
	return nil
}

// UpdateSchoolAndJalur mengupdate sekolah dan jalur pilihan user
func (r *userRepositoryImpl) UpdateSchoolAndJalur(ctx context.Context, userID int, idSekolah, idJalur int) error {
	updates := map[string]interface{}{}
	if idSekolah > 0 {
		updates["idsekolah"] = idSekolah
	} else {
		updates["idsekolah"] = nil
	}
	if idJalur > 0 {
		updates["idjalur"] = idJalur
	} else {
		updates["idjalur"] = nil
	}

	result := r.db.WithContext(ctx).Model(&models.User{}).Where("id = ?", userID).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("gagal update sekolah dan jalur: %w", result.Error)
	}
	return nil
}

// UpdateJalur mengupdate hanya jalur pilihan user
func (r *userRepositoryImpl) UpdateJalur(ctx context.Context, userID int, idJalur int) error {
	var val interface{} = idJalur
	if idJalur <= 0 {
		val = nil
	}
	result := r.db.WithContext(ctx).Model(&models.User{}).Where("id = ?", userID).Update("idjalur", val)
	if result.Error != nil {
		return fmt.Errorf("gagal update jalur user: %w", result.Error)
	}
	return nil
}

// UpdatePassword mengupdate password user
func (r *userRepositoryImpl) UpdatePassword(ctx context.Context, userID int, hashedPassword string) error {
	result := r.db.WithContext(ctx).Model(&models.User{}).Where("id = ?", userID).Update("password", hashedPassword)
	if result.Error != nil {
		return fmt.Errorf("gagal update password: %w", result.Error)
	}
	return nil
}

// SaveOTP menyimpan kode OTP untuk user
func (r *userRepositoryImpl) SaveOTP(ctx context.Context, userID int, code string, expiresAt time.Time) error {
	result := r.db.WithContext(ctx).Model(&models.User{}).Where("id = ?", userID).Updates(map[string]interface{}{
		"otp_code":       code,
		"otp_expires_at": expiresAt,
	})
	if result.Error != nil {
		return fmt.Errorf("gagal save OTP: %w", result.Error)
	}
	return nil
}

// VerifyOTP memeriksa apakah kode OTP valid dan belum kadaluarsa
func (r *userRepositoryImpl) VerifyOTP(ctx context.Context, userID int, code string) (bool, error) {
	var count int64
	now := time.Now()
	result := r.db.WithContext(ctx).Model(&models.User{}).
		Where("id = ? AND otp_code = ? AND otp_expires_at > ?", userID, code, now).
		Count(&count)

	if result.Error != nil {
		return false, fmt.Errorf("gagal verify OTP: %w", result.Error)
	}
	return count > 0, nil
}

// UpdateOTPVerified menandai bahwa user sudah memverifikasi OTP
func (r *userRepositoryImpl) UpdateOTPVerified(ctx context.Context, userID int) error {
	now := time.Now()
	updates := map[string]interface{}{
		"otp_verified":   1,
		"otp_code":       nil, // clear code after verification
		"otp_expires_at": nil,
	}
	if r.hasUserColumn("account_verification_status") {
		updates["account_verification_status"] = "verified"
	}
	if r.hasUserColumn("account_verification_reason") {
		updates["account_verification_reason"] = nil
	}
	if r.hasUserColumn("account_verified_at") {
		updates["account_verified_at"] = now
	}

	result := r.db.WithContext(ctx).Model(&models.User{}).Where("id = ?", userID).Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("gagal update OTP verified: %w", result.Error)
	}
	return nil
}
