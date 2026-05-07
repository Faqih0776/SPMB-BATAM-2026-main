package logger

import (
	"context"
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"runtime"

	"gopkg.in/natefinch/lumberjack.v2"
)

// Fields adalah tipe alias untuk mempermudah penulisan log fields
type Fields map[string]any

var logInstance *slog.Logger

// Init menginisialisasi logger global dengan format JSON
func Init(serviceName string, env string) {
	// Konfigurasi Log Rotation dengan Lumberjack
	logFile := &lumberjack.Logger{
		Filename:   filepath.Join("deploy", "logging", "logs", "backend.log"),
		MaxSize:    100, // megabytes
		MaxBackups: 3,
		MaxAge:     28,   // days
		Compress:   true, // disabled by default
	}

	// Tulis ke Stdout (debug) dan File (Promtail)
	multiWriter := io.MultiWriter(os.Stdout, logFile)

	opts := &slog.HandlerOptions{
		Level: slog.LevelInfo,
		// Menampilkan file dan line number jika levelnya Debug
		AddSource: env == "development",
	}

	// Output ke MultiWriter
	handler := slog.NewJSONHandler(multiWriter, opts)
	
	// Tambahkan label default (service, env, hostname)
	hostname, _ := os.Hostname()
	logInstance = slog.New(handler).With(
		slog.String("service", serviceName),
		slog.String("env", env),
		slog.String("hostname", hostname),
	)

	// Set sebagai default logger Go
	slog.SetDefault(logInstance)
}

// Get mengembalikan instance logger
func Get() *slog.Logger {
	if logInstance == nil {
		Init("spmb-backend", "production")
	}
	return logInstance
}

// Helper functions agar pemanggilan log lebih ringkas
func Info(msg string, args ...any) {
	Get().Info(msg, args...)
}

func Error(msg string, err error, args ...any) {
	if err != nil {
		args = append(args, slog.String("error", err.Error()))
	}
	Get().Error(msg, args...)
}

func Fatal(msg string, err error, args ...any) {
	if err != nil {
		args = append(args, slog.String("error", err.Error()))
	}
	Get().Error("FATAL: "+msg, args...)
	os.Exit(1)
}

func Warn(msg string, args ...any) {
	Get().Warn(msg, args...)
}

func Debug(msg string, args ...any) {
	Get().Debug(msg, args...)
}

// WithContext menambahkan field dari context (misal request_id)
func WithContext(ctx context.Context) *slog.Logger {
	l := Get()
	if requestID, ok := ctx.Value("request_id").(string); ok {
		l = l.With(slog.String("request_id", requestID))
	}
	return l
}

// TracePanic mencatat stack trace saat terjadi panic
func TracePanic(err any) {
	buf := make([]byte, 2048)
	n := runtime.Stack(buf, false)
	Get().Error("PANIC RECOVERED",
		slog.Any("panic_error", err),
		slog.String("stack_trace", string(buf[:n])),
	)
}
