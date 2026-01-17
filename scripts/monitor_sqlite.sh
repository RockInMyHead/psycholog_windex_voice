#!/bin/bash

# SQLite Monitoring Script
# Checks database health, disk space, and sends alerts

set -e  # Exit on any error

# Configuration
DB_PATH="${SQLITE_PATH:-./data/app.db}"
ALERT_WEBHOOK="${ALERT_WEBHOOK:-}"  # Set your webhook URL
LOG_FILE="${LOG_FILE:-./logs/sqlite_monitor.log}"

# Alert thresholds
DISK_CRITICAL_THRESHOLD=90  # %
DISK_WARNING_THRESHOLD=80   # %
DB_SIZE_CRITICAL_MB=2048    # 2GB
DB_SIZE_WARNING_MB=1024     # 1GB
WAL_SIZE_CRITICAL_MB=1024   # 1GB
WAL_SIZE_WARNING_MB=512     # 512MB

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "$(date '+%Y-%m-%d %H:%M:%S') ${GREEN}[INFO]${NC} $1" | tee -a "$LOG_FILE"
}

log_warn() {
    echo -e "$(date '+%Y-%m-%d %H:%M:%S') ${YELLOW}[WARN]${NC} $1" | tee -a "$LOG_FILE"
}

log_error() {
    echo -e "$(date '+%Y-%m-%d %H:%M:%S') ${RED}[ERROR]${NC} $1" | tee -a "$LOG_FILE"
}

log_alert() {
    local level="$1"
    local message="$2"
    echo -e "$(date '+%Y-%m-%d %H:%M:%S') ${RED}[ALERT $level]${NC} $message" | tee -a "$LOG_FILE"
}

# Send alert function
send_alert() {
    local level="$1"
    local message="$2"

    log_alert "$level" "$message"

    # Send to webhook if configured
    if [ -n "$ALERT_WEBHOOK" ]; then
        curl -X POST -H 'Content-type: application/json' \
             --data "{\"text\":\"SQLite $level Alert: $message\", \"level\":\"$level\"}" \
             "$ALERT_WEBHOOK" 2>/dev/null || log_warn "Failed to send alert to webhook"
    fi
}

# Create log directory if it doesn't exist
mkdir -p "$(dirname "$LOG_FILE")"

log_info "Starting SQLite monitoring..."

# Check if database exists
if [ ! -f "$DB_PATH" ]; then
    send_alert "CRITICAL" "Database file not found: $DB_PATH"
    exit 1
fi

# Get database size
DB_SIZE=$(stat -f%z "$DB_PATH" 2>/dev/null || stat -c%s "$DB_PATH" 2>/dev/null || echo "0")
DB_SIZE_MB=$((DB_SIZE / 1024 / 1024))

# Get WAL size
WAL_FILE="$DB_PATH-wal"
WAL_SIZE=0
if [ -f "$WAL_FILE" ]; then
    WAL_SIZE=$(stat -f%z "$WAL_FILE" 2>/dev/null || stat -c%s "$WAL_FILE" 2>/dev/null || echo "0")
fi
WAL_SIZE_MB=$((WAL_SIZE / 1024 / 1024))

# Get disk space information
DISK_INFO=$(df -BG "$(dirname "$DB_PATH")" | tail -1)
DISK_TOTAL_GB=$(echo "$DISK_INFO" | awk '{print $2}' | sed 's/G//')
DISK_USED_GB=$(echo "$DISK_INFO" | awk '{print $3}' | sed 's/G//')
DISK_AVAILABLE_GB=$(echo "$DISK_INFO" | awk '{print $4}' | sed 's/G//')
DISK_USED_PERCENT=$(echo "$DISK_INFO" | awk '{print $5}' | sed 's/%//')

log_info "Database size: ${DB_SIZE_MB}MB"
log_info "WAL size: ${WAL_SIZE_MB}MB"
log_info "Disk usage: ${DISK_USED_PERCENT}% (${DISK_USED_GB}GB used of ${DISK_TOTAL_GB}GB)"

# Check disk space alerts
if [ "$DISK_USED_PERCENT" -ge "$DISK_CRITICAL_THRESHOLD" ]; then
    send_alert "CRITICAL" "Disk usage ${DISK_USED_PERCENT}% >= ${DISK_CRITICAL_THRESHOLD}% (Available: ${DISK_AVAILABLE_GB}GB)"
elif [ "$DISK_USED_PERCENT" -ge "$DISK_WARNING_THRESHOLD" ]; then
    send_alert "WARNING" "Disk usage ${DISK_USED_PERCENT}% >= ${DISK_WARNING_THRESHOLD}% (Available: ${DISK_AVAILABLE_GB}GB)"
fi

# Check database size alerts
if [ "$DB_SIZE_MB" -ge "$DB_SIZE_CRITICAL_MB" ]; then
    send_alert "CRITICAL" "Database size ${DB_SIZE_MB}MB >= ${DB_SIZE_CRITICAL_MB}MB"
elif [ "$DB_SIZE_MB" -ge "$DB_SIZE_WARNING_MB" ]; then
    send_alert "WARNING" "Database size ${DB_SIZE_MB}MB >= ${DB_SIZE_WARNING_MB}MB"
fi

# Check WAL size alerts
if [ "$WAL_SIZE_MB" -ge "$WAL_SIZE_CRITICAL_MB" ]; then
    send_alert "CRITICAL" "WAL size ${WAL_SIZE_MB}MB >= ${WAL_SIZE_CRITICAL_MB}MB"
elif [ "$WAL_SIZE_MB" -ge "$WAL_SIZE_WARNING_MB" ]; then
    send_alert "WARNING" "WAL size ${WAL_SIZE_MB}MB >= ${WAL_SIZE_WARNING_MB}MB"
fi

# Check database integrity
log_info "Checking database integrity..."
INTEGRITY_RESULT=$(sqlite3 "$DB_PATH" "PRAGMA integrity_check;" 2>&1)

if ! echo "$INTEGRITY_RESULT" | grep -q "ok"; then
    send_alert "CRITICAL" "Database integrity check FAILED: $INTEGRITY_RESULT"
else
    log_info "✅ Database integrity check: PASSED"
fi

# Check foreign key constraints
log_info "Checking foreign key constraints..."
FK_RESULT=$(sqlite3 "$DB_PATH" "PRAGMA foreign_key_check;" 2>&1)

if [ -n "$FK_RESULT" ] && ! echo "$FK_RESULT" | grep -q "^$"; then
    send_alert "CRITICAL" "Foreign key constraint violations found: $FK_RESULT"
else
    log_info "✅ Foreign key constraints: PASSED"
fi

# Check backup status
BACKUP_DIR="${BACKUP_DIR:-./backups}"
if [ -d "$BACKUP_DIR" ]; then
    LATEST_BACKUP=$(find "$BACKUP_DIR" -name "app-*.db.gz" -type f -printf '%T@ %p\n' 2>/dev/null | sort -n | tail -1 | cut -d' ' -f2- 2>/dev/null || echo "")

    if [ -n "$LATEST_BACKUP" ]; then
        BACKUP_AGE_HOURS=$(( ($(date +%s) - $(stat -f%B "$LATEST_BACKUP" 2>/dev/null || stat -c%Y "$LATEST_BACKUP" 2>/dev/null || echo "$(date +%s)")) / 3600 ))
        log_info "Latest backup: $LATEST_BACKUP (${BACKUP_AGE_HOURS}h old)"

        if [ "$BACKUP_AGE_HOURS" -gt 25 ]; then
            send_alert "CRITICAL" "No recent backup found! Last backup is ${BACKUP_AGE_HOURS}h old"
        elif [ "$BACKUP_AGE_HOURS" -gt 2 ]; then
            send_alert "WARNING" "Backup is ${BACKUP_AGE_HOURS}h old (expected < 2h)"
        fi
    else
        send_alert "CRITICAL" "No backup files found in $BACKUP_DIR"
    fi
else
    send_alert "CRITICAL" "Backup directory not found: $BACKUP_DIR"
fi

# Check WAL checkpoint status
if [ "$WAL_SIZE_MB" -gt 100 ]; then
    log_warn "WAL file is large (${WAL_SIZE_MB}MB), consider running maintenance"
fi

# Performance metrics
log_info "Collecting performance metrics..."
PAGE_COUNT=$(sqlite3 "$DB_PATH" "PRAGMA page_count;" 2>/dev/null || echo "0")
PAGE_SIZE=$(sqlite3 "$DB_PATH" "PRAGMA page_size;" 2>/dev/null || echo "0")
CACHE_SIZE=$(sqlite3 "$DB_PATH" "PRAGMA cache_size;" 2>/dev/null || echo "0")

log_info "Pages: $PAGE_COUNT, Page size: $PAGE_SIZE, Cache size: $CACHE_SIZE"

log_info "🎉 SQLite monitoring completed"

# Optional: Send heartbeat
if [ -n "$ALERT_WEBHOOK" ]; then
    curl -X POST -H 'Content-type: application/json' \
         --data "{\"text\":\"SQLite monitoring completed - DB: ${DB_SIZE_MB}MB, WAL: ${WAL_SIZE_MB}MB, Disk: ${DISK_USED_PERCENT}%\", \"level\":\"info\"}" \
         "$ALERT_WEBHOOK" 2>/dev/null || true
fi

exit 0
