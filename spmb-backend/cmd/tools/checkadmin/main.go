package main

import (
	"fmt"
	"log"
	"os"

	"github.com/joho/godotenv"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

type AdminUser struct {
	ID           uint   `gorm:"column:id" json:"id"`
	Username     string `gorm:"column:username" json:"username"`
	Email        string `gorm:"column:email" json:"email"`
	PasswordHash string `gorm:"column:password_hash" json:"password_hash"`
	FullName     string `gorm:"column:full_name" json:"full_name"`
	Role         string `gorm:"column:role" json:"role"`
	SekolahID    *int   `gorm:"column:sekolah_id" json:"sekolah_id"`
	Phone        string `gorm:"column:phone" json:"phone"`
	IsActive     bool   `gorm:"column:is_active" json:"is_active"`
}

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

	// Query admin_users table
	var adminUsers []AdminUser
	if err := db.Table("admin_users").Find(&adminUsers).Error; err != nil {
		log.Fatalf("❌ Failed to query admin_users: %v", err)
	}

	fmt.Printf("📊 Found %d admin users:\n\n", len(adminUsers))
	for _, user := range adminUsers {
		fmt.Printf("ID: %d\n", user.ID)
		fmt.Printf("Username: %s\n", user.Username)
		fmt.Printf("Email: %s\n", user.Email)
		fmt.Printf("Password Hash: %s\n", user.PasswordHash)
		fmt.Printf("Full Name: %s\n", user.FullName)
		fmt.Printf("Role: %s\n", user.Role)
		fmt.Printf("Sekolah ID: %v\n", user.SekolahID)
		fmt.Printf("Phone: %s\n", user.Phone)
		fmt.Printf("Is Active: %v\n", user.IsActive)
		fmt.Println("---")
	}

	// Test with specific username
	var testUser AdminUser
	if err := db.Table("admin_users").Where("username = ?", "superadmin").First(&testUser).Error; err != nil {
		log.Printf("❌ Failed to find superadmin: %v", err)
	} else {
		fmt.Printf("\n✅ Found superadmin:\n")
		fmt.Printf("   Username: %s\n", testUser.Username)
		fmt.Printf("   Password Hash: %s\n", testUser.PasswordHash)
		fmt.Printf("   Is Active: %v\n", testUser.IsActive)
	}
}
