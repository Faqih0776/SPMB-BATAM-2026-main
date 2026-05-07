package lock

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"
)

// LockManager handles distributed locking across multiple backend instances
type LockManager struct {
	db *gorm.DB
}

// DistributedLock represents a lock record in the database
type DistributedLock struct {
	LockName  string    `gorm:"column:lock_name;primaryKey"`
	LockedBy  string    `gorm:"column:locked_by"`
	LockedAt  time.Time `gorm:"column:locked_at"`
	ExpiresAt time.Time `gorm:"column:expires_at"`
	Version   int       `gorm:"column:version"`
}

// TableName specifies the table name for DistributedLock
func (DistributedLock) TableName() string {
	return "distributed_locks"
}

// NewLockManager creates a new LockManager instance
func NewLockManager(db *gorm.DB) *LockManager {
	return &LockManager{db: db}
}

// WithLock executes a function while holding a distributed lock
// Parameters:
//   - ctx: context for cancellation
//   - lockName: unique name for the lock
//   - lockedBy: identifier for who holds the lock (e.g., instance ID)
//   - ttl: time-to-live for the lock
//   - fn: function to execute while holding the lock
func (lm *LockManager) WithLock(ctx context.Context, lockName, lockedBy string, ttl time.Duration, fn func() error) error {
	// Try to acquire lock
	var lock DistributedLock
	result := lm.db.WithContext(ctx).Where("lock_name = ?", lockName).First(&lock)

	acquired := false
	if result.Error == gorm.ErrRecordNotFound {
		// Lock doesn't exist - create it
		lock = DistributedLock{
			LockName:  lockName,
			LockedBy:  lockedBy,
			LockedAt:  time.Now(),
			ExpiresAt: time.Now().Add(ttl),
			Version:   1,
		}
		err := lm.db.WithContext(ctx).Create(&lock).Error
		acquired = (err == nil)
	} else if result.Error != nil {
		return fmt.Errorf("failed to check lock: %w", result.Error)
	} else if time.Now().After(lock.ExpiresAt) {
		// Lock exists but expired - try to steal it
		result := lm.db.WithContext(ctx).Exec(`
			UPDATE distributed_locks
			SET locked_by = ?, locked_at = NOW(), expires_at = NOW() + ?, version = version + 1
			WHERE lock_name = ? AND version = ? AND expires_at < NOW()
		`, lockedBy, int(ttl.Seconds()), lockName, lock.Version)

		acquired = result.RowsAffected > 0
	}

	if !acquired {
		return fmt.Errorf("lock '%s' is already held", lockName)
	}

	// Execute function with lock held
	err := fn()

	// Release lock regardless of function result
	defer lm.ReleaseLock(ctx, lockName, lockedBy)

	return err
}

// ReleaseLock releases a distributed lock
func (lm *LockManager) ReleaseLock(ctx context.Context, lockName, lockedBy string) {
	lm.db.WithContext(ctx).Exec(`
		DELETE FROM distributed_locks
		WHERE lock_name = ? AND locked_by = ?
	`, lockName, lockedBy)
}

// ExtendLock extends the TTL of an existing lock
func (lm *LockManager) ExtendLock(ctx context.Context, lockName, lockedBy string, ttl time.Duration) error {
	result := lm.db.WithContext(ctx).Exec(`
		UPDATE distributed_locks
		SET expires_at = NOW() + ?, version = version + 1
		WHERE lock_name = ? AND locked_by = ?
	`, int(ttl.Seconds()), lockName, lockedBy)

	if result.Error != nil {
		return fmt.Errorf("failed to extend lock: %w", result.Error)
	}

	if result.RowsAffected == 0 {
		return fmt.Errorf("lock not found or not owned by this instance")
	}

	return nil
}

// IsLocked checks if a lock is currently held
func (lm *LockManager) IsLocked(ctx context.Context, lockName string) (bool, error) {
	var lock DistributedLock
	result := lm.db.WithContext(ctx).Where("lock_name = ?", lockName).First(&lock)

	if result.Error == gorm.ErrRecordNotFound {
		return false, nil
	}

	if result.Error != nil {
		return false, fmt.Errorf("failed to check lock: %w", result.Error)
	}

	// Check if lock is expired
	if time.Now().After(lock.ExpiresAt) {
		return false, nil
	}

	return true, nil
}
