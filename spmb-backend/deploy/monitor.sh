#!/bin/bash

# SPMB Backend Monitoring Script
# Usage: ./monitor.sh

SERVICE_NAME="spmb-backend"
LOG_FILE="/var/log/$SERVICE_NAME/monitor.log"
ALERT_EMAIL="admin@spmbbatam.id"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to log message
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

# Function to send alert
send_alert() {
    local subject="SPMB Backend Alert: $1"
    local body="$2"
    echo "$body" | mail -s "$subject" "$ALERT_EMAIL"
}

# Check service status
check_service() {
    if systemctl is-active --quiet "$SERVICE_NAME"; then
        log "✅ Service is running"
        return 0
    else
        log "❌ Service is not running"
        send_alert "Service Down" "The $SERVICE_NAME service is not running!"
        return 1
    fi
}

# Check API health
check_api_health() {
    if curl -s -f http://localhost:8080/health > /dev/null 2>&1; then
        log "✅ API is responding"
        return 0
    else
        log "❌ API is not responding"
        send_alert "API Down" "The API endpoint is not responding!"
        return 1
    fi
}

# Check database connection
check_database() {
    if mysqladmin -h localhost ping > /dev/null 2>&1; then
        log "✅ Database is accessible"
        return 0
    else
        log "❌ Database is not accessible"
        send_alert "Database Down" "Cannot connect to database server!"
        return 1
    fi
}

# Check Redis connection
check_redis() {
    if redis-cli ping > /dev/null 2>&1; then
        log "✅ Redis is responding"
        return 0
    else
        log "❌ Redis is not responding"
        send_alert "Redis Down" "Cannot connect to Redis server!"
        return 1
    fi
}

# Check disk space
check_disk_space() {
    local usage=$(df -h / | awk 'NR==2 {print $5}' | sed 's/%//')
    if [ $usage -lt 80 ]; then
        log "✅ Disk space OK: ${usage}%"
        return 0
    elif [ $usage -lt 90 ]; then
        log -e "${YELLOW}⚠️  Disk space warning: ${usage}%${NC}"
        return 0
    else
        log -e "${RED}❌ Disk space critical: ${usage}%${NC}"
        send_alert "Disk Space Critical" "Disk usage is at ${usage}%!"
        return 1
    fi
}

# Check memory usage
check_memory() {
    local mem_usage=$(free | awk 'NR==2{printf "%.0f", $3*100/$2 }')
    if [ $mem_usage -lt 80 ]; then
        log "✅ Memory usage OK: ${mem_usage}%"
        return 0
    elif [ $mem_usage -lt 90 ]; then
        log -e "${YELLOW}⚠️  Memory usage warning: ${mem_usage}%${NC}"
        return 0
    else
        log -e "${RED}❌ Memory usage critical: ${mem_usage}%${NC}"
        send_alert "Memory Critical" "Memory usage is at ${mem_usage}%!"
        return 1
    fi
}

# Check CPU usage
check_cpu() {
    local cpu_usage=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | awk -F'%' '{print $1}')
    cpu_usage=${cpu_usage%.*}
    if [ $cpu_usage -lt 70 ]; then
        log "✅ CPU usage OK: ${cpu_usage}%"
        return 0
    elif [ $cpu_usage -lt 90 ]; then
        log -e "${YELLOW}⚠️  CPU usage warning: ${cpu_usage}%${NC}"
        return 0
    else
        log -e "${RED}❌ CPU usage critical: ${cpu_usage}%${NC}"
        send_alert "CPU Critical" "CPU usage is at ${cpu_usage}%!"
        return 1
    fi
}

# Check error logs
check_error_logs() {
    local errors=$(journalctl -u "$SERVICE_NAME" --since "1 hour ago" --priority=err --no-pager | wc -l)
    if [ $errors -eq 0 ]; then
        log "✅ No error logs in last hour"
        return 0
    elif [ $errors -lt 10 ]; then
        log "⚠️  $errors error(s) in last hour"
        return 0
    else
        log "❌ $errors errors in last hour"
        send_alert "High Error Rate" "$errors errors in the last hour!"
        return 1
    fi
}

# Get service stats
get_stats() {
    echo ""
    echo "========================================="
    echo "Service Statistics"
    echo "========================================="

    # Service uptime
    local uptime=$(systemctl show "$SERVICE_NAME" -p ActiveState --value)
    echo "Service State: $uptime"

    # API response time
    local response_time=$(curl -o /dev/null -s -w '%{time_total}' http://localhost:8080/health)
    echo "API Response Time: ${response_time}s"

    # Active connections
    local connections=$(netstat -an | grep :8080 | grep ESTABLISHED | wc -l)
    echo "Active Connections: $connections"

    # Request rate (from logs)
    local requests=$(journalctl -u "$SERVICE_NAME" --since "1 minute ago" --no-pager | grep -c "POST\|GET\|PUT\|DELETE")
    echo "Requests/Minute: $requests"

    echo ""
}

# Main monitoring flow
main() {
    log "========================================="
    log "Starting health check..."
    log "========================================="

    local failed=0

    check_service || ((failed++))
    check_api_health || ((failed++))
    check_database || ((failed++))
    check_redis || ((failed++))
    check_disk_space || ((failed++))
    check_memory || ((failed++))
    check_cpu || ((failed++))
    check_error_logs || ((failed++))

    get_stats

    if [ $failed -eq 0 ]; then
        log "✅ All health checks passed!"
        exit 0
    else
        log "❌ $failed health check(s) failed!"
        exit 1
    fi
}

# Run main function
main
