CREATE TABLE ms_juknis (
    id INT AUTO_INCREMENT PRIMARY KEY,
    judul VARCHAR(255) NOT NULL,
    deskripsi TEXT,
    file_url VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    urutan INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO ms_juknis (judul, deskripsi, urutan) VALUES 
('Dasar Hukum Pelaksanaan SPMB', 'Landasan hukum yang mengatur tahapan penerimaan peserta didik baru Kota Batam', 1),
('Panduan Registrasi Akun', 'Langkah-langkah detail terkait pembuatan akun dan verifikasi pendaftaran di sistem.', 2),
('Persyaratan Jenjang Sekolah Dasar (SD)', 'Ketentuan batas umur minimal dan kelengkapan dokumen pendukung yang wajib dipenuhi calon siswa SD.', 3);
