-- Migration: Rename tables to match application expectations
-- Description: Rename ms_sekolah to sekolah and ps_spmb to peserta

-- Disable foreign key checks temporarily
SET FOREIGN_KEY_CHECKS = 0;

-- Rename tables to match application expectations
RENAME TABLE ms_sekolah TO sekolah;
RENAME TABLE ps_spmb TO peserta;

-- Re-enable foreign key checks
SET FOREIGN_KEY_CHECKS = 1;

-- Verify table names
SHOW TABLES LIKE 'sekolah';
SHOW TABLES LIKE 'peserta';

-- Log completion
SELECT 'Migration completed: Tables renamed successfully' AS status;