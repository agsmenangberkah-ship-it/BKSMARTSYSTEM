-- ============================================================================
-- Migration 006: Core BK (Milestone 03)
-- Mencakup:
--   1. bk_case_categories (Master Kategori Masalah BK)
--   2. bk_problem_reports (Laporan Masalah Siswa)
--   3. bk_cases (Manajemen Kasus BK + Penyelesaian & Rujukan Dasar)
--   4. bk_case_notes (Catatan Kasus — Data Sensitif)
--   5. counseling_sessions (Konseling Individu & Kelompok — Data Sensitif)
--   6. counseling_participants (Pivot Peserta Konseling Kelompok)
--   7. bk_services (Layanan BK Terpisah dari Konseling)
--   8. service_participants (Pivot Peserta Layanan Kelompok/Klasikal)
--   9. follow_ups (Tindak Lanjut dengan Tracking Jatuh Tempo)
--  10. monitoring (Monitoring Perkembangan Kasus)
-- Seluruh modul merujuk langsung ke Single Source of Truth `students(id)`.
-- ============================================================================

CREATE TABLE IF NOT EXISTS bk_case_categories (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description TEXT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    sort_order INT UNSIGNED NOT NULL DEFAULT 100,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    UNIQUE KEY uq_bk_case_categories_code (code),
    INDEX idx_bk_case_categories_active (is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bk_problem_reports (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    report_number VARCHAR(40) NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    reporter_user_id BIGINT UNSIGNED NULL,
    reporter_type ENUM(
        'GURU_BK',
        'WALI_KELAS',
        'GURU_MAPEL',
        'SISWA',
        'ORANG_TUA',
        'KEPALA_SEKOLAH',
        'TENAGA_KEPENDIDIKAN',
        'OBSERVASI',
        'LAINNYA'
    ) NOT NULL DEFAULT 'GURU_BK',
    reporter_name VARCHAR(150) NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    report_date DATE NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    urgency ENUM('RENDAH', 'SEDANG', 'TINGGI', 'DARURAT') NOT NULL DEFAULT 'SEDANG',
    status ENUM(
        'BARU',
        'DITINJAU',
        'DITINDAKLANJUTI',
        'DIUBAH_MENJADI_KASUS',
        'DITUTUP'
    ) NOT NULL DEFAULT 'BARU',
    reviewed_by BIGINT UNSIGNED NULL,
    reviewed_at DATETIME NULL DEFAULT NULL,
    review_notes TEXT NULL,
    converted_case_id BIGINT UNSIGNED NULL DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    UNIQUE KEY uq_bk_problem_reports_number (report_number),
    INDEX idx_bk_problem_reports_student (student_id, report_date),
    INDEX idx_bk_problem_reports_status (status, urgency),
    INDEX idx_bk_problem_reports_reporter (reporter_user_id),
    CONSTRAINT fk_bk_problem_reports_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bk_problem_reports_reporter FOREIGN KEY (reporter_user_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_bk_problem_reports_category FOREIGN KEY (category_id) REFERENCES bk_case_categories(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bk_problem_reports_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bk_cases (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    case_number VARCHAR(40) NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    problem_report_id BIGINT UNSIGNED NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(200) NOT NULL,
    initial_description TEXT NOT NULL,
    identification TEXT NULL,
    initial_assessment TEXT NULL,
    priority ENUM('RENDAH', 'SEDANG', 'TINGGI', 'DARURAT') NOT NULL DEFAULT 'SEDANG',
    status ENUM(
        'OPEN',
        'IDENTIFICATION',
        'IN_PROGRESS',
        'FOLLOW_UP',
        'MONITORING',
        'RESOLVED',
        'REFERRED',
        'CLOSED'
    ) NOT NULL DEFAULT 'OPEN',
    assigned_counselor_id BIGINT UNSIGNED NULL,
    opened_at DATETIME NOT NULL,
    closed_at DATETIME NULL DEFAULT NULL,
    resolution_result TEXT NULL,
    resolution_evaluation TEXT NULL,
    resolution_recommendation TEXT NULL,
    referral_reason TEXT NULL,
    referred_at DATETIME NULL DEFAULT NULL,
    created_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    UNIQUE KEY uq_bk_cases_number (case_number),
    INDEX idx_bk_cases_student (student_id, status),
    INDEX idx_bk_cases_status_priority (status, priority),
    INDEX idx_bk_cases_category (category_id),
    INDEX idx_bk_cases_counselor (assigned_counselor_id),
    INDEX idx_bk_cases_opened_at (opened_at),
    CONSTRAINT fk_bk_cases_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bk_cases_report FOREIGN KEY (problem_report_id) REFERENCES bk_problem_reports(id) ON DELETE SET NULL,
    CONSTRAINT fk_bk_cases_category FOREIGN KEY (category_id) REFERENCES bk_case_categories(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bk_cases_counselor FOREIGN KEY (assigned_counselor_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_bk_cases_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bk_case_notes (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    case_id BIGINT UNSIGNED NOT NULL,
    author_id BIGINT UNSIGNED NOT NULL,
    note_type ENUM(
        'IDENTIFIKASI',
        'OBSERVASI',
        'INTERVENSI',
        'KONSELING',
        'KOMUNIKASI',
        'EVALUASI',
        'LAINNYA'
    ) NOT NULL DEFAULT 'OBSERVASI',
    note_content TEXT NOT NULL,
    is_confidential TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    INDEX idx_bk_case_notes_case (case_id, created_at),
    INDEX idx_bk_case_notes_author (author_id),
    CONSTRAINT fk_bk_case_notes_case FOREIGN KEY (case_id) REFERENCES bk_cases(id) ON DELETE CASCADE,
    CONSTRAINT fk_bk_case_notes_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS counseling_sessions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    session_number VARCHAR(40) NOT NULL,
    case_id BIGINT UNSIGNED NULL,
    session_type ENUM('INDIVIDU', 'KELOMPOK') NOT NULL DEFAULT 'INDIVIDU',
    student_id BIGINT UNSIGNED NULL,
    counselor_id BIGINT UNSIGNED NOT NULL,
    session_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NULL DEFAULT NULL,
    location VARCHAR(150) NULL,
    topic VARCHAR(200) NOT NULL,
    process_summary TEXT NOT NULL,
    result_summary TEXT NULL,
    follow_up_plan TEXT NULL,
    confidentiality_level ENUM('INTERNAL_BK', 'RESTRICTED') NOT NULL DEFAULT 'INTERNAL_BK',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    UNIQUE KEY uq_counseling_sessions_number (session_number),
    INDEX idx_counseling_sessions_case (case_id),
    INDEX idx_counseling_sessions_student (student_id, session_date),
    INDEX idx_counseling_sessions_type_date (session_type, session_date),
    INDEX idx_counseling_sessions_counselor (counselor_id),
    CONSTRAINT fk_counseling_sessions_case FOREIGN KEY (case_id) REFERENCES bk_cases(id) ON DELETE SET NULL,
    CONSTRAINT fk_counseling_sessions_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT,
    CONSTRAINT fk_counseling_sessions_counselor FOREIGN KEY (counselor_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS counseling_participants (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    counseling_session_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    attendance_status ENUM('HADIR', 'IZIN', 'TIDAK_HADIR') NOT NULL DEFAULT 'HADIR',
    participant_note TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_counseling_participant (counseling_session_id, student_id),
    INDEX idx_counseling_participants_student (student_id),
    CONSTRAINT fk_counseling_participants_session FOREIGN KEY (counseling_session_id) REFERENCES counseling_sessions(id) ON DELETE CASCADE,
    CONSTRAINT fk_counseling_participants_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bk_services (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    service_number VARCHAR(40) NOT NULL,
    service_type ENUM(
        'KONSELING_INDIVIDU',
        'KONSELING_KELOMPOK',
        'BIMBINGAN_INDIVIDU',
        'BIMBINGAN_KELOMPOK',
        'BIMBINGAN_KLASIKAL',
        'KONSULTASI',
        'MEDIASI',
        'ADVOKASI',
        'ORIENTASI',
        'INFORMASI'
    ) NOT NULL,
    case_id BIGINT UNSIGNED NULL,
    class_id BIGINT UNSIGNED NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    service_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NULL DEFAULT NULL,
    location VARCHAR(150) NULL,
    counselor_id BIGINT UNSIGNED NOT NULL,
    result_summary TEXT NULL,
    follow_up_plan TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    UNIQUE KEY uq_bk_services_number (service_number),
    INDEX idx_bk_services_type_date (service_type, service_date),
    INDEX idx_bk_services_case (case_id),
    INDEX idx_bk_services_class (class_id),
    INDEX idx_bk_services_counselor (counselor_id),
    CONSTRAINT fk_bk_services_case FOREIGN KEY (case_id) REFERENCES bk_cases(id) ON DELETE SET NULL,
    CONSTRAINT fk_bk_services_class FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL,
    CONSTRAINT fk_bk_services_counselor FOREIGN KEY (counselor_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS service_participants (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    service_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    attendance_status ENUM('HADIR', 'IZIN', 'TIDAK_HADIR') NOT NULL DEFAULT 'HADIR',
    notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_service_participant (service_id, student_id),
    INDEX idx_service_participants_student (student_id),
    CONSTRAINT fk_service_participants_service FOREIGN KEY (service_id) REFERENCES bk_services(id) ON DELETE CASCADE,
    CONSTRAINT fk_service_participants_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS follow_ups (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    case_id BIGINT UNSIGNED NULL,
    source_type ENUM('CASE', 'COUNSELING', 'SERVICE') NOT NULL DEFAULT 'CASE',
    source_id BIGINT UNSIGNED NULL,
    student_id BIGINT UNSIGNED NULL,
    action_plan TEXT NOT NULL,
    responsible_user_id BIGINT UNSIGNED NOT NULL,
    due_date DATE NOT NULL,
    status ENUM('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE', 'CANCELLED') NOT NULL DEFAULT 'PLANNED',
    completion_notes TEXT NULL,
    completed_at DATETIME NULL DEFAULT NULL,
    created_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    INDEX idx_follow_ups_case (case_id),
    INDEX idx_follow_ups_due_status (due_date, status),
    INDEX idx_follow_ups_responsible (responsible_user_id),
    INDEX idx_follow_ups_student (student_id),
    CONSTRAINT fk_follow_ups_case FOREIGN KEY (case_id) REFERENCES bk_cases(id) ON DELETE SET NULL,
    CONSTRAINT fk_follow_ups_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL,
    CONSTRAINT fk_follow_ups_responsible FOREIGN KEY (responsible_user_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT fk_follow_ups_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS monitoring (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    case_id BIGINT UNSIGNED NOT NULL,
    follow_up_id BIGINT UNSIGNED NULL,
    monitoring_date DATE NOT NULL,
    status_progress ENUM(
        'BELUM_ADA_PERUBAHAN',
        'MULAI_BERKEMBANG',
        'BERKEMBANG',
        'SIGNIFIKAN',
        'PERLU_PENANGANAN_LANJUT'
    ) NOT NULL DEFAULT 'BELUM_ADA_PERUBAHAN',
    progress_summary TEXT NOT NULL,
    observed_change TEXT NULL,
    recommendation TEXT NULL,
    next_monitoring_date DATE NULL DEFAULT NULL,
    created_by BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    INDEX idx_monitoring_case_date (case_id, monitoring_date),
    INDEX idx_monitoring_next_date (next_monitoring_date),
    INDEX idx_monitoring_followup (follow_up_id),
    CONSTRAINT fk_monitoring_case FOREIGN KEY (case_id) REFERENCES bk_cases(id) ON DELETE CASCADE,
    CONSTRAINT fk_monitoring_followup FOREIGN KEY (follow_up_id) REFERENCES follow_ups(id) ON DELETE SET NULL,
    CONSTRAINT fk_monitoring_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
