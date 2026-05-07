package main

import (
	"fmt"
	"os"

	"github.com/spmb/backend/internal/database"
)

type AdminUser struct {
	ID       int    `json:"id"`
	Username string `json:"username"`
	Email    string `json:"email"`
	Role     string `json:"role"`
}

func main() {
	fmt.Println("=========================================")
	fmt.Println("     CHECK ADMIN USERS")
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
		// Try to load from .env file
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

	// Check if admin_users table exists
	var tableExists int
	err = db.Raw("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = ? AND table_name = 'admin_users'", dbCfg.Database).Scan(&tableExists).Error
	if err != nil {
		fmt.Printf("❌ Error checking table: %v\n", err)
		os.Exit(1)
	}

	if tableExists == 0 {
		fmt.Println("❌ Table 'admin_users' tidak ditemukan!")
		fmt.Println("\nDaftar tabel yang tersedia:")

		var tables []string
		err = db.Raw("SELECT table_name FROM information_schema.tables WHERE table_schema = ?", dbCfg.Database).Pluck("table_name", &tables).Error
		if err == nil {
			for _, table := range tables {
				fmt.Printf("  - %s\n", table)
			}
		}
		os.Exit(1)
	}

	// Get admin users
	var adminUsers []AdminUser
	err = db.Table("admin_users").Select("id, username, email, role").Find(&adminUsers).Error
	if err != nil {
		fmt.Printf("❌ Gagal mengambil admin users: %v\n", err)
		os.Exit(1)
	}

	if len(adminUsers) == 0 {
		fmt.Println("❌ Tidak ada admin users ditemukan!")
		fmt.Println("\n💡 Mungkin Anda perlu membuat superadmin user terlebih dahulu.")
		fmt.Println("   Cek file seeding/migration di project.")
		os.Exit(1)
	}

	fmt.Printf("📋 Daftar Admin Users (%d total):\n", len(adminUsers))
	fmt.Println("=========================================")
	for _, user := range adminUsers {
		fmt.Printf("ID: %d\n", user.ID)
		fmt.Printf("  Username: %s\n", user.Username)
		fmt.Printf("  Email: %s\n", user.Email)
		fmt.Printf("  Role: %s\n", user.Role)
		fmt.Println("-----------------------------------------")
	}

	fmt.Println("\n💡 Gunakan username dan password di atas untuk login.")
	fmt.Println("   Password default biasanya: admin123 atau superadmin123")
}
