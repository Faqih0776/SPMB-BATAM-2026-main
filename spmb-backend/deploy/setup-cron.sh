#!/bin/bash

# SPMB Backend Cron Setup Script
# Usage: ./setup-cron.sh

echo "========================================="
echo "SPMB Backend Cron Jobs Setup"
echo "========================================="
echo ""

SCRIPT_DIR="/opt/spmb-backend/deploy"
LOG_DIR="/opt/spmb-backend/logs"

# Ensure log directory exists
mkdir -p "$LOG_DIR"

# Create crontab entries
cat > /tmp/spmb-cron.txt << EOF
# SPMB Backend Cron Jobs
# Generated: $(date)

# Health check - every 5 minutes
*/5 * * * * $SCRIPT_DIR/health-check.sh >> $LOG_DIR/health-check.log 2>&1

# Monitoring - every hour
0 * * * * $SCRIPT_DIR/monitor.sh >> $LOG_DIR/monitor.log 2>&1

# Database backup - daily at 2 AM
0 2 * * * $SCRIPT_DIR/backup.sh >> $LOG_DIR/backup.log 2>&1

# Log rotation check - weekly on Sunday at 3 AM
0 3 * * 0 find $LOG_DIR -name "*.log" -mtime +30 -delete

# Cleanup old backups - daily at 4 AM
0 4 * * * find /opt/spmb-backend/backups -name "backup_*.tar.gz" -mtime +30 -delete

# Restart service if memory high - every 30 minutes
*/30 * * * * $SCRIPT_DIR/check-resource.sh >> $LOG_DIR/resource-check.log 2>&1
EOF

# Install crontab
echo "Installing cron jobs..."
crontab -u spmb /tmp/spmb-cron.txt 2>/dev/null || crontab /tmp/spmb-cron.txt

if [ $? -eq 0 ]; then
    echo "✅ Cron jobs installed successfully"
    echo ""
    echo "Active cron jobs:"
    crontab -l | grep -v "^#" | grep -v "^$"
    echo ""
    echo "Log files will be saved to: $LOG_DIR"
else
    echo "❌ Failed to install cron jobs"
    exit 1
fi

# Clean up
rm -f /tmp/spmb-cron.txt

echo ""
echo "========================================="
echo "Cron Jobs Summary"
echo "========================================="
echo "Health Check:  Every 5 minutes"
echo "Monitoring:    Every hour"
echo "Backup:        Daily at 2 AM"
echo "Log Cleanup:   Weekly (Sundays 3 AM)"
echo "Backup Cleanup: Daily at 4 AM"
echo "Resource Check: Every 30 minutes"
echo ""

echo "✅ Cron setup completed!"
echo ""
