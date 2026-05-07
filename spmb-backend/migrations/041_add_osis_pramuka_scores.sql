-- Migration to add OSIS and Pramuka scores to ps_spmb table
ALTER TABLE ps_spmb ADD COLUMN skor_osis INT DEFAULT 0 AFTER skor_non_akademik;
ALTER TABLE ps_spmb ADD COLUMN skor_pramuka INT DEFAULT 0 AFTER skor_osis;
