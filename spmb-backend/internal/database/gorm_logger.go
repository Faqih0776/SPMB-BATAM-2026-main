package database

import (
	"context"
	"errors"
	"time"

	"github.com/spmb/backend/internal/pkg/logger"
	gormlogger "gorm.io/gorm/logger"
)

type GormLogger struct {
	SlowThreshold time.Duration
}

func NewGormLogger() *GormLogger {
	return &GormLogger{
		SlowThreshold: 200 * time.Millisecond,
	}
}

func (l *GormLogger) LogMode(level gormlogger.LogLevel) gormlogger.Interface {
	return l
}

func (l *GormLogger) Info(ctx context.Context, msg string, data ...interface{}) {
	logger.Info(msg, "data", data)
}

func (l *GormLogger) Warn(ctx context.Context, msg string, data ...interface{}) {
	logger.Warn(msg, "data", data)
}

func (l *GormLogger) Error(ctx context.Context, msg string, data ...interface{}) {
	logger.Error(msg, errors.New("sql error"), "data", data)
}

func (l *GormLogger) Trace(ctx context.Context, begin time.Time, fc func() (string, int64), err error) {
	elapsed := time.Since(begin)
	sql, rows := fc()

	if err != nil {
		logger.Error("❌ SQL Error", err, 
			"sql", sql, 
			"rows", rows, 
			"elapsed_ms", elapsed.Milliseconds(),
		)
		return
	}

	if elapsed > l.SlowThreshold {
		logger.Warn("⚠️ Slow SQL Trace", 
			"sql", sql, 
			"rows", rows, 
			"elapsed_ms", elapsed.Milliseconds(),
		)
		return
	}

	// Jangan log query sukses biar file log nggak bengkak (opsional)
}
