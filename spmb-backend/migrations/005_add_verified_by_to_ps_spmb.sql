-- Add verified_by column to ps_spmb
ALTER TABLE ps_spmb ADD COLUMN verified_by_id INT NULL;
ALTER TABLE ps_spmb ADD CONSTRAINT fk_ps_spmb_verified_by FOREIGN KEY (verified_by_id) REFERENCES admin_users(id);

-- Update existing status mappings if needed
-- (Assume existing ones are verified by system or unknown)
