/**
 * Pure domain logic untuk Milestone 03 — Core BK.
 * Dapat diuji secara terpisah dengan node:test tanpa Express atau database.
 */

import { canAccessStudentByRole, type ScopeContext } from './masterDataLogic';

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

export interface CaseCategoryEntity {
  id: number;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ProblemReportEntity {
  id: number;
  report_number: string;
  student_id: number;
  reporter_user_id: number | null;
  reporter_type: ReporterType;
  reporter_name: string;
  category_id: number;
  report_date: string;
  title: string;
  description: string;
  urgency: CasePriority;
  status: ReportStatus;
  reviewed_by: number | null;
  reviewed_at: string | null;
  review_notes: string | null;
  converted_case_id: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface BkCaseEntity {
  id: number;
  case_number: string;
  student_id: number;
  problem_report_id: number | null;
  category_id: number;
  title: string;
  initial_description: string;
  identification: string | null;
  initial_assessment: string | null;
  priority: CasePriority;
  status: CaseStatus;
  assigned_counselor_id: number | null;
  opened_at: string;
  closed_at: string | null;
  resolution_result: string | null;
  resolution_evaluation: string | null;
  resolution_recommendation: string | null;
  referral_reason: string | null;
  referred_at: string | null;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CaseNoteEntity {
  id: number;
  case_id: number;
  author_id: number;
  note_type: CaseNoteType;
  note_content: string;
  is_confidential: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CounselingSessionEntity {
  id: number;
  session_number: string;
  case_id: number | null;
  session_type: CounselingType;
  student_id: number | null;
  counselor_id: number;
  session_date: string;
  start_time: string;
  end_time: string | null;
  location: string | null;
  topic: string;
  process_summary: string;
  result_summary: string | null;
  follow_up_plan: string | null;
  confidentiality_level: ConfidentialityLevel;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CounselingParticipantEntity {
  id: number;
  counseling_session_id: number;
  student_id: number;
  attendance_status: AttendanceStatus;
  participant_note: string | null;
  created_at: string;
}

export interface BkServiceEntity {
  id: number;
  service_number: string;
  service_type: ServiceType;
  case_id: number | null;
  class_id: number | null;
  title: string;
  description: string;
  service_date: string;
  start_time: string;
  end_time: string | null;
  location: string | null;
  counselor_id: number;
  result_summary: string | null;
  follow_up_plan: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ServiceParticipantEntity {
  id: number;
  service_id: number;
  student_id: number;
  attendance_status: AttendanceStatus;
  notes: string | null;
  created_at: string;
}

export interface FollowUpEntity {
  id: number;
  case_id: number | null;
  source_type: FollowUpSource;
  source_id: number | null;
  student_id: number | null;
  action_plan: string;
  responsible_user_id: number;
  due_date: string;
  status: FollowUpStatus;
  completion_notes: string | null;
  completed_at: string | null;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface MonitoringEntity {
  id: number;
  case_id: number;
  follow_up_id: number | null;
  monitoring_date: string;
  status_progress: MonitoringProgress;
  progress_summary: string;
  observed_change: string | null;
  recommendation: string | null;
  next_monitoring_date: string | null;
  created_by: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CoreBkState {
  categories: CaseCategoryEntity[];
  problemReports: ProblemReportEntity[];
  cases: BkCaseEntity[];
  caseNotes: CaseNoteEntity[];
  counselingSessions: CounselingSessionEntity[];
  counselingParticipants: CounselingParticipantEntity[];
  services: BkServiceEntity[];
  serviceParticipants: ServiceParticipantEntity[];
  followUps: FollowUpEntity[];
  monitorings: MonitoringEntity[];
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

export interface BkAnalyticsPayload {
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

/**
 * Hanya SUPER_ADMIN dan GURU_BK dengan izin eksplisit yang berhak mengakses
 * catatan kasus sensitif & catatan sesi konseling.
 */
export function hasSensitiveBkAccess(roleCode: string, permissions: string[]): boolean {
  if (roleCode !== 'SUPER_ADMIN' && roleCode !== 'GURU_BK') {
    return false;
  }
  return permissions.includes('bk.case_notes.view') || permissions.includes('bk.counseling.view');
}

export function computeEffectiveFollowUpStatus(
  status: FollowUpStatus,
  dueDate: string,
  todayIso: string
): FollowUpStatus {
  if ((status === 'PLANNED' || status === 'IN_PROGRESS') && dueDate !== '' && dueDate < todayIso) {
    return 'OVERDUE';
  }
  return status;
}

export function validateCaseResolution(payload: {
  resolution_result?: string | null;
  resolution_evaluation?: string | null;
  resolution_recommendation?: string | null;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!payload.resolution_result || payload.resolution_result.trim().length < 5) {
    errors.resolution_result = 'Hasil akhir penanganan wajib diisi (minimal 5 karakter).';
  }
  if (!payload.resolution_evaluation || payload.resolution_evaluation.trim().length < 5) {
    errors.resolution_evaluation = 'Evaluasi penanganan wajib diisi (minimal 5 karakter).';
  }
  if (!payload.resolution_recommendation || payload.resolution_recommendation.trim().length < 5) {
    errors.resolution_recommendation = 'Rekomendasi pasca-penanganan wajib diisi (minimal 5 karakter).';
  }
  return errors;
}

export function validateCaseReferral(payload: {
  referral_reason?: string | null;
  resolution_recommendation?: string | null;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!payload.referral_reason || payload.referral_reason.trim().length < 5) {
    errors.referral_reason = 'Alasan rujukan dasar wajib diisi (minimal 5 karakter).';
  }
  if (!payload.resolution_recommendation || payload.resolution_recommendation.trim().length < 5) {
    errors.resolution_recommendation = 'Rekomendasi rujukan wajib diisi (minimal 5 karakter).';
  }
  return errors;
}

/**
 * Prinsip Minimum Necessary Data:
 * Peran non-BK (Admin Sekolah, Kepala Sekolah, Wali Kelas, Siswa, Orang Tua)
 * hanya menerima ringkasan non-sensitif dari kasus BK.
 */
export function sanitizeCaseForRole<
  T extends {
    initial_description: string | null;
    identification: string | null;
    initial_assessment: string | null;
    resolution_evaluation: string | null;
    referral_reason: string | null;
  }
>(bkCase: T, roleCode: string, permissions: string[]): T & { access_level: 'FULL_BK' | 'SUMMARY_ONLY' } {
  if (hasSensitiveBkAccess(roleCode, permissions)) {
    return { ...bkCase, access_level: 'FULL_BK' };
  }
  return {
    ...bkCase,
    initial_description: null,
    identification: null,
    initial_assessment: null,
    resolution_evaluation: null,
    referral_reason: null,
    access_level: 'SUMMARY_ONLY',
  };
}

export function filterProblemReportsByRoleScope(
  reports: ProblemReportEntity[],
  ctx: ScopeContext
): ProblemReportEntity[] {
  const active = reports.filter((r) => r.deleted_at === null);
  if (
    ctx.roleCode === 'SUPER_ADMIN' ||
    ctx.roleCode === 'ADMIN_SEKOLAH' ||
    ctx.roleCode === 'KEPALA_SEKOLAH' ||
    ctx.roleCode === 'GURU_BK'
  ) {
    return active;
  }
  if (ctx.roleCode === 'GURU_MAPEL') {
    return active.filter((r) => r.reporter_user_id === ctx.userId);
  }
  if (ctx.roleCode === 'WALI_KELAS') {
    return active.filter((r) => {
      if (r.reporter_user_id === ctx.userId) return true;
      const student = ctx.students?.find((s) => s.id === r.student_id && s.deleted_at === null);
      return student ? canAccessStudentByRole(student, ctx) : false;
    });
  }
  return active.filter((r) => {
    const student = ctx.students?.find((s) => s.id === r.student_id && s.deleted_at === null);
    return student ? canAccessStudentByRole(student, ctx) : false;
  });
}

export function filterCasesByRoleScope(cases: BkCaseEntity[], ctx: ScopeContext): BkCaseEntity[] {
  const active = cases.filter((c) => c.deleted_at === null);
  if (ctx.roleCode === 'GURU_MAPEL') {
    return [];
  }
  if (
    ctx.roleCode === 'SUPER_ADMIN' ||
    ctx.roleCode === 'ADMIN_SEKOLAH' ||
    ctx.roleCode === 'KEPALA_SEKOLAH' ||
    ctx.roleCode === 'GURU_BK'
  ) {
    return active;
  }
  return active.filter((c) => {
    const student = ctx.students?.find((s) => s.id === c.student_id && s.deleted_at === null);
    return student ? canAccessStudentByRole(student, ctx) : false;
  });
}

export function buildCaseTimeline(params: {
  bkCase: BkCaseEntity;
  report: ProblemReportEntity | null;
  notes: Array<CaseNoteEntity & { author_name: string }>;
  counselings: Array<CounselingSessionEntity & { counselor_name: string }>;
  services: BkServiceEntity[];
  followUps: Array<FollowUpEntity & { responsible_name: string; effective_status: FollowUpStatus }>;
  monitorings: MonitoringEntity[];
  includeSensitive: boolean;
}): CaseTimelineEvent[] {
  const events: CaseTimelineEvent[] = [];
  const { bkCase, report, notes, counselings, services, followUps, monitorings, includeSensitive } = params;

  if (report) {
    events.push({
      event_type: 'PROBLEM_REPORT',
      event_date: `${report.report_date}T08:00:00.000Z`,
      title: `Laporan Masalah Diterima (${report.report_number})`,
      summary: `Pelapor: ${report.reporter_type} — ${report.title}`,
      ref_id: report.id,
    });
  }

  events.push({
    event_type: 'CASE_OPENED',
    event_date: bkCase.opened_at,
    title: `Kasus BK Dibuka (${bkCase.case_number})`,
    summary: `Prioritas ${bkCase.priority} • Status: ${bkCase.status}`,
    ref_id: bkCase.id,
  });

  if (includeSensitive) {
    for (const n of notes) {
      events.push({
        event_type: 'CASE_NOTE',
        event_date: n.created_at,
        title: `Catatan Kasus (${n.note_type})`,
        summary: `Dicatat oleh ${n.author_name}`,
        ref_id: n.id,
      });
    }
    for (const cs of counselings) {
      events.push({
        event_type: 'COUNSELING',
        event_date: `${cs.session_date}T${cs.start_time}:00.000Z`,
        title: `Sesi Konseling ${cs.session_type} (${cs.session_number})`,
        summary: `${cs.topic} • Konselor: ${cs.counselor_name}`,
        ref_id: cs.id,
      });
    }
  }

  for (const sv of services) {
    events.push({
      event_type: 'SERVICE',
      event_date: `${sv.service_date}T${sv.start_time}:00.000Z`,
      title: `Layanan BK: ${sv.service_type} (${sv.service_number})`,
      summary: sv.title,
      ref_id: sv.id,
    });
  }

  for (const fu of followUps) {
    events.push({
      event_type: 'FOLLOW_UP',
      event_date: fu.created_at,
      title: `Tindak Lanjut (${fu.effective_status})`,
      summary: `Tenggat: ${fu.due_date} • PJ: ${fu.responsible_name}`,
      ref_id: fu.id,
    });
  }

  for (const m of monitorings) {
    events.push({
      event_type: 'MONITORING',
      event_date: `${m.monitoring_date}T12:00:00.000Z`,
      title: `Monitoring Perkembangan (${m.status_progress})`,
      summary: m.progress_summary,
      ref_id: m.id,
    });
  }

  if (bkCase.referred_at) {
    events.push({
      event_type: 'CASE_REFERRED',
      event_date: bkCase.referred_at,
      title: 'Kasus Dirujuk (REFERRED)',
      summary: 'Rujukan dasar dicatat oleh Guru BK.',
      ref_id: bkCase.id,
    });
  }

  if (bkCase.closed_at) {
    events.push({
      event_type: 'CASE_CLOSED',
      event_date: bkCase.closed_at,
      title: `Kasus Selesai (${bkCase.status})`,
      summary: bkCase.resolution_result ?? 'Kasus telah ditutup.',
      ref_id: bkCase.id,
    });
  }

  return events.sort((a, b) => a.event_date.localeCompare(b.event_date));
}

export function computeBkDashboardAnalytics(
  state: CoreBkState,
  students: Array<{ id: number; current_class_id: number | null }>,
  classes: Array<{ id: number; grade_level: string; name: string }>,
  todayIso: string
): BkAnalyticsPayload {
  const currentMonth = todayIso.slice(0, 7);
  const validCases = state.cases.filter((c) => c.deleted_at === null);
  const isTerminal = (st: CaseStatus) => st === 'RESOLVED' || st === 'REFERRED' || st === 'CLOSED';

  const activeCases = validCases.filter((c) => !isTerminal(c.status));
  const highPriorityCases = activeCases.filter((c) => c.priority === 'TINGGI' || c.priority === 'DARURAT');
  const newCases = validCases.filter((c) => c.status === 'OPEN');
  const resolvedCases = validCases.filter((c) => c.status === 'RESOLVED' || c.status === 'CLOSED');
  const openReports = state.problemReports.filter(
    (r) => r.deleted_at === null && (r.status === 'BARU' || r.status === 'DITINJAU')
  );
  const counselingThisMonth = state.counselingSessions.filter(
    (cs) => cs.deleted_at === null && cs.session_date.startsWith(currentMonth)
  );
  const servicesThisMonth = state.services.filter(
    (sv) => sv.deleted_at === null && sv.service_date.startsWith(currentMonth)
  );

  const validFollowUps = state.followUps.filter((f) => f.deleted_at === null);
  const activeFollowUps = validFollowUps.filter((f) => {
    const eff = computeEffectiveFollowUpStatus(f.status, f.due_date, todayIso);
    return eff === 'PLANNED' || eff === 'IN_PROGRESS' || eff === 'OVERDUE';
  });
  const overdueFollowUps = validFollowUps.filter(
    (f) => computeEffectiveFollowUpStatus(f.status, f.due_date, todayIso) === 'OVERDUE'
  );
  const dueMonitorings = state.monitorings.filter(
    (m) => m.deleted_at === null && m.next_monitoring_date !== null && m.next_monitoring_date <= todayIso
  );

  // Agregasi per kategori
  const catMap = new Map<string, number>();
  for (const c of validCases) {
    const cat = state.categories.find((k) => k.id === c.category_id);
    const label = cat?.name ?? 'Lainnya';
    catMap.set(label, (catMap.get(label) ?? 0) + 1);
  }
  const byCategory = Array.from(catMap.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);

  // Agregasi per status
  const statusMap = new Map<string, number>();
  for (const c of validCases) {
    statusMap.set(c.status, (statusMap.get(c.status) ?? 0) + 1);
  }
  const byStatus = Array.from(statusMap.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);

  // Agregasi per tingkat/kelas
  const gradeMap = new Map<string, number>();
  for (const c of validCases) {
    const student = students.find((s) => s.id === c.student_id);
    const cls = student?.current_class_id
      ? classes.find((cl) => cl.id === student.current_class_id)
      : null;
    const label = cls ? `Kelas ${cls.grade_level} (${cls.name})` : 'Belum Ditempatkan';
    gradeMap.set(label, (gradeMap.get(label) ?? 0) + 1);
  }
  const byGrade = Array.from(gradeMap.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => a.label.localeCompare(b.label));

  // Tren kasus per bulan (YYYY-MM)
  const monthMap = new Map<string, number>();
  for (const c of validCases) {
    const month = c.opened_at.slice(0, 7);
    monthMap.set(month, (monthMap.get(month) ?? 0) + 1);
  }
  const monthlyTrend = Array.from(monthMap.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => a.label.localeCompare(b.label))
    .slice(-6);

  return {
    summary: {
      active_cases: activeCases.length,
      high_priority_cases: highPriorityCases.length,
      new_cases: newCases.length,
      open_reports: openReports.length,
      counseling_this_month: counselingThisMonth.length,
      services_this_month: servicesThisMonth.length,
      active_follow_ups: activeFollowUps.length,
      overdue_follow_ups: overdueFollowUps.length,
      due_monitorings: dueMonitorings.length,
      resolved_cases: resolvedCases.length,
    },
    by_category: byCategory,
    by_status: byStatus,
    by_grade: byGrade,
    monthly_trend: monthlyTrend,
  };
}
