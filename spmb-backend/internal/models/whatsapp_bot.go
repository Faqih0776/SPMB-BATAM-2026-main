package models

import "time"

// WAChatSession tracks the state of a WhatsApp conversation
type WAChatSession struct {
	ID          int       `gorm:"primaryKey" json:"id"`
	PhoneNumber string    `gorm:"uniqueIndex;size:100" json:"phone_number"`
	CurrentStep string    `gorm:"size:50;default:'START'" json:"current_step"`
	Payload     string    `gorm:"type:json" json:"payload"`
	LastActive  time.Time `gorm:"autoUpdateTime" json:"last_active"`
	ExpiresAt   time.Time `json:"expires_at"`
}

// WABotLog audits bot interactions
type WABotLog struct {
	ID           int64     `gorm:"primaryKey" json:"id"`
	PhoneNumber  string    `gorm:"size:100" json:"phone_number"`
	MessageIn    string    `gorm:"type:text" json:"message_in"`
	MessageOut   string    `gorm:"type:text" json:"message_out"`
	StateChanged string    `gorm:"size:100" json:"state_changed"`
	CreatedAt    time.Time `gorm:"autoCreateTime" json:"created_at"`
}
