package models

import "time"

// Peserta merepresentasikan model peserta SPMB
type Peserta struct {
	ID                int       `json:"id" gorm:"column:id;primaryKey;autoIncrement:false"`
	IDPS              int32     `json:"idps" gorm:"column:idps;uniqueIndex;not null"`
	NoPendaftaran     string    `json:"no_pendaftaran" gorm:"column:no_pendaftaran;uniqueIndex;size:50"`
	Token             *string   `json:"token,omitempty" gorm:"column:token"`
	NIK               string    `json:"nik" gorm:"column:nik;uniqueIndex;size:16;not null"`
	NISN              *string   `json:"nisn,omitempty" gorm:"column:nisn;size:20"`
	NamaLengkap       string    `json:"nama_lengkap" gorm:"column:nama_lengkap;size:100;not null"`
	NamaPanggilan     string    `json:"nama_panggilan" gorm:"column:nama_panggilan;size:50"`
	TempatLahir       string    `json:"tempat_lahir" gorm:"column:tempat_lahir;size:50;not null"`
	TanggalLahir      time.Time `json:"tanggal_lahir" gorm:"column:tanggal_lahir;type:date;not null"`
	JenisKelamin      string    `json:"jenis_kelamin" gorm:"column:jenis_kelamin;size:1;not null"`
	IDAgama           int       `json:"idagama" gorm:"column:idagama;not null"`
	Alamat            *string   `json:"alamat,omitempty" gorm:"column:alamat;type:text"`
	IDKelurahan       *int      `json:"idkelurahan,omitempty" gorm:"column:idkelurahan"`
	Lat               *float64  `json:"lat,omitempty" gorm:"column:lat;type:double"`
	Long              *float64  `json:"long,omitempty" gorm:"column:long;type:double"`
	AsalSekolah       *string   `json:"asal_sekolah,omitempty" gorm:"column:asal_sekolah;size:100"`
	NamaAyah          *string   `json:"nama_ayah,omitempty" gorm:"column:nama_ayah;size:100"`
	NIKAyah           *string   `json:"nik_ayah,omitempty" gorm:"column:nik_ayah;size:16"`
	StatusAyah        string    `json:"status_ayah" gorm:"column:status_ayah;size:20;default:'hidup'"` // hidup / meninggal
	PekerjaanAyah     *int      `json:"pekerjaan_ayah,omitempty" gorm:"column:pekerjaan_ayah"`
	PendidikanAyah    *int      `json:"pendidikan_ayah,omitempty" gorm:"column:pendidikan_ayah"`
	NamaIbu           *string   `json:"nama_ibu,omitempty" gorm:"column:nama_ibu;size:100"`
	NIKIbu            *string   `json:"nik_ibu,omitempty" gorm:"column:nik_ibu;size:16"`
	StatusIbu         string    `json:"status_ibu" gorm:"column:status_ibu;size:20;default:'hidup'"` // hidup / meninggal
	PekerjaanIbu      *int      `json:"pekerjaan_ibu,omitempty" gorm:"column:pekerjaan_ibu"`
	PendidikanIbu     *int      `json:"pendidikan_ibu,omitempty" gorm:"column:pendidikan_ibu"`
	NoHPAyah          *string   `json:"no_hp_ayah,omitempty" gorm:"column:no_hp_ayah;size:15"`
	AlamatAyah        *string   `json:"alamat_ayah,omitempty" gorm:"column:alamat_ayah;type:text"`
	NoHPIbu           *string   `json:"no_hp_ibu,omitempty" gorm:"column:no_hp_ibu;size:15"`
	AlamatIbu         *string   `json:"alamat_ibu,omitempty" gorm:"column:alamat_ibu;type:text"`
	NoHP              *string   `json:"no_hp,omitempty" gorm:"column:no_hp;size:15"`
	AlamatNoHP        *string   `json:"alamat_no_hp,omitempty" gorm:"column:alamat_no_hp;type:text"`
	KIP               *string   `json:"kip,omitempty" gorm:"column:kip;size:50"`
	PKH               *string   `json:"pkh,omitempty" gorm:"column:pkh;size:50"`
	KurangMampu       int       `json:"kurang_mampu" gorm:"column:kurang_mampu;default:0"`
	Desil             int       `json:"desil" gorm:"column:desil;default:0"`
	Transportasi      *int      `json:"transportasi,omitempty" gorm:"column:transportasi"`
	Khusus            int       `json:"khusus" gorm:"column:khusus;default:0"`
	KeteranganKhusus  *string   `json:"keterangan_khusus,omitempty" gorm:"column:keterangan_khusus;type:text"`
	CompleteDataDiri  int       `json:"complete_datadiri" gorm:"column:complete_datadiri;default:0"`
	CompletePerwalian int       `json:"complete_perwalian" gorm:"column:complete_perwalian;default:0"`
	CompleteBerkas    int       `json:"complete_berkas" gorm:"column:complete_berkas;default:0"`
	CompletePrestasi  int       `json:"complete_prestasi" gorm:"column:complete_prestasi;default:0"`
	// URL file berkas di MinIO/S3
	BerkasKK                 *string   `json:"berkas_kk,omitempty" gorm:"column:berkas_kk"`
	BerkasAkte               *string   `json:"berkas_akte,omitempty" gorm:"column:berkas_akte"`
	BerkasKIP                *string   `json:"berkas_kip,omitempty" gorm:"column:berkas_kip"`
	BerkasPKH                *string   `json:"berkas_pkh,omitempty" gorm:"column:berkas_pkh"`
	BerkasKurangMampu        *string   `json:"berkas_kurang_mampu,omitempty" gorm:"column:berkas_kurang_mampu"`
	BerkasRaport             *string   `json:"berkas_raport,omitempty" gorm:"column:berkas_raport"`
	BerkasSKL                *string   `json:"berkas_skl,omitempty" gorm:"column:berkas_skl"`
	BerkasSertifikatPrestasi *string   `json:"berkas_sertifikat_prestasi,omitempty" gorm:"column:berkas_sertifikat_prestasi"`
	IDSekolah1               *int      `json:"idsekolah1,omitempty" gorm:"column:idsekolah1"`
	IDSekolah2               *int      `json:"idsekolah2,omitempty" gorm:"column:idsekolah2"`
	IDSekolah3               *int      `json:"idsekolah3,omitempty" gorm:"column:idsekolah3"`
	IDJalur                  *int32    `json:"idjalur,omitempty" gorm:"column:idjalur"`
	SelfKonfirmation         int       `json:"self_konfirmation" gorm:"column:self_konfirmation;default:0"`
	StatusBerkas             string    `json:"status_berkas" gorm:"column:status_berkas;size:20;default:PENDING"`
	AgeSpecialCase           int       `json:"age_special_case" gorm:"column:age_special_case;default:0"`
	CatatanBerkas            *string   `json:"catatan_berkas,omitempty" gorm:"column:catatan_berkas;type:text"`
	CreatedAt                time.Time `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt                time.Time `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
	Version                  int       `json:"version" gorm:"column:version;not null;default:1"`
	VerifiedByID             *int      `json:"verified_by_id" gorm:"column:verified_by_id"`
	Kelurahan                string    `json:"kelurahan" gorm:"column:kelurahan;->"`
	Kecamatan                string    `json:"kecamatan" gorm:"column:kecamatan;->"`
	SekolahDiterima          string    `json:"sekolah_diterima" gorm:"column:sekolah_diterima;->"`
	JalurDiterima            string    `json:"jalur_diterima" gorm:"column:jalur_diterima;->"`
	PilihanDiterima          int       `json:"pilihan_diterima" gorm:"column:pilihan_diterima;->"`
	NamaSekolah1             string    `json:"nama_sekolah1" gorm:"column:nama_sekolah1;->"`
	NamaSekolah2             string    `json:"nama_sekolah2" gorm:"column:nama_sekolah2;->"`
	NamaSekolah3             string    `json:"nama_sekolah3" gorm:"column:nama_sekolah3;->"`
	Foto                     *string   `json:"foto,omitempty" gorm:"column:foto"`
	Jenjang                  string    `json:"jenjang" gorm:"column:jenjang;->"`
	// Poin 14 & 16: Data Pendidikan Sebelumnya & Wilayah
	BerasalDariTK *bool   `json:"berasal_dari_tk,omitempty" gorm:"column:berasal_dari_tk;default:false"`
	AsalTK        *string `json:"asal_tk,omitempty" gorm:"column:asal_tk;size:100"`
	Kota          *string `json:"kota,omitempty" gorm:"column:kota;size:100"`
	Provinsi      *string `json:"provinsi,omitempty" gorm:"column:provinsi;size:100"`
	GenderConfirm *bool   `json:"gender_confirm,omitempty" gorm:"column:gender_confirm;default:false"`

	// Jalur Prestasi (Juknis 2026/2027)
	NilaiRaporAvg       float64 `json:"nilai_rapor_avg" gorm:"column:nilai_rapor_avg;type:decimal(5,2);default:0"`
	SkorAkademik        int     `json:"skor_akademik" gorm:"column:skor_akademik;default:0"`
	SkorNonAkademik     int     `json:"skor_non_akademik" gorm:"column:skor_non_akademik;default:0"`
	AcademicSelected    bool    `json:"academic_selected" gorm:"column:academic_selected;default:true"`
	NonAcademicSelected bool    `json:"non_academic_selected" gorm:"column:non_academic_selected;default:true"`
	RaporBand           string  `json:"rapor_band" gorm:"column:rapor_band;size:20"`
	PrestasiItemsJSON   string  `json:"-" gorm:"column:prestasi_items_json;type:longtext"`
	TingkatPrestasi     string  `json:"tingkat_prestasi" gorm:"column:tingkat_prestasi;size:50"`
	JenisJuara          string  `json:"jenis_juara" gorm:"column:jenis_juara;size:20"`
	JenisPrestasi       string  `json:"jenis_prestasi" gorm:"column:jenis_prestasi;size:30"`
	KategoriPrestasi    string  `json:"kategori_prestasi" gorm:"column:kategori_prestasi;size:30"`
	KategoriTKA         string  `json:"kategori_tka" gorm:"column:kategori_tka;size:20"`
	SkorTKA             int     `json:"skor_tka" gorm:"column:skor_tka;default:0"`
	SkorOSIS            int     `json:"skor_osis" gorm:"column:skor_osis;default:0"`
	SkorPramuka         int     `json:"skor_pramuka" gorm:"column:skor_pramuka;default:0"`
	TotalSkorPrestasi   float64 `json:"total_skor_prestasi" gorm:"column:total_skor_prestasi;type:decimal(10,2);default:0"`

	// Status Verifikasi Per Bagian
	StatusBiodata  string  `json:"status_biodata" gorm:"column:status_biodata;size:20;default:PENDING"`
	AlasanBiodata  *string `json:"alasan_biodata,omitempty" gorm:"column:alasan_biodata;type:text"`
	StatusOrangTua string  `json:"status_orang_tua" gorm:"column:status_orang_tua;size:20;default:PENDING"`
	AlasanOrangTua *string `json:"alasan_orang_tua,omitempty" gorm:"column:alasan_orang_tua;type:text"`
	StatusAlamat   string  `json:"status_alamat" gorm:"column:status_alamat;size:20;default:PENDING"`
	AlasanAlamat   *string `json:"alasan_alamat,omitempty" gorm:"column:alasan_alamat;type:text"`
}

// TableName specifies the table name for Peserta model
func (Peserta) TableName() string {
	return "ps_spmb"
}

// GetFotoURL mendapatkan URL foto profil
func (p *Peserta) GetFotoURL() string {
	if p.Foto != nil {
		return *p.Foto
	}
	return ""
}

// DataDiriRequest merepresentasikan request untuk update data diri
type DataDiriRequest struct {
	NamaLengkap      string    `json:"nama_lengkap" binding:"required"`
	TempatLahir      string    `json:"tempat_lahir" binding:"required"`
	TanggalLahir     time.Time `json:"tanggal_lahir" binding:"required"`
	JenisKelamin     string    `json:"jenis_kelamin" binding:"required,oneof=L P"`
	IDAgama          int       `json:"idagama" binding:"required"`
	NISN             *string   `json:"nisn,omitempty"`
	Alamat           *string   `json:"alamat,omitempty"`
	IDKelurahan      *int      `json:"idkelurahan,omitempty"`
	Lat              *float64  `json:"lat,omitempty"`
	Long             *float64  `json:"long,omitempty"`
	AsalSekolah      *string   `json:"asal_sekolah,omitempty"`
	KIP              *string   `json:"kip,omitempty"`
	PKH              *string   `json:"pkh,omitempty"`
	KurangMampu      int       `json:"kurang_mampu"`
	Desil            int       `json:"desil"`
	Transportasi     *int      `json:"transportasi,omitempty"`
	Khusus           int       `json:"khusus"`
	KeteranganKhusus *string   `json:"keterangan_khusus,omitempty"`
	// Poin 14 & 16: Data Pendidikan Sebelumnya & Wilayah
	BerasalDariTK *bool   `json:"berasal_dari_tk,omitempty"`
	AsalTK        *string `json:"asal_tk,omitempty"`
	Kota          *string `json:"kota,omitempty"`
	Provinsi      *string `json:"provinsi,omitempty"`
	GenderConfirm *bool   `json:"gender_confirm,omitempty"`

	// Achievement fields
	NilaiRaporAvg    float64 `json:"nilai_rapor_avg"`
	TingkatPrestasi  string  `json:"tingkat_prestasi"`
	JenisJuara       string  `json:"jenis_juara"`
	JenisPrestasi    string  `json:"jenis_prestasi"`
	KategoriPrestasi string  `json:"kategori_prestasi"`
	KategoriTKA      string  `json:"kategori_tka"`
}

type PrestasiRequest struct {
	AcademicSelected    bool           `json:"academic_selected"`
	NonAcademicSelected bool           `json:"non_academic_selected"`
	NilaiRaporAvg       float64        `json:"nilai_rapor_avg"`
	RaporBand           string         `json:"rapor_band"`
	TingkatPrestasi     string         `json:"tingkat_prestasi"`
	JenisJuara          string         `json:"jenis_juara"`
	JenisPrestasi       string         `json:"jenis_prestasi"`
	KategoriPrestasi    string         `json:"kategori_prestasi"`
	KategoriTKA         string         `json:"kategori_tka"`
	PrestasiItems       []PrestasiItem `json:"prestasi_items,omitempty"`
}

// PrestasiItem merepresentasikan 1 item prestasi/dokumen pada jalur prestasi.
type PrestasiItem struct {
	ClientID            string  `json:"client_id,omitempty"`
	DocID               int     `json:"doc_id,omitempty"`
	Nama                string  `json:"nama,omitempty"`
	Section             string  `json:"section,omitempty"`
	GroupKey            string  `json:"group_key,omitempty"`
	AcademicSelected    bool    `json:"academic_selected,omitempty"`
	NonAcademicSelected bool    `json:"non_academic_selected,omitempty"`
	RaporBand           string  `json:"rapor_band,omitempty"`
	JenisPrestasi       string  `json:"jenis_prestasi,omitempty"`
	TingkatPrestasi     string  `json:"tingkat_prestasi,omitempty"`
	JenisJuara          string  `json:"jenis_juara,omitempty"`
	KategoriPrestasi    string  `json:"kategori_prestasi,omitempty"`
	KategoriTKA         string  `json:"kategori_tka,omitempty"`
	FileURL             string  `json:"file_url,omitempty"`
	OriginalFilename    string  `json:"original_filename,omitempty"`
	Catatan             string  `json:"catatan,omitempty"`
	Nilai               float64 `json:"nilai,omitempty"`
	Status              string  `json:"status,omitempty"`
}

// PerwalianRequest merepresentasikan request untuk update data perwalian
type PerwalianRequest struct {
	NamaAyah       *string `json:"nama_ayah,omitempty"`
	NIKAyah        *string `json:"nik_ayah,omitempty"`
	StatusAyah     string  `json:"status_ayah,omitempty"` // hidup / meninggal
	PekerjaanAyah  *int    `json:"pekerjaan_ayah,omitempty"`
	PendidikanAyah *int    `json:"pendidikan_ayah,omitempty"`
	NamaIbu        *string `json:"nama_ibu,omitempty"`
	NIKIbu         *string `json:"nik_ibu,omitempty"`
	StatusIbu      string  `json:"status_ibu,omitempty"` // hidup / meninggal
	PekerjaanIbu   *int    `json:"pekerjaan_ibu,omitempty"`
	PendidikanIbu  *int    `json:"pendidikan_ibu,omitempty"`
	NoHPAyah       *string `json:"no_hp_ayah,omitempty"`
	AlamatAyah     *string `json:"alamat_ayah,omitempty"`
	NoHPIbu        *string `json:"no_hp_ibu,omitempty"`
	AlamatIbu      *string `json:"alamat_ibu,omitempty"`
	NoHP           *string `json:"no_hp,omitempty"`
	AlamatNoHP     *string `json:"alamat_no_hp,omitempty"`
}

// SchoolSelectionRequest merepresentasikan request untuk pilihan sekolah
type SchoolSelectionRequest struct {
	IDSekolah1 *int   `json:"idsekolah1" binding:"required"`
	IDSekolah2 *int   `json:"idsekolah2,omitempty"`
	IDSekolah3 *int   `json:"idsekolah3,omitempty"`
	IDJalur    *int32 `json:"idjalur,omitempty"`
}

// StatusResponse merepresentasikan response status pendaftaran
type StatusResponse struct {
	IDPS              int     `json:"idps"`
	NoPendaftaran     string  `json:"no_pendaftaran"`
	NamaLengkap       string  `json:"nama_lengkap"`
	Jenjang           string  `json:"jenjang"`
	StatusBerkas      string  `json:"status_berkas"`
	CatatanBerkas     *string `json:"catatan_berkas,omitempty"`
	StatusBiodata     string  `json:"status_biodata"`
	AlasanBiodata     *string `json:"alasan_biodata,omitempty"`
	StatusOrangTua    string  `json:"status_orang_tua"`
	AlasanOrangTua    *string `json:"alasan_orang_tua,omitempty"`
	StatusAlamat      string  `json:"status_alamat"`
	AlasanAlamat      *string `json:"alasan_alamat,omitempty"`
	PengumumanTerbuka bool    `json:"pengumuman_terbuka"`
	CompleteDataDiri  int     `json:"complete_datadiri"`
	CompletePerwalian int     `json:"complete_perwalian"`
	CompleteBerkas    int     `json:"complete_berkas"`
	CompletePrestasi  int     `json:"complete_prestasi"`
	IDJalur           *int32  `json:"idjalur,omitempty"`
	NamaJalur         string  `json:"nama_jalur"`
	KodeJalur         string  `json:"kode_jalur"`
	IDSekolah1        *int    `json:"idsekolah1,omitempty"`
	NamaSekolah1      string  `json:"nama_sekolah1"`
	IDSekolah2        *int    `json:"idsekolah2,omitempty"`
	NamaSekolah2      string  `json:"nama_sekolah2"`
	IDSekolah3        *int    `json:"idsekolah3,omitempty"`
	NamaSekolah3      string  `json:"nama_sekolah3"`
	SelfKonfirmation  int     `json:"self_konfirmation"`
	// Flat accepted school fields (always populated if DITERIMA — easier for frontend to consume)
	SekolahDiterima string `json:"sekolah_diterima,omitempty"`
	JalurDiterima   string `json:"jalur_diterima,omitempty"`
	// Nested object (may be omitted; use flat fields as primary source)
	Sekolah *SekolahDiterima `json:"sekolah,omitempty"`

	// Announcement Config Details
	TanggalKelulusan *time.Time `json:"tanggal_kelulusan,omitempty"`
	TanggalDiterima  *time.Time `json:"tanggal_diterima,omitempty"`
	TanggalDitolak   *time.Time `json:"tanggal_ditolak,omitempty"`
	Keterangan       string     `json:"keterangan,omitempty"`

	// Achievement fields
	NilaiRaporAvg       float64         `json:"nilai_rapor_avg"`
	SkorAkademik        int             `json:"skor_akademik"`
	SkorNonAkademik     int             `json:"skor_non_akademik"`
	SkorTKA             int             `json:"skor_tka"`
	SkorOSIS            int             `json:"skor_osis"`
	SkorPramuka         int             `json:"skor_pramuka"`
	TotalSkorPrestasi   float64         `json:"total_skor_prestasi"`
	AcademicSelected    bool            `json:"academic_selected"`
	NonAcademicSelected bool            `json:"non_academic_selected"`
	RaporBand           string          `json:"rapor_band"`
	TingkatPrestasi     string          `json:"tingkat_prestasi"`
	JenisJuara          string          `json:"jenis_juara"`
	JenisPrestasi       string          `json:"jenis_prestasi"`
	KategoriPrestasi    string          `json:"kategori_prestasi"`
	KategoriTKA         string          `json:"kategori_tka"`
	PrestasiItems       []PrestasiItem  `json:"prestasi_items,omitempty"`
	PrestasiNilai       []PrestasiNilai `json:"prestasi_nilai,omitempty"`

	// Prestasi Document Status
	PrestasiDocStatuses []PrestasiDocStatus `json:"prestasi_doc_statuses,omitempty"`
	RaportUrl           string              `json:"raport_url,omitempty"`
}

// SekolahDiterima merepresentasikan sekolah yang diterima
type SekolahDiterima struct {
	IDSekolah   int    `json:"idsekolah"`
	NamaSekolah string `json:"nama_sekolah"`
	Jalur       string `json:"jalur"`
}

// MyRankingResponse merepresentasikan posisi ranking peserta di jalurnya
type MyRankingResponse struct {
	Ranking         int     `json:"ranking"`
	Total           int     `json:"total"`
	Kuota           int     `json:"kuota"`
	StatusRanking   string  `json:"status_ranking"` // LOLOS | CADANGAN | MENUNGGU
	JarakKm         float64 `json:"jarak_km"`
	JarakDisplay    string  `json:"jarak_display"`
	NamaJalur       string  `json:"nama_jalur"`
	NamaSekolah     string  `json:"nama_sekolah"`
	IsDistanceBased bool    `json:"is_distance_based"`
}

// BerkasUpload merepresentasikan file berkas yang diupload
type BerkasUpload struct {
	NamaBerkas string `json:"nama_berkas"`
	FilePath   string `json:"file_path"`
	FileSize   int64  `json:"file_size"`
	FileType   string `json:"file_type"`
}

// BerkasRequest merepresentasikan request untuk upload berkas
type BerkasRequest struct {
	KK                 *BerkasUpload `json:"kk,omitempty"`
	Akte               *BerkasUpload `json:"akte,omitempty"`
	KIP                *BerkasUpload `json:"kip,omitempty"`
	PKH                *BerkasUpload `json:"pkh,omitempty"`
	KurangMampu        *BerkasUpload `json:"kurang_mampu,omitempty"`
	Raport             *BerkasUpload `json:"raport,omitempty"`
	SKL                *BerkasUpload `json:"skl,omitempty"`
	SertifikatPrestasi *BerkasUpload `json:"sertifikat_prestasi,omitempty"`
}

// JalurValidationRequest merepresentasikan request validasi jalur
type JalurValidationRequest struct {
	PesertaID int    `json:"peserta_id" binding:"required"`
	SekolahID int    `json:"sekolah_id" binding:"required"`
	JalurID   int    `json:"jalur_id" binding:"required"`
	JalurKode string `json:"jalur_kode" binding:"required,oneof=zonasi afirmasi mutasi prestasi"`
}

// JalurInfo merepresentasikan informasi jalur
type JalurInfo struct {
	ID         int     `json:"id"`
	NamaJalur  string  `json:"nama_jalur"`
	KodeJalur  string  `json:"kode_jalur"`
	Kuota      int     `json:"kuota"`
	Terisi     int     `json:"terisi"`
	Sisa       int     `json:"sisa"`
	Persentase float64 `json:"persentase"`
	Status     string  `json:"status"` // available, full, closed
}

// PrestasiDoc merepresentasikan dokumen prestasi peserta
type PrestasiDoc struct {
	ID                         int        `json:"id" gorm:"column:id;primaryKey;autoIncrement"`
	IDPS                       int        `json:"idps" gorm:"column:idps;not null;index"`
	ClientID                   string     `json:"client_id" gorm:"column:client_id;size:64"`
	ItemName                   string     `json:"item_name" gorm:"column:item_name;size:255"`
	Section                    string     `json:"section" gorm:"column:section;size:32"`
	JenisPrestasi              string     `json:"jenis_prestasi" gorm:"column:jenis_prestasi;size:30"`
	TingkatPrestasi            string     `json:"tingkat_prestasi" gorm:"column:tingkat_prestasi;size:50"`
	JenisJuara                 string     `json:"jenis_juara" gorm:"column:jenis_juara;size:20"`
	KategoriPrestasi           string     `json:"kategori_prestasi" gorm:"column:kategori_prestasi;size:30"`
	KategoriTKA                string     `json:"kategori_tka" gorm:"column:kategori_tka;size:20"`
	GroupKey                   string     `json:"group_key" gorm:"column:group_key;size:128"`
	Nilai                      float64    `json:"nilai" gorm:"column:nilai;default:0"`
	Catatan                    *string    `json:"catatan,omitempty" gorm:"column:catatan;type:text"`
	FileURL                    string     `json:"file_url" gorm:"column:file_url;not null"`
	OriginalFilename           string     `json:"original_filename" gorm:"column:original_filename"`
	UploadedAt                 time.Time  `json:"uploaded_at" gorm:"column:uploaded_at;autoCreateTime"`
	PesertaUploaded            bool       `json:"peserta_uploaded" gorm:"column:peserta_uploaded;default:true"`
	SekolahVerified            bool       `json:"sekolah_verified" gorm:"column:sekolah_verified;default:false"`
	SekolahVerifiedAt          *time.Time `json:"sekolah_verified_at,omitempty" gorm:"column:sekolah_verified_at"`
	SekolahNotes               *string    `json:"sekolah_notes,omitempty" gorm:"column:sekolah_notes;type:text"`
	DinasVerified              bool       `json:"dinas_verified" gorm:"column:dinas_verified;default:false"`
	DinasVerifiedAt            *time.Time `json:"dinas_verified_at,omitempty" gorm:"column:dinas_verified_at"`
	DinasNotes                 *string    `json:"dinas_notes,omitempty" gorm:"column:dinas_notes;type:text"`
	SuperAdminVerified         bool       `json:"super_admin_verified" gorm:"column:super_admin_verified;default:false"`
	SuperAdminVerifiedAt       *time.Time `json:"super_admin_verified_at,omitempty" gorm:"column:super_admin_verified_at"`
	SuperAdminNotes            *string    `json:"super_admin_notes,omitempty" gorm:"column:super_admin_notes;type:text"`
	KategoriSertifikat         *string    `json:"kategori_sertifikat,omitempty" gorm:"column:kategori_sertifikat;size:20"` // KOMPETITIF or NON_KOMPETITIF
	OperatorNilaiSet           bool       `json:"operator_nilai_set" gorm:"column:operator_nilai_set;default:false"`
	StudentAcademicSelected    bool       `json:"student_academic_selected" gorm:"column:student_academic_selected;default:false"`
	StudentNonAcademicSelected bool       `json:"student_non_academic_selected" gorm:"column:student_non_academic_selected;default:false"`
	SekolahSelectedValue       *float64   `json:"sekolah_selected_value,omitempty" gorm:"column:sekolah_selected_value;type:decimal(10,2)"`
	CreatedAt                  time.Time  `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt                  time.Time  `json:"updated_at" gorm:"autoUpdateTime"`
}

func (PrestasiDoc) TableName() string { return "ps_prestasi_doc" }

// PrestasiDocStatus merepresentasikan status verifikasi dokumen prestasi
type PrestasiDocStatus struct {
	ID                         int       `json:"id"`
	PesertaUploaded            bool      `json:"peserta_uploaded"`
	SekolahVerified            bool      `json:"sekolah_verified"`
	DinasVerified              bool      `json:"dinas_verified"`
	SuperAdminVerified         bool      `json:"super_admin_verified"`
	UploadedAt                 time.Time `json:"uploaded_at,omitempty"`
	UpdatedAt                  time.Time `json:"updated_at,omitempty"`
	FileURL                    string    `json:"file_url,omitempty"`
	OriginalFilename           string    `json:"original_filename,omitempty"`
	ClientID                   string    `json:"client_id,omitempty"`
	ItemName                   string    `json:"item_name,omitempty"`
	Section                    string    `json:"section,omitempty"`
	GroupKey                   string    `json:"group_key,omitempty"`
	JenisPrestasi              string    `json:"jenis_prestasi,omitempty"`
	TingkatPrestasi            string    `json:"tingkat_prestasi,omitempty"`
	JenisJuara                 string    `json:"jenis_juara,omitempty"`
	KategoriPrestasi           string    `json:"kategori_prestasi,omitempty"`
	KategoriTKA                string    `json:"kategori_tka,omitempty"`
	Nilai                      float64   `json:"nilai,omitempty"`
	Catatan                    string    `json:"catatan,omitempty"`
	SekolahNotes               string    `json:"sekolah_notes,omitempty"`
	DinasNotes                 string    `json:"dinas_notes,omitempty"`
	SuperAdminNotes            string    `json:"super_admin_notes,omitempty"`
	StudentAcademicSelected    bool      `json:"student_academic_selected"`
	StudentNonAcademicSelected bool      `json:"student_non_academic_selected"`
}

// PrestasiDocRequest untuk update dari operator sekolah
type PrestasiDocRequest struct {
	// Status: VERIFIED atau REJECTED (untuk aksi verifikasi/tolak cepat)
	Status string `json:"status"`
	// KategoriSertifikat dan SekolahSelectedValue untuk klasifikasi nilai
	KategoriSertifikat   string   `json:"kategori_sertifikat"`
	SekolahSelectedValue *float64 `json:"sekolah_selected_value"`
	Catatan              *string  `json:"catatan"`
}

// PrestasiDocGrouped untuk response dengan deduplication
type PrestasiDocGrouped struct {
	GroupKey         string        `json:"group_key"`
	JenisPrestasi    string        `json:"jenis_prestasi"`
	TingkatPrestasi  string        `json:"tingkat_prestasi"`
	KategoriPrestasi string        `json:"kategori_prestasi"`
	Items            []PrestasiDoc `json:"items"`
	SelectedValue    float64       `json:"selected_value"`
	Catatan          *string       `json:"catatan"`
}

// PrestasiDocSelectionRequest untuk student mengubah pilihan academic/non-academic per dokumen
type PrestasiDocSelectionRequest struct {
	StudentAcademicSelected    bool `json:"student_academic_selected"`
	StudentNonAcademicSelected bool `json:"student_non_academic_selected"`
}

// PrestasiDocBatchMetadata metadata per file dalam batch upload
type PrestasiDocBatchMetadata struct {
	ClientID                   string  `json:"client_id"`
	ItemName                   string  `json:"item_name"`
	Section                    string  `json:"section"`
	JenisPrestasi              string  `json:"jenis_prestasi"`
	TingkatPrestasi            string  `json:"tingkat_prestasi"`
	JenisJuara                 string  `json:"jenis_juara"`
	KategoriPrestasi           string  `json:"kategori_prestasi"`
	KategoriTKA                string  `json:"kategori_tka"`
	GroupKey                   string  `json:"group_key"`
	Nilai                      float64 `json:"nilai"`
	Catatan                    string  `json:"catatan"`
	StudentAcademicSelected    bool    `json:"student_academic_selected"`
	StudentNonAcademicSelected bool    `json:"student_non_academic_selected"`
}
