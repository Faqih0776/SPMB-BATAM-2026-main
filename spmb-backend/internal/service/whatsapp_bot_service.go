package service

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
	"github.com/spmb/backend/pkg/whatsapp"
	"gorm.io/gorm"
)

type WhatsAppBotService interface {
	HandleIncomingMessage(ctx context.Context, from string, message string) error
	HandleIncomingMedia(ctx context.Context, from string, data []byte, mimeType string, fileName string) error
	GetSession(ctx context.Context, phone string) (*models.WAChatSession, error)
	ClearSession(ctx context.Context, phone string) error
}

type whatsappBotServiceImpl struct {
	db             *gorm.DB
	waClient       *whatsapp.WhatsAppClient
	authService    AuthService
	aiService      AiService
	pesertaService PesertaService
	masterRepo     repository.MasterRepository
	cetakService   CetakService
}

func NewWhatsAppBotService(db *gorm.DB, waClient *whatsapp.WhatsAppClient, authService AuthService, aiService AiService, pesertaService PesertaService, masterRepo repository.MasterRepository, cetakService CetakService) WhatsAppBotService {
	return &whatsappBotServiceImpl{
		db:             db,
		waClient:       waClient,
		authService:    authService,
		aiService:      aiService,
		pesertaService: pesertaService,
		masterRepo:     masterRepo,
		cetakService:   cetakService,
	}
}

func (s *whatsappBotServiceImpl) GetSession(ctx context.Context, phone string) (*models.WAChatSession, error) {
	var session models.WAChatSession
	err := s.db.WithContext(ctx).Where("phone_number = ? AND expires_at > ?", phone, time.Now()).First(&session).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &session, nil
}

func (s *whatsappBotServiceImpl) ClearSession(ctx context.Context, phone string) error {
	return s.db.WithContext(ctx).Where("phone_number = ?", phone).Delete(&models.WAChatSession{}).Error
}

func (s *whatsappBotServiceImpl) HandleIncomingMessage(ctx context.Context, from string, message string) error {
	// 1. Check if Bot is enabled in Settings
	setting, err := s.masterRepo.GetSystemSettings(ctx)
	if err != nil {
		log.Printf("Error getting settings for WA Bot: %v", err)
		return err
	}

	// 2. Get or Create Session
	session, err := s.GetSession(ctx, from)
	if err != nil {
		return err
	}

	if session == nil {
		session = &models.WAChatSession{
			PhoneNumber: from,
			CurrentStep: "START",
			ExpiresAt:   time.Now().Add(30 * time.Minute),
			Payload:     "{}",
		}
		s.db.WithContext(ctx).Create(session)
	}

	var reply string
	nextStep := session.CurrentStep
	message = strings.TrimSpace(message)
	processed := false

	// Global Commands
	cleanMsg := strings.ToUpper(message)
	if cleanMsg == "RESET" || cleanMsg == "ULANG" || cleanMsg == "BATAL" {
		s.ClearSession(ctx, from)
		return s.HandleIncomingMessage(ctx, from, "START")
	}

	// Check if already registered
	var user models.User
	var peserta models.Peserta
	isRegistered := false
	if err := s.db.WithContext(ctx).Where("phone = ?", from).First(&user).Error; err == nil {
		isRegistered = true
		s.db.WithContext(ctx).Where("nik = ?", user.NIK).First(&peserta)
	}

	if cleanMsg == "MENU" {
		if isRegistered {
			status, _ := s.pesertaService.GetStatus(ctx, int(user.ID))
			summary := s.generateStatusSummary(status)
			name := peserta.NamaLengkap
			if name == "" {
				name = "Ananda"
			}
			reply = fmt.Sprintf("Halo Ayah/Bunda! 👋\n\nUntuk pendaftaran *%s* (NIK: %s), berikut menu lengkap pendaftaran Ananda:\n\n%s\n\nSila ketik pilihan yang diinginkan atau ceritakan saja apa yang ingin Ayah/Bunda perbarui hari ini ya!", name, user.NIK, summary)
			nextStep = "DASH_WELCOME"
		} else {
			reply = "Halo Ayah/Bunda! 👋 Saya Asisten SPMB Batam siap membantu pendaftaran Ananda. Berikut menu utama kami:\n\n1. *DAFTAR BARU*: Memulai pendaftaran (Siapkan NIK, Jenjang, dll).\n2. *CEK STATUS*: Pantau posisi pendaftaran (Cukup kirim NIK atau No Pendaftaran).\n3. *LUPA NIK*: Bantu cari data NIK Ananda yang sudah terdaftar.\n4. *PENGADUAN*: Laporkan jika ada kendala sistem.\n\nSila kirim *NIK Ananda* (16 digit) untuk memulai proses pendaftaran ya Ayah/Bunda!"
			nextStep = "START"
		}
		processed = true
	}

	// AI Data Structure
	var intentData struct {
		Intent            string                 `json:"intent"`
		ExtractedData     map[string]interface{} `json:"extracted_data"`
		SuggestedNextStep string                 `json:"suggested_next_step"`
	}

	if !processed {
		// 3. AI-First Intelligence Layer

		// Prepare context for AI
		var payloadData map[string]interface{}
		json.Unmarshal([]byte(session.Payload), &payloadData)
		payloadStr, _ := json.Marshal(payloadData)

		intentPrompt := fmt.Sprintf(`### ROLE
Kamu adalah asisten pendaftaran sekolah (SPMB) yang sangat pintar, ramah, dan solutif. Nama kamu adalah "Asisten SPMB". Gaya bicaramu santun, akrab (Ayah/Bunda), dan sangat membantu khas orang Melayu/Batam.

### KONTEKS
- Pesan User: "%s"
- Status Sekarang: %s
- Apakah Terdaftar: %v
- Data Tersimpan: %s
- Waktu: %s

### ATURAN TEKNIS (PENTING)
1. NIK: Harus 16 digit angka.
2. Email: Format valid.
3. Tgl Lahir: YYYY-MM-DD.
4. Umur: SD min 6th, SMP min 12th.
5. NISN: 10 digit (atau "TIDAK").
6. Password: Min 8 karakter.
7. Jenjang: SD/SMP.

### PERSONA & GAYA BAHASA
Kamu adalah asisten pendaftaran sekolah (Asisten SPMB) yang profesional, sangat sopan, dan ramah. 
Gunakan **Bahasa Indonesia yang baik, benar, dan formal**. 
**DILARANG** menggunakan logat daerah atau kata-kata seperti "Ape", "Sila", "Nye", atau dialek Melayu lainnya. 
Gunakan panggilan "Ayah/Bunda" dengan nada yang santun dan membantu. 
Jangan bertele-tele namun tetap tunjukkan rasa hormat.

### ATURAN UTAMA
1. **LANGSUNG KE INTINYA**: Jangan berikan salam pembuka yang panjang-panjang. 
2. **PROAKTIF & SOLUTIF**: Jika data sudah ada di 'Data Tersimpan', jangan tanya lagi data yang sama. Tanya apakah mau "Cek Status" atau "Perbaiki Data".
3. **KLARIFIKASI**: Jika user memberikan data yang berbeda dari yang tersimpan, tanya: "Data di sistem kami berbeda, mau diupdate?".
4. **BATASI PANJANG TEKS**: Maksimal 2-3 kalimat saja per balasan.
5. **FOKUS ACTION**: Langsung beritahu apa yang harus dilakukan user sekarang (misal: "Boleh kirim NIK Ananda 16 digit, Ayah/Bunda?").
6. **HINDARI CERAMAH**: Jangan terlalu banyak kata-kata mutiara atau doa yang panjang. Cukup satu doa singkat di akhir (opsional).
7. **JANGAN ULANG INFORMASI**: Jika user menyapa, langsung balas singkat dan minta data yang dibutuhkan.

### TUGAS
1. Jika user memberikan data: Validasi singkat. Jika salah, beri tahu salahnya di mana. Jika benar, minta data selanjutnya.
2. Jika user menyapa/bertanya: Jawab singkat (1 kalimat) lalu minta data pendaftaran (NIK).
3. Jika user ingin cek status/daftar: Gunakan 'intent: STATUS'. User bisa cek status dengan NIK, Email, Nomor HP, atau Nomor Pendaftaran (SPMB-XXX).
4. Jika user mengetik MENU atau menanyakan menu: Berikan daftar menu sesuai status (Daftar Baru/Cek Status jika belum daftar, atau menu Dashboard lengkap jika sudah daftar).
5. Jika user mengetik LANJUT: Lihat data terakhir di 'Data Tersimpan' dan arahkan ke langkah yang belum selesai (misal: "Ayo lanjut isi Data Orang Tua, Ayah/Bunda").
6. Jika user **LUPA NIK**: Gunakan 'intent: FIND_ACCOUNT' dan minta Nama Lengkap & Tanggal Lahir (YYYY-MM-DD).

### ATURAN OUTPUT (JSON + TEXT)
Kembalikan JSON dengan intent dan data, diikuti balasan teks kamu yang SINGKAT.
{
  "intent": "REGISTER|STATUS|FAQ|COMPLAINT|CHAT|SAVE_DATA|FIND_ACCOUNT",
  "is_valid": true|false,
  "extracted_data": {
    "nik": "...", "email": "...", "nama_lengkap": "...", "jenjang": "SD/SMP", "dob": "YYYY-MM-DD", "nisn": "...", "password": "...", "phone": "...", "no_pendaftaran": "...",
    "tempat_lahir": "...", "id_agama": ..., "id_transportasi": ..., "alamat": "...", "nama_ayah": "...", "nik_ayah": "...", "nama_ibu": "...", "nik_ibu": "..."
  },
  "suggested_next_step": "REG_NIK|REG_JENJANG|REG_NAME|REG_DOB|REG_NISN|REG_EMAIL|REG_PASSWORD|DASH_WELCOME|DASH_JALUR|DASH_BIODATA|DASH_PARENTS|DASH_DOCUMENTS|DASH_SCHOOLS|DASH_STATUS|DASH_ANNOUNCE|DASH_PRINT|DASH_COMPLAINT|STAY"
}

[Balasan teks kamu di sini - MAKSIMAL 3 KALIMAT]`,
			message, session.CurrentStep, isRegistered, string(payloadStr), time.Now().Format("2006-01-02 15:04:05"))

		aiResponse, err := s.aiService.PromptAi(ctx, intentPrompt)
		if err == nil {
			// Extract JSON

			// Extract JSON
			jsonStart := strings.Index(aiResponse, "{")
			jsonEnd := strings.LastIndex(aiResponse, "}")
			if jsonStart != -1 && jsonEnd != -1 {
				jsonMatch := aiResponse[jsonStart : jsonEnd+1]
				if err := json.Unmarshal([]byte(jsonMatch), &intentData); err == nil {
					log.Printf("[AI-BOT] Intent: %s, Next: %s, Extracted: %+v", intentData.Intent, intentData.SuggestedNextStep, intentData.ExtractedData)

					// Extract the reply and clean it up (removing residual markdown artifacts)
					reply = strings.TrimSpace(aiResponse[jsonEnd+1:])
					if reply == "" {
						reply = strings.TrimSpace(aiResponse[:jsonStart])
					}
					// Remove backticks and extra markdown markers that AI sometimes adds
					reply = strings.Trim(reply, "`")
					reply = strings.TrimSpace(reply)

					// Update payload with any extracted data
					for k, v := range intentData.ExtractedData {
						if v != nil && v != "" && v != "..." {
							s.updatePayload(ctx, session, k, v)
						}
					}

					// Special logic for STATUS (Now supports flexible search: NIK, Email, Phone, NoPendaftaran)
					if intentData.Intent == "STATUS" {
						nik, _ := intentData.ExtractedData["nik"].(string)
						email, _ := intentData.ExtractedData["email"].(string)
						phone, _ := intentData.ExtractedData["phone"].(string)
						noPendaftaran, _ := intentData.ExtractedData["no_pendaftaran"].(string)

						var targetUser models.User
						foundUser := false

						// 1. Search by No Pendaftaran
						if noPendaftaran != "" && noPendaftaran != "..." {
							var p models.Peserta
							if err := s.db.WithContext(ctx).Where("no_pendaftaran = ?", noPendaftaran).First(&p).Error; err == nil {
								if err := s.db.WithContext(ctx).Where("nik = ?", p.NIK).First(&targetUser).Error; err == nil {
									foundUser = true
								}
							}
						}
						// 2. Search by NIK
						if !foundUser && nik != "" && nik != "..." {
							if err := s.db.WithContext(ctx).Where("nik = ?", nik).First(&targetUser).Error; err == nil {
								foundUser = true
							}
						}
						// 3. Search by Email
						if !foundUser && email != "" && email != "..." {
							if err := s.db.WithContext(ctx).Where("email = ?", email).First(&targetUser).Error; err == nil {
								foundUser = true
							}
						}
						// 4. Search by Phone
						if !foundUser && phone != "" && phone != "..." {
							if err := s.db.WithContext(ctx).Where("phone = ?", phone).First(&targetUser).Error; err == nil {
								foundUser = true
							}
						}
						// 5. Fallback if none provided, use current sender if registered
						if !foundUser && isRegistered {
							targetUser = user
							foundUser = true
						}

						if foundUser {
							status, _ := s.pesertaService.GetStatus(ctx, int(targetUser.ID))
							summary := s.generateStatusSummary(status)
							reply += "\n\n" + summary

							// If user explicitly asked for proof/pdf
							if strings.Contains(strings.ToUpper(message), "PDF") || strings.Contains(strings.ToUpper(message), "BUKTI") || strings.Contains(strings.ToUpper(message), "CETAK") {
								pdfData, fileName, err := s.cetakService.GenerateBuktiRegistrasiPDF(ctx, int(targetUser.ID))
								if err == nil {
									s.waClient.SendDocument(ctx, from, pdfData, fileName)
									reply += "\n\n📄 *Bukti Pendaftaran* sudah saya kirimkan di atas ya Ayah/Bunda."
								}
							}

							nextStep = "DASH_WELCOME"
							processed = true
						} else {
							// Help the user if no identifiers are provided in the message
							if nik == "" && email == "" && phone == "" && noPendaftaran == "" {
								reply = "Boleh Ayah/Bunda! Supaya saya bisa cek statusnya, boleh dibantu sebutkan NIK, Email, atau Nomor Pendaftarannya?"
							} else {
								reply = "Maaf Ayah/Bunda, data pendaftaran tidak ditemukan. Pastikan NIK, Email, atau Nomor Pendaftaran yang dimasukkan sudah benar ya."
							}
							nextStep = "STAY"
							processed = true
						}
					}

					// Special logic for FIND_ACCOUNT (If user forgot NIK)
					if !processed && intentData.Intent == "FIND_ACCOUNT" {
						nama, _ := intentData.ExtractedData["nama_lengkap"].(string)
						dob, _ := intentData.ExtractedData["dob"].(string)
						email, _ := intentData.ExtractedData["email"].(string)

						found := false
						var p models.Peserta

						if email != "" && email != "..." {
							var u models.User
							if err := s.db.WithContext(ctx).Where("email = ?", email).First(&u).Error; err == nil {
								if err := s.db.WithContext(ctx).Where("nik = ?", u.NIK).First(&p).Error; err == nil {
									found = true
								}
							}
						}
						if !found && nama != "" && dob != "" && dob != "..." {
							if err := s.db.WithContext(ctx).Where("nama_lengkap LIKE ? AND tanggal_lahir = ?", "%"+nama+"%", dob).First(&p).Error; err == nil {
								found = true
							}
						}

						if found {
							reply = fmt.Sprintf("Data Ketemu! NIK Ananda %s adalah: *%s*. Sila dicatatkan ya Ayah/Bunda. Mau lanjut pendaftaran sekarang?", p.NamaLengkap, p.NIK)
							s.updatePayload(ctx, session, "nik", p.NIK)
							nextStep = "REG_NIK"
							processed = true
						} else if (nama != "" && (dob == "" || dob == "...")) || (email != "" && (nama == "" || dob == "")) {
							// Ask for more info to find
							if nama != "" {
								reply = fmt.Sprintf("Untuk mencari atas nama %s, boleh dibantu Tanggal Lahir Ananda (YYYY-MM-DD)?", nama)
							} else {
								reply = "Tentu Ayah/Bunda, boleh dibantu Nama Lengkap & Tanggal Lahir Ananda untuk pencariannya?"
							}
							nextStep = "STAY"
							processed = true
						}
					}

					// If we are in REG_PASSWORD and AI says it's valid, we must run the registration!
					if !processed && session.CurrentStep == "REG_PASSWORD" && intentData.SuggestedNextStep == "DASH_WELCOME" {
						err := s.executeRegistration(ctx, from, session)
						if err != nil {
							errMsg := err.Error()
							if strings.Contains(errMsg, "NIK sudah terdaftar") {
								reply = "Waduh Ay Ayah/Bunda, sepertinya NIK Ananda ini sudah pernah didaftarkan sebelumnya ya. Mau coba cek status pendaftarannya saja?"
								nextStep = "STAY"
							} else if strings.Contains(errMsg, "email sudah terdaftar") {
								reply = "Mohon maaf Ayah/Bunda, email tersebut sudah digunakan untuk pendaftar lain. Kalau Ayah/Bunda ingin mendaftarkan Ananda yang lain, silakan gunakan alamat email yang berbeda ya. 🙏"
								nextStep = "STAY"
							} else if strings.Contains(errMsg, "nomor HP sudah terdaftar") {
								reply = "Sepertinya nomor HP ini sudah terhubung dengan pendaftar lain. Ayah/Bunda bisa coba login pakai NIK dan password yang sudah dibuat, atau hubungi kami ya."
								nextStep = "STAY"
							} else {
								reply = "Waduh Ayah/Bunda, saya minta maaf banget, ada kendala pas nyimpen pendaftarannya: " + errMsg + ". Boleh dicoba perbaiki datanya?"
								nextStep = "STAY"
							}
							processed = true
						}
					}

					// ALWAYS prioritize AI reply if available (User request: "user jawab apa harus di jawab dengan ai")
					if !processed && reply != "" {
						if intentData.SuggestedNextStep != "" && intentData.SuggestedNextStep != "STAY" {
							nextStep = intentData.SuggestedNextStep
						}
						processed = true
					}
				}
			}
		}
	}

	if !processed {
		log.Printf("[AI-BOT] AI Prompt failed or no match: %v", err)
		// Fallback for greetings or generic questions if AI fails
		if len(message) > 3 && !regexp.MustCompile(`^\d+$`).MatchString(message) {
			if session.CurrentStep == "REG_NIK" || session.CurrentStep == "REG_EMAIL" {
				reply = "Halo Ayah/Bunda! 👋 Maaf ya asisten digital saya sedang sedikit gangguan koneksi. 😊\n\nBoleh dibantu dilanjutkan pengisian datanya? Saat ini saya sedang menunggu *" + strings.Replace(session.CurrentStep, "REG_", "", 1) + "* Ananda. Atau ketik *RESET* kalau bingung ya."
				processed = true
			}
		}
	}

	if !processed {
		switch session.CurrentStep {
		case "ANNOUNCEMENT", "DASH_ANNOUNCE":
			if isRegistered {
				status, _ := s.pesertaService.GetStatus(ctx, int(user.ID))
				if status.StatusBerkas == "DITERIMA" {
					pdfData, fileName, err := s.cetakService.GeneratePengumumanPDF(ctx, int(user.ID))
					if err == nil {
						s.waClient.SendDocument(ctx, from, pdfData, fileName)
						reply = "🎉 *SELAMAT!* Surat Pengumuman kelulusan Ananda sudah saya kirimkan di atas ya Ayah/Bunda. Semoga sukses di sekolah baru! 🙏"
					} else {
						reply = "Maaf, Surat Pengumuman belum dapat diunduh saat ini."
					}
				} else {
					reply = "Maaf Ayah/Bunda, hasil seleksi belum keluar atau Ananda belum dinyatakan diterima. Silakan cek berkala ya."
				}
			} else {
				reply = "Maaf, silakan daftar terlebih dahulu untuk melihat pengumuman."
			}
			nextStep = "DASH_WELCOME"

		case "PRINT", "DASH_PRINT":
			if isRegistered {
				pdfData, fileName, err := s.cetakService.GenerateBuktiRegistrasiPDF(ctx, int(user.ID))
				if err == nil {
					s.waClient.SendDocument(ctx, from, pdfData, fileName)
					reply = "📄 *Tanda Bukti Pendaftaran* sudah saya kirimkan di atas dalam format PDF ya Ayah/Bunda.\n\nSila simpan baik-baik atau cetak untuk keperluan verifikasi."
				} else {
					reply = "Maaf, Bukti Pendaftaran belum dapat diunduh saat ini."
				}
			} else {
				reply = "Silakan daftar terlebih dahulu untuk mencetak bukti pendaftaran."
			}
			nextStep = "DASH_WELCOME"

		case "COMPLAINT", "DASH_COMPLAINT":
			if len(message) < 10 {
				reply = "Silakan sampaikan keluhan atau kendala yang Ayah/Bunda alami secara detail di sini (minimal 10 karakter)."
			} else {
				var p models.Peserta
				s.db.WithContext(ctx).Where("nik = ?", user.NIK).First(&p)
				s.db.Create(&models.Pengaduan{
					NIK: user.NIK, Nama: p.NamaLengkap, NoHP: from, IsiPengaduan: message, Status: "OPEN", Target: "DINAS", Subjek: "Pengaduan via WhatsApp",
				})
				reply = "Terima kasih Ayah/Bunda. Laporan pengaduan Anda sudah kami terima dan akan segera ditindaklanjuti. ✅"
				nextStep = "DASH_WELCOME"
			}

		case "START":
			if isRegistered {
				status, _ := s.pesertaService.GetStatus(ctx, int(user.ID))
				summary := s.generateStatusSummary(status)
				reply = fmt.Sprintf("Halo Ayah/Bunda! 👋 Senang bertemu Anda kembali.\n\nAkun dengan NIK *%s* telah terdaftar. Berikut adalah rincian progres pendaftaran Anda:\n\n%s\n\nSilakan ketik *LANJUT* untuk meneruskan pengisian data atau *MENU* untuk pilihan lainnya.", user.NIK, summary)
				nextStep = "DASH_WELCOME"
			} else {
				if !setting.RegistrationOpen {
					reply = "Waduh, mohon maaf ya Ayah/Bunda, saat ini pendaftaran SPMB Batam sedang ditutup sementara sesuai jadwal. 🙏 Hubungi kami lagi nanti ya!"
					nextStep = "EXIT"
				} else {
					reply = "🌟 *Halo Ayah/Bunda! Selamat Datang di layanan pendaftaran sekolah (SPMB) via WhatsApp.* 🌟\n\n" +
						"Saya asisten digital yang akan menemani Ayah/Bunda mendaftarkan buah hati dengan cara yang lebih santai dan mudah. 😊\n\n" +
						"Untuk memulai pendaftaran baru, boleh dibantu sebutkan *16 digit NIK Calon Peserta Didik* yang ada di KK? Atau ceritakan saja maksud Ayah/Bunda ke saya."
					nextStep = "REG_NIK"
				}
			}

		case "REG_NIK":
			if !regexp.MustCompile(`^\d+$`).MatchString(message) {
				reply = "Maaf Ayah/Bunda, silakan masukkan *16 digit NIK* Ananda sesuai yang tertera di Kartu Keluarga (KK). 😊"
			} else if err := s.pesertaService.ValidateNIK(message, "SD", nil); err != nil {
				reply = fmt.Sprintf("Mohon maaf, NIK yang Ayah/Bunda masukkan (%s) tidak valid: *%s*.\n\nSilakan periksa kembali dan kirimkan ulang.", message, err.Error())
			} else {
				var count int64
				s.db.Model(&models.User{}).Where("nik = ?", message).Count(&count)
				if count > 0 {
					reply = "Sistem mendeteksi NIK ini sudah terdaftar sebelumnya. Ayah/Bunda dapat melakukan pengecekan status pendaftaran atau login menggunakan akun yang sudah ada."
					nextStep = "STAY"
				} else {
					s.updatePayload(ctx, session, "nik", message)
					reply = "Terima kasih, NIK Ananda telah kami simpan. ✅\n\nSelanjutnya, silakan pilih jenjang pendidikan yang dituju:\n- *SD*\n- *SMP*"
					nextStep = "REG_JENJANG"
				}
			}

		case "REG_JENJANG":
			choice := strings.ToUpper(message)
			if choice == "SD" || choice == "SMP" {
				s.updatePayload(ctx, session, "jenjang", choice)
				reply = fmt.Sprintf("Baik, pendaftaran untuk jenjang *%s* sudah kami siapkan. ✅\n\nSekarang, mohon tuliskan *Nama Lengkap* Ananda sesuai Akta Lahir (dan Nama Panggilan jika ada).\n\nFormat: Nama Lengkap, Panggilan\nContoh: *Budi Setiawan, Budi*", choice)
				nextStep = "REG_NAME"
			} else {
				reply = "Mohon pilih salah satu jenjang yang tersedia: ketik *SD* atau *SMP*."
			}

		case "REG_NAME":
			parts := strings.Split(message, ",")
			if len(parts) < 1 || len(strings.TrimSpace(parts[0])) < 3 {
				reply = "Mohon maaf Ayah/Bunda, silakan tuliskan nama lengkap Ananda sesuai Akta Lahir atau KK.\n\nContoh: *Ahmad Zikri, Zikri*"
			} else {
				fullName := strings.TrimSpace(parts[0])
				nickName := fullName
				if len(parts) > 1 {
					nickName = strings.TrimSpace(parts[1])
				}
				s.updatePayload(ctx, session, "nama_lengkap", fullName)
				s.updatePayload(ctx, session, "nama_panggilan", nickName)
				reply = fmt.Sprintf("Salam kenal Ananda %s! 👋\n\nSelanjutnya, mohon informasikan *Tanggal Lahir* Ananda.\nFormat: *YYYY-MM-DD*\nContoh: *2018-05-20*", nickName)
				nextStep = "REG_DOB"
			}

		case "REG_DOB":
			reDate := regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)
			if !reDate.MatchString(message) {
				reply = "Informasi format tanggal yang dimasukkan kurang tepat. Mohon kirimkan dengan format *TAHUN-BULAN-TANGGAL*.\nContoh: *2018-05-20*"
			} else {
				var payload map[string]interface{}
				json.Unmarshal([]byte(session.Payload), &payload)
				jenjang, _ := payload["jenjang"].(string)

				dob, _ := time.Parse("2006-01-02", message)
				if err := s.pesertaService.ValidateAge(dob, jenjang); err != nil {
					reply = fmt.Sprintf("Mohon maaf Ayah/Bunda, umur Ananda (%s) belum mencukupi atau sudah melewati batas untuk jenjang %s. 😔\n\nDetail: %s", message, jenjang, err.Error())
				} else {
					s.updatePayload(ctx, session, "dob", message)
					reply = "Baik, data kelahiran telah kami catat. ✅\n\nBerikutnya, mohon kirimkan 10 digit nomor *NISN* Ananda. Jika belum memiliki NISN, silakan ketik *TIDAK*."
					nextStep = "REG_NISN"
				}
			}

		case "REG_NISN":
			nisn := ""
			if strings.ToUpper(message) != "TIDAK" {
				if len(message) != 10 {
					reply = "Nomor NISN harus terdiri dari 10 digit angka. Silakan periksa kembali atau ketik *TIDAK* jika belum memiliki NISN."
					goto SEND_REPLY
				}
				nisn = message
			}
			s.updatePayload(ctx, session, "nisn", nisn)
			reply = "Terima kasih. Sekarang, mohon informasikan alamat *Email Aktif* Ayah/Bunda untuk pengiriman informasi penting pendaftaran."
			nextStep = "REG_EMAIL"

		case "REG_EMAIL":
			emailRe := regexp.MustCompile(`^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,4}$`)
			if !emailRe.MatchString(strings.ToLower(message)) {
				reply = "Format email yang dimasukkan tidak valid. Mohon pastikan kembali alamat email Anda.\nContoh: *nama@email.com*"
			} else {
				s.updatePayload(ctx, session, "email", strings.ToLower(message))
				reply = "Satu langkah terakhir, Ayah/Bunda! Silakan tentukan *Password* untuk keamanan akun pendaftaran Ananda (minimal 8 karakter)."
				nextStep = "REG_PASSWORD"
			}

		case "REG_PASSWORD":
			if len(message) < 8 {
				reply = "Yah, passwordnya terlalu pendek. Tambahin dikit lagi ya, minimal 8 karakter. 🙏"
			} else {
				s.updatePayload(ctx, session, "password", message)
				reply = "Sedang saya daftarkan ya... Tunggu sebentar Ayah/Bunda. ☕"
				err := s.executeRegistration(ctx, from, session)
				if err != nil {
					reply = "Mohon maaf Ayah/Bunda, terdapat kendala saat menyimpan pendaftaran: " + err.Error() + "\n\nSilakan ketik *ULANG* untuk mencoba kembali pendaftaran dari awal. 🙏"
					nextStep = "START"
				} else {
					var payload map[string]interface{}
					json.Unmarshal([]byte(session.Payload), &payload)
					nik, _ := payload["nik"].(string)

					var newUser models.User
					s.db.Where("nik = ?", nik).First(&newUser)
					status, _ := s.pesertaService.GetStatus(ctx, int(newUser.ID))
					summary := s.generateStatusSummary(status)

					reply = "✨ *ALHAMDULILLAH, PENDAFTARAN BERHASIL!* ✨\n\nAkun pendaftaran Ananda telah aktif. Kode verifikasi OTP telah kami kirimkan ke nomor ini.\n\nBerikut adalah tahapan pendaftaran Anda:\n\n" + summary + "\n\nSilakan ketik *LANJUT* untuk mulai melengkapi data diri Ananda!"
					nextStep = "DASH_WELCOME"
				}
			}

		// --- PHASE 2: DASHBOARD ---

		case "DASH_WELCOME":
			status, err := s.pesertaService.GetStatus(ctx, int(user.ID))
			if err != nil {
				reply = "Maaf, data Ayah/Bunda belum bisa saya buka. Coba lagi nanti ya."
				nextStep = "EXIT"
			} else {
				summary := s.generateStatusSummary(status)
				if status.IDJalur == nil {
					nextStep = "DASH_JALUR"
					if user.Jenjang == "SD" {
						reply = "Ayo kita lengkapi data Ananda! 💪\n\nLangkah pertama: *Pilih Jalur Pendaftaran*.\n" +
							"Ketik angka pilihannya ya:\n" +
							"1. *DOMISILI*\n" +
							"2. *MUTASI*\n" +
							"3. *AFIRMASI*"
					} else {
						reply = "Ayo kita lengkapi data Ananda! 💪\n\nLangkah pertama: *Pilih Jalur Pendaftaran*.\n" +
							"Ketik angka pilihannya ya:\n" +
							"1. *DOMISILI*\n" +
							"2. *AFIRMASI*\n" +
							"3. *MUTASI*\n" +
							"4. *PRESTASI*"
					}
				} else if status.CompleteDataDiri == 0 {
					reply = "Jalur sudah dipilih. Sekarang, yuk isi *Biodata Ananda*.\n\n" +
						"Ayah/Bunda bisa langsung ketik ceritakan saja, misal:\n_\"Anak saya Laki-laki, lahir di Batam, alamat di Perumahan Botania 1, Kelurahan Belian.\"_\n\nNanti AI saya akan bantu catat otomatis!"
					nextStep = "DASH_BIODATA"
				} else {
					reply = "Wah, sebagian besar data sudah masuk! Berikut sisa yang perlu dilengkapi:\n\n" + summary + "\n\nTetap semangat ya Ayah/Bunda! Tinggal sedikit lagi."
					if status.CompletePerwalian == 0 {
						nextStep = "DASH_PARENTS"
					} else {
						nextStep = "DASH_SCHOOLS"
					}
				}
			}

		case "DASH_JALUR":
			idJalur := 0
			jalurName := ""
			if user.Jenjang == "SD" {
				mapping := map[string]int{"1": 1, "2": 2, "3": 3}
				names := map[string]string{"1": "DOMISILI", "2": "MUTASI", "3": "AFIRMASI"}
				idJalur = mapping[message]
				jalurName = names[message]
			} else {
				mapping := map[string]int{"1": 100, "2": 101, "3": 102, "4": 103}
				names := map[string]string{"1": "DOMISILI", "2": "AFIRMASI", "3": "MUTASI", "4": "PRESTASI"}
				idJalur = mapping[message]
				jalurName = names[message]
			}

			if idJalur > 0 {
				err := s.pesertaService.SelectJalur(ctx, int(user.ID), idJalur)
				if err != nil {
					reply = "Gagal memilih jalur: " + err.Error()
				} else {
					reply = fmt.Sprintf("Mantap! Jalur *%s* sudah saya pilihkan untuk Ananda. ✅\n\nSekarang, yuk kita lengkapi *Biodata Ananda*. Ayah/Bunda bisa langsung ceritakan saja ya!", jalurName)
					nextStep = "DASH_BIODATA"
				}
			} else {
				reply = "Maaf, pilihannya tidak sesuai. Ketik angkanya saja ya Ayah/Bunda."
			}

		case "DASH_BIODATA":
			// This state handles extraction if not already handled by the broad AI pass
			if v, ok := intentData.ExtractedData["tempat_lahir"].(string); ok && v != "" {
				var p models.Peserta
				s.db.WithContext(ctx).Where("nik = ?", user.NIK).First(&p)
				req := &models.DataDiriRequest{
					NamaLengkap: p.NamaLengkap, TempatLahir: v, JenisKelamin: "L", IDAgama: 1,
				}
				s.updateDataDiriFromMap(ctx, int(user.ID), req, intentData.ExtractedData)

				reply = "Biodata Ananda sudah saya catat! ✅\nSekarang, mohon ceritakan sedikit tentang *Data Orang Tua* (Nama & NIK Ayah/Ibu)."
				nextStep = "DASH_PARENTS"
			} else {
				reply = "Boleh ceritakan biodata Ananda (Tempat Lahir, Jenis Kelamin, Agama, Alamat, Transportasi, dll) ya Ayah/Bunda!"
			}

		case "DASH_PARENTS":
			if v, ok := intentData.ExtractedData["nama_ayah"].(string); ok && v != "" {
				req := &models.PerwalianRequest{}
				s.updatePerwalianFromMap(ctx, int(user.ID), req, intentData.ExtractedData)
				reply = "Data Ayah & Ibu telah kami simpan. ✅\nTeriring doa agar keluarga sehat selalu. Yuk lanjut ke *Unggah Berkas*!"
				nextStep = "DASH_DOCUMENTS"
			} else {
				reply = "Sila informasikan nama & NIK Ayah serta Ibu untuk kelengkapan data ya Ayah/Bunda."
			}

		case "DASH_DOCUMENTS":
			if strings.ToUpper(message) == "LANJUT" {
				reply = "Siap! Silakan *foto dan kirimkan* dokumen berikut ya Ayah/Bunda:\n1. *Kartu Keluarga (KK)*\n2. *Akta Kelahiran*\n\nPastikan fotonya jelas. Kalau sudah semua, ketik *SELESAI*."
			} else if strings.ToUpper(message) == "SELESAI" {
				reply = "Terima kasih! Sekarang langkah terakhir: *Pilih Sekolah*.\n\nSimpan dulu data berkasnya ya... ✅\n\nKetik *LIHAT SEKOLAH* untuk melihat daftar sekolah pilihan."
				nextStep = "DASH_SCHOOLS"
			} else {
				reply = "Silakan kirim foto dokumennya ya. Kalau sudah semua ketik *SELESAI*."
			}

		case "DASH_SCHOOLS":
			// Fetch schools based on jenjang
			var schools []models.Sekolah
			s.db.WithContext(ctx).Where("jenjang = ?", user.Jenjang).Limit(5).Find(&schools)

			if strings.HasPrefix(strings.ToUpper(message), "PILIH ") {
				// Extract ID
				idStr := strings.TrimPrefix(strings.ToUpper(message), "PILIH ")
				id, _ := strconv.Atoi(idStr)
				if id > 0 {
					selectedId := id
					s.pesertaService.SelectSchool(ctx, int(user.ID), &models.SchoolSelectionRequest{
						IDSekolah1: &selectedId,
					})
					reply = "Sekolah pilihan sudah saya simpan! ✅\n\nSemua data sudah lengkap. Ketik *KONFIRMASI* untuk mengirim pendaftaran secara resmi."
					nextStep = "DASH_CONFIRM"
				} else {
					reply = "ID Sekolah tidak valid."
				}
			} else {
				msg := "Berikut daftar sekolah yang tersedia untuk jenjang " + user.Jenjang + ":\n\n"
				for _, sch := range schools {
					msg += fmt.Sprintf("- [%d] *%s*\n", sch.ID, sch.NamaSekolah)
				}
				msg += "\nKetik *PILIH [ID]* untuk memilih. Contoh: _PILIH 12_"
				reply = msg
			}

		case "DASH_CONFIRM":
			if strings.ToUpper(message) == "KONFIRMASI" {
				err := s.pesertaService.KonfirmasiPendaftaran(ctx, int(user.ID))
				if err != nil {
					reply = "Mohon maaf Ayah/Bunda, konfirmasi pendaftaran belum dapat dilakukan: " + err.Error() + ". Silakan periksa kembali kelengkapan data di menu *STATUS*."
				} else {
					reply = "✨ *ALHAMDULILLAH! Pendaftaran Telah Selesai!* ✨\n\nPendaftaran Ananda sudah resmi kami terima dan sedang dalam proses verifikasi.\n\nSimpan nomor pendaftaran Ananda untuk keperluan pengecekan berkala. Terima kasih sudah mempercayai kami! 🙏"
					nextStep = "EXIT"
				}
			} else {
				reply = "Ketik *KONFIRMASI* untuk menyelesaikan seluruh rangkaian pendaftaran ini ya Ayah/Bunda."
			}

		default:
			reply = "Aduh, perintahnya tidak saya mengerti. 🤔 Ketik *MENU* atau *START* untuk mulai ya!"
			nextStep = "START"
		}
	}

SEND_REPLY:
	// Update State
	if nextStep != "EXIT" {
		session.CurrentStep = nextStep
		session.LastActive = time.Now()
		session.ExpiresAt = time.Now().Add(30 * time.Minute)
		s.db.WithContext(ctx).Save(session)
	}

	// Log & Reply
	s.db.WithContext(ctx).Create(&models.WABotLog{
		PhoneNumber:  from,
		MessageIn:    message,
		MessageOut:   reply,
		StateChanged: nextStep,
	})

	if s.waClient != nil {
		return s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
			Number:  from,
			Message: reply,
		})
	}

	return nil
}

func (s *whatsappBotServiceImpl) HandleIncomingMedia(ctx context.Context, from string, data []byte, mimeType string, fileName string) error {
	session, err := s.GetSession(ctx, from)
	if err != nil || session == nil {
		return err
	}

	// Only process media if in certain steps
	if !strings.HasPrefix(session.CurrentStep, "DASH_DOC") {
		return s.HandleIncomingMessage(ctx, from, "Saya menerima kiriman gambar, tapi saat ini saya hanya bisa memprosesnya di tahap 'Unggah Berkas'. 🙏")
	}

	// TODO: Implement document classification and upload
	reply := "Wah, gambarnya sudah saya terima! 📸 Saya coba cek dulu ya apakah ini KK, Akta, atau raport. Tunggu sebentar..."

	if s.waClient != nil {
		s.waClient.SendMessage(ctx, whatsapp.WhatsAppMessage{
			Number:  from,
			Message: reply,
		})
	}

	return nil
}

func (s *whatsappBotServiceImpl) updatePayload(ctx context.Context, session *models.WAChatSession, key string, value interface{}) {
	var payload map[string]interface{}
	json.Unmarshal([]byte(session.Payload), &payload)
	payload[key] = value
	payloadBytes, _ := json.Marshal(payload)
	session.Payload = string(payloadBytes)
	s.db.WithContext(ctx).Model(session).Update("payload", session.Payload)
}

func (s *whatsappBotServiceImpl) getIDHelper(v interface{}) int {
	switch val := v.(type) {
	case float64:
		return int(val)
	case string:
		id, _ := strconv.Atoi(val)
		return id
	default:
		return 0
	}
}

func (s *whatsappBotServiceImpl) updateDataDiriFromMap(ctx context.Context, userID int, req *models.DataDiriRequest, data map[string]interface{}) {
	if gk, ok := data["jenis_kelamin"].(string); ok {
		req.JenisKelamin = gk
	}
	if id := s.getIDHelper(data["id_agama"]); id > 0 {
		req.IDAgama = id
	}
	if id := s.getIDHelper(data["id_transportasi"]); id > 0 {
		transportID := id
		req.Transportasi = &transportID
	}
	if addr, ok := data["alamat"].(string); ok && addr != "" {
		req.Alamat = &addr
	}
	if asal, ok := data["asal_sekolah"].(string); ok && asal != "" {
		req.AsalSekolah = &asal
	}
	s.pesertaService.UpdateDataDiri(ctx, userID, req)
}

func (s *whatsappBotServiceImpl) updatePerwalianFromMap(ctx context.Context, userID int, req *models.PerwalianRequest, data map[string]interface{}) {
	namaAyah, _ := data["nama_ayah"].(string)
	if namaAyah != "" {
		req.NamaAyah = &namaAyah
	}
	nikAyah, _ := data["nik_ayah"].(string)
	if nikAyah != "" {
		req.NIKAyah = &nikAyah
	}
	noHPAyah, _ := data["no_hp_ayah"].(string)
	if noHPAyah != "" {
		req.NoHPAyah = &noHPAyah
	}
	alamatAyah, _ := data["alamat_ayah"].(string)
	if alamatAyah != "" {
		req.AlamatAyah = &alamatAyah
	}

	p1 := 1
	e1 := 1
	if id := s.getIDHelper(data["id_pekerjaan_ayah"]); id > 0 {
		p1 = id
	}
	req.PekerjaanAyah = &p1
	if id := s.getIDHelper(data["id_pendidikan_ayah"]); id > 0 {
		e1 = id
	}
	req.PendidikanAyah = &e1

	namaIbu, _ := data["nama_ibu"].(string)
	if namaIbu != "" {
		req.NamaIbu = &namaIbu
	}
	nikIbu, _ := data["nik_ibu"].(string)
	if nikIbu != "" {
		req.NIKIbu = &nikIbu
	}
	noHPIbu, _ := data["no_hp_ibu"].(string)
	if noHPIbu != "" {
		req.NoHPIbu = &noHPIbu
	}
	alamatIbu, _ := data["alamat_ibu"].(string)
	if alamatIbu != "" {
		req.AlamatIbu = &alamatIbu
	}

	p2 := 1
	e2 := 1
	if id := s.getIDHelper(data["id_pekerjaan_ibu"]); id > 0 {
		p2 = id
	}
	req.PekerjaanIbu = &p2
	if id := s.getIDHelper(data["id_pendidikan_ibu"]); id > 0 {
		e2 = id
	}
	req.PendidikanIbu = &e2

	s.pesertaService.UpdatePerwalian(ctx, userID, req)
}

func (s *whatsappBotServiceImpl) executeRegistration(ctx context.Context, from string, session *models.WAChatSession) error {
	var payload map[string]interface{}
	json.Unmarshal([]byte(session.Payload), &payload)

	// Helper function for safe string extraction
	getStr := func(key string) string {
		if v, ok := payload[key].(string); ok {
			return v
		}
		return ""
	}

	nik := getStr("nik")
	email := getStr("email")
	nama := getStr("nama_lengkap")
	panggilan := getStr("nama_panggilan")
	password := getStr("password")
	jenjang := getStr("jenjang")
	dob := getStr("dob")

	if nik == "" || email == "" || nama == "" || password == "" {
		return fmt.Errorf("Data pendaftaran belum lengkap (NIK/Email/Nama/Password kosong). Mohon pastikan semua data sudah diisi ya, Ayah/Bunda.")
	}

	// Default values for missing but non-critical fields
	if panggilan == "" {
		panggilan = nama // Use full name as fallback
		if len(panggilan) > 10 {
			panggilan = panggilan[:10] // Or just "Ananda"
		}
	}

	req := &models.RegisterRequest{
		NIK:           nik,
		NamaLengkap:   nama,
		NamaPanggilan: panggilan,
		Email:         email,
		Phone:         from,
		Password:      password,
		Jenjang:       jenjang,
		TanggalLahir:  dob,
		OTPMethod:     "whatsapp",
		IPAddress:     "WA-BOT",
		Version:       "WA-BOT-1.0",
		Platform:      "WhatsAppBot",
	}

	if val, ok := payload["nisn"].(string); ok && val != "" {
		req.NISN = &val
	}

	_, err := s.authService.Register(ctx, req)
	return err
}

func (s *whatsappBotServiceImpl) generateStatusSummary(status *models.StatusResponse) string {
	res := "*Tahapan Pendaftaran*\n\n"

	// 1. Sekolah
	if status.IDSekolah1 == nil {
		res += "Sekolah\nPilih sekolah tujuan\n\n"
	} else {
		res += fmt.Sprintf("✓ Selesai\nSekolah\n%s\n\n", status.NamaSekolah1)
	}

	// 2. Jalur
	if status.IDJalur == nil {
		res += "Pilih Jalur\nPilih jalur pendaftaran\n\n"
	} else {
		res += fmt.Sprintf("✓ Selesai\nPilih Jalur\nJalur: %s\n\n", strings.ToUpper(status.NamaJalur))
	}

	// 3. Data Diri
	if status.CompleteDataDiri == 0 {
		res += "Data Diri\nLengkapi identitas pribadi\n\n"
	} else {
		res += "✓ Selesai\nData Diri\nLengkapi identitas pribadi\n\n"
	}

	// 4. Orang Tua
	if status.CompletePerwalian == 0 {
		res += "Orang Tua\nData ayah & ibu kandung\n\n"
	} else {
		res += "✓ Selesai\nOrang Tua\nData ayah & ibu kandung\n\n"
	}

	// 5. Berkas
	if status.CompleteBerkas == 0 {
		res += "Berkas\nUpload dokumen syarat jalur ini\n\n"
	} else {
		res += "✓ Selesai\nBerkas\nUpload dokumen syarat jalur ini\n\n"
	}

	res += "*Menu Cepat*\n"
	res += "Status Pendaftaran\nCek posisi & verifikasi\n\n"
	res += "Pengumuman\nHasil seleksi SPMB\n\n"
	res += "Cetak Bukti\nUnduh kartu peserta\n\n"
	res += "Pengaduan\nLapor masalah"

	return res
}
