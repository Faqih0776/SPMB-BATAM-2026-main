-- Add photos column to ms_sekolah table
-- Migration: 004_add_photos_to_sekolah.sql

ALTER TABLE ms_sekolah
ADD COLUMN IF NOT EXISTS photos TEXT;

-- Add comment
COMMENT ON COLUMN ms_sekolah.photos IS 'JSON array of photo URLs from Google Places';
