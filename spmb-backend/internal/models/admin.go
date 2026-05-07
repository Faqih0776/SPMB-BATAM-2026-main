package models

import (
	"time"
)

// AdminUser represents admin user with role-based access
type AdminUser struct {
	ID           int        `json:"id" db:"id"`
	Username     string     `json:"username" db:"username"`
	Email        string     `json:"email" db:"email"`
	PasswordHash string     `json:"-" db:"password_hash"` // Hidden from JSON
	FullName     string     `json:"full_name" db:"full_name"`
	Role         string     `json:"role" db:"role"` // sekolah, dinas, superadmin
	SekolahID    *int       `json:"sekolah_id,omitempty" db:"sekolah_id"`
	Phone        string     `json:"phone" db:"phone"`
	IsActive     bool       `json:"is_active" db:"is_active"`
	LastLogin    *time.Time `json:"last_login,omitempty" db:"last_login"`
	CreatedAt    time.Time  `json:"created_at" db:"created_at"`
	UpdatedAt    time.Time  `json:"updated_at" db:"updated_at"`
	CreatedBy    *int       `json:"created_by,omitempty" db:"created_by"`
	SekolahName  string     `json:"sekolah_name,omitempty" gorm:"-"`
}

// AdminLoginRequest represents login request for admin
type AdminLoginRequest struct {
	Identifier    string `json:"username" binding:"required"` // username / email / phone
	Password      string `json:"password" binding:"required"`
	CaptchaID     string `json:"captcha_id"`
	CaptchaAnswer string `json:"captcha_answer"`
}

// AdminLoginResponse represents login response
type AdminLoginResponse struct {
	Token string        `json:"token"`
	User  AdminUserInfo `json:"user"`
}

// AdminUserInfo represents admin user info (without sensitive data)
type AdminUserInfo struct {
	ID          int    `json:"id"`
	Username    string `json:"username"`
	Email       string `json:"email"`
	FullName    string `json:"full_name"`
	Role        string `json:"role"`
	SekolahID   *int   `json:"sekolah_id,omitempty"`
	SekolahName string `json:"sekolah_name,omitempty"`
	Jenjang     string `json:"jenjang,omitempty"`
}

// CreateAdminRequest represents request to create new admin
type CreateAdminRequest struct {
	Username  string `json:"username" binding:"required,min=3,max=50"`
	Email     string `json:"email" binding:"required,email"`
	Password  string `json:"password" binding:"required,min=6"`
	FullName  string `json:"full_name" binding:"required"`
	Role      string `json:"role" binding:"required,oneof=sekolah kepala_sekolah dinas superadmin"`
	SekolahID *int   `json:"sekolah_id,omitempty"`
	Phone     string `json:"phone"`
}

// UpdateAdminRequest represents request to update admin
type UpdateAdminRequest struct {
	Email     string `json:"email" binding:"omitempty,email"`
	FullName  string `json:"full_name" binding:"omitempty"`
	Phone     string `json:"phone"`
	IsActive  *bool  `json:"is_active"`
	SekolahID *int   `json:"sekolah_id,omitempty"`
}

// SystemSetting represents global configuration
type SystemSetting struct {
	ID                     int     `json:"id" gorm:"primaryKey"`
	RadiusZonasiKm         float64 `json:"radius_zonasi_km" gorm:"default:3.0"`
	RegistrationOpen       bool    `json:"registration_open" gorm:"default:true"`
	CurrentYear            string  `json:"current_year" gorm:"size:20;default:'2025/2026'"`
	SiteName               string  `json:"site_name" gorm:"size:255;default:'SPMB Batam'"`
	SiteDescription        string  `json:"site_description" gorm:"type:text"`
	AcademicYearStart      string  `json:"academic_year_start" gorm:"type:date"`
	AcademicYearEnd        string  `json:"academic_year_end" gorm:"type:date"`
	RegistrationStart      string  `json:"registration_start" gorm:"type:date"`
	RegistrationEnd        string  `json:"registration_end" gorm:"type:date"`
	RegistrationCutoffDate string  `json:"registration_cutoff_date" gorm:"type:date"`
	MaxSchools             int     `json:"max_schools" gorm:"default:2"`
	AllowMultipleChoices   bool    `json:"allow_multiple_choices" gorm:"default:true"`
	MaxSchoolChoices       int     `json:"max_school_choices" gorm:"default:3"`
	SdMinAgeYears          int     `json:"sd_min_age_years" gorm:"default:6"`
	SdPriorityAgeYears     int     `json:"sd_priority_age_years" gorm:"default:7"`
	SdSpecialMinMonths     int     `json:"sd_special_min_months" gorm:"default:66"`
	SmpMaxAgeYears         int     `json:"smp_max_age_years" gorm:"default:15"`
	AgeValidationEnabled   bool    `json:"age_validation_enabled" gorm:"default:true"`
	AllowAgeOverride       bool    `json:"allow_age_override" gorm:"default:true"`
	MaintenanceMode        bool    `json:"maintenance_mode" gorm:"default:false"`
	MaintenanceMessage     string  `json:"maintenance_message" gorm:"type:text"`
	EnableCaptcha          bool    `json:"enable_captcha" gorm:"default:false"`
	SessionTimeout         int     `json:"session_timeout" gorm:"default:60"`
	MaxLoginAttempts       int     `json:"max_login_attempts" gorm:"default:5"`
	PasswordMinLength      int     `json:"password_min_length" gorm:"default:8"`

	// Notifications
	EmailNotifications bool   `json:"email_notifications" gorm:"default:true"`
	SmsNotifications   bool   `json:"sms_notifications" gorm:"default:false"`
	AdminEmail         string `json:"admin_email" gorm:"size:255"`
	NotificationEmail  string `json:"notification_email" gorm:"size:255"`
	SmtpHost           string `json:"smtp_host" gorm:"size:255"`
	SmtpPort           int    `json:"smtp_port" gorm:"default:587"`
	SmtpUsername       string `json:"smtp_username" gorm:"size:255"`

	// System
	Timezone          string `json:"timezone" gorm:"size:50;default:'Asia/Jakarta'"`
	DateFormat        string `json:"date_format" gorm:"size:50;default:'DD/MM/YYYY'"`
	TimeFormat        string `json:"time_format" gorm:"size:50;default:'HH:mm'"`
	Language          string `json:"language" gorm:"size:10;default:'id'"`
	ItemsPerPage      int    `json:"items_per_page" gorm:"default:10"`
	EnableAuditLogs   bool   `json:"enable_audit_logs" gorm:"default:true"`
	LogRetentionDays  int    `json:"log_retention_days" gorm:"default:30"`
	AutoVerifyAccount bool   `json:"auto_verify_account" gorm:"column:auto_verify_account;default:false"`

	// Advanced
	EnableApi       bool   `json:"enable_api" gorm:"default:true"`
	ApiRateLimit    int    `json:"api_rate_limit" gorm:"default:60"`
	EnableCache     bool   `json:"enable_cache" gorm:"default:true"`
	CacheTTL        int    `json:"cache_ttl" gorm:"default:3600"`
	BackupEnabled   bool   `json:"backup_enabled" gorm:"default:true"`
	BackupSchedule  string `json:"backup_schedule" gorm:"size:50;default:'0 0 * * *'"`
	BackupRetention int    `json:"backup_retention" gorm:"default:7"`

	AiEnabled          bool   `json:"ai_enabled" gorm:"column:ai_enabled;default:false"`
	AiProvider         string `json:"ai_provider" gorm:"column:ai_provider;size:50;default:'ollama'"` // ollama | gemini | both
	AiModel            string `json:"ai_model" gorm:"column:ai_model;size:100;default:'glm-ocr:latest'"`
	AiUrl              string `json:"ai_url" gorm:"column:ai_url;size:255;default:'http://192.168.100.254:11434'"`
	AiApiKey           string `json:"ai_api_key" gorm:"column:ai_api_key;size:500;default:''"`
	VerificationModeKK string `json:"verification_mode_kk" gorm:"column:verification_mode_kk;size:30;default:'hybrid'"`

	// New specific fields to support 'Both' mode
	OllamaModel      string    `json:"ollama_model" gorm:"size:100;default:'glm-ocr:latest'"`
	OllamaUrl        string    `json:"ollama_url" gorm:"size:255;default:'http://192.168.100.254:11434'"`
	GeminiModel      string    `json:"gemini_model" gorm:"size:100;default:'gemini-1.5-flash'"`
	GeminiApiKey     string    `json:"gemini_api_key" gorm:"size:500;default:''"`
	OpenaiModel      string    `json:"openai_model" gorm:"size:100;default:'gpt-4-vision'"`
	OpenaiApiKey     string    `json:"openai_api_key" gorm:"size:500;default:''"`
	GrokModel        string    `json:"grok_model" gorm:"size:100;default:'grok-vision-beta'"`
	GrokApiKey       string    `json:"grok_api_key" gorm:"size:500;default:''"`
	AnthropicModel   string    `json:"anthropic_model" gorm:"size:100;default:'claude-3-5-sonnet-20241022'"`
	AnthropicApiKey  string    `json:"anthropic_api_key" gorm:"size:500;default:''"`
	NavbarLogo       string    `json:"navbar_logo" gorm:"size:255"`
	FooterLogo       string    `json:"footer_logo" gorm:"size:255"`
	SidebarLogo      string    `json:"sidebar_logo" gorm:"size:255"`
	AdminLogo        string    `json:"admin_logo" gorm:"size:255"`
	LoginLogo        string    `json:"login_logo" gorm:"size:255"`
	TextNavbar       string    `json:"text_navbar" gorm:"size:255"`
	TextFooter       string    `json:"text_footer" gorm:"size:255"`
	Copyright        string    `json:"copyright" gorm:"size:255;default:'© 2025 sanakcyber.com'"`
	RunningText      string    `json:"running_text" gorm:"type:text"`
	FacebookURL      string    `json:"facebook_url" gorm:"column:facebook_url;size:255"`
	InstagramURL     string    `json:"instagram_url" gorm:"column:instagram_url;size:255"`
	YoutubeURL       string    `json:"youtube_url" gorm:"column:youtube_url;size:255"`
	EmailURL         string    `json:"email_url" gorm:"column:email_url;size:255"`
	WebsiteURL       string    `json:"website_url" gorm:"column:website_url;size:255;default:'https://spmb-batam.id'"`
	WhatsappURL      string    `json:"whatsapp_url" gorm:"column:whatsapp_url;size:255"`
	PrivacyURL       string    `json:"privacy_url" gorm:"column:privacy_url;size:255;default:'https://spmb-batam.id/privacy'"`
	TermsURL         string    `json:"terms_url" gorm:"column:terms_url;size:255;default:'https://spmb-batam.id/terms'"`
	FaqURL           string    `json:"faq_url" gorm:"column:faq_url;size:255;default:'https://spmb-batam.id/faq'"`
	PrivacyContent   string    `json:"privacy_content" gorm:"column:privacy_content;type:text"`
	TermsContent     string    `json:"terms_content" gorm:"column:terms_content;type:text"`
	AboutUs          string    `json:"about_us" gorm:"column:about_us;type:text"`
	ContactInfo      string    `json:"contact_info" gorm:"column:contact_info;type:text"`
	GreetingVideoURL string    `json:"greeting_video_url" gorm:"size:255"`
	AnnouncementOpen bool      `json:"announcement_open" gorm:"column:announcement_open;default:false"`
	EnablePilihan3   bool      `json:"enable_pilihan3" gorm:"column:enable_pilihan3;default:true"`
	UpdatedAt        time.Time `json:"updated_at" gorm:"autoUpdateTime"`
}

// TableName specifies table name for SystemSetting
func (SystemSetting) TableName() string {
	return "sys_settings"
}

// AiVerification represents tr_peserta_berkas_ai table
type AiVerification struct {
	ID              int       `json:"id" gorm:"primaryKey;autoIncrement"`
	IDPesertaBerkas int       `json:"id_peserta_berkas" gorm:"column:id_peserta_berkas;not null"`
	IDPS            int       `json:"idps" gorm:"column:idps;not null"`
	FileType        string    `json:"file_type" gorm:"column:file_type;default:'unknown'"` // image, pdf, unknown
	OCRResult       string    `json:"ocr_result" gorm:"column:ocr_result;type:text"`
	ExtractedName   string    `json:"extracted_name" gorm:"column:extracted_name;default:''"`
	ExtractedNik    string    `json:"extracted_nik" gorm:"column:extracted_nik;default:''"`
	ExtractedNisn   string    `json:"extracted_nisn" gorm:"column:extracted_nisn;default:''"`
	Confidence      float64   `json:"confidence" gorm:"column:confidence;default:0.0"`
	ProcessingTime  float64   `json:"processing_time" gorm:"column:processing_time;default:0.0"` // in seconds
	PromptTokens    int       `json:"prompt_tokens" gorm:"column:prompt_tokens;default:0"`
	AiProvider      string    `json:"ai_provider" gorm:"column:ai_provider;size:20;default:'ollama'"`  // ollama, gemini
	Status          string    `json:"status" gorm:"column:status;size:20;default:'PENDING'"`           // PENDING, SUCCESS, FAILED
	VerifiedBy      string    `json:"verified_by" gorm:"column:verified_by;default:''"`                // admin username or 'ai'
	VerifiedMode    string    `json:"verified_mode" gorm:"column:verified_mode;default:'pending'"`     // ai, manual, hybrid_assist, pending
	DecisionSource  string    `json:"decision_source" gorm:"column:decision_source;default:'pending'"` // ai, manual, hybrid_assist, skipped, pending
	ErrorMessage    string    `json:"error_message" gorm:"column:error_message;type:text"`
	Prompt          string    `json:"prompt" gorm:"column:prompt;type:text"`
	CreatedAt       time.Time `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt       time.Time `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`

	// Virtual fields for display
	FilePath        string `json:"file_path" gorm:"-"`
	NamaBerkas      string `json:"nama_berkas" gorm:"-"`
	ParticipantName string `json:"participant_name" gorm:"-"`
	ParticipantNik  string `json:"participant_nik" gorm:"-"`
	ParticipantNisn string `json:"participant_nisn" gorm:"-"`
	NoPendaftaran   string `json:"no_pendaftaran" gorm:"-"`
	BerkasStatus    string `json:"berkas_status" gorm:"-"`
}

// TableName set table name for AiVerification
func (AiVerification) TableName() string {
	return "tr_peserta_berkas_ai"
}

// VerifyBerkasRequest represents request to verify peserta berkas
type VerifyBerkasRequest struct {
	Status        string   `json:"status" binding:"required,oneof=DITERIMA DITOLAK APPROVED TERVERIFIKASI REVISI"`
	Catatan       string   `json:"catatan"`
	DokumenRevisi []string `json:"dokumen_revisi"` // dokumen yang perlu diperbaiki (untuk REVISI)
}

// PesertaWithBerkas represents peserta with berkas info for admin
type PesertaWithBerkas struct {
	ID                int       `json:"id" gorm:"column:id"`
	IDPS              int       `json:"idps" gorm:"column:idps"`
	Jenjang           string    `json:"jenjang" gorm:"column:jenjang"`
	PilihanSekolah    int       `json:"pilihan_sekolah" gorm:"column:pilihan_sekolah"`
	IDSekolahCurrent  int       `json:"id_sekolah_current" gorm:"-"`
	Ranking           int       `json:"ranking" gorm:"-"`
	JarakKm           float64   `json:"jarak_km" gorm:"-"`
	JarakDisplay      string    `json:"jarak_display" gorm:"-"`
	NoPendaftaran     string    `json:"no_pendaftaran" gorm:"column:no_pendaftaran"`
	Nama              string    `json:"nama" gorm:"column:nama"`
	NamaLengkap       string    `json:"nama_lengkap" gorm:"column:nama_lengkap"`
	NIK               string    `json:"nik" gorm:"column:nik"`
	NISN              string    `json:"nisn" gorm:"column:nisn"`
	JenisKelamin      string    `json:"jenis_kelamin" gorm:"column:jenis_kelamin"`
	TempatLahir       string    `json:"tempat_lahir" gorm:"column:tempat_lahir"`
	TanggalLahir      string    `json:"tanggal_lahir" gorm:"column:tanggal_lahir"`
	Agama             string    `json:"agama" gorm:"column:agama"`
	Alamat            string    `json:"alamat" gorm:"column:alamat"`
	IDJalur           *int      `json:"id_jalur" gorm:"column:id_jalur"`
	Jalur             string    `json:"jalur" gorm:"column:jalur"`
	SekolahPilihan1   string    `json:"sekolah_pilihan1" gorm:"column:sekolah_pilihan1"`
	SekolahPilihan2   string    `json:"sekolah_pilihan2" gorm:"column:sekolah_pilihan2"`
	SekolahPilihan3   string    `json:"sekolah_pilihan3" gorm:"column:sekolah_pilihan3"`
	IDSekolah1        *int      `json:"idsekolah1,omitempty" gorm:"column:idsekolah1"`
	IDSekolah2        *int      `json:"idsekolah2,omitempty" gorm:"column:idsekolah2"`
	IDSekolah3        *int      `json:"idsekolah3,omitempty" gorm:"column:idsekolah3"`
	NamaSekolah1      string    `json:"nama_sekolah1" gorm:"column:nama_sekolah1"`
	NamaSekolah2      string    `json:"nama_sekolah2" gorm:"column:nama_sekolah2"`
	NamaSekolah3      string    `json:"nama_sekolah3" gorm:"column:nama_sekolah3"`
	Npsn1             string    `json:"npsn1" gorm:"column:npsn1"`
	Npsn2             string    `json:"npsn2" gorm:"column:npsn2"`
	Npsn3             string    `json:"npsn3" gorm:"column:npsn3"`
	SekolahDiterima   string    `json:"sekolah_diterima" gorm:"column:sekolah_diterima"`
	JalurDiterima     string    `json:"jalur_diterima" gorm:"column:jalur_diterima"`
	StatusKelulusan   *string   `json:"status_kelulusan" gorm:"column:status_kelulusan"`
	StatusBerkas      *string   `json:"status_berkas" gorm:"column:status_berkas"`
	CatatanBerkas     *string   `json:"catatan_berkas,omitempty" gorm:"column:catatan_berkas"`
	SelfKonfirmation  int       `json:"self_konfirmation" gorm:"column:self_konfirmation"`
	SelfKonfirmasi    int       `json:"self_konfirmasi" gorm:"column:self_konfirmasi"`
	CompleteDataDiri  int       `json:"complete_datadiri" gorm:"column:complete_datadiri"`
	CompletePerwalian int       `json:"complete_perwalian" gorm:"column:complete_perwalian"`
	CompleteBerkas    int       `json:"complete_berkas" gorm:"column:complete_berkas"`
	StatusBiodata     string    `json:"status_biodata" gorm:"column:status_biodata"`
	AlasanBiodata     *string   `json:"alasan_biodata,omitempty" gorm:"column:alasan_biodata"`
	StatusOrangTua    string    `json:"status_orang_tua" gorm:"column:status_orang_tua"`
	AlasanOrangTua    *string   `json:"alasan_orang_tua,omitempty" gorm:"column:alasan_orang_tua"`
	StatusAlamat      string    `json:"status_alamat" gorm:"column:status_alamat"`
	AlasanAlamat      *string   `json:"alasan_alamat,omitempty" gorm:"column:alasan_alamat"`
	CreatedAt         time.Time `json:"created_at" gorm:"column:created_at"`
	UpdatedAt         time.Time `json:"updated_at" gorm:"column:updated_at"`
	VerifiedBy        string    `json:"verified_by" gorm:"column:verified_by"`
	// Achievement Data
	NilaiRaporAvg       float64             `json:"nilai_rapor_avg" gorm:"column:nilai_rapor_avg"`
	SkorAkademik        float64             `json:"skor_akademik" gorm:"column:skor_akademik"`
	SkorNonAkademik     float64             `json:"skor_non_akademik" gorm:"column:skor_non_akademik"`
	SkorOSIS            float64             `json:"skor_osis" gorm:"column:skor_osis"`
	SkorPramuka         float64             `json:"skor_pramuka" gorm:"column:skor_pramuka"`
	SkorTKA             float64             `json:"skor_tka" gorm:"column:skor_tka"`
	TotalSkorPrestasi   float64             `json:"total_skor_prestasi" gorm:"column:total_skor_prestasi"`
	AcademicSelected    bool                `json:"academic_selected" gorm:"column:academic_selected"`
	NonAcademicSelected bool                `json:"non_academic_selected" gorm:"column:non_academic_selected"`
	RaporBand           string              `json:"rapor_band" gorm:"column:rapor_band"`
	PrestasiItemsJSON   string              `json:"-" gorm:"column:prestasi_items_json"`
	TingkatPrestasi     string              `json:"tingkat_prestasi" gorm:"column:tingkat_prestasi"`
	JenisJuara          string              `json:"jenis_juara" gorm:"column:jenis_juara"`
	JenisPrestasi       string              `json:"jenis_prestasi" gorm:"column:jenis_prestasi"`
	KategoriPrestasi    string              `json:"kategori_prestasi" gorm:"column:kategori_prestasi"`
	KategoriTKA         string              `json:"kategori_tka" gorm:"column:kategori_tka"`
	PrestasiItems       []PrestasiItem      `json:"prestasi_items,omitempty" gorm:"-"`
	PrestasiDocStatuses []PrestasiDocStatus `json:"prestasi_doc_statuses,omitempty" gorm:"-"`

	// Additional Data
	Kelurahan        string   `json:"kelurahan" gorm:"column:kelurahan"`
	Kecamatan        string   `json:"kecamatan" gorm:"column:kecamatan"`
	AsalSekolah      string   `json:"asal_sekolah" gorm:"column:asal_sekolah"`
	PesertaLat       *float64 `json:"peserta_lat,omitempty" gorm:"column:peserta_lat"`
	PesertaLong      *float64 `json:"peserta_long,omitempty" gorm:"column:peserta_long"`
	Distance         *float64 `json:"distance,omitempty" gorm:"-"`
	NamaAyah         string   `json:"nama_ayah" gorm:"column:nama_ayah"`
	NIKAyah          string   `json:"nik_ayah" gorm:"column:nik_ayah"`
	PekerjaanAyah    string   `json:"pekerjaan_ayah" gorm:"column:pekerjaan_ayah"`
	PendidikanAyah   string   `json:"pendidikan_ayah" gorm:"column:pendidikan_ayah"`
	NoHPAyah         string   `json:"no_hp_ayah" gorm:"column:no_hp_ayah"`
	AlamatAyah       string   `json:"alamat_ayah" gorm:"column:alamat_ayah"`
	NamaIbu          string   `json:"nama_ibu" gorm:"column:nama_ibu"`
	NIKIbu           string   `json:"nik_ibu" gorm:"column:nik_ibu"`
	PekerjaanIbu     string   `json:"pekerjaan_ibu" gorm:"column:pekerjaan_ibu"`
	PendidikanIbu    string   `json:"pendidikan_ibu" gorm:"column:pendidikan_ibu"`
	NoHPIbu          string   `json:"no_hp_ibu" gorm:"column:no_hp_ibu"`
	AlamatIbu        string   `json:"alamat_ibu" gorm:"column:alamat_ibu"`
	NoHP             string   `json:"no_hp" gorm:"column:no_hp"`
	AlamatNoHP       string   `json:"alamat_no_hp" gorm:"column:alamat_no_hp"`
	KIP              string   `json:"kip" gorm:"column:kip"`
	PKH              string   `json:"pkh" gorm:"column:pkh"`
	KurangMampu      int      `json:"kurang_mampu" gorm:"column:kurang_mampu"`
	Desil            int      `json:"desil" gorm:"column:desil"`
	Transportasi     string   `json:"transportasi" gorm:"column:transportasi"`
	Khusus           int      `json:"khusus" gorm:"column:khusus"`
	KeteranganKhusus string   `json:"keterangan_khusus" gorm:"column:keterangan_khusus"`

	// Berkas URLs
	KKURL                 *string `json:"kk_url,omitempty" gorm:"column:kk_url"`
	AkteURL               *string `json:"akte_url,omitempty" gorm:"column:akte_url"`
	KIPURL                *string `json:"kip_url,omitempty" gorm:"column:kip_url"`
	PKHURL                *string `json:"pkh_url,omitempty" gorm:"column:pkh_url"`
	KurangMampuURL        *string `json:"kurang_mampu_url,omitempty" gorm:"column:kurang_mampu_url"`
	RaportURL             *string `json:"raport_url,omitempty" gorm:"column:raport_url"`
	SKLURL                *string `json:"skl_url,omitempty" gorm:"column:skl_url"`
	SertifikatPrestasiURL *string `json:"sertifikat_prestasi_url,omitempty" gorm:"column:sertifikat_prestasi_url"`

	// Berkas Dynamic
	Berkas []PesertaBerkas `json:"berkas,omitempty" gorm:"-"`

	// Computed/extra display fields
	PanitiaTag string `json:"panitia_tag" gorm:"column:panitia_tag"` // siapa yang memverifikasi (verified_by)
	PageView   int    `json:"page_view" gorm:"column:page_view"`     // berapa kali data dilihat (approx)

	// Additional Data from ps_spmb
	Lat            float64 `json:"lat" gorm:"column:lat"`
	Long           float64 `json:"long" gorm:"column:long"`
	BerasalDariTK  bool    `json:"berasal_dari_tk" gorm:"column:berasal_dari_tk"`
	AsalTK         string  `json:"asal_tk" gorm:"column:asal_tk"`
	Kota           string  `json:"kota" gorm:"column:kota"`
	Provinsi       string  `json:"provinsi" gorm:"column:provinsi"`
	StatusAyah     string  `json:"status_ayah" gorm:"column:status_ayah"`
	StatusIbu      string  `json:"status_ibu" gorm:"column:status_ibu"`
	NamaPanggilan  string  `json:"nama_panggilan" gorm:"column:nama_panggilan"`
	Foto           string  `json:"foto" gorm:"column:foto"`
	GenderConfirm  int     `json:"gender_confirm" gorm:"column:gender_confirm"`
	AgeSpecialCase int     `json:"age_special_case" gorm:"column:age_special_case"`

	// Jarak & Ranking (computed in Go, not from DB scan)
	SchoolLat  float64 `json:"school_lat" gorm:"-"`
	SchoolLong float64 `json:"school_long" gorm:"-"`
}

type RecentRegistration struct {
	ID        int       `json:"id"`
	Nomor     string    `json:"nomor"`
	Nama      string    `json:"nama"`
	Jalur     string    `json:"jalur"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"created_at"`
}

// SekolahStat represents statistics for a school
type SekolahStat struct {
	SekolahID           int                  `json:"sekolah_id"`
	NamaSekolah         string               `json:"nama_sekolah"`
	Kecamatan           string               `json:"kecamatan"`
	TotalPendaftar      int                  `json:"total_pendaftar"`
	PendingVerifikasi   int                  `json:"pending_verifikasi"`
	Diterima            int                  `json:"diterima"`
	Ditolak             int                  `json:"ditolak"`
	Kuota               int                  `json:"kuota"`
	SisaKuota           int                  `json:"sisa_kuota"`
	JalurQuotas         []SekolahPathQuota   `json:"jalur_quotas" gorm:"-"`
	RecentRegistrations []RecentRegistration `json:"recent_registrations" gorm:"-"`
}

// SekolahDinasSummary represents summary for Dinas Dashboard
type SekolahDinasSummary struct {
	ID                int      `json:"id"`
	NPSN              string   `json:"npsn"`
	NamaSekolah       string   `json:"nama_sekolah"`
	Jenjang           string   `json:"jenjang"`
	Kecamatan         string   `json:"kecamatan"`
	NoTelp            string   `json:"no_telp"`
	Website           string   `json:"website"`
	Lat               *float64 `json:"lat"`
	Long              *float64 `json:"long"`
	Status            int      `json:"status"`
	Kuota             int      `json:"kuota"`
	TotalPendaftar    int      `json:"total_pendaftar"`
	PendingVerifikasi int      `json:"pending_verifikasi"`
	Diterima          int      `json:"diterima"`
	Ditolak           int      `json:"ditolak"`
	SisaKuota         int      `json:"sisa_kuota"`
}

// GlobalStat represents global statistics for dinas
type GlobalStat struct {
	TotalSekolah      int `json:"total_sekolah"`
	TotalPeserta      int `json:"total_peserta"`
	PendingVerifikasi int `json:"pending_verifikasi"`
	Diterima          int `json:"diterima"`
	Ditolak           int `json:"ditolak"`
	BelumKonfirmasi   int `json:"belum_konfirmasi"`
	TotalDayaTampung  int `json:"total_daya_tampung"`
	SisaDayaTampung   int `json:"sisa_daya_tampung"`

	// Jenjang specific for dashboard comparison
	DayaTampungSD      int `json:"daya_tampung_sd"`
	DayaTampungSMP     int `json:"daya_tampung_smp"`
	DiterimaSD         int `json:"diterima_sd"`
	DiterimaSMP        int `json:"diterima_smp"`
	SisaDayaTampungSD  int `json:"sisa_daya_tampung_sd"`
	SisaDayaTampungSMP int `json:"sisa_daya_tampung_smp"`
}

// SekolahDetailWithPeserta represents sekolah detail with peserta list for dinas
type SekolahDetailWithPeserta struct {
	SekolahID         int                `json:"sekolah_id"`
	NamaSekolah       string             `json:"nama_sekolah"`
	Jenjang           string             `json:"jenjang"`
	Alamat            string             `json:"alamat"`
	Kelurahan         string             `json:"kelurahan"`
	NPSN              string             `json:"npsn"`
	NoTelp            string             `json:"no_telp"`
	Website           string             `json:"website"`
	Lat               *float64           `json:"lat"`
	Long              *float64           `json:"long"`
	Kuota             int                `json:"kuota"`
	TotalPendaftar    int                `json:"total_pendaftar"`
	PendingVerifikasi int                `json:"pending_verifikasi"`
	Diterima          int                `json:"diterima"`
	Ditolak           int                `json:"ditolak"`
	QuotaZonasi       int                `json:"quota_zonasi"`
	QuotaAfirmasi     int                `json:"quota_afirmasi"`
	QuotaPerpindahan  int                `json:"quota_perpindahan"`
	QuotaPrestasi     int                `json:"quota_prestasi"`
	SisaKuota         int                `json:"sisa_kuota"`
	Kecamatan         string             `json:"kecamatan"`
	Status            int                `json:"status"`
	Photos            []string           `json:"photos" gorm:"-"`
	Pesertas          []PesertaSimple    `json:"pesertas" gorm:"-"`
	JalurQuotas       []SekolahPathQuota `json:"jalur_quotas" gorm:"-"`
}

// PesertaSimple represents simplified peserta info
type PesertaSimple struct {
	ID            int       `json:"id"`
	NoPendaftaran string    `json:"no_pendaftaran"`
	Nama          string    `json:"nama"`
	Jalur         string    `json:"jalur"`
	StatusBerkas  *string   `json:"status_berkas"`
	CreatedAt     time.Time `json:"created_at"`
	JarakKm       float64   `json:"jarak_km" gorm:"-"`
	JarakDisplay  string    `json:"jarak_display" gorm:"-"`
	// Internal: used only during computation, not exposed in JSON
	PesertaLat  *float64 `json:"-" gorm:"column:peserta_lat"`
	PesertaLong *float64 `json:"-" gorm:"column:peserta_long"`
}

// LaporanJalur represents laporan per jalur
type LaporanJalur struct {
	IDJalur  int     `json:"idjalur"`
	Jalur    string  `json:"jalur"`
	Total    int     `json:"total"`
	Diterima int     `json:"diterima"`
	Ditolak  int     `json:"ditolak"`
	Lat      float64 `json:"lat" gorm:"-"`
	Long     float64 `json:"long" gorm:"-"`
}

// TrendAnalysis represents trend analysis data
type TrendAnalysis struct {
	HariIni int         `json:"hari_ini"`
	History []DailyStat `json:"history"`
}

type DailyStat struct {
	Date  string `json:"date"`
	Total int    `json:"total"`
}

// AuditLog represents audit log entry
type AuditLog struct {
	ID            int       `json:"id" gorm:"primaryKey"`
	Action        string    `json:"action" gorm:"size:100;not null"`
	EntityType    string    `json:"entity_type" gorm:"size:50"`
	EntityID      int       `json:"entity_id"`
	AdminID       int       `json:"admin_id"`
	AdminUsername string    `json:"admin_username" gorm:"size:100"`
	AdminRole     string    `json:"admin_role" gorm:"size:20"`
	SekolahID     int       `json:"sekolah_id" gorm:"default:0"`
	IPAddress     string    `json:"ip_address" gorm:"size:45"`
	UserAgent     string    `json:"user_agent" gorm:"type:text"`
	Details       string    `json:"details" gorm:"type:text"`
	CreatedAt     time.Time `json:"created_at" gorm:"autoCreateTime"`

	// Virtual fields for enriched view (read-only)
	NamaPeserta string `json:"nama_peserta" gorm:"column:nama_peserta;->"`
	Jalur       string `json:"jalur" gorm:"column:jalur;->"`
	Jenjang     string `json:"jenjang" gorm:"column:jenjang;->"`
	Kelurahan   string `json:"kelurahan" gorm:"column:kelurahan;->"`
}

// TableName specifies the table name for AuditLog
func (AuditLog) TableName() string {
	return "audit_logs"
}

// SekolahComparison represents comparison between two schools
type SekolahComparison struct {
	Sekolah1 string `json:"sekolah1"`
	Total1   int    `json:"total1"`
	Sekolah2 string `json:"sekolah2"`
	Total2   int    `json:"total2"`
}

// SekolahDetailAdmin represents sekolah detail for super admin
type SekolahDetailAdmin struct {
	ID               int                `json:"id"`
	NamaSekolah      string             `json:"nama_sekolah"`
	Jenjang          string             `json:"jenjang"`
	NPSN             string             `json:"npsn"`
	Alamat           string             `json:"alamat"`
	Lat              *float64           `json:"lat"`
	Long             *float64           `json:"long"`
	NoTelp           string             `json:"no_telp"`
	Website          string             `json:"website"`
	Photos           []string           `json:"photos" gorm:"-"`
	TotalQuota       int                `json:"total_quota"`
	QuotaZonasi      int                `json:"quota_zonasi"`
	QuotaAfirmasi    int                `json:"quota_afirmasi"`
	QuotaPerpindahan int                `json:"quota_perpindahan"`
	QuotaPrestasi    int                `json:"quota_prestasi"`
	Kecamatan        string             `json:"kecamatan"`
	Status           int                `json:"status"`
	TotalPendaftar   int                `json:"total_pendaftar" gorm:"-"`
	Pending          int                `json:"pending" gorm:"-"`
	Diterima         int                `json:"diterima" gorm:"-"`
	Ditolak          int                `json:"ditolak" gorm:"-"`
	Admins           []AdminUser        `json:"admins" gorm:"-"`
	JalurQuotas      []SekolahPathQuota `json:"jalur_quotas" gorm:"-"`
}

type SekolahPathQuota struct {
	IDJalur        int    `json:"idjalur" gorm:"column:idjalur"`
	NamaJalur      string `json:"nama_jalur" gorm:"column:nama_jalur"`
	Kuota          int    `json:"kuota" gorm:"column:kuota"`
	Terisi         int    `json:"terisi" gorm:"column:terisi"`
	TotalPendaftar int    `json:"total_pendaftar" gorm:"column:total_pendaftar"`
	Diterima       int    `json:"diterima" gorm:"column:diterima"`
	Ditolak        int    `json:"ditolak" gorm:"column:ditolak"`
	Pending        int    `json:"pending" gorm:"column:pending"`
}

// CreateSekolahRequest represents request to create sekolah
// CreateSekolahRequest represents request to create sekolah
type CreateSekolahRequest struct {
	NPSN             string   `json:"npsn"`
	Nama             string   `json:"nama" binding:"required"`
	Jenjang          string   `json:"jenjang" binding:"required,oneof=SD SMP"`
	TotalQuota       int      `json:"total_quota" binding:"min=0"`
	QuotaZonasi      int      `json:"quota_zonasi" binding:"min=0"`
	QuotaAfirmasi    int      `json:"quota_afirmasi" binding:"min=0"`
	QuotaPerpindahan int      `json:"quota_perpindahan" binding:"min=0"`
	QuotaPrestasi    int      `json:"quota_prestasi" binding:"min=0"`
	Alamat           string   `json:"alamat"`
	Lat              *float64 `json:"lat"`
	Long             *float64 `json:"long"`
	NoTelp           string   `json:"no_telp"`
	Website          string   `json:"website"`
	Photos           []string `json:"photos"`
}

// UpdateSekolahRequest represents request to update sekolah
type UpdateSekolahRequest struct {
	NPSN             string             `json:"npsn"`
	Nama             string             `json:"nama"`
	Jenjang          string             `json:"jenjang" binding:"omitempty,oneof=SD SMP"`
	TotalQuota       *int               `json:"total_quota" binding:"omitempty,min=0"`
	QuotaZonasi      *int               `json:"quota_zonasi" binding:"omitempty,min=0"`
	QuotaAfirmasi    *int               `json:"quota_afirmasi" binding:"omitempty,min=0"`
	QuotaPerpindahan *int               `json:"quota_perpindahan" binding:"omitempty,min=0"`
	QuotaPrestasi    *int               `json:"quota_prestasi" binding:"omitempty,min=0"`
	Alamat           string             `json:"alamat"`
	Lat              *float64           `json:"lat"`
	Long             *float64           `json:"long"`
	NoTelp           string             `json:"no_telp"`
	Website          string             `json:"website"`
	Photos           []string           `json:"photos"`
	IsActive         *bool              `json:"is_active"`
	JalurQuotas      []SekolahPathQuota `json:"jalur_quotas"`
}

// UpdatePesertaRequest represents request to update peserta
type UpdatePesertaRequest struct {
	// Identity
	FullName         string  `json:"full_name"`
	NamaPanggilan    string  `json:"nama_panggilan"`
	Phone            string  `json:"phone"`
	Email            string  `json:"email"`
	Address          string  `json:"address"`
	TempatLahir      string  `json:"tempat_lahir"`
	TanggalLahir     string  `json:"tanggal_lahir"`
	JenisKelamin     string  `json:"jenis_kelamin"`
	NISN             string  `json:"nisn"`
	IDAgama          int     `json:"idagama"`
	IDKelurahan      int     `json:"idkelurahan"`
	Lat              float64 `json:"lat"`
	Long             float64 `json:"long"`
	AsalSekolah      string  `json:"asal_sekolah"`
	KurangMampu      int     `json:"kurang_mampu"`
	Desil            int     `json:"desil"`
	Khusus           int     `json:"khusus"`
	KeteranganKhusus string  `json:"keterangan_khusus"`
	KIP              string  `json:"kip"`
	PKH              string  `json:"pkh"`
	Transportasi     int     `json:"transportasi"`
	Kota             string  `json:"kota"`
	Provinsi         string  `json:"provinsi"`
	StatusAyah       string  `json:"status_ayah"`
	StatusIbu        string  `json:"status_ibu"`

	// Status
	StatusBerkas      string `json:"status_berkas"`
	CatatanBerkas     string `json:"catatan_berkas"`
	CompleteDatadiri  *int   `json:"complete_datadiri"`
	CompletePerwalian *int   `json:"complete_perwalian"`
	CompleteBerkas    *int   `json:"complete_berkas"`

	// Parent - Ayah
	NamaAyah       string `json:"nama_ayah"`
	NIKAyah        string `json:"nik_ayah"`
	PekerjaanAyah  int    `json:"pekerjaan_ayah"`
	PendidikanAyah int    `json:"pendidikan_ayah"`
	NoHPAyah       string `json:"no_hp_ayah"`
	AlamatAyah     string `json:"alamat_ayah"`

	// Parent - Ibu
	NamaIbu       string `json:"nama_ibu"`
	NIKIbu        string `json:"nik_ibu"`
	PekerjaanIbu  int    `json:"pekerjaan_ibu"`
	PendidikanIbu int    `json:"pendidikan_ibu"`
	NoHPIbu       string `json:"no_hp_ibu"`
	AlamatIbu     string `json:"alamat_ibu"`

	// Emergency Contact (optional)
	NoHP       string `json:"no_hp"`
	AlamatNoHP string `json:"alamat_no_hp"`

	// Selection
	IDJalur          *int32 `json:"idjalur"`
	IDSekolah1       *int   `json:"idsekolah1"`
	IDSekolah2       *int   `json:"idsekolah2"`
	IDSekolah3       *int   `json:"idsekolah3"`
	AcceptedSchoolID *int   `json:"accepted_school_id"`
	AcceptedJalurID  *int32 `json:"accepted_jalur_id"`

	// Berkas URLs
	KKURL              *string `json:"kk_url"`
	AkteURL            *string `json:"akte_url"`
	KIPURL             *string `json:"kip_url"`
	PKHURL             *string `json:"pkh_url"`
	KurangMampuURL     *string `json:"kurang_mampu_url"`
	RaportURL          *string `json:"raport_url"`
	SKLURL             *string `json:"skl_url"`
	SertifikatPrestasi *string `json:"sertifikat_prestasi"`
	// Achievement Scores
	NilaiRaporAvg     *float64 `json:"nilai_rapor_avg"`
	SkorAkademik      *int     `json:"skor_akademik"`
	SkorNonAkademik   *int     `json:"skor_non_akademik"`
	SkorOSIS          *int     `json:"skor_osis"`
	SkorPramuka       *int     `json:"skor_pramuka"`
	SkorTKA           *int     `json:"skor_tka"`
	TotalSkorPrestasi *float64 `json:"total_skor_prestasi"`
}

// HealthStatus represents system health status
type HealthStatus struct {
	Status    string                 `json:"status"`
	Timestamp string                 `json:"timestamp"`
	Services  map[string]interface{} `json:"services"`
	Stats     map[string]interface{} `json:"stats"`
}

// BackupInfo represents backup file info
type BackupInfo struct {
	Filename  string    `json:"filename"`
	CreatedAt time.Time `json:"created_at"`
	Size      int64     `json:"size"`
}

// BulkActionRequest represents request for bulk operations
type BulkActionRequest struct {
	Action     string      `json:"action" binding:"required"`
	EntityType string      `json:"entity_type" binding:"required"`
	IDs        []int       `json:"ids" binding:"required"`
	Params     interface{} `json:"params"`
}

// ChatParticipantRequest represents request to send chat to participant
type ChatParticipantRequest struct {
	Message string `json:"message" binding:"required"`
}

// UnverifiedUser represents user waiting for internal account verification
type UnverifiedUser struct {
	ID                        int        `json:"id"`
	NIK                       string     `json:"nik"`
	Email                     string     `json:"email"`
	Phone                     string     `json:"phone"`
	Jenjang                   string     `json:"jenjang"`
	CreatedAt                 time.Time  `json:"created_at"`
	AccountVerificationStatus string     `json:"account_verification_status"`
	AccountVerificationReason *string    `json:"account_verification_reason,omitempty"`
	AccountVerifiedAt         *time.Time `json:"account_verified_at,omitempty"`
}

type AccountVerificationBulkRequest struct {
	IDs    []int   `json:"ids" binding:"required"`
	Status string  `json:"status" binding:"required,oneof=verified rejected"`
	Reason *string `json:"reason"`
}

// JalurResult represents jalur with occupancy stats
type JalurResult struct {
	JalurSPMB
	Terisi int `json:"terisi"`
	Kuota  int `json:"kuota"`
}

// PublicPesertaDTO represents safe public participant info
type PublicPesertaDTO struct {
	NomorPendaftaran string    `json:"no_pendaftaran"`
	NamaLengkap      string    `json:"nama_lengkap"`
	AsalSekolah      string    `json:"asal_sekolah"`
	StatusBerkas     string    `json:"status_berkas"`
	CreatedAt        time.Time `json:"created_at"`
	IDSekolah1       *int      `json:"idsekolah1,omitempty"`
	IDSekolah2       *int      `json:"idsekolah2,omitempty"`
	IDSekolah3       *int      `json:"idsekolah3,omitempty"`
	NamaSekolah1     string    `json:"nama_sekolah1,omitempty"`
	NamaSekolah2     string    `json:"nama_sekolah2,omitempty"`
	NamaSekolah3     string    `json:"nama_sekolah3,omitempty"`
	NamaJalur        string    `json:"nama_jalur,omitempty"`
	Jenjang          string    `json:"jenjang,omitempty"`
	Kecamatan        string    `json:"kecamatan,omitempty"`
	Foto             string    `json:"foto,omitempty"`
	SekolahDiterima  string    `json:"sekolah_diterima,omitempty"`
	JalurDiterima    string    `json:"jalur_diterima,omitempty"`
}

// GlobalStatisticsResponse represents global statistics
type GlobalStatisticsResponse struct {
	Schools    int64 `json:"schools"`
	SmpQuotas  int64 `json:"smp_quotas"`
	SdQuotas   int64 `json:"sd_quotas"`
	Registered int64 `json:"registered"`
}

// SystemStatsResponse represents system statistics for super admin
type SystemStatsResponse struct {
	TotalAdmins        int `json:"total_admins"`
	AdminSekolah       int `json:"admin_sekolah"`
	AdminDinas         int `json:"admin_dinas"`
	AdminSuperadmin    int `json:"admin_superadmin"`
	TotalSekolahSD     int `json:"total_sekolah_sd"`
	TotalSekolahSMP    int `json:"total_sekolah_smp"`
	TotalPesertaSD     int `json:"total_peserta_sd"`
	TotalPesertaSMP    int `json:"total_peserta_smp"`
	DayaTampungSD      int `json:"daya_tampung_sd"`
	DayaTampungSMP     int `json:"daya_tampung_smp"`
	SisaDayaTampungSD  int `json:"sisa_daya_tampung_sd"`
	SisaDayaTampungSMP int `json:"sisa_daya_tampung_smp"`
	DiterimaSD         int `json:"diterima_sd"`
	DiterimaSMP        int `json:"diterima_smp"`
}

// ── Ranking Types ────────────────────────────────────────────────────────────

// RankingSekolahInfo is the sekolah summary embedded in a RankingResult.
type RankingSekolahInfo struct {
	ID   int      `json:"id"`
	Nama string   `json:"nama"`
	Lat  *float64 `json:"lat"`
	Long *float64 `json:"long"`
}

// RankingJalurInfo is the jalur summary embedded in a RankingResult.
type RankingJalurInfo struct {
	ID    int    `json:"id"`
	Nama  string `json:"nama"`
	Kuota int    `json:"kuota"`
}

// PesertaRankingItem represents a single ranked peserta row.
type PesertaRankingItem struct {
	Ranking       int       `json:"ranking"`
	ID            int       `json:"id"`
	IDPS          int       `json:"idps"`
	NoPendaftaran string    `json:"no_pendaftaran"`
	NamaLengkap   string    `json:"nama_lengkap"`
	StatusBerkas  string    `json:"status_berkas"`
	Jalur         string    `json:"jalur"`
	JarakKm       float64   `json:"jarak_km"`
	JarakDisplay  string    `json:"jarak_display"`
	StatusRanking string    `json:"status_ranking"` // LOLOS | CADANGAN | MENUNGGU
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
	Kelurahan     string    `json:"kelurahan"`
	Kecamatan     string    `json:"kecamatan"`
	Lat           *float64  `json:"lat,omitempty"`
	Long          *float64  `json:"long,omitempty"`
	// Tie-breaker & Prestasi fields
	TanggalLahir      time.Time `json:"tanggal_lahir"`
	TotalSkorPrestasi float64   `json:"total_skor_prestasi"`
}

// RankingResult is the full response payload for the ranking endpoint.
type RankingResult struct {
	Sekolah  RankingSekolahInfo   `json:"sekolah"`
	Jalur    RankingJalurInfo     `json:"jalur"`
	Ranking  []PesertaRankingItem `json:"ranking"`
	Total    int                  `json:"total"`
	Kuota    int                  `json:"kuota"`
	Lolos    int                  `json:"lolos"`
	Cadangan int                  `json:"cadangan"`
	Menunggu int                  `json:"menunggu"`
}

// AnnouncementConfig represents per-jalur/jenjang announcement settings
type AnnouncementConfig struct {
	ID               int        `json:"id" gorm:"primaryKey;autoIncrement"`
	SekolahID        int        `json:"sekolah_id" gorm:"column:sekolah_id;index"`
	JalurID          *int       `json:"jalur_id" gorm:"column:jalur_id"`
	Jenjang          string     `json:"jenjang" gorm:"column:jenjang;size:10"` // SD, SMP, or "" for all
	IsOpen           bool       `json:"is_open" gorm:"column:is_open;default:false"`
	TanggalKelulusan *time.Time `json:"tanggal_kelulusan" gorm:"column:tanggal_kelulusan"`
	TanggalDiterima  *time.Time `json:"tanggal_diterima" gorm:"column:tanggal_diterima"`
	TanggalDitolak   *time.Time `json:"tanggal_ditolak" gorm:"column:tanggal_ditolak"`
	Keterangan       string     `json:"keterangan" gorm:"column:keterangan;type:text"`
	CreatedAt        time.Time  `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt        time.Time  `json:"updated_at" gorm:"autoUpdateTime"`
}

func (AnnouncementConfig) TableName() string {
	return "sys_announcement_config"
}

// PrestasiNilai menyimpan nilai jalur prestasi peserta yang diinput admin sekolah
type PrestasiNilai struct {
	ID             int       `json:"id" gorm:"primaryKey;autoIncrement"`
	IDPS           int       `json:"idps" gorm:"column:idps;not null"`
	ParameterNilai string    `json:"parameter_nilai" gorm:"column:parameter_nilai;size:100;not null"`
	Nilai          float64   `json:"nilai" gorm:"column:nilai;not null"`
	Keterangan     string    `json:"keterangan" gorm:"column:keterangan;type:text"`
	InputBy        int       `json:"input_by" gorm:"column:input_by"`
	CreatedAt      time.Time `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt      time.Time `json:"updated_at" gorm:"autoUpdateTime"`
}

func (PrestasiNilai) TableName() string { return "ps_prestasi_nilai" }

type UpsertPrestasiNilaiRequest struct {
	Nilai []struct {
		ParameterNilai string  `json:"parameter_nilai" binding:"required"`
		Nilai          float64 `json:"nilai" binding:"required"`
		Keterangan     string  `json:"keterangan"`
	} `json:"nilai" binding:"required"`
}
