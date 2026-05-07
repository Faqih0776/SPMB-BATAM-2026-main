package models

import "time"

// Sekolah merepresentasikan model sekolah
type Sekolah struct {
	ID               int                `json:"id" gorm:"column:id;primaryKey;autoIncrement:false"`
	NPSN             string             `json:"npsn" gorm:"column:npsn;uniqueIndex;size:20;not null"`
	NamaSekolah      string             `json:"nama_sekolah" gorm:"column:nama_sekolah;size:100;not null"`
	Jenjang          string             `json:"jenjang" gorm:"column:jenjang;size:10;not null"`
	Alamat           *string            `json:"alamat,omitempty" gorm:"column:alamat;type:text"`
	IDKelurahan      *int               `json:"idkelurahan,omitempty" gorm:"column:idkelurahan"`
	Lat              *float64           `json:"lat,omitempty" gorm:"column:lat;type:double"`
	Long             *float64           `json:"long,omitempty" gorm:"column:long;type:double"`
	NoTelp           *string            `json:"no_telp,omitempty" gorm:"column:no_telp;size:20"`
	Website          *string            `json:"website,omitempty" gorm:"column:website;size:255"`
	TotalQuota       int                `json:"total_quota" gorm:"column:total_quota;default:0"`
	QuotaZonasi      int                `json:"quota_zonasi" gorm:"column:quota_zonasi;default:0"`
	QuotaAfirmasi    int                `json:"quota_afirmasi" gorm:"column:quota_afirmasi;default:0"`
	QuotaPerpindahan int                `json:"quota_perpindahan" gorm:"column:quota_perpindahan;default:0"`
	QuotaPrestasi    int                `json:"quota_prestasi" gorm:"column:quota_prestasi;default:0"`
	Irisan           *string            `json:"irisan,omitempty" gorm:"column:irisan;type:text"`
	Photos           *string            `json:"photos,omitempty" gorm:"column:photos;type:text"` // JSON array of photo URLs
	Logo             *string            `json:"logo,omitempty" gorm:"column:logo;type:text"`   // Base64 or URL
	Status           int                `json:"status" gorm:"column:status;default:1"`
	Kecamatan        string             `json:"kecamatan,omitempty" gorm:"->"`
	CreatedAt        time.Time          `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt        time.Time          `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
	Version          int                `json:"version" gorm:"column:version;not null;default:1"`
	JalurQuotas      []SekolahPathQuota `json:"jalur_quotas,omitempty" gorm:"-"`
}

// TableName specifies the table name for Sekolah model
func (Sekolah) TableName() string {
	return "ms_sekolah"
}

// SekolahKuota merepresentasikan jatah per jalur di sekolah tertentu
type SekolahKuota struct {
	ID        int       `json:"id" gorm:"column:id;primaryKey"`
	IDSekolah int       `json:"idsekolah" gorm:"column:idsekolah;not null"`
	IDJalur   int       `json:"idjalur" gorm:"column:idjalur;not null"`
	Kuota     int       `json:"kuota" gorm:"column:kuota;default:0"`
	Terisi    int       `json:"terisi" gorm:"column:terisi;default:0"`
	CreatedAt time.Time `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt time.Time `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
}

func (SekolahKuota) TableName() string {
	return "ms_sekolah_kuota"
}

// SekolahWithQuota merepresentasikan sekolah dengan quota info
type SekolahWithQuota struct {
	Sekolah
	Labirisan       string     `json:"labirisan,omitempty"`
	JumlahTerdaftar int        `json:"jumlah_terdaftar"`
	TglTerkini      *time.Time `json:"tgl_terkini,omitempty"`
}

// SekolahDistance merepresentasikan sekolah dengan info jarak
type SekolahDistance struct {
	Sekolah
	Jarak float64 `json:"jarak_km" gorm:"column:jarak_km"`
}

// Kecamatan merepresentasikan model kecamatan
type Kecamatan struct {
	ID            int       `json:"id" gorm:"column:id;primaryKey;autoIncrement:false"`
	IDKecamatan   int       `json:"idkecamatan" gorm:"column:idkecamatan;uniqueIndex;not null"`
	NamaKecamatan string    `json:"nama_kecamatan" gorm:"column:nama_kecamatan;size:100;not null"`
	CreatedAt     time.Time `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt     time.Time `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
}

// TableName specifies the table name for Kecamatan model
func (Kecamatan) TableName() string {
	return "ms_kecamatan"
}

// Kelurahan merepresentasikan model kelurahan
type Kelurahan struct {
	ID            int       `json:"id" gorm:"column:id;primaryKey;autoIncrement:false"`
	IDKelurahan   int       `json:"idkelurahan" gorm:"column:idkelurahan;uniqueIndex;not null"`
	NamaKelurahan string    `json:"namekelurahan" gorm:"column:namekelurahan;size:100;not null"`
	IDKecamatan   int       `json:"idkecamatan" gorm:"column:idkecamatan;not null"`
	NamaKecamatan *string   `json:"nama_kecamatan,omitempty" gorm:"column:nama_kecamatan;size:100"`
	CreatedAt     time.Time `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt     time.Time `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
}

// TableName specifies the table name for Kelurahan model
func (Kelurahan) TableName() string {
	return "ms_kelurahan"
}

// JalurSPMB merepresentasikan model jalur SPMB
type JalurSPMB struct {
	ID                int32     `json:"idjalur" gorm:"column:idjalur;primaryKey;autoIncrement:false"`
	NamaJalur         string    `json:"nama_jalur" gorm:"column:nama_jalur;size:100;not null"`
	Jenjang           string    `json:"jenjang" gorm:"column:jenjang;size:10;not null"`
	TanggalBuka       time.Time `json:"tanggal_buka" gorm:"column:tanggal_buka;type:date;not null"`
	TanggalTutup      time.Time `json:"tanggal_tutup" gorm:"column:tanggal_tutup;type:date;not null"`
	TanggalPengumuman time.Time `json:"tanggal_pengumuman" gorm:"column:tanggal_pengumuman;type:date;not null"`
	Status            int       `json:"status" gorm:"column:status;default:1"`
	Kuota             int       `json:"kuota" gorm:"column:kuota;not null;default:0"`
	Deskripsi         string    `json:"deskripsi" gorm:"column:deskripsi;type:text"`
	UrutanTahap       int       `json:"urutan_tahap" gorm:"column:urutan_tahap;default:1"`
	CreatedAt         time.Time `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt         time.Time `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
}

// PenetapanSekolah merepresentasikan status finalisasi kelulusan per sekolah per jalur
type PenetapanSekolah struct {
	SekolahID        int        `json:"sekolah_id" gorm:"column:sekolah_id;primaryKey"`
	IDJalur          int        `json:"idjalur" gorm:"column:idjalur;primaryKey"`
	Status           string     `json:"status" gorm:"column:status;default:'OPEN'"`
	AdminID          *int       `json:"admin_id,omitempty" gorm:"column:admin_id"` // Kepala Sekolah
	TanggalPenetapan *time.Time `json:"tanggal_penetapan,omitempty" gorm:"column:tanggal_penetapan"`
	CreatedAt        time.Time  `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt        time.Time  `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
}

func (PenetapanSekolah) TableName() string {
	return "tr_penetapan_sekolah"
}

// TableName specifies the table name for JalurSPMB model
func (JalurSPMB) TableName() string {
	return "ms_jalurspmb"
}

// Pengaduan merepresentasikan model pengaduan
type Pengaduan struct {
	ID             int                 `json:"id" gorm:"column:id;primaryKey;autoIncrement:false"`
	TicketNo       string              `json:"ticket_no" gorm:"column:ticket_no;size:50;unique"`
	NIK            string              `json:"nik" gorm:"column:nik;size:16;not null"`
	Target         string              `json:"target" gorm:"column:target;type:enum('SEKOLAH_1','SEKOLAH_2','DINAS');default:'DINAS'"`
	IDPS           *int                `json:"idps,omitempty" gorm:"column:idps"`
	Nama           string              `json:"nama" gorm:"column:nama;size:100;not null"`
	Email          *string             `json:"email,omitempty" gorm:"column:email;size:100"`
	NoHP           string              `json:"no_hp" gorm:"column:no_hp;size:15;not null"`
	IsiPengaduan   string              `json:"pengaduan" gorm:"column:pengaduan;type:text;not null"`
	FileKTP        *string             `json:"file_ktp,omitempty" gorm:"column:file_ktp;size:255"`
	Status         string              `json:"status" gorm:"column:status;default:'OPEN'"` // OPEN, IN_PROGRESS, RESOLVED, CLOSED
	Balasan        string              `json:"balasan" gorm:"column:balasan;type:text"`    // Deprecated: used for single reply mode
	AdminID        *int                `json:"admin_id,omitempty" gorm:"column:admin_id"`
	PilihanSekolah int                 `json:"pilihan_sekolah" gorm:"column:pilihan_sekolah;default:1"`
	SekolahID      *int                `json:"sekolah_id,omitempty" gorm:"column:sekolah_id"`
	Subjek         string              `json:"subjek" gorm:"column:subjek;size:255"`
	NamaSekolah    string              `json:"nama_sekolah,omitempty" gorm:"-"`
	AdminName      string              `json:"admin_name,omitempty" gorm:"->"`
	AdminEmail     string              `json:"admin_email,omitempty" gorm:"->"`
	Responses      []PengaduanResponse `json:"responses,omitempty" gorm:"foreignKey:PengaduanID"`
	CreatedAt      time.Time           `json:"created_at" gorm:"column:created_at;autoCreateTime"`
}

type PengaduanResponse struct {
	ID          int       `json:"id" gorm:"column:id;primaryKey"`
	PengaduanID int       `json:"pengaduan_id" gorm:"column:pengaduan_id"`
	SenderType  string    `json:"sender_type" gorm:"column:sender_type;type:enum('PESERTA','ADMIN')"`
	SenderID    int       `json:"sender_id" gorm:"column:sender_id"`
	Pesan       string    `json:"pesan" gorm:"column:pesan;type:text"`
	SenderName  string    `json:"sender_name,omitempty" gorm:"-"`
	CreatedAt   time.Time `json:"created_at" gorm:"column:created_at;autoCreateTime"`
}

func (PengaduanResponse) TableName() string {
	return "pengaduan_responses"
}

// TableName specifies the table name for Pengaduan model
func (Pengaduan) TableName() string {
	return "pengaduan"
}

// PeriodDates merepresentasikan periode pendaftaran
type PeriodDates struct {
	StartDate string `json:"start_date"`
	EndDate   string `json:"end_date"`
}

// Jalur merepresentasikan model jalur pendaftaran
type Jalur struct {
	ID                int        `json:"id" gorm:"column:id;primaryKey;autoIncrement:false"`
	IDJalur           int        `json:"idjalur" gorm:"column:idjalur;not null"`
	NamaJalur         string     `json:"nama_jalur" gorm:"column:nama_jalur;size:100"`
	KodeJalur         string     `json:"kode_jalur" gorm:"column:kode_jalur;size:50"`
	Jenjang           string     `json:"jenjang" gorm:"column:jenjang;size:10"`
	Kuota             int        `json:"kuota" gorm:"column:kuota"`
	Deskripsi         string     `json:"deskripsi" gorm:"column:deskripsi;type:text"`
	TanggalBuka       *time.Time `json:"tanggal_buka" gorm:"column:tanggal_buka;type:date"`
	TanggalTutup      *time.Time `json:"tanggal_tutup" gorm:"column:tanggal_tutup;type:date"`
	TanggalPengumuman *time.Time `json:"tanggal_pengumuman" gorm:"column:tanggal_pengumuman;type:date"`
	TanggalMulai      *time.Time `json:"tanggal_mulai,omitempty" gorm:"column:tanggal_mulai"`
	TanggalSelesai    *time.Time `json:"tanggal_selesai,omitempty" gorm:"column:tanggal_selesai"`
	Status            int        `json:"status" gorm:"column:status"`
	CreatedAt         time.Time  `json:"created_at" gorm:"column:metatime;autoCreateTime"`
	UpdatedAt         time.Time  `json:"updated_at" gorm:"column:metatime;autoUpdateTime"`
}

// TableName specifies the table name for Jalur model
func (Jalur) TableName() string {
	return "ps_jalur"
}

// PengaduanRequest merepresentasikan request untuk pengaduan
type PengaduanRequest struct {
	NIK            string  `json:"nik" binding:"required,len=16"`
	Nama           string  `json:"nama" binding:"required,min=3"`
	Email          *string `json:"email,omitempty" binding:"omitempty,email"`
	NoHP           string  `json:"no_hp" binding:"required,min=10,max=15"`
	IsiPengaduan   string  `json:"pengaduan" binding:"required,min=5"`
	FileKTP        *string `json:"file_ktp,omitempty"`
	PilihanSekolah int     `json:"pilihan_sekolah"`
	SekolahID      *int    `json:"sekolah_id,omitempty"`
	Target         string  `json:"target" binding:"required,oneof=SEKOLAH_1 SEKOLAH_2 DINAS"`
	Subjek         string  `json:"subjek" binding:"required"`
}

// Master Data Models
type Agama struct {
	ID        int    `json:"id" gorm:"column:id;primaryKey;autoIncrement:false"`
	IDAgama   int    `json:"idagama" gorm:"column:idagama;uniqueIndex;not null"`
	NamaAgama string `json:"nama_agama" gorm:"column:nama_agama;size:50;not null"`
}

// TableName specifies the table name for Agama model
func (Agama) TableName() string {
	return "ms_agama"
}

type Pekerjaan struct {
	ID            int    `json:"id" gorm:"column:id;primaryKey;autoIncrement:false"`
	IDPekerjaan   int    `json:"idpekerjaan" gorm:"column:idpekerjaan;uniqueIndex;not null"`
	NamaPekerjaan string `json:"nama_pekerjaan" gorm:"column:nama_pekerjaan;size:100;not null"`
}

// TableName specifies the table name for Pekerjaan model
func (Pekerjaan) TableName() string {
	return "ms_pekerjaan"
}

type Pendidikan struct {
	ID             int    `json:"id" gorm:"column:id;primaryKey;autoIncrement:false"`
	IDPendidikan   int    `json:"idpendidikan" gorm:"column:idpendidikan;uniqueIndex;not null"`
	NamaPendidikan string `json:"nama_pendidikan" gorm:"column:nama_pendidikan;size:100;not null"`
}

// TableName specifies the table name for Pendidikan model
func (Pendidikan) TableName() string {
	return "ms_pendidikan"
}

type Khusus struct {
	ID         int    `json:"id" gorm:"column:id;primaryKey;autoIncrement:false"`
	IDKhusus   int    `json:"idkhusus" gorm:"column:idkhusus;uniqueIndex;not null"`
	NamaKhusus string `json:"nama_khusus" gorm:"column:nama_khusus;size:100;not null"`
}

// TableName specifies the table name for Khusus model
func (Khusus) TableName() string {
	return "ms_khusus"
}

type Transport struct {
	ID            int    `json:"id" gorm:"column:id;primaryKey;autoIncrement:false"`
	IDTransport   int    `json:"idtransport" gorm:"column:idtransport;uniqueIndex;not null"`
	NamaTransport string `json:"nama_transport" gorm:"column:nama_transport;size:100;not null"`
}

// TableName specifies the table name for Transport model
func (Transport) TableName() string {
	return "ms_transport"
}

type Irisan struct {
	ID         int    `json:"id" gorm:"column:id;primaryKey;autoIncrement:false"`
	IDIrisan   int    `json:"idirisan" gorm:"column:idirisan;uniqueIndex;not null"`
	NamaIrisan string `json:"nama_irisan" gorm:"column:nama_irisan;size:100;not null"`
}

// TableName specifies the table name for Irisan model
func (Irisan) TableName() string {
	return "ms_irisan"
}
