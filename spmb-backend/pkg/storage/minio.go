package storage

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"mime/multipart"
	"net/url"
	"path/filepath"
	"strings"
	"time"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
)

// MinIOClient adalah wrapper untuk MinIO client
type MinIOClient struct {
	client *minio.Client
	bucket string
}

// Config untuk MinIO connection
type MinIOConfig struct {
	Endpoint        string
	AccessKeyID     string
	SecretAccessKey string
	Bucket          string
	UseSSL          bool
}

// NewMinIOClient membuat MinIO client baru
func NewMinIOClient(config *MinIOConfig) (*MinIOClient, error) {
	// Initialize MinIO client
	client, err := minio.New(config.Endpoint, &minio.Options{
		Creds:  credentials.NewStaticV4(config.AccessKeyID, config.SecretAccessKey, ""),
		Secure: config.UseSSL,
	})
	if err != nil {
		return nil, fmt.Errorf("gagal connect ke MinIO: %w", err)
	}

	ctx := context.Background()

	// Cek apakah bucket sudah ada, jika belum buat bucket baru
	exists, err := client.BucketExists(ctx, config.Bucket)
	if err != nil {
		return nil, fmt.Errorf("gagal cek bucket: %w", err)
	}

	if !exists {
		// Buat bucket
		err = client.MakeBucket(ctx, config.Bucket, minio.MakeBucketOptions{})
		if err != nil {
			return nil, fmt.Errorf("gagal membuat bucket: %w", err)
		}

		// Set bucket policy menjadi public read untuk file yang diupload
		// Dalam production, gunakan signed URL atau policy yang lebih ketat
		policy := `{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"AWS":["*"]},"Action":["s3:GetObject"],"Resource":["arn:aws:s3:::` + config.Bucket + `/*"]}]}`

		err = client.SetBucketPolicy(ctx, config.Bucket, policy)
		if err != nil {
			log.Printf("Warning: Gagal set bucket policy: %v", err)
		}
	}

	return &MinIOClient{
		client: client,
		bucket: config.Bucket,
	}, nil
}

// UploadFile upload file ke MinIO
func (m *MinIOClient) UploadFile(ctx context.Context, objectName string, file multipart.File, fileSize int64, contentType string) (string, error) {
	if objectName == "" {
		return "", errors.New("object name tidak boleh kosong")
	}

	if file == nil {
		return "", errors.New("file tidak boleh nil")
	}

	// Upload file ke MinIO
	_, err := m.client.PutObject(ctx, m.bucket, objectName, file, fileSize, minio.PutObjectOptions{
		ContentType: contentType,
	})
	if err != nil {
		return "", fmt.Errorf("gagal upload file: %w", err)
	}

	// Generate file URL
	fileURL := fmt.Sprintf("%s/%s/%s", m.client.EndpointURL().String(), m.bucket, objectName)

	return fileURL, nil
}

// EnsureFolder ensures a logical "folder" exists by creating a placeholder object if needed.
// Note: S3/MinIO doesn't have real folders; this is for UI/organization only.
// Example: prefix "peserta/1234567890/" -> object "peserta/1234567890/.keep"
func (m *MinIOClient) EnsureFolder(ctx context.Context, prefix string) error {
	if prefix == "" {
		return errors.New("prefix tidak boleh kosong")
	}

	if !strings.HasSuffix(prefix, "/") {
		prefix += "/"
	}

	objectName := prefix + ".keep"

	_, err := m.client.StatObject(ctx, m.bucket, objectName, minio.StatObjectOptions{})
	if err == nil {
		return nil
	}
	if minio.ToErrorResponse(err).Code != "NoSuchKey" {
		// On some setups, StatObject may return different codes; treat unknown as real error.
		return fmt.Errorf("gagal cek folder placeholder: %w", err)
	}

	_, putErr := m.client.PutObject(ctx, m.bucket, objectName, strings.NewReader(""), 0, minio.PutObjectOptions{
		ContentType: "text/plain",
	})
	if putErr != nil {
		return fmt.Errorf("gagal membuat folder placeholder: %w", putErr)
	}
	return nil
}

// UploadFileFromBytes upload file dari bytes ke MinIO
func (m *MinIOClient) UploadFileFromBytes(ctx context.Context, objectName string, data []byte, contentType string) (string, error) {
	if objectName == "" {
		return "", errors.New("object name tidak boleh kosong")
	}

	if len(data) == 0 {
		return "", errors.New("data tidak boleh kosong")
	}

	// Upload file ke MinIO
	_, err := m.client.PutObject(ctx, m.bucket, objectName, bytes.NewReader(data), int64(len(data)), minio.PutObjectOptions{
		ContentType: contentType,
	})
	if err != nil {
		return "", fmt.Errorf("gagal upload file: %w", err)
	}

	// Generate file URL
	fileURL := fmt.Sprintf("%s/%s/%s", m.client.EndpointURL().String(), m.bucket, objectName)

	return fileURL, nil
}

// DownloadFile download file dari MinIO — objectName harus berupa object key (bukan full URL)
func (m *MinIOClient) DownloadFile(ctx context.Context, objectName string) ([]byte, error) {
	if objectName == "" {
		return nil, errors.New("object name tidak boleh kosong")
	}

	// Jika diberi full URL, ekstrak object key saja
	if strings.HasPrefix(objectName, "http") {
		objectName = m.ExtractObjectKey(objectName)
		if objectName == "" {
			return nil, errors.New("Tidak bisa mengekstrak object key dari URL")
		}
	}

	// Download file
	obj, err := m.client.GetObject(ctx, m.bucket, objectName, minio.GetObjectOptions{})
	if err != nil {
		return nil, fmt.Errorf("gagal download file: %w", err)
	}
	defer obj.Close()

	// Read file content
	data, err := io.ReadAll(obj)
	if err != nil {
		return nil, fmt.Errorf("gagal read file: %w", err)
	}

	return data, nil
}

// ExtractObjectKey extracts the MinIO object key from a full URL.
// e.g. "http://minio:9000/spmb-berkas/123/kk/file.pdf" → "123/kk/file.pdf"
func (m *MinIOClient) ExtractObjectKey(rawURL string) string {
	parsed, err := url.Parse(rawURL)
	if err != nil {
		return rawURL
	}
	// path = /bucket/object/key
	pathWithoutLeading := strings.TrimPrefix(parsed.Path, "/")
	// strip the bucket name prefix
	bucketPrefix := m.bucket + "/"
	if strings.HasPrefix(pathWithoutLeading, bucketPrefix) {
		return strings.TrimPrefix(pathWithoutLeading, bucketPrefix)
	}
	// fallback: strip first segment (the bucket)
	parts := strings.SplitN(pathWithoutLeading, "/", 2)
	if len(parts) == 2 {
		return parts[1]
	}
	return pathWithoutLeading
}

// DeleteFile menghapus file dari MinIO
func (m *MinIOClient) DeleteFile(ctx context.Context, objectName string) error {
	if objectName == "" {
		return errors.New("object name tidak boleh kosong")
	}

	err := m.client.RemoveObject(ctx, m.bucket, objectName, minio.RemoveObjectOptions{})
	if err != nil {
		return fmt.Errorf("gagal hapus file: %w", err)
	}

	return nil
}

// FileExists cek apakah file ada di MinIO
func (m *MinIOClient) FileExists(ctx context.Context, objectName string) (bool, error) {
	if objectName == "" {
		return false, errors.New("object name tidak boleh kosong")
	}

	_, err := m.client.StatObject(ctx, m.bucket, objectName, minio.StatObjectOptions{})
	if err != nil {
		// Jika error adalah "not found", return false
		if strings.Contains(err.Error(), "not found") {
			return false, nil
		}
		return false, fmt.Errorf("gagal cek file: %w", err)
	}

	return true, nil
}

// GetFileURL mendapatkan URL file dari MinIO
func (m *MinIOClient) GetFileURL(objectName string) string {
	return fmt.Sprintf("%s/%s/%s", m.client.EndpointURL().String(), m.bucket, objectName)
}

// GeneratePresignedURL generate presigned URL untuk file (temporary access)
func (m *MinIOClient) GeneratePresignedURL(ctx context.Context, objectName string, expiry time.Duration) (string, error) {
	if objectName == "" {
		return "", errors.New("object name tidak boleh kosong")
	}

	presignedURL, err := m.client.PresignedGetObject(ctx, m.bucket, objectName, expiry, nil)
	if err != nil {
		return "", fmt.Errorf("gagal generate presigned URL: %w", err)
	}

	return presignedURL.String(), nil
}

// Helper functions

// GenerateObjectName generate nama object yang unik untuk file
func GenerateObjectName(userID int, fileType, originalFilename string) string {
	// Format: {userID}/{fileType}/{timestamp}-{originalFilename}
	// Contoh: 123/kk/20250109-123456789-ktp.jpg

	ext := filepath.Ext(originalFilename)
	timestamp := time.Now().Format("20060102-150405")

	return fmt.Sprintf("%d/%s/%s%s", userID, fileType, timestamp, ext)
}

func sanitizeFilenameComponent(input string) string {
	s := strings.TrimSpace(input)
	s = strings.ReplaceAll(s, "\\", "_")
	s = strings.ReplaceAll(s, "/", "_")
	s = strings.ReplaceAll(s, ":", "_")
	s = strings.ReplaceAll(s, "*", "_")
	s = strings.ReplaceAll(s, "?", "_")
	s = strings.ReplaceAll(s, "\"", "_")
	s = strings.ReplaceAll(s, "<", "_")
	s = strings.ReplaceAll(s, ">", "_")
	s = strings.ReplaceAll(s, "|", "_")
	s = strings.ReplaceAll(s, " ", "_")
	s = strings.ReplaceAll(s, "\t", "_")
	s = strings.ReplaceAll(s, "\n", "_")
	s = strings.ReplaceAll(s, "\r", "_")
	s = strings.ReplaceAll(s, "__", "_")
	s = strings.Trim(s, "._-")
	if s == "" {
		return "dokumen"
	}
	return s
}

// GenerateObjectNameByNIK generates object name in format: peserta/{NIK}/{NIK}_{namaDokumen}.{ext}
func GenerateObjectNameByNIK(nik, namaDokumen, originalFilename string) string {
	ext := filepath.Ext(originalFilename)
	safeDocName := sanitizeFilenameComponent(namaDokumen)
	return fmt.Sprintf("peserta/%s/%s_%s%s", nik, nik, safeDocName, ext)
}

// ValidateFileType memvalidasi tipe file
func ValidateFileType(filename string, allowedTypes []string) bool {
	ext := strings.ToLower(filepath.Ext(filename))

	for _, allowedType := range allowedTypes {
		if ext == allowedType {
			return true
		}
	}

	return false
}

// ValidateFileSize memvalidasi ukuran file (dalam bytes)
func ValidateFileSize(fileSize int64, maxSize int64) bool {
	return fileSize <= maxSize
}

// GetContentType mendapatkan content type berdasarkan file extension
func GetContentType(filename string) string {
	ext := strings.ToLower(filepath.Ext(filename))

	switch ext {
	case ".jpg", ".jpeg":
		return "image/jpeg"
	case ".png":
		return "image/png"
	case ".pdf":
		return "application/pdf"
	case ".doc", ".docx":
		return "application/msword"
	case ".mp4":
		return "video/mp4"
	case ".webm":
		return "video/webm"
	case ".ogg":
		return "video/ogg"
	default:
		return "application/octet-stream"
	}
}

// Constants untuk file validation
const (
	MaxFileSize = 524288 // 512 KB dalam bytes
)

// Variables untuk allowed file types (tidak bisa const untuk slice)
var (
	AllowedImageTypes = []string{".jpg", ".jpeg", ".png"}
	AllowedDocTypes   = []string{".pdf"}
)

// FileInfo merepresentasikan informasi file yang diupload
type FileInfo struct {
	FieldName   string
	FileName    string
	FileSize    int64
	ContentType string
	FilePath    string
	ObjectName  string
}
