package main

import (
	"fmt"
	"os"

	"github.com/spmb/backend/internal/database"
)

func main() {
	dbCfg := &database.Config{
		Host:     "103.144.46.206",
		Port:     "3306",
		User:     "spmb",
		Password: "spmb",
		Database: "spmb",
	}

	db, err := database.Connect(dbCfg)
	if err != nil {
		fmt.Printf("❌ Gagal connect ke database: %v\n", err)
		os.Exit(1)
	}

	// 1. Get valid school IDs
	type SchoolID struct {
		ID int
	}
	var schoolRecs []SchoolID
	db.Raw("SELECT id FROM ms_sekolah LIMIT 10").Scan(&schoolRecs)

	if len(schoolRecs) == 0 {
		fmt.Println("❌ Tidak ada sekolah di ms_sekolah!")
		os.Exit(1)
	}

	sekolah1 := schoolRecs[0].ID
	sekolah2 := schoolRecs[0].ID
	if len(schoolRecs) > 1 {
		sekolah2 = schoolRecs[1].ID
	}

	fmt.Printf("✓ Menggunakan ID Sekolah Valid: %d (Pilihan 1), %d (Pilihan 2)\n", sekolah1, sekolah2)

	// 2. Update ALL ps_spmb rows to have valid sekolah IDs if invalid/null/0
	// We run separate queries for Sekolah1 and Sekolah2 logic or combine?
	// Let's combine for simplicity.

	// Query to update idsekolah1 where it doesn't match a valid school (simplified using NOT IN list from retrieved?)
	// Or subquery. Subquery is safer if list is huge. ms_sekolah is small enough?
	// Let's use subquery.

	// Update Sekolah 1
	tx := db.Exec(`
		UPDATE ps_spmb 
		SET idsekolah1 = ? 
		WHERE idsekolah1 IS NULL OR idsekolah1 = 0 OR idsekolah1 NOT IN (SELECT id FROM ms_sekolah)
	`, sekolah1)
	fmt.Printf("✓ %d peserta diupdate dengan Sekolah 1 default.\n", tx.RowsAffected)

	// Update Sekolah 2
	tx = db.Exec(`
		UPDATE ps_spmb 
		SET idsekolah2 = ? 
		WHERE idsekolah2 IS NULL OR idsekolah2 = 0 OR idsekolah2 NOT IN (SELECT id FROM ms_sekolah)
	`, sekolah2)
	fmt.Printf("✓ %d peserta diupdate dengan Sekolah 2 default.\n", tx.RowsAffected)

	// 3. Mark 'Andi' as verified
	tx = db.Exec(`
		UPDATE ps_spmb 
		SET complete_datadiri = 1, complete_perwalian = 1, complete_berkas = 1, self_konfirmation = 1, status_berkas = 'approved'
		WHERE nama_lengkap LIKE '%Andi%'
	`)
	fmt.Printf("✓ %d peserta 'Andi' diverifikasi penuh.\n", tx.RowsAffected)

	// 4. Mark 'Siti' as verified
	tx = db.Exec(`
		UPDATE ps_spmb 
		SET complete_datadiri = 1, complete_perwalian = 1, complete_berkas = 1, self_konfirmation = 1, status_berkas = 'approved'
		WHERE nama_lengkap LIKE '%Siti%'
	`)
	fmt.Printf("✓ %d peserta 'Siti' diverifikasi penuh.\n", tx.RowsAffected)

	fmt.Println("Done fixing peserta data.")
}
