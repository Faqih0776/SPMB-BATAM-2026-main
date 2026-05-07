package main

import (
	"fmt"
	"log"

	_ "github.com/go-sql-driver/mysql"
	"github.com/spmb/backend/internal/database"
)

func main() {
	err := database.InitDB()
	if err != nil {
		log.Fatal("Failed to connect to database:", err)
	}
	defer database.Close()

	fmt.Println("Connected to database")

	db := database.GetDB()

	// Check if column already exists
	var count int
	checkSql := "SELECT COUNT(*) FROM information_schema.columns WHERE table_name = 'ms_sekolah' AND column_name = 'photos'"
	db.Raw(checkSql).Scan(&count)

	if count > 0 {
		fmt.Println("ℹ️ Column 'photos' already exists in ms_sekolah table, skipping.")
		return
	}

	// Add photos column to ms_sekolah (MySQL syntax)
	sql := "ALTER TABLE ms_sekolah ADD COLUMN photos TEXT NULL"

	if err := db.Exec(sql).Error; err != nil {
		log.Fatal("❌ Failed to add 'photos' column:", err)
	}

	fmt.Println("✅ Successfully added 'photos' column to ms_sekolah table")
	fmt.Println("The photos field will store JSON array of photo URLs")
}
