package main

import (
	"fmt"
	"log"
	"os"
	"time"

	"github.com/joho/godotenv"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

type PsSpmb struct {
	ID                int     `gorm:"primaryKey"`
	NoPendaftaran     string  `gorm:"column:no_pendaftaran"`
	NamaLengkap       string  `gorm:"column:nama_lengkap"`
	TempatLahir       string  `gorm:"column:tempat_lahir"`
	JenisKelamin      string  `gorm:"column:jenis_kelamin"`
	IDAgama           int     `gorm:"column:idagama"`
	Alamat            *string `gorm:"column:alamat"`
	IDKelurahan       *int    `gorm:"column:idkelurahan"`
	AsalSekolah       string  `gorm:"column:asal_sekolah"`
	NamaAyah          string  `gorm:"column:nama_ayah"`
	NIKAyah           string  `gorm:"column:nik_ayah"`
	PekerjaanAyah     int     `gorm:"column:pekerjaan_ayah"`
	PendidikanAyah    int     `gorm:"column:pendidikan_ayah"`
	NamaIbu           string  `gorm:"column:nama_ibu"`
	NIKIbu            string  `gorm:"column:nik_ibu"`
	PekerjaanIbu      int     `gorm:"column:pekerjaan_ibu"`
	PendidikanIbu     int     `gorm:"column:pendidikan_ibu"`
	NoHP              string  `gorm:"column:no_hp"`
	IDSekolah1        *int    `gorm:"column:idsekolah1"`
	IDSekolah2        *int    `gorm:"column:idsekolah2"`
	CompleteDataDiri  int     `gorm:"column:complete_datadiri"`
	CompletePerwalian int     `gorm:"column:complete_perwalian"`
	CompleteBerkas    int     `gorm:"column:complete_berkas"`
	StatusBerkas      string  `gorm:"column:status_berkas"`
}

// Set table name
func (PsSpmb) TableName() string {
	return "ps_spmb"
}

func main() {
	// Load environment variables
	if err := godotenv.Load(); err != nil {
		log.Println("⚠️  Warning: .env file not found, using system environment variables")
	}

	// Database configuration
	dbHost := os.Getenv("DB_HOST")
	dbPort := os.Getenv("DB_PORT")
	dbUser := os.Getenv("DB_USER")
	dbPassword := os.Getenv("DB_PASSWORD")
	dbName := os.Getenv("DB_NAME")

	if dbHost == "" {
		dbHost = "103.144.46.206"
	}
	if dbPort == "" {
		dbPort = "3306"
	}
	if dbUser == "" {
		dbUser = "spmb"
	}
	if dbPassword == "" {
		dbPassword = "spmb"
	}
	if dbName == "" {
		dbName = "spmb"
	}

	// Build DSN
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		dbUser, dbPassword, dbHost, dbPort, dbName)

	// Connect to database
	fmt.Println("🔄 Connecting to database...")
	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatalf("❌ Failed to connect to database: %v", err)
	}

	fmt.Println("✅ Connected to database")

	// Data peserta yang akan diupdate
	pesertaUpdates := []struct {
		noPendaftaran     string
		namaLengkap       string
		tempatLahir       string
		jenisKelamin      string
		idAgama           int
		alamat            string
		idKelurahan       int
		asalSekolah       string
		namaAyah          string
		nikAyah           string
		pekerjaanAyah     int
		pendidikanAyah    int
		namaIbu           string
		nikIbu            string
		pekerjaanIbu      int
		pendidikanIbu     int
		noHP              string
		idSekolah1        int
		idSekolah2        int
		completeDataDiri  int
		completePerwalian int
		completeBerkas    int
		statusBerkas      string
	}{
		{
			noPendaftaran:     "SPMB-2026-SD-266100",
			namaLengkap:       "Andi Pratama Putra",
			tempatLahir:       "Batam",
			jenisKelamin:      "L",
			idAgama:           1,
			alamat:            "Jl. Engku Putri No. 123, Batam",
			idKelurahan:       101,
			asalSekolah:       "TK Al-Azhar Batam",
			namaAyah:          "Budi Santoso",
			nikAyah:           "3333360101170001",
			pekerjaanAyah:     11,
			pendidikanAyah:    5,
			namaIbu:           "Siti Nurhaliza",
			nikIbu:            "3333360101170002",
			pekerjaanIbu:      2,
			pendidikanIbu:     4,
			noHP:              "081234567890",
			idSekolah1:        1,
			idSekolah2:        2,
			completeDataDiri:  1,
			completePerwalian: 1,
			completeBerkas:    1,
			statusBerkas:      "APPROVED",
		},
		{
			noPendaftaran:     "SPMB-2026-SD-294200",
			namaLengkap:       "Siti Aminah",
			tempatLahir:       "Batam",
			jenisKelamin:      "P",
			idAgama:           1,
			alamat:            "Jl. Ahmad Yani No. 45, Batam",
			idKelurahan:       102,
			asalSekolah:       "TK Kristen Batam",
			namaAyah:          "Ahmad Rahman",
			nikAyah:           "4444460101170002",
			pekerjaanAyah:     6,
			pendidikanAyah:    4,
			namaIbu:           "Rina Marlina",
			nikIbu:            "4444460101170003",
			pekerjaanIbu:      2,
			pendidikanIbu:     4,
			noHP:              "082345678901",
			idSekolah1:        3,
			idSekolah2:        4,
			completeDataDiri:  1,
			completePerwalian: 1,
			completeBerkas:    1,
			statusBerkas:      "APPROVED",
		},
		{
			noPendaftaran:     "SPMB-2026-SD-554100",
			namaLengkap:       "Muhammad Rizki Ramadhan",
			tempatLahir:       "Batam",
			jenisKelamin:      "L",
			idAgama:           1,
			alamat:            "Jl. Cendrawasih No. 67, Batam",
			idKelurahan:       103,
			asalSekolah:       "TK Methodist Batam",
			namaAyah:          "Rizki Pratama",
			nikAyah:           "5555560101170003",
			pekerjaanAyah:     10,
			pendidikanAyah:    5,
			namaIbu:           "Dewi Kusuma",
			nikIbu:            "5555560101170004",
			pekerjaanIbu:      2,
			pendidikanIbu:     4,
			noHP:              "083456789012",
			idSekolah1:        5,
			idSekolah2:        6,
			completeDataDiri:  1,
			completePerwalian: 1,
			completeBerkas:    0,
			statusBerkas:      "PENDING",
		},
		{
			noPendaftaran:     "SPMB-2026-SMP-810500",
			namaLengkap:       "Putri Amelia",
			tempatLahir:       "Batam",
			jenisKelamin:      "P",
			idAgama:           1,
			alamat:            "Jl. Pasir Putih No. 89, Batam",
			idKelurahan:       104,
			asalSekolah:       "SD Negeri 01 Batam",
			namaAyah:          "Agus Wijaya",
			nikAyah:           "1234560101170002",
			pekerjaanAyah:     11,
			pendidikanAyah:    5,
			namaIbu:           "Maya Sari",
			nikIbu:            "1234560101170003",
			pekerjaanIbu:      2,
			pendidikanIbu:     4,
			noHP:              "084567890123",
			idSekolah1:        101,
			idSekolah2:        102,
			completeDataDiri:  1,
			completePerwalian: 1,
			completeBerkas:    1,
			statusBerkas:      "APPROVED",
		},
		{
			noPendaftaran:     "SPMB-2026-SMP-534800",
			namaLengkap:       "Bambang Suryadi",
			tempatLahir:       "Batam",
			jenisKelamin:      "L",
			idAgama:           1,
			alamat:            "Jl. Sekupang No. 56, Batam",
			idKelurahan:       105,
			asalSekolah:       "SD Negeri 02 Batam",
			namaAyah:          "Suryadi",
			nikAyah:           "1234567890170002",
			pekerjaanAyah:     6,
			pendidikanAyah:    3,
			namaIbu:           "Lestari",
			nikIbu:            "1234567890170003",
			pekerjaanIbu:      2,
			pendidikanIbu:     4,
			noHP:              "085678901234",
			idSekolah1:        103,
			idSekolah2:        104,
			completeDataDiri:  1,
			completePerwalian: 0,
			completeBerkas:    0,
			statusBerkas:      "PENDING",
		},
		{
			noPendaftaran:     "SPMB-2026-SD-527300",
			namaLengkap:       "Ratna Dewi",
			tempatLahir:       "Batam",
			jenisKelamin:      "P",
			idAgama:           1,
			alamat:            "Jl. Batu Ampar No. 78, Batam",
			idKelurahan:       106,
			asalSekolah:       "TK Tugu Pahlawan Batam",
			namaAyah:          "Dedi Kurniawan",
			nikAyah:           "1234567890123457",
			pekerjaanAyah:     11,
			pendidikanAyah:    5,
			namaIbu:           "Ratih Kusuma",
			nikIbu:            "1234567890123458",
			pekerjaanIbu:      2,
			pendidikanIbu:     4,
			noHP:              "086789012345",
			idSekolah1:        7,
			idSekolah2:        8,
			completeDataDiri:  1,
			completePerwalian: 1,
			completeBerkas:    1,
			statusBerkas:      "REJECTED",
		},
		{
			noPendaftaran:     "SPMB-2026-SD-245600",
			namaLengkap:       "Ahmad Fauzan",
			tempatLahir:       "Batam",
			jenisKelamin:      "L",
			idAgama:           1,
			alamat:            "Jl. Nongsa No. 90, Batam",
			idKelurahan:       107,
			asalSekolah:       "TK Negeri 01 Nongsa",
			namaAyah:          "Fauzan Ashari",
			nikAyah:           "1234561505170002",
			pekerjaanAyah:     10,
			pendidikanAyah:    4,
			namaIbu:           "Nurul Hidayah",
			nikIbu:            "1234561505170003",
			pekerjaanIbu:      2,
			pendidikanIbu:     3,
			noHP:              "087890123456",
			idSekolah1:        9,
			idSekolah2:        10,
			completeDataDiri:  1,
			completePerwalian: 1,
			completeBerkas:    1,
			statusBerkas:      "APPROVED",
		},
		{
			noPendaftaran:     "SPMB-2026-SMP-897400",
			namaLengkap:       "Nurul Aini",
			tempatLahir:       "Batam",
			jenisKelamin:      "P",
			idAgama:           1,
			alamat:            "Jl. Sambau No. 12, Batam",
			idKelurahan:       108,
			asalSekolah:       "SD Al-Azhar Batam",
			namaAyah:          "Aini Rahman",
			nikAyah:           "3204450110170005",
			pekerjaanAyah:     5,
			pendidikanAyah:    6,
			namaIbu:           "Siti Rahayu",
			nikIbu:            "3204450110170006",
			pekerjaanIbu:      2,
			pendidikanIbu:     4,
			noHP:              "088901234567",
			idSekolah1:        105,
			idSekolah2:        106,
			completeDataDiri:  1,
			completePerwalian: 0,
			completeBerkas:    0,
			statusBerkas:      "PENDING",
		},
	}

	// Update data peserta
	fmt.Println("🔄 Updating participant data...")
	for _, update := range pesertaUpdates {
		result := db.Model(&PsSpmb{}).
			Where("no_pendaftaran = ?", update.noPendaftaran).
			Updates(map[string]interface{}{
				"nama_lengkap":       update.namaLengkap,
				"tempat_lahir":       update.tempatLahir,
				"jenis_kelamin":      update.jenisKelamin,
				"idagama":            update.idAgama,
				"alamat":             &update.alamat,
				"idkelurahan":        &update.idKelurahan,
				"asal_sekolah":       update.asalSekolah,
				"nama_ayah":          update.namaAyah,
				"nik_ayah":           update.nikAyah,
				"pekerjaan_ayah":     update.pekerjaanAyah,
				"pendidikan_ayah":    update.pendidikanAyah,
				"nama_ibu":           update.namaIbu,
				"nik_ibu":            update.nikIbu,
				"pekerjaan_ibu":      update.pekerjaanIbu,
				"pendidikan_ibu":     update.pendidikanIbu,
				"no_hp":              update.noHP,
				"idsekolah1":         &update.idSekolah1,
				"idsekolah2":         &update.idSekolah2,
				"complete_datadiri":  update.completeDataDiri,
				"complete_perwalian": update.completePerwalian,
				"complete_berkas":    update.completeBerkas,
				"status_berkas":      update.statusBerkas,
				"updated_at":         time.Now(),
			})

		if result.Error != nil {
			log.Printf("❌ Error updating %s: %v", update.noPendaftaran, result.Error)
		} else {
			fmt.Printf("✅ Updated %s: %s\n", update.noPendaftaran, update.namaLengkap)
		}
	}

	// Verify updates
	fmt.Println("\n📊 Verification:")
	var count int64
	db.Model(&PsSpmb{}).Where("nama_lengkap IS NOT NULL AND nama_lengkap != ''").Count(&count)
	fmt.Printf("✅ Total participants with names: %d\n", count)

	db.Model(&PsSpmb{}).Where("nama_lengkap IS NULL OR nama_lengkap = ''").Count(&count)
	fmt.Printf("❌ Total participants without names: %d\n", count)

	// Show sample data
	fmt.Println("\n📋 Sample updated data:")
	var samples []PsSpmb
	db.Where("no_pendaftaran IN (?)", []string{
		"SPMB-2026-SD-266100",
		"SPMB-2026-SD-294200",
		"SPMB-2026-SMP-810500",
	}).Find(&samples)

	for _, p := range samples {
		fmt.Printf("- %s: %s (JK: %s, Status: %s)\n", p.NoPendaftaran, p.NamaLengkap, p.JenisKelamin, p.StatusBerkas)
	}

	fmt.Println("\n🎉 All participant data updated successfully!")
}
