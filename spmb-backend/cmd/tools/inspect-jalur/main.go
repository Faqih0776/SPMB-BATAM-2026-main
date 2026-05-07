package main

import (
	"fmt"
	"log"
	"os"

	"github.com/joho/godotenv"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found")
	}

	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		os.Getenv("DB_USER"),
		os.Getenv("DB_PASSWORD"),
		os.Getenv("DB_HOST"),
		os.Getenv("DB_PORT"),
		os.Getenv("DB_NAME"),
	)

	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatal(err)
	}

	// Check master table
	checkTable(db, "ms_jalurspmb")

	// Get some data
	var rows []map[string]interface{}
	db.Table("ps_jalur").Limit(5).Find(&rows)
	fmt.Printf("\nContent of ps_jalur: %v\n", rows)

	var msRows []map[string]interface{}
	db.Table("ms_jalurspmb").Limit(5).Find(&msRows)
	fmt.Printf("\nContent of ms_jalurspmb: %v\n", msRows)
}

func checkTable(db *gorm.DB, tableName string) {
	var columns []struct {
		Field string
		Type  string
	}
	db.Raw("DESCRIBE " + tableName).Scan(&columns)
	fmt.Printf("\nColumns in %s:\n", tableName)
	for _, col := range columns {
		fmt.Printf("  - %s (%s)\n", col.Field, col.Type)
	}
}
