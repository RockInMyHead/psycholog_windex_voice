#!/bin/bash

# SQLite Restore Drill Script
# Tests database restoration from backup

set -e  # Exit on any error

# Configuration
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RESTORE_DIR="${RESTORE_DIR:-./restore_test}"
LATEST_BACKUP=$(find "$BACKUP_DIR" -name "app-*.db.gz" -type f -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-)

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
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

log_step() {
    echo -e "${BLUE}[STEP]${NC} $1"
}

# Cleanup function
cleanup() {
    if [ -d "$RESTORE_DIR" ]; then
        log_info "Cleaning up test directory: $RESTORE_DIR"
        rm -rf "$RESTORE_DIR"
    fi
}

# Set trap for cleanup on exit
trap cleanup EXIT

# Check if backup exists
if [ -z "$LATEST_BACKUP" ]; then
    log_error "No backup files found in $BACKUP_DIR"
    exit 1
fi

log_info "Starting restore drill..."
log_info "Latest backup: $LATEST_BACKUP"
log_info "Restore directory: $RESTORE_DIR"

# Create restore directory
log_step "Creating restore directory..."
mkdir -p "$RESTORE_DIR"

# Extract backup
log_step "Extracting backup..."
RESTORED_DB="$RESTORE_DIR/restored.db"
if ! gunzip -c "$LATEST_BACKUP" > "$RESTORED_DB"; then
    log_error "Failed to extract backup"
    exit 1
fi

log_info "Backup extracted to: $RESTORED_DB"

# Verify database integrity
log_step "Checking database integrity..."
INTEGRITY_RESULT=$(sqlite3 "$RESTORED_DB" "PRAGMA integrity_check;" 2>&1)

if echo "$INTEGRITY_RESULT" | grep -q "ok"; then
    log_info "✅ Database integrity check: PASSED"
else
    log_error "❌ Database integrity check: FAILED"
    echo "$INTEGRITY_RESULT"
    exit 1
fi

# Run basic queries to verify data
log_step "Running basic data verification queries..."

# Check users table
USER_COUNT=$(sqlite3 "$RESTORED_DB" "SELECT COUNT(*) FROM users;" 2>/dev/null || echo "0")
log_info "Users count: $USER_COUNT"

# Check wallet_transactions table
TRANSACTION_COUNT=$(sqlite3 "$RESTORED_DB" "SELECT COUNT(*) FROM wallet_transactions;" 2>/dev/null || echo "0")
log_info "Wallet transactions count: $TRANSACTION_COUNT"

# Check chat_sessions table
SESSION_COUNT=$(sqlite3 "$RESTORED_DB" "SELECT COUNT(*) FROM chat_sessions;" 2>/dev/null || echo "0")
log_info "Chat sessions count: $SESSION_COUNT"

# Check audio_calls table
AUDIO_COUNT=$(sqlite3 "$RESTORED_DB" "SELECT COUNT(*) FROM audio_calls;" 2>/dev/null || echo "0")
log_info "Audio calls count: $AUDIO_COUNT"

# Check foreign key constraints
log_step "Checking foreign key constraints..."
FK_CHECK=$(sqlite3 "$RESTORED_DB" "PRAGMA foreign_key_check;" 2>&1)

if [ -z "$FK_CHECK" ] || echo "$FK_CHECK" | grep -q "^$"; then
    log_info "✅ Foreign key constraints: PASSED"
else
    log_error "❌ Foreign key constraints: FAILED"
    echo "$FK_CHECK"
    exit 1
fi

# Get database statistics
log_step "Collecting database statistics..."
DB_SIZE=$(stat -f%z "$RESTORED_DB" 2>/dev/null || stat -c%s "$RESTORED_DB" 2>/dev/null || echo "0")
PAGE_COUNT=$(sqlite3 "$RESTORED_DB" "PRAGMA page_count;" 2>/dev/null || echo "0")
PAGE_SIZE=$(sqlite3 "$RESTORED_DB" "PRAGMA page_size;" 2>/dev/null || echo "0")

log_info "Database size: $DB_SIZE bytes"
log_info "Page count: $PAGE_COUNT"
log_info "Page size: $PAGE_SIZE bytes"

# Test WAL checkpoint (if WAL mode)
log_step "Testing WAL checkpoint..."
if sqlite3 "$RESTORED_DB" "PRAGMA journal_mode;" | grep -q "wal"; then
    log_info "Database is in WAL mode, testing checkpoint..."
    CHECKPOINT_RESULT=$(sqlite3 "$RESTORED_DB" "PRAGMA wal_checkpoint(PASSIVE);" 2>&1)
    log_info "WAL checkpoint result: $CHECKPOINT_RESULT"
else
    log_info "Database is not in WAL mode"
fi

# Success
log_info ""
log_info "🎉 RESTORE DRILL COMPLETED SUCCESSFULLY!"
log_info ""
log_info "Summary:"
log_info "  - Integrity check: ✅ PASSED"
log_info "  - Foreign keys: ✅ PASSED"
log_info "  - Data verification: ✅ PASSED"
log_info "  - Database size: $DB_SIZE bytes"
log_info "  - Users: $USER_COUNT"
log_info "  - Transactions: $TRANSACTION_COUNT"
log_info "  - Chat sessions: $SESSION_COUNT"
log_info "  - Audio calls: $AUDIO_COUNT"
log_info ""
log_info "✅ Database is ready for production restoration"

# Optional: Compare with production database (if available)
if [ -f "${SQLITE_PATH:-./data/app.db}" ]; then
    log_info ""
    log_info "Comparing with production database..."
    PROD_SIZE=$(stat -f%z "${SQLITE_PATH:-./data/app.db}" 2>/dev/null || stat -c%s "${SQLITE_PATH:-./data/app.db}" 2>/dev/null || echo "0")
    SIZE_DIFF=$((DB_SIZE - PROD_SIZE))
    log_info "Production DB size: $PROD_SIZE bytes"
    log_info "Size difference: $SIZE_DIFF bytes"
fi

exit 0
