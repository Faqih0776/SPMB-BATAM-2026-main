#!/bin/bash

# SPMB Backend Deployment Script
# Usage: sudo ./deploy.sh [staging|production]

set -e

ENV=${1:-staging}
APP_DIR="/opt/spmb-backend"
SERVICE_USER="spmb"
SERVICE_NAME="spmb-backend"

echo "========================================="
echo "SPMB Backend Deployment Script"
echo "Environment: $ENV"
echo "========================================="

# Function to check if running as root
check_root() {
    if [ "$EUID" -ne 0 ]; then
        echo "Error: Please run as root (sudo)"
        exit 1
    fi
}

# Function to create service user
create_user() {
    echo "Creating service user..."
    if ! id "$SERVICE_USER" &>/dev/null; then
        useradd -r -s /bin/false -d "$APP_DIR" "$SERVICE_USER"
        echo "User $SERVICE_USER created"
    else
        echo "User $SERVICE_USER already exists"
    fi
}

# Function to setup directories
setup_directories() {
    echo "Setting up directories..."
    mkdir -p "$APP_DIR"/{bin,logs,uploads,backups}
    chown -R "$SERVICE_USER:$SERVICE_USER" "$APP_DIR"
    chmod 750 "$APP_DIR"
}

# Function to build application
build_app() {
    echo "Building application..."
    cd "$(dirname "$0")/.."

    # Install dependencies
    go mod tidy

    # Build for Linux
    GOOS=linux GOARCH=amd64 go build -o "$APP_DIR/bin/server" ./cmd/server

    # Set permissions
    chown "$SERVICE_USER:$SERVICE_USER" "$APP_DIR/bin/server"
    chmod 750 "$APP_DIR/bin/server"

    echo "Build completed"
}

# Function to setup environment
setup_env() {
    echo "Setting up environment..."

    if [ ! -f "$APP_DIR/.env" ]; then
        echo "Creating .env file..."
        cat > "$APP_DIR/.env" << EOF
# Server Configuration
SERVER_PORT=8080
SERVER_HOST=0.0.0.0
GIN_MODE=release
APP_ENV=$ENV

# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_USER=spmb
DB_PASSWORD=$(openssl rand -base64 32)
DB_NAME=spmb_$ENV

# JWT Configuration
JWT_SECRET=$(openssl rand -base64 64)
JWT_EXPIRY=24h
JWT_REFRESH_EXPIRY=168h

# HMAC Configuration
HMAC_SECRET=$(openssl rand -base64 64)

# API Keys
API_KEY=$(openssl rand -base64 32)

# Redis Configuration
REDIS_ADDR=localhost:6379
REDIS_PASSWORD=$(openssl rand -base64 32)
REDIS_DB=0

# Rate Limiting
RATE_LIMIT_REQUESTS=100
RATE_LIMIT_WINDOW=1m
LOGIN_ATTEMPT_LIMIT=5
LOGIN_ATTEMPT_WINDOW=15m

# MinIO Configuration
MINIO_ENDPOINT=localhost:9000
MINIO_ACCESS_KEY=spmb-minio
MINIO_SECRET_KEY=$(openssl rand -base64 32)
MINIO_BUCKET=spmb-uploads
MINIO_REGION=us-east-1
MINIO_USE_SSL=false

# Email Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=noreply@example.com
SMTP_PASSWORD=your_app_password
SMTP_FROM_EMAIL=noreply@example.com
SMTP_FROM_NAME=SPMB Kota Batam

# File Upload
MAX_UPLOAD_SIZE=10485760
ALLOWED_FILE_TYPES=.pdf,.jpg,.jpeg,.png

# Registration Periods
SD_REGISTRATION_START=2025-06-01
SD_REGISTRATION_END=2025-06-30
SMP_REGISTRATION_START=2025-06-01
SMP_REGISTRATION_END=2025-06-30

# Announcement Periods
SD_ANNOUNCEMENT_DATE=2025-07-15
SMP_ANNOUNCEMENT_DATE=2025-07-15
EOF
        chown "$SERVICE_USER:$SERVICE_USER" "$APP_DIR/.env"
        chmod 640 "$APP_DIR/.env"
        echo "Environment file created with random secrets"
        echo "IMPORTANT: Update SMTP and database credentials!"
    else
        echo "Environment file already exists"
    fi
}

# Function to setup systemd service
setup_systemd() {
    echo "Setting up systemd service..."

    cp "$(dirname "$0")/linux/spmb-backend.service" /etc/systemd/system/

    # Reload systemd
    systemctl daemon-reload

    echo "Systemd service installed"
}

# Function to setup logrotate
setup_logrotate() {
    echo "Setting up logrotate..."

    cat > /etc/logrotate.d/spmb-backend << EOF
$APP_DIR/logs/*.log {
    daily
    rotate 14
    compress
    delaycompress
    notifempty
    create 0640 $SERVICE_USER $SERVICE_USER
    sharedscripts
    postrotate
        systemctl reload $SERVICE_NAME > /dev/null 2>&1 || true
    endscript
}
EOF

    echo "Logrotate configured"
}

# Function to setup firewall
setup_firewall() {
    echo "Configuring firewall..."

    if command -v ufw &> /dev/null; then
        ufw allow 8080/tcp
        echo "UFW configured"
    elif command -v firewall-cmd &> /dev/null; then
        firewall-cmd --permanent --add-port=8080/tcp
        firewall-cmd --reload
        echo "Firewalld configured"
    else
        echo "No firewall detected, skipping"
    fi
}

# Function to setup nginx reverse proxy (optional)
setup_nginx() {
    if command -v nginx &> /dev/null; then
        echo "Setting up nginx reverse proxy..."

        cat > /etc/nginx/sites-available/spmb-backend << EOF
server {
    listen 80;
    server_name api.spmbbatam.id;

    access_log /var/log/nginx/spmb-backend-access.log;
    error_log /var/log/nginx/spmb-backend-error.log;

    location / {
        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }

    # Max upload size
    client_max_body_size 10M;
}
EOF

        ln -sf /etc/nginx/sites-available/spmb-backend /etc/nginx/sites-enabled/
        nginx -t && systemctl reload nginx

        echo "Nginx configured. Don't forget to setup SSL with certbot!"
    else
        echo "Nginx not found, skipping reverse proxy setup"
    fi
}

# Function to start service
start_service() {
    echo "Starting service..."
    systemctl enable "$SERVICE_NAME"
    systemctl start "$SERVICE_NAME"
    systemctl status "$SERVICE_NAME" --no-pager
}

# Main deployment flow
main() {
    check_root
    create_user
    setup_directories
    build_app
    setup_env
    setup_systemd
    setup_logrotate
    setup_firewall
    setup_nginx
    start_service

    echo ""
    echo "========================================="
    echo "Deployment completed successfully!"
    echo "========================================="
    echo ""
    echo "Next steps:"
    echo "1. Update database credentials in $APP_DIR/.env"
    echo "2. Update SMTP credentials in $APP_DIR/.env"
    echo "3. Run database migrations"
    echo "4. Setup SSL certificate: certbot --nginx -d api.spmbbatam.id"
    echo "5. Monitor logs: journalctl -u $SERVICE_NAME -f"
    echo ""
}

# Run main function
main
