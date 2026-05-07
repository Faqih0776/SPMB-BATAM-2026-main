ALTER TABLE sys_settings ADD COLUMN IF NOT EXISTS privacy_url VARCHAR(255) DEFAULT '';
ALTER TABLE sys_settings ADD COLUMN IF NOT EXISTS terms_url VARCHAR(255) DEFAULT '';
ALTER TABLE sys_settings ADD COLUMN IF NOT EXISTS faq_url VARCHAR(255) DEFAULT '';
ALTER TABLE sys_settings ADD COLUMN IF NOT EXISTS privacy_content TEXT;
ALTER TABLE sys_settings ADD COLUMN IF NOT EXISTS terms_content TEXT;

-- Update existing record or insert if not exists
INSERT INTO sys_settings (id, website_url, privacy_url, terms_url, faq_url, privacy_content, terms_content) 
VALUES (1, 
    'https://spmb-batam.id', 
    'https://spmb-batam.id/privacy', 
    'https://spmb-batam.id/terms', 
    'https://spmb-batam.id/faq',
    '# Kebijakan Privasi SPMB Batam\n\nKami di SPMB Batam sangat menghargai privasi Anda. Kebijakan ini menjelaskan bagaimana kami mengumpulkan dan melindungi data Anda:\n\n1. **Data yang Dikumpulkan**: Kami mengumpulkan data pribadi seperti Nama Lengkap, NIK, Alamat, dan informasi orang tua untuk keperluan pendaftaran.\n2. **Tujuan**: Data digunakan murni untuk proses seleksi dan administrasi penerimaan siswa baru.\n3. **Keamanan**: Kami menggunakan standar keamanan digital untuk memastikan data Anda tidak disalahgunakan.\n4. **Hak Pengguna**: Anda berhak mengubah data Anda selama masa pendaftaran berlangsung.',
    '# Syarat & Ketentuan SPMB Batam\n\nDengan menggunakan aplikasi ini, Anda setuju untuk mematuhi aturan berikut:\n\n1. **Keaslian Data**: Seluruh data yang diinput harus merupakan data asli dan dapat dipertanggungjawabkan.\n2. **Tanggung Jawab**: Pengguna bertanggung jawab penuh atas kerahasiaan akun masing-masing.\n3. **Pelanggaran**: Pemalsuan data dapat berakibat pada diskualifikasi peserta dari proses seleksi.'
)
ON DUPLICATE KEY UPDATE 
    website_url = VALUES(website_url),
    privacy_url = VALUES(privacy_url),
    terms_url = VALUES(terms_url),
    faq_url = VALUES(faq_url),
    privacy_content = VALUES(privacy_content),
    terms_content = VALUES(terms_content);
