package main

import (
	"database/sql"
	"fmt"
	"log"

	_ "github.com/go-sql-driver/mysql"
)

func main() {
	// Database connection
	dsn := "root:123456@tcp(127.0.0.1:3306)/spmb_db?parseTime=true"
	db, err := sql.Open("mysql", dsn)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}
	defer db.Close()

	// Test connection
	if err := db.Ping(); err != nil {
		log.Fatalf("Failed to ping database: %v", err)
	}

	fmt.Println("✅ Connected to database")

	// Check if column exists
	var columnExists bool
	checkQuery := `
		SELECT COUNT(*) > 0
		FROM INFORMATION_SCHEMA.COLUMNS
		WHERE TABLE_SCHEMA = 'spmb_db'
		AND TABLE_NAME = 'ms_sekolah'
		AND COLUMN_NAME = 'website'
	`

	err = db.QueryRow(checkQuery).Scan(&columnExists)
	if err != nil {
		log.Fatalf("Failed to check column: %v", err)
	}

	if columnExists {
		fmt.Println("✅ Column 'website' already exists in ms_sekolah table")
		return
	}

	// Add website column
	alterQuery := `
		ALTER TABLE ms_sekolah
		ADD COLUMN website VARCHAR(255) DEFAULT NULL
		COMMENT 'Website sekolah dari Google Places'
	`

	_, err = db.Exec(alterQuery)
	if err != nil {
		log.Fatalf("Failed to add column: %v", err)
	}

	fmt.Println("✅ Successfully added 'website' column to ms_sekolah table")

	// Show table structure
	fmt.Println("\n📋 Current ms_sekolah table structure:")
	rows, err := db.Query("DESCRIBE ms_sekolah")
	if err != nil {
		log.Printf("Warning: Could not describe table: %v", err)
		return
	}
	defer rows.Close()

	fmt.Println("┌────────────────────────┬───────────────┬──────┬──────┬─────────┬─────────────┐")
	fmt.Println("│ Field                   │ Type          │ Null │ Key  │ Default │ Extra       │")
	fmt.Println("├────────────────────────┼───────────────┼──────┼──────┼─────────┼─────────────┤")

	for rows.Next() {
		var field, typ, null, key string
		var defaultVal sql.NullString
		var extra string

		err := rows.Scan(&field, &typ, &null, &key, &defaultVal, &extra)
		if err != nil {
			log.Printf("Error scanning row: %v", err)
			continue
		}

		defaultStr := "NULL"
		if defaultVal.Valid {
			defaultStr = defaultVal.String
		}

		fmt.Printf("│ %-22s │ %-13s │ %-4s │ %-4s │ %-7s │ %-11s │\n",
			field, typ, null, key, defaultStr, extra)
	}

	fmt.Println("└────────────────────────┴───────────────┴──────┴──────┴─────────┴─────────────┘")
}
