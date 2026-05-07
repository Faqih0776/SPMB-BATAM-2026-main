package main

import (
	"fmt"
	"os"

	"github.com/spmb/backend/internal/database"
)

func main() {
	fmt.Println("=========================================")
	fmt.Println("     CHECK TABLE SCHEMA")
	fmt.Println("=========================================")
	fmt.Println()

	// Load config from environment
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
		fmt.Printf("❌ Gagal connect ke database: %v\n", err)
		os.Exit(1)
	}

	fmt.Println("✓ Connected to database")
	fmt.Println()

	// Get columns from admin_users table
	type ColumnInfo struct {
		ColumnName string `gorm:"column:Column_Name"`
	}

	var columns []ColumnInfo
	err = db.Raw(`
		SELECT COLUMN_NAME as Column_Name
		FROM INFORMATION_SCHEMA.COLUMNS
		WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'admin_users'
		ORDER BY ORDINAL_POSITION
	`, dbCfg.Database).Scan(&columns).Error

	if err != nil {
		fmt.Printf("❌ Gagal mengambil schema: %v\n", err)
		os.Exit(1)
	}

	fmt.Println("Kolom-kolom dalam tabel 'admin_users':")
	fmt.Println("=========================================")
	for _, col := range columns {
		fmt.Printf("  - %s\n", col.ColumnName)
	}
	fmt.Println("=========================================")
	fmt.Println()

	// Get sample data
	type AdminData struct {
		Data map[string]interface{} `gorm:"-"`
	}

	var result []map[string]interface{}
	err = db.Table("admin_users").Limit(1).Find(&result).Error
	if err == nil && len(result) > 0 {
		fmt.Println("Sample data dari admin_users:")
		fmt.Println("=========================================")
		for key, value := range result[0] {
			fmt.Printf("  %s: %v\n", key, value)
		}
		fmt.Println("=========================================")
	}
}
