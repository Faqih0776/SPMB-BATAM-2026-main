-- Migration: Create admin_users table
-- Description: Tabel untuk admin dengan role-based access control

CREATE TABLE IF NOT EXISTS admin_users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('sekolah', 'dinas', 'superadmin')),
    sekolah_id INTEGER REFERENCES sekolah(id) ON DELETE SET NULL, -- NULL for dinas & superadmin
    phone VARCHAR(20),
    is_active BOOLEAN DEFAULT true,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index untuk performa
CREATE INDEX idx_admin_users_role ON admin_users(role);
CREATE INDEX idx_admin_users_sekolah_id ON admin_users(sekolah_id);
CREATE INDEX idx_admin_users_email ON admin_users(email);
CREATE INDEX idx_admin_users_is_active ON admin_users(is_active);

-- Insert default super admin (password: SuperAdmin123!)
INSERT INTO admin_users (username, email, password_hash, full_name, role, sekolah_id, phone)
VALUES (
    'superadmin',
    'superadmin@spmb.batam.go.id',
    '$2a$10$YourHashedPasswordHere', -- Akan di-hash dengan bcrypt
    'Super Administrator',
    'superadmin',
    NULL,
    '081234567890'
);

-- Comment untuk dokumentasi
COMMENT ON TABLE admin_users IS 'Tabel admin dengan role: sekolah, dinas, superadmin';
COMMENT ON COLUMN admin_users.role IS 'Role: sekolah (hanya 1 sekolah), dinas (akses semua sekolah), superadmin (full access)';
COMMENT ON COLUMN admin_users.sekolah_id IS 'ID sekolah untuk role sekolah, NULL untuk dinas & superadmin';
