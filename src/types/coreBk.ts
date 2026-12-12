export type CasePriority = 'RENDAH' | 'SEDANG' | 'TINGGI' | 'DARURAT';
export type CaseStatus =
  | 'OPEN'
  | 'IDENTIFICATION'
  | 'IN_PROGRESS'
  | 'FOLLOW_UP'
  | 'MONITORING'
  | 'RESOLVED'
  | 'REFERRED'
  | 'CLOSED';

export type ReporterType =
  | 'GURU_BK'
  | 'WALI_KELAS'
  | 'GURU_MAPEL'
  | 'SISWA'
  | 'ORANG_TUA'
  | 'KEPALA_SEKOLAH'
  | 'TENAGA_KEPENDIDIKAN'
  | 'OBSERVASI'
  | 'LAINNYA';

export type ReportStatus =
  | 'BARU'
  | 'DITINJAU'
  | 'DITINDAKLANJUTI'
  | 'DIUBAH_MENJADI_KASUS'
  | 'DITUTUP';

export type CaseNoteType =
  | 'IDENTIFIKASI'
  | 'OBSERVASI'
  | 'INTERVENSI'
  | 'KONSELING'
  | 'KOMUNIKASI'
  | 'EVALUASI'
  | 'LAINNYA';

export type CounselingType = 'INDIVIDU' | 'KELOMPOK';
export type ConfidentialityLevel = 'INTERNAL_BK' | 'RESTRICTED';
export type AttendanceStatus = 'HADIR' | 'IZIN' | 'TIDAK_HADIR';

export type ServiceType =
  | 'KONSELING_INDIVIDU'
  | 'KONSELING_KELOMPOK'
  | 'BIMBINGAN_INDIVIDU'
  | 'BIMBINGAN_KELOMPOK'
  | 'BIMBINGAN_KLASIKAL'
  | 'KONSULTASI'
  | 'MEDIASI'
  | 'ADVOKASI'
  | 'ORIENTASI'
  | 'INFORMASI';

export type FollowUpSource = 'CASE' | 'COUNSELING' | 'SERVICE';
export type FollowUpStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE' | 'CANCELLED';

export type MonitoringProgress =
  | 'BELUM_ADA_PERUBAHAN'
  | 'MULAI_BERKEMBANG'
  | 'BERKEMBANG'
  | 'SIGNIFIKAN'
  | 'PERLU_PENANGANAN_LANJUT';

export interface CaseCategoryItem {
  id: number;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
}

export interface ProblemReportItem {
  id: number;
  report_number: string;
  student_id: number;
  student_nis: string;
  student_name: string;
  class_name: string | null;
  reporter_user_id: number | null;
  reporter_type: ReporterType;
  reporter_name: string;
  category_id: number;
  category_name: string;
  report_date: string;
  title: string;
  description: string;
  urgency: CasePriority;
  status: ReportStatus;
  reviewed_by: number | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  converted_case_id: number | null;
  created_at: string;
}

export interface BkCaseItem {
  id: number;
  case_number: string;
  student_id: number;
  student_nis: string;
  student_nisn: string | null;
  student_name: string;
  class_id?: number | null;
  class_name: string | null;
  grade_level: string | null;
  problem_report_id: number | null;
  category_id: number;
  category_name: string;
  title: string;
  initial_description: string | null;
  identification: string | null;
  initial_assessment: string | null;
  priority: CasePriority;
  status: CaseStatus;
  assigned_counselor_id: number | null;
  counselor_name: string | null;
  opened_at: string;
  closed_at: string | null;
  resolution_result: string | null;
  resolution_evaluation: string | null;
  resolution_recommendation: string | null;
  referral_reason: string | null;
  referred_at: string | null;
  access_level?: 'FULL_BK' | 'SUMMARY_ONLY';
}

export interface CaseNoteItem {
  id: number;
  case_id: number;
  author_id: number;
  author_name: string;
  note_type: CaseNoteType;
  note_content: string;
  is_confidential: boolean;
  created_at: string;
  updated_at: string;
}

export interface CounselingParticipantItem {
  id: number;
  student_id: number;
  student_nis: string;
  student_name: string;
  class_name: string | null;
  attendance_status: AttendanceStatus;
  participant_note: string | null;
}

export interface CounselingSessionItem {
  id: number;
  session_number: string;
  case_id: number | null;
  case_number?: string | null;
  session_type: CounselingType;
  student_id: number | null;
  student_nis?: string | null;
  student_name?: string | null;
  class_name?: string | null;
  counselor_id: number;
  counselor_name: string;
  session_date: string;
  start_time: string;
  end_time: string | null;
  location: string | null;
  topic: string;
  process_summary: string;
  result_summary: string | null;
  follow_up_plan: string | null;
  confidentiality_level: ConfidentialityLevel;
  participant_count?: number;
  participants: CounselingParticipantItem[];
}

export interface ServiceParticipantItem {
  id: number;
  student_id: number;
  student_nis: string;
  student_name: string;
  class_name: string | null;
  attendance_status: AttendanceStatus;
  notes: string | null;
}

export interface BkServiceItem {
  id: number;
  service_number: string;
  service_type: ServiceType;
  case_id: number | null;
  case_number?: string | null;
  class_id: number | null;
  class_name?: string | null;
  title: string;
  description: string;
  service_date: string;
  start_time: string;
  end_time: string | null;
  location: string | null;
  counselor_id: number;
  counselor_name: string;
  result_summary: string | null;
  follow_up_plan: string | null;
  participant_count?: number;
  participants: ServiceParticipantItem[];
}

export interface FollowUpItem {
  id: number;
  case_id: number | null;
  case_number?: string | null;
  case_title?: string | null;
  source_type: FollowUpSource;
  source_id: number | null;
  student_id: number | null;
  resolved_student_id?: number | null;
  student_name?: string | null;
  class_name?: string | null;
  action_plan: string;
  responsible_user_id: number;
  responsible_name: string;
  due_date: string;
  status: FollowUpStatus;
  effective_status: FollowUpStatus;
  completion_notes: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface MonitoringItem {
  id: number;
  case_id: number;
  case_number?: string;
  case_title?: string;
  student_name?: string;
  class_name?: string | null;
  follow_up_id: number | null;
  monitoring_date: string;
  status_progress: MonitoringProgress;
  progress_summary: string;
  observed_change: string | null;
  recommendation: string | null;
  next_monitoring_date: string | null;
  created_by: number;
  created_by_name: string;
  created_at: string;
}

export interface CaseTimelineEvent {
  event_type:
    | 'PROBLEM_REPORT'
    | 'CASE_OPENED'
    | 'CASE_NOTE'
    | 'COUNSELING'
    | 'SERVICE'
    | 'FOLLOW_UP'
    | 'MONITORING'
    | 'CASE_REFERRED'
    | 'CASE_CLOSED';
  event_date: string;
  title: string;
  summary: string;
  ref_id: number;
}

export interface BkCaseDetail extends BkCaseItem {
  notes: CaseNoteItem[];
  counseling_sessions: CounselingSessionItem[];
  services: BkServiceItem[];
  follow_ups: FollowUpItem[];
  monitorings: MonitoringItem[];
  timeline: CaseTimelineEvent[];
  counts: {
    notes: number | null;
    counseling_sessions: number | null;
    services: number;
    follow_ups: number;
    monitorings: number;
  };
}

export interface BkDashboardAnalytics {
  summary: {
    active_cases: number;
    high_priority_cases: number;
    new_cases: number;
    open_reports: number;
    counseling_this_month: number;
    services_this_month: number;
    active_follow_ups: number;
    overdue_follow_ups: number;
    due_monitorings: number;
    resolved_cases: number;
  };
  by_category: Array<{ label: string; value: number }>;
  by_status: Array<{ label: string; value: number }>;
  by_grade: Array<{ label: string; value: number }>;
  monthly_trend: Array<{ label: string; value: number }>;
}

export const PRIORITY_LABELS: Record<CasePriority, string> = {
  RENDAH: 'Rendah',
  SEDANG: 'Sedang',
  TINGGI: 'Tinggi',
  DARURAT: 'Darurat',
};

export const PRIORITY_STYLES: Record<CasePriority, string> = {
  RENDAH: 'text-slate-600',
  SEDANG: 'text-sky-700',
  TINGGI: 'text-amber-700 font-semibold',
  DARURAT: 'text-red-700 font-semibold',
};

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  OPEN: 'Baru Dibuka',
  IDENTIFICATION: 'Identifikasi',
  IN_PROGRESS: 'Dalam Penanganan',
  FOLLOW_UP: 'Tindak Lanjut',
  MONITORING: 'Monitoring',
  RESOLVED: 'Selesai',
  REFERRED: 'Dirujuk',
  CLOSED: 'Ditutup',
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  BARU: 'Baru',
  DITINJAU: 'Ditinjau',
  DITINDAKLANJUTI: 'Ditindaklanjuti',
  DIUBAH_MENJADI_KASUS: 'Diubah Menjadi Kasus',
  DITUTUP: 'Ditutup',
};

export const REPORTER_TYPE_LABELS: Record<ReporterType, string> = {
  GURU_BK: 'Guru BK',
  WALI_KELAS: 'Wali Kelas',
  GURU_MAPEL: 'Guru Mapel',
  SISWA: 'Siswa',
  ORANG_TUA: 'Orang Tua / Wali',
  KEPALA_SEKOLAH: 'Kepala Sekolah',
  TENAGA_KEPENDIDIKAN: 'Tenaga Kependidikan',
  OBSERVASI: 'Observasi',
  LAINNYA: 'Lainnya',
};

export const NOTE_TYPE_LABELS: Record<CaseNoteType, string> = {
  IDENTIFIKASI: 'Identifikasi',
  OBSERVASI: 'Observasi',
  INTERVENSI: 'Intervensi',
  KONSELING: 'Konseling',
  KOMUNIKASI: 'Komunikasi',
  EVALUASI: 'Evaluasi',
  LAINNYA: 'Lainnya',
};

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  KONSELING_INDIVIDU: 'Konseling Individu',
  KONSELING_KELOMPOK: 'Konseling Kelompok',
  BIMBINGAN_INDIVIDU: 'Bimbingan Individu',
  BIMBINGAN_KELOMPOK: 'Bimbingan Kelompok',
  BIMBINGAN_KLASIKAL: 'Bimbingan Klasikal',
  KONSULTASI: 'Konsultasi',
  MEDIASI: 'Mediasi',
  ADVOKASI: 'Advokasi',
  ORIENTASI: 'Orientasi',
  INFORMASI: 'Informasi',
};

export const SERVICE_SLUG_TO_TYPE: Record<string, ServiceType> = {
  'bimbingan-individu': 'BIMBINGAN_INDIVIDU',
  'bimbingan-kelompok': 'BIMBINGAN_KELOMPOK',
  'bimbingan-klasikal': 'BIMBINGAN_KLASIKAL',
  konsultasi: 'KONSULTASI',
  mediasi: 'MEDIASI',
  advokasi: 'ADVOKASI',
  orientasi: 'ORIENTASI',
  informasi: 'INFORMASI',
};

export const FOLLOW_UP_STATUS_LABELS: Record<FollowUpStatus, string> = {
  PLANNED: 'Direncanakan',
  IN_PROGRESS: 'Berjalan',
  COMPLETED: 'Selesai',
  OVERDUE: 'Terlambat',
  CANCELLED: 'Dibatalkan',
};

export const MONITORING_PROGRESS_LABELS: Record<MonitoringProgress, string> = {
  BELUM_ADA_PERUBAHAN: 'Belum Ada Perubahan',
  MULAI_BERKEMBANG: 'Mulai Berkembang',
  BERKEMBANG: 'Berkembang',
  SIGNIFIKAN: 'Signifikan',
  PERLU_PENANGANAN_LANJUT: 'Perlu Penanganan Lanjut',
};
