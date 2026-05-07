package models

import "time"

// User merepresentasikan model user/auth
type User struct {
	ID                        int32      `json:"id" gorm:"column:id;primaryKey;autoIncrement"`
	NIK                       string     `json:"nik" gorm:"column:nik;uniqueIndex;size:16"`
	Email                     *string    `json:"email,omitempty" gorm:"column:email;size:255;uniqueIndex"`
	Phone                     *string    `json:"phone,omitempty" gorm:"column:phone;size:20"`
	Password                  string     `json:"-" gorm:"column:password;size:255;not null"`
	Jenjang                   string     `json:"jenjang" gorm:"column:jenjang;size:10;not null"`
	IPAddress                 *string    `json:"ip_address,omitempty" gorm:"column:ip_address;size:45"`
	LastLogin                 *time.Time `json:"last_login,omitempty" gorm:"column:last_login"`
	Active                    int        `json:"active" gorm:"column:active;default:1"`
	CreatedAt                 time.Time  `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt                 time.Time  `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
	IDSekolah                 *int       `json:"idsekolah,omitempty" gorm:"column:idsekolah"`
	IDJalur                   *int32     `json:"idjalur,omitempty" gorm:"column:idjalur"`
	Version                   int        `json:"version" gorm:"column:version;not null;default:1"`
	OTPCode                   *string    `json:"-" gorm:"column:otp_code;size:10"`
	OTPExpiresAt              *time.Time `json:"-" gorm:"column:otp_expires_at"`
	OTPVerified               int        `json:"otp_verified" gorm:"column:otp_verified;default:0"`
	AccountVerificationStatus string     `json:"account_verification_status" gorm:"column:account_verification_status;size:30;default:'pending'"`
	AccountVerificationReason *string    `json:"account_verification_reason,omitempty" gorm:"column:account_verification_reason;type:text"`
	AccountVerifiedAt         *time.Time `json:"account_verified_at,omitempty" gorm:"column:account_verified_at"`
}

// TableName specifies the table name for User model
func (User) TableName() string {
	return "auth_users"
}

// RegisterRequest merepresentasikan request untuk registrasi user baru
type RegisterRequest struct {
	NIK           string   `json:"nik" binding:"required,len=16"`
	Email         string   `json:"email" binding:"omitempty,email"`
	Phone         string   `json:"phone" binding:"required,min=10,max=15"`
	Password      string   `json:"password" binding:"required,min=8"`
	Jenjang       string   `json:"jenjang" binding:"required,oneof=SD SMP"`
	NamaLengkap   string   `json:"nama_lengkap" binding:"required,min=3"`
	NamaPanggilan string   `json:"nama_panggilan" binding:"required,min=2"`
	NISN          *string  `json:"nisn,omitempty" binding:"omitempty"`
	TanggalLahir  string   `json:"tanggal_lahir" binding:"required"`
	TempatLahir   string   `json:"tempat_lahir,omitempty"`
	JenisKelamin  string   `json:"jenis_kelamin,omitempty"`
	IDAgama       int      `json:"idagama,omitempty"`
	IDKelurahan   *int     `json:"idkelurahan,omitempty"`
	Lat           *float64 `json:"lat,omitempty"`
	Long          *float64 `json:"long,omitempty"`
	Alamat        *string  `json:"alamat,omitempty"`
	AsalSekolah   *string  `json:"asal_sekolah,omitempty"`
	IPAddress     string   `json:"ip_address"`
	Version       string   `json:"version" binding:"required"`
	Platform      string   `json:"platform_agent" binding:"required"`
	CaptchaID     string   `json:"captcha_id"`
	CaptchaAnswer string   `json:"captcha_answer"`
	OTPMethod     string   `json:"otp_method"` // "email" or "whatsapp"
	GenderConfirm *bool    `json:"gender_confirm,omitempty"`
	AgeOverride   bool     `json:"age_override,omitempty"`
}

// VerifyOTPRequest merepresentasikan request untuk verifikasi OTP
type VerifyOTPRequest struct {
	OTPCode string `json:"otp_code" binding:"required,len=6"`
}

// ResendOTPRequest merepresentasikan request untuk kirim ulang OTP
type ResendOTPRequest struct {
	// no fields needed, user ID from token
}

// LoginRequest merepresentasikan request untuk login
type LoginRequest struct {
	NIK           string `json:"nik" binding:"required,len=16"`
	Password      string `json:"password" binding:"required"`
	DeviceID      string `json:"device_id,omitempty"`
	CaptchaID     string `json:"captcha_id"`
	CaptchaAnswer string `json:"captcha_answer"`
}

// ForgotPasswordRequest merepresentasikan request untuk lupa password
type ForgotPasswordRequest struct {
	Identifier string `json:"identifier" binding:"required"`
}

// AuthResponse merepresentasikan response auth (register/login)
type AuthResponse struct {
	Token                     string  `json:"token"`
	Expires                   int64   `json:"expires"`
	User                      User    `json:"user"`
	Message                   string  `json:"message"`
	OTPVerified               bool    `json:"otp_verified"`
	AccountVerificationStatus string  `json:"account_verification_status"`
	AccountVerificationReason *string `json:"account_verification_reason,omitempty"`
}

// UpdateProfileRequest merepresentasikan request untuk update profile
type UpdateProfileRequest struct {
	Email *string `json:"email,omitempty" binding:"omitempty,email"`
	Phone *string `json:"phone,omitempty"`
}

// ChangePasswordRequest merepresentasikan request untuk ubah password
type ChangePasswordRequest struct {
	CurrentPassword         string `json:"current_password" binding:"required"`
	NewPassword             string `json:"new_password" binding:"required,min=6"`
	NewPasswordConfirmation string `json:"new_password_confirmation" binding:"required,eqfield=NewPassword"`
}
