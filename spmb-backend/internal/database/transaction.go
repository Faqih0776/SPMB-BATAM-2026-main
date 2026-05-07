package database

import (
	"context"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"
)

const (
	maxRetryAttempts = 3
	retryDelay       = 100 * time.Millisecond
)

// TxOptions defines transaction options
type TxOptions struct {
	IsolationLevel string // "READ-COMMITTED", "REPEATABLE-READ", "SERIALIZABLE"
	ReadOnly       bool
	Timeout        time.Duration
}

// TransactionWithRetry executes a transaction with retry logic for optimistic locking conflicts
func TransactionWithRetry(ctx context.Context, db *gorm.DB, opts TxOptions, fn func(tx *gorm.DB) error) error {
	var lastErr error

	for attempt := 0; attempt < maxRetryAttempts; attempt++ {
		err := db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
			// Set isolation level if specified
			if opts.IsolationLevel != "" {
				err := tx.Exec(fmt.Sprintf("SET TRANSACTION ISOLATION LEVEL %s", opts.IsolationLevel)).Error
				if err != nil {
					return fmt.Errorf("failed to set isolation level: %w", err)
				}
			}

			// Set read-only if specified
			if opts.ReadOnly {
				err := tx.Exec("SET TRANSACTION READ ONLY").Error
				if err != nil {
					return fmt.Errorf("failed to set read-only: %w", err)
				}
			}

			return fn(tx)
		})

		if err == nil {
			return nil
		}

		// Check if error is retryable
		if isRetryableError(err) {
			lastErr = err
			time.Sleep(retryDelay * time.Duration(attempt+1))
			continue
		}

		return err
	}

	return fmt.Errorf("transaction failed after %d attempts: %w", maxRetryAttempts, lastErr)
}

// isRetryableError checks if error is due to concurrent modification
func isRetryableError(err error) bool {
	if err == nil {
		return false
	}

	errStr := strings.ToLower(err.Error())

	// MySQL deadlock or lock wait timeout
	if strings.Contains(errStr, "deadlock") ||
		strings.Contains(errStr, "lock wait timeout") ||
		strings.Contains(errStr, "concurrent modification") ||
		strings.Contains(errStr, "duplicate entry") {
		return true
	}

	return false
}

// TransactionOptions for common scenarios
var (
	DefaultTxOpts = TxOptions{IsolationLevel: "READ-COMMITTED", ReadOnly: false}
	ReadCommitted = TxOptions{IsolationLevel: "READ-COMMITTED", ReadOnly: false}
	ReadOnlyTx    = TxOptions{IsolationLevel: "READ-COMMITTED", ReadOnly: true}
	Serializable  = TxOptions{IsolationLevel: "SERIALIZABLE", ReadOnly: false}
)
