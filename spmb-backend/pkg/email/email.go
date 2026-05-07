package email

import (
	"bytes"
	"encoding/base64"
	"fmt"
	"net/smtp"
	"os"
	"strings"
)

func getFrontendURL() string {
	url := os.Getenv("FRONTEND_URL")
	if url == "" {
		url = os.Getenv("APP_URL") // Fallback to APP_URL if FRONTEND_URL is not set
		if url == "" {
			return "https://spmb.batam.go.id"
		}
	}
	return url
}

// EmailClient adalah wrapper untuk kirim email
type EmailClient struct {
	host     string
	port     int
	username string
	password string
	from     string
	fromName string
}

// Config untuk email
type EmailConfig struct {
	SMTPHost     string
	SMTPPort     int
	SMTPUser     string
	SMTPPassword string
	FromEmail    string
	FromName     string
}

// NewEmailClient membuat email client baru
func NewEmailClient(config *EmailConfig) *EmailClient {
	return &EmailClient{
		host:     config.SMTPHost,
		port:     config.SMTPPort,
		username: config.SMTPUser,
		password: config.SMTPPassword,
		from:     config.FromEmail,
		fromName: config.FromName,
	}
}

// SendEmail kirim email
func (e *EmailClient) SendEmail(
	to []string,
	subject string,
	body string,
	isHTML bool,
) error {
	// Setup authentication
	auth := smtp.PlainAuth(
		"",
		e.username,
		e.password,
		e.host,
	)

	// Build email message
	from := fmt.Sprintf("%s <%s>", e.fromName, e.from)

	// Build headers
	headers := make(map[string]string)
	headers["From"] = from
	headers["To"] = strings.Join(to, ", ")
	headers["Subject"] = subject
	if isHTML {
		headers["Content-Type"] = "text/html; charset=UTF-8"
	} else {
		headers["Content-Type"] = "text/plain; charset=UTF-8"
	}

	// Build message
	message := ""
	for k, v := range headers {
		message += fmt.Sprintf("%s: %s\r\n", k, v)
	}
	message += "\r\n" + body

	// Connect ke SMTP server
	smtpServer := fmt.Sprintf("%s:%d", e.host, e.port)

	err := smtp.SendMail(
		smtpServer,
		auth,
		e.from,
		to,
		[]byte(message),
	)
	if err != nil {
		return fmt.Errorf("gagal kirim email: %w", err)
	}

	return nil
}

// SendEmailWithAttachment kirim email dengan lampiran
func (e *EmailClient) SendEmailWithAttachment(
	to []string,
	subject string,
	body string,
	isHTML bool,
	attachment []byte,
	fileName string,
) error {
	auth := smtp.PlainAuth("", e.username, e.password, e.host)
	smtpServer := fmt.Sprintf("%s:%d", e.host, e.port)
	from := fmt.Sprintf("%s <%s>", e.fromName, e.from)

	boundary := "spmb-boundary-123456789"

	header := make(map[string]string)
	header["From"] = from
	header["To"] = strings.Join(to, ", ")
	header["Subject"] = subject
	header["MIME-Version"] = "1.0"
	header["Content-Type"] = fmt.Sprintf("multipart/mixed; boundary=%s", boundary)

	var msg bytes.Buffer
	for k, v := range header {
		msg.WriteString(fmt.Sprintf("%s: %s\r\n", k, v))
	}
	msg.WriteString("\r\n")

	// Body part
	msg.WriteString(fmt.Sprintf("--%s\r\n", boundary))
	if isHTML {
		msg.WriteString("Content-Type: text/html; charset=UTF-8\r\n\r\n")
	} else {
		msg.WriteString("Content-Type: text/plain; charset=UTF-8\r\n\r\n")
	}
	msg.WriteString(body)
	msg.WriteString("\r\n")

	// Attachment part
	if len(attachment) > 0 {
		msg.WriteString(fmt.Sprintf("--%s\r\n", boundary))
		msg.WriteString(fmt.Sprintf("Content-Type: application/pdf; name=\"%s\"\r\n", fileName))
		msg.WriteString("Content-Transfer-Encoding: base64\r\n")
		msg.WriteString(fmt.Sprintf("Content-Disposition: attachment; filename=\"%s\"\r\n\r\n", fileName))

		encoded := base64.StdEncoding.EncodeToString(attachment)
		// Split base64 into 76-character lines (standard for email)
		for i := 0; i < len(encoded); i += 76 {
			end := i + 76
			if end > len(encoded) {
				end = len(encoded)
			}
			msg.WriteString(encoded[i:end] + "\r\n")
		}
	}
	msg.WriteString(fmt.Sprintf("--%s--\r\n", boundary))

	err := smtp.SendMail(smtpServer, auth, e.from, to, msg.Bytes())
	if err != nil {
		return fmt.Errorf("gagal kirim email dengan lampiran: %w", err)
	}

	return nil
}

// SendRegistrationEmail kirim email setelah registrasi
func (e *EmailClient) SendRegistrationEmail(
	to []string,
	nama string,
	noPendaftaran string,
	jenjang string,
) error {
	subject := fmt.Sprintf("Registrasi SPMB %s Berhasil - %s", jenjang, noPendaftaran)

	body := `
	<!DOCTYPE html>
	<html>
	<head>
		<style>
			body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
			.container { max-width: 600px; margin: 0 auto; padding: 20px; }
			.header { background: #3b82f6; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
			.content { background: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; }
			h1 { margin: 0 0 10px 0; }
			.info { margin: 10px 0; }
			.button { display: inline-block; padding: 10px 20px; background: #3b82f6; color: white; text-decoration: none; border-radius: 5px; }
			.footer { margin-top: 20px; font-size: 12px; color: #666; }
		</style>
	</head>
	<body>
		<div class="container">
			<div class="header">
				<h1>🎉 Registrasi Berhasil!</h1>
				<p>Sistem Penerimaan Murid Baru Kota Batam</p>
			</div>
			<div class="content">
				<p>Halo <strong>%s</strong>,</p>
				<p>Selamat! Pendaftaran Anda untuk SPMB %s Tahun Ajaran 2025/2026 berhasil.</p>
				<div class="info">
					<p><strong>Nomor Pendaftaran:</strong> %s</p>
					<p><strong>Jenjang:</strong> %s</p>
				</div>
				<p>Silakan lengkapi data diri, upload berkas, dan pilih sekolah pilihan.</p>
				<p>Login ke dashboard untuk melengkapi data pendaftaran Anda.</p>
				<a href="%s/dashboard" class="button">Ke Dashboard</a>
			</div>
			<div class="footer">
				<p>© 2025 Dinas Pendidikan Kota Batam</p>
			</div>
		</div>
	</body>
	</html>
	`

	return e.SendEmail(to, subject, fmt.Sprintf(body, nama, jenjang, noPendaftaran, jenjang, getFrontendURL()), true)
}

// SendStatusUpdateEmail kirim email update status
func (e *EmailClient) SendStatusUpdateEmail(
	to []string,
	nama string,
	noPendaftaran string,
	status string,
	keterangan string,
) error {
	subject := fmt.Sprintf("Update Status Pendaftaran SPMB - %s", noPendaftaran)

	// Tentukan subject berdasarkan status
	var finalSubject string
	var statusClass string

	switch status {
	case "DITERIMA":
		statusClass = "status-success"
		finalSubject = "🎉 Selamat! Anda DITERIMA"
	case "DITOLAK":
		statusClass = "status-error"
		finalSubject = "❌ Maaf, Anda DITOLAK"
	default:
		statusClass = "status-pending"
		finalSubject = subject
	}

	body := `
	<!DOCTYPE html>
	<html>
	<head>
		<style>
			body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
			.container { max-width: 600px; margin: 0 auto; padding: 20px; }
			.status-box { padding: 15px; margin: 20px 0; border-radius: 8px; }
			.status-success { background: #d1fae5; border-left: 4px solid #10b981; }
			.status-pending { background: #fef3c7; border-left: 4px solid #f59e0b; }
			.status-error { background: #fee2e2; border-left: 4px solid #ef4444; }
			.info { margin: 10px 0; }
		</style>
	</head>
	<body>
		<div class="container">
			<h1>Update Status Pendaftaran</h1>
			<p>Halo <strong>%s</strong>,</p>
			<p>Status pendaftaran SPMB Anda telah diperbarui.</p>

			<div class="status-box %s">
				<h2>%s</h2>
			</div>

			<div class="info">
				<p><strong>Nomor Pendaftaran:</strong> %s</p>
			</div>

			<p>Keterangan: %s</p>
			
			<p>Silakan cek dashboard untuk detail lengkap di:</p>
			<p><a href="%s/dashboard" style="display: inline-block; padding: 10px 20px; background: #3b82f6; color: white; text-decoration: none; border-radius: 5px;">Ke Dashboard</a></p>

			<p>Terima kasih,<br>Dinas Pendidikan Kota Batam</p>
		</div>
	</body>
	</html>
	`

	return e.SendEmail(to, finalSubject, fmt.Sprintf(body, nama, statusClass, status, noPendaftaran, keterangan, getFrontendURL()), true)
}

// SendEmailVerification kirim email verifikasi
func (e *EmailClient) SendEmailVerification(
	to []string,
	nama string,
	verificationCode string,
) error {
	subject := "Kode Verifikasi SPMB"

	body := `
	<!DOCTYPE html>
	<html>
	<head>
		<style>
			body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
			.container { max-width: 600px; margin: 0 auto; padding: 20px; }
			.code-box { background: #f3f4f6; padding: 15px; text-align: center; margin: 20px 0; border-radius: 8px; }
			.code { font-size: 24px; font-weight: bold; letter-spacing: 5px; color: #3b82f6; }
		</style>
	</head>
	<body>
		<div class="container">
			<h1>Kode Verifikasi</h1>
			<p>Halo <strong>%s</strong>,</p>
			<p>Berikut kode verifikasi untuk akun SPMB Anda:</p>

			<div class="code-box">
				<div class="code">%s</div>
			</div>

			<p>Masukkan kode ini di halaman verifikasi untuk memverifikasi email Anda.</p>
			<p>Kode ini akan berlaku selama 1 jam.</p>

			<p>Jangan bagikan kode ini kepada siapapun.</p>

			<p>Terima kasih,<br>Dinas Pendidikan Kota Batam</p>
		</div>
	</body>
	</html>
	`

	return e.SendEmail(to, subject, fmt.Sprintf(body, nama, verificationCode), true)
}

// SendPasswordReset kirim email reset password
func (e *EmailClient) SendPasswordReset(
	to []string,
	nama string,
	resetLink string,
) error {
	subject := "Reset Password SPMB"

	body := `
	<!DOCTYPE html>
	<html>
	<head>
		<style>
			body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
			.container { max-width: 600px; margin: 0 auto; padding: 20px; }
			.button { display: inline-block; padding: 12px 24px; background: #3b82f6; color: white; text-decoration: none; border-radius: 5px; }
		</style>
	</head>
	<body>
		<div class="container">
			<h1>Reset Password</h1>
			<p>Halo <strong>%s</strong>,</p>
			<p>Seseorang telah meminta reset password untuk akun SPMB Anda.</p>

			<p>Jika ini adalah Anda, klik tombol di bawah untuk reset password:</p>

			<p><a href="%s" class="button">Reset Password</a></p>

			<p>Link ini akan kadaluarsa dalam 1 jam.</p>

			<p>Jangan bagikan link ini kepada siapapun.</p>

			<p>Jika Anda tidak merasa request ini, abaikan saja email ini.</p>

			<p>Terima kasih,<br>Dinas Pendidikan Kota Batam</p>
		</div>
	</body>
	</html>
	`

	return e.SendEmail(to, subject, fmt.Sprintf(body, nama, resetLink), true)
}
