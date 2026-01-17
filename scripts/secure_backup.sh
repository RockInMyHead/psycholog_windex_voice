#!/bin/bash

# Secure SQLite Backup Script
# Encrypts backups and manages secure storage

set -e  # Exit on any error

# Configuration
DB_PATH="${SQLITE_PATH:-./data/app.db}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
SECURE_BACKUP_DIR="${SECURE_BACKUP_DIR:-./secure-backups}"
TIMESTAMP=$(date +"%Y%m%d-%H%M%S")
BACKUP_NAME="app-${TIMESTAMP}.db"

# Encryption settings
ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY:-}"  # Set this environment variable
GPG_RECIPIENT="${GPG_RECIPIENT:-}"  # Set GPG key ID for encryption

# Cloud storage settings (optional)
S3_BUCKET="${S3_BUCKET:-}"
AWS_PROFILE="${AWS_PROFILE:-default}"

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

# Check if required tools are available
check_dependencies() {
    local missing_tools=""

    if ! command -v sqlite3 &> /dev/null; then
        missing_tools="${missing_tools} sqlite3"
    fi

    if ! command -v gzip &> /dev/null; then
        missing_tools="${missing_tools} gzip"
    fi

    if [ -n "$ENCRYPTION_KEY" ] && ! command -v openssl &> /dev/null; then
        missing_tools="${missing_tools} openssl"
    fi

    if [ -n "$GPG_RECIPIENT" ] && ! command -v gpg &> /dev/null; then
        missing_tools="${missing_tools} gpg"
    fi

    if [ -n "$S3_BUCKET" ] && ! command -v aws &> /dev/null; then
        missing_tools="${missing_tools} aws-cli"
    fi

    if [ -n "$missing_tools" ]; then
        log_error "Missing required tools: $missing_tools"
        exit 1
    fi
}

# Create secure backup directory
create_secure_dir() {
    if [ ! -d "$SECURE_BACKUP_DIR" ]; then
        log_info "Creating secure backup directory: $SECURE_BACKUP_DIR"
        mkdir -p "$SECURE_BACKUP_DIR"
        chmod 700 "$SECURE_BACKUP_DIR"  # Owner read/write/execute only
    fi
}

# Perform secure backup
perform_secure_backup() {
    local temp_backup="$SECURE_BACKUP_DIR/${BACKUP_NAME}.temp"
    local compressed_backup="$SECURE_BACKUP_DIR/${BACKUP_NAME}.gz"
    local encrypted_backup="$SECURE_BACKUP_DIR/${BACKUP_NAME}.gz.enc"

    log_step "Creating database backup with VACUUM INTO..."
    if ! sqlite3 "$DB_PATH" "VACUUM INTO '$temp_backup';"; then
        log_error "VACUUM INTO failed"
        rm -f "$temp_backup"
        exit 1
    fi

    log_step "Verifying backup integrity..."
    if ! sqlite3 "$temp_backup" "PRAGMA integrity_check;" | grep -q "ok"; then
        log_error "Backup integrity check failed"
        rm -f "$temp_backup"
        exit 1
    fi

    log_step "Compressing backup..."
    if ! gzip -9 "$temp_backup"; then
        log_error "Compression failed"
        rm -f "$temp_backup"
        exit 1
    fi

    # Encrypt backup if encryption is configured
    if [ -n "$ENCRYPTION_KEY" ]; then
        log_step "Encrypting backup with OpenSSL..."
        if ! openssl enc -aes-256-cbc -salt -pbkdf2 -in "$compressed_backup" -out "$encrypted_backup" -k "$ENCRYPTION_KEY"; then
            log_error "Encryption failed"
            rm -f "$compressed_backup"
            exit 1
        fi
        rm -f "$compressed_backup"
        FINAL_BACKUP="$encrypted_backup"
        log_info "✅ Backup encrypted with OpenSSL AES-256"

    elif [ -n "$GPG_RECIPIENT" ]; then
        log_step "Encrypting backup with GPG..."
        if ! gpg --encrypt --recipient "$GPG_RECIPIENT" --output "$encrypted_backup" "$compressed_backup"; then
            log_error "GPG encryption failed"
            rm -f "$compressed_backup"
            exit 1
        fi
        rm -f "$compressed_backup"
        FINAL_BACKUP="$encrypted_backup"
        log_info "✅ Backup encrypted with GPG"

    else
        FINAL_BACKUP="$compressed_backup"
        log_warn "⚠️  No encryption configured - backup stored in plain text"
    fi

    # Set secure permissions
    chmod 600 "$FINAL_BACKUP"

    log_info "✅ Secure backup created: $FINAL_BACKUP"
    echo "$FINAL_BACKUP"
}

# Upload to cloud storage (optional)
upload_to_cloud() {
    local backup_file="$1"

    if [ -n "$S3_BUCKET" ]; then
        log_step "Uploading backup to S3..."
        if aws s3 cp "$backup_file" "s3://$S3_BUCKET/backups/" --profile "$AWS_PROFILE"; then
            log_info "✅ Backup uploaded to S3: s3://$S3_BUCKET/backups/$(basename "$backup_file")"
        else
            log_error "Failed to upload backup to S3"
            return 1
        fi
    fi

    # Add other cloud providers here (GCS, Azure, etc.)
}

# Cleanup old backups
cleanup_old_backups() {
    log_step "Cleaning up old secure backups..."

    # Keep all backups from last 24 hours
    find "$SECURE_BACKUP_DIR" -name "app-*.db.gz*" -mtime +1 -delete

    # Keep one backup per day for last 7 days
    find "$SECURE_BACKUP_DIR" -name "app-*-02*.db.gz*" -mtime +7 -delete 2>/dev/null || true
    find "$SECURE_BACKUP_DIR" -name "app-*-03*.db.gz*" -mtime +7 -delete 2>/dev/null || true

    # Keep one backup per week for last 4 weeks
    find "$SECURE_BACKUP_DIR" -name "app-*.db.gz*" -mtime +28 -delete

    local remaining=$(find "$SECURE_BACKUP_DIR" -name "app-*.db.gz*" | wc -l)
    log_info "Cleanup completed. Secure backups remaining: $remaining"
}

# Main execution
main() {
    log_info "Starting secure SQLite backup..."

    # Check dependencies
    check_dependencies

    # Check if database exists
    if [ ! -f "$DB_PATH" ]; then
        log_error "Database file not found: $DB_PATH"
        exit 1
    fi

    # Setup secure directory
    create_secure_dir

    # Perform backup
    local final_backup
    final_backup=$(perform_secure_backup)

    # Upload to cloud (optional)
    upload_to_cloud "$final_backup"

    # Cleanup old backups
    cleanup_old_backups

    # Success
    local backup_size=$(stat -f%z "$final_backup" 2>/dev/null || stat -c%s "$final_backup" 2>/dev/null || echo "0")
    local backup_size_mb=$((backup_size / 1024 / 1024))

    log_info "🎉 Secure backup completed successfully!"
    log_info "   Location: $final_backup"
    log_info "   Size: ${backup_size_mb}MB"
    log_info "   Encrypted: $([ -n "$ENCRYPTION_KEY" ] || [ -n "$GPG_RECIPIENT" ] && echo 'Yes' || echo 'No')"
    log_info "   Cloud storage: $([ -n "$S3_BUCKET" ] && echo "S3 ($S3_BUCKET)" || echo 'Local only')"

    # Optional: Send notification
    # curl -X POST -H 'Content-type: application/json' \
    #      --data "{\"text\":\"Secure database backup completed: ${backup_size_mb}MB\"}" \
    #      YOUR_NOTIFICATION_WEBHOOK

    echo "$final_backup"
}

# Run main function
main "$@"
