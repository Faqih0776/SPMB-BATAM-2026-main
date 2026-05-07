package templates

import (
	"fmt"
	"strings"
	"time"

	"github.com/spmb/backend/internal/models"
)

// AutoAssignNotificationTemplate generates WhatsApp notification for auto-assignment
type AutoAssignNotificationTemplate struct {
	PesertaName       string
	NoPendaftaran     string
	AssignedSchool    string
	AssignmentReason  string
	Kelurahan         string
	Distance          float64
	Priority          int
	AlternativesCount int
	ScoringDetails    *models.ScoringDetailsJSON
}

// GetSuccessNotification generates success notification message
func (t *AutoAssignNotificationTemplate) GetSuccessNotification() string {
	reasonText := t.getReasonText()

	message := fmt.Sprintf(`Selamat 🎉

Anda telah berhasil ditempatkan di Sekolah Pilihan 3!

*Informasi Penempatan:*
📋 No. Pendaftaran: %s
👤 Nama: %s
🏫 Sekolah: %s

*Alasan Penempatan:*
%s

*Skor Penempatan:*
🎯 Total Score: %.2f/100
📍 Location Score: %.2f/100
📦 Quota Score: %.2f/100
📏 Distance Score: %.2f/100

Silakan login ke portal SPMB untuk melihat detail lengkap dan konfirmasi.

Jika ada pertanyaan, hubungi Dinas Pendidikan setempat.

*Terima kasih atas kepercayaan Anda 🙏*`,
		t.NoPendaftaran,
		t.PesertaName,
		t.AssignedSchool,
		reasonText,
		t.ScoringDetails.TotalScore,
		t.ScoringDetails.LocationScore,
		t.ScoringDetails.QuotaScore,
		t.ScoringDetails.DistanceScore,
	)

	return message
}

// GetSkippedNotification generates skipped notification message
func (t *AutoAssignNotificationTemplate) GetSkippedNotification(reason string) string {
	message := fmt.Sprintf(`Informasi Penempatan

Pendaftaran Anda:
📋 No. Pendaftaran: %s
👤 Nama: %s

Kami belum dapat menempatkan Anda di Sekolah Pilihan 3 karena:
⚠️ %s

*Yang Dapat Anda Lakukan:*
1. Periksa kembali data dan lokasi Anda di portal
2. Pastikan Sekolah Pilihan 1 & 2 sudah dipilih dengan benar
3. Hubungi Dinas Pendidikan untuk bantuan lebih lanjut

Tim kami akan terus berupaya menempatkan Anda di sekolah terbaik.

Terima kasih 🙏`,
		t.NoPendaftaran,
		t.PesertaName,
		reason,
	)

	return message
}

// GetAlternativesNotification generates notification about alternatives considered
func (t *AutoAssignNotificationTemplate) GetAlternativesNotification() string {
	if t.ScoringDetails == nil || len(t.ScoringDetails.AlternativesConsidered) == 0 {
		return ""
	}

	var altText strings.Builder
	altText.WriteString("*Sekolah Alternatif yang Dipertimbangkan:*\n\n")

	for i, alt := range t.ScoringDetails.AlternativesConsidered {
		if i >= 5 { // Limit to 5 alternatives
			break
		}

		priorityName := getPriorityName(alt.Priority)
		altText.WriteString(fmt.Sprintf(
			"*%d. %s*\n   Prioritas: %s\n   Jarak: %.2f km\n   Score: %.2f/100\n\n",
			i+1, alt.NamaSekolah, priorityName, alt.Distance, alt.Score,
		))
	}

	return altText.String()
}

// GetDetailedReportNotification generates detailed report notification
func (t *AutoAssignNotificationTemplate) GetDetailedReportNotification() string {
	if t.ScoringDetails == nil {
		return t.GetSuccessNotification()
	}

	priorityText := getPriorityName(t.Priority)
	reasonText := t.getReasonText()

	message := fmt.Sprintf(`*LAPORAN PENEMPATAN SEKOLAH PILIHAN 3*

📋 *Data Peserta*
No. Pendaftaran: %s
Nama: %s
Tanggal Laporan: %s

🏫 *Sekolah yang Ditunjuk*
Nama: %s
Prioritas: %s
Alasan: %s

*📊 Analisis Penempatan*

1️⃣ Skor Lokasi: %.2f/100
   Faktor: Kedekatan dengan sekolah pilihan 1 & 2

2️⃣ Skor Kuota: %.2f/100
   Faktor: Ketersediaan tempat di sekolah

3️⃣ Skor Jarak: %.2f/100
   Jarak dari rumah Anda: %.2f km
   Faktor: Aksesibilitas sekolah

📈 *Skor Akhir: %.2f/100*

%s

*Kelengkapan Dokumen:*
✅ Semua persyaratan terpenuhi

Silakan login ke portal untuk:
- Melihat detail lengkap penempatan
- Mengunduh surat keputusan
- Konfirmasi penerimaan
- Melihat jadwal pendaftaran ulang

Hubungi Admin jika ada pertanyaan.`,
		t.NoPendaftaran,
		t.PesertaName,
		time.Now().Format("02 Jan 2006 15:04"),
		t.AssignedSchool,
		priorityText,
		reasonText,
		t.ScoringDetails.LocationScore,
		t.ScoringDetails.QuotaScore,
		t.ScoringDetails.DistanceScore,
		t.Distance,
		t.ScoringDetails.TotalScore,
		t.GetAlternativesNotification(),
	)

	return message
}

// GetBatchNotificationSummary generates summary for batch notification
func GetBatchNotificationSummary(
	jenjang string,
	totalAssigned int,
	successRate float64,
	bySameKel1 int,
	bySameKel2 int,
	byNearby int,
) string {
	message := fmt.Sprintf(`*RINGKASAN PENEMPATAN SEKOLAH PILIHAN 3*

📊 *Statistik Penempatan*
Jenjang: %s
Total Ditempatkan: %d peserta
Tingkat Keberhasilan: %.1f%%

*Breakdown Penempatan:*
🔵 Kelurahan Sama (Pilihan 1): %d
🟢 Kelurahan Sama (Pilihan 2): %d
🟡 Sekolah Terdekat: %d

*Proses Penempatan:*
✅ Proses otomatis selesai
✅ Notifikasi sedang dikirim
✅ Data sudah tersimpan di database

Peserta dapat login ke portal untuk melihat detail penempatan mereka.

Waktu: %s`,
		jenjang,
		totalAssigned,
		successRate,
		bySameKel1,
		bySameKel2,
		byNearby,
		time.Now().Format("02 Jan 2006 15:04 MST"),
	)

	return message
}

// GetErrorNotification generates error notification for admin
func GetErrorNotification(batchID string, errorMsg string, timestamp time.Time) string {
	message := fmt.Sprintf(`⚠️ *ERROR - AUTO ASSIGNMENT BATCH*

Batch ID: %s
Status: FAILED
Waktu: %s

*Pesan Error:*
%s

Silakan cek logs untuk detail lebih lanjut.
Hubungi IT/Admin untuk bantuan troubleshooting.`,
		batchID,
		timestamp.Format("02 Jan 2006 15:04 MST"),
		errorMsg,
	)

	return message
}

// GetProgressNotification generates progress update notification
func GetProgressNotification(batchID string, processed int, total int, status string) string {
	percent := 0.0
	if total > 0 {
		percent = (float64(processed) / float64(total)) * 100
	}

	message := fmt.Sprintf(`📊 *AUTO ASSIGN PROGRESS UPDATE*

Batch ID: %s
Status: %s

Progress: %d / %d peserta
Persentase: %.1f%%

Waktu Update: %s

Proses akan terus berlanjut di background.
Notifikasi akan dikirim ketika selesai.`,
		batchID,
		status,
		processed,
		total,
		percent,
		time.Now().Format("02 Jan 2006 15:04 MST"),
	)

	return message
}

// getReasonText converts assignment reason to readable text
func (t *AutoAssignNotificationTemplate) getReasonText() string {
	switch t.AssignmentReason {
	case "SAME_KELURAHAN_1":
		return "✅ Sekolah pilihan 3 berada di kelurahan yang sama dengan sekolah pilihan 1\nIni adalah penempatan optimal sesuai dengan zonasi Anda"

	case "SAME_KELURAHAN_2":
		return "✅ Sekolah pilihan 3 berada di kelurahan yang sama dengan sekolah pilihan 2\nIni adalah penempatan optimal sesuai dengan zonasi Anda"

	case "NEARBY_KELURAHAN":
		return fmt.Sprintf("✅ Sekolah pilihan 3 adalah sekolah terdekat dengan jarak %.2f km dari rumah Anda\nSekolah ini memiliki kualitas yang baik dan aksesibilitas yang mudah", t.Distance)

	default:
		return "Penempatan dilakukan berdasarkan algoritma scoring otomatis"
	}
}

// getPriorityName converts priority number to readable text
func getPriorityName(priority int) string {
	switch priority {
	case 1:
		return "Kelurahan Sama (Pilihan 1)"
	case 2:
		return "Kelurahan Sama (Pilihan 2)"
	case 3:
		return "Sekolah Terdekat (Nearby)"
	default:
		return fmt.Sprintf("Prioritas %d", priority)
	}
}

// NotificationBuilder is a builder pattern for complex notifications
type NotificationBuilder struct {
	template *AutoAssignNotificationTemplate
	include  struct {
		alternatives bool
		details      bool
		summary      bool
	}
}

// NewNotificationBuilder creates a new notification builder
func NewNotificationBuilder(template *AutoAssignNotificationTemplate) *NotificationBuilder {
	return &NotificationBuilder{
		template: template,
	}
}

// WithAlternatives includes alternatives in notification
func (nb *NotificationBuilder) WithAlternatives() *NotificationBuilder {
	nb.include.alternatives = true
	return nb
}

// WithDetails includes detailed report
func (nb *NotificationBuilder) WithDetails() *NotificationBuilder {
	nb.include.details = true
	return nb
}

// WithSummary includes summary (for batch notifications)
func (nb *NotificationBuilder) WithSummary() *NotificationBuilder {
	nb.include.summary = true
	return nb
}

// Build generates the final notification message
func (nb *NotificationBuilder) Build() string {
	var message strings.Builder

	// Always include success message
	message.WriteString(nb.template.GetSuccessNotification())
	message.WriteString("\n\n")

	// Add alternatives if requested
	if nb.include.alternatives {
		message.WriteString(nb.template.GetAlternativesNotification())
		message.WriteString("\n")
	}

	// Add details if requested
	if nb.include.details {
		message.WriteString(nb.template.GetDetailedReportNotification())
	}

	return message.String()
}

// ValidationResult represents notification validation result
type ValidationResult struct {
	Valid   bool
	Message string
	Errors  []string
}

// ValidateNotification validates notification before sending
func ValidateNotification(template *AutoAssignNotificationTemplate) *ValidationResult {
	result := &ValidationResult{
		Valid:  true,
		Errors: []string{},
	}

	if template.PesertaName == "" {
		result.Errors = append(result.Errors, "Nama peserta tidak boleh kosong")
	}

	if template.NoPendaftaran == "" {
		result.Errors = append(result.Errors, "No. Pendaftaran tidak boleh kosong")
	}

	if template.AssignedSchool == "" {
		result.Errors = append(result.Errors, "Nama sekolah tidak boleh kosong")
	}

	if template.ScoringDetails == nil {
		result.Errors = append(result.Errors, "Scoring details tidak ada")
	}

	if len(result.Errors) > 0 {
		result.Valid = false
		result.Message = fmt.Sprintf("Validasi gagal: %d error ditemukan", len(result.Errors))
	} else {
		result.Message = "Notifikasi valid dan siap dikirim"
	}

	return result
}
