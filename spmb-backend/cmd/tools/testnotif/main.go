package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"time"

	"github.com/joho/godotenv"
	"github.com/spmb/backend/internal/service"
	"github.com/spmb/backend/pkg/email"
	"github.com/spmb/backend/pkg/whatsapp"
)

func main() {
	// 1. Load Environment
	err := godotenv.Load()
	if err != nil {
		log.Fatal("Error loading .env file")
	}

	// 2. Initialize Clients
	waConfig := &whatsapp.WhatsAppConfig{
		DatabasePath: os.Getenv("WA_DATABASE_PATH"),
	}
	waClient, err := whatsapp.NewWhatsAppClient(waConfig)
	if err != nil {
		log.Fatalf("Failed to initialize WhatsApp: %v", err)
	}

	emailConfig := &email.EmailConfig{
		SMTPHost:     os.Getenv("SMTP_HOST"),
		SMTPPort:     587,
		SMTPUser:     os.Getenv("SMTP_USER"),
		SMTPPassword: os.Getenv("SMTP_PASSWORD"),
		FromEmail:    os.Getenv("SMTP_FROM_EMAIL"),
		FromName:     os.Getenv("SMTP_FROM_NAME"),
	}
	emailClient := email.NewEmailClient(emailConfig)

	// 3. Initialize Notification Service
	notifService := service.NewNotificationService(waClient, emailClient, nil)

	// 4. Test Targets
	targetNumber := "088985172317"
	targetEmail := "tegar_aja@example.com" // Placeholder for testing fallback or concurrent send
	userName := "Tegar Aja (Test)"
	nik := "1234567890123456"
	noPendaftaran := "SPMB-2025-SMP-TEST-001"

	ctx := context.Background()

	// Wait for WA to connect
	time.Sleep(2 * time.Second)

	fmt.Println("🚀 Starting Notification Tests to:", targetNumber)

	// Test 1: Welcome Message
	fmt.Println("Testing Welcome Message...")
	err = notifService.SendWelcomeMessage(ctx, targetNumber, userName, noPendaftaran, nil)
	if err != nil {
		fmt.Printf("❌ Failed SendWelcomeMessage: %v\n", err)
	}

	// Test 2: Registration Progress (Missing Steps)
	fmt.Println("Testing Progress Notif (Missing Steps)...")
	missing := "- Unggah Berkas Persyaratan\n- Pilihan Sekolah"
	pdfLink := "http://localhost:3000/dashboard/cetak"
	err = notifService.SendRegistrationProgressNotification(ctx, targetEmail, targetNumber, userName, nik, "Data Diri", missing, pdfLink, nil, "", nil)
	if err != nil {
		fmt.Printf("❌ Failed SendRegistrationProgressNotification: %v\n", err)
	}

	// Test 3: Registration Progress (Completed)
	fmt.Println("Testing Progress Notif (All Completed)...")
	dummyPDF := []byte("%PDF-1.4\n1 0 obj\n<< /Title (Bukti Pendaftaran) >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF")
	err = notifService.SendRegistrationProgressNotification(ctx, targetEmail, targetNumber, userName, nik, "Konfirmasi Akhir", "", pdfLink, dummyPDF, "Bukti_Test.pdf", nil)
	if err != nil {
		fmt.Printf("❌ Failed SendRegistrationProgressNotification (Completed): %v\n", err)
	}

	// Test 4: Status Update
	fmt.Println("Testing Status Update Notif...")
	err = notifService.SendStatusUpdateNotification(ctx, targetNumber, userName, "DITERIMA", "Selamat! Berkas Anda berhasil diverifikasi oleh Panitia Batam.", nil)
	if err != nil {
		fmt.Printf("❌ Failed SendStatusUpdateNotification: %v\n", err)
	}

	fmt.Println("✅ All tests triggered. Check your WhatsApp!")

	// Keep alive briefly for async sends to finish
	time.Sleep(5 * time.Second)
}
