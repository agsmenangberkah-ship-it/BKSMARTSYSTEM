-- ============================================================================
-- Seeder 004: Core BK Granular Permissions & Default Case Categories (Milestone 03)
-- Menegakkan kerahasiaan ketat catatan kasus & konseling:
--   - bk.case_notes.* & bk.counseling.* HANYA untuk SUPER_ADMIN dan GURU_BK.
--   - ADMIN_SEKOLAH, KEPALA_SEKOLAH, WALI_KELAS, GURU_MAPEL, SISWA, ORANG_TUA
--     TIDAK memiliki izin membaca isi catatan konseling atau catatan kasus sensitif.
-- ============================================================================

INSERT INTO permissions (code, module, name, description) VALUES
    ('bk.categories.view', 'core_bk', 'Lihat Kategori Masalah', 'Melihat daftar master kategori masalah Bimbingan dan Konseling.'),
    ('bk.categories.manage', 'core_bk', 'Kelola Kategori Masalah', 'Menambah, mengubah, dan menonaktifkan kategori masalah BK.'),
    ('bk.problem_reports.view', 'core_bk', 'Lihat Laporan Masalah', 'Melihat laporan masalah siswa sesuai cakupan peran.'),
    ('bk.problem_reports.create', 'core_bk', 'Buat Laporan Masalah', 'Mengirimkan laporan masalah siswa untuk ditinjau Guru BK.'),
    ('bk.problem_reports.update', 'core_bk', 'Tinjau & Ubah Laporan', 'Meninjau laporan masalah, mengubah status, dan mengonversi menjadi kasus BK.'),
    ('bk.cases.view', 'core_bk', 'Lihat Kasus BK', 'Melihat daftar dan ringkasan kasus BK sesuai cakupan dan tingkat privasi peran.'),
    ('bk.cases.create', 'core_bk', 'Buat Kasus BK', 'Membuka kasus BK baru secara langsung atau dari laporan masalah.'),
    ('bk.cases.update', 'core_bk', 'Kelola & Selesaikan Kasus', 'Memperbarui identifikasi, status, penyelesaian, dan rujukan dasar kasus BK.'),
    ('bk.case_notes.view', 'core_bk', 'Lihat Catatan Kasus (Sensitif)', 'Melihat catatan internal kasus BK yang bersifat rahasia.'),
    ('bk.case_notes.create', 'core_bk', 'Tambah Catatan Kasus', 'Menambahkan catatan identifikasi, observasi, intervensi, atau evaluasi kasus.'),
    ('bk.case_notes.update', 'core_bk', 'Ubah Catatan Kasus', 'Memperbarui catatan kasus BK.'),
    ('bk.case_notes.delete', 'core_bk', 'Hapus Catatan Kasus', 'Menghapus secara lunak catatan kasus BK.'),
    ('bk.counseling.view', 'core_bk', 'Lihat Konseling (Sensitif)', 'Melihat sesi dan catatan konseling individu maupun kelompok.'),
    ('bk.counseling.create', 'core_bk', 'Catat Sesi Konseling', 'Mencatat sesi konseling individu atau kelompok baru beserta peserta.'),
    ('bk.counseling.update', 'core_bk', 'Ubah Sesi Konseling', 'Memperbarui catatan konseling dan mengelola daftar peserta konseling kelompok.'),
    ('bk.counseling.delete', 'core_bk', 'Hapus Sesi Konseling', 'Menghapus secara lunak sesi konseling.'),
    ('bk.services.view', 'core_bk', 'Lihat Layanan BK', 'Melihat jadwal dan dokumentasi layanan BK sesuai cakupan peran.'),
    ('bk.services.create', 'core_bk', 'Buat Layanan BK', 'Mencatat pelaksanaan layanan BK individu, kelompok, maupun klasikal.'),
    ('bk.services.update', 'core_bk', 'Ubah Layanan BK', 'Memperbarui data layanan BK dan peserta layanan.'),
    ('bk.follow_ups.view', 'core_bk', 'Lihat Tindak Lanjut', 'Melihat daftar rencana dan status tindak lanjut penanganan.'),
    ('bk.follow_ups.create', 'core_bk', 'Buat Tindak Lanjut', 'Membuat rencana tindak lanjut beserta penanggung jawab dan tenggat.'),
    ('bk.follow_ups.update', 'core_bk', 'Perbarui Tindak Lanjut', 'Memperbarui progres dan penyelesaian tindak lanjut.'),
    ('bk.monitoring.view', 'core_bk', 'Lihat Monitoring', 'Melihat catatan perkembangan dan jadwal monitoring kasus.'),
    ('bk.monitoring.create', 'core_bk', 'Buat Monitoring', 'Mencatat hasil monitoring berkala kasus BK.'),
    ('bk.monitoring.update', 'core_bk', 'Perbarui Monitoring', 'Memperbarui data hasil monitoring perkembangan kasus.')
ON DUPLICATE KEY UPDATE
    module = VALUES(module),
    name = VALUES(name),
    description = VALUES(description);

-- Default Master Kategori Masalah BK (tidak hardcoded di UI)
INSERT INTO bk_case_categories (code, name, description, is_active, sort_order) VALUES
    ('PRIBADI', 'Pribadi', 'Permasalahan pengembangan diri, kepercayaan diri, emosi, dan penyesuaian pribadi siswa.', 1, 10),
    ('SOSIAL', 'Sosial', 'Permasalahan interaksi sosial, komunikasi, dan adaptasi lingkungan sekolah.', 1, 20),
    ('BELAJAR', 'Belajar', 'Kesulitan belajar, motivasi akademik, manajemen waktu, dan kebiasaan belajar.', 1, 30),
    ('KARIER', 'Karier', 'Eksplorasi minat, bakat, dan perencanaan pendidikan lanjutan dasar.', 1, 40),
    ('KELUARGA', 'Keluarga', 'Dinamika lingkungan keluarga yang memengaruhi perkembangan belajar dan psikososial siswa.', 1, 50),
    ('KEHADIRAN', 'Kehadiran', 'Ketidakhadiran tanpa keterangan, keterlambatan berulang, dan kedisiplinan presensi.', 1, 60),
    ('DISIPLIN', 'Disiplin', 'Kepatuhan terhadap tata tertib sekolah dan tanggung jawab perilaku.', 1, 70),
    ('PERILAKU', 'Perilaku', 'Perubahan perilaku siswa yang memerlukan pendampingan dan pembinaan intensif.', 1, 80),
    ('PERUNDUNGAN', 'Perundungan', 'Indikasi atau laporan perundungan (bullying) verbal, fisik, sosial, maupun digital.', 1, 90),
    ('RELASI_TEMAN', 'Relasi Teman Sebaya', 'Konflik pertemanan, isolasi sosial, atau dinamika pergaulan sebaya.', 1, 100),
    ('LAINNYA', 'Lainnya', 'Kategori permasalahan lain yang belum tercakup pada klasifikasi utama.', 1, 110)
ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    description = VALUES(description),
    sort_order = VALUES(sort_order);

-- SUPER_ADMIN: seluruh permission Core BK
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.code = 'SUPER_ADMIN' AND p.module = 'core_bk';

-- GURU_BK: akses penuh operasional Core BK termasuk catatan kasus & konseling sensitif
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.module = 'core_bk'
WHERE r.code = 'GURU_BK';

-- ADMIN_SEKOLAH: kelola kategori & pantau ringkasan administratif (TANPA catatan kasus & TANPA konseling)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN (
    'bk.categories.view', 'bk.categories.manage',
    'bk.problem_reports.view',
    'bk.cases.view',
    'bk.services.view',
    'bk.follow_ups.view',
    'bk.monitoring.view'
)
WHERE r.code = 'ADMIN_SEKOLAH';

-- KEPALA_SEKOLAH: read-only ringkasan & statistik (TANPA catatan kasus & TANPA konseling)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN (
    'bk.categories.view',
    'bk.problem_reports.view',
    'bk.problem_reports.create',
    'bk.cases.view',
    'bk.services.view',
    'bk.follow_ups.view',
    'bk.monitoring.view'
)
WHERE r.code = 'KEPALA_SEKOLAH';

-- WALI_KELAS: kirim laporan & lihat ringkasan siswa kelas binaannya saja (TANPA catatan kasus & TANPA konseling)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN (
    'bk.categories.view',
    'bk.problem_reports.view',
    'bk.problem_reports.create',
    'bk.cases.view',
    'bk.services.view',
    'bk.follow_ups.view',
    'bk.monitoring.view'
)
WHERE r.code = 'WALI_KELAS';

-- GURU_MAPEL: kirim laporan masalah & pantau laporan yang ia kirim sendiri (TANPA kasus, catatan, konseling)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN (
    'bk.categories.view',
    'bk.problem_reports.view',
    'bk.problem_reports.create'
)
WHERE r.code = 'GURU_MAPEL';

-- SISWA: kirim laporan/permohonan sendiri & lihat status ringkas dirinya sendiri (TANPA catatan kasus & TANPA konseling)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN (
    'bk.categories.view',
    'bk.problem_reports.view',
    'bk.problem_reports.create',
    'bk.cases.view',
    'bk.services.view'
)
WHERE r.code = 'SISWA';

-- ORANG_TUA: kirim laporan untuk anaknya & lihat status ringkas anaknya saja (TANPA catatan kasus & TANPA konseling)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN (
    'bk.categories.view',
    'bk.problem_reports.view',
    'bk.problem_reports.create',
    'bk.cases.view',
    'bk.services.view'
)
WHERE r.code = 'ORANG_TUA';
