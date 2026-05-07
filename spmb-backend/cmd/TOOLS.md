# Dokumentasi Alat Bantu Backend SPMB

Dokumen ini mencantumkan alat baris perintah (CLI tools) dan skrip yang tersedia untuk pemeliharaan Backend SPMB.

## 📁 Perintah Utama
| Perintah | Deskripsi | Jalur (Path) |
|----------|-----------|--------------|
| **Server** | Menjalankan server API backend utama | `go run cmd/server/main.go` |
| **Inspect Jalur** | Memeriksa skema tabel `ps_jalur` | `go run cmd/inspect-jalur/main.go` |
| **Migrate Jalur** | Menambahkan kolom `kuota` & `deskripsi` ke `ms_jalurspmb` | `go run cmd/migrate-jalur/main.go` |
| **Seed Jalur** | Mengisi data jalur SPMB standar (Zonasi, Afirmasi, dll.) | `go run cmd/seed-jalur/main.go` |
| **Migrate Photos** | Menambahkan kolom `photos` ke tabel `ms_sekolah` | `go run cmd/migrate-photos/main.go` |
| **Add Photos** | Alat untuk menambahkan foto dummy (jika sudah diimplementasi) | `go run cmd/add-photos/main.go` |

## 🛠 Alat Database & Skema (`cmd/tools/checkschema`)
Alat bantu untuk memverifikasi struktur database dan konektivitas.

| Nama Alat | Deskripsi | Perintah |
|-----------|-----------|----------|
| **Cek Admin Users** | Memeriksa skema & data tabel `admin_users` | `go run cmd/tools/checkschema/check-admin-users/main.go` |
| **Cek Skema Sekolah** | Memeriksa skema tabel `ms_sekolah` | `go run cmd/tools/checkschema/check-sekolah-schema/main.go` |
| **Verifikasi LatLong** | Memverifikasi format data latitude/longitude | `go run cmd/tools/checkschema/verify-latlong/main.go` |
| **Test LatLong** | Menguji logika penanganan koordinat | `go run cmd/tools/checkschema/test-latlong/main.go` |

## 🧪 Alat Pengujian (`cmd/tools/testsekolah`)
Skrip untuk menguji endpoint API secara manual tanpa Frontend.

| Nama Alat | Deskripsi | Perintah |
|-----------|-----------|----------|
| **Test Suite Lengkap** | Menjalankan SEMUA tes (Login -> CRUD -> Search) | `go run cmd/tools/testsekolah/full-test-suite/main.go` |
| **Test Hapus** | Menguji logika penghapusan data secara spesifik | `go run cmd/tools/testsekolah/test-delete/main.go` |
| **Test Manual** | Skrip manual untuk pengujian ad-hoc | `go run cmd/tools/testsekolah/test-manual/main.go` |

## 🔧 Manajemen Admin & User (`cmd/tools`)
Alat untuk mengelola akun admin dan memperbaiki data user.

| Nama Alat | Deskripsi | Perintah |
|-----------|-----------|----------|
| **Buat Admin** | Membuat user superadmin baru | `go run cmd/tools/createadmin/main.go` |
| **Reset Admin** | Mengatur ulang password admin | `go run cmd/tools/resetadmin/main.go` |
| **Cek Admin** | Memeriksa/list akun admin | `go run cmd/tools/checkadmin/main.go` |
| **Test Bcrypt** | Menguji hashing password (bcrypt) | `go run cmd/tools/testbcrypt/main.go` |
| **Update Password** | Update password secara massal (hati-hati!) | `go run cmd/tools/updatepassword/main.go` |

## 🚑 Perbaikan Data (`cmd/tools`)
Skrip untuk memperbaiki inkonsistensi data tertentu.

| Nama Alat | Deskripsi | Perintah |
|-----------|-----------|----------|
| **Fix Nama Kosong** | Memperbaiki nama kosong pada data user/peserta | `go run cmd/tools/fixemptynames/main.go` |
| **Fix ID Sekolah** | Memperbaiki ID sekolah yang invalid pada data peserta | `go run cmd/tools/fix-sekolah-ids/main.go` |
| **Simulasi Data** | Mengupdate data peserta dengan variasi status komplit | `go run cmd/tools/simulate-participants/main.go` |
| **Update Peserta** | Skrip update umum untuk peserta | `go run cmd/tools/updatepeserta/main.go` |
| **Update Nama Peserta** | Mengupdate format huruf besar/kecil nama | `go run cmd/tools/updatepesertanames/main.go` |
| **Cek DB** | Cek koneksi DB umum | `go run cmd/tools/checkdb/main.go` |
| **Tambah Website** | Menambahkan kolom/data website (legacy?) | `go run cmd/tools/addwebsite/main.go` |

---
**Catatan:** Semua perintah harus dijalankan dari direktori `spmb-backend` (contoh: `cd spmb-backend`).
Variabel lingkungan (Environment variables) dari `.env` atau sistem biasanya diperlukan untuk koneksi database.
