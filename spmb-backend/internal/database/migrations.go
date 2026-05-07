package database

import (
	"database/sql"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	_ "github.com/go-sql-driver/mysql"
	"github.com/spmb/backend/internal/config"
)

// RunMigrations executes all SQL migrations from sql/ folder
func RunMigrations(dbConfig *config.DatabaseConfig) error {
	// Connect to database (MySQL format)
	connStr := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local&multiStatements=true",
		dbConfig.User, dbConfig.Password, dbConfig.Host, dbConfig.Port, dbConfig.Name)

	db, err := sql.Open("mysql", connStr)
	if err != nil {
		return fmt.Errorf("failed to connect to database: %w", err)
	}
	defer db.Close()

	// Test connection
	if err := db.Ping(); err != nil {
		return fmt.Errorf("failed to ping database: %w", err)
	}

	fmt.Println("✅ Connected to database, running migrations...")

	// 1. Create migrations table if not exists
	_, err = db.Exec(`
		CREATE TABLE IF NOT EXISTS migrations (
			id INT AUTO_INCREMENT PRIMARY KEY,
			filename VARCHAR(255) NOT NULL UNIQUE,
			applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		)
	`)
	if err != nil {
		return fmt.Errorf("failed to create migrations table: %w", err)
	}

	// 2. Get applied migrations
	rows, err := db.Query("SELECT filename FROM migrations")
	if err != nil {
		return fmt.Errorf("failed to fetch applied migrations: %w", err)
	}
	appliedMigrations := make(map[string]bool)
	for rows.Next() {
		var filename string
		if err := rows.Scan(&filename); err != nil {
			return fmt.Errorf("failed to scan migration filename: %w", err)
		}
		appliedMigrations[filename] = true
	}
	rows.Close()

	// Get SQL files from sql/ directory
	sqlDir := "sql"
	if _, err := os.Stat(sqlDir); os.IsNotExist(err) {
		sqlDir = "../sql"
		if _, err := os.Stat(sqlDir); os.IsNotExist(err) {
			sqlDir = filepath.Join("spmb-backend", "sql")
		}
	}

	entries, err := os.ReadDir(sqlDir)
	if err != nil {
		return fmt.Errorf("failed to read sql directory %s: %w", sqlDir, err)
	}

	var sqlFiles []string
	for _, entry := range entries {
		if !entry.IsDir() && strings.HasSuffix(entry.Name(), ".sql") {
			sqlFiles = append(sqlFiles, entry.Name())
		}
	}
	sort.Strings(sqlFiles)

	// Run each migration
	for _, fileName := range sqlFiles {
		// Skip if already applied
		if appliedMigrations[fileName] {
			continue
		}

		fmt.Printf("📄 Running migration: %s\n", fileName)

		content, err := os.ReadFile(filepath.Join(sqlDir, fileName))
		if err != nil {
			return fmt.Errorf("failed to read migration file %s: %w", fileName, err)
		}

		statements := splitStatements(string(content))

		// Start a transaction for each migration file
		tx, err := db.Begin()
		if err != nil {
			return fmt.Errorf("failed to start transaction for %s: %w", fileName, err)
		}

		for _, stmt := range statements {
			if strings.TrimSpace(stmt) == "" {
				continue
			}

			_, err = tx.Exec(stmt)
			if err != nil {
				errStr := strings.ToLower(err.Error())
				if strings.Contains(errStr, "already exists") ||
					strings.Contains(errStr, "duplicate") ||
					strings.Contains(errStr, "1060") ||
					strings.Contains(errStr, "1050") ||
					strings.Contains(errStr, "1062") {
					continue
				}
				tx.Rollback()
				return fmt.Errorf("failed to execute migration %s: %w\nStatement: %s", fileName, err, stmt)
			}
		}

		// Record the migration
		_, err = tx.Exec("INSERT INTO migrations (filename) VALUES (?)", fileName)
		if err != nil {
			tx.Rollback()
			return fmt.Errorf("failed to record migration %s: %w", fileName, err)
		}

		if err := tx.Commit(); err != nil {
			return fmt.Errorf("failed to commit migration %s: %w", fileName, err)
		}

		fmt.Printf("   ✅ Migration applied: %s\n", fileName)
	}

	fmt.Println("🎉 All migrations completed successfully!")
	return nil
}

// splitStatements splits SQL content into individual statements
// Handles simple semicolon delimiter, ignoring those inside string literals
func splitStatements(sql string) []string {
	var statements []string
	var currentStmt strings.Builder
	var inString bool
	var stringQuote rune
	var escapeNext bool

	for _, r := range sql {
		if escapeNext {
			currentStmt.WriteRune(r)
			escapeNext = false
			continue
		}

		switch r {
		case '\\':
			escapeNext = true
			currentStmt.WriteRune(r)
		case '\'', '"', '`':
			if !inString {
				inString = true
				stringQuote = r
			} else if r == stringQuote {
				inString = false
				stringQuote = 0
			}
			currentStmt.WriteRune(r)
		case ';':
			if !inString {
				stmt := strings.TrimSpace(currentStmt.String())
				if stmt != "" {
					// Remove trailing semicolon
					statements = append(statements, stmt+";")
				}
				currentStmt.Reset()
			} else {
				currentStmt.WriteRune(r)
			}
		default:
			currentStmt.WriteRune(r)
		}
	}

	// Add the last statement if it doesn't end with semicolon
	lastStmt := strings.TrimSpace(currentStmt.String())
	if lastStmt != "" {
		statements = append(statements, lastStmt)
	}

	return statements
}
