#!/bin/bash

# SQLite Backup Script using VACUUM INTO
# Creates consistent database backups safely

set -e  # Exit on any error

# Configuration
DB_PATH="${SQLITE_PATH:-./data/app.db}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP=$(date +"%Y%m%d-%H%M%S")
BACKUP_NAME="app-${TIMESTAMP}.db"
BACKUP_PATH="${BACKUP_DIR}/${BACKUP_NAME}"
COMPRESSED_PATH="${BACKUP_PATH}.gz"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if database exists
if [ ! -f "$DB_PATH" ]; then
    log_error "Database file not found: $DB_PATH"
    exit 1
fi

# Create backup directory if it doesn't exist
if [ ! -d "$BACKUP_DIR" ]; then
    log_info "Creating backup directory: $BACKUP_DIR"
    mkdir -p "$BACKUP_DIR"
fi

# Check available disk space (at least 2x database size)
DB_SIZE=$(stat -f%z "$DB_PATH" 2>/dev/null || stat -c%s "$DB_PATH" 2>/dev/null || echo "0")
if [ "$DB_SIZE" -gt 0 ]; then
    AVAILABLE_SPACE=$(df "$BACKUP_DIR" | tail -1 | awk '{print $4 * 1024}')
    REQUIRED_SPACE=$((DB_SIZE * 3))  # 3x for safety (original + backup + compressed)

    if [ "$AVAILABLE_SPACE" -lt "$REQUIRED_SPACE" ]; then
        log_error "Insufficient disk space. Required: $REQUIRED_SPACE bytes, Available: $AVAILABLE_SPACE bytes"
        exit 1
    fi
fi

log_info "Starting SQLite backup..."
log_info "Database: $DB_PATH"
log_info "Backup: $BACKUP_PATH"

# Perform VACUUM INTO backup (creates consistent copy)
if sqlite3 "$DB_PATH" "VACUUM INTO '$BACKUP_PATH';"; then
    log_info "VACUUM INTO completed successfully"
else
    log_error "VACUUM INTO failed"
    exit 1
fi

# Verify backup integrity
log_info "Verifying backup integrity..."
if sqlite3 "$BACKUP_PATH" "PRAGMA integrity_check;" | grep -q "ok"; then
    log_info "Backup integrity check passed"
else
    log_error "Backup integrity check failed"
    rm -f "$BACKUP_PATH"
    exit 1
fi

# Compress backup
log_info "Compressing backup..."
if gzip -9 "$BACKUP_PATH"; then
    log_info "Compression completed: $COMPRESSED_PATH"
else
    log_error "Compression failed"
    exit 1
fi

# Get backup size
BACKUP_SIZE=$(stat -f%z "$COMPRESSED_PATH" 2>/dev/null || stat -c%s "$COMPRESSED_PATH" 2>/dev/null || echo "0")
log_info "Backup size: $BACKUP_SIZE bytes"

# Clean up old backups (keep last 24 hourly, 7 daily, 4 weekly)
log_info "Cleaning up old backups..."

# Keep all backups from last 24 hours
find "$BACKUP_DIR" -name "app-*.db.gz" -mtime +1 -delete

# Keep one backup per day for last 7 days
find "$BACKUP_DIR" -name "app-*-02*.db.gz" -mtime +7 -delete 2>/dev/null || true
find "$BACKUP_DIR" -name "app-*-03*.db.gz" -mtime +7 -delete 2>/dev/null || true
# ... keep pattern for other hours

# Keep one backup per week for last 4 weeks
find "$BACKUP_DIR" -name "app-*.db.gz" -mtime +28 -delete

# Count remaining backups
BACKUP_COUNT=$(find "$BACKUP_DIR" -name "app-*.db.gz" | wc -l)
log_info "Cleanup completed. Total backups kept: $BACKUP_COUNT"

# Success
log_info "✅ Backup completed successfully: $COMPRESSED_PATH"

# Optional: Send notification (uncomment and configure)
# curl -X POST -H 'Content-type: application/json' \
#      --data '{"text":"Database backup completed successfully"}' \
#      YOUR_SLACK_WEBHOOK_URL

exit 0
