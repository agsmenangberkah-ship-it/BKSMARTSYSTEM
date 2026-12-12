-- ============================================================================
-- Migration 003: School Profile & System Settings (Branding Foundation)
-- ============================================================================

CREATE TABLE IF NOT EXISTS school_profile (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    app_name VARCHAR(100) NOT NULL DEFAULT 'BK SMART',
    app_subtitle VARCHAR(150) NOT NULL DEFAULT 'Sistem Digital Bimbingan & Konseling',
    school_name VARCHAR(150) NOT NULL DEFAULT 'SMPN 1 Tanjungsari Sumedang',
    npsn VARCHAR(20) NULL,
    address TEXT NULL,
    phone VARCHAR(30) NULL,
    email VARCHAR(150) NULL,
    website VARCHAR(255) NOT NULL DEFAULT 'https://www.smpn1tjssmd.sch.id/',
    principal_name VARCHAR(150) NULL,
    principal_nip VARCHAR(30) NULL,
    logo_path VARCHAR(255) NOT NULL DEFAULT '/assets/branding/logo-smpn1-tanjungsari.png',
    updated_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_school_profile_updated_by (updated_by),
    CONSTRAINT fk_school_profile_updated_by
        FOREIGN KEY (updated_by) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS system_settings (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    setting_key VARCHAR(100) NOT NULL,
    setting_value TEXT NULL,
    value_type ENUM('string', 'boolean', 'integer', 'json') NOT NULL DEFAULT 'string',
    is_public TINYINT(1) NOT NULL DEFAULT 0,
    updated_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_system_settings_key (setting_key),
    KEY idx_system_settings_public (is_public),
    CONSTRAINT fk_system_settings_updated_by
        FOREIGN KEY (updated_by) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
