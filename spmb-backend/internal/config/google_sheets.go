package config

import (
	"fmt"
	"os"
	"strings"
	"time"
)

var defaultGoogleSheetsDatasets = []string{
	"overview",
	"account_verification_summary",
	"participant_status_summary",
	"capacity_by_kecamatan",
	"users",
	"participants",
	"schools",
	"school_zones",
	"school_quotas",
	"paths",
	"villages",
	"complaints",
}

type GoogleSheetsSyncConfig struct {
	Enabled         bool
	SpreadsheetID   string
	CredentialsFile string
	CredentialsJSON string
	APIKey          string
	SheetPrefix     string
	SyncOnBoot      bool
	SyncInterval    time.Duration
	Datasets        []string
}

func LoadGoogleSheetsSyncConfigFromEnv() (*GoogleSheetsSyncConfig, error) {
	cfg := &GoogleSheetsSyncConfig{
		Enabled:         strings.EqualFold(strings.TrimSpace(os.Getenv("GOOGLE_SHEETS_ENABLED")), "true"),
		SpreadsheetID:   strings.TrimSpace(os.Getenv("GOOGLE_SHEETS_SPREADSHEET_ID")),
		CredentialsFile: strings.TrimSpace(os.Getenv("GOOGLE_SHEETS_CREDENTIALS_FILE")),
		CredentialsJSON: strings.TrimSpace(os.Getenv("GOOGLE_SHEETS_CREDENTIALS_JSON")),
		APIKey:          strings.TrimSpace(os.Getenv("GOOGLE_SHEETS_API_KEY")),
		SheetPrefix:     strings.TrimSpace(os.Getenv("GOOGLE_SHEETS_SHEET_PREFIX")),
		SyncOnBoot:      strings.EqualFold(strings.TrimSpace(os.Getenv("GOOGLE_SHEETS_SYNC_ON_BOOT")), "true"),
		Datasets:        normalizeGoogleSheetsDatasets(os.Getenv("GOOGLE_SHEETS_SYNC_DATASETS")),
	}

	if cfg.Datasets == nil {
		cfg.Datasets = append([]string(nil), defaultGoogleSheetsDatasets...)
	}

	rawInterval := strings.TrimSpace(os.Getenv("GOOGLE_SHEETS_SYNC_INTERVAL"))
	if rawInterval != "" {
		interval, err := time.ParseDuration(rawInterval)
		if err != nil {
			return nil, fmt.Errorf("invalid GOOGLE_SHEETS_SYNC_INTERVAL: %w", err)
		}
		cfg.SyncInterval = interval
	}

	return cfg, nil
}

func (c *GoogleSheetsSyncConfig) ValidateForWrite() error {
	if c == nil {
		return fmt.Errorf("google sheets config is nil")
	}
	if !c.Enabled {
		return fmt.Errorf("google sheets sync is disabled")
	}
	if c.SpreadsheetID == "" {
		return fmt.Errorf("GOOGLE_SHEETS_SPREADSHEET_ID is required")
	}
	if c.CredentialsFile == "" && c.CredentialsJSON == "" {
		if c.APIKey != "" {
			return fmt.Errorf("GOOGLE_SHEETS_API_KEY is not sufficient for Google Sheets write access; use service account credentials")
		}
		return fmt.Errorf("GOOGLE_SHEETS_CREDENTIALS_FILE or GOOGLE_SHEETS_CREDENTIALS_JSON is required")
	}
	return nil
}

func normalizeGoogleSheetsDatasets(raw string) []string {
	raw = strings.TrimSpace(raw)
	if raw == "" || strings.EqualFold(raw, "all") {
		return append([]string(nil), defaultGoogleSheetsDatasets...)
	}

	parts := strings.Split(raw, ",")
	seen := make(map[string]struct{}, len(parts))
	result := make([]string, 0, len(parts))
	for _, part := range parts {
		part = strings.ToLower(strings.TrimSpace(part))
		if part == "" {
			continue
		}
		if _, exists := seen[part]; exists {
			continue
		}
		seen[part] = struct{}{}
		result = append(result, part)
	}

	if len(result) == 0 {
		return append([]string(nil), defaultGoogleSheetsDatasets...)
	}
	return result
}
