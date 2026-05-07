package main

import (
	"fmt"
	"os"
	"time"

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

	// Get IDs of all participants
	type Peserta struct {
		ID          int
		NamaLengkap string
	}
	var participants []Peserta
	db.Raw("SELECT id, nama_lengkap FROM ps_spmb ORDER BY id DESC").Scan(&participants)

	fmt.Printf("Found %d participants\n", len(participants))

	if len(participants) < 8 {
		fmt.Println("Warning: less than 8 participants, simulation might be partial.")
	}

	// Helper to update specific ID
	updateStatus := func(id int, completeDatadiri, completePerwalian, completeBerkas, selfKonfirmation int, statusBerkas string, alamat string, phone string, nisn string, dayOffset int) {
		date := time.Date(2026, 2, 1+dayOffset, 10, 0, 0, 0, time.Local)
		db.Exec(`
			UPDATE ps_spmb 
			SET complete_datadiri = ?, complete_perwalian = ?, complete_berkas = ?, 
			    self_konfirmation = ?, status_berkas = ?, alamat = ?, no_hp = ?, nisn = ?, created_at = ?
			WHERE id = ?
		`, completeDatadiri, completePerwalian, completeBerkas, selfKonfirmation, statusBerkas, alamat, phone, nisn, date, id)
	}

	// 1. Andi (Verified, Accepted)
	if len(participants) > 0 {
		p := participants[0]
		fmt.Printf("Processing %s as Verified & Accepted\n", p.NamaLengkap)
		updateStatus(p.ID, 1, 1, 1, 1, "approved", "Jl. Engku Putri No. 1, Batam Center", "081234567890", "0012345678", 15)
	}

	// 2. Siti (Verified, Accepted)
	if len(participants) > 1 {
		p := participants[1]
		fmt.Printf("Processing %s as Verified & Accepted\n", p.NamaLengkap)
		updateStatus(p.ID, 1, 1, 1, 1, "approved", "Perumahan Citra Indah Blok A No. 12", "085678901234", "0023456789", 14)
	}

	// 3. Muhammad (Verified, Rejected)
	if len(participants) > 2 {
		p := participants[2]
		fmt.Printf("Processing %s as Verified & Rejected\n", p.NamaLengkap)
		updateStatus(p.ID, 1, 1, 1, 1, "rejected", "Komp. Nagoya Hill Blok C No. 5", "087789012345", "0034567890", 12)
	}

	// 4. Peserta 4 (Unverified, Pending Data)
	if len(participants) > 3 {
		p := participants[3]
		fmt.Printf("Processing %s as Incomplete Data\n", p.NamaLengkap)
		updateStatus(p.ID, 0, 0, 0, 0, "pending", "Jl. Gajah Mada No. 88, Tiban", "081901234567", "0045678901", 10)
	}

	// 5. Peserta 5 (Pending Verification)
	if len(participants) > 4 {
		p := participants[4]
		fmt.Printf("Processing %s as Pending Verification\n", p.NamaLengkap)
		updateStatus(p.ID, 1, 1, 1, 1, "pending", "Ruko Botania 2 Blok D No. 3", "081212345678", "0056789012", 8)
	}

	// 6. Ratna (Verified, Accepted)
	if len(participants) > 5 {
		p := participants[5]
		fmt.Printf("Processing %s as Verified & Accepted\n", p.NamaLengkap)
		updateStatus(p.ID, 1, 1, 1, 1, "approved", "Jl. Laksamana Bintan No. 45", "081323456789", "0067890123", 6)
	}

	// 7. Ahmad (Verified, Rejected/Pending)
	if len(participants) > 6 {
		p := participants[6]
		fmt.Printf("Processing %s as Incomplete (Only Datadiri)\n", p.NamaLengkap)
		updateStatus(p.ID, 1, 0, 0, 0, "pending", "Bengkong Harapan 2 Blok F No. 9", "081434567890", "0078901234", 4)
	}

	// 8. Last one (Just Registered)
	if len(participants) > 7 {
		p := participants[7]
		fmt.Printf("Processing %s as Just Registered\n", p.NamaLengkap)
		updateStatus(p.ID, 0, 0, 0, 0, "pending", "Batu Aji Permai Blok G No. 21", "081545678901", "0089012345", 2)
	}

	// Also ensure created_at is slightly staggered if needed, but not critical.
	// Ensure schools are set (fix-sekolah-ids tool did this, but we can re-run logic if needed. Assuming it is done).
	// But update query above preserved other fields so schools are safe.

	fmt.Println("✓ Simulation data applied successfully!")
}
