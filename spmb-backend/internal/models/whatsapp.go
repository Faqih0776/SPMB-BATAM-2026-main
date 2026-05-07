package models

// WhatsApp session and configuration types

type WhatsAppSession struct {
	ID             string `json:"id"`
	Name           string `json:"name"` // Custom name for the session
	PhoneNumber    string `json:"phone_number"`
	Status         string `json:"status"` // connected, disconnected, connecting, scanning, pairing_code
	QRCode         string `json:"qr_code,omitempty"`
	PairingCode    string `json:"pairing_code,omitempty"` // 8 character code for linking
	PairingLink    string `json:"pairing_link,omitempty"` // URL for remote linking
	BusinessNumber string `json:"business_number,omitempty"`
	DeviceName     string `json:"device_name,omitempty"` // Device name (e.g., "Chrome", "iPhone")
	LastConnected  string `json:"last_connected,omitempty"`
	CreatedAt      string `json:"created_at"`
	IsDefault      bool   `json:"is_default"` // Mark as default session
}

type WhatsAppConfig struct {
	BusinessNumber string `json:"business_number"`
	DatabasePath   string `json:"database_path"`
	AutoReconnect  bool   `json:"auto_reconnect"`
	WebhookURL     string `json:"webhook_url"`
	MaxSessions    int    `json:"max_sessions"` // Maximum number of concurrent sessions
}

type WhatsAppTestMessage struct {
	To      string `json:"to" binding:"required"`
	Message string `json:"message" binding:"required"`
}

type WhatsAppPairRequest struct {
	SessionID   string `json:"session_id"`   // Optional: pair with specific session
	PhoneNumber string `json:"phone_number"` // Phone number to get pairing code
	Method      string `json:"method"`       // "qr" or "code" or "link"
}

type WhatsAppSessionList struct {
	Sessions    []WhatsAppSession `json:"sessions"`
	TotalActive int               `json:"total_active"`
	MaxSessions int               `json:"max_sessions"`
	CanAddMore  bool              `json:"can_add_more"`
}
