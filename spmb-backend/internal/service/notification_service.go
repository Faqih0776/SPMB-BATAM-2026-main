package service

import (
	"context"
	"fmt"
	"log"
	"os"
	"strings"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/pkg/email"
	"github.com/spmb/backend/pkg/whatsapp"
	"gorm.io/gorm"
)

// NotificationService mendefinisikan interface untuk notifikasi
type NotificationService interface {
	// SendRegistrationNotification kirim notifikasi setelah registrasi
	SendRegistrationNotification(ctx context.Context, nomorHP string, nama, noPendaftaran, jenjang string, parentDetails map[string]string) error

	// SendWelcomeMessage kirim pesan selamat datang
	SendWelcomeMessage(ctx context.Context, nomorHP string, nama, noPendaftaran string, parentDetails map[string]string) error

	// SendRegistrationSummary kirim ringkasan pendaftaran (termasuk password)
	SendRegistrationSummary(ctx context.Context, target, nama, nik, password, jenjang string, parentDetails map[string]string) error

	// SendRegistrationProgressNotification kirim progress isi data
	SendRegistrationProgressNotification(ctx context.Context, emailAddress, nomorHP, nama, username, stepCompleted, missingSteps, pdfLink string, pdfData []byte, pdfName string, parentDetails map[string]string) error

	// SendStatusUpdateNotification kirim notifikasi update status
	SendStatusUpdateNotification(ctx context.Context, nomorHP string, nama, status, keterangan string, parentDetails map[string]string) error

	// SendEmailVerification kirim email verifikasi
	SendEmailVerification(ctx context.Context, email string, nama, verificationCode string) error

	// SendPasswordReset kirim email reset password
	SendPasswordReset(ctx context.Context, email string, nama, resetLink string) error

	// BroadcastNotification kirim notifikasi broadcast
	BroadcastNotification(ctx context.Context, title, message string, targets []string) error

	// SendSimpleWhatsApp kirim pesan WA bebas (untuk orang tua/wali)
	SendSimpleWhatsApp(ctx context.Context, nomorHP string, message string, parentDetails map[string]string) error

	// CreateAppNotification simpan notifikasi ke database (internal app)
	CreateAppNotification(ctx context.Context, userID int, title, content, notifType string) error

	// ProcessQueue processes pending queued notifications progressively
	ProcessQueue(ctx context.Context) error
}

// notificationServiceImpl adalah implementasi NotificationService
type notificationServiceImpl struct {
	waClient    *whatsapp.WhatsAppClient
	emailClient *email.EmailClient
	db          *gorm.DB
}

// NewNotificationService membuat NotificationService baru
func NewNotificationService(
	waClient *whatsapp.WhatsAppClient,
	emailClient *email.EmailClient,
	db *gorm.DB,
) NotificationService {
	return &notificationServiceImpl{
		waClient:    waClient,
		emailClient: emailClient,
		db:          db,
	}
}

// SendRegistrationNotification mengirim notifikasi setelah registrasi
func (s *notificationServiceImpl) SendRegistrationNotification(
	ctx context.Context,
	nomorHP string,
	nama string,
	noPendaftaran string,
	jenjang string,
	parentDetails map[string]string,
) error {
	// Kirim WhatsApp
	if s.waClient != nil && s.waClient.IsConnected() {
		_ = s.waClient.SendRegistrationNotification(ctx, nomorHP, nama, noPendaftaran, jenjang)

		// Kirim ke orang tua jika ada
		if parentDetails != nil {
			if hpAyah, ok := parentDetails["no_hp_ayah"]; ok && hpAyah != "" && isValidPhoneNumber(hpAyah) && hpAyah != nomorHP {
				_ = s.waClient.SendRegistrationNotification(ctx, hpAyah, nama, noPendaftaran, jenjang)
			}
			if hpIbu, ok := parentDetails["no_hp_ibu"]; ok && hpIbu != "" && isValidPhoneNumber(hpIbu) && hpIbu != nomorHP {
				_ = s.waClient.SendRegistrationNotification(ctx, hpIbu, nama, noPendaftaran, jenjang)
			}
		}
		return nil
	}

	// Kirim email sebagai fallback atau tambahan
	if s.emailClient != nil {
		err := s.emailClient.SendRegistrationEmail(
			[]string{nomorHP}, // Asumsi nomorHP juga email
			nama,
			noPendaftaran,
			jenjang,
		)
		if err != nil {
			log.Printf("⚠️  Gagal kirim email: %v", err)
		}
	}

	return nil
}

// SendWelcomeMessage kirim pesan selamat datang
func (s *notificationServiceImpl) SendWelcomeMessage(
	ctx context.Context,
	nomorHP string,
	nama string,
	noPendaftaran string,
	parentDetails map[string]string,
) error {
	// Kirim WhatsApp
	if s.waClient != nil && s.waClient.IsConnected() {
		_ = s.waClient.SendWelcomeMessage(ctx, nomorHP, nama, noPendaftaran)

		// Kirim ke orang tua jika ada
		if parentDetails != nil {
			if hpAyah, ok := parentDetails["no_hp_ayah"]; ok && hpAyah != "" && isValidPhoneNumber(hpAyah) && hpAyah != nomorHP {
				_ = s.waClient.SendWelcomeMessage(ctx, hpAyah, nama, noPendaftaran)
			}
			if hpIbu, ok := parentDetails["no_hp_ibu"]; ok && hpIbu != "" && isValidPhoneNumber(hpIbu) && hpIbu != nomorHP {
				_ = s.waClient.SendWelcomeMessage(ctx, hpIbu, nama, noPendaftaran)
			}
		}
		return nil
	}

	return nil
}

// SendRegistrationSummary kirim ringkasan pendaftaran (termasuk password)
func (s *notificationServiceImpl) SendRegistrationSummary(
	ctx context.Context,
	target string,
	nama string,
	nik string,
	password string,
	jenjang string,
	parentDetails map[string]string,
) error {
	msg := fmt.Sprintf(
		"📝 *RINGKASAN PENDAFTARAN SPMB*\n\n"+
			"Halo *%s*,\n\n"+
			"Terima kasih telah melakukan registrasi awal di SPMB Kota Batam untuk jenjang *%s*.\n\n"+
			"Berikut adalah data akun Anda:\n"+
			"• *NIK (Username)*: `%s`\n"+
			"• *Password*: `%s`\n\n"+
			"Mohon simpan data ini dengan baik. Silakan lanjutkan proses pendaftaran dan verifikasi.\n\n"+
			"Salam,\n*Panitia SPMB*",
		nama, jenjang, nik, password,
	)

	// Kirim via WhatsApp
	if s.waClient != nil && s.waClient.IsConnected() && isValidPhoneNumber(target) {
		_ = s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
			Number:  target,
			Message: msg,
		})

		// Kirim ke orang tua jika ada
		if parentDetails != nil {
			if hpAyah, ok := parentDetails["no_hp_ayah"]; ok && hpAyah != "" && isValidPhoneNumber(hpAyah) && hpAyah != target {
				_ = s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
					Number:  hpAyah,
					Message: msg,
				})
			}
			if hpIbu, ok := parentDetails["no_hp_ibu"]; ok && hpIbu != "" && isValidPhoneNumber(hpIbu) && hpIbu != target {
				_ = s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
					Number:  hpIbu,
					Message: msg,
				})
			}
		}
	}

	// Kirim juga via Email jika formatnya email
	if s.emailClient != nil && isValidEmail(target) {
		_ = s.emailClient.SendEmail(
			[]string{target},
			"Ringkasan Pendaftaran SPMB",
			msg,
			false,
		)
	}

	return nil
}

// SendStatusUpdateNotification kirim notifikasi update status
func (s *notificationServiceImpl) SendStatusUpdateNotification(
	ctx context.Context,
	nomorHP string,
	nama string,
	status string,
	keterangan string,
	parentDetails map[string]string,
) error {
	// Kirim WhatsApp
	if s.waClient != nil && s.waClient.IsConnected() {
		_ = s.waClient.SendStatusUpdateNotification(ctx, nomorHP, nama, status, keterangan)

		// Kirim ke orang tua jika ada
		if parentDetails != nil {
			if hpAyah, ok := parentDetails["no_hp_ayah"]; ok && hpAyah != "" && isValidPhoneNumber(hpAyah) && hpAyah != nomorHP {
				_ = s.waClient.SendStatusUpdateNotification(ctx, hpAyah, nama, status, keterangan)
			}
			if hpIbu, ok := parentDetails["no_hp_ibu"]; ok && hpIbu != "" && isValidPhoneNumber(hpIbu) && hpIbu != nomorHP {
				_ = s.waClient.SendStatusUpdateNotification(ctx, hpIbu, nama, status, keterangan)
			}
		}
	}

	// Kirim email untuk dokumentasi
	if s.emailClient != nil {
		err := s.emailClient.SendStatusUpdateEmail(
			[]string{nomorHP}, // Asumsi nomorHP juga email
			nama,
			"", // noPendaftaran (bisa diambil dari user jika perlu)
			status,
			keterangan,
		)
		if err != nil {
			log.Printf("⚠️  Gagal kirim email status: %v", err)
		}
	}

	return nil
}

// SendRegistrationProgressNotification kirim progress isi data
func (s *notificationServiceImpl) SendRegistrationProgressNotification(
	ctx context.Context,
	emailAddress string,
	nomorHP string,
	nama string,
	username string, // usually NIK
	stepCompleted string,
	missingSteps string,
	pdfLink string,
	pdfData []byte,
	pdfName string,
	parentDetails map[string]string,
) error {
	var waBody string
	var htmlBody string

	appURL := os.Getenv("FRONTEND_URL")
	if appURL == "" {
		appURL = os.Getenv("APP_URL")
		if appURL == "" {
			appURL = "https://spmb.batam.go.id"
		}
	}

	dashboardURL := appURL + "/dashboard"

	// Helper: format optional field, show dash if empty
	fieldOrDash := func(s string) string {
		if strings.TrimSpace(s) == "" {
			return "_(belum diisi)_"
		}
		return s
	}

	// Prepare parent details blocks for WA and HTML
	parentWA := ""
	parentHTML := ""
	if parentDetails != nil {
		ayahNama := parentDetails["nama_ayah"]
		ibuNama := parentDetails["nama_ibu"]

		if ayahNama != "" || parentDetails["nik_ayah"] != "" || parentDetails["no_hp_ayah"] != "" {
			parentWA += "\n👨 *Data Ayah:*\n"
			parentWA += fmt.Sprintf("• Nama : %s\n", fieldOrDash(ayahNama))
			if parentDetails["nik_ayah"] != "" {
				parentWA += fmt.Sprintf("• NIK  : %s\n", parentDetails["nik_ayah"])
			}
			if parentDetails["no_hp_ayah"] != "" {
				parentWA += fmt.Sprintf("• WA   : %s\n", parentDetails["no_hp_ayah"])
			}

			// HTML Ayah
			parentHTML += `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:12px 0 0 0">`
			parentHTML += `<p style="margin:0 0 4px;font-size:13px;color:#1e293b;font-weight:bold">👨 Data Ayah:</p>`
			parentHTML += fmt.Sprintf(`<p style="margin:0;font-size:12px;color:#64748b">Nama: %s<br/>NIK: %s<br/>WA: %s</p></div>`,
				fieldOrDash(ayahNama), parentDetails["nik_ayah"], parentDetails["no_hp_ayah"])
		}

		if ibuNama != "" || parentDetails["nik_ibu"] != "" || parentDetails["no_hp_ibu"] != "" {
			parentWA += "\n👩 *Data Ibu:*\n"
			parentWA += fmt.Sprintf("• Nama : %s\n", fieldOrDash(ibuNama))
			if parentDetails["nik_ibu"] != "" {
				parentWA += fmt.Sprintf("• NIK  : %s\n", parentDetails["nik_ibu"])
			}
			if parentDetails["no_hp_ibu"] != "" {
				parentWA += fmt.Sprintf("• WA   : %s\n", parentDetails["no_hp_ibu"])
			}

			// HTML Ibu
			parentHTML += `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:12px 0 16px 0">`
			parentHTML += `<p style="margin:0 0 4px;font-size:13px;color:#1e293b;font-weight:bold">👩 Data Ibu:</p>`
			parentHTML += fmt.Sprintf(`<p style="margin:0;font-size:12px;color:#64748b">Nama: %s<br/>NIK: %s<br/>WA: %s</p></div>`,
				fieldOrDash(ibuNama), parentDetails["nik_ibu"], parentDetails["no_hp_ibu"])
		}
	}

	if missingSteps == "" {
		// Semua lengkap
		waBody = fmt.Sprintf(
			"✅ *PENDAFTARAN SPMB LENGKAP!*\n\n"+
				"Halo *%s*,\n\n"+
				"Selamat! Anda telah berhasil menyelesaikan semua tahapan pendaftaran:\n"+
				"✨ *%s*\n\n"+
				"📋 *Detail Akun:*\n"+
				"• NIK/Username: `%s`\n%s\n"+
				"Tim kami akan segera memverifikasi berkas Anda. Silakan pantau progres secara berkala.\n\n"+
				"📄 *Bukti pendaftaran terlampir di bawah.*\n\n"+
				"Salam hangat,\n*Panitia SPMB*",
			nama, stepCompleted, username, parentWA,
		)
		htmlBody = fmt.Sprintf(
			`<html><body style="font-family:sans-serif;color:#1a1a1a;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
<div style="background:linear-gradient(135deg,#2563eb,#1d4ed8);padding:24px;text-align:center">
<h1 style="color:white;margin:0;font-size:22px">🎉 Pendaftaran SPMB Lengkap!</h1></div>
<div style="padding:24px">
<p>Halo <b>%s</b>,</p>
<p>Selamat! Anda telah berhasil menyelesaikan <b>%s</b>.</p>
<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:16px 0">
<p style="margin:0;color:#166534"><b>✅ Semua tahapan pendaftaran telah lengkap.</b><br/>Tim kami akan segera memverifikasi berkas Anda.</p>
</div>
<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:16px 0 0 0">
<p style="margin:0;font-size:12px;color:#64748b">NIK/Username: <b>%s</b></p></div>
%s
<p>Bukti pendaftaran terlampir pada email ini.</p>
<p style="color:#64748b;font-size:13px">Salam,<br/><b>Tim SPMB</b></p>
</div></body></html>`, nama, stepCompleted, username, parentHTML)
	} else {
		// Masih ada yang belum lengkap
		waBody = fmt.Sprintf(
			"ℹ️ *PEMBARUAN PENDAFTARAN SPMB*\n\n"+
				"Halo *%s*,\n\n"+
				"Terima kasih, Anda baru saja menyelesaikan langkah:\n"+
				"✅ *%s*\n\n"+
				"📋 *Data Akun:*\n"+
				"• NIK/Username: `%s`\n%s",
			nama, stepCompleted, username, parentWA,
		)

		waBody += fmt.Sprintf(
			"\n⚠️ *Tahapan yang belum selesai:*\n%s\n\n"+
				"🔗 *Lanjutkan pendaftaran di sini:*\n"+
				"%s\n\n"+
				"Terima kasih!\n*Panitia SPMB*",
			missingSteps, dashboardURL,
		)

		formattedMissing := strings.ReplaceAll(missingSteps, "\n", "<br/>")
		htmlBody = fmt.Sprintf(
			`<html><body style="font-family:sans-serif;color:#1a1a1a;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
<div style="background:linear-gradient(135deg,#2563eb,#1d4ed8);padding:24px;text-align:center">
<h1 style="color:white;margin:0;font-size:20px">ℹ️ Pembaruan Pendaftaran SPMB</h1></div>
<div style="padding:24px">
<p>Halo <b>%s</b>,</p>
<p>Tahap yang baru selesai: <b>%s</b></p>
<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:16px 0 0 0">
<p style="margin:0;font-size:12px;color:#64748b">NIK/Username: <b>%s</b></p></div>
%s
<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:16px;margin:16px 0">
<p style="margin:0 0 8px;color:#92400e;font-weight:bold">⚠️ Tahapan yang belum selesai:</p>
<p style="margin:0;color:#78350f">%s</p>
</div>
<div style="text-align:center;margin:24px 0">
<a href="%s" style="background:#2563eb;color:white;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">
🚀 Lanjutkan Pendaftaran Sekarang</a>
</div>
<p style="color:#64748b;font-size:13px">Salam,<br/><b>Tim SPMB</b></p>
</div></body></html>`,
			nama, stepCompleted, username, parentHTML, formattedMissing, dashboardURL,
		)
	}

	// Kirim via WhatsApp
	if s.waClient != nil && s.waClient.IsConnected() && isValidPhoneNumber(nomorHP) {
		// Kirim pesan teks ke peserta
		_ = s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
			Number:  nomorHP,
			Message: waBody,
		})

		// Kirim Dokumen jika ada dan sudah lengkap
		if len(pdfData) > 0 {
			_ = s.waClient.SendDocument(ctx, nomorHP, pdfData, pdfName)
		}
	}

	// Kirim juga ke nomor orang tua (ayah & ibu) jika berbeda dari nomor peserta
	if s.waClient != nil && s.waClient.IsConnected() && parentDetails != nil {
		sentNumbers := map[string]bool{nomorHP: true}

		if hpAyah, ok := parentDetails["no_hp_ayah"]; ok && hpAyah != "" && isValidPhoneNumber(hpAyah) && !sentNumbers[hpAyah] {
			sentNumbers[hpAyah] = true
			_ = s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
				Number:  hpAyah,
				Message: waBody,
			})
			if len(pdfData) > 0 {
				_ = s.waClient.SendDocument(ctx, hpAyah, pdfData, pdfName)
			}
			log.Printf("📨 WA progress juga dikirim ke Ayah: %s", hpAyah)
		}

		if hpIbu, ok := parentDetails["no_hp_ibu"]; ok && hpIbu != "" && isValidPhoneNumber(hpIbu) && !sentNumbers[hpIbu] {
			sentNumbers[hpIbu] = true
			_ = s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
				Number:  hpIbu,
				Message: waBody,
			})
			if len(pdfData) > 0 {
				_ = s.waClient.SendDocument(ctx, hpIbu, pdfData, pdfName)
			}
			log.Printf("📨 WA progress juga dikirim ke Ibu: %s", hpIbu)
		}
	}

	// Kirim via Email
	if s.emailClient != nil && isValidEmail(emailAddress) {
		if len(pdfData) > 0 {
			err := s.emailClient.SendEmailWithAttachment(
				[]string{emailAddress},
				"Pembaruan Status Pendaftaran SPMB: "+stepCompleted,
				htmlBody,
				true,
				pdfData,
				pdfName,
			)
			if err != nil {
				log.Printf("⚠️ Gagal kirim email progress dengan lampiran ke %s: %v", emailAddress, err)
			}
		} else {
			err := s.emailClient.SendEmail(
				[]string{emailAddress},
				"Pembaruan Status Pendaftaran SPMB: "+stepCompleted,
				htmlBody,
				true,
			)
			if err != nil {
				log.Printf("⚠️ Gagal kirim email progress ke %s: %v", emailAddress, err)
			}
		}
	}

	return nil
}

// SendEmailVerification kirim email verifikasi
func (s *notificationServiceImpl) SendEmailVerification(
	ctx context.Context,
	email string,
	nama string,
	verificationCode string,
) error {
	if s.emailClient != nil {
		return s.emailClient.SendEmailVerification(
			[]string{email},
			nama,
			verificationCode,
		)
	}

	return fmt.Errorf("email client tidak tersedia")
}

// SendPasswordReset kirim email reset password
func (s *notificationServiceImpl) SendPasswordReset(
	ctx context.Context,
	email string,
	nama string,
	resetLink string,
) error {
	if s.emailClient != nil {
		return s.emailClient.SendPasswordReset(
			[]string{email},
			nama,
			resetLink,
		)
	}

	return fmt.Errorf("email client tidak tersedia")
}

// BroadcastNotification kirim notifikasi broadcast ke banyak user
func (s *notificationServiceImpl) BroadcastNotification(
	ctx context.Context,
	title string,
	message string,
	targets []string, // List nomor HP atau email
) error {
	successCount := 0

	// Kirim via WhatsApp untuk setiap nomor HP
	if s.waClient != nil && s.waClient.IsConnected() {
		for _, target := range targets {
			// Cek apakah ini nomor HP
			if isValidPhoneNumber(target) {
				err := s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
					Number:  target,
					Message: message,
				})
				if err == nil {
					successCount++
					log.Printf("✅ WhatsApp terkirim ke %s", target)
				} else {
					log.Printf("⚠️  Gagal kirim WhatsApp ke %s: %v", target, err)
				}
			}
		}
	}

	// Kirim via email untuk setiap email
	if s.emailClient != nil {
		for _, target := range targets {
			// Cek apakah ini email
			if isValidEmail(target) {
				err := s.emailClient.SendEmail(
					[]string{target},
					title,
					message,
					false, // plain text
				)
				if err == nil {
					successCount++
					log.Printf("✅ Email terkirim ke %s", target)
				} else {
					log.Printf("⚠️  Gagal kirim email ke %s: %v", target, err)
				}
			}
		}
	}

	log.Printf("📊 Broadcast notifikasi: %d/%d berhasil", successCount, len(targets))

	return nil
}

// Helper functions

func isValidPhoneNumber(s string) bool {
	// Cek apakah format nomor HP Indonesia
	// Bisa dimulai dengan: 08xxx, 628xxx, +628xxx
	cleanNumber := s
	cleanNumber = strings.ReplaceAll(cleanNumber, " ", "")
	cleanNumber = strings.ReplaceAll(cleanNumber, "-", "")
	cleanNumber = strings.ReplaceAll(cleanNumber, "+", "")

	if len(cleanNumber) < 10 || len(cleanNumber) > 15 {
		return false
	}

	for _, char := range cleanNumber {
		if char < '0' || char > '9' {
			return false
		}
	}

	return true
}

func isValidEmail(s string) bool {
	return strings.Contains(s, "@") && strings.Contains(s, ".")
}

// SendSimpleWhatsApp kirim pesan WA bebas
func (s *notificationServiceImpl) SendSimpleWhatsApp(ctx context.Context, nomorHP string, message string, parentDetails map[string]string) error {
	if s.waClient != nil && s.waClient.IsConnected() {
		if nomorHP != "" && isValidPhoneNumber(nomorHP) {
			_ = s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
				Number:  nomorHP,
				Message: message,
			})
		}

		if parentDetails != nil {
			if hpAyah, ok := parentDetails["no_hp_ayah"]; ok && hpAyah != "" && isValidPhoneNumber(hpAyah) && hpAyah != nomorHP {
				_ = s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
					Number:  hpAyah,
					Message: message,
				})
			}
			if hpIbu, ok := parentDetails["no_hp_ibu"]; ok && hpIbu != "" && isValidPhoneNumber(hpIbu) && hpIbu != nomorHP {
				_ = s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
					Number:  hpIbu,
					Message: message,
				})
			}
		}
	}
	return nil
}

func (s *notificationServiceImpl) CreateAppNotification(ctx context.Context, userID int, title, content, notifType string) error {
	notif := models.Notification{
		UserID:  userID,
		Title:   title,
		Content: content,
		Type:    notifType,
		IsRead:  false,
	}
	return s.db.Create(&notif).Error
}

func (s *notificationServiceImpl) ProcessQueue(ctx context.Context) error {
	if s.waClient == nil || !s.waClient.IsConnected() {
		return fmt.Errorf("whatsapp client not active")
	}

	var queues []models.NotificationQueue
	// process up to 30 pending messages at a time to prevent WA block
	if err := s.db.WithContext(ctx).Where("status = ?", "pending").Limit(30).Find(&queues).Error; err != nil {
		return err
	}

	for _, item := range queues {
		// Update status to processing
		s.db.WithContext(ctx).Model(&item).Update("status", "processing")
		
		err := s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
			Number:  item.Target,
			Message: item.Message,
		})

		var updates map[string]interface{}
		if err != nil {
			updates = map[string]interface{}{
				"status": "failed",
				"error":  err.Error(),
			}
		} else {
			updates = map[string]interface{}{
				"status": "sent",
				"error":  "",
			}
		}
		s.db.WithContext(ctx).Model(&item).Updates(updates)
	}

	return nil
}
