package models

import "time"

type Notification struct {
	ID        uint      `json:"id" gorm:"primaryKey"`
	UserID    int       `json:"user_id" gorm:"index"`
	Title     string    `json:"title"`
	Content   string    `json:"content"`
	Type      string    `json:"type"` // info, success, warning, danger
	IsRead    bool      `json:"is_read" gorm:"default:false"`
	CreatedAt time.Time `json:"created_at"`
}

func (Notification) TableName() string {
	return "ps_notifications"
}

type NotificationQueue struct {
	ID        uint      `json:"id" gorm:"primaryKey"`
	Target    string    `json:"target"`  // phone number or email
	Message   string    `json:"message"` // The message body
	Type      string    `json:"type"`    // "whatsapp", "email"
	Status    string    `json:"status"`  // "pending", "processing", "sent", "failed"
	Error     string    `json:"error,omitempty"` // error message if failed
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (NotificationQueue) TableName() string {
	return "ps_notification_queue"
}
