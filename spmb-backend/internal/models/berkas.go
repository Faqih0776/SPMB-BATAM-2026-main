package models

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"
	"time"
)

// JSONMap is a custom type for storing JSON data in the database.
type JSONMap map[string]string

// Scan implements the sql.Scanner interface for reading from DB.
func (j *JSONMap) Scan(value interface{}) error {
	if value == nil {
		*j = JSONMap{}
		return nil
	}
	bytes, ok := value.([]byte)
	if !ok {
		return fmt.Errorf("failed to unmarshal JSONMap: expected []byte, got %T", value)
	}
	result := make(map[string]string)
	if err := json.Unmarshal(bytes, &result); err != nil {
		return err
	}
	*j = JSONMap(result)
	return nil
}

// Value implements the driver.Valuer interface for writing to DB.
func (j JSONMap) Value() (driver.Value, error) {
	if j == nil {
		return "{}", nil
	}
	b, err := json.Marshal(j)
	if err != nil {
		return nil, err
	}
	return string(b), nil
}

// AiAnalyzeRequest is the request payload for the AnalyzeDocument service method.
type AiAnalyzeRequest struct {
	IDPS            int    `json:"idps"`
	IDPesertaBerkas int    `json:"id_peserta_berkas"`
	FilePath        string `json:"file_path"`
	NamaBerkas      string `json:"nama_berkas"`
}

// AiPlaygroundRequest is the request payload for the Playground service method.
type AiPlaygroundRequest struct {
	FileContentBase64 string `json:"file_content_base64"`
	FileName          string `json:"file_name"`
	Prompt            string `json:"prompt"`
}

// MasterBerkas represents ms_berkas table
type MasterBerkas struct {
	ID          int       `json:"id" gorm:"column:id;primaryKey;autoIncrement"`
	NamaBerkas  string    `json:"nama_berkas" gorm:"column:nama_berkas;not null"`
	KodeBerkas  string    `json:"kode_berkas" gorm:"column:kode_berkas;unique;not null"`
	IsRequired  bool      `json:"is_required" gorm:"column:is_required;default:false"`
	TipeAllowed string    `json:"tipe_allowed" gorm:"column:tipe_allowed;default:pdf,jpg,jpeg,png"`
	MaxSizeKB   int       `json:"max_size_kb" gorm:"column:max_size_kb;default:512"`
	Keterangan  string    `json:"keterangan" gorm:"column:keterangan"`
	IsActive    bool      `json:"is_active" gorm:"column:is_active;default:true"`
	CreatedAt   time.Time `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt   time.Time `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`

	// Many-to-many: jalur yang berlaku untuk berkas ini
	// NULL/empty = berlaku untuk semua jalur
	JalurIDs []int `json:"jalur_ids" gorm:"-"` // diisi manual via query
}

// TableName set table name for MasterBerkas
func (MasterBerkas) TableName() string {
	return "ms_berkas"
}

// BerkasJalur represents ms_berkas_jalur junction table
type BerkasJalur struct {
	ID        int       `json:"id" gorm:"column:id;primaryKey;autoIncrement"`
	IDBerkas  int       `json:"id_berkas" gorm:"column:id_berkas;not null"`
	IDJalur   int       `json:"id_jalur" gorm:"column:id_jalur;not null"`
	CreatedAt time.Time `json:"created_at" gorm:"column:created_at;autoCreateTime"`
}

// TableName set table name for BerkasJalur
func (BerkasJalur) TableName() string {
	return "ms_berkas_jalur"
}

// PesertaBerkas represents tr_peserta_berkas table
type PesertaBerkas struct {
	ID             int             `json:"id" gorm:"column:id;primaryKey;autoIncrement"`
	IDPS           int             `json:"idps" gorm:"column:idps;not null"`
	IDBerkas       int             `json:"id_berkas" gorm:"column:id_berkas;not null"`
	FilePath       string          `json:"file_path" gorm:"column:file_path;not null"`
	FileSize       int             `json:"file_size" gorm:"column:file_size"`
	Status         string          `json:"status" gorm:"column:status;default:PENDING"` // PENDING, VERIFIED, REJECTED
	CatatanAdmin   string          `json:"catatan_admin" gorm:"column:catatan_admin"`
	CreatedAt      time.Time       `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt      time.Time       `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
	MasterBerkas   MasterBerkas    `json:"master_berkas" gorm:"foreignKey:IDBerkas"`
	AiVerification *AiVerification `json:"ai_verification,omitempty" gorm:"foreignKey:IDPesertaBerkas;references:ID"`
}

// TableName set table name for PesertaBerkas
func (PesertaBerkas) TableName() string {
	return "tr_peserta_berkas"
}

// MasterBerkasRequest for Create/Update Master Berkas
type MasterBerkasRequest struct {
	NamaBerkas  string `json:"nama_berkas" binding:"required"`
	KodeBerkas  string `json:"kode_berkas" binding:"required"`
	IsRequired  bool   `json:"is_required"`
	TipeAllowed string `json:"tipe_allowed"`
	MaxSizeKB   int    `json:"max_size_kb"`
	Keterangan  string `json:"keterangan"`
	IsActive    *bool  `json:"is_active"`
	// JalurIDs: daftar id jalur yang berlaku. Kosong/null = berlaku semua jalur
	JalurIDs []int `json:"jalur_ids"`
}
