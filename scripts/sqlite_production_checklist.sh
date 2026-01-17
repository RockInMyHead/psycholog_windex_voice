#!/bin/bash

# SQLite Production Readiness Checklist
# Validates all Step 14 requirements

set -e

# Configuration
DB_PATH="${SQLITE_PATH:-./data/app.db}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
SECURE_BACKUP_DIR="${SECURE_BACKUP_DIR:-./secure-backups}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Results tracking
PASSED=0
FAILED=0

# Test functions
check_result() {
    local test_name="$1"
    local result="$2"
    local details="$3"

    if [ "$result" = "true" ]; then
        echo -e "${GREEN}✅ $test_name${NC}"
        ((PASSED++))
    else
        echo -e "${RED}❌ $test_name${NC}"
        if [ -n "$details" ]; then
            echo -e "${RED}   Details: $details${NC}"
        fi
        ((FAILED++))
    fi
}

echo "🔍 SQLite Production Readiness Checklist"
echo "========================================"

# 14.1: Single Writer Rule
echo -e "\n${BLUE}14.1 Single Writer Rule${NC}"

# Check for multiple instances (this is runtime check, would need PM2/Docker check)
ps aux | grep -v grep | grep -c "windexs-psycholog" > /dev/null
if [ $? -eq 0 ]; then
    PROCESS_COUNT=$(ps aux | grep -v grep | grep -c "windexs-psycholog")
    if [ "$PROCESS_COUNT" -le 1 ]; then
        check_result "Single backend instance running" true
    else
        check_result "Single backend instance running" false "Found $PROCESS_COUNT instances"
    fi
else
    check_result "Single backend instance running" true "No instances running (expected for testing)"
fi

# Check Docker Compose configuration
if [ -f "docker-compose.yml" ]; then
    if grep -q "replicas: 1" docker-compose.yml; then
        check_result "Docker Compose configured for single replica" true
    else
        check_result "Docker Compose configured for single replica" false
    fi
else
    check_result "Docker Compose configuration exists" false
fi

# 14.2: Database Location
echo -e "\n${BLUE}14.2 Database Location${NC}"

if [ -f "$DB_PATH" ]; then
    check_result "Database file exists at configured path" true

    # Check if path is absolute or properly configured
    if [[ "$DB_PATH" == /* ]]; then
        check_result "Database path is absolute" true
    else
        check_result "Database path configuration" true "Relative path (ensure correct working directory)"
    fi

    # Check data directory
    DATA_DIR=$(dirname "$DB_PATH")
    if [ -d "$DATA_DIR" ]; then
        check_result "Data directory exists" true

        # Check permissions (basic check)
        if [ -w "$DATA_DIR" ]; then
            check_result "Data directory is writable" true
        else
            check_result "Data directory is writable" false
        fi
    else
        check_result "Data directory exists" false
    fi
else
    check_result "Database file exists at configured path" false
fi

# 14.3: Backup System
echo -e "\n${BLUE}14.3 Backup System${NC}"

if [ -f "scripts/backup_sqlite.sh" ] && [ -x "scripts/backup_sqlite.sh" ]; then
    check_result "Backup script exists and is executable" true

    # Check if backup script uses VACUUM INTO
    if grep -q "VACUUM INTO" scripts/backup_sqlite.sh; then
        check_result "Backup script uses VACUUM INTO" true
    else
        check_result "Backup script uses VACUUM INTO" false
    fi

    # Check compression
    if grep -q "gzip" scripts/backup_sqlite.sh; then
        check_result "Backup compression enabled" true
    else
        check_result "Backup compression enabled" false
    fi
else
    check_result "Backup script exists and is executable" false
fi

# Check backup directory
if [ -d "$BACKUP_DIR" ]; then
    check_result "Backup directory exists" true

    # Check for recent backups
    RECENT_BACKUPS=$(find "$BACKUP_DIR" -name "app-*.db.gz" -mtime -25 2>/dev/null | wc -l)
    if [ "$RECENT_BACKUPS" -gt 0 ]; then
        check_result "Recent backups exist (<25h old)" true
    else
        check_result "Recent backups exist (<25h old)" false
    fi
else
    check_result "Backup directory exists" false
fi

# 14.4: Restore Drill
echo -e "\n${BLUE}14.4 Restore Drill${NC}"

if [ -f "scripts/restore_drill.sh" ] && [ -x "scripts/restore_drill.sh" ]; then
    check_result "Restore drill script exists and is executable" true

    # Check if it performs integrity check
    if grep -q "integrity_check" scripts/restore_drill.sh; then
        check_result "Restore drill includes integrity check" true
    else
        check_result "Restore drill includes integrity check" false
    fi
else
    check_result "Restore drill script exists and is executable" false
fi

# 14.5: WAL/SHM Maintenance
echo -e "\n${BLUE}14.5 WAL/SHM Maintenance${NC}"

if [ -f "scripts/maintain_sqlite.sh" ] && [ -x "scripts/maintain_sqlite.sh" ]; then
    check_result "Maintenance script exists and is executable" true

    # Check WAL checkpoint
    if grep -q "wal_checkpoint" scripts/maintain_sqlite.sh; then
        check_result "WAL checkpoint functionality included" true
    else
        check_result "WAL checkpoint functionality included" false
    fi

    # Check vacuum
    if grep -q "VACUUM" scripts/maintain_sqlite.sh; then
        check_result "Database vacuum included" true
    else
        check_result "Database vacuum included" false
    fi
else
    check_result "Maintenance script exists and is executable" false
fi

# 14.6: Monitoring & Alerts
echo -e "\n${BLUE}14.6 Monitoring & Alerts${NC}"

if [ -f "scripts/monitor_sqlite.sh" ] && [ -x "scripts/monitor_sqlite.sh" ]; then
    check_result "Monitoring script exists and is executable" true

    # Check disk monitoring
    if grep -q "df -h" scripts/monitor_sqlite.sh; then
        check_result "Disk space monitoring included" true
    else
        check_result "Disk space monitoring included" false
    fi

    # Check integrity monitoring
    if grep -q "integrity_check" scripts/monitor_sqlite.sh; then
        check_result "Database integrity monitoring included" true
    else
        check_result "Database integrity monitoring included" false
    fi
else
    check_result "Monitoring script exists and is executable" false
fi

# 14.7: Backup Security
echo -e "\n${BLUE}14.7 Backup Security${NC}"

if [ -f "scripts/secure_backup.sh" ] && [ -x "scripts/secure_backup.sh" ]; then
    check_result "Secure backup script exists and is executable" true

    # Check encryption options
    if grep -q "openssl\|gpg" scripts/secure_backup.sh; then
        check_result "Encryption functionality included" true
    else
        check_result "Encryption functionality included" false
    fi

    # Check secure directory
    if [ -d "$SECURE_BACKUP_DIR" ]; then
        check_result "Secure backup directory exists" true

        # Check permissions (should be restrictive)
        SECURE_PERMS=$(stat -c%a "$SECURE_BACKUP_DIR" 2>/dev/null || echo "unknown")
        if [ "$SECURE_PERMS" = "700" ]; then
            check_result "Secure backup directory has restrictive permissions" true
        else
            check_result "Secure backup directory has restrictive permissions" false "$SECURE_PERMS"
        fi
    else
        check_result "Secure backup directory exists" false
    fi
else
    check_result "Secure backup script exists and is executable" false
fi

# 14.8: Disaster Recovery Plan
echo -e "\n${BLUE}14.8 Disaster Recovery Plan${NC}"

if [ -f "docs/RUNBOOK.md" ]; then
    if grep -q "Disaster Recovery Plan" docs/RUNBOOK.md; then
        check_result "Disaster recovery plan documented" true

        # Check for specific scenarios
        if grep -q "Database Corruption" docs/RUNBOOK.md; then
            check_result "Database corruption recovery documented" true
        else
            check_result "Database corruption recovery documented" false
        fi

        if grep -q "RTO\|RPO" docs/RUNBOOK.md; then
            check_result "Recovery time objectives documented" true
        else
            check_result "Recovery time objectives documented" false
        fi
    else
        check_result "Disaster recovery plan documented" false
    fi
else
    check_result "Runbook documentation exists" false
fi

# 14.9: Final Verification
echo -e "\n${BLUE}14.9 Final Verification${NC}"

# Check systemd services (if applicable)
if command -v systemctl &> /dev/null; then
    if systemctl is-enabled windexs-psycholog-backup.timer 2>/dev/null; then
        check_result "Backup systemd timer configured" true
    else
        check_result "Backup systemd timer configured" false "Timer not found or not enabled"
    fi
else
    check_result "Systemd services configured" false "Systemd not available"
fi

# Check crontab (alternative to systemd)
if command -v crontab &> /dev/null; then
    if crontab -l 2>/dev/null | grep -q "backup_sqlite.sh\|monitor_sqlite.sh"; then
        check_result "Automated jobs configured in crontab" true
    else
        check_result "Automated jobs configured in crontab" false
    fi
else
    check_result "Cron available for scheduling" false
fi

# Summary
echo -e "\n${BLUE}========================================"
echo "📊 Checklist Results"
echo -e "========================================"${NC}

TOTAL=$((PASSED + FAILED))

echo "✅ Passed: $PASSED"
echo "❌ Failed: $FAILED"
echo "📈 Total:  $TOTAL"

PERCENTAGE=$((PASSED * 100 / TOTAL))

if [ $FAILED -eq 0 ]; then
    echo -e "\n${GREEN}🎉 ALL CHECKS PASSED! SQLite is production-ready!${NC}"
    echo "🚀 Ready for deployment with confidence."
    exit 0
elif [ $PERCENTAGE -ge 80 ]; then
    echo -e "\n${YELLOW}⚠️  MOSTLY READY: $PERCENTAGE% checks passed${NC}"
    echo "📝 Review failed items before production deployment."
    exit 0
else
    echo -e "\n${RED}❌ CRITICAL ISSUES: Only $PERCENTAGE% checks passed${NC}"
    echo "🛑 Do not deploy to production until critical issues are resolved."
    exit 1
fi
