package main

import (
	"fmt"
	"os"

	"github.com/spmb/backend/internal/database"
	"golang.org/x/crypto/bcrypt"
)

type AdminUser struct {
	ID           int    `gorm:"column:id" json:"id"`
	Username     string `gorm:"column:username" json:"username"`
	PasswordHash string `gorm:"column:password_hash" json:"-"`
	Email        string `gorm:"column:email" json:"email"`
	Role         string `gorm:"column:role" json:"role"`
}

func main() {
	fmt.Println("=========================================")
	fmt.Println("     RESET ADMIN PASSWORD")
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

	// Get superadmin
	var admin AdminUser
	err = db.Table("admin_users").Where("username = ?", "superadmin").First(&admin).Error
	if err != nil {
		fmt.Printf("❌ Gagal mengambil admin: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("Username: %s\n", admin.Username)
	fmt.Printf("Email: %s\n", admin.Email)
	fmt.Printf("Role: %s\n", admin.Role)
	fmt.Println()

	// Check current password hash
	fmt.Println("Password hash saat ini:")
	fmt.Println(admin.PasswordHash)
	fmt.Println()

	// Test common passwords
	commonPasswords := []string{"superadmin123", "admin123", "password", "admin", "123456"}

	fmt.Println("Testing password umum:")
	fmt.Println("-----------------------------------------")
	for _, pwd := range commonPasswords {
		err := bcrypt.CompareHashAndPassword([]byte(admin.PasswordHash), []byte(pwd))
		if err == nil {
			fmt.Printf("✓ Password BENAR: %s\n", pwd)

			// Update test tool dengan password yang benar
			fmt.Println("\n🔑 Password yang ditemukan:", pwd)
			fmt.Println("\nSekarang Anda bisa menggunakan password ini untuk login.")
			os.Exit(0)
		} else {
			fmt.Printf("✗ Password salah: %s\n", pwd)
		}
	}
	fmt.Println("-----------------------------------------")

	// Jika tidak ada yang cocok, reset password baru
	fmt.Println("\n❌ Tidak ada password umum yang cocok.")
	fmt.Println("\n💡 Mau reset password ke baru? (y/n)")

	var response string
	fmt.Scanln(&response)

	if response == "y" || response == "Y" {
		newPassword := "superadmin123"
		hashedPassword, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
		if err != nil {
			fmt.Printf("❌ Gagal generate password: %v\n", err)
			os.Exit(1)
		}

		err = db.Table("admin_users").Where("username = ?", "superadmin").Update("password_hash", string(hashedPassword)).Error
		if err != nil {
			fmt.Printf("❌ Gagal update password: %v\n", err)
			os.Exit(1)
		}

		fmt.Println("\n✓ Password berhasil di-reset!")
		fmt.Println("🔑 Password baru:", newPassword)
	}
}
