-- ============================================================================
-- Seeder 001: 8 Standard Roles & Modular RBAC Permissions
-- ============================================================================

INSERT INTO roles (code, name, description, is_system) VALUES
    ('SUPER_ADMIN', 'Super Admin', 'Administrator sistem penuh untuk seluruh konfigurasi dan pemeliharaan.', 1),
    ('ADMIN_SEKOLAH', 'Admin Sekolah', 'Pengelola master data sekolah, tahun pelajaran, guru, siswa, dan akun.', 1),
    ('KEPALA_SEKOLAH', 'Kepala Sekolah', 'Akses monitoring eksekutif, persetujuan program/rujukan, dan laporan BK.', 1),
    ('GURU_BK', 'Guru BK', 'Pengelola utama asesmen, layanan BK, konseling, kasus, home visit, dan perkembangan siswa.', 1),
    ('WALI_KELAS', 'Wali Kelas', 'Koordinasi siswa kelas binaan, pelaporan masalah, dan monitoring non-rahasia.', 1),
    ('GURU_MAPEL', 'Guru Mata Pelajaran', 'Pelaporan masalah belajar/perilaku siswa dan rekomendasi prestasi.', 1),
    ('SISWA', 'Siswa', 'Akses asesmen pribadi, jadwal layanan BK, laporan mandiri, dan portofolio.', 1),
    ('ORANG_TUA', 'Orang Tua / Wali', 'Monitoring perkembangan anak, jadwal pertemuan orang tua, dan komunikasi BK.', 1)
ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    description = VALUES(description);

INSERT INTO permissions (code, module, name, description) VALUES
    ('dashboard.view', 'dashboard', 'Lihat Dashboard', 'Mengakses halaman ringkasan dashboard sesuai peran.'),
    ('master_data.view', 'master_data', 'Lihat Master Data', 'Melihat data profil sekolah, tahun pelajaran, guru, siswa, dan kelas.'),
    ('master_data.manage', 'master_data', 'Kelola Master Data', 'Menambah, mengubah, dan mengelola master data sekolah.'),
    ('students.view', 'students', 'Lihat Profil Siswa', 'Melihat profil dan riwayat perkembangan siswa sesuai ruang lingkup.'),
    ('students.manage', 'students', 'Kelola Data Siswa', 'Mengubah data siswa dan keterkaitan orang tua/wali.'),
    ('assessments.view', 'assessments', 'Lihat Asesmen', 'Melihat instrumen dan hasil asesmen sesuai peran.'),
    ('assessments.manage', 'assessments', 'Kelola Asesmen', 'Membuat instrumen, mengelola asesmen, dan menetapkan skoring.'),
    ('services.view', 'services', 'Lihat Layanan BK', 'Melihat jadwal dan rekap layanan Bimbingan & Konseling.'),
    ('services.manage', 'services', 'Kelola Layanan BK', 'Melaksanakan dan mencatat layanan konseling, bimbingan, konsultasi, mediasi, advokasi.'),
    ('cases.view', 'cases', 'Lihat Kasus BK', 'Melihat daftar kasus sesuai kewenangan peran.'),
    ('cases.report', 'cases', 'Laporkan Masalah', 'Membuat laporan awal masalah siswa ke Guru BK.'),
    ('cases.manage', 'cases', 'Kelola Kasus BK', 'Menangani identifikasi, tindakan, tindak lanjut, monitoring, home visit, dan rujukan.'),
    ('development.view', 'development', 'Lihat Pengembangan Siswa', 'Melihat data prestasi, beasiswa, bantuan pendidikan, karier, dan studi lanjut.'),
    ('development.manage', 'development', 'Kelola Pengembangan Siswa', 'Mengelola prestasi, beasiswa, karier, dan portofolio siswa.'),
    ('parents.view', 'parents', 'Lihat Komunikasi Orang Tua', 'Melihat riwayat panggilan, pertemuan, dan komunikasi orang tua.'),
    ('parents.manage', 'parents', 'Kelola Komunikasi Orang Tua', 'Mengatur panggilan, pertemuan, dan catatan komunikasi orang tua/wali.'),
    ('programs.view', 'programs', 'Lihat Program & Agenda BK', 'Melihat kalender, jadwal, dan program tahunan/semester BK.'),
    ('programs.manage', 'programs', 'Kelola Program & Agenda BK', 'Menyusun program BK, jadwal konseling, dan agenda kegiatan.'),
    ('reports.view', 'reports', 'Lihat Laporan & Analytics', 'Melihat statistik dan rekap laporan BK.'),
    ('reports.export', 'reports', 'Ekspor Laporan PDF/Excel', 'Mengunduh laporan resmi BK dalam format PDF dan Excel.'),
    ('ai_assistant.use', 'ai_assistant', 'Gunakan AI Assistant Guru BK', 'Menggunakan asisten AI pendamping Guru BK secara agregat/anonim.'),
    ('notifications.view', 'notifications', 'Lihat Notifikasi', 'Menerima dan membaca notifikasi sistem sesuai peran.'),
    ('users.manage', 'settings', 'Kelola Pengguna', 'Mengelola akun pengguna dan status aktif.'),
    ('roles.view', 'settings', 'Lihat Role & Permission', 'Melihat daftar role dan matriks hak akses sistem.'),
    ('roles.manage', 'settings', 'Kelola Role & Permission', 'Mengatur pemetaan izin role pada sistem.'),
    ('settings.manage', 'settings', 'Kelola Pengaturan Sistem', 'Mengatur template dokumen dan parameter sistem.'),
    ('audit.view', 'settings', 'Lihat Audit Log', 'Melihat riwayat log keamanan dan perubahan data sensitif.')
ON DUPLICATE KEY UPDATE
    module = VALUES(module),
    name = VALUES(name),
    description = VALUES(description);

-- SUPER_ADMIN: seluruh permission
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p
WHERE r.code = 'SUPER_ADMIN';

-- ADMIN_SEKOLAH
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'dashboard.view', 'master_data.view', 'master_data.manage',
    'students.view', 'students.manage', 'development.view',
    'reports.view', 'notifications.view', 'users.manage',
    'roles.view', 'settings.manage'
)
WHERE r.code = 'ADMIN_SEKOLAH';

-- KEPALA_SEKOLAH
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'dashboard.view', 'master_data.view', 'students.view',
    'assessments.view', 'services.view', 'cases.view',
    'development.view', 'parents.view', 'programs.view',
    'reports.view', 'reports.export', 'ai_assistant.use',
    'notifications.view', 'roles.view', 'audit.view'
)
WHERE r.code = 'KEPALA_SEKOLAH';

-- GURU_BK
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'dashboard.view', 'master_data.view', 'students.view', 'students.manage',
    'assessments.view', 'assessments.manage',
    'services.view', 'services.manage',
    'cases.view', 'cases.report', 'cases.manage',
    'development.view', 'development.manage',
    'parents.view', 'parents.manage',
    'programs.view', 'programs.manage',
    'reports.view', 'reports.export',
    'ai_assistant.use', 'notifications.view'
)
WHERE r.code = 'GURU_BK';

-- WALI_KELAS
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'dashboard.view', 'master_data.view', 'students.view',
    'assessments.view', 'services.view', 'cases.view', 'cases.report',
    'development.view', 'parents.view', 'programs.view',
    'reports.view', 'notifications.view'
)
WHERE r.code = 'WALI_KELAS';

-- GURU_MAPEL
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'dashboard.view', 'students.view', 'cases.report',
    'development.view', 'programs.view', 'notifications.view'
)
WHERE r.code = 'GURU_MAPEL';

-- SISWA
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'dashboard.view', 'assessments.view', 'services.view',
    'cases.report', 'development.view', 'programs.view', 'notifications.view'
)
WHERE r.code = 'SISWA';

-- ORANG_TUA
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'dashboard.view', 'assessments.view', 'services.view',
    'cases.view', 'development.view', 'parents.view',
    'programs.view', 'notifications.view'
)
WHERE r.code = 'ORANG_TUA';
