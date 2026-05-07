type MessageHandler = (data: any) => void;

class SocketClient {
    private socket: WebSocket | null = null;
    private handlers: Map<string, Set<MessageHandler>> = new Map();
    private url: string;
    private reconnectTimeout: any = null;

    constructor(url: string) {
        this.url = url;
    }

    connect() {
        if (this.socket?.readyState === WebSocket.OPEN) return;

        console.log(`🔌 Connecting to WS: ${this.url}`);
        this.socket = new WebSocket(this.url);

        this.socket.onopen = () => {
            console.log("✅ Connected to WebSocket");
            if (this.reconnectTimeout) {
                clearTimeout(this.reconnectTimeout);
                this.reconnectTimeout = null;
            }
        };

        this.socket.onmessage = (event) => {
            try {
                const message = JSON.parse(event.data);
                const { type, payload } = message;

                const typeHandlers = this.handlers.get(type);
                if (typeHandlers) {
                    typeHandlers.forEach(handler => handler(payload));
                }
            } catch (err) {
                console.error("❌ Failed to parse WS message:", err);
            }
        };

        this.socket.onclose = () => {
            console.log("🔌 WebSocket connection closed. Reconnecting...");
            this.reconnect();
        };

        this.socket.onerror = (err) => {
            console.error("❌ WebSocket error:", err);
            this.socket?.close();
        };
    }

    private reconnect() {
        if (this.reconnectTimeout) return;
        this.reconnectTimeout = setTimeout(() => {
            this.reconnectTimeout = null;
            this.connect();
        }, 3000);
    }

    subscribe(type: string, handler: MessageHandler) {
        if (!this.handlers.has(type)) {
            this.handlers.set(type, new Set());
        }
        this.handlers.get(type)?.add(handler);

        return () => {
            this.handlers.get(type)?.delete(handler);
        };
    }

    disconnect() {
        this.socket?.close();
        if (this.reconnectTimeout) {
            clearTimeout(this.reconnectTimeout);
        }
    }

    isConnected() {
        return this.socket?.readyState === WebSocket.OPEN;
    }
}

// Create a singleton instance
const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8080/ws';
export const socketClient = typeof window !== 'undefined' ? new SocketClient(wsUrl) : null;
