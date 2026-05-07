package main

import (
	"fmt"
	"log"
	"os"
	"time"

	"github.com/joho/godotenv"
	"github.com/spmb/backend/internal/database"
	"gorm.io/gorm"
)

func main() {
	// Load environment variables
	if err := godotenv.Load("../../../.env"); err != nil {
		log.Println("⚠️  Warning: .env file not found, trying system env or defaults")
	}

	// Connect to database
	dbConfig := &database.Config{
		Host:     os.Getenv("DB_HOST"),
		Port:     os.Getenv("DB_PORT"),
		User:     os.Getenv("DB_USER"),
		Password: os.Getenv("DB_PASSWORD"),
		Database: os.Getenv("DB_NAME"),
	}

	// Fallback if env vars missing (for dev)
	if dbConfig.Host == "" {
		dbConfig.Host = "103.144.46.206"
		dbConfig.Port = "3306"
		dbConfig.User = "spmb"
		dbConfig.Password = "spmb"
		dbConfig.Database = "spmb"
	}

	db, err := database.Connect(dbConfig)
	if err != nil {
		log.Fatalf("❌ Failed to connect to database: %v", err)
	}

	// Target NIK
	targetNIK := "3201122312180003"
	fmt.Printf("🔍 Searching for User with NIK: %s\n", targetNIK)

	// Defines structs for query
	type User struct {
		ID      int
		NIK     string
		Jenjang string
	}
	type Peserta struct {
		ID            int
		IDPS          int
		NoPendaftaran string
		NamaLengkap   string
	}

	// 1. Find User
	var user User
	result := db.Table("auth_users").Where("nik = ?", targetNIK).First(&user)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			log.Fatalf("❌ User with NIK %s not found in 'auth_users' table!", targetNIK)
		}
		log.Fatalf("❌ Database error finding user: %v", result.Error)
	}
	fmt.Printf("✅ Found User: ID=%d, NIK=%s, Jenjang=%s\n", user.ID, user.NIK, user.Jenjang)

	// 2. Check ps_spmb
	var peserta Peserta
	result = db.Table("ps_spmb").Where("idps = ?", user.ID).First(&peserta)

	if result.Error == nil {
		fmt.Printf("ℹ️  Peserta already exists: ID=%d, NoPendaftaran=%s, Nama=%s\n", peserta.ID, peserta.NoPendaftaran, peserta.NamaLengkap)
		fmt.Println("No action needed.")
		return
	} else if result.Error != gorm.ErrRecordNotFound {
		log.Fatalf("❌ Database error finding peserta: %v", result.Error)
	}

	// 3. Create Peserta if missing
	fmt.Println("⚠️  Peserta record missing in 'ps_spmb'. Creating one...")

	// Use map for creation to avoid struct issues
	newPeserta := map[string]interface{}{
		"idps":           user.ID,
		"no_pendaftaran": fmt.Sprintf("REG-2025-%04d", user.ID),
		"nik":            user.NIK,
		"nama_lengkap":   "Tegar (Generated)", // Default name
		"tempat_lahir":   "Batam",
		"tanggal_lahir":  time.Date(2010, 1, 1, 0, 0, 0, 0, time.UTC),
		"jenis_kelamin":  "L",
		"idagama":        1, // Islam
		"created_at":     time.Now(),
		"updated_at":     time.Now(),
		"status_berkas":  "PENDING",
	}

	if err := db.Table("ps_spmb").Create(newPeserta).Error; err != nil {
		log.Fatalf("❌ Failed to create peserta record: %v", err)
	}

	fmt.Println("✅ Successfully created Peserta record!")
	// Access map directly; no need for struct field access here to avoid type assertion issues if interface{} used loosely
	fmt.Printf("   No Pendaftaran: %v\n", newPeserta["no_pendaftaran"])
}
