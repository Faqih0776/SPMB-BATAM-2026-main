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

	// SQL to create admin_users table
	createTableSQL := `
	CREATE TABLE IF NOT EXISTS admin_users (
		id SERIAL PRIMARY KEY,
		username VARCHAR(50) UNIQUE NOT NULL,
		email VARCHAR(100) UNIQUE NOT NULL,
		password_hash VARCHAR(255) NOT NULL,
		full_name VARCHAR(100) NOT NULL,
		role VARCHAR(20) NOT NULL CHECK (role IN ('sekolah', 'dinas', 'superadmin')),
		sekolah_id INTEGER REFERENCES sekolah(id) ON DELETE SET NULL,
		phone VARCHAR(20),
		is_active BOOLEAN DEFAULT true,
		last_login TIMESTAMP,
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	);`

	fmt.Println("🔄 Creating admin_users table...")
	if err := db.Exec(createTableSQL).Error; err != nil {
		log.Fatalf("❌ Failed to create admin_users table: %v", err)
	}
	fmt.Println("✅ admin_users table created")

	// Check if super admin already exists
	var exists bool
	db.Raw("SELECT EXISTS(SELECT 1 FROM admin_users WHERE username = 'superadmin')").Scan(&exists)

	if exists {
		fmt.Println("ℹ️  Super admin already exists, skipping insert...")
	} else {
		// Insert default super admin
		fmt.Println("🔄 Inserting default super admin...")
		insertSQL := `
		INSERT INTO admin_users (username, email, password_hash, full_name, role, sekolah_id, phone)
		VALUES (
			'superadmin',
			'superadmin@spmb.batam.go.id',
			'$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyYzW5qJ/l9QK',
			'Super Administrator',
			'superadmin',
			NULL,
			'081234567890'
		)`

		if err := db.Exec(insertSQL).Error; err != nil {
			log.Fatalf("❌ Failed to insert super admin: %v", err)
		}
		fmt.Println("✅ Default super admin inserted")
	}

	// Verify the user was inserted
	var count int64
	db.Raw("SELECT COUNT(*) FROM admin_users WHERE username = 'superadmin'").Scan(&count)
	fmt.Printf("📊 Super admin count: %d\n", count)

	fmt.Println("✅ Setup complete!")
	fmt.Println("\n🔑 Admin Login Credentials:")
	fmt.Println("   Username: superadmin")
	fmt.Println("   Password: SuperAdmin123!")
	fmt.Println("   Email: superadmin@spmb.batam.go.id")
}
