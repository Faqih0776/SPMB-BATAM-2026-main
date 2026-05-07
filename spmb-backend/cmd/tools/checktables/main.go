package main

import (
	"database/sql"
	"fmt"
	"log"

	_ "github.com/go-sql-driver/mysql"
)

func main() {
	connStr := "spmb:spmb@tcp(103.144.46.206:3306)/spmb?charset=utf8mb4&parseTime=True&loc=Local"
	db, err := sql.Open("mysql", connStr)
	if err != nil {
		log.Fatal("Failed to connect:", err)
	}
	defer db.Close()

	if err := db.Ping(); err != nil {
		log.Fatal("Failed to ping:", err)
	}

	fmt.Println("Checking tables...")

	// Check all ms_ tables
	tables := []string{
		"ms_provinsi",
		"ms_kota",
		"ms_kecamatan",
		"ms_kelurahan",
		"ms_agama",
		"ms_pekerjaan",
		"ms_pendidikan",
		"ms_khusus",
		"ms_transport",
		"ms_jalurspmb",
	}

	for _, table := range tables {
		var count int
		err := db.QueryRow(fmt.Sprintf("SELECT COUNT(*) FROM %s", table)).Scan(&count)
		if err != nil {
			fmt.Printf("❌ '%s': %v\n", table, err)
		} else {
			fmt.Printf("✅ '%s': %d records\n", table, count)
		}
	}
}
