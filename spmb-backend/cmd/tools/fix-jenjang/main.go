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

	// Show current state
	type School struct {
		ID          int    `gorm:"column:id"`
		NamaSekolah string `gorm:"column:nama_sekolah"`
		Jenjang     string `gorm:"column:jenjang"`
	}

	var schools []School
	db.Table("ms_sekolah").Find(&schools)
	fmt.Println("Before fix:")
	for _, s := range schools {
		fmt.Printf("  ID=%d  Nama=%s  Jenjang=%s\n", s.ID, s.NamaSekolah, s.Jenjang)
	}

	// Fix: If name contains "SMP" but jenjang is "SD", update to "SMP"
	result := db.Table("ms_sekolah").
		Where("nama_sekolah LIKE ? AND jenjang = ?", "%SMP%", "SD").
		Update("jenjang", "SMP")
	fmt.Printf("\nUpdated %d rows (SMP schools with wrong jenjang)\n", result.RowsAffected)

	// Show after
	var schoolsAfter []School
	db.Table("ms_sekolah").Find(&schoolsAfter)
	fmt.Println("\nAfter fix:")
	for _, s := range schoolsAfter {
		fmt.Printf("  ID=%d  Nama=%s  Jenjang=%s\n", s.ID, s.NamaSekolah, s.Jenjang)
	}
}
