package main

import (
	"context"
	"log"
	"os"
	"time"

	"github.com/joho/godotenv"
	"github.com/spmb/backend/internal/config"
	"github.com/spmb/backend/internal/database"
	"github.com/spmb/backend/internal/repository"
	"github.com/spmb/backend/internal/service"
	"github.com/spmb/backend/pkg/googlesheets"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("warning: .env file not found, using system environment variables")
	}

	cfg, err := config.LoadGoogleSheetsSyncConfigFromEnv()
	if err != nil {
		log.Fatalf("failed to load Google Sheets sync config: %v", err)
	}
	if err := cfg.ValidateForWrite(); err != nil {
		log.Fatalf("invalid Google Sheets sync config: %v", err)
	}

	db, err := database.Connect(database.GetConfigFromEnv())
	if err != nil {
		log.Fatalf("failed to connect to database: %v", err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
	defer cancel()

	writer, err := googlesheets.NewClient(ctx, cfg)
	if err != nil {
		log.Fatalf("failed to initialize Google Sheets client: %v", err)
	}

	syncRepo := repository.NewGoogleSheetsSyncRepository(db)
	syncService := service.NewGoogleSheetsSyncService(cfg, syncRepo, writer)

	datasets := os.Args[1:]
	report, err := syncService.Sync(ctx, service.GoogleSheetsSyncRequest{Datasets: datasets})
	if err != nil {
		log.Fatalf("google sheets sync failed: %v", err)
	}

	log.Printf("google sheets sync completed spreadsheet=%s started_at=%s completed_at=%s dataset_count=%d",
		report.SpreadsheetID,
		report.StartedAt.Format(time.RFC3339),
		report.CompletedAt.Format(time.RFC3339),
		len(report.Reports),
	)
	for _, item := range report.Reports {
		log.Printf("dataset=%s sheet=%s rows=%d inserted=%d updated=%d", item.Dataset, item.Sheet, item.Rows, item.Inserted, item.Updated)
	}
}
