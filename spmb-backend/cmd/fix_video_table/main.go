package main

import (
	"log"

	"github.com/joho/godotenv"
	"github.com/spmb/backend/internal/database"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("Warning: .env file not found")
	}

	dbConfig := database.GetConfigFromEnv()
	db, err := database.Connect(dbConfig)
	if err != nil {
		log.Fatalf("Failed to connect: %v", err)
	}

	// Check if type column exists in ms_video_tutorial
	var count int64
	db.Raw("SELECT count(*) FROM information_schema.columns WHERE table_name = 'ms_video_tutorial' AND column_name = 'type'").Scan(&count)

	if count == 0 {
		log.Println("Column 'type' not found in 'ms_video_tutorial'. Adding it...")
		err = db.Exec("ALTER TABLE ms_video_tutorial ADD COLUMN type VARCHAR(50) DEFAULT 'youtube' AFTER description").Error
		if err != nil {
			log.Fatalf("Failed to add column: %v", err)
		}
		log.Println("Column 'type' added successfully.")
	} else {
		log.Println("Column 'type' already exists.")
	}
}
