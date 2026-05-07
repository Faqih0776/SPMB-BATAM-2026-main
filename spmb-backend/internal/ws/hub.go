package ws

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"time"

	"github.com/coder/websocket"
)

// Message represents a WS broadcast message
type Message struct {
	Type    string      `json:"type"`
	Payload interface{} `json:"payload"`
}

// Client represents a connected WS client
type Client struct {
	conn *websocket.Conn
}

// Hub manages all connected clients
type Hub struct {
	clients    map[*Client]bool
	broadcast  chan Message
	register   chan *Client
	unregister chan *Client
	mu         sync.Mutex
}

var globalHub *Hub
var once sync.Once

// GetHub returns the singleton hub instance
func GetHub() *Hub {
	once.Do(func() {
		globalHub = &Hub{
			clients:    make(map[*Client]bool),
			broadcast:  make(chan Message),
			register:   make(chan *Client),
			unregister: make(chan *Client),
		}
		go globalHub.run()
	})
	return globalHub
}

func (h *Hub) run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client] = true
			h.mu.Unlock()
		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				client.conn.Close(websocket.StatusNormalClosure, "")
			}
			h.mu.Unlock()
		case message := <-h.broadcast:
			h.mu.Lock()
			msgBytes, _ := json.Marshal(message)
			for client := range h.clients {
				ctx, cancel := context.WithTimeout(context.Background(), time.Second*5)
				err := client.conn.Write(ctx, websocket.MessageText, msgBytes)
				cancel()
				if err != nil {
					fmt.Printf("WS: Failed to send message: %v\n", err)
					client.conn.Close(websocket.StatusAbnormalClosure, "send error")
					delete(h.clients, client)
				}
			}
			h.mu.Unlock()
		}
	}
}

// Broadcast sends a message to all connected clients
func (h *Hub) Broadcast(msgType string, payload interface{}) {
	h.broadcast <- Message{
		Type:    msgType,
		Payload: payload,
	}
}

// HandleWS handles WebSocket upgrade requests
func (h *Hub) HandleWS(w http.ResponseWriter, r *http.Request) {
	opts := &websocket.AcceptOptions{
		InsecureSkipVerify: true, // For development
	}
	conn, err := websocket.Accept(w, r, opts)
	if err != nil {
		fmt.Printf("WS Upgrade Error: %v\n", err)
		return
	}

	client := &Client{conn: conn}
	h.register <- client

	fmt.Printf("WS: New client connected. Total: %d\n", len(h.clients))

	// Keep connection alive and wait for closure
	for {
		_, _, err := conn.Read(r.Context())
		if err != nil {
			h.unregister <- client
			break
		}
	}
}
