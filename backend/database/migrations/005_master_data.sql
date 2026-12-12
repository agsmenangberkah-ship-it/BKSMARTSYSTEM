-- ============================================================================
-- Migration 005: Master Data (Milestone 02)
-- Engine: InnoDB | Charset: utf8mb4 | Safe Additive Migration
-- Memperluas school_profile yang sudah ada (tanpa membuat tabel duplikat)
-- serta menambahkan tabel master Tahun Pelajaran, Semester, Jurusan, Kelas,
-- Guru, Penugasan Wali Kelas, Siswa, Histori Kelas Siswa, dan Orang Tua/Wali.
-- ============================================================================

-- 1. Perluas tabel school_profile dari Milestone 01
ALTER TABLE school_profile
    ADD COLUMN nss VARCHAR(30) NULL AFTER npsn,
    ADD COLUMN education_level ENUM('SD', 'SMP', 'SMA', 'SMK') NOT NULL DEFAULT 'SMP' AFTER school_name,
    ADD COLUMN village VARCHAR(100) NULL AFTER address,
    ADD COLUMN district VARCHAR(100) NULL AFTER village,
    ADD COLUMN regency VARCHAR(100) NULL AFTER district,
    ADD COLUMN province VARCHAR(100) NULL AFTER regency,
    ADD COLUMN postal_code VARCHAR(10) NULL AFTER province;

-- 2. Tahun Pelajaran
CREATE TABLE IF NOT EXISTS academic_years (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(20) NOT NULL,
    start_year SMALLINT UNSIGNED NOT NULL,
    end_year SMALLINT UNSIGNED NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_academic_years_name (name),
    KEY idx_academic_years_active (is_active),
    KEY idx_academic_years_years (start_year, end_year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Semester per Tahun Pelajaran (Ganjil / Genap)
CREATE TABLE IF NOT EXISTS semesters (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    academic_year_id BIGINT UNSIGNED NOT NULL,
    name ENUM('Ganjil', 'Genap') NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 0,
    start_date DATE NULL,
    end_date DATE NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_semesters_year_name (academic_year_id, name),
    KEY idx_semesters_active (is_active),
    CONSTRAINT fk_semesters_academic_year
        FOREIGN KEY (academic_year_id) REFERENCES academic_years (id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Jurusan / Kompetensi Keahlian (Opsional untuk SMP, siap untuk SMA/SMK)
CREATE TABLE IF NOT EXISTS majors (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(20) NOT NULL,
    name VARCHAR(120) NOT NULL,
    education_level ENUM('SD', 'SMP', 'SMA', 'SMK') NOT NULL DEFAULT 'SMK',
    description TEXT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at DATETIME NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_majors_code (code),
    KEY idx_majors_active (is_active),
    KEY idx_majors_deleted_at (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Kelas / Rombel (Fleksibel SD/SMP/SMA/SMK, rombel dinamis)
CREATE TABLE IF NOT EXISTS classes (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    education_level ENUM('SD', 'SMP', 'SMA', 'SMK') NOT NULL DEFAULT 'SMP',
    grade_level VARCHAR(10) NOT NULL,
    rombel VARCHAR(20) NOT NULL,
    name VARCHAR(60) NOT NULL,
    major_id BIGINT UNSIGNED NULL,
    capacity SMALLINT UNSIGNED NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at DATETIME NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_classes_name_level (education_level, name),
    KEY idx_classes_grade (grade_level),
    KEY idx_classes_major_id (major_id),
    KEY idx_classes_active (is_active),
    KEY idx_classes_deleted_at (deleted_at),
    CONSTRAINT fk_classes_major
        FOREIGN KEY (major_id) REFERENCES majors (id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Master Guru (Terpisah dari tabel users; opsional terkait via user_id)
CREATE TABLE IF NOT EXISTS teachers (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NULL,
    nip VARCHAR(30) NULL,
    nuptk VARCHAR(30) NULL,
    full_name VARCHAR(150) NOT NULL,
    front_title VARCHAR(30) NULL,
    back_title VARCHAR(50) NULL,
    gender ENUM('L', 'P') NOT NULL,
    birth_place VARCHAR(100) NULL,
    birth_date DATE NULL,
    phone VARCHAR(30) NULL,
    email VARCHAR(150) NULL,
    address TEXT NULL,
    employment_status ENUM('PNS', 'PPPK', 'GTY', 'GTT', 'Honorer') NOT NULL DEFAULT 'PNS',
    subject VARCHAR(120) NULL,
    school_role VARCHAR(80) NOT NULL DEFAULT 'Guru Mapel',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at DATETIME NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_teachers_user_id (user_id),
    UNIQUE KEY uq_teachers_nip (nip),
    UNIQUE KEY uq_teachers_nuptk (nuptk),
    KEY idx_teachers_name (full_name),
    KEY idx_teachers_subject (subject),
    KEY idx_teachers_active (is_active),
    KEY idx_teachers_deleted_at (deleted_at),
    CONSTRAINT fk_teachers_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Penugasan Wali Kelas per Tahun Pelajaran (Menjaga Histori)
CREATE TABLE IF NOT EXISTS class_teacher_assignments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    academic_year_id BIGINT UNSIGNED NOT NULL,
    class_id BIGINT UNSIGNED NOT NULL,
    teacher_id BIGINT UNSIGNED NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_cta_year_class (academic_year_id, class_id),
    KEY idx_cta_teacher (teacher_id),
    CONSTRAINT fk_cta_academic_year
        FOREIGN KEY (academic_year_id) REFERENCES academic_years (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_cta_class
        FOREIGN KEY (class_id) REFERENCES classes (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_cta_teacher
        FOREIGN KEY (teacher_id) REFERENCES teachers (id)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Master Siswa (Satu Sumber Data Siswa — tanpa catatan konseling rahasia)
CREATE TABLE IF NOT EXISTS students (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NULL,
    nis VARCHAR(30) NOT NULL,
    nisn VARCHAR(20) NULL,
    nik VARCHAR(20) NULL,
    full_name VARCHAR(150) NOT NULL,
    nickname VARCHAR(60) NULL,
    gender ENUM('L', 'P') NOT NULL,
    birth_place VARCHAR(100) NULL,
    birth_date DATE NULL,
    religion VARCHAR(40) NULL,
    photo_path VARCHAR(255) NULL,
    status ENUM('aktif', 'lulus', 'pindah', 'keluar', 'cuti') NOT NULL DEFAULT 'aktif',
    phone VARCHAR(30) NULL,
    email VARCHAR(150) NULL,
    address TEXT NULL,
    rt VARCHAR(10) NULL,
    rw VARCHAR(10) NULL,
    village VARCHAR(100) NULL,
    district VARCHAR(100) NULL,
    regency VARCHAR(100) NULL,
    province VARCHAR(100) NULL,
    postal_code VARCHAR(10) NULL,
    entry_year SMALLINT UNSIGNED NOT NULL,
    current_class_id BIGINT UNSIGNED NULL,
    exam_number VARCHAR(40) NULL,
    admin_notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at DATETIME NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_students_user_id (user_id),
    UNIQUE KEY uq_students_nis (nis),
    UNIQUE KEY uq_students_nisn (nisn),
    UNIQUE KEY uq_students_nik (nik),
    KEY idx_students_name (full_name),
    KEY idx_students_status (status),
    KEY idx_students_current_class (current_class_id),
    KEY idx_students_deleted_at (deleted_at),
    CONSTRAINT fk_students_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_students_current_class
        FOREIGN KEY (current_class_id) REFERENCES classes (id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Histori Penempatan Kelas Siswa per Tahun Pelajaran
CREATE TABLE IF NOT EXISTS student_class_histories (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    academic_year_id BIGINT UNSIGNED NOT NULL,
    class_id BIGINT UNSIGNED NOT NULL,
    homeroom_teacher_id BIGINT UNSIGNED NULL,
    status ENUM('aktif', 'naik_kelas', 'tinggal_kelas', 'pindah_kelas', 'lulus', 'keluar') NOT NULL DEFAULT 'aktif',
    start_date DATE NULL,
    end_date DATE NULL,
    notes VARCHAR(255) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_sch_student_year (student_id, academic_year_id),
    KEY idx_sch_class (class_id),
    KEY idx_sch_homeroom (homeroom_teacher_id),
    CONSTRAINT fk_sch_student
        FOREIGN KEY (student_id) REFERENCES students (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_sch_academic_year
        FOREIGN KEY (academic_year_id) REFERENCES academic_years (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_sch_class
        FOREIGN KEY (class_id) REFERENCES classes (id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_sch_homeroom_teacher
        FOREIGN KEY (homeroom_teacher_id) REFERENCES teachers (id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Master Orang Tua / Wali
CREATE TABLE IF NOT EXISTS parents (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NULL,
    full_name VARCHAR(150) NOT NULL,
    nik VARCHAR(20) NULL,
    gender ENUM('L', 'P') NOT NULL,
    birth_place VARCHAR(100) NULL,
    birth_date DATE NULL,
    occupation VARCHAR(100) NULL,
    education VARCHAR(60) NULL,
    phone VARCHAR(30) NULL,
    email VARCHAR(150) NULL,
    address TEXT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at DATETIME NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_parents_user_id (user_id),
    UNIQUE KEY uq_parents_nik (nik),
    KEY idx_parents_name (full_name),
    KEY idx_parents_phone (phone),
    KEY idx_parents_active (is_active),
    KEY idx_parents_deleted_at (deleted_at),
    CONSTRAINT fk_parents_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Relasi Many-to-Many Siswa <-> Orang Tua/Wali
CREATE TABLE IF NOT EXISTS student_parents (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    parent_id BIGINT UNSIGNED NOT NULL,
    relationship ENUM('Ayah', 'Ibu', 'Wali') NOT NULL,
    is_primary_contact TINYINT(1) NOT NULL DEFAULT 0,
    is_primary_guardian TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_student_parents_pair (student_id, parent_id),
    KEY idx_sp_parent (parent_id),
    CONSTRAINT fk_sp_student
        FOREIGN KEY (student_id) REFERENCES students (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_sp_parent
        FOREIGN KEY (parent_id) REFERENCES parents (id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
