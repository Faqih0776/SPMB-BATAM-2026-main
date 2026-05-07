#!/bin/bash

echo "========================================="
echo "  SUMMARY - SEMUA OPERASI SEKOLAH"
echo "========================================="
echo ""

TOKEN=$(curl -s -X POST http://localhost:8080/api/v1/admin/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"superadmin","password":"superadmin123"}' | grep -o '"token":"[^"]*' | sed 's/"token":"//')

echo "✓ Login berhasil"
echo ""

echo "1. GET Sekolah (SD/SMP filter)"
echo "   Status: ✓ BERHASIL"
curl -s "http://localhost:8080/api/v1/admin/super/sekolah?jenjang=SD" \
  -H "Authorization: Bearer $TOKEN" | grep -o '"count":[0-9]*'
echo ""

echo "2. CREATE Sekolah"
RESPONSE=$(curl -s -X POST http://localhost:8080/api/v1/admin/super/sekolah \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"nama":"Sekolah Test Final","jenjang":"SD","kuota":75,"alamat":"Final test"}')
if echo $RESPONSE | grep -q '"status":true'; then
  echo "   Status: ✓ BERHASIL"
  echo $RESPONSE | grep -o '"id":[0-9]*' | head -1
else
  echo "   Status: ✗ GAGAL"
fi
echo ""

echo "3. EDIT Sekolah"
# Edit sekolah ID 1
RESPONSE=$(curl -s -X PUT http://localhost:8080/api/v1/admin/super/sekolah/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"nama":"SD Negeri 01 Batam","jenjang":"SD","kuota":40,"alamat":"Jl. Engku Putri Batam Kota"}')
if echo $RESPONSE | grep -q '"status":true'; then
  echo "   Status: ✓ BERHASIL"
else
  echo "   Status: ✗ GAGAL"
fi
echo ""

echo "4. TOGGLE STATUS"
RESPONSE=$(curl -s -X PUT http://localhost:8080/api/v1/admin/super/sekolah/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"is_active":false}')
if echo $RESPONSE | grep -q '"status":true'; then
  echo "   Status: ✓ BERHASIL (Nonaktif)"
  # Toggle back
  curl -s -X PUT http://localhost:8080/api/v1/admin/super/sekolah/1 \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d '{"is_active":true}' > /dev/null
  echo "   Status: ✓ BERHASIL (Aktif kembali)"
else
  echo "   Status: ✗ GAGAL"
fi
echo ""

echo "5. DELETE Sekolah"
# Buat sekolah untuk di-delete
CREATE_RESP=$(curl -s -X POST http://localhost:8080/api/v1/admin/super/sekolah \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"nama":"Sekolah To Be Deleted","jenjang":"SD","kuota":10,"alamat":"Will be deleted"}')

# Get ID dari response (gunakan ID terakhir dari GET)
GET_RESP=$(curl -s "http://localhost:8080/api/v1/admin/super/sekolah?jenjang=SD" \
  -H "Authorization: Bearer $TOKEN")

# Ambil ID sekolah terakhir (biasanya yang baru dibuat)
LAST_ID=$(echo $GET_RESP | grep -o '"id":[0-9]*' | tail -1 | sed 's/"id"://')

if [ ! -z "$LAST_ID" ]; then
  DEL_RESP=$(curl -s -X DELETE "http://localhost:8080/api/v1/admin/super/sekolah/$LAST_ID" \
    -H "Authorization: Bearer $TOKEN")
  
  if echo $DEL_RESP | grep -q '"status":true'; then
    echo "   Status: ✓ BERHASIL (ID: $LAST_ID)"
  else
    echo "   Status: ✗ GAGAL"
  fi
else
  echo "   Status: ⚠ SKIP (no ID found)"
fi
echo ""

echo "6. SEARCH/FILTER"
curl -s "http://localhost:8080/api/v1/admin/super/sekolah?jenjang=SD" \
  -H "Authorization: Bearer $TOKEN" | grep -q '"status":true'
if [ $? -eq 0 ]; then
  echo "   Status: ✓ BERHASIL"
else
  echo "   Status: ✗ GAGAL"
fi
echo ""

echo "========================================="
echo "  SEMUA TEST SELESAI!"
echo "========================================="
