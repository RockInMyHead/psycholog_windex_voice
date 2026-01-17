#!/bin/bash

# SQLite Maintenance Script
# Handles WAL checkpoints, size monitoring, and cleanup

set -e  # Exit on any error

# Configuration
DB_PATH="${SQLITE_PATH:-./data/app.db}"
LOG_FILE="${LOG_FILE:-./logs/sqlite_maintenance.log}"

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

log_step() {
    echo -e "$(date '+%Y-%m-%d %H:%M:%S') ${BLUE}[STEP]${NC} $1" | tee -a "$LOG_FILE"
}

# Create log directory if it doesn't exist
mkdir -p "$(dirname "$LOG_FILE")"

log_info "Starting SQLite maintenance..."

# Check if database exists
if [ ! -f "$DB_PATH" ]; then
    log_error "Database file not found: $DB_PATH"
    exit 1
fi

# Get database information
log_step "Collecting database information..."

DB_SIZE=$(stat -f%z "$DB_PATH" 2>/dev/null || stat -c%s "$DB_PATH" 2>/dev/null || echo "0")
DB_SIZE_MB=$((DB_SIZE / 1024 / 1024))

WAL_FILE="$DB_PATH-wal"
SHM_FILE="$DB_PATH-shm"

WAL_SIZE=0
SHM_SIZE=0

if [ -f "$WAL_FILE" ]; then
    WAL_SIZE=$(stat -f%z "$WAL_FILE" 2>/dev/null || stat -c%s "$WAL_FILE" 2>/dev/null || echo "0")
fi

if [ -f "$SHM_FILE" ]; then
    SHM_SIZE=$(stat -f%z "$SHM_FILE" 2>/dev/null || stat -c%s "$SHM_FILE" 2>/dev/null || echo "0")
fi

WAL_SIZE_MB=$((WAL_SIZE / 1024 / 1024))
SHM_SIZE_MB=$((SHM_SIZE / 1024 / 1024))
TOTAL_SIZE_MB=$((DB_SIZE_MB + WAL_SIZE_MB + SHM_SIZE_MB))

log_info "Database size: ${DB_SIZE_MB}MB"
log_info "WAL size: ${WAL_SIZE_MB}MB"
log_info "SHM size: ${SHM_SIZE_MB}MB"
log_info "Total size: ${TOTAL_SIZE_MB}MB"

# Check journal mode
JOURNAL_MODE=$(sqlite3 "$DB_PATH" "PRAGMA journal_mode;" 2>/dev/null || echo "unknown")
log_info "Journal mode: $JOURNAL_MODE"

# WAL checkpoint if in WAL mode
if [ "$JOURNAL_MODE" = "wal" ]; then
    log_step "Performing WAL checkpoint..."

    # Get WAL info before checkpoint
    WAL_PAGES=$(sqlite3 "$DB_PATH" "PRAGMA wal_checkpoint;" | head -1 | cut -d' ' -f2 2>/dev/null || echo "0")
    log_info "WAL pages before checkpoint: $WAL_PAGES"

    # Perform checkpoint
    CHECKPOINT_RESULT=$(sqlite3 "$DB_PATH" "PRAGMA wal_checkpoint(TRUNCATE);" 2>&1)

    if echo "$CHECKPOINT_RESULT" | grep -q "ok"; then
        log_info "✅ WAL checkpoint completed successfully"
    else
        log_error "❌ WAL checkpoint failed: $CHECKPOINT_RESULT"
        exit 1
    fi

    # Check WAL size after checkpoint
    if [ -f "$WAL_FILE" ]; then
        NEW_WAL_SIZE=$(stat -f%z "$WAL_FILE" 2>/dev/null || stat -c%s "$WAL_FILE" 2>/dev/null || echo "0")
        NEW_WAL_SIZE_MB=$((NEW_WAL_SIZE / 1024 / 1024))
        WAL_REDUCTION_MB=$((WAL_SIZE_MB - NEW_WAL_SIZE_MB))
        log_info "WAL size after checkpoint: ${NEW_WAL_SIZE_MB}MB (reduced by ${WAL_REDUCTION_MB}MB)"
    else
        log_info "WAL file removed after checkpoint"
    fi
else
    log_info "Database not in WAL mode, skipping checkpoint"
fi

# Analyze database for optimization
log_step "Analyzing database..."
sqlite3 "$DB_PATH" "ANALYZE;" 2>/dev/null && log_info "✅ Database analysis completed"

# Vacuum for defragmentation (only if needed)
log_step "Checking if vacuum is needed..."
FRAG=$(sqlite3 "$DB_PATH" "PRAGMA integrity_check; SELECT * FROM sqlite_stat1 LIMIT 1;" 2>/dev/null | wc -l)

if [ "$FRAG" -gt 1 ]; then
    log_info "Running VACUUM for defragmentation..."
    sqlite3 "$DB_PATH" "VACUUM;" 2>/dev/null && log_info "✅ Vacuum completed"
else
    log_info "Vacuum not needed"
fi

# Check disk space
log_step "Checking disk space..."
DISK_INFO=$(df -h "$(dirname "$DB_PATH")" | tail -1)
DISK_USED_PERCENT=$(echo "$DISK_INFO" | awk '{print $5}' | sed 's/%//')
DISK_AVAILABLE=$(echo "$DISK_INFO" | awk '{print $4}')

log_info "Disk usage: ${DISK_USED_PERCENT}%"
log_info "Disk available: $DISK_AVAILABLE"

# Alert thresholds
DISK_ALERT_THRESHOLD=85
DB_SIZE_ALERT_MB=1024  # 1GB
WAL_SIZE_ALERT_MB=512  # 512MB

# Check thresholds and generate alerts
ALERTS=""

if [ "$DISK_USED_PERCENT" -gt "$DISK_ALERT_THRESHOLD" ]; then
    ALERTS="${ALERTS}\n🚨 CRITICAL: Disk usage ${DISK_USED_PERCENT}% > ${DISK_ALERT_THRESHOLD}%"
fi

if [ "$DB_SIZE_MB" -gt "$DB_SIZE_ALERT_MB" ]; then
    ALERTS="${ALERTS}\n⚠️  WARNING: Database size ${DB_SIZE_MB}MB > ${DB_SIZE_ALERT_MB}MB"
fi

if [ "$WAL_SIZE_MB" -gt "$WAL_SIZE_ALERT_MB" ]; then
    ALERTS="${ALERTS}\n⚠️  WARNING: WAL size ${WAL_SIZE_MB}MB > ${WAL_SIZE_ALERT_MB}MB"
fi

# Output alerts
if [ -n "$ALERTS" ]; then
    log_warn "Maintenance alerts:$ALERTS"

    # Optional: Send alerts to monitoring system
    # echo -e "SQLite Maintenance Alerts:$ALERTS" | curl -X POST -d @- YOUR_ALERT_WEBHOOK
else
    log_info "✅ No maintenance alerts"
fi

# Final integrity check
log_step "Final integrity check..."
INTEGRITY_RESULT=$(sqlite3 "$DB_PATH" "PRAGMA integrity_check;" 2>&1)

if echo "$INTEGRITY_RESULT" | grep -q "ok"; then
    log_info "✅ Final integrity check: PASSED"
else
    log_error "❌ Final integrity check: FAILED"
    echo "$INTEGRITY_RESULT" | tee -a "$LOG_FILE"
    exit 1
fi

log_info "🎉 SQLite maintenance completed successfully!"

# Optional: Send success notification
# curl -X POST -H 'Content-type: application/json' \
#      --data '{"text":"SQLite maintenance completed successfully"}' \
#      YOUR_SLACK_WEBHOOK_URL

exit 0
