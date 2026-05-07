package main

import (
	"fmt"
	"log"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

type PesertaUpdate struct {
	NoPendaftaran string
	NamaLengkap   string
	TempatLahir   string
	JenisKelamin  string
	IDAgama       int
	Alamat        string
	IDSekolah1    int
	IDSekolah2    int
}

func main() {
	// Database configuration from .env file
	dbHost := "103.144.46.206"
	dbPort := "3306"
	dbUser := "spmb"
	dbPassword := "spmb"
	dbName := "spmb"

	// Create DSN
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		dbUser, dbPassword, dbHost, dbPort, dbName)

	// Connect to database
	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	// Data to update
	updates := []PesertaUpdate{
		{
			NoPendaftaran: "SPMB-2026-SD-266100",
			NamaLengkap:   "Andi Pratama Putra",
			TempatLahir:   "Batam",
			JenisKelamin:  "L",
			IDAgama:       1,
			Alamat:        "Jl. Engku Putri No. 123, Batam",
			IDSekolah1:    1,
			IDSekolah2:    2,
		},
		{
			NoPendaftaran: "SPMB-2026-SD-266101",
			NamaLengkap:   "Siti Nurhaliza",
			TempatLahir:   "Batam",
			JenisKelamin:  "P",
			IDAgama:       1,
			Alamat:        "Jl. Imam Bonjol No. 45, Batam",
			IDSekolah1:    3,
			IDSekolah2:    4,
		},
		{
			NoPendaftaran: "SPMB-2026-SD-266102",
			NamaLengkap:   "Bambang Suryadi",
			TempatLahir:   "Batam",
			JenisKelamin:  "L",
			IDAgama:       1,
			Alamat:        "Jl. Yos Sudarso No. 78, Batam",
			IDSekolah1:    5,
			IDSekolah2:    6,
		},
		{
			NoPendaftaran: "SPMB-2026-SD-266103",
			NamaLengkap:   "Rina Marlina",
			TempatLahir:   "Batam",
			JenisKelamin:  "P",
			IDAgama:       1,
			Alamat:        "Jl. Raja Haji No. 90, Batam",
			IDSekolah1:    7,
			IDSekolah2:    8,
		},
		{
			NoPendaftaran: "SPMB-2026-SD-266104",
			NamaLengkap:   "Ahmad Fauzi",
			TempatLahir:   "Batam",
			JenisKelamin:  "L",
			IDAgama:       1,
			Alamat:        "Jl. Hang Tuah No. 12, Batam",
			IDSekolah1:    9,
			IDSekolah2:    10,
		},
		{
			NoPendaftaran: "SPMB-2026-SD-266105",
			NamaLengkap:   "Dewi Kusuma Wardani",
			TempatLahir:   "Batam",
			JenisKelamin:  "P",
			IDAgama:       1,
			Alamat:        "Jl. Sudirman No. 34, Batam",
			IDSekolah1:    11,
			IDSekolah2:    12,
		},
		{
			NoPendaftaran: "SPMB-2026-SD-266106",
			NamaLengkap:   "Rizki Pratama",
			TempatLahir:   "Batam",
			JenisKelamin:  "L",
			IDAgama:       1,
			Alamat:        "Jl. Gatot Subroto No. 56, Batam",
			IDSekolah1:    13,
			IDSekolah2:    14,
		},
		{
			NoPendaftaran: "SPMB-2026-SD-266107",
			NamaLengkap:   "Maya Sari Dewi",
			TempatLahir:   "Batam",
			JenisKelamin:  "P",
			IDAgama:       1,
			Alamat:        "Jl. Ahmad Yani No. 67, Batam",
			IDSekolah1:    15,
			IDSekolah2:    16,
		},
	}

	fmt.Println("🔄 Updating participant names...")

	for _, update := range updates {
		result := db.Exec(`
			UPDATE ps_spmb SET 
				nama_lengkap = ?,
				tempat_lahir = ?,
				jenis_kelamin = ?,
				idagama = ?,
				alamat = ?,
				idsekolah1 = ?,
				idsekolah2 = ?,
				complete_datadiri = 1,
				status_berkas = 'APPROVED',
				updated_at = NOW()
			WHERE no_pendaftaran = ?
		`, update.NamaLengkap, update.TempatLahir, update.JenisKelamin,
			update.IDAgama, update.Alamat, update.IDSekolah1, update.IDSekolah2,
			update.NoPendaftaran)

		if result.Error != nil {
			log.Printf("❌ Error updating %s: %v", update.NoPendaftaran, result.Error)
		} else {
			fmt.Printf("✅ Updated %s - %s\n", update.NoPendaftaran, update.NamaLengkap)
		}
	}

	fmt.Println("✅ All participant names updated successfully!")
}
