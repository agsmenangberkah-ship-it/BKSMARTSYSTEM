-- ============================================================================
-- Seeder 003: Granular Master Data Permissions (Milestone 02)
-- Hanya menambah permission baru yang belum ada pada Seeder 001 (tanpa duplikasi)
-- ============================================================================

INSERT INTO permissions (code, module, name, description) VALUES
    ('school.view', 'master_data', 'Lihat Profil Sekolah', 'Melihat informasi profil resmi sekolah.'),
    ('school.update', 'master_data', 'Ubah Profil Sekolah', 'Memperbarui data administratif profil sekolah.'),
    ('academic_year.view', 'master_data', 'Lihat Tahun Pelajaran', 'Melihat daftar tahun pelajaran dan semester.'),
    ('academic_year.manage', 'master_data', 'Kelola Tahun Pelajaran', 'Menambah, mengubah, dan mengaktifkan tahun pelajaran serta semester.'),
    ('teachers.view', 'master_data', 'Lihat Data Guru', 'Melihat master data guru dan penugasan wali kelas.'),
    ('teachers.manage', 'master_data', 'Kelola Data Guru', 'Menambah, mengubah, dan menonaktifkan data guru.'),
    ('students.create', 'students', 'Tambah Data Siswa', 'Menambahkan data siswa baru dan penempatan kelas awal.'),
    ('students.update', 'students', 'Ubah Data Siswa', 'Memperbarui identitas, kontak, dan histori kelas siswa.'),
    ('students.delete', 'students', 'Hapus Data Siswa', 'Menghapus secara lunak (soft delete) data siswa.'),
    ('classes.view', 'master_data', 'Lihat Kelas & Rombel', 'Melihat struktur kelas/rombel dan penugasan wali kelas.'),
    ('classes.manage', 'master_data', 'Kelola Kelas & Rombel', 'Menambah, mengubah, dan menetapkan wali kelas per tahun pelajaran.'),
    ('majors.view', 'master_data', 'Lihat Jurusan', 'Melihat struktur jurusan/kompetensi keahlian opsional.'),
    ('majors.manage', 'master_data', 'Kelola Jurusan', 'Menambah, mengubah, dan menonaktifkan jurusan/kompetensi keahlian.')
ON DUPLICATE KEY UPDATE
    module = VALUES(module),
    name = VALUES(name),
    description = VALUES(description);

-- SUPER_ADMIN: seluruh permission Master Data
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.code = 'SUPER_ADMIN';

-- ADMIN_SEKOLAH: penuh untuk seluruh Master Data
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN (
    'school.view', 'school.update',
    'academic_year.view', 'academic_year.manage',
    'teachers.view', 'teachers.manage',
    'students.view', 'students.create', 'students.update', 'students.delete',
    'parents.view', 'parents.manage',
    'classes.view', 'classes.manage',
    'majors.view', 'majors.manage'
)
WHERE r.code = 'ADMIN_SEKOLAH';

-- KEPALA_SEKOLAH: read-only seluruh Master Data
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN (
    'school.view', 'academic_year.view', 'teachers.view',
    'students.view', 'parents.view', 'classes.view', 'majors.view'
)
WHERE r.code = 'KEPALA_SEKOLAH';

-- GURU_BK: lihat seluruh Master Data + kelola Siswa & Orang Tua (tanpa hapus permanen/ubah sekolah)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN (
    'school.view', 'academic_year.view', 'teachers.view',
    'students.view', 'students.create', 'students.update',
    'parents.view', 'parents.manage',
    'classes.view', 'majors.view'
)
WHERE r.code = 'GURU_BK';

-- WALI_KELAS: lihat profil sekolah, TA, kelas, dan siswa/ortu kelas binaan (scoped di backend)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN (
    'school.view', 'academic_year.view', 'classes.view',
    'students.view', 'parents.view'
)
WHERE r.code = 'WALI_KELAS';

-- GURU_MAPEL: lihat profil sekolah, TA, kelas, dan daftar siswa ringkas
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN (
    'school.view', 'academic_year.view', 'classes.view', 'students.view'
)
WHERE r.code = 'GURU_MAPEL';

-- SISWA: lihat profil sekolah & data dirinya sendiri (scoped di backend)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN ('school.view', 'students.view')
WHERE r.code = 'SISWA';

-- ORANG_TUA: lihat profil sekolah, data anak yang terhubung, & data ortu sendiri (scoped di backend)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r
JOIN permissions p ON p.code IN ('school.view', 'students.view', 'parents.view')
WHERE r.code = 'ORANG_TUA';
