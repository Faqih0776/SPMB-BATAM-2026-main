package main

import (
	"fmt"
	"log"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

type Peserta struct {
	ID            int    `gorm:"primaryKey"`
	NoPendaftaran string `gorm:"column:no_pendaftaran"`
	NamaLengkap   string `gorm:"column:nama_lengkap"`
}

// TableName sets the table name
func (Peserta) TableName() string {
	return "ps_spmb"
}

func main() {
	// Database connection
	dsn := "spmb:spmb@tcp(103.144.46.206:3306)/spmb?charset=utf8mb4&parseTime=True&loc=Local"
	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatal("Failed to connect to database:", err)
	}

	// Find participants with empty nama_lengkap
	var emptyNames []Peserta
	err = db.Where("nama_lengkap = '' OR nama_lengkap IS NULL").Find(&emptyNames).Error
	if err != nil {
		log.Fatal("Failed to find empty names:", err)
	}

	if len(emptyNames) == 0 {
		fmt.Println("✅ No participants with empty names found")
		return
	}

	fmt.Printf("🔄 Found %d participants with empty names\n", len(emptyNames))

	// Update each empty name
	for _, peserta := range emptyNames {
		// Generate a name based on no_pendaftaran
		newName := fmt.Sprintf("Peserta %s", peserta.NoPendaftaran)

		err = db.Model(&Peserta{}).Where("id = ?", peserta.ID).Update("nama_lengkap", newName).Error
		if err != nil {
			fmt.Printf("❌ Failed to update %s: %v\n", peserta.NoPendaftaran, err)
			continue
		}

		fmt.Printf("✅ Updated %s - %s\n", peserta.NoPendaftaran, newName)
	}

	fmt.Println("✅ All empty names have been updated!")
}
