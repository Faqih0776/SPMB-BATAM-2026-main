#!/bin/bash

# Auto-Assign Feature Setup Script
# This script automates the installation and verification of the auto-assign pilihan 3 feature
# Usage: bash setup-auto-assign.sh [OPTIONS]

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
MIGRATION_FILE="$PROJECT_ROOT/migrations/040_create_auto_assign_tables.sql"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-root}"
DB_PASSWORD="${DB_PASSWORD}"
DB_NAME="${DB_NAME:-spmb}"

# Functions
print_header() {
    echo -e "${BLUE}========================================${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}========================================${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠ $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ $1${NC}"
}

# Check prerequisites
check_prerequisites() {
    print_header "Checking Prerequisites"

    local missing_tools=0

    # Check mysql
    if ! command -v mysql &> /dev/null; then
        print_error "mysql client is not installed"
        missing_tools=$((missing_tools + 1))
    else
        print_success "mysql client found"
    fi

    # Check Go
    if ! command -v go &> /dev/null; then
        print_error "Go is not installed"
        missing_tools=$((missing_tools + 1))
    else
        GO_VERSION=$(go version | awk '{print $3}')
        print_success "Go found: $GO_VERSION"
    fi

    if [ $missing_tools -gt 0 ]; then
        print_error "Missing $missing_tools prerequisites"
        return 1
    fi

    print_success "All prerequisites met"
    return 0
}

# Check database connection
check_database_connection() {
    print_header "Checking Database Connection"

    if [ -z "$DB_PASSWORD" ]; then
        print_warning "DB_PASSWORD not set, using empty password"
    fi

    local mysql_cmd="mysql -h $DB_HOST -P $DB_PORT -u $DB_USER"

    if [ -n "$DB_PASSWORD" ]; then
        mysql_cmd="$mysql_cmd -p$DB_PASSWORD"
    fi

    if $mysql_cmd -e "SELECT 1" > /dev/null 2>&1; then
        print_success "Database connection successful"
        return 0
    else
        print_error "Failed to connect to database"
        print_info "Database: $DB_HOST:$DB_PORT/$DB_NAME"
        print_info "User: $DB_USER"
        return 1
    fi
}

# Run database migration
run_migration() {
    print_header "Running Database Migration"

    if [ ! -f "$MIGRATION_FILE" ]; then
        print_error "Migration file not found: $MIGRATION_FILE"
        return 1
    fi

    print_info "Migration file: $MIGRATION_FILE"

    local mysql_cmd="mysql -h $DB_HOST -P $DB_PORT -u $DB_USER"
    if [ -n "$DB_PASSWORD" ]; then
        mysql_cmd="$mysql_cmd -p$DB_PASSWORD"
    fi

    print_info "Executing migration..."
    if $mysql_cmd $DB_NAME < "$MIGRATION_FILE" > /dev/null 2>&1; then
        print_success "Migration executed successfully"
        return 0
    else
        print_error "Migration failed"
        return 1
    fi
}

# Verify database tables
verify_tables() {
    print_header "Verifying Database Tables"

    local mysql_cmd="mysql -h $DB_HOST -P $DB_PORT -u $DB_USER"
    if [ -n "$DB_PASSWORD" ]; then
        mysql_cmd="$mysql_cmd -p$DB_PASSWORD"
    fi

    # Check tr_auto_assign_batch table
    if $mysql_cmd $DB_NAME -e "DESC tr_auto_assign_batch;" > /dev/null 2>&1; then
        print_success "Table 'tr_auto_assign_batch' exists"
    else
        print_error "Table 'tr_auto_assign_batch' not found"
        return 1
    fi

    # Check tr_auto_assign_log table
    if $mysql_cmd $DB_NAME -e "DESC tr_auto_assign_log;" > /dev/null 2>&1; then
        print_success "Table 'tr_auto_assign_log' exists"
    else
        print_error "Table 'tr_auto_assign_log' not found"
        return 1
    fi

    # Show table structure
    print_info "Table structure:"
    $mysql_cmd $DB_NAME -e "SHOW COLUMNS FROM tr_auto_assign_batch;" | head -5

    return 0
}

# Check Go files exist
check_go_files() {
    print_header "Checking Go Files"

    local files=(
        "internal/models/auto_assign.go"
        "internal/repository/auto_assign_repository.go"
        "internal/service/auto_assign_service.go"
        "internal/handler/auto_assign_handler.go"
    )

    local missing_files=0

    for file in "${files[@]}"; do
        if [ -f "$PROJECT_ROOT/$file" ]; then
            print_success "File found: $file"
        else
            print_error "File not found: $file"
            missing_files=$((missing_files + 1))
        fi
    done

    if [ $missing_files -gt 0 ]; then
        print_error "Missing $missing_files Go files"
        return 1
    fi

    return 0
}

# Build Go project
build_project() {
    print_header "Building Go Project"

    cd "$PROJECT_ROOT"

    print_info "Running: go mod tidy"
    if go mod tidy; then
        print_success "Dependencies resolved"
    else
        print_warning "Some issues with go mod tidy"
    fi

    print_info "Running: go build"
    if go build -o bin/spmb-api ./cmd/main.go 2>&1; then
        print_success "Project built successfully"
        return 0
    else
        print_error "Build failed - check compiler errors above"
        return 1
    fi
}

# Show setup summary
show_summary() {
    print_header "Setup Summary"

    echo ""
    echo -e "${GREEN}Auto-Assign Feature Installation Complete!${NC}"
    echo ""
    echo "Configuration:"
    echo "  Database Host: $DB_HOST:$DB_PORT"
    echo "  Database Name: $DB_NAME"
    echo "  Database User: $DB_USER"
    echo ""
    echo "Files installed:"
    echo "  • internal/models/auto_assign.go"
    echo "  • internal/repository/auto_assign_repository.go"
    echo "  • internal/service/auto_assign_service.go"
    echo "  • internal/handler/auto_assign_handler.go"
    echo "  • migrations/040_create_auto_assign_tables.sql"
    echo ""
    echo "Database tables created:"
    echo "  • tr_auto_assign_batch"
    echo "  • tr_auto_assign_log"
    echo ""
    echo -e "${YELLOW}Next Steps:${NC}"
    echo "  1. Add handler registration in main.go:"
    echo "     autoAssignHandler := handler.NewAutoAssignHandler(autoAssignService)"
    echo ""
    echo "  2. Add routes in internal/routes/admin_routes.go:"
    echo "     dinasGroup.POST(\"/auto-assign-pilihan-3\", autoAssignHandler.StartAutoAssignPilihan3)"
    echo "     dinasGroup.GET(\"/auto-assign-pilihan-3/status/:batch_id\", autoAssignHandler.GetAutoAssignBatchStatus)"
    echo "     dinasGroup.GET(\"/auto-assign-pilihan-3/logs/:batch_id\", autoAssignHandler.GetAutoAssignBatchLogs)"
    echo "     dinasGroup.POST(\"/auto-assign-pilihan-3/:batch_id/retry-notifications\", autoAssignHandler.RetryAutoAssignNotifications)"
    echo ""
    echo "  3. Read the documentation:"
    echo "     cat docs/AUTO_ASSIGN_IMPLEMENTATION.md"
    echo ""
    echo "  4. Test the API (after adding routes):"
    echo "     POST /admin/dinas/auto-assign-pilihan-3"
    echo ""
}

# Show usage
show_usage() {
    cat << EOF
Usage: bash setup-auto-assign.sh [OPTIONS]

OPTIONS:
    --host HOST          Database host (default: localhost)
    --port PORT          Database port (default: 3306)
    --user USER          Database user (default: root)
    --password PASSWORD  Database password
    --database DB        Database name (default: spmb)
    --skip-build         Skip building Go project
    --help               Show this help message

EXAMPLES:
    bash setup-auto-assign.sh
    bash setup-auto-assign.sh --host 192.168.1.10 --user admin --password secret
    bash setup-auto-assign.sh --skip-build

ENVIRONMENT VARIABLES:
    DB_HOST     Database host
    DB_PORT     Database port
    DB_USER     Database user
    DB_PASSWORD Database password
    DB_NAME     Database name

EOF
}

# Main execution
main() {
    local skip_build=0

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
            --skip-build)
                skip_build=1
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

    echo ""
    print_header "Auto-Assign Feature Setup"
    echo "Version: 1.0.0"
    echo ""

    # Execute setup steps
    if ! check_prerequisites; then
        exit 1
    fi

    echo ""
    if ! check_database_connection; then
        exit 1
    fi

    echo ""
    if ! run_migration; then
        exit 1
    fi

    echo ""
    if ! verify_tables; then
        exit 1
    fi

    echo ""
    if ! check_go_files; then
        exit 1
    fi

    echo ""
    if [ $skip_build -eq 0 ]; then
        if ! build_project; then
            print_warning "Build failed, but setup files are in place"
        fi
    else
        print_info "Skipping Go build (--skip-build flag set)"
    fi

    echo ""
    show_summary

    echo ""
    print_success "Setup completed successfully!"
}

# Run main
main "$@"
