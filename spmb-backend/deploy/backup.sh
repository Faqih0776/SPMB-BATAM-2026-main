#!/bin/bash

# SPMB Backend Backup Script
# Usage: ./backup.sh

set -e

BACKUP_DIR="/opt/spmb-backend/backups"
DATE=$(date '+%Y%m%d_%H%M%S')
RETENTION_DAYS=30

# Database configuration
DB_HOST="localhost"
DB_PORT=3306
DB_NAME="spmb"
DB_USER="spmb"
DB_PASSWORD="your_db_password"

# MinIO configuration
MINIO_ENDPOINT="localhost:9000"
MINIO_ACCESS_KEY="minioadmin"
MINIO_SECRET_KEY="minioadmin"
MINIO_BUCKET="spmb-uploads"

echo "========================================="
echo "SPMB Backend Backup"
echo "Date: $(date)"
echo "========================================="
echo ""

# Create backup directory
mkdir -p "$BACKUP_DIR/database"
mkdir -p "$BACKUP_DIR/files"
mkdir -p "$BACKUP_DIR/config"

# Backup database
echo "Backing up database..."
mysqldump -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -p"$DB_PASSWORD" \
    "$DB_NAME" | gzip > "$BACKUP_DIR/database/spmb_db_$DATE.sql.gz"

if [ $? -eq 0 ]; then
    echo "✅ Database backup completed: spmb_db_$DATE.sql.gz"
    DB_SIZE=$(du -h "$BACKUP_DIR/database/spmb_db_$DATE.sql.gz" | cut -f1)
    echo "   Size: $DB_SIZE"
else
    echo "❌ Database backup failed!"
    exit 1
fi

# Backup uploaded files
echo "Backing up uploaded files..."
mc mirror "$MINIO_ENDPOINT/$MINIO_BUCKET" "$BACKUP_DIR/files/files_$DATE/" \
    --config-dir /tmp/.mc/ > /dev/null 2>&1

if [ $? -eq 0 ]; then
    echo "✅ Files backup completed: files_$DATE/"
    FILES_SIZE=$(du -sh "$BACKUP_DIR/files/files_$DATE/" | cut -f1)
    echo "   Size: $FILES_SIZE"
else
    echo "⚠️  Files backup skipped or failed"
fi

# Backup configuration files
echo "Backing up configuration..."
cp /opt/spmb-backend/.env "$BACKUP_DIR/config/env_$DATE"
cp /etc/systemd/system/spmb-backend.service "$BACKUP_DIR/config/service_$DATE"

echo "✅ Configuration backup completed"

# Create backup manifest
cat > "$BACKUP_DIR/manifest_$DATE.txt" << EOF
Backup Date: $(date)
Database: spmb_db_$DATE.sql.gz
Files: files_$DATE/
Config: env_$DATE, service_$DATE
Server: $(hostname)
EOF

# Compress all backups
echo "Compressing backups..."
cd "$BACKUP_DIR"
tar -czf "backup_$DATE.tar.gz" \
    database/spmb_db_$DATE.sql.gz \
    files/files_$DATE/ \
    config/env_$DATE \
    config/service_$DATE \
    manifest_$DATE.txt

if [ $? -eq 0 ]; then
    echo "✅ Backup archive created: backup_$DATE.tar.gz"
    BACKUP_SIZE=$(du -h "backup_$DATE.tar.gz" | cut -f1)
    echo "   Size: $BACKUP_SIZE"
else
    echo "❌ Backup archive creation failed!"
    exit 1
fi

# Clean up temporary files
rm -rf database/spmb_db_$DATE.sql.gz
rm -rf files/files_$DATE/
rm -f config/env_$DATE config/service_$DATE
rm -f manifest_$DATE.txt

# Remove old backups (retention policy)
echo "Cleaning up old backups (older than $RETENTION_DAYS days)..."
find "$BACKUP_DIR" -name "backup_*.tar.gz" -mtime +$RETENTION_DAYS -delete

echo "✅ Old backups removed"

# Backup summary
echo ""
echo "========================================="
echo "Backup Summary"
echo "========================================="
echo "Archive: $BACKUP_DIR/backup_$DATE.tar.gz"
echo "Size: $BACKUP_SIZE"
echo "Retention: $RETENTION_DAYS days"
echo ""

# Optional: Upload to remote storage (uncomment and configure)
# echo "Uploading to remote storage..."
# mc cp "$BACKUP_DIR/backup_$DATE.tar.gz" \
#     "remote-backup-bucket/spmb-backups/" \
#     --config-dir /tmp/.mc/
# echo "✅ Remote backup completed"

echo "✅ Backup process completed successfully!"
echo ""
