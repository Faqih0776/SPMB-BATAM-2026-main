package models

import "time"

// CMS Jadwal represents ms_jadwal table
type Timeline struct {
	ID        int       `json:"id" gorm:"primaryKey;autoIncrement"`
	Tanggal   string    `json:"tanggal" gorm:"not null"`
	Judul     string    `json:"judul" gorm:"not null"`
	Deskripsi string    `json:"deskripsi"`
	Status    string    `json:"status" gorm:"default:'upcoming'"` // done, active, upcoming
	Urutan    int       `json:"urutan" gorm:"default:0"`
	CreatedAt time.Time `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt time.Time `json:"updated_at" gorm:"autoUpdateTime"`
}

// TableName set table name for Timeline
func (Timeline) TableName() string {
	return "ms_jadwal"
}

// CMS Persyaratan represents ms_persyaratan table
type Requirement struct {
	ID        int       `json:"id" gorm:"primaryKey;autoIncrement"`
	Judul     string    `json:"judul" gorm:"not null"`
	Deskripsi string    `json:"deskripsi"`
	Icon      string    `json:"icon"`
	Urutan    int       `json:"urutan" gorm:"default:0"`
	IsActive  bool      `json:"is_active" gorm:"default:true"`
	CreatedAt time.Time `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt time.Time `json:"updated_at" gorm:"autoUpdateTime"`
}

// TableName set table name for Requirement
func (Requirement) TableName() string {
	return "ms_persyaratan"
}

// CMS Alur represents ms_alur table
type RegistrationFlow struct {
	ID        int       `json:"id" gorm:"primaryKey;autoIncrement"`
	Langkah   int       `json:"langkah" gorm:"not null"`
	Judul     string    `json:"judul" gorm:"not null"`
	Deskripsi string    `json:"deskripsi"`
	Urutan    int       `json:"urutan" gorm:"default:0"`
	CreatedAt time.Time `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt time.Time `json:"updated_at" gorm:"autoUpdateTime"`
}

// TableName set table name for RegistrationFlow
func (RegistrationFlow) TableName() string {
	return "ms_alur"
}

// CMS FAQ represents ms_faq table
type FAQ struct {
	ID         int       `json:"id" gorm:"primaryKey;autoIncrement"`
	Pertanyaan string    `json:"pertanyaan" gorm:"not null"`
	Jawaban    string    `json:"jawaban"`
	Kategori   string    `json:"kategori" gorm:"default:'Umum'"`
	Urutan     int       `json:"urutan" gorm:"default:0"`
	IsActive   bool      `json:"is_active" gorm:"default:true"`
	CreatedAt  time.Time `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt  time.Time `json:"updated_at" gorm:"autoUpdateTime"`
}

// TableName set table name for FAQ
func (FAQ) TableName() string {
	return "ms_faq"
}

// Request Data Objects

type CreateTimelineRequest struct {
	Tanggal   string `json:"tanggal" binding:"required"`
	Judul     string `json:"judul" binding:"required"`
	Deskripsi string `json:"deskripsi"`
	Status    string `json:"status" binding:"required,oneof=done active upcoming"`
	Urutan    int    `json:"urutan"`
}

type CreateRequirementRequest struct {
	Judul     string `json:"judul" binding:"required"`
	Deskripsi string `json:"deskripsi"`
	Icon      string `json:"icon"`
	Urutan    int    `json:"urutan"`
}

type CreateFlowRequest struct {
	Langkah   int    `json:"langkah" binding:"required"`
	Judul     string `json:"judul" binding:"required"`
	Deskripsi string `json:"deskripsi"`
	Urutan    int    `json:"urutan"`
}

type CreateFAQRequest struct {
	Pertanyaan string `json:"pertanyaan" binding:"required"`
	Jawaban    string `json:"jawaban"`
	Kategori   string `json:"kategori"`
	Urutan     int    `json:"urutan"`
	IsActive   *bool  `json:"is_active"`
}

// CMS Juknis represents ms_juknis table
type Juknis struct {
	ID        int       `json:"id" gorm:"primaryKey;autoIncrement"`
	Judul     string    `json:"judul" gorm:"not null"`
	Konten    string    `json:"konten" gorm:"type:text"`
	Deskripsi string    `json:"deskripsi" gorm:"-"` // Alias for Konten in JSON
	FileURL   string    `json:"file_url"`
	Kategori  string    `json:"kategori" gorm:"default:'Pendaftaran'"`
	Urutan    int       `json:"urutan" gorm:"default:0"`
	IsActive  bool      `json:"is_active" gorm:"default:true"`
	CreatedAt time.Time `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt time.Time `json:"updated_at" gorm:"autoUpdateTime"`
}

// TableName set table name for Juknis
func (Juknis) TableName() string {
	return "ms_juknis"
}

type CreateJuknisRequest struct {
	Judul     string `json:"judul" binding:"required"`
	Konten    string `json:"konten"`
	Deskripsi string `json:"deskripsi"` // Alias for Konten
	FileURL   string `json:"file_url"`
	Kategori  string `json:"kategori"`
	Urutan    int    `json:"urutan"`
	IsActive  *bool  `json:"is_active"`
}

// CMS Informasi represents ms_informasi table
type Information struct {
	ID        int       `json:"id" gorm:"primaryKey;autoIncrement"`
	Judul     string    `json:"judul" gorm:"not null"`
	Konten    string    `json:"konten" gorm:"type:text"`
	ImageURL  string    `json:"image_url"`
	VideoURL  string    `json:"video_url"`
	Urutan    int       `json:"urutan" gorm:"default:0"`
	IsActive  bool      `json:"is_active" gorm:"default:true"`
	CreatedAt time.Time `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt time.Time `json:"updated_at" gorm:"autoUpdateTime"`
}

// TableName set table name for Information
func (Information) TableName() string {
	return "ms_informasi"
}

type CreateInformationRequest struct {
	Judul    string `json:"judul" binding:"required"`
	Konten   string `json:"konten" binding:"required"`
	ImageURL string `json:"image_url"`
	VideoURL string `json:"video_url"`
	Urutan   int    `json:"urutan"`
	IsActive *bool  `json:"is_active"`
}

// CMS VideoTutorial represents ms_video_tutorial table
type VideoTutorial struct {
	ID        int       `json:"id" gorm:"primaryKey;autoIncrement"`
	Type      string    `json:"type" gorm:"default:'youtube'"` // youtube, file
	Judul     string    `json:"judul" gorm:"not null"`
	Deskripsi string    `json:"deskripsi"`
	VideoURL  string    `json:"video_url" gorm:"not null"`
	Thumbnail string    `json:"thumbnail"`
	Urutan    int       `json:"urutan" gorm:"default:0"`
	IsActive  bool      `json:"is_active" gorm:"default:true"`
	CreatedAt time.Time `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt time.Time `json:"updated_at" gorm:"autoUpdateTime"`
}

// TableName set table name for VideoTutorial
func (VideoTutorial) TableName() string {
	return "ms_video_tutorial"
}

type CreateVideoTutorialRequest struct {
	Type      string `json:"type"`
	Judul     string `json:"judul" binding:"required"`
	Deskripsi string `json:"deskripsi"`
	VideoURL  string `json:"video_url" binding:"required"`
	Thumbnail string `json:"thumbnail"`
	Urutan    int    `json:"urutan"`
	IsActive  *bool  `json:"is_active"`
}
