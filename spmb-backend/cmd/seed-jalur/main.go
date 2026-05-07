package main

import (
	"fmt"
	"log"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

type JalurSPMB struct {
	ID        int    `gorm:"column:id;primaryKey;autoIncrement:true"`
	IDJalur   int    `gorm:"column:idjalur;uniqueIndex;not null"`
	NamaJalur string `gorm:"column:nama_jalur;size:100;not null"`
	Jenjang   string `gorm:"column:jenjang;size:10;not null"`
	Status    int    `gorm:"column:status;default:1"`
	Kuota     int    `gorm:"column:kuota"`
	Deskripsi string `gorm:"column:deskripsi"`
}

func (JalurSPMB) TableName() string {
	return "ms_jalurspmb"
}

func main() {
	dsn := "spmb:spmb@tcp(103.144.46.206:3306)/spmb?charset=utf8mb4&parseTime=True&loc=Local"
	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	fmt.Println("✓ Connected to database")

	jalurs := []JalurSPMB{
		// SMP Pathways - Standard SPMB 2026/2027
		{
			IDJalur:   101,
			NamaJalur: "Zonasi",
			Jenjang:   "SMP",
			Status:    1,
			Kuota:     50,
			Deskripsi: "Jalur penerimaan peserta didik baru yang memprioritaskan jarak tempat tinggal terdekat ke sekolah dalam wilayah zonasi yang ditetapkan.",
		},
		{
			IDJalur:   102,
			NamaJalur: "Afirmasi - KETM",
			Jenjang:   "SMP",
			Status:    1,
			Kuota:     12,
			Deskripsi: "Jalur penerimaan bagi peserta didik yang berasal dari keluarga ekonomi tidak mampu (KETM) yang dibuktikan dengan keikutsertaan dalam program penanganan keluarga tidak mampu.",
		},
		{
			IDJalur:   103,
			NamaJalur: "Afirmasi - Disabilitas",
			Jenjang:   "SMP",
			Status:    1,
			Kuota:     3,
			Deskripsi: "Jalur penerimaan khusus bagi calon peserta didik penyandang disabilitas.",
		},
		{
			IDJalur:   104,
			NamaJalur: "Perpindahan Tugas Orang Tua/Wali",
			Jenjang:   "SMP",
			Status:    1,
			Kuota:     5,
			Deskripsi: "Jalur perpindahan tugas orang tua/wali bagi calon peserta didik yang mengikuti orang tua/wali pindah tugas ke Kota Batam.",
		},
		{
			IDJalur:   105,
			NamaJalur: "Prestasi - Nilai Rapor",
			Jenjang:   "SMP",
			Status:    1,
			Kuota:     20,
			Deskripsi: "Jalur prestasi berdasarkan nilai rapor kelas 4, 5, dan 6 semester 1 bagi calon peserta didik.",
		},
		{
			IDJalur:   106,
			NamaJalur: "Prestasi - Kejuaraan/Lomba",
			Jenjang:   "SMP",
			Status:    1,
			Kuota:     10,
			Deskripsi: "Jalur prestasi berdasarkan sertifikat/piagam penghargaan kejuaraan/lomba akademik dan non-akademik minimal tingkat Kota.",
		},

		// SD Pathways - Standard SPMB 2026/2027
		{
			IDJalur:   201,
			NamaJalur: "Zonasi",
			Jenjang:   "SD",
			Status:    1,
			Kuota:     70,
			Deskripsi: "Jalur penerimaan peserta didik baru yang memprioritaskan jarak tempat tinggal terdekat ke sekolah bagi calon peserta didik kelas 1 SD.",
		},
		{
			IDJalur:   202,
			NamaJalur: "Afirmasi",
			Jenjang:   "SD",
			Status:    1,
			Kuota:     15,
			Deskripsi: "Jalur penerimaan bagi peserta didik yang berasal dari keluarga ekonomi tidak mampu.",
		},
		{
			IDJalur:   203,
			NamaJalur: "Perpindahan Tugas Orang Tua/Wali",
			Jenjang:   "SD",
			Status:    1,
			Kuota:     5,
			Deskripsi: "Jalur perpindahan tugas orang tua/wali bagi calon peserta didik yang mengikuti orang tua/wali pindah tugas.",
		},
	}

	for _, j := range jalurs {
		var count int64
		// Check by IDJalur to identify existing
		err := db.Model(&JalurSPMB{}).Where("idjalur = ?", j.IDJalur).Count(&count).Error
		if err != nil {
			log.Printf("Error checking IDJalur %d: %v", j.IDJalur, err)
			continue
		}

		if count == 0 {
			// Need dummy dates because NOT NULL?
			// ms_jalurspmb has NOT NULL date columns?
			// Step 1012: tanggal_buka, tanggal_tutup, tanggal_pengumuman are NOT NULL.
			// I need to provide dummy dates.

			// Use raw SQL to set default dates or update struct.
			// Since struct doesn't have date fields, GORM ignores them?
			// If not null, INSERT will fail without value.

			// Let's add dates to struct or create raw SQL.
			// I'll add dates to struct with tag `type:date`

			// However, Go `time.Time` zero value is `0001-01-01`.
			// MySQL DATE supports '1000-01-01' minimum usually unless Zero Date allowed.

			// Safe approach: Execute raw SQL with valid dates.

			query := `INSERT INTO ms_jalurspmb (idjalur, nama_jalur, jenjang, status, kuota, deskripsi, tanggal_buka, tanggal_tutup, tanggal_pengumuman, created_at, updated_at) 
			          VALUES (?, ?, ?, ?, ?, ?, '2026-06-01', '2026-06-10', '2026-06-15', NOW(), NOW())`

			err = db.Exec(query, j.IDJalur, j.NamaJalur, j.Jenjang, j.Status, j.Kuota, j.Deskripsi).Error

			if err != nil {
				log.Printf("Failed to create jalur %s: %v", j.NamaJalur, err)
			} else {
				fmt.Printf("Created jalur: %s (%s) - Kuota: %d%%\n", j.NamaJalur, j.Jenjang, j.Kuota)
			}
		} else {
			// Update quota/description if exists? No, just skip to avoid overwrite custom data.
			fmt.Printf("Jalur %s already exists\n", j.NamaJalur)
		}
	}
	fmt.Println("Done seeding jalurs.")
}
