-- Migration 040: Create Auto-Assign Pilihan 3 Tables
-- Purpose: Track batch processing and logs for automatic assignment of choice 3 when quota is full

-- Table: tr_auto_assign_batch
-- Purpose: Tracking batch processing untuk auto-assignment pilihan 3
-- Stores overall batch status dan statistics
CREATE TABLE IF NOT EXISTS tr_auto_assign_batch (
    id INT AUTO_INCREMENT PRIMARY KEY COMMENT 'ID batch',
    batch_id VARCHAR(50) NOT NULL UNIQUE COMMENT 'Unique batch identifier',
    jenjang VARCHAR(10) NOT NULL COMMENT 'Jenjang (SD/SMP)',
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' COMMENT 'Status batch: PENDING, PROCESSING, COMPLETED, FAILED',
    total_peserta INT NOT NULL DEFAULT 0 COMMENT 'Total peserta yang di-process',
    success_count INT NOT NULL DEFAULT 0 COMMENT 'Jumlah peserta berhasil di-assign',
    failure_count INT NOT NULL DEFAULT 0 COMMENT 'Jumlah peserta gagal assignment',
    skipped_count INT NOT NULL DEFAULT 0 COMMENT 'Jumlah peserta yang di-skip',
    error_message LONGTEXT COMMENT 'Pesan error jika batch gagal',
    processed_at DATETIME COMMENT 'Waktu mulai processing',
    completed_at DATETIME COMMENT 'Waktu selesai processing',
    created_by_admin_id INT COMMENT 'Admin yang menginisiasi batch',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Waktu batch dibuat',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Waktu batch diupdate terakhir',
    version INT NOT NULL DEFAULT 1 COMMENT 'Version untuk optimistic locking',
    KEY idx_batch_id (batch_id),
    KEY idx_status (status),
    KEY idx_jenjang (jenjang),
    KEY idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Batch processing untuk auto-assign pilihan 3';

-- Table: tr_auto_assign_log
-- Purpose: Log detail untuk setiap peserta yang di-auto-assign pilihan 3
-- Menyimpan informasi lengkap tentang setiap assignment termasuk scoring
CREATE TABLE IF NOT EXISTS tr_auto_assign_log (
    id INT AUTO_INCREMENT PRIMARY KEY COMMENT 'ID log',
    batch_id VARCHAR(50) NOT NULL COMMENT 'Referensi ke batch_id',
    peserta_id INT NOT NULL COMMENT 'Referensi ke ps_spmb.id',
    idps INT NOT NULL COMMENT 'IDPS peserta',
    no_pendaftaran VARCHAR(50) NOT NULL COMMENT 'Nomor pendaftaran peserta',
    nama_lengkap VARCHAR(100) NOT NULL COMMENT 'Nama lengkap peserta',
    idsekolah1 INT COMMENT 'ID sekolah pilihan 1',
    nama_sekolah1 VARCHAR(100) COMMENT 'Nama sekolah pilihan 1',
    idsekolah2 INT COMMENT 'ID sekolah pilihan 2',
    nama_sekolah2 VARCHAR(100) COMMENT 'Nama sekolah pilihan 2',
    idsekolah3_assigned INT NOT NULL COMMENT 'ID sekolah pilihan 3 yang di-assign',
    nama_sekolah3 VARCHAR(100) NOT NULL COMMENT 'Nama sekolah pilihan 3',
    assignment_reason VARCHAR(50) NOT NULL COMMENT 'Alasan assignment: SAME_KELURAHAN_1, SAME_KELURAHAN_2, NEARBY_KELURAHAN',
    priority INT NOT NULL COMMENT 'Priority level: 1 (same kelurahan 1), 2 (same kelurahan 2), 3 (nearby)',
    scoring_details JSON COMMENT 'Detail scoring dalam format JSON dengan breakdown score dan alternatif',
    status VARCHAR(20) NOT NULL DEFAULT 'SUCCESS' COMMENT 'Status: SUCCESS, FAILED, SKIPPED',
    error_message LONGTEXT COMMENT 'Pesan error jika assignment gagal',
    notification_sent INT NOT NULL DEFAULT 0 COMMENT 'Flag: 0=belum, 1=sent, -1=failed',
    notification_error LONGTEXT COMMENT 'Error message dari WA notification',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Waktu log dibuat',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Waktu log diupdate',
    KEY idx_batch_id (batch_id),
    KEY idx_peserta_id (peserta_id),
    KEY idx_idps (idps),
    KEY idx_sekolah3_assigned (idsekolah3_assigned),
    KEY idx_status (status),
    KEY idx_notification_sent (notification_sent),
    KEY idx_created_at (created_at),
    UNIQUE KEY unique_batch_peserta (batch_id, peserta_id),
    CONSTRAINT fk_auto_assign_log_peserta FOREIGN KEY (peserta_id) REFERENCES ps_spmb(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Log detail auto-assignment pilihan 3 per peserta';

-- Add indexes untuk query performance
CREATE INDEX idx_tr_auto_assign_batch_jenjang_status ON tr_auto_assign_batch(jenjang, status);
CREATE INDEX idx_tr_auto_assign_log_batch_status ON tr_auto_assign_log(batch_id, status);
CREATE INDEX idx_tr_auto_assign_log_peserta_batch ON tr_auto_assign_log(peserta_id, batch_id);
