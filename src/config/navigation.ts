import { PERMISSIONS } from './permissions';

export type NavIconKey =
  | 'dashboard'
  | 'school'
  | 'assessment'
  | 'services'
  | 'cases'
  | 'development'
  | 'parents'
  | 'program'
  | 'reports'
  | 'ai'
  | 'notifications'
  | 'settings';

export interface NavChildItem {
  id: string;
  label: string;
  path: string;
  permission?: string;
  milestone: string;
  implemented: boolean;
}

export interface NavGroupItem {
  id: string;
  label: string;
  icon: NavIconKey;
  path?: string;
  permission?: string;
  anyPermissions?: string[];
  milestone: string;
  implemented: boolean;
  children?: NavChildItem[];
}

export const NAVIGATION_ITEMS: NavGroupItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    path: '/dashboard',
    permission: PERMISSIONS.DASHBOARD_VIEW,
    milestone: 'Milestone 01',
    implemented: true,
  },
  {
    id: 'master-data',
    label: 'Master Data',
    icon: 'school',
    anyPermissions: [
      PERMISSIONS.SCHOOL_VIEW,
      PERMISSIONS.ACADEMIC_YEAR_VIEW,
      PERMISSIONS.TEACHERS_VIEW,
      PERMISSIONS.STUDENTS_VIEW,
      PERMISSIONS.PARENTS_VIEW,
      PERMISSIONS.CLASSES_VIEW,
      PERMISSIONS.MAJORS_VIEW,
    ],
    milestone: 'Milestone 02',
    implemented: true,
    children: [
      { id: 'profil-sekolah', label: 'Profil Sekolah', path: '/master-data/profil-sekolah', permission: PERMISSIONS.SCHOOL_VIEW, milestone: 'Milestone 02', implemented: true },
      { id: 'tahun-pelajaran', label: 'Tahun Pelajaran', path: '/master-data/tahun-pelajaran', permission: PERMISSIONS.ACADEMIC_YEAR_VIEW, milestone: 'Milestone 02', implemented: true },
      { id: 'guru', label: 'Guru', path: '/master-data/guru', permission: PERMISSIONS.TEACHERS_VIEW, milestone: 'Milestone 02', implemented: true },
      { id: 'siswa', label: 'Siswa', path: '/master-data/siswa', permission: PERMISSIONS.STUDENTS_VIEW, milestone: 'Milestone 02', implemented: true },
      { id: 'orang-tua-master', label: 'Orang Tua / Wali', path: '/master-data/orang-tua', permission: PERMISSIONS.PARENTS_VIEW, milestone: 'Milestone 02', implemented: true },
      { id: 'kelas', label: 'Kelas / Rombel', path: '/master-data/kelas', permission: PERMISSIONS.CLASSES_VIEW, milestone: 'Milestone 02', implemented: true },
      { id: 'jurusan', label: 'Jurusan (Opsional)', path: '/master-data/jurusan', permission: PERMISSIONS.MAJORS_VIEW, milestone: 'Milestone 02', implemented: true },
    ],
  },
  {
    id: 'asesmen',
    label: 'Asesmen',
    icon: 'assessment',
    permission: PERMISSIONS.ASSESSMENTS_VIEW,
    milestone: 'Milestone 04',
    implemented: false,
    children: [
      { id: 'instrumen', label: 'Instrumen', path: '/modul/asesmen-instrumen', permission: PERMISSIONS.ASSESSMENTS_MANAGE, milestone: 'Milestone 04', implemented: false },
      { id: 'daftar-asesmen', label: 'Asesmen', path: '/modul/asesmen', permission: PERMISSIONS.ASSESSMENTS_VIEW, milestone: 'Milestone 04', implemented: false },
      { id: 'inventori-masalah', label: 'Inventori Masalah', path: '/modul/inventori-masalah', permission: PERMISSIONS.ASSESSMENTS_VIEW, milestone: 'Milestone 04', implemented: false },
      { id: 'minat-bakat', label: 'Minat & Bakat', path: '/modul/minat-bakat', permission: PERMISSIONS.ASSESSMENTS_VIEW, milestone: 'Milestone 04', implemented: false },
      { id: 'hasil-asesmen', label: 'Hasil Asesmen', path: '/modul/hasil-asesmen', permission: PERMISSIONS.ASSESSMENTS_VIEW, milestone: 'Milestone 04', implemented: false },
    ],
  },
  {
    id: 'layanan-bk',
    label: 'Layanan BK',
    icon: 'services',
    anyPermissions: [PERMISSIONS.BK_COUNSELING_VIEW, PERMISSIONS.BK_SERVICES_VIEW],
    milestone: 'Milestone 03',
    implemented: true,
    children: [
      { id: 'konseling-individu', label: 'Konseling Individu', path: '/bk/konseling/individu', permission: PERMISSIONS.BK_COUNSELING_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'konseling-kelompok', label: 'Konseling Kelompok', path: '/bk/konseling/kelompok', permission: PERMISSIONS.BK_COUNSELING_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'bimbingan-individu', label: 'Bimbingan Individu', path: '/bk/layanan/bimbingan-individu', permission: PERMISSIONS.BK_SERVICES_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'bimbingan-kelompok', label: 'Bimbingan Kelompok', path: '/bk/layanan/bimbingan-kelompok', permission: PERMISSIONS.BK_SERVICES_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'bimbingan-klasikal', label: 'Bimbingan Klasikal', path: '/bk/layanan/bimbingan-klasikal', permission: PERMISSIONS.BK_SERVICES_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'konsultasi', label: 'Konsultasi', path: '/bk/layanan/konsultasi', permission: PERMISSIONS.BK_SERVICES_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'mediasi', label: 'Mediasi', path: '/bk/layanan/mediasi', permission: PERMISSIONS.BK_SERVICES_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'advokasi', label: 'Advokasi', path: '/bk/layanan/advokasi', permission: PERMISSIONS.BK_SERVICES_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'orientasi', label: 'Orientasi', path: '/bk/layanan/orientasi', permission: PERMISSIONS.BK_SERVICES_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'informasi', label: 'Informasi', path: '/bk/layanan/informasi', permission: PERMISSIONS.BK_SERVICES_VIEW, milestone: 'Milestone 03', implemented: true },
    ],
  },
  {
    id: 'kasus-bk',
    label: 'Kasus BK',
    icon: 'cases',
    anyPermissions: [
      PERMISSIONS.BK_PROBLEM_REPORTS_VIEW,
      PERMISSIONS.BK_PROBLEM_REPORTS_CREATE,
      PERMISSIONS.BK_CASES_VIEW,
      PERMISSIONS.BK_FOLLOW_UPS_VIEW,
      PERMISSIONS.BK_MONITORING_VIEW,
      PERMISSIONS.BK_CATEGORIES_VIEW,
    ],
    milestone: 'Milestone 03',
    implemented: true,
    children: [
      { id: 'laporan-masalah', label: 'Laporan Masalah', path: '/bk/laporan-masalah', permission: PERMISSIONS.BK_PROBLEM_REPORTS_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'kasus-aktif', label: 'Kasus Aktif', path: '/bk/kasus-aktif', permission: PERMISSIONS.BK_CASES_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'semua-kasus', label: 'Semua Kasus', path: '/bk/kasus', permission: PERMISSIONS.BK_CASES_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'tindak-lanjut', label: 'Tindak Lanjut', path: '/bk/tindak-lanjut', permission: PERMISSIONS.BK_FOLLOW_UPS_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'monitoring-bk', label: 'Monitoring', path: '/bk/monitoring', permission: PERMISSIONS.BK_MONITORING_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'kategori-masalah', label: 'Kategori Masalah', path: '/bk/kategori', permission: PERMISSIONS.BK_CATEGORIES_VIEW, milestone: 'Milestone 03', implemented: true },
      { id: 'home-visit', label: 'Home Visit', path: '/modul/home-visit', permission: PERMISSIONS.CASES_MANAGE, milestone: 'Milestone 05', implemented: false },
      { id: 'rujukan', label: 'Rujukan Lanjutan', path: '/modul/rujukan', permission: PERMISSIONS.CASES_MANAGE, milestone: 'Milestone 05', implemented: false },
    ],
  },
  {
    id: 'pengembangan-siswa',
    label: 'Pengembangan Siswa',
    icon: 'development',
    permission: PERMISSIONS.DEVELOPMENT_VIEW,
    milestone: 'Milestone 04',
    implemented: false,
    children: [
      { id: 'prestasi', label: 'Prestasi', path: '/modul/prestasi', permission: PERMISSIONS.DEVELOPMENT_VIEW, milestone: 'Milestone 04', implemented: false },
      { id: 'beasiswa', label: 'Beasiswa & Bantuan', path: '/modul/beasiswa', permission: PERMISSIONS.DEVELOPMENT_VIEW, milestone: 'Milestone 04', implemented: false },
      { id: 'karier-studi', label: 'Karier & Studi Lanjut', path: '/modul/karier-studi', permission: PERMISSIONS.DEVELOPMENT_VIEW, milestone: 'Milestone 04', implemented: false },
      { id: 'portofolio', label: 'Portofolio', path: '/modul/portofolio', permission: PERMISSIONS.DEVELOPMENT_VIEW, milestone: 'Milestone 04', implemented: false },
    ],
  },
  {
    id: 'orang-tua',
    label: 'Orang Tua',
    icon: 'parents',
    permission: PERMISSIONS.PARENTS_VIEW,
    milestone: 'Milestone 05',
    implemented: false,
    children: [
      { id: 'panggilan-pertemuan', label: 'Panggilan & Pertemuan', path: '/modul/pertemuan-ortu', permission: PERMISSIONS.PARENTS_VIEW, milestone: 'Milestone 05', implemented: false },
      { id: 'komunikasi-ortu', label: 'Komunikasi', path: '/modul/komunikasi-ortu', permission: PERMISSIONS.PARENTS_VIEW, milestone: 'Milestone 05', implemented: false },
    ],
  },
  {
    id: 'program-agenda',
    label: 'Program & Agenda',
    icon: 'program',
    permission: PERMISSIONS.PROGRAMS_VIEW,
    milestone: 'Milestone 05',
    implemented: false,
    children: [
      { id: 'program-bk', label: 'Program BK', path: '/modul/program-bk', permission: PERMISSIONS.PROGRAMS_VIEW, milestone: 'Milestone 05', implemented: false },
      { id: 'kalender-jadwal', label: 'Kalender & Jadwal', path: '/modul/kalender-bk', permission: PERMISSIONS.PROGRAMS_VIEW, milestone: 'Milestone 05', implemented: false },
    ],
  },
  {
    id: 'laporan-analytics',
    label: 'Laporan & Analytics',
    icon: 'reports',
    permission: PERMISSIONS.REPORTS_VIEW,
    milestone: 'Milestone 06',
    implemented: false,
    children: [
      { id: 'statistik', label: 'Dashboard Statistik', path: '/modul/statistik-bk', permission: PERMISSIONS.REPORTS_VIEW, milestone: 'Milestone 06', implemented: false },
      { id: 'laporan-bk', label: 'Laporan & Export', path: '/modul/laporan-bk', permission: PERMISSIONS.REPORTS_VIEW, milestone: 'Milestone 06', implemented: false },
    ],
  },
  {
    id: 'ai-assistant',
    label: 'AI Assistant',
    icon: 'ai',
    path: '/modul/ai-assistant',
    permission: PERMISSIONS.AI_ASSISTANT_USE,
    milestone: 'Milestone 07',
    implemented: false,
  },
  {
    id: 'notifikasi',
    label: 'Notifikasi',
    icon: 'notifications',
    path: '/modul/notifikasi',
    permission: PERMISSIONS.NOTIFICATIONS_VIEW,
    milestone: 'Milestone 05',
    implemented: false,
  },
  {
    id: 'pengaturan',
    label: 'Pengaturan',
    icon: 'settings',
    anyPermissions: [PERMISSIONS.ROLES_VIEW, PERMISSIONS.AUDIT_VIEW, PERMISSIONS.USERS_MANAGE, PERMISSIONS.SETTINGS_MANAGE],
    milestone: 'Milestone 01',
    implemented: true,
    children: [
      { id: 'role-permission', label: 'Role & Permission', path: '/pengaturan/role-permission', permission: PERMISSIONS.ROLES_VIEW, milestone: 'Milestone 01', implemented: true },
      { id: 'audit-log', label: 'Audit Log', path: '/pengaturan/audit-log', permission: PERMISSIONS.AUDIT_VIEW, milestone: 'Milestone 01', implemented: true },
      { id: 'pengguna', label: 'Pengguna', path: '/modul/pengguna', permission: PERMISSIONS.USERS_MANAGE, milestone: 'Milestone 02', implemented: false },
      { id: 'pengaturan-sistem', label: 'Pengaturan Sistem', path: '/modul/pengaturan-sistem', permission: PERMISSIONS.SETTINGS_MANAGE, milestone: 'Milestone 02', implemented: false },
    ],
  },
];
