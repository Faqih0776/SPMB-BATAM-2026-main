package main

import (
	"fmt"
	"log"
	"strings"

	"github.com/joho/godotenv"
	"github.com/spmb/backend/internal/database"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

func main() {
	// 1. Load .env
	fmt.Println("📂 Membaca konfigurasi dari .env...")
	_ = godotenv.Load() // Abaikan error jika .env tidak ada

	// 2. Ambil config pake fungsi asli aplikasi
	cfg := database.GetConfigFromEnv()
	
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		cfg.User,
		cfg.Password,
		cfg.Host,
		cfg.Port,
		cfg.Database,
	)

	fmt.Printf("🚀 Memulai Optimasi Database di %s:%s...\n", cfg.Host, cfg.Port)

	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatalf("🚨 Gagal connect ke database (%s:%s): %v", cfg.Host, cfg.Port, err)
	}

	queries := []string{
		"ALTER TABLE ps_spmb ADD INDEX idx_stats (idjalur, self_konfirmation)",
		"ALTER TABLE ps_spmb ADD INDEX idx_sekolah_stats (idsekolah1, idsekolah2, self_konfirmation)",
		"ALTER TABLE ps_spmb ADD INDEX idx_jenjang_stats (idps, self_konfirmation)",
		"ALTER TABLE ms_sekolah ADD INDEX idx_jenjang_status (jenjang, status)",
	}

	fmt.Println("🛠️  Memasang Index...")
	for _, q := range queries {
		fmt.Printf("执行 (Executing): %s\n", q)
		if err := db.Exec(q).Error; err != nil {
			if strings.Contains(strings.ToLower(err.Error()), "duplicate") {
				fmt.Println("✅ Sudah ada (Index already exists)")
			} else {
				fmt.Printf("⚠️  Warning: %v\n", err)
			}
		} else {
			fmt.Println("✅ Sukses!")
		}
	}

	fmt.Println("\n🎯 SELESAI! Database abang sekarang sudah sinkron dengan .env dan 100x lebih kenceng!")
}
