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
		fmt.Printf("❌ Gagal connect: %v\n", err)
		os.Exit(1)
	}

	// Fill data for standard schools
	db.Exec(`
		UPDATE ms_sekolah 
		SET no_telp = '0778-123456', website = 'https://smpn1batam.sch.id', alamat = 'Jl. Engku Putri No. 1, Batam Center'
		WHERE id = 125
	`)

	db.Exec(`
		UPDATE ms_sekolah 
		SET no_telp = '0778-654321', website = 'https://smpn29batam.sch.id', alamat = 'Jl. Sei Panas No. 29, Batam'
		WHERE id = 126
	`)

	fmt.Println("✓ School details updated!")
}
