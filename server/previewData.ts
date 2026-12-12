/**
 * Mirror 1:1 dengan SQL Seeder:
 * - backend/database/seeders/001_seed_roles_permissions.sql
 * - backend/database/seeders/002_seed_school_profile.sql
 * - backend/database/seeders/003_seed_master_data_permissions.sql
 * Digunakan HANYA oleh Preview Dev API Server di lingkungan development/AI Studio.
 */

import type {
  AcademicYearEntity,
  ClassTeacherAssignmentEntity,
  EducationLevel,
  SemesterEntity,
  StudentParentLinkEntity,
  StudentStatus,
} from './masterDataLogic';
import type { CoreBkState } from './coreBkLogic';

export interface PreviewRole {
  id: number;
  code: string;
  name: string;
  description: string;
  is_system: boolean;
  permissions: string[];
}

export interface PreviewPermission {
  id: number;
  code: string;
  module: string;
  name: string;
  description: string;
}

export interface PreviewUser {
  id: number;
  role_id: number;
  username: string;
  email: string;
  full_name: string;
  password_hash: string | null;
  is_active: boolean;
  failed_login_attempts: number;
  locked_until: number | null;
  last_login_at: string | null;
}

export interface PreviewSchoolProfile {
  id: number;
  school_name: string;
  education_level: EducationLevel;
  npsn: string | null;
  nss: string | null;
  address: string | null;
  village: string | null;
  district: string | null;
  regency: string | null;
  province: string | null;
  postal_code: string | null;
  phone: string | null;
  email: string | null;
  website: string;
  principal_name: string | null;
  principal_nip: string | null;
  logo_path: string;
  updated_at: string;
}

export interface PreviewMajor {
  id: number;
  code: string;
  name: string;
  education_level: EducationLevel;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PreviewClass {
  id: number;
  education_level: EducationLevel;
  grade_level: string;
  rombel: string;
  name: string;
  major_id: number | null;
  capacity: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PreviewTeacher {
  id: number;
  user_id: number | null;
  nip: string | null;
  nuptk: string | null;
  full_name: string;
  front_title: string | null;
  back_title: string | null;
  gender: 'L' | 'P';
  birth_place: string | null;
  birth_date: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  employment_status: string;
  subject: string | null;
  school_role: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PreviewStudent {
  id: number;
  user_id: number | null;
  nis: string;
  nisn: string | null;
  nik: string | null;
  full_name: string;
  nickname: string | null;
  gender: 'L' | 'P';
  birth_place: string | null;
  birth_date: string | null;
  religion: string | null;
  status: StudentStatus;
  phone: string | null;
  email: string | null;
  address: string | null;
  rt: string | null;
  rw: string | null;
  village: string | null;
  district: string | null;
  regency: string | null;
  province: string | null;
  postal_code: string | null;
  entry_year: number;
  current_class_id: number | null;
  exam_number: string | null;
  photo_path: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PreviewStudentClassHistory {
  id: number;
  student_id: number;
  academic_year_id: number;
  class_id: number;
  homeroom_teacher_id: number | null;
  status: 'aktif' | 'naik_kelas' | 'tinggal_kelas' | 'lulus' | 'pindah_kelas';
  start_date: string | null;
  end_date: string | null;
  notes: string | null;
}

export interface PreviewParent {
  id: number;
  user_id: number | null;
  full_name: string;
  nik: string | null;
  gender: 'L' | 'P';
  birth_place: string | null;
  birth_date: string | null;
  occupation: string | null;
  education: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PreviewMasterDataState {
  schoolProfile: PreviewSchoolProfile;
  academicYears: AcademicYearEntity[];
  semesters: SemesterEntity[];
  majors: PreviewMajor[];
  classes: PreviewClass[];
  teachers: PreviewTeacher[];
  classTeacherAssignments: ClassTeacherAssignmentEntity[];
  students: PreviewStudent[];
  studentClassHistories: PreviewStudentClassHistory[];
  parents: PreviewParent[];
  studentParents: StudentParentLinkEntity[];
}

export const PREVIEW_BRANDING = {
  app_name: 'BK SMART',
  app_subtitle: 'Sistem Digital Bimbingan & Konseling',
  school_name: 'SMPN 1 Tanjungsari Sumedang',
  website: 'https://www.smpn1tjssmd.sch.id/',
  logo_path: '/assets/branding/logo-smpn1-tanjungsari.png',
  active_academic_year: '2026/2027',
  active_semester: 'Ganjil',
};

export const PREVIEW_PERMISSIONS: PreviewPermission[] = [
  // Milestone 01 — Foundation (27 permissions)
  { id: 1, code: 'dashboard.view', module: 'dashboard', name: 'Lihat Dashboard', description: 'Mengakses halaman ringkasan dashboard sesuai peran.' },
  { id: 2, code: 'master_data.view', module: 'master_data', name: 'Lihat Master Data', description: 'Melihat data profil sekolah, tahun pelajaran, guru, siswa, dan kelas.' },
  { id: 3, code: 'master_data.manage', module: 'master_data', name: 'Kelola Master Data', description: 'Menambah, mengubah, dan mengelola master data sekolah.' },
  { id: 4, code: 'students.view', module: 'students', name: 'Lihat Profil Siswa', description: 'Melihat profil dan riwayat perkembangan siswa sesuai ruang lingkup.' },
  { id: 5, code: 'students.manage', module: 'students', name: 'Kelola Data Siswa', description: 'Mengubah data siswa dan keterkaitan orang tua/wali.' },
  { id: 6, code: 'assessments.view', module: 'assessments', name: 'Lihat Asesmen', description: 'Melihat instrumen dan hasil asesmen sesuai peran.' },
  { id: 7, code: 'assessments.manage', module: 'assessments', name: 'Kelola Asesmen', description: 'Membuat instrumen, mengelola asesmen, dan menetapkan skoring.' },
  { id: 8, code: 'services.view', module: 'services', name: 'Lihat Layanan BK', description: 'Melihat jadwal dan rekap layanan Bimbingan & Konseling.' },
  { id: 9, code: 'services.manage', module: 'services', name: 'Kelola Layanan BK', description: 'Melaksanakan dan mencatat layanan konseling, bimbingan, konsultasi, mediasi, advokasi.' },
  { id: 10, code: 'cases.view', module: 'cases', name: 'Lihat Kasus BK', description: 'Melihat daftar kasus sesuai kewenangan peran.' },
  { id: 11, code: 'cases.report', module: 'cases', name: 'Laporkan Masalah', description: 'Membuat laporan awal masalah siswa ke Guru BK.' },
  { id: 12, code: 'cases.manage', module: 'cases', name: 'Kelola Kasus BK', description: 'Menangani identifikasi, tindakan, tindak lanjut, monitoring, home visit, dan rujukan.' },
  { id: 13, code: 'development.view', module: 'development', name: 'Lihat Pengembangan Siswa', description: 'Melihat data prestasi, beasiswa, bantuan pendidikan, karier, dan studi lanjut.' },
  { id: 14, code: 'development.manage', module: 'development', name: 'Kelola Pengembangan Siswa', description: 'Mengelola prestasi, beasiswa, karier, dan portofolio siswa.' },
  { id: 15, code: 'parents.view', module: 'parents', name: 'Lihat Data & Komunikasi Orang Tua', description: 'Melihat data orang tua/wali serta riwayat komunikasi sesuai peran.' },
  { id: 16, code: 'parents.manage', module: 'parents', name: 'Kelola Data & Komunikasi Orang Tua', description: 'Mengelola data orang tua/wali, relasi siswa, dan komunikasi BK.' },
  { id: 17, code: 'programs.view', module: 'programs', name: 'Lihat Program & Agenda BK', description: 'Melihat kalender, jadwal, dan program tahunan/semester BK.' },
  { id: 18, code: 'programs.manage', module: 'programs', name: 'Kelola Program & Agenda BK', description: 'Menyusun program BK, jadwal konseling, dan agenda kegiatan.' },
  { id: 19, code: 'reports.view', module: 'reports', name: 'Lihat Laporan & Analytics', description: 'Melihat statistik dan rekap laporan BK.' },
  { id: 20, code: 'reports.export', module: 'reports', name: 'Ekspor Laporan PDF/Excel', description: 'Mengunduh laporan resmi BK dalam format PDF dan Excel.' },
  { id: 21, code: 'ai_assistant.use', module: 'ai_assistant', name: 'Gunakan AI Assistant Guru BK', description: 'Menggunakan asisten AI pendamping Guru BK secara agregat/anonim.' },
  { id: 22, code: 'notifications.view', module: 'notifications', name: 'Lihat Notifikasi', description: 'Menerima dan membaca notifikasi sistem sesuai peran.' },
  { id: 23, code: 'users.manage', module: 'settings', name: 'Kelola Pengguna', description: 'Mengelola akun pengguna dan status aktif.' },
  { id: 24, code: 'roles.view', module: 'settings', name: 'Lihat Role & Permission', description: 'Melihat daftar role dan matriks hak akses sistem.' },
  { id: 25, code: 'roles.manage', module: 'settings', name: 'Kelola Role & Permission', description: 'Mengatur pemetaan izin role pada sistem.' },
  { id: 26, code: 'settings.manage', module: 'settings', name: 'Kelola Pengaturan Sistem', description: 'Mengatur template dokumen dan parameter sistem.' },
  { id: 27, code: 'audit.view', module: 'settings', name: 'Lihat Audit Log', description: 'Melihat riwayat log keamanan dan perubahan data sensitif.' },

  // Milestone 02 — Granular Master Data (13 permissions, sinkron Seeder 003)
  { id: 28, code: 'school.view', module: 'master_data', name: 'Lihat Profil Sekolah', description: 'Melihat informasi profil resmi sekolah.' },
  { id: 29, code: 'school.update', module: 'master_data', name: 'Ubah Profil Sekolah', description: 'Memperbarui data administratif profil sekolah.' },
  { id: 30, code: 'academic_year.view', module: 'master_data', name: 'Lihat Tahun Pelajaran', description: 'Melihat daftar tahun pelajaran dan semester.' },
  { id: 31, code: 'academic_year.manage', module: 'master_data', name: 'Kelola Tahun Pelajaran', description: 'Menambah, mengubah, dan mengaktifkan tahun pelajaran serta semester.' },
  { id: 32, code: 'teachers.view', module: 'master_data', name: 'Lihat Data Guru', description: 'Melihat master data guru dan penugasan wali kelas.' },
  { id: 33, code: 'teachers.manage', module: 'master_data', name: 'Kelola Data Guru', description: 'Menambah, mengubah, dan menonaktifkan data guru.' },
  { id: 34, code: 'students.create', module: 'students', name: 'Tambah Data Siswa', description: 'Menambahkan data siswa baru dan penempatan kelas awal.' },
  { id: 35, code: 'students.update', module: 'students', name: 'Ubah Data Siswa', description: 'Memperbarui identitas, kontak, dan histori kelas siswa.' },
  { id: 36, code: 'students.delete', module: 'students', name: 'Hapus Data Siswa', description: 'Menghapus secara lunak (soft delete) data siswa.' },
  { id: 37, code: 'classes.view', module: 'master_data', name: 'Lihat Kelas & Rombel', description: 'Melihat struktur kelas/rombel dan penugasan wali kelas.' },
  { id: 38, code: 'classes.manage', module: 'master_data', name: 'Kelola Kelas & Rombel', description: 'Menambah, mengubah, dan menetapkan wali kelas per tahun pelajaran.' },
  { id: 39, code: 'majors.view', module: 'master_data', name: 'Lihat Jurusan', description: 'Melihat struktur jurusan/kompetensi keahlian opsional.' },
  { id: 40, code: 'majors.manage', module: 'master_data', name: 'Kelola Jurusan', description: 'Menambah, mengubah, dan menonaktifkan jurusan/kompetensi keahlian.' },

  // Milestone 03 — Granular Core BK (25 permissions, sinkron Seeder 004)
  { id: 41, code: 'bk.categories.view', module: 'core_bk', name: 'Lihat Kategori Masalah', description: 'Melihat daftar master kategori masalah Bimbingan dan Konseling.' },
  { id: 42, code: 'bk.categories.manage', module: 'core_bk', name: 'Kelola Kategori Masalah', description: 'Menambah, mengubah, dan menonaktifkan kategori masalah BK.' },
  { id: 43, code: 'bk.problem_reports.view', module: 'core_bk', name: 'Lihat Laporan Masalah', description: 'Melihat laporan masalah siswa sesuai cakupan peran.' },
  { id: 44, code: 'bk.problem_reports.create', module: 'core_bk', name: 'Buat Laporan Masalah', description: 'Mengirimkan laporan masalah siswa untuk ditinjau Guru BK.' },
  { id: 45, code: 'bk.problem_reports.update', module: 'core_bk', name: 'Tinjau & Ubah Laporan', description: 'Meninjau laporan masalah, mengubah status, dan mengonversi menjadi kasus BK.' },
  { id: 46, code: 'bk.cases.view', module: 'core_bk', name: 'Lihat Kasus BK', description: 'Melihat daftar dan ringkasan kasus BK sesuai cakupan dan tingkat privasi peran.' },
  { id: 47, code: 'bk.cases.create', module: 'core_bk', name: 'Buat Kasus BK', description: 'Membuka kasus BK baru secara langsung atau dari laporan masalah.' },
  { id: 48, code: 'bk.cases.update', module: 'core_bk', name: 'Kelola & Selesaikan Kasus', description: 'Memperbarui identifikasi, status, penyelesaian, dan rujukan dasar kasus BK.' },
  { id: 49, code: 'bk.case_notes.view', module: 'core_bk', name: 'Lihat Catatan Kasus (Sensitif)', description: 'Melihat catatan internal kasus BK yang bersifat rahasia.' },
  { id: 50, code: 'bk.case_notes.create', module: 'core_bk', name: 'Tambah Catatan Kasus', description: 'Menambahkan catatan identifikasi, observasi, intervensi, atau evaluasi kasus.' },
  { id: 51, code: 'bk.case_notes.update', module: 'core_bk', name: 'Ubah Catatan Kasus', description: 'Memperbarui catatan kasus BK.' },
  { id: 52, code: 'bk.case_notes.delete', module: 'core_bk', name: 'Hapus Catatan Kasus', description: 'Menghapus secara lunak catatan kasus BK.' },
  { id: 53, code: 'bk.counseling.view', module: 'core_bk', name: 'Lihat Konseling (Sensitif)', description: 'Melihat sesi dan catatan konseling individu maupun kelompok.' },
  { id: 54, code: 'bk.counseling.create', module: 'core_bk', name: 'Catat Sesi Konseling', description: 'Mencatat sesi konseling individu atau kelompok baru beserta peserta.' },
  { id: 55, code: 'bk.counseling.update', module: 'core_bk', name: 'Ubah Sesi Konseling', description: 'Memperbarui catatan konseling dan mengelola daftar peserta konseling kelompok.' },
  { id: 56, code: 'bk.counseling.delete', module: 'core_bk', name: 'Hapus Sesi Konseling', description: 'Menghapus secara lunak sesi konseling.' },
  { id: 57, code: 'bk.services.view', module: 'core_bk', name: 'Lihat Layanan BK', description: 'Melihat jadwal dan dokumentasi layanan BK sesuai cakupan peran.' },
  { id: 58, code: 'bk.services.create', module: 'core_bk', name: 'Buat Layanan BK', description: 'Mencatat pelaksanaan layanan BK individu, kelompok, maupun klasikal.' },
  { id: 59, code: 'bk.services.update', module: 'core_bk', name: 'Ubah Layanan BK', description: 'Memperbarui data layanan BK dan peserta layanan.' },
  { id: 60, code: 'bk.follow_ups.view', module: 'core_bk', name: 'Lihat Tindak Lanjut', description: 'Melihat daftar rencana dan status tindak lanjut penanganan.' },
  { id: 61, code: 'bk.follow_ups.create', module: 'core_bk', name: 'Buat Tindak Lanjut', description: 'Membuat rencana tindak lanjut beserta penanggung jawab dan tenggat.' },
  { id: 62, code: 'bk.follow_ups.update', module: 'core_bk', name: 'Perbarui Tindak Lanjut', description: 'Memperbarui progres dan penyelesaian tindak lanjut.' },
  { id: 63, code: 'bk.monitoring.view', module: 'core_bk', name: 'Lihat Monitoring', description: 'Melihat catatan perkembangan dan jadwal monitoring kasus.' },
  { id: 64, code: 'bk.monitoring.create', module: 'core_bk', name: 'Buat Monitoring', description: 'Mencatat hasil monitoring berkala kasus BK.' },
  { id: 65, code: 'bk.monitoring.update', module: 'core_bk', name: 'Perbarui Monitoring', description: 'Memperbarui data hasil monitoring perkembangan kasus.' },
];

const ALL_PERMISSION_CODES = PREVIEW_PERMISSIONS.map((p) => p.code);
const ALL_CORE_BK_CODES = PREVIEW_PERMISSIONS.filter((p) => p.module === 'core_bk').map((p) => p.code);

export const PREVIEW_ROLES: PreviewRole[] = [
  {
    id: 1,
    code: 'SUPER_ADMIN',
    name: 'Super Admin',
    description: 'Administrator sistem penuh untuk seluruh konfigurasi dan pemeliharaan.',
    is_system: true,
    permissions: ALL_PERMISSION_CODES,
  },
  {
    id: 2,
    code: 'ADMIN_SEKOLAH',
    name: 'Admin Sekolah',
    description: 'Pengelola master data sekolah, tahun pelajaran, guru, siswa, dan akun.',
    is_system: true,
    permissions: [
      'dashboard.view', 'master_data.view', 'master_data.manage',
      'school.view', 'school.update',
      'academic_year.view', 'academic_year.manage',
      'teachers.view', 'teachers.manage',
      'students.view', 'students.manage', 'students.create', 'students.update', 'students.delete',
      'parents.view', 'parents.manage',
      'classes.view', 'classes.manage',
      'majors.view', 'majors.manage',
      'bk.categories.view', 'bk.categories.manage',
      'bk.problem_reports.view', 'bk.cases.view',
      'bk.services.view', 'bk.follow_ups.view', 'bk.monitoring.view',
      'development.view', 'reports.view', 'notifications.view',
      'users.manage', 'roles.view', 'settings.manage',
    ],
  },
  {
    id: 3,
    code: 'KEPALA_SEKOLAH',
    name: 'Kepala Sekolah',
    description: 'Akses monitoring eksekutif, persetujuan program/rujukan, dan laporan BK.',
    is_system: true,
    permissions: [
      'dashboard.view', 'master_data.view',
      'school.view', 'academic_year.view', 'teachers.view',
      'students.view', 'parents.view', 'classes.view', 'majors.view',
      'bk.categories.view', 'bk.problem_reports.view', 'bk.problem_reports.create',
      'bk.cases.view', 'bk.services.view', 'bk.follow_ups.view', 'bk.monitoring.view',
      'assessments.view', 'services.view', 'cases.view',
      'development.view', 'programs.view',
      'reports.view', 'reports.export', 'ai_assistant.use',
      'notifications.view', 'roles.view', 'audit.view',
    ],
  },
  {
    id: 4,
    code: 'GURU_BK',
    name: 'Guru BK',
    description: 'Pengelola utama asesmen, layanan BK, konseling, kasus, home visit, dan perkembangan siswa.',
    is_system: true,
    permissions: [
      'dashboard.view', 'master_data.view',
      'school.view', 'academic_year.view', 'teachers.view',
      'students.view', 'students.manage', 'students.create', 'students.update',
      'parents.view', 'parents.manage',
      'classes.view', 'majors.view',
      ...ALL_CORE_BK_CODES,
      'assessments.view', 'assessments.manage',
      'services.view', 'services.manage',
      'cases.view', 'cases.report', 'cases.manage',
      'development.view', 'development.manage',
      'programs.view', 'programs.manage',
      'reports.view', 'reports.export',
      'ai_assistant.use', 'notifications.view',
    ],
  },
  {
    id: 5,
    code: 'WALI_KELAS',
    name: 'Wali Kelas',
    description: 'Koordinasi siswa kelas binaan, pelaporan masalah, dan monitoring non-rahasia.',
    is_system: true,
    permissions: [
      'dashboard.view', 'master_data.view',
      'school.view', 'academic_year.view', 'classes.view',
      'students.view', 'parents.view',
      'bk.categories.view', 'bk.problem_reports.view', 'bk.problem_reports.create',
      'bk.cases.view', 'bk.services.view', 'bk.follow_ups.view', 'bk.monitoring.view',
      'assessments.view', 'services.view', 'cases.view', 'cases.report',
      'development.view', 'programs.view',
      'reports.view', 'notifications.view',
    ],
  },
  {
    id: 6,
    code: 'GURU_MAPEL',
    name: 'Guru Mata Pelajaran',
    description: 'Pelaporan masalah belajar/perilaku siswa dan rekomendasi prestasi.',
    is_system: true,
    permissions: [
      'dashboard.view', 'school.view', 'academic_year.view', 'classes.view',
      'students.view', 'cases.report',
      'bk.categories.view', 'bk.problem_reports.view', 'bk.problem_reports.create',
      'development.view', 'programs.view', 'notifications.view',
    ],
  },
  {
    id: 7,
    code: 'SISWA',
    name: 'Siswa',
    description: 'Akses profil diri, asesmen pribadi, jadwal layanan BK, laporan mandiri, dan portofolio.',
    is_system: true,
    permissions: [
      'dashboard.view', 'school.view', 'students.view',
      'bk.categories.view', 'bk.problem_reports.view', 'bk.problem_reports.create',
      'bk.cases.view', 'bk.services.view',
      'assessments.view', 'services.view',
      'cases.report', 'development.view', 'programs.view', 'notifications.view',
    ],
  },
  {
    id: 8,
    code: 'ORANG_TUA',
    name: 'Orang Tua / Wali',
    description: 'Monitoring perkembangan anak, profil anak terhubung, dan komunikasi BK.',
    is_system: true,
    permissions: [
      'dashboard.view', 'school.view', 'students.view', 'parents.view',
      'bk.categories.view', 'bk.problem_reports.view', 'bk.problem_reports.create',
      'bk.cases.view', 'bk.services.view',
      'assessments.view', 'services.view',
      'cases.view', 'development.view',
      'programs.view', 'notifications.view',
    ],
  },
];

export function createInitialPreviewUsers(): PreviewUser[] {
  return [
    { id: 1, role_id: 1, username: 'superadmin', email: 'superadmin@smpn1tjssmd.sch.id', full_name: 'Administrator Sistem', password_hash: null, is_active: true, failed_login_attempts: 0, locked_until: null, last_login_at: null },
    { id: 2, role_id: 2, username: 'adminsekolah', email: 'admin@smpn1tjssmd.sch.id', full_name: 'Admin Sekolah', password_hash: null, is_active: true, failed_login_attempts: 0, locked_until: null, last_login_at: null },
    { id: 3, role_id: 3, username: 'kepsek', email: 'kepsek@smpn1tjssmd.sch.id', full_name: 'Kepala Sekolah', password_hash: null, is_active: true, failed_login_attempts: 0, locked_until: null, last_login_at: null },
    { id: 4, role_id: 4, username: 'gurubk', email: 'gurubk@smpn1tjssmd.sch.id', full_name: 'Koordinator Guru BK', password_hash: null, is_active: true, failed_login_attempts: 0, locked_until: null, last_login_at: null },
    { id: 5, role_id: 5, username: 'walikelas', email: 'walikelas@smpn1tjssmd.sch.id', full_name: 'Wali Kelas VII-A', password_hash: null, is_active: true, failed_login_attempts: 0, locked_until: null, last_login_at: null },
    { id: 6, role_id: 6, username: 'gurumapel', email: 'gurumapel@smpn1tjssmd.sch.id', full_name: 'Guru Mata Pelajaran', password_hash: null, is_active: true, failed_login_attempts: 0, locked_until: null, last_login_at: null },
    { id: 7, role_id: 7, username: 'siswa', email: 'siswa@smpn1tjssmd.sch.id', full_name: 'Nadia Putri Ramadhani', password_hash: null, is_active: true, failed_login_attempts: 0, locked_until: null, last_login_at: null },
    { id: 8, role_id: 8, username: 'orangtua', email: 'orangtua@smpn1tjssmd.sch.id', full_name: 'Hendra Ramadhani', password_hash: null, is_active: true, failed_login_attempts: 0, locked_until: null, last_login_at: null },
  ];
}

export function createInitialMasterData(): PreviewMasterDataState {
  const now = new Date().toISOString();

  return {
    schoolProfile: {
      id: 1,
      school_name: 'SMPN 1 Tanjungsari Sumedang',
      education_level: 'SMP',
      npsn: null,
      nss: null,
      address: 'Jl. Raya Tanjungsari',
      village: 'Tanjungsari',
      district: 'Tanjungsari',
      regency: 'Sumedang',
      province: 'Jawa Barat',
      postal_code: '45362',
      phone: null,
      email: null,
      website: 'https://www.smpn1tjssmd.sch.id/',
      principal_name: null,
      principal_nip: null,
      logo_path: '/assets/branding/logo-smpn1-tanjungsari.png',
      updated_at: now,
    },
    academicYears: [
      { id: 1, name: '2025/2026', start_year: 2025, end_year: 2026, is_active: false, created_at: now, updated_at: now },
      { id: 2, name: '2026/2027', start_year: 2026, end_year: 2027, is_active: true, created_at: now, updated_at: now },
    ],
    semesters: [
      { id: 1, academic_year_id: 1, name: 'Ganjil', is_active: false, start_date: '2025-07-14', end_date: '2025-12-19' },
      { id: 2, academic_year_id: 1, name: 'Genap', is_active: false, start_date: '2026-01-05', end_date: '2026-06-19' },
      { id: 3, academic_year_id: 2, name: 'Ganjil', is_active: true, start_date: '2026-07-13', end_date: '2026-12-18' },
      { id: 4, academic_year_id: 2, name: 'Genap', is_active: false, start_date: '2027-01-04', end_date: '2027-06-18' },
    ],
    majors: [],
    classes: [
      { id: 1, education_level: 'SMP', grade_level: 'VII', rombel: 'A', name: 'VII-A', major_id: null, capacity: 32, is_active: true, created_at: now, updated_at: now, deleted_at: null },
      { id: 2, education_level: 'SMP', grade_level: 'VII', rombel: 'B', name: 'VII-B', major_id: null, capacity: 32, is_active: true, created_at: now, updated_at: now, deleted_at: null },
      { id: 3, education_level: 'SMP', grade_level: 'VIII', rombel: 'A', name: 'VIII-A', major_id: null, capacity: 32, is_active: true, created_at: now, updated_at: now, deleted_at: null },
      { id: 4, education_level: 'SMP', grade_level: 'IX', rombel: 'A', name: 'IX-A', major_id: null, capacity: 32, is_active: true, created_at: now, updated_at: now, deleted_at: null },
    ],
    teachers: [
      {
        id: 1,
        user_id: 4,
        nip: '198405122010012004',
        nuptk: '4844762663300012',
        full_name: 'Siti Rahmawati',
        front_title: 'Dra.',
        back_title: 'M.Pd.',
        gender: 'P',
        birth_place: 'Sumedang',
        birth_date: '1984-05-12',
        phone: '081220001001',
        email: 'gurubk@smpn1tjssmd.sch.id',
        address: 'Tanjungsari, Sumedang',
        employment_status: 'PNS',
        subject: 'Bimbingan & Konseling',
        school_role: 'Guru BK',
        is_active: true,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 2,
        user_id: 5,
        nip: '198709182014021002',
        nuptk: '7250765666200023',
        full_name: 'Ahmad Fauzi',
        front_title: null,
        back_title: 'S.Pd.',
        gender: 'L',
        birth_place: 'Bandung',
        birth_date: '1987-09-18',
        phone: '081220001002',
        email: 'walikelas@smpn1tjssmd.sch.id',
        address: 'Jatinangor, Sumedang',
        employment_status: 'PNS',
        subject: 'Bahasa Indonesia',
        school_role: 'Wali Kelas',
        is_active: true,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 3,
        user_id: 6,
        nip: '199103242019032008',
        nuptk: '1656769670300034',
        full_name: 'Lestari Handayani',
        front_title: null,
        back_title: 'S.Pd.',
        gender: 'P',
        birth_place: 'Sumedang',
        birth_date: '1991-03-24',
        phone: '081220001003',
        email: 'gurumapel@smpn1tjssmd.sch.id',
        address: 'Cimanggung, Sumedang',
        employment_status: 'PPPK',
        subject: 'Matematika',
        school_role: 'Guru Mapel',
        is_active: true,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 4,
        user_id: null,
        nip: '198911032015041001',
        nuptk: '9435767668100045',
        full_name: 'Budi Santoso',
        front_title: null,
        back_title: 'S.Si.',
        gender: 'L',
        birth_place: 'Garut',
        birth_date: '1989-11-03',
        phone: '081220001004',
        email: 'budi.santoso@smpn1tjssmd.sch.id',
        address: 'Tanjungsari, Sumedang',
        employment_status: 'PNS',
        subject: 'Ilmu Pengetahuan Alam',
        school_role: 'Wali Kelas',
        is_active: true,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
    ],
    classTeacherAssignments: [
      { id: 1, academic_year_id: 2, class_id: 1, teacher_id: 2, is_active: true },
      { id: 2, academic_year_id: 2, class_id: 3, teacher_id: 4, is_active: true },
      { id: 3, academic_year_id: 1, class_id: 1, teacher_id: 2, is_active: true },
    ],
    students: [
      {
        id: 1,
        user_id: 7,
        nis: '262707001',
        nisn: '0134567801',
        nik: '3211155405130001',
        full_name: 'Nadia Putri Ramadhani',
        nickname: 'Nadia',
        gender: 'P',
        birth_place: 'Sumedang',
        birth_date: '2013-05-14',
        religion: 'Islam',
        status: 'aktif',
        phone: '085720001101',
        email: 'siswa@smpn1tjssmd.sch.id',
        address: 'Dusun Cijambu',
        rt: '02',
        rw: '04',
        village: 'Tanjungsari',
        district: 'Tanjungsari',
        regency: 'Sumedang',
        province: 'Jawa Barat',
        postal_code: '45362',
        entry_year: 2026,
        current_class_id: 1,
        exam_number: null,
        photo_path: null,
        admin_notes: 'Pendaftaran jalur zonasi reguler.',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 2,
        user_id: null,
        nis: '262707002',
        nisn: '0134567802',
        nik: '3211151208130002',
        full_name: 'Raka Pratama Nugraha',
        nickname: 'Raka',
        gender: 'L',
        birth_place: 'Sumedang',
        birth_date: '2013-08-12',
        religion: 'Islam',
        status: 'aktif',
        phone: '085720001102',
        email: null,
        address: 'Jl. Gudang',
        rt: '01',
        rw: '02',
        village: 'Gudang',
        district: 'Tanjungsari',
        regency: 'Sumedang',
        province: 'Jawa Barat',
        postal_code: '45362',
        entry_year: 2026,
        current_class_id: 1,
        exam_number: null,
        photo_path: null,
        admin_notes: null,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 3,
        user_id: null,
        nis: '262707003',
        nisn: '0134567803',
        nik: '3211156102130003',
        full_name: 'Siti Aisyah Kartika',
        nickname: 'Aisyah',
        gender: 'P',
        birth_place: 'Bandung',
        birth_date: '2013-02-21',
        religion: 'Islam',
        status: 'aktif',
        phone: '085720001103',
        email: null,
        address: 'Perum Raharja Blok B4',
        rt: '03',
        rw: '06',
        village: 'Raharja',
        district: 'Tanjungsari',
        regency: 'Sumedang',
        province: 'Jawa Barat',
        postal_code: '45362',
        entry_year: 2026,
        current_class_id: 2,
        exam_number: null,
        photo_path: null,
        admin_notes: null,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 4,
        user_id: null,
        nis: '252608001',
        nisn: '0124567804',
        nik: '3211150909120004',
        full_name: 'Fajar Hidayatulloh',
        nickname: 'Fajar',
        gender: 'L',
        birth_place: 'Sumedang',
        birth_date: '2012-09-09',
        religion: 'Islam',
        status: 'aktif',
        phone: '085720001104',
        email: null,
        address: 'Dusun Margajaya',
        rt: '04',
        rw: '01',
        village: 'Margajaya',
        district: 'Tanjungsari',
        regency: 'Sumedang',
        province: 'Jawa Barat',
        postal_code: '45362',
        entry_year: 2025,
        current_class_id: 3,
        exam_number: null,
        photo_path: null,
        admin_notes: 'Naik kelas dari VII-A.',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 5,
        user_id: null,
        nis: '242509001',
        nisn: '0114567805',
        nik: '3211154711110005',
        full_name: 'Alya Zahra Maulida',
        nickname: 'Alya',
        gender: 'P',
        birth_place: 'Sumedang',
        birth_date: '2011-11-07',
        religion: 'Islam',
        status: 'aktif',
        phone: '085720001105',
        email: null,
        address: 'Jl. Pasar Lama No. 18',
        rt: '01',
        rw: '03',
        village: 'Tanjungsari',
        district: 'Tanjungsari',
        regency: 'Sumedang',
        province: 'Jawa Barat',
        postal_code: '45362',
        entry_year: 2024,
        current_class_id: 4,
        exam_number: 'UN-2027-001',
        photo_path: null,
        admin_notes: null,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
    ],
    studentClassHistories: [
      { id: 1, student_id: 1, academic_year_id: 2, class_id: 1, homeroom_teacher_id: 2, status: 'aktif', start_date: '2026-07-13', end_date: null, notes: 'Penempatan kelas awal Tahun Pelajaran 2026/2027' },
      { id: 2, student_id: 2, academic_year_id: 2, class_id: 1, homeroom_teacher_id: 2, status: 'aktif', start_date: '2026-07-13', end_date: null, notes: 'Penempatan kelas awal Tahun Pelajaran 2026/2027' },
      { id: 3, student_id: 3, academic_year_id: 2, class_id: 2, homeroom_teacher_id: null, status: 'aktif', start_date: '2026-07-13', end_date: null, notes: 'Penempatan kelas awal Tahun Pelajaran 2026/2027' },
      { id: 4, student_id: 4, academic_year_id: 1, class_id: 1, homeroom_teacher_id: 2, status: 'naik_kelas', start_date: '2025-07-14', end_date: '2026-06-19', notes: 'Naik ke kelas VIII-A' },
      { id: 5, student_id: 4, academic_year_id: 2, class_id: 3, homeroom_teacher_id: 4, status: 'aktif', start_date: '2026-07-13', end_date: null, notes: 'Penempatan kelas VIII-A' },
      { id: 6, student_id: 5, academic_year_id: 2, class_id: 4, homeroom_teacher_id: null, status: 'aktif', start_date: '2026-07-13', end_date: null, notes: 'Penempatan kelas IX-A' },
    ],
    parents: [
      {
        id: 1,
        user_id: 8,
        full_name: 'Hendra Ramadhani',
        nik: '3211151004820001',
        gender: 'L',
        birth_place: 'Sumedang',
        birth_date: '1982-04-10',
        occupation: 'Wiraswasta',
        education: 'S1',
        phone: '081320002201',
        email: 'orangtua@smpn1tjssmd.sch.id',
        address: 'Dusun Cijambu RT 02 RW 04, Tanjungsari',
        is_active: true,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 2,
        user_id: null,
        full_name: 'Rina Marlina',
        nik: '3211155209850002',
        gender: 'P',
        birth_place: 'Sumedang',
        birth_date: '1985-09-12',
        occupation: 'Ibu Rumah Tangga',
        education: 'SMA/SMK',
        phone: '081320002202',
        email: null,
        address: 'Dusun Cijambu RT 02 RW 04, Tanjungsari',
        is_active: true,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 3,
        user_id: null,
        full_name: 'Dedi Nugraha',
        nik: '3211150506800003',
        gender: 'L',
        birth_place: 'Sumedang',
        birth_date: '1980-06-05',
        occupation: 'Pegawai Swasta',
        education: 'D3',
        phone: '081320002203',
        email: null,
        address: 'Jl. Gudang RT 01 RW 02, Tanjungsari',
        is_active: true,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 4,
        user_id: null,
        full_name: 'Yulianti Kartika',
        nik: '3211154803840004',
        gender: 'P',
        birth_place: 'Bandung',
        birth_date: '1984-03-08',
        occupation: 'PNS',
        education: 'S1',
        phone: '081320002204',
        email: null,
        address: 'Perum Raharja Blok B4, Tanjungsari',
        is_active: true,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
    ],
    studentParents: [
      { student_id: 1, parent_id: 1, relationship: 'Ayah', is_primary_contact: true, is_primary_guardian: true },
      { student_id: 1, parent_id: 2, relationship: 'Ibu', is_primary_contact: false, is_primary_guardian: false },
      { student_id: 2, parent_id: 3, relationship: 'Ayah', is_primary_contact: true, is_primary_guardian: true },
      { student_id: 3, parent_id: 4, relationship: 'Ibu', is_primary_contact: true, is_primary_guardian: true },
    ],
  };
}

/**
 * Data awal Core BK khusus mode PREVIEW/TESTING (ditandai jelas sebagai DATA UJI).
 * Pada lingkungan production, SQL hanya men-seed kategori masalah & permission,
 * tanpa catatan kasus atau konseling fiktif.
 */
export function createInitialCoreBkData(): CoreBkState {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const currentMonth = today.slice(0, 7);
  const pastDateObj = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
  const pastDate = pastDateObj.toISOString().slice(0, 10);
  const futureDateObj = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const futureDate = futureDateObj.toISOString().slice(0, 10);

  return {
    categories: [
      { id: 1, code: 'PRIBADI', name: 'Pribadi', description: 'Permasalahan pengembangan diri, kepercayaan diri, emosi, dan penyesuaian pribadi siswa.', is_active: true, sort_order: 10, created_at: now, updated_at: now, deleted_at: null },
      { id: 2, code: 'SOSIAL', name: 'Sosial', description: 'Permasalahan interaksi sosial, komunikasi, dan adaptasi lingkungan sekolah.', is_active: true, sort_order: 20, created_at: now, updated_at: now, deleted_at: null },
      { id: 3, code: 'BELAJAR', name: 'Belajar', description: 'Kesulitan belajar, motivasi akademik, manajemen waktu, dan kebiasaan belajar.', is_active: true, sort_order: 30, created_at: now, updated_at: now, deleted_at: null },
      { id: 4, code: 'KARIER', name: 'Karier', description: 'Eksplorasi minat, bakat, dan perencanaan pendidikan lanjutan dasar.', is_active: true, sort_order: 40, created_at: now, updated_at: now, deleted_at: null },
      { id: 5, code: 'KELUARGA', name: 'Keluarga', description: 'Dinamika lingkungan keluarga yang memengaruhi perkembangan belajar dan psikososial siswa.', is_active: true, sort_order: 50, created_at: now, updated_at: now, deleted_at: null },
      { id: 6, code: 'KEHADIRAN', name: 'Kehadiran', description: 'Ketidakhadiran tanpa keterangan, keterlambatan berulang, dan kedisiplinan presensi.', is_active: true, sort_order: 60, created_at: now, updated_at: now, deleted_at: null },
      { id: 7, code: 'DISIPLIN', name: 'Disiplin', description: 'Kepatuhan terhadap tata tertib sekolah dan tanggung jawab perilaku.', is_active: true, sort_order: 70, created_at: now, updated_at: now, deleted_at: null },
      { id: 8, code: 'PERILAKU', name: 'Perilaku', description: 'Perubahan perilaku siswa yang memerlukan pendampingan dan pembinaan intensif.', is_active: true, sort_order: 80, created_at: now, updated_at: now, deleted_at: null },
      { id: 9, code: 'PERUNDUNGAN', name: 'Perundungan', description: 'Indikasi atau laporan perundungan (bullying) verbal, fisik, sosial, maupun digital.', is_active: true, sort_order: 90, created_at: now, updated_at: now, deleted_at: null },
      { id: 10, code: 'RELASI_TEMAN', name: 'Relasi Teman Sebaya', description: 'Konflik pertemanan, isolasi sosial, atau dinamika pergaulan sebaya.', is_active: true, sort_order: 100, created_at: now, updated_at: now, deleted_at: null },
      { id: 11, code: 'LAINNYA', name: 'Lainnya', description: 'Kategori permasalahan lain yang belum tercakup pada klasifikasi utama.', is_active: true, sort_order: 110, created_at: now, updated_at: now, deleted_at: null },
    ],
    problemReports: [
      {
        id: 1,
        report_number: 'LAP-2026-0001',
        student_id: 1,
        reporter_user_id: 5,
        reporter_type: 'WALI_KELAS',
        reporter_name: 'Wali Kelas VII-A',
        category_id: 3,
        report_date: pastDate,
        title: '[DATA UJI] Penurunan Fokus Belajar di Kelas',
        description: '[DATA UJI] Catatan awal wali kelas mengenai adaptasi kebiasaan belajar siswa pada semester berjalan.',
        urgency: 'SEDANG',
        status: 'DIUBAH_MENJADI_KASUS',
        reviewed_by: 4,
        reviewed_at: now,
        review_notes: '[DATA UJI] Ditindaklanjuti menjadi kasus pendampingan belajar.',
        converted_case_id: 1,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 2,
        report_number: 'LAP-2026-0002',
        student_id: 3,
        reporter_user_id: 6,
        reporter_type: 'GURU_MAPEL',
        reporter_name: 'Guru Mata Pelajaran',
        category_id: 6,
        report_date: today,
        title: '[DATA UJI] Keterlambatan Jam Pertama Berulang',
        description: '[DATA UJI] Laporan awal guru mata pelajaran untuk peninjauan Guru BK terkait keterlambatan masuk kelas.',
        urgency: 'TINGGI',
        status: 'BARU',
        reviewed_by: null,
        reviewed_at: null,
        review_notes: null,
        converted_case_id: null,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
    ],
    cases: [
      {
        id: 1,
        case_number: 'KSS-2026-0001',
        student_id: 1,
        problem_report_id: 1,
        category_id: 3,
        title: '[DATA UJI] Pendampingan Manajemen Waktu Belajar',
        initial_description: '[DATA UJI] Kasus uji untuk verifikasi alur penanganan, privasi catatan, dan relasi siswa.',
        identification: '[DATA UJI] Identifikasi internal BK: siswa membutuhkan penataan jadwal belajar mandiri.',
        initial_assessment: '[DATA UJI] Asesmen awal internal BK: motivasi belajar baik namun belum terjadwal rutin.',
        priority: 'SEDANG',
        status: 'IN_PROGRESS',
        assigned_counselor_id: 4,
        opened_at: `${pastDate}T09:00:00.000Z`,
        closed_at: null,
        resolution_result: null,
        resolution_evaluation: null,
        resolution_recommendation: null,
        referral_reason: null,
        referred_at: null,
        created_by: 4,
        created_at: `${pastDate}T09:00:00.000Z`,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 2,
        case_number: 'KSS-2026-0002',
        student_id: 3,
        problem_report_id: null,
        category_id: 10,
        title: '[DATA UJI] Mediasi Adaptasi Relasi Teman Sebaya',
        initial_description: '[DATA UJI] Kasus uji prioritas tinggi untuk verifikasi filter kelas VII-B dan dashboard.',
        identification: '[DATA UJI] Identifikasi internal BK: perlu fasilitasi komunikasi antar teman sekelas.',
        initial_assessment: '[DATA UJI] Asesmen awal: situasi kondusif untuk mediasi kelompok kecil.',
        priority: 'TINGGI',
        status: 'FOLLOW_UP',
        assigned_counselor_id: 4,
        opened_at: `${currentMonth}-02T08:30:00.000Z`,
        closed_at: null,
        resolution_result: null,
        resolution_evaluation: null,
        resolution_recommendation: null,
        referral_reason: null,
        referred_at: null,
        created_by: 4,
        created_at: `${currentMonth}-02T08:30:00.000Z`,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 3,
        case_number: 'KSS-2026-0003',
        student_id: 4,
        problem_report_id: null,
        category_id: 7,
        title: '[DATA UJI] Pembinaan Kedisiplinan Tata Tertib',
        initial_description: '[DATA UJI] Kasus uji berstatus selesai untuk verifikasi histori kasus dan statistik.',
        identification: '[DATA UJI] Identifikasi internal BK: penyesuaian kepatuhan jadwal sekolah.',
        initial_assessment: '[DATA UJI] Respons siswa sangat kooperatif pada sesi pendampingan.',
        priority: 'RENDAH',
        status: 'RESOLVED',
        assigned_counselor_id: 4,
        opened_at: '2026-11-10T08:00:00.000Z',
        closed_at: '2026-11-28T13:00:00.000Z',
        resolution_result: '[DATA UJI] Kedisiplinan siswa meningkat konsisten selama pemantauan.',
        resolution_evaluation: '[DATA UJI] Evaluasi internal: tujuan pendampingan tercapai.',
        resolution_recommendation: '[DATA UJI] Pertahankan penguatan positif bersama wali kelas VIII-A.',
        referral_reason: null,
        referred_at: null,
        created_by: 4,
        created_at: '2026-11-10T08:00:00.000Z',
        updated_at: '2026-11-28T13:00:00.000Z',
        deleted_at: null,
      },
    ],
    caseNotes: [
      {
        id: 1,
        case_id: 1,
        author_id: 4,
        note_type: 'IDENTIFIKASI',
        note_content: '[DATA UJI RAHASIA BK] Catatan observasi awal internal BK hanya boleh terlihat oleh Guru BK dan Super Admin.',
        is_confidential: true,
        created_at: `${pastDate}T10:30:00.000Z`,
        updated_at: `${pastDate}T10:30:00.000Z`,
        deleted_at: null,
      },
    ],
    counselingSessions: [
      {
        id: 1,
        session_number: 'KSL-2026-0001',
        case_id: 1,
        session_type: 'INDIVIDU',
        student_id: 1,
        counselor_id: 4,
        session_date: today,
        start_time: '09:00',
        end_time: '09:45',
        location: 'Ruang Konseling 1',
        topic: '[DATA UJI] Pengelolaan Jadwal Belajar Mandiri',
        process_summary: '[DATA UJI RAHASIA KONSELING] Ringkasan proses sesi uji — tidak boleh bocor ke peran non-BK atau audit log.',
        result_summary: '[DATA UJI] Siswa menyepakati jadwal belajar harian terstruktur.',
        follow_up_plan: '[DATA UJI] Evaluasi pelaksanaan jadwal setelah 1 minggu.',
        confidentiality_level: 'INTERNAL_BK',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 2,
        session_number: 'KSL-2026-0002',
        case_id: 2,
        session_type: 'KELOMPOK',
        student_id: null,
        counselor_id: 4,
        session_date: today,
        start_time: '11:00',
        end_time: '11:45',
        location: 'Ruang Bimbingan Kelompok BK',
        topic: '[DATA UJI] Komunikasi Asertif Teman Sebaya',
        process_summary: '[DATA UJI RAHASIA KONSELING KELOMPOK] Diskusi terbimbing bersama peserta kelompok.',
        result_summary: '[DATA UJI] Peserta memahami langkah komunikasi saling menghargai.',
        follow_up_plan: '[DATA UJI] Pantau dinamika kelompok minggu depan.',
        confidentiality_level: 'INTERNAL_BK',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
    ],
    counselingParticipants: [
      { id: 1, counseling_session_id: 2, student_id: 2, attendance_status: 'HADIR', participant_note: null, created_at: now },
      { id: 2, counseling_session_id: 2, student_id: 3, attendance_status: 'HADIR', participant_note: null, created_at: now },
    ],
    services: [
      {
        id: 1,
        service_number: 'LYN-2026-0001',
        service_type: 'BIMBINGAN_KLASIKAL',
        case_id: null,
        class_id: 1,
        title: '[DATA UJI] Etika Komunikasi & Anti-Perundungan Kelas VII-A',
        description: '[DATA UJI] Layanan bimbingan klasikal reguler untuk penguatan karakter dan relasi sehat di kelas.',
        service_date: today,
        start_time: '08:00',
        end_time: '08:45',
        location: 'Ruang Kelas VII-A',
        counselor_id: 4,
        result_summary: '[DATA UJI] Seluruh siswa kelas VII-A berpartisipasi aktif dalam diskusi.',
        follow_up_plan: '[DATA UJI] Observasi lanjutan bersama Wali Kelas VII-A.',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
    ],
    serviceParticipants: [
      { id: 1, service_id: 1, student_id: 1, attendance_status: 'HADIR', notes: null, created_at: now },
      { id: 2, service_id: 1, student_id: 2, attendance_status: 'HADIR', notes: null, created_at: now },
    ],
    followUps: [
      {
        id: 1,
        case_id: 1,
        source_type: 'CASE',
        source_id: 1,
        student_id: 1,
        action_plan: '[DATA UJI] Evaluasi buku catatan jadwal belajar bersama siswa',
        responsible_user_id: 4,
        due_date: futureDate,
        status: 'PLANNED',
        completion_notes: null,
        completed_at: null,
        created_by: 4,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: 2,
        case_id: 2,
        source_type: 'CASE',
        source_id: 2,
        student_id: 3,
        action_plan: '[DATA UJI] Konfirmasi perkembangan relasi sebaya dengan wali kelas',
        responsible_user_id: 4,
        due_date: pastDate,
        status: 'IN_PROGRESS',
        completion_notes: null,
        completed_at: null,
        created_by: 4,
        created_at: `${pastDate}T10:00:00.000Z`,
        updated_at: `${pastDate}T10:00:00.000Z`,
        deleted_at: null,
      },
    ],
    monitorings: [
      {
        id: 1,
        case_id: 1,
        follow_up_id: 1,
        monitoring_date: today,
        status_progress: 'MULAI_BERKEMBANG',
        progress_summary: '[DATA UJI] Siswa mulai menjalankan jadwal belajar rutin di rumah dan kelas.',
        observed_change: '[DATA UJI] Tugas harian diselesaikan lebih tepat waktu.',
        recommendation: '[DATA UJI] Lanjutkan pendampingan mingguan hingga stabil.',
        next_monitoring_date: today,
        created_by: 4,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
    ],
  };
}
