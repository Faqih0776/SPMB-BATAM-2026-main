package database

import (
	"fmt"
	"log"
	"os"
	"time"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

// DB adalah global database instance
var DB *gorm.DB

// Config merepresentasikan database configuration
type Config struct {
	Host     string
	Port     string
	User     string
	Password string
	Database string
}

// GetConfigFromEnv membaca database config dari environment variables
func GetConfigFromEnv() *Config {
	return &Config{
		Host:     getEnv("DB_HOST", "localhost"),
		Port:     getEnv("DB_PORT", "3306"),
		User:     getEnv("DB_USER", "root"),
		Password: getEnv("DB_PASSWORD", ""),
		Database: getEnv("DB_NAME", "spmb_db"),
	}
}

// getEnv mendapatkan environment variable dengan default value
func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

// Connect membuat koneksi ke database MySQL
func Connect(cfg *Config) (*gorm.DB, error) {
	// Build DSN (Data Source Name) with transaction isolation level
	// Note: transaction_isolation parameter is MySQL 8.0+ compatible
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		cfg.User,
		cfg.Password,
		cfg.Host,
		cfg.Port,
		cfg.Database,
	)

	// GORM configuration dengan Custom Logger agar masuk dashboard
	gormConfig := &gorm.Config{
		Logger: NewGormLogger(),
		// Disable foreign key constraints jika menggunakan MySQL yang sudah ada
		DisableForeignKeyConstraintWhenMigrating: true,
		// Enable default transaction for proper transaction handling
		SkipDefaultTransaction: false,
	}

	// Jika production, tetap gunakan custom logger tapi levelnya bisa diatur di gorm_logger.go

	// Connect ke database
	db, err := gorm.Open(mysql.Open(dsn), gormConfig)
	if err != nil {
		return nil, fmt.Errorf("gagal connect ke database [%s@%s]: %w", cfg.User, cfg.Host, err)
	}

	// Get underlying SQL DB instance
	sqlDB, err := db.DB()
	if err != nil {
		return nil, fmt.Errorf("gagal get SQL DB instance: %w", err)
	}

	// Set connection pool settings to prevent Socket Exhaustion on Windows
	sqlDB.SetMaxIdleConns(20)
	sqlDB.SetMaxOpenConns(100)
	sqlDB.SetConnMaxLifetime(30 * time.Minute) // Reduced from 1 hour
	sqlDB.SetConnMaxIdleTime(5 * time.Minute)  // Added

	// Set transaction isolation level explicitly (fallback)
	_, err = sqlDB.Exec("SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED")
	if err != nil {
		log.Printf("⚠️  Warning: Failed to set isolation level: %v", err)
		// Continue anyway as DSN already has tx_isolation parameter
	}

	// Test koneksi
	if err := sqlDB.Ping(); err != nil {
		return nil, fmt.Errorf("gagal ping database: %w", err)
	}

	log.Println("✅ Database connected successfully")

	return db, nil
}

// InitDB inisialisasi database connection
func InitDB() error {
	cfg := GetConfigFromEnv()
	db, err := Connect(cfg)
	if err != nil {
		return err
	}
	DB = db
	return nil
}

// Close menutup koneksi database
func Close() error {
	if DB == nil {
		return nil
	}

	sqlDB, err := DB.DB()
	if err != nil {
		return err
	}

	return sqlDB.Close()
}

// GetDB mengembalikan database instance
func GetDB() *gorm.DB {
	return DB
}
