-- ============================================================================
-- Seeder 002: Default Official School Branding (SMPN 1 Tanjungsari Sumedang)
-- Field administratif (NPSN, alamat, kepala sekolah) dilengkapi di Milestone 02
-- ============================================================================

INSERT INTO school_profile (
    id,
    app_name,
    app_subtitle,
    school_name,
    website,
    logo_path
) VALUES (
    1,
    'BK SMART',
    'Sistem Digital Bimbingan & Konseling',
    'SMPN 1 Tanjungsari Sumedang',
    'https://www.smpn1tjssmd.sch.id/',
    '/assets/branding/logo-smpn1-tanjungsari.png'
)
ON DUPLICATE KEY UPDATE
    app_name = VALUES(app_name),
    app_subtitle = VALUES(app_subtitle),
    school_name = VALUES(school_name),
    website = VALUES(website),
    logo_path = VALUES(logo_path);

INSERT INTO system_settings (setting_key, setting_value, value_type, is_public) VALUES
    ('active_academic_year', 'Belum Ditetapkan', 'string', 1),
    ('active_semester', 'Ganjil', 'string', 1),
    ('system_milestone', '01-foundation', 'string', 0)
ON DUPLICATE KEY UPDATE
    setting_value = setting_value;
