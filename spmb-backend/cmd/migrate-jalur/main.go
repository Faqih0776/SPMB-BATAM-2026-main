package main

import (
	"fmt"
	"log"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

func main() {
	dsn := "spmb:spmb@tcp(103.144.46.206:3306)/spmb?charset=utf8mb4&parseTime=True&loc=Local"
	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	fmt.Println("✓ Connected to database")

	// Add 'kuota' column if not exists
	if !db.Migrator().HasColumn(&struct{ TableName string }{TableName: "ms_jalurspmb"}, "kuota") {
		fmt.Println("⚡ Adding column 'kuota' to 'ms_jalurspmb'...")
		err = db.Exec("ALTER TABLE ms_jalurspmb ADD COLUMN kuota INT DEFAULT 0").Error
		if err != nil {
			log.Fatalf("❌ Failed to add column kuota: %v", err)
		}
	} else {
		fmt.Println("✓ Column 'kuota' already exists")
	}

	// Add 'deskripsi' column if not exists
	if !db.Migrator().HasColumn(&struct{ TableName string }{TableName: "ms_jalurspmb"}, "deskripsi") {
		fmt.Println("⚡ Adding column 'deskripsi' to 'ms_jalurspmb'...")
		err = db.Exec("ALTER TABLE ms_jalurspmb ADD COLUMN deskripsi TEXT").Error
		if err != nil {
			log.Fatalf("❌ Failed to add column deskripsi: %v", err)
		}
	} else {
		fmt.Println("✓ Column 'deskripsi' already exists")
	}

	fmt.Println("✅ Migration complete")
}

// Dummy struct for TableName since gorm needs it for HasColumn check sometimes or we construct it manually
type JalurSPMB struct{}

func (JalurSPMB) TableName() string { return "ms_jalurspmb" }
