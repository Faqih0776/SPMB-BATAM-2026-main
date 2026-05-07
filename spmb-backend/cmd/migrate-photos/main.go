package main

import (
	"fmt"
	"log"
	"os"

	"github.com/spmb/backend/internal/database"
)

func main() {
	// Load config
	dbCfg := &database.Config{
		Host:     os.Getenv("DB_HOST"),
		Port:     os.Getenv("DB_PORT"),
		User:     os.Getenv("DB_USER"),
		Password: os.Getenv("DB_PASSWORD"),
		Database: os.Getenv("DB_NAME"),
	}

	if dbCfg.Host == "" {
		dbCfg.Host = "103.144.46.206"
		dbCfg.Port = "3306"
		dbCfg.User = "spmb"
		dbCfg.Password = "spmb"
		dbCfg.Database = "spmb"
	}

	// Connect to database
	db, err := database.Connect(dbCfg)
	if err != nil {
		log.Fatalf("❌ Failed to connect to database: %v", err)
	}

	fmt.Println("✓ Connected to database")

	// Check if column exists
	type Result struct {
		Count int64 `gorm:"column:cnt"`
	}
	var res Result
	err = db.Raw(`
		SELECT COUNT(*) as cnt
		FROM INFORMATION_SCHEMA.COLUMNS
		WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'ms_sekolah' AND COLUMN_NAME = 'photos'
	`, dbCfg.Database).Scan(&res).Error

	if err != nil {
		log.Fatalf("❌ Failed to check column: %v", err)
	}

	if res.Count > 0 {
		fmt.Println("✓ Column 'photos' already exists in 'ms_sekolah'")
		return
	}

	// Add column
	fmt.Println("⚡ Adding column 'photos' to 'ms_sekolah'...")
	err = db.Exec("ALTER TABLE ms_sekolah ADD COLUMN photos TEXT AFTER website").Error
	if err != nil {
		log.Fatalf("❌ Failed to add column: %v", err)
	}

	fmt.Println("✅ Successfully added column 'photos' to 'ms_sekolah'")
}
