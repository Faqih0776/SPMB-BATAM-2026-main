#!/bin/bash

# SPMB Backend Health Check Script
# Usage: ./health-check.sh

set -e

BASE_URL="http://localhost:8080"
ENDPOINTS=(
    "health"
    "ping"
    "api/v1/info/agama"
    "api/v1/info/pekerjaan"
    "api/v1/info/pendidikan"
)

TOTAL=${#ENDPOINTS[@]}
PASSED=0
FAILED=0

echo "========================================="
echo "SPMB Backend Health Check"
echo "========================================="
echo ""

for endpoint in "${ENDPOINTS[@]}"; do
    url="$BASE_URL/$endpoint"
    echo -n "Checking $endpoint... "

    if curl -s -f "$url" > /dev/null 2>&1; then
        echo "✅ PASSED"
        ((PASSED++))
    else
        echo "❌ FAILED"
        ((FAILED++))
    fi
done

echo ""
echo "========================================="
echo "Health Check Summary"
echo "========================================="
echo "Total: $TOTAL"
echo "Passed: $PASSED"
echo "Failed: $FAILED"
echo ""

if [ $FAILED -eq 0 ]; then
    echo "✅ All health checks passed!"
    exit 0
else
    echo "❌ Some health checks failed!"
    exit 1
fi
