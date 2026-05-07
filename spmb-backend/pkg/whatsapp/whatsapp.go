// Package whatsapp provides WhatsApp notification functionality using WhatsMeow
package whatsapp

import (
	"context"
	"fmt"
	"log"
	"math/rand"
	"os"
	"strings"
	"time"

	_ "github.com/mattn/go-sqlite3"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/store/sqlstore"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	waLog "go.mau.fi/whatsmeow/util/log"
	"google.golang.org/protobuf/proto"
)

func getAppURL() string {
	url := os.Getenv("FRONTEND_URL")
	if url == "" {
		url = os.Getenv("APP_URL")
		if url == "" {
			return "https://spmb.batam.go.id"
		}
	}
	return url
}

// WhatsAppClient adalah wrapper untuk WhatsMeow
type WhatsAppClient struct {
	client    *whatsmeow.Client
	qrChan    chan string
	connected bool
	dbPath    string
	onMessage func(from, message string)
	onMedia   func(from string, data []byte, mimeType string, fileName string)
}

// WhatsAppMessage adalah struktur untuk pesan WhatsApp
type WhatsAppMessage struct {
	Number  string
	Message string
}

// WhatsAppConfig untuk WhatsApp connection
type WhatsAppConfig struct {
	DatabasePath string
}

// NewWhatsAppClient membuat WhatsApp client baru menggunakan WhatsMeow
func NewWhatsAppClient(config *WhatsAppConfig) (*WhatsAppClient, error) {
	dbPath := config.DatabasePath
	if dbPath == "" {
		dbPath = "./whatsapp.db"
	}

	waClient := &WhatsAppClient{
		dbPath: dbPath,
		qrChan: make(chan string, 1),
	}

	err := waClient.Init()
	if err != nil {
		return waClient, err
	}

	return waClient, nil
}

// Init initializes the WhatsApp client and database connection
func (w *WhatsAppClient) Init() error {
	if w.client != nil {
		return nil
	}

	ctx := context.Background()
	dbLog := waLog.Stdout("Database", "INFO", true)

	// Ensure directory exists
	dir := "./"
	if strings.Contains(w.dbPath, "/") {
		dir = w.dbPath[:strings.LastIndex(w.dbPath, "/")]
	}
	if dir != "" && dir != "./" {
		if err := os.MkdirAll(dir, 0755); err != nil {
			return fmt.Errorf("failed to create database directory: %w", err)
		}
	}

	// Try to connect to database
	container, err := sqlstore.New(ctx, "sqlite3", fmt.Sprintf("file:%s?_foreign_keys=on", w.dbPath), dbLog)
	if err != nil {
		container, err = sqlstore.New(ctx, "sqlite3", w.dbPath, dbLog)
		if err != nil {
			return fmt.Errorf("failed to connect to database: %w", err)
		}
	}

	deviceStore, err := container.GetFirstDevice(ctx)
	if err != nil {
		return fmt.Errorf("failed to get device: %w", err)
	}

	clientLog := waLog.Stdout("Client", "INFO", true)
	w.client = whatsmeow.NewClient(deviceStore, clientLog)
	w.client.AddEventHandler(w.handler)

	// Auto connect if logged in
	if w.client.Store.ID == nil {
		fmt.Println("No WhatsApp session found. QR code will be generated on Connect().")
	} else {
		err = w.client.Connect()
		if err != nil {
			fmt.Printf("⚠️  Warning: Failed to auto-connect to WhatsApp: %v\n", err)
		} else {
			w.connected = true
			fmt.Println("Successfully connected to WhatsApp")
		}
	}

	return nil
}

func (w *WhatsAppClient) handler(evt interface{}) {
	switch v := evt.(type) {
	case *events.Connected:
		w.connected = true
		fmt.Println("WhatsApp Connected")
	case *events.LoggedOut:
		w.connected = false
		fmt.Println("WhatsApp Logged Out")
	case *events.Message:
		jid := v.Info.Sender
		jid.Device = 0
		fromJID := jid.String()
		log.Printf("[WA-DEBUG] Incoming message from: %s", fromJID)
		if !v.Info.IsFromMe {
			// Handle Text
			if w.onMessage != nil {
				var content string
				if v.Message.GetConversation() != "" {
					content = v.Message.GetConversation()
				} else if v.Message.GetExtendedTextMessage().GetText() != "" {
					content = v.Message.GetExtendedTextMessage().GetText()
				}

				if content != "" {
					log.Printf("[WA-DEBUG] Received text: %s", content)
					go w.onMessage(fromJID, content)
				}
			}

			// Handle Media (Image)
			if w.onMedia != nil && v.Message.GetImageMessage() != nil {
				img := v.Message.GetImageMessage()
				log.Printf("[WA-DEBUG] Received image message")
				data, err := w.client.Download(context.Background(), img)
				if err == nil {
					go w.onMedia(fromJID, data, img.GetMimetype(), "whatsapp_upload.jpg")
				} else {
					log.Printf("[WA-DEBUG] Failed to download media: %v", err)
				}
			}
		} else {
			log.Printf("[WA-DEBUG] Message is from me, ignoring.")
		}
	}
}

// SetOnMedia sets the callback for incoming media messages
func (w *WhatsAppClient) SetOnMedia(callback func(from string, data []byte, mimeType string, fileName string)) {
	w.onMedia = callback
}

// SetOnMessage sets the callback for incoming text messages
func (w *WhatsAppClient) SetOnMessage(callback func(from, message string)) {
	w.onMessage = callback
}

// GetQRChannel returns a channel that receives QR code data
func (w *WhatsAppClient) GetQRChannel() chan string {
	return w.qrChan
}

// Connect starts the connection and returns a channel for QR codes if not logged in
func (w *WhatsAppClient) Connect(ctx context.Context) (<-chan whatsmeow.QRChannelItem, error) {
	if w == nil {
		return nil, fmt.Errorf("WhatsApp client is nil")
	}

	if w.client == nil {
		if err := w.Init(); err != nil {
			return nil, fmt.Errorf("failed to initialize WhatsApp client: %w", err)
		}
	}
	if w.client.Store.ID == nil {
		qrChan, err := w.client.GetQRChannel(ctx)
		if err != nil {
			return nil, err
		}
		err = w.client.Connect()
		if err != nil {
			return nil, err
		}
		return qrChan, nil
	} else {
		return nil, w.client.Connect()
	}
}

// SendMessage kirim pesan WhatsApp via WhatsMeow
func (w *WhatsAppClient) SendMessage(ctx context.Context, msg WhatsAppMessage) error {
	if w == nil {
		return fmt.Errorf("WhatsApp client is nil")
	}

	if w.client == nil {
		if err := w.Init(); err != nil {
			return fmt.Errorf("WhatsApp client not initialized and failed to init: %w", err)
		}
	}
	// ... (rest of the check)
	if !w.connected {
		// Try to reconnect if not connected but has session
		if w.client.Store.ID != nil {
			err := w.client.Connect()
			if err != nil {
				return fmt.Errorf("WhatsApp not connected and failed to reconnect: %w", err)
			}
			w.connected = true
		} else {
			return fmt.Errorf("WhatsApp not connected and no session found")
		}
	}

	// Format number
	target := msg.Number
	if len(target) > 0 && target[0] == '0' {
		target = "62" + target[1:]
	}
	if !strings.Contains(target, "@") { // Changed from contains to strings.Contains
		target = target + "@s.whatsapp.net"
	}

	jid, _ := types.ParseJID(target)
	// Strip device part as WhatsMeow requires non-device JID for basic SendMessage
	jid.Device = 0

	// Set typing indicator
	w.client.SendChatPresence(ctx, jid, types.ChatPresenceComposing, types.ChatPresenceMediaText)

	// Human-like delay
	typingTime := time.Duration(2+rand.Intn(3)) * time.Second
	time.Sleep(typingTime)

	log.Printf("[WA-DEBUG] Sending message to %s: %s", jid.String(), msg.Message)
	_, err := w.client.SendMessage(ctx, jid, &waE2E.Message{
		Conversation: proto.String(msg.Message),
	})

	// Stop typing
	w.client.SendChatPresence(ctx, jid, types.ChatPresencePaused, types.ChatPresenceMediaText)
	if err != nil {
		log.Printf("[WA-DEBUG] Failed to send message: %v", err)
	}
	return err
}

// SendDocument kirim dokumen PDF via WhatsApp
func (w *WhatsAppClient) SendDocument(ctx context.Context, number string, pdfData []byte, fileName string) error {
	if w == nil {
		return fmt.Errorf("WhatsApp client is nil")
	}

	if w.client == nil {
		if err := w.Init(); err != nil {
			return fmt.Errorf("WhatsApp client not initialized and failed to init: %w", err)
		}
	}

	// Format number
	target := number
	if len(target) > 0 && target[0] == '0' {
		target = "62" + target[1:]
	}
	if !contains(target, "@") {
		target = target + "@s.whatsapp.net"
	}

	jid, err := types.ParseJID(target)
	if err != nil {
		return fmt.Errorf("invalid JID: %w", err)
	}

	// Upload document
	resp, err := w.client.Upload(ctx, pdfData, whatsmeow.MediaDocument)
	if err != nil {
		return fmt.Errorf("failed to upload document: %w", err)
	}

	docMsg := &waE2E.DocumentMessage{
		URL:           proto.String(resp.URL),
		DirectPath:    proto.String(resp.DirectPath),
		MediaKey:      resp.MediaKey,
		Mimetype:      proto.String("application/pdf"),
		FileEncSHA256: resp.FileEncSHA256,
		FileSHA256:    resp.FileSHA256,
		FileLength:    proto.Uint64(uint64(len(pdfData))),
		Title:         proto.String(fileName),
		FileName:      proto.String(fileName),
	}

	_, err = w.client.SendMessage(ctx, jid, &waE2E.Message{
		DocumentMessage: docMsg,
	})
	if err != nil {
		return fmt.Errorf("failed to send document: %w", err)
	}

	fmt.Printf("✅ WhatsApp document sent to %s\n", number)
	return nil
}

func contains(s, substr string) bool {
	for i := 0; i <= len(s)-len(substr); i++ {
		if s[i:i+len(substr)] == substr {
			return true
		}
	}
	return false
}

// IsConnected cek apakah client terhubung
func (w *WhatsAppClient) IsConnected() bool {
	if w == nil || w.client == nil {
		return false
	}
	return w.connected && w.client.IsConnected()
}

// Disconnect disconnect WhatsApp client
func (w *WhatsAppClient) Disconnect(ctx context.Context) error {
	if w != nil && w.client != nil {
		w.client.Disconnect()
		w.connected = false
	}
	return nil
}

// Logout lapor keluar dari WhatsApp
func (w *WhatsAppClient) Logout(ctx context.Context) error {
	if w == nil || w.client == nil {
		return fmt.Errorf("client not initialized")
	}
	err := w.client.Logout(ctx)
	if err == nil {
		w.connected = false
	}
	return err
}

// GetBusinessNumber get nomor business WA yang terhubung
func (w *WhatsAppClient) GetBusinessNumber() string {
	if w == nil || w.client == nil || w.client.Store.ID == nil {
		return ""
	}
	return w.client.Store.ID.User
}

// SendRegistrationNotification kirim notifikasi setelah pendaftaran
func (w *WhatsAppClient) SendRegistrationNotification(ctx context.Context, nomorHP string, nama, noPendaftaran, jenjang string) error {
	message := fmt.Sprintf(
		"Halo *%s*,\n\nPendaftaran SPMB %s Tahun 2025/2026 berhasil!\n\nNomor Pendaftaran: *%s*\n\nSilakan lengkapi data diri, upload berkas, dan pilih sekolah pilihan melalui link berikut:\n%s/dashboard\n\nTerima kasih,\n*Dinas Pendidikan Kota Batam*",
		nama,
		jenjang,
		noPendaftaran,
		getAppURL(),
	)

	return w.SendMessage(ctx, WhatsAppMessage{
		Number:  nomorHP,
		Message: message,
	})
}

// SendStatusUpdateNotification kirim notifikasi update status
func (w *WhatsAppClient) SendStatusUpdateNotification(ctx context.Context, nomorHP string, nama, status, keterangan string) error {
	message := fmt.Sprintf(
		"Halo *%s*,\n\nStatus pendaftaran SPMB Anda telah diperbarui:\n\n*Status: %s*\n\n%s\n\nSilakan cek detail lengkapnya di:\n%s/dashboard\n\nTerima kasih,\n*Dinas Pendidikan Kota Batam*",
		nama,
		status,
		keterangan,
		getAppURL(),
	)

	return w.SendMessage(ctx, WhatsAppMessage{
		Number:  nomorHP,
		Message: message,
	})
}

// SendWelcomeMessage kirim pesan selamat datang
func (w *WhatsAppClient) SendWelcomeMessage(ctx context.Context, nomorHP string, nama, noPendaftaran string) error {
	message := fmt.Sprintf(
		"Halo *%s*,\n\nSelamat datang di SPMB Kota Batam!\n\nNomor Pendaftaran: *%s*\n\nSilakan lengkapi data diri dan pilih sekolah pilihan melalui link berikut:\n%s/dashboard\n\nTerima kasih,\n*Dinas Pendidikan Kota Batam*",
		nama,
		noPendaftaran,
		getAppURL(),
	)

	return w.SendMessage(ctx, WhatsAppMessage{
		Number:  nomorHP,
		Message: message,
	})
}

// GetClient returns the raw whatsmeow client
func (w *WhatsAppClient) GetClient() *whatsmeow.Client {
	if w == nil {
		return nil
	}
	return w.client
}
