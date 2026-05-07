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
	// Load environment variables
	if err := godotenv.Load(); err != nil {
		log.Println("⚠️  Warning: .env file not found, using system environment variables")
	}

	// Database configuration
	dbHost := os.Getenv("DB_HOST")
	dbPort := os.Getenv("DB_PORT")
	dbUser := os.Getenv("DB_USER")
	dbPassword := os.Getenv("DB_PASSWORD")
	dbName := os.Getenv("DB_NAME")

	if dbHost == "" {
		dbHost = "103.144.46.206"
	}
	if dbPort == "" {
		dbPort = "3306"
	}
	if dbUser == "" {
		dbUser = "spmb"
	}
	if dbPassword == "" {
		dbPassword = "spmb"
	}
	if dbName == "" {
		dbName = "spmb"
	}

	// Build DSN
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		dbUser, dbPassword, dbHost, dbPort, dbName)

	// Connect to database
	fmt.Println("🔄 Connecting to database...")
	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatalf("❌ Failed to connect to database: %v", err)
	}

	fmt.Println("✅ Connected to database")

	// Update superadmin password
	fmt.Println("🔄 Updating superadmin password...")

	// The correct hash for "SuperAdmin123!"
	correctHash := "$2a$10$/15h9w/1Ky/.7iPGuvSdXuezc5CXGPoWAgPg9zAPZ7z2RMPrfNIVu"

	result := db.Exec(`
		UPDATE admin_users
		SET password_hash = ?
		WHERE username = 'superadmin'
	`, correctHash)

	if result.Error != nil {
		log.Fatalf("❌ Failed to update password: %v", result.Error)
	}

	fmt.Printf("✅ Updated %d row(s)\n", result.RowsAffected)

	// Verify the update
	var hash string
	db.Table("admin_users").Where("username = ?", "superadmin").Select("password_hash").Scan(&hash)
	fmt.Printf("📊 New password hash: %s\n", hash)

	fmt.Println("✅ Update complete!")
	fmt.Println("\n🔑 Admin Login Credentials:")
	fmt.Println("   Username: superadmin")
	fmt.Println("   Password: SuperAdmin123!")
	fmt.Println("   Email: superadmin@spmb.batam.go.id")
}
