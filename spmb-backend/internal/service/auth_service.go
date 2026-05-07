package service

import (
	"context"
	"errors"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
	"github.com/spmb/backend/pkg/auth"
	"github.com/spmb/backend/pkg/captcha"
)

// AuthService mendefinisikan interface untuk service autentikasi
type AuthService interface {
	// Register mendaftarkan user baru
	Register(ctx context.Context, req *models.RegisterRequest) (*models.AuthResponse, error)

	// Login melakukan login user
	Login(ctx context.Context, req *models.LoginRequest) (*models.AuthResponse, error)

	// VerifyOTP memverifikasi kode OTP user
	VerifyOTP(ctx context.Context, userID int, code string) error

	// ResendOTP mengirim ulang OTP ke user
	ResendOTP(ctx context.Context, userID int) error

	// ForgotPassword mengirim request reset password
	ForgotPassword(ctx context.Context, identifier string) error

	// VerifyResetToken memverifikasi token reset password
	VerifyResetToken(token string) error

	// ResetPassword me-reset password menggunakan token
	ResetPassword(ctx context.Context, token, newPassword string) error

	// ValidateToken memvalidasi JWT token
	ValidateToken(token string) (*auth.Claims, error)

	// Logout melakukan logout user
	Logout(ctx context.Context, userID int, token string) error

	// RefreshToken me-refresh token
	RefreshToken(token string) (string, int64, error)

	// GetUserByID mendapatkan user berdasarkan ID
	GetUserByID(ctx context.Context, userID int) (*models.User, error)

	// ChangePassword mengubah password user
	ChangePassword(ctx context.Context, userID int, req *models.ChangePasswordRequest) error

	// UpdateProfile mengupdate profil user
	UpdateProfile(ctx context.Context, userID int, req *models.UpdateProfileRequest) (*models.User, error)

	// DeleteAccount menghapus akun user berdasarkan userID
	DeleteAccount(ctx context.Context, userID int) error
}

// authServiceImpl adalah implementasi dari AuthService
type authServiceImpl struct {
	userRepo            repository.UserRepository
	jwtManager          *auth.JWTManager
	hasher              *auth.Argon2idParams
	pesertaRepo         repository.PesertaRepository
	notificationService NotificationService
	masterRepo          repository.MasterRepository
	captchaMgr          *captcha.CaptchaManager
}

// NewAuthService membuat AuthService baru
func NewAuthService(
	userRepo repository.UserRepository,
	jwtManager *auth.JWTManager,
	pesertaRepo repository.PesertaRepository,
	notificationService NotificationService,
	masterRepo repository.MasterRepository,
	captchaMgr *captcha.CaptchaManager,
) AuthService {
	return &authServiceImpl{
		userRepo:            userRepo,
		jwtManager:          jwtManager,
		hasher:              auth.DefaultParams,
		pesertaRepo:         pesertaRepo,
		notificationService: notificationService,
		masterRepo:          masterRepo,
		captchaMgr:          captchaMgr,
	}
}

// GenerateOTP mengenerate kode OTP numerik 6 digit
func (s *authServiceImpl) generateOTP() string {
	now := time.Now()
	// Gunakan kombinasi UnixNano untuk random angka
	// Karena ini simpel, pakai random dari time saja
	// Di sistem prod bisa pakai crypto/rand
	num := now.UnixNano() % 1000000
	return fmt.Sprintf("%06d", num)
}

func normalizeAccountVerificationStatus(user *models.User) string {
	if user == nil {
		return "pending"
	}
	status := strings.TrimSpace(strings.ToLower(user.AccountVerificationStatus))
	if status != "" {
		return status
	}
	if user.OTPVerified > 0 {
		return "verified"
	}
	return "pending"
}

// Register mendaftarkan user baru
func (s *authServiceImpl) Register(ctx context.Context, req *models.RegisterRequest) (*models.AuthResponse, error) {
	req.NIK = strings.TrimSpace(req.NIK)
	req.Email = strings.TrimSpace(req.Email)
	req.Phone = strings.TrimSpace(req.Phone)
	req.NamaLengkap = strings.TrimSpace(req.NamaLengkap)
	req.NamaPanggilan = strings.TrimSpace(req.NamaPanggilan)
	req.TempatLahir = strings.TrimSpace(req.TempatLahir)
	req.Jenjang = strings.TrimSpace(strings.ToUpper(req.Jenjang))
	if req.Alamat != nil {
		trimmedAlamat := strings.TrimSpace(*req.Alamat)
		req.Alamat = &trimmedAlamat
	}
	if req.AsalSekolah != nil {
		trimmedAsalSekolah := strings.TrimSpace(*req.AsalSekolah)
		req.AsalSekolah = &trimmedAsalSekolah
	}

	// Normalize Phone
	req.Phone = normalizePhoneNumber(req.Phone)

	if req.TempatLahir == "" {
		return nil, errors.New("tempat lahir harus diisi")
	}
	if req.IDAgama <= 0 {
		return nil, errors.New("agama harus dipilih")
	}
	if req.IDKelurahan == nil || *req.IDKelurahan <= 0 {
		return nil, errors.New("kelurahan domisili harus dipilih")
	}
	if req.Alamat == nil || strings.TrimSpace(*req.Alamat) == "" {
		return nil, errors.New("alamat lengkap harus diisi")
	}

	// 0. Check system settings
	settings, err := s.masterRepo.GetSystemSettings(ctx)
	if err == nil {
		if settings.MaintenanceMode {
			return nil, errors.New("sistem sedang dalam pemeliharaan, pendaftaran ditutup sementara")
		}
		if !settings.RegistrationOpen {
			return nil, errors.New("pendaftaran saat ini sedang ditutup")
		}

		// Check Captcha
		if settings.EnableCaptcha {
			if req.CaptchaID == "" || req.CaptchaAnswer == "" {
				return nil, errors.New("kode captcha harus diisi")
			}
			if s.captchaMgr == nil || !s.captchaMgr.Verify(req.CaptchaID, req.CaptchaAnswer, true) {
				return nil, errors.New("kode captcha tidak valid")
			}
		}
	}

	// 1. Validasi password strength
	if err := auth.ValidatePasswordStrength(req.Password); err != nil {
		return nil, fmt.Errorf("password lemah: %w", err)
	}

	// 2. Validasi NIK format (will be done after date parsing)
	// Moved to step 7.5

	// 2.5 Clean up potential orphaned users dari gagal registrasi sebelumnya
	cleanupOrphan := func(identifier string) {
		user, err := s.userRepo.FindByIdentifier(ctx, identifier)
		if err == nil && user != nil && user.OTPVerified == 0 {
			_, errPeserta := s.pesertaRepo.FindByIDPS(ctx, int(user.ID))
			if errPeserta != nil { // jika tidak ditemukan peserta (yatim)
				s.userRepo.HardDelete(ctx, int(user.ID))
			}
		}
	}
	cleanupOrphan(req.NIK)
	if req.Email != "" {
		cleanupOrphan(req.Email)
	}
	if req.Phone != "" {
		cleanupOrphan(req.Phone)
	}

	// 3. Cek apakah NIK sudah terdaftar
	exists, err := s.userRepo.IsNIKExists(ctx, req.NIK)
	if err != nil {
		return nil, fmt.Errorf("gagal cek NIK: %w", err)
	}
	if exists {
		return nil, errors.New("NIK sudah terdaftar")
	}

	// 4. Cek email (karena wajib, tidak perlu cek nol/kosong nil jika menggunakan validation)
	if req.Email != "" {
		emailExists, err := s.userRepo.IsEmailExists(ctx, req.Email)
		if err != nil {
			return nil, fmt.Errorf("gagal cek email: %w", err)
		}
		if emailExists {
			return nil, errors.New("email sudah terdaftar dengan akun lain")
		}
	}

	// 4.1 Cek nomor HP
	if req.Phone != "" {
		phoneExists, err := s.userRepo.IsPhoneExists(ctx, req.Phone)
		if err != nil {
			return nil, fmt.Errorf("gagal cek nomor HP: %w", err)
		}
		if phoneExists {
			return nil, errors.New("nomor HP sudah terdaftar dengan akun lain")
		}
	}

	// 5. Hash password dengan Argon2id
	hashedPassword, err := auth.HashPassword(req.Password)
	if err != nil {
		return nil, fmt.Errorf("gagal hash password: %w", err)
	}

	// 6. Parse tanggal lahir untuk validasi umur
	tanggalLahir, err := time.Parse("2006-01-02", req.TanggalLahir)
	if err != nil {
		return nil, fmt.Errorf("format tanggal lahir tidak valid: %w", err)
	}

	// 7. Validasi umur
	overrideAllowed := false
	if req.AgeOverride && strings.Contains(strings.ToLower(req.Platform), "admin") {
		overrideAllowed = true
	}
	ageSpecialCase, err := s.pesertaRepo.EvaluateAge(ctx, tanggalLahir, req.Jenjang, overrideAllowed)
	if err != nil {
		return nil, fmt.Errorf("umur tidak sesuai jenjang: %w", err)
	}

	// 7.5 Validasi NIK vs Tanggal Lahir (Poin 3)
	if err := s.pesertaRepo.ValidateNIK(req.NIK, req.Jenjang, &tanggalLahir); err != nil {
		return nil, fmt.Errorf("NIK tidak valid: %w", err)
	}

	// 7.6 Detect Gender from NIK (Poin 4)
	detectedGender := repository.ExtractGenderFromNIK(req.NIK)
	selectedGender := detectedGender
	if strings.TrimSpace(req.JenisKelamin) != "" {
		req.JenisKelamin = strings.ToUpper(strings.TrimSpace(req.JenisKelamin))
		if req.JenisKelamin != "L" && req.JenisKelamin != "P" {
			return nil, errors.New("jenis kelamin tidak valid")
		}
		if req.JenisKelamin != detectedGender {
			return nil, errors.New("jenis kelamin tidak sesuai dengan NIK")
		}
		selectedGender = req.JenisKelamin
	}

	// 7.7 Validasi NISN berdasarkan Jenjang
	// SMP: NISN wajib, SD: NISN optional
	if req.Jenjang == "SMP" {
		if req.NISN == nil || strings.TrimSpace(*req.NISN) == "" {
			return nil, errors.New("NISN wajib diisi untuk pendaftar SMP")
		}
	}

	// 8. Generate no pendaftaran
	noPendaftaran := s.generateNoPendaftaran(req.Jenjang)

	completeDataDiri := 0
	if strings.TrimSpace(req.TempatLahir) != "" &&
		selectedGender != "" &&
		req.IDAgama > 0 &&
		req.IDKelurahan != nil &&
		*req.IDKelurahan > 0 &&
		req.Alamat != nil &&
		strings.TrimSpace(*req.Alamat) != "" {
		completeDataDiri = 1
	}

	// 9. Buat user dengan status verifikasi internal.
	user := &models.User{
		NIK:                       req.NIK,
		Email:                     &req.Email,
		Phone:                     &req.Phone,
		Password:                  hashedPassword,
		Jenjang:                   req.Jenjang,
		IPAddress:                 &req.IPAddress,
		Active:                    1,
		OTPVerified:               0,
		AccountVerificationStatus: "pending",
	}

	// 11. Create user di database
	err = s.userRepo.Create(ctx, user)
	if err != nil {
		return nil, fmt.Errorf("gagal create user: %w", err)
	}

	// 11.5 Auto-verify jika fitur auto_verify_account aktif di settings
	if settings != nil && settings.AutoVerifyAccount {
		userID := user.ID
		go func() {
			time.Sleep(2 * time.Second)
			bgCtx := context.Background()
			_ = s.userRepo.UpdateOTPVerified(bgCtx, int(userID))
		}()
	}

	// 12. Buat peserta SPMB
	peserta := &models.Peserta{
		IDPS:              int32(int(user.ID)),
		NoPendaftaran:     noPendaftaran,
		NIK:               req.NIK,
		NISN:              req.NISN,
		NamaLengkap:       req.NamaLengkap,
		NamaPanggilan:     req.NamaPanggilan,
		TempatLahir:       strings.TrimSpace(req.TempatLahir),
		TanggalLahir:      tanggalLahir, // Set tanggal lahir yang sudah diparse
		JenisKelamin:      selectedGender,
		IDAgama:           req.IDAgama,
		IDKelurahan:       req.IDKelurahan,
		Lat:               req.Lat,
		Long:              req.Long,
		Alamat:            req.Alamat,
		AsalSekolah:       req.AsalSekolah,
		CompleteDataDiri:  completeDataDiri,
		CompletePerwalian: 0,
		CompleteBerkas:    0,
		SelfKonfirmation:  0,
		StatusBerkas:      "PENDING",
		AgeSpecialCase:    map[bool]int{true: 1, false: 0}[ageSpecialCase],
		GenderConfirm:     req.GenderConfirm,
	}
	// Note: Jenjang disimpan di User table, bukan di Peserta table

	err = s.pesertaRepo.Create(ctx, peserta)
	if err != nil {
		// ROLLBACK: Hapus user jika gagal membuat peserta untuk mencegah data yatim
		s.userRepo.HardDelete(ctx, int(user.ID))
		return nil, fmt.Errorf("gagal create peserta: %w", err)
	}

	// 13. Send registration summary only. Account verification is now handled in-app by admin.
	if s.notificationService != nil {
		go func() {
			ctx := context.Background()

			var targets []string
			if req.Phone != "" {
				targets = append(targets, req.Phone)
			}
			if req.Email != "" {
				targets = append(targets, req.Email)
			}

			if len(targets) > 0 {
				for _, target := range targets {
					_ = s.notificationService.SendRegistrationSummary(
						ctx,
						target,
						req.NamaLengkap,
						req.NIK,
						req.Password,
						req.Jenjang,
						nil,
					)
				}
				_ = s.notificationService.BroadcastNotification(
					ctx,
					"Registrasi SPMB Diterima",
					fmt.Sprintf("Halo %s,\n\nRegistrasi akun SPMB Anda berhasil diterima. Akun saat ini berstatus *menunggu verifikasi admin* di dalam aplikasi. Silakan login untuk memantau status verifikasi akun Anda.", req.NamaLengkap),
					targets,
				)
			}
		}()
	}

	// 14. Generate JWT token
	emailStr := ""
	if req.Email != "" {
		emailStr = req.Email
	}
	token, expiresAt, err := s.jwtManager.GenerateToken(int(user.ID), user.NIK, user.Jenjang, emailStr)
	if err != nil {
		return nil, fmt.Errorf("gagal generate token: %w", err)
	}

	// 15. Return response
	return &models.AuthResponse{
		Token:                     token,
		Expires:                   expiresAt,
		User:                      *user,
		Message:                   "Registrasi berhasil. Akun menunggu verifikasi admin.",
		OTPVerified:               false,
		AccountVerificationStatus: "pending",
		AccountVerificationReason: nil,
	}, nil
}

// VerifyOTP memverifikasi kode OTP user
func (s *authServiceImpl) VerifyOTP(ctx context.Context, userID int, code string) error {
	// 1. Validasi OTP via repository
	valid, err := s.userRepo.VerifyOTP(ctx, userID, code)
	if err != nil {
		return fmt.Errorf("gagal verifikasi OTP: %w", err)
	}

	if !valid {
		return errors.New("kode OTP tidak valid atau sudah kadaluarsa")
	}

	// 2. Set user as verified
	err = s.userRepo.UpdateOTPVerified(ctx, userID)
	if err != nil {
		return fmt.Errorf("gagal mengupdate status verifikasi: %w", err)
	}

	// 3. Kirim notifikasi welcome setelah OTP sukses
	go func() {
		ctxBg := context.Background()
		user, errUser := s.userRepo.FindByID(ctxBg, userID)
		peserta, errPeserta := s.pesertaRepo.FindByIDPS(ctxBg, userID)
		if errUser == nil && errPeserta == nil && s.notificationService != nil && user.Phone != nil {
			parentDetails := make(map[string]string)
			if peserta.NoHPAyah != nil {
				parentDetails["no_hp_ayah"] = *peserta.NoHPAyah
			}
			if peserta.NoHPIbu != nil {
				parentDetails["no_hp_ibu"] = *peserta.NoHPIbu
			}

			_ = s.notificationService.SendWelcomeMessage(
				ctxBg,
				*user.Phone,
				peserta.NamaLengkap,
				peserta.NoPendaftaran,
				parentDetails,
			)
		}
	}()

	return nil
}

// ResendOTP mengirim ulang OTP
func (s *authServiceImpl) ResendOTP(ctx context.Context, userID int) error {
	// 1. Get user data
	user, err := s.userRepo.FindByID(ctx, userID)
	if err != nil {
		return fmt.Errorf("user tidak ditemukan: %w", err)
	}

	// 2. Jangan kirim OTP jika sudah verified
	if normalizeAccountVerificationStatus(user) == "verified" {
		return errors.New("akun Anda sudah terverifikasi")
	}

	var targets []string
	if user.Phone != nil && *user.Phone != "" {
		targets = append(targets, *user.Phone)
	}
	if user.Email != nil && *user.Email != "" {
		targets = append(targets, *user.Email)
	}

	if len(targets) == 0 {
		return errors.New("nomor HP dan email tidak ditemukan, hubungi admin")
	}

	// 3. Generate new OTP and expiry. This path is deprecated and retained only as fallback.
	otpCode := s.generateOTP()
	expiresAt := time.Now().Add(5 * time.Minute)

	// 4. Save to DB
	err = s.userRepo.SaveOTP(ctx, userID, otpCode, expiresAt)
	if err != nil {
		return fmt.Errorf("gagal menyimpan OTP baru: %w", err)
	}

	// 5. Build and send notification async
	if s.notificationService != nil {
		peserta, _ := s.pesertaRepo.FindByIDPS(ctx, userID)
		nama := "Peserta"
		if peserta != nil {
			nama = peserta.NamaLengkap
		}

		go func() {
			ctxBg := context.Background()
			_ = s.notificationService.BroadcastNotification(
				ctxBg,
				"Kirim Ulang OTP SPMB",
				fmt.Sprintf("Halo %s,\n\nBerikut adalah kode OTP baru Anda:\n\n*Kode OTP: %s*\n\nKode ini akan kadaluarsa dalam 5 menit.", nama, otpCode),
				targets,
			)
		}()
	}

	return nil
}

// ForgotPassword memproses request lupa password
func (s *authServiceImpl) ForgotPassword(ctx context.Context, identifier string) error {
	// 1. Temukan user berdasarkan identifier (bisa NIK, email, atau phone)
	user, err := s.userRepo.FindByIdentifier(ctx, identifier)
	if err != nil {
		// Untuk security jangan beritahu error spesifik jika tak ditemukan,
		// tapi dalam praktek dev ini kita kasih exception dkk / biarkan fail.
		return fmt.Errorf("user tidak ditemukan, mohon periksa kembali input Anda")
	}

	// 2. Generate dummy reset token (hanya untuk implementasi basic sekarang ini
	// Sebaiknya reset_token ini disimpan di database, namun untuk kebutuhan ini kita push JWT token 1 jam saja)
	emailStr := ""
	if user.Email != nil {
		emailStr = *user.Email
	}
	resetToken, _, err := s.jwtManager.GenerateToken(int(user.ID), user.NIK, user.Jenjang, emailStr)
	if err != nil {
		return fmt.Errorf("gagal generate token reset password")
	}

	// 3. Setup reset link (Arahkan ke frontend)
	frontendUrl := os.Getenv("FRONTEND_URL")
	if frontendUrl == "" {
		frontendUrl = "https://spmb-batam.id"
	}
	resetLink := fmt.Sprintf("%s/auth/reset-password/%s", frontendUrl, resetToken)

	// 4. Kirim notifikasi async via email & wa
	if s.notificationService != nil {
		go func() {
			ctxBg := context.Background()
			var targets []string
			if user.Phone != nil && *user.Phone != "" {
				targets = append(targets, *user.Phone)
			}
			if user.Email != nil && *user.Email != "" {
				targets = append(targets, *user.Email)
			}

			if len(targets) > 0 {
				_ = s.notificationService.BroadcastNotification(
					ctxBg,
					"Lupa Password SPMB",
					fmt.Sprintf("Halo,\n\nKami menerima permintaan untuk mereset password akun SPMB Anda. Silahkan klik/copy link berikut ke browser untuk mengganti password Anda:\n\n%s\n\nLink ini hanya berlaku 1 jam. Jika Anda tidak merasa memintanya, abaikan pesan ini.", resetLink),
					targets,
				)
			}
		}()
	}

	return nil
}

// VerifyResetToken memverifikasi apakah token reset valid
func (s *authServiceImpl) VerifyResetToken(token string) error {
	_, err := s.jwtManager.ValidateToken(token)
	if err != nil {
		return fmt.Errorf("token reset password tidak valid atau sudah kadaluarsa")
	}
	return nil
}

// ResetPassword mereset password user berdasarkan token
func (s *authServiceImpl) ResetPassword(ctx context.Context, token, newPassword string) error {
	// 1. Validasi token
	claims, err := s.jwtManager.ValidateToken(token)
	if err != nil {
		return fmt.Errorf("token tidak valid atau sudah kadaluarsa")
	}

	// 2. Hash password baru
	hashedPassword, err := auth.HashPassword(newPassword)
	if err != nil {
		return fmt.Errorf("gagal memproses password: %w", err)
	}

	// 3. Update password di database
	err = s.userRepo.UpdatePassword(ctx, claims.UserID, hashedPassword)
	if err != nil {
		return fmt.Errorf("gagal mereset password di database: %w", err)
	}

	return nil
}

// Login melakukan login user
func (s *authServiceImpl) Login(ctx context.Context, req *models.LoginRequest) (*models.AuthResponse, error) {
	// 0. Check system settings
	settings, err := s.masterRepo.GetSystemSettings(ctx)
	if err == nil {
		if settings.MaintenanceMode {
			return nil, errors.New("sistem sedang dalam pemeliharaan, login ditutup sementara")
		}

		// Check Captcha
		if settings.EnableCaptcha {
			if req.CaptchaID == "" || req.CaptchaAnswer == "" {
				return nil, errors.New("kode captcha harus diisi")
			}
			if s.captchaMgr == nil || !s.captchaMgr.Verify(req.CaptchaID, req.CaptchaAnswer, true) {
				return nil, errors.New("kode captcha tidak valid")
			}
		}
	}

	// 1. Cari user berdasarkan NIK
	user, err := s.userRepo.FindByNIK(ctx, req.NIK)
	if err != nil {
		return nil, errors.New("NIK atau password salah")
	}

	// 2. Cek apakah user aktif
	if user.Active != 1 {
		return nil, errors.New("akun tidak aktif")
	}

	verificationStatus := normalizeAccountVerificationStatus(user)
	if verificationStatus == "rejected" {
		if user.AccountVerificationReason != nil && *user.AccountVerificationReason != "" {
			return nil, fmt.Errorf("akun ditolak: %s", *user.AccountVerificationReason)
		}
		return nil, errors.New("akun ditolak. Hubungi admin untuk informasi lebih lanjut")
	}

	// 3. Verifikasi password
	valid, err := auth.VerifyPassword(req.Password, user.Password)
	if err != nil {
		return nil, fmt.Errorf("gagal verifikasi password: %w", err)
	}
	if !valid {
		return nil, errors.New("NIK atau password salah")
	}

	// 4. Update last login
	err = s.userRepo.UpdateLastLogin(ctx, int(user.ID), req.DeviceID)
	if err != nil {
		return nil, fmt.Errorf("gagal update last login: %w", err)
	}

	// 5. Generate JWT token
	emailStr := ""
	if user.Email != nil {
		emailStr = *user.Email
	}
	token, expiresAt, err := s.jwtManager.GenerateToken(int(user.ID), user.NIK, user.Jenjang, emailStr)
	if err != nil {
		return nil, fmt.Errorf("gagal generate token: %w", err)
	}

	// 6. Return response
	return &models.AuthResponse{
		Token:                     token,
		Expires:                   expiresAt,
		User:                      *user,
		Message:                   "Login berhasil",
		OTPVerified:               verificationStatus == "verified",
		AccountVerificationStatus: verificationStatus,
		AccountVerificationReason: user.AccountVerificationReason,
	}, nil
}

// ValidateToken memvalidasi JWT token
func (s *authServiceImpl) ValidateToken(token string) (*auth.Claims, error) {
	return s.jwtManager.ValidateToken(token)
}

// Logout melakukan logout user
func (s *authServiceImpl) Logout(ctx context.Context, userID int, token string) error {
	// Implementasi: Tambahkan token ke blacklist di Redis
	// Untuk saat ini, logout hanya menghapus token di client side
	// Token akan expire secara otomatis setelah waktu expiry

	return nil
}

// RefreshToken me-refresh token
func (s *authServiceImpl) RefreshToken(token string) (string, int64, error) {
	return s.jwtManager.RefreshToken(token)
}

// GetUserByID mendapatkan user berdasarkan ID
func (s *authServiceImpl) GetUserByID(ctx context.Context, userID int) (*models.User, error) {
	user, err := s.userRepo.FindByID(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("user tidak ditemukan: %w", err)
	}
	return user, nil
}

// Helper function: Generate nomor pendaftaran
func (s *authServiceImpl) generateNoPendaftaran(jenjang string) string {
	// Format: SPMB-YYYY-JENJANG-Random
	// Contoh: SPMB-2025-SD-123456
	now := time.Now()
	year := now.Year()
	randomNum := now.UnixNano() % 1000000

	return fmt.Sprintf("SPMB-%d-%s-%06d", year, jenjang, randomNum)
}

// HashPassword meng-hash password (exposed untuk penggunaan lain jika needed)
func (s *authServiceImpl) HashPassword(password string) (string, error) {
	return auth.HashPassword(password)
}

// VerifyPassword memverifikasi password (exposed untuk penggunaan lain jika needed)
func (s *authServiceImpl) VerifyPassword(password, hash string) (bool, error) {
	return auth.VerifyPassword(password, hash)
}

// ChangePassword mengubah password user
func (s *authServiceImpl) ChangePassword(ctx context.Context, userID int, req *models.ChangePasswordRequest) error {
	// 1. Get user
	user, err := s.userRepo.FindByID(ctx, userID)
	if err != nil {
		return fmt.Errorf("user tidak ditemukan: %w", err)
	}

	// 2. Verify current password
	valid, err := s.VerifyPassword(req.CurrentPassword, user.Password)
	if err != nil {
		return fmt.Errorf("gagal verifikasi password: %w", err)
	}
	if !valid {
		return errors.New("password saat ini salah")
	}

	// 3. Hash new password
	hashedPassword, err := s.HashPassword(req.NewPassword)
	if err != nil {
		return fmt.Errorf("gagal hash password baru: %w", err)
	}

	// 4. Update password
	// user.Password = hashedPassword // No need to update in struct unless returning it
	err = s.userRepo.UpdatePassword(ctx, userID, hashedPassword)
	if err != nil {
		return fmt.Errorf("gagal update password: %w", err)
	}

	return nil
}

// UpdateProfile mengupdate profil user
func (s *authServiceImpl) UpdateProfile(ctx context.Context, userID int, req *models.UpdateProfileRequest) (*models.User, error) {
	// 1. Get current user
	user, err := s.userRepo.FindByID(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("user tidak ditemukan: %w", err)
	}

	// 2. Validate email uniqueness if changed
	if req.Email != nil && *req.Email != "" && (user.Email == nil || *user.Email != *req.Email) {
		exists, err := s.userRepo.IsEmailExists(ctx, *req.Email)
		if err != nil {
			return nil, err
		}
		if exists {
			return nil, errors.New("email sudah terdaftar dengan akun lain")
		}
		user.Email = req.Email
	}

	// 3. Validate phone uniqueness if changed
	if req.Phone != nil && *req.Phone != "" {
		normalizedPhone := normalizePhoneNumber(*req.Phone)
		req.Phone = &normalizedPhone

		if user.Phone == nil || *user.Phone != *req.Phone {
			exists, err := s.userRepo.IsPhoneExists(ctx, *req.Phone)
			if err != nil {
				return nil, err
			}
			if exists {
				return nil, errors.New("nomor HP sudah terdaftar dengan akun lain")
			}
			user.Phone = req.Phone
		}
	}

	// 4. Save updates
	err = s.userRepo.Update(ctx, user)
	if err != nil {
		return nil, fmt.Errorf("gagal update profile: %w", err)
	}

	return user, nil
}

// DeleteAccount menghapus akun dan data peserta terkait
func (s *authServiceImpl) DeleteAccount(ctx context.Context, userID int) error {
	// Optional: Hapus peserta secara permanen
	if s.pesertaRepo != nil {
		_ = s.pesertaRepo.HardDeleteByIDPS(ctx, userID)
	}

	err := s.userRepo.Delete(ctx, userID)
	if err != nil {
		return fmt.Errorf("gagal menghapus akun: %w", err)
	}
	return nil
}
