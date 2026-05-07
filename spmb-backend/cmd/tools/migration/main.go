package main

import (
	"fmt"
	"log"

	"github.com/spmb/backend/internal/database"
)

func main() {
	// Connect to database
	db := database.DB

	// Check if website column already exists
	var columnExists bool
	checkQuery := `
		SELECT COUNT(*) > 0
		FROM INFORMATION_SCHEMA.COLUMNS
		WHERE TABLE_SCHEMA = 'spmb_db'
		AND TABLE_NAME = 'ms_sekolah'
		AND COLUMN_NAME = 'website'
	`

	err := db.Raw(checkQuery).Scan(&columnExists).Error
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

	err = db.Exec(alterQuery).Error
	if err != nil {
		log.Fatalf("Failed to add column: %v", err)
	}

	fmt.Println("✅ Successfully added 'website' column to ms_sekolah table")

	// Verify the column was added
	var columns []struct {
		Field   string
		Type    string
		Null    string
		Key     string
		Default interface{}
		Extra   string
	}

	err = db.Raw("DESCRIBE ms_sekolah").Scan(&columns).Error
	if err != nil {
		log.Printf("Warning: Could not describe table: %v", err)
	} else {
		fmt.Println("\n📋 Current ms_sekolah table structure:")
		fmt.Println("┌────────────────────────┬───────────────┬──────┬──────┬─────────┬─────────────┐")
		fmt.Println("│ Field                   │ Type          │ Null │ Key  │ Default │ Extra       │")
		fmt.Println("├────────────────────────┼───────────────┼──────┼──────┼─────────┼─────────────┤")

		for _, col := range columns {
			null := "NO"
			if col.Null == "YES" {
				null = "YES"
			}
			key := ""
			if col.Key != "" {
				key = col.Key
			}

			fmt.Printf("│ %-22s │ %-13s │ %-4s │ %-4s │ %-7v │ %-11s │\n",
				col.Field, col.Type, null, key, col.Default, col.Extra)
		}

		fmt.Println("└────────────────────────┴───────────────┴──────┴──────┴─────────┴─────────────┘")
	}
}
