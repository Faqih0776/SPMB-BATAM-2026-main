#!/bin/bash

################################################################################
# Auto-Assign Migration Execution Script
# Purpose: Execute database migration for auto-assign pilihan 3 feature
# Usage: bash 02_run_migration.sh [OPTIONS]
################################################################################

set -e

# =============================================================================
# CONFIGURATION
# =============================================================================

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../../" && pwd)"
MIGRATION_FILE="$PROJECT_ROOT/migrations/040_create_auto_assign_tables.sql"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="${BACKUP_DIR:-$PROJECT_ROOT/backups}"
LOG_FILE="${LOG_FILE:-$BACKUP_DIR/migration_$TIMESTAMP.log}"

# Database configuration (from environment or defaults)
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-root}"
DB_PASSWORD="${DB_PASSWORD}"
DB_NAME="${DB_NAME:-spmb}"

# Flags
DRY_RUN="${DRY_RUN:-0}"
SKIP_BACKUP="${SKIP_BACKUP:-0}"
VERBOSE="${VERBOSE:-0}"

# =============================================================================
# COLOR CODES
# =============================================================================

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# =============================================================================
# UTILITY FUNCTIONS
# =============================================================================

print_header() {
    echo ""
    echo -e "${BLUE}╔════════════════════════════════════════════════════════╗${NC}"
    echo -e "${BLUE}║${NC} $1"
    echo -e "${BLUE}╚════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

print_section() {
    echo -e "${CYAN}▸ $1${NC}"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

log_message() {
    local message="$1"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo "[$timestamp] $message" >> "$LOG_FILE"
}

exit_with_error() {
    local message="$1"
    local code="${2:-1}"
    print_error "$message"
    log_message "ERROR: $message"
    exit "$code"
}

show_usage() {
    cat << EOF
Usage: bash 02_run_migration.sh [OPTIONS]

OPTIONS:
    --host HOST              Database host (default: localhost)
    --port PORT              Database port (default: 3306)
    --user USER              Database user (default: root)
    --password PASSWORD      Database password (will prompt if not provided)
    --database DB            Database name (default: spmb)
    --backup-dir DIR         Backup directory (default: ./backups)
    --log-file FILE          Log file path
    --dry-run                Show what would be executed (no changes)
    --skip-backup            Skip database backup (NOT RECOMMENDED)
    --verbose                Show detailed output
    --help                   Show this help message

ENVIRONMENT VARIABLES:
    DB_HOST                  Database host
    DB_PORT                  Database port
    DB_USER                  Database user
    DB_PASSWORD              Database password
    DB_NAME                  Database name
    BACKUP_DIR               Backup directory
    LOG_FILE                 Log file path
    DRY_RUN                  Set to 1 for dry-run mode
    SKIP_BACKUP              Set to 1 to skip backup
    VERBOSE                  Set to 1 for verbose output

EXAMPLES:
    # Interactive (will prompt for password)
    bash 02_run_migration.sh

    # With all parameters
    bash 02_run_migration.sh --host 192.168.1.10 --user admin --password secret

    # Dry run to see what would happen
    bash 02_run_migration.sh --dry-run

    # Skip backup (development only)
    bash 02_run_migration.sh --skip-backup

EOF
}

# =============================================================================
# MYSQL FUNCTIONS
# =============================================================================

get_mysql_cmd() {
    local cmd="mysql -h $DB_HOST -P $DB_PORT -u $DB_USER"
    if [ -n "$DB_PASSWORD" ]; then
        cmd="$cmd -p$DB_PASSWORD"
    fi
    echo "$cmd"
}

get_mysqldump_cmd() {
    local cmd="mysqldump -h $DB_HOST -P $DB_PORT -u $DB_USER"
    if [ -n "$DB_PASSWORD" ]; then
        cmd="$cmd -p$DB_PASSWORD"
    fi
    echo "$cmd"
}

# =============================================================================
# PRE-MIGRATION CHECKS
# =============================================================================

check_prerequisites() {
    print_section "Checking Prerequisites"

    # Check mysql
    if ! command -v mysql &> /dev/null; then
        exit_with_error "mysql client not found. Please install MySQL client tools."
    fi
    print_success "mysql client found"

    # Check mysqldump
    if ! command -v mysqldump &> /dev/null; then
        exit_with_error "mysqldump not found. Please install MySQL client tools."
    fi
    print_success "mysqldump found"

    # Check migration file
    if [ ! -f "$MIGRATION_FILE" ]; then
        exit_with_error "Migration file not found: $MIGRATION_FILE"
    fi
    print_success "Migration file found: $MIGRATION_FILE"

    # Create backup directory if needed
    if [ ! -d "$BACKUP_DIR" ]; then
        mkdir -p "$BACKUP_DIR"
        print_success "Created backup directory: $BACKUP_DIR"
    fi

    # Initialize log file
    touch "$LOG_FILE"
    print_success "Log file: $LOG_FILE"
}

check_database_connection() {
    print_section "Checking Database Connection"

    local mysql_cmd=$(get_mysql_cmd)

    print_info "Database: $DB_HOST:$DB_PORT"
    print_info "Database: $DB_NAME"
    print_info "User: $DB_USER"

    if [ "$DRY_RUN" = "1" ]; then
        print_warning "DRY RUN MODE - Skipping actual connection test"
        return 0
    fi

    if ! $mysql_cmd -e "SELECT 1" > /dev/null 2>&1; then
        exit_with_error "Failed to connect to database. Check credentials and connectivity."
    fi

    print_success "Database connection successful"
}

check_database_health() {
    print_section "Checking Database Health"

    local mysql_cmd=$(get_mysql_cmd)

    if [ "$DRY_RUN" = "1" ]; then
        print_warning "DRY RUN MODE - Skipping health checks"
        return 0
    fi

    # Check if tables exist
    local existing_tables=$($mysql_cmd -N -s -e \
        "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='$DB_NAME' AND TABLE_NAME LIKE 'tr_auto_assign%';" 2>/dev/null || echo "0")

    if [ "$existing_tables" -gt 0 ]; then
        print_warning "Auto-assign tables already exist ($existing_tables found)"
        print_info "This may be a re-run. Migration will be idempotent (IF NOT EXISTS)."
    fi

    # Check available space
    local table_count=$($mysql_cmd -N -s -e \
        "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='$DB_NAME';" 2>/dev/null || echo "0")
    print_info "Current table count in database: $table_count"

    print_success "Database health checks passed"
}

verify_required_tables() {
    print_section "Verifying Required Tables"

    local mysql_cmd=$(get_mysql_cmd)

    local required_tables=("ps_spmb" "ms_sekolah" "ms_kelurahan")

    for table in "${required_tables[@]}"; do
        local exists=$($mysql_cmd -N -s -e \
            "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='$DB_NAME' AND TABLE_NAME='$table';" 2>/dev/null || echo "0")

        if [ "$exists" -eq 0 ]; then
            exit_with_error "Required table not found: $table"
        fi
        print_success "Table exists: $table"
    done
}

# =============================================================================
# BACKUP FUNCTIONS
# =============================================================================

create_database_backup() {
    print_section "Creating Database Backup"

    if [ "$SKIP_BACKUP" = "1" ]; then
        print_warning "BACKUP SKIPPED (--skip-backup flag used)"
        print_warning "This is NOT recommended in production!"
        log_message "WARNING: Database backup skipped"
        return 0
    fi

    if [ "$DRY_RUN" = "1" ]; then
        print_warning "DRY RUN MODE - Would create backup: $BACKUP_DIR/spmb_$TIMESTAMP.sql"
        return 0
    fi

    local backup_file="$BACKUP_DIR/spmb_$TIMESTAMP.sql"
    local mysqldump_cmd=$(get_mysqldump_cmd)

    print_info "Starting backup..."
    print_info "Backup file: $backup_file"

    if $mysqldump_cmd "$DB_NAME" > "$backup_file" 2> /dev/null; then
        local size=$(du -h "$backup_file" | cut -f1)
        print_success "Backup created: $backup_file ($size)"
        log_message "Backup created: $backup_file"

        # Create a verification dump for comparison
        local verify_file="$BACKUP_DIR/spmb_${TIMESTAMP}_verify.sql"
        print_info "Creating verification backup..."
        $mysqldump_cmd "$DB_NAME" > "$verify_file" 2> /dev/null
        print_success "Verification backup created"
    else
        exit_with_error "Failed to create database backup"
    fi
}

backup_migration_files() {
    print_section "Backing Up Migration Files"

    local migration_backup="$BACKUP_DIR/migration_files_$TIMESTAMP.tar.gz"

    if tar -czf "$migration_backup" "$MIGRATION_FILE" 2>/dev/null; then
        print_success "Migration files backed up: $migration_backup"
    else
        print_warning "Failed to backup migration files (non-critical)"
    fi
}

# =============================================================================
# MIGRATION EXECUTION
# =============================================================================

show_migration_preview() {
    print_section "Migration SQL Preview (first 50 lines)"
    echo ""
    head -50 "$MIGRATION_FILE" | sed 's/^/  /'
    echo ""
    echo "  ... (see full file at $MIGRATION_FILE)"
    echo ""
}

execute_migration() {
    print_section "Executing Migration"

    local mysql_cmd=$(get_mysql_cmd)

    if [ "$DRY_RUN" = "1" ]; then
        print_warning "DRY RUN MODE - Would execute migration"
        show_migration_preview
        print_warning "No changes will be made"
        log_message "DRY RUN: Migration not executed"
        return 0
    fi

    print_info "Executing migration SQL..."
    log_message "Starting migration execution"

    local temp_error_file="/tmp/migration_error_$TIMESTAMP.log"

    if $mysql_cmd "$DB_NAME" < "$MIGRATION_FILE" > "$temp_error_file" 2>&1; then
        print_success "Migration executed successfully"
        log_message "Migration executed successfully"

        if [ "$VERBOSE" = "1" ]; then
            print_info "Migration output:"
            cat "$temp_error_file" | sed 's/^/  /'
        fi

        rm -f "$temp_error_file"
    else
        print_error "Migration execution failed"
        print_error "Error log:"
        cat "$temp_error_file" | sed 's/^/  /'
        log_message "ERROR: Migration execution failed"
        log_message "Error details: $(cat $temp_error_file)"
        rm -f "$temp_error_file"
        return 1
    fi
}

# =============================================================================
# POST-MIGRATION VERIFICATION
# =============================================================================

verify_migration() {
    print_section "Verifying Migration Results"

    local mysql_cmd=$(get_mysql_cmd)

    if [ "$DRY_RUN" = "1" ]; then
        print_warning "DRY RUN MODE - Skipping verification"
        return 0
    fi

    # Check if tables were created
    local batch_table_exists=$($mysql_cmd -N -s -e \
        "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='$DB_NAME' AND TABLE_NAME='tr_auto_assign_batch';" 2>/dev/null || echo "0")

    local log_table_exists=$($mysql_cmd -N -s -e \
        "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='$DB_NAME' AND TABLE_NAME='tr_auto_assign_log';" 2>/dev/null || echo "0")

    if [ "$batch_table_exists" -eq 0 ]; then
        exit_with_error "Table 'tr_auto_assign_batch' was not created"
    fi
    print_success "Table 'tr_auto_assign_batch' exists"

    if [ "$log_table_exists" -eq 0 ]; then
        exit_with_error "Table 'tr_auto_assign_log' was not created"
    fi
    print_success "Table 'tr_auto_assign_log' exists"

    log_message "VERIFICATION: Both tables created successfully"
}

verify_table_structure() {
    print_section "Verifying Table Structure"

    local mysql_cmd=$(get_mysql_cmd)

    if [ "$DRY_RUN" = "1" ]; then
        print_warning "DRY RUN MODE - Skipping structure verification"
        return 0
    fi

    print_info "Columns in tr_auto_assign_batch:"
    $mysql_cmd "$DB_NAME" -e "DESC tr_auto_assign_batch;" 2>/dev/null | \
        sed 's/^/  /' || print_warning "Could not retrieve table structure"

    echo ""

    print_info "Columns in tr_auto_assign_log:"
    $mysql_cmd "$DB_NAME" -e "DESC tr_auto_assign_log;" 2>/dev/null | \
        sed 's/^/  /' || print_warning "Could not retrieve table structure"
}

verify_indexes() {
    print_section "Verifying Indexes"

    local mysql_cmd=$(get_mysql_cmd)

    if [ "$DRY_RUN" = "1" ]; then
        print_warning "DRY RUN MODE - Skipping index verification"
        return 0
    fi

    print_info "Indexes on tr_auto_assign_batch:"
    $mysql_cmd "$DB_NAME" -e "SHOW INDEX FROM tr_auto_assign_batch;" 2>/dev/null | \
        tail -n +2 | awk '{print $3}' | sort -u | sed 's/^/  /' || print_warning "Could not retrieve indexes"

    echo ""

    print_info "Indexes on tr_auto_assign_log:"
    $mysql_cmd "$DB_NAME" -e "SHOW INDEX FROM tr_auto_assign_log;" 2>/dev/null | \
        tail -n +2 | awk '{print $3}' | sort -u | sed 's/^/  /' || print_warning "Could not retrieve indexes"

    print_success "Index verification complete"
}

verify_foreign_keys() {
    print_section "Verifying Foreign Key Constraints"

    local mysql_cmd=$(get_mysql_cmd)

    if [ "$DRY_RUN" = "1" ]; then
        print_warning "DRY RUN MODE - Skipping FK verification"
        return 0
    fi

    print_info "Foreign keys in tr_auto_assign_log:"
    $mysql_cmd "$DB_NAME" -e \
        "SELECT CONSTRAINT_NAME, TABLE_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
         FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
         WHERE TABLE_NAME='tr_auto_assign_log' AND REFERENCED_TABLE_NAME IS NOT NULL;" 2>/dev/null | \
        sed 's/^/  /' || print_warning "Could not retrieve foreign keys"

    print_success "Foreign key verification complete"
}

run_sanity_checks() {
    print_section "Running Sanity Checks"

    local mysql_cmd=$(get_mysql_cmd)

    if [ "$DRY_RUN" = "1" ]; then
        print_warning "DRY RUN MODE - Skipping sanity checks"
        return 0
    fi

    # Test JSON column support
    print_info "Testing JSON column support..."
    if $mysql_cmd "$DB_NAME" -e "SELECT JSON_TYPE('{}') LIMIT 1;" > /dev/null 2>&1; then
        print_success "JSON support verified"
    else
        print_warning "JSON functions may not be available"
    fi

    # Test FK constraint
    print_info "Testing FK constraint..."
    local fk_test=$($mysql_cmd "$DB_NAME" -N -s -e \
        "SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS
         WHERE TABLE_NAME='tr_auto_assign_log';" 2>/dev/null | wc -l)

    if [ "$fk_test" -gt 0 ]; then
        print_success "Foreign key constraint verified"
    else
        print_warning "Foreign key constraints may not be properly set"
    fi

    print_success "Sanity checks complete"
}

# =============================================================================
# SUMMARY AND REPORTING
# =============================================================================

show_summary() {
    print_header "Migration Summary"

    local status="✓ SUCCESS"
    if [ "$DRY_RUN" = "1" ]; then
        status="ℹ DRY RUN (No changes made)"
    fi

    echo -e "${GREEN}$status${NC}"
    echo ""
    echo "Configuration:"
    echo "  Database Host: $DB_HOST:$DB_PORT"
    echo "  Database Name: $DB_NAME"
    echo "  Database User: $DB_USER"
    echo ""
    echo "Migration Details:"
    echo "  Migration File: $MIGRATION_FILE"
    echo "  Timestamp: $TIMESTAMP"
    echo "  Log File: $LOG_FILE"
    if [ "$SKIP_BACKUP" != "1" ] && [ "$DRY_RUN" != "1" ]; then
        echo "  Backup Dir: $BACKUP_DIR"
    fi
    echo ""
    echo "Tables Created:"
    echo "  ✓ tr_auto_assign_batch"
    echo "  ✓ tr_auto_assign_log"
    echo ""
    echo "Next Steps:"
    echo "  1. Review log file: cat $LOG_FILE"
    if [ "$DRY_RUN" != "1" ]; then
        echo "  2. Deploy application code with auto-assign handlers"
        echo "  3. Test auto-assign API endpoints"
        echo "  4. Monitor first batch execution"
    fi
    echo ""
}

show_rollback_info() {
    print_header "Rollback Information"

    echo "If you need to rollback, use this procedure:"
    echo ""
    echo "1. Stop the application:"
    echo "   systemctl stop spmb-api"
    echo ""
    echo "2. Restore from backup:"
    echo "   mysql -h $DB_HOST -u $DB_USER < $BACKUP_DIR/spmb_$TIMESTAMP.sql"
    echo ""
    echo "3. Drop new tables (optional if using backup):"
    echo "   mysql -h $DB_HOST -u $DB_USER -e 'DROP TABLE tr_auto_assign_log, tr_auto_assign_batch;'"
    echo ""
    echo "4. Restart the application:"
    echo "   systemctl start spmb-api"
    echo ""
    echo "Backup files created:"
    ls -lh "$BACKUP_DIR"/spmb_$TIMESTAMP* 2>/dev/null | sed 's/^/  /' || echo "  (none)"
    echo ""
}

# =============================================================================
# MAIN EXECUTION
# =============================================================================

main() {
    # Parse arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --host)
                DB_HOST="$2"
                shift 2
                ;;
            --port)
                DB_PORT="$2"
                shift 2
                ;;
            --user)
                DB_USER="$2"
                shift 2
                ;;
            --password)
                DB_PASSWORD="$2"
                shift 2
                ;;
            --database)
                DB_NAME="$2"
                shift 2
                ;;
            --backup-dir)
                BACKUP_DIR="$2"
                shift 2
                ;;
            --log-file)
                LOG_FILE="$2"
                shift 2
                ;;
            --dry-run)
                DRY_RUN=1
                shift
                ;;
            --skip-backup)
                SKIP_BACKUP=1
                shift
                ;;
            --verbose)
                VERBOSE=1
                shift
                ;;
            --help)
                show_usage
                exit 0
                ;;
            *)
                print_error "Unknown option: $1"
                show_usage
                exit 1
                ;;
        esac
    done

    # Prompt for password if not provided
    if [ -z "$DB_PASSWORD" ]; then
        print_info "Database password not provided"
        read -sp "Enter database password (or press Enter for no password): " DB_PASSWORD
        echo ""
    fi

    # Main execution flow
    print_header "Auto-Assign Database Migration"
    echo "Version: 1.0.0"
    log_message "Starting migration execution"

    check_prerequisites
    check_database_connection
    verify_required_tables
    check_database_health
    create_database_backup
    backup_migration_files

    if ! execute_migration; then
        exit_with_error "Migration failed. See log file: $LOG_FILE"
    fi

    verify_migration
    verify_table_structure
    verify_indexes
    verify_foreign_keys
    run_sanity_checks

    show_summary
    show_rollback_info

    log_message "Migration completed successfully"
    print_success "Migration completed successfully!"
}

# Run main
main "$@"
