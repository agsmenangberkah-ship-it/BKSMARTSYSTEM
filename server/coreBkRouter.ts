import express, { type NextFunction, type Request, type Response } from 'express';
import {
  buildCaseTimeline,
  computeEffectiveFollowUpStatus,
  filterCasesByRoleScope,
  filterProblemReportsByRoleScope,
  hasSensitiveBkAccess,
  sanitizeCaseForRole,
  validateCaseReferral,
  validateCaseResolution,
  type AttendanceStatus,
  type CaseNoteType,
  type CasePriority,
  type CaseStatus,
  type ConfidentialityLevel,
  type CoreBkState,
  type CounselingType,
  type FollowUpSource,
  type FollowUpStatus,
  type MonitoringProgress,
  type ReporterType,
  type ReportStatus,
  type ServiceType,
} from './coreBkLogic';
import { canAccessStudentByRole, paginateItems, type ScopeContext } from './masterDataLogic';
import type { PreviewMasterDataState, PreviewUser } from './previewData';

export interface CoreBkRouterDeps {
  coreBk: CoreBkState;
  masterData: PreviewMasterDataState;
  users: PreviewUser[];
  requireAuth: (req: Request, res: Response, next: NextFunction) => void;
  requirePermission: (code: string) => (req: Request, res: Response, next: NextFunction) => void;
  sendSuccess: (res: Response, data: unknown, message?: string, status?: number) => void;
  sendError: (res: Response, message: string, status?: number, errors?: Record<string, string>) => void;
  recordAudit: (
    req: Request,
    action: string,
    user: PreviewUser | null,
    entityType: string | null,
    entityId: number | null
  ) => void;
}

interface AuthedRequest extends Request {
  authUser?: {
    id: number;
    username: string;
    email: string;
    full_name: string;
    role_id: number;
    role_code: string;
    role_name: string;
  };
  authPermissions?: string[];
}

const VALID_PRIORITIES: CasePriority[] = ['RENDAH', 'SEDANG', 'TINGGI', 'DARURAT'];
const VALID_CASE_STATUSES: CaseStatus[] = [
  'OPEN', 'IDENTIFICATION', 'IN_PROGRESS', 'FOLLOW_UP',
  'MONITORING', 'RESOLVED', 'REFERRED', 'CLOSED',
];
const VALID_REPORTER_TYPES: ReporterType[] = [
  'GURU_BK', 'WALI_KELAS', 'GURU_MAPEL', 'SISWA', 'ORANG_TUA',
  'KEPALA_SEKOLAH', 'TENAGA_KEPENDIDIKAN', 'OBSERVASI', 'LAINNYA',
];
const VALID_REPORT_STATUSES: ReportStatus[] = [
  'BARU', 'DITINJAU', 'DITINDAKLANJUTI', 'DIUBAH_MENJADI_KASUS', 'DITUTUP',
];
const VALID_NOTE_TYPES: CaseNoteType[] = [
  'IDENTIFIKASI', 'OBSERVASI', 'INTERVENSI', 'KONSELING', 'KOMUNIKASI', 'EVALUASI', 'LAINNYA',
];
const VALID_COUNSELING_TYPES: CounselingType[] = ['INDIVIDU', 'KELOMPOK'];
const VALID_CONFIDENTIALITY: ConfidentialityLevel[] = ['INTERNAL_BK', 'RESTRICTED'];
const VALID_ATTENDANCE: AttendanceStatus[] = ['HADIR', 'IZIN', 'TIDAK_HADIR'];
const VALID_SERVICE_TYPES: ServiceType[] = [
  'KONSELING_INDIVIDU', 'KONSELING_KELOMPOK', 'BIMBINGAN_INDIVIDU', 'BIMBINGAN_KELOMPOK',
  'BIMBINGAN_KLASIKAL', 'KONSULTASI', 'MEDIASI', 'ADVOKASI', 'ORIENTASI', 'INFORMASI',
];
const VALID_FOLLOWUP_SOURCES: FollowUpSource[] = ['CASE', 'COUNSELING', 'SERVICE'];
const VALID_FOLLOWUP_STATUSES: FollowUpStatus[] = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE', 'CANCELLED'];
const VALID_MONITORING_PROGRESS: MonitoringProgress[] = [
  'BELUM_ADA_PERUBAHAN', 'MULAI_BERKEMBANG', 'BERKEMBANG', 'SIGNIFIKAN', 'PERLU_PENANGANAN_LANJUT',
];

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function nullableStr(value: unknown): string | null {
  const s = str(value);
  return s.length > 0 ? s : null;
}

function parseIntOpt(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number.parseInt(String(value), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createCoreBkRouter(deps: CoreBkRouterDeps): express.Router {
  const router = express.Router();
  const { coreBk, masterData, users, requireAuth, requirePermission, sendSuccess, sendError, recordAudit } = deps;

  let nextCategoryId = Math.max(0, ...coreBk.categories.map((c) => c.id)) + 1;
  let nextReportId = Math.max(0, ...coreBk.problemReports.map((r) => r.id)) + 1;
  let nextCaseId = Math.max(0, ...coreBk.cases.map((c) => c.id)) + 1;
  let nextNoteId = Math.max(0, ...coreBk.caseNotes.map((n) => n.id)) + 1;
  let nextCounselingId = Math.max(0, ...coreBk.counselingSessions.map((c) => c.id)) + 1;
  let nextCounselingParticipantId = Math.max(0, ...coreBk.counselingParticipants.map((p) => p.id)) + 1;
  let nextServiceId = Math.max(0, ...coreBk.services.map((s) => s.id)) + 1;
  let nextServiceParticipantId = Math.max(0, ...coreBk.serviceParticipants.map((p) => p.id)) + 1;
  let nextFollowUpId = Math.max(0, ...coreBk.followUps.map((f) => f.id)) + 1;
  let nextMonitoringId = Math.max(0, ...coreBk.monitorings.map((m) => m.id)) + 1;

  function findActor(req: AuthedRequest): PreviewUser | null {
    const id = req.authUser?.id;
    return id ? users.find((u) => u.id === id) ?? null : null;
  }

  function findUserName(userId: number | null): string | null {
    if (!userId) return null;
    return users.find((u) => u.id === userId)?.full_name ?? null;
  }

  function buildScope(req: AuthedRequest): ScopeContext {
    const activeYear = masterData.academicYears.find((y) => y.is_active) ?? null;
    return {
      roleCode: req.authUser?.role_code ?? '',
      userId: req.authUser?.id ?? 0,
      activeAcademicYearId: activeYear?.id ?? null,
      teachers: masterData.teachers,
      assignments: masterData.classTeacherAssignments,
      parents: masterData.parents,
      studentParents: masterData.studentParents,
      students: masterData.students,
    };
  }

  function nextDocNumber(prefix: string, currentCount: number): string {
    const year = new Date().getFullYear();
    return `${prefix}-${year}-${String(currentCount + 1).padStart(4, '0')}`;
  }

  function isSensitiveAllowed(req: AuthedRequest): boolean {
    return hasSensitiveBkAccess(req.authUser?.role_code ?? '', req.authPermissions ?? []);
  }

  function hydrateCounselingParticipants(sessionId: number) {
    return coreBk.counselingParticipants
      .filter((p) => p.counseling_session_id === sessionId)
      .map((p) => {
        const student = masterData.students.find((s) => s.id === p.student_id);
        const cls = student?.current_class_id
          ? masterData.classes.find((c) => c.id === student.current_class_id)
          : null;
        return {
          id: p.id,
          student_id: p.student_id,
          student_nis: student?.nis ?? '—',
          student_name: student?.full_name ?? '—',
          class_name: cls?.name ?? null,
          attendance_status: p.attendance_status,
          participant_note: p.participant_note,
        };
      });
  }

  function hydrateServiceParticipants(serviceId: number) {
    return coreBk.serviceParticipants
      .filter((p) => p.service_id === serviceId)
      .map((p) => {
        const student = masterData.students.find((s) => s.id === p.student_id);
        const cls = student?.current_class_id
          ? masterData.classes.find((c) => c.id === student.current_class_id)
          : null;
        return {
          id: p.id,
          student_id: p.student_id,
          student_nis: student?.nis ?? '—',
          student_name: student?.full_name ?? '—',
          class_name: cls?.name ?? null,
          attendance_status: p.attendance_status,
          notes: p.notes,
        };
      });
  }

  // ── 1. MASTER KATEGORI MASALAH BK ──────────────────────────────────────────
  router.get('/bk/categories', requireAuth, requirePermission('bk.categories.view'), (req, res) => {
    const includeInactive = String(req.query.include_inactive ?? '0') === '1';
    const items = coreBk.categories
      .filter((c) => c.deleted_at === null && (includeInactive || c.is_active))
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
    sendSuccess(res, { items }, 'Daftar kategori masalah BK berhasil dimuat.');
  });

  router.post('/bk/categories', requireAuth, requirePermission('bk.categories.manage'), (req: AuthedRequest, res) => {
    const code = str(req.body?.code).toUpperCase();
    const name = str(req.body?.name);
    const description = nullableStr(req.body?.description);
    const sortOrder = Math.max(1, Number.parseInt(String(req.body?.sort_order ?? '100'), 10) || 100);
    const isActive = req.body?.is_active !== undefined ? Boolean(req.body.is_active) : true;

    const errors: Record<string, string> = {};
    if (code.length < 2 || code.length > 40) errors.code = 'Kode kategori wajib diisi (2–40 karakter).';
    if (name.length < 2 || name.length > 120) errors.name = 'Nama kategori wajib diisi (2–120 karakter).';
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data kategori masalah tidak valid.', 422, errors);
      return;
    }
    if (coreBk.categories.some((c) => c.deleted_at === null && c.code === code)) {
      sendError(res, 'Kode kategori sudah terdaftar.', 422, { code: 'Kode kategori sudah digunakan.' });
      return;
    }

    const now = new Date().toISOString();
    const id = nextCategoryId++;
    coreBk.categories.push({ id, code, name, description, is_active: isActive, sort_order: sortOrder, created_at: now, updated_at: now, deleted_at: null });
    recordAudit(req, 'bk.category.created', findActor(req), 'bk_case_category', id);
    sendSuccess(res, { id, code, name }, 'Kategori masalah berhasil ditambahkan.', 201);
  });

  router.put('/bk/categories/:id', requireAuth, requirePermission('bk.categories.manage'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = coreBk.categories.find((c) => c.id === id && c.deleted_at === null);
    if (!existing) {
      sendError(res, 'Kategori masalah tidak ditemukan.', 404);
      return;
    }
    existing.name = str(req.body?.name, existing.name);
    existing.description = req.body?.description !== undefined ? nullableStr(req.body.description) : existing.description;
    existing.sort_order = Math.max(1, Number.parseInt(String(req.body?.sort_order ?? existing.sort_order), 10) || existing.sort_order);
    existing.is_active = req.body?.is_active !== undefined ? Boolean(req.body.is_active) : existing.is_active;
    existing.updated_at = new Date().toISOString();

    recordAudit(req, 'bk.category.updated', findActor(req), 'bk_case_category', id);
    sendSuccess(res, { id, name: existing.name, is_active: existing.is_active }, 'Kategori masalah berhasil diperbarui.');
  });

  router.delete('/bk/categories/:id', requireAuth, requirePermission('bk.categories.manage'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = coreBk.categories.find((c) => c.id === id && c.deleted_at === null);
    if (!existing) {
      sendError(res, 'Kategori masalah tidak ditemukan.', 404);
      return;
    }
    existing.is_active = false;
    existing.deleted_at = new Date().toISOString();
    recordAudit(req, 'bk.category.deleted', findActor(req), 'bk_case_category', id);
    sendSuccess(res, { id }, 'Kategori masalah berhasil dinonaktifkan.');
  });

  // ── 2. LAPORAN MASALAH ─────────────────────────────────────────────────────
  router.get('/bk/problem-reports', requireAuth, requirePermission('bk.problem_reports.view'), (req: AuthedRequest, res) => {
    const page = Number.parseInt(String(req.query.page ?? '1'), 10) || 1;
    const limit = Number.parseInt(String(req.query.limit ?? '15'), 10) || 15;
    const search = str(req.query.search).toLowerCase();
    const status = str(req.query.status).toUpperCase();
    const urgency = str(req.query.urgency).toUpperCase();
    const categoryId = parseIntOpt(req.query.category_id);
    const studentId = parseIntOpt(req.query.student_id);

    const scoped = filterProblemReportsByRoleScope(coreBk.problemReports, buildScope(req));
    const items = scoped
      .map((r) => {
        const student = masterData.students.find((s) => s.id === r.student_id);
        const cls = student?.current_class_id ? masterData.classes.find((c) => c.id === student.current_class_id) : null;
        const category = coreBk.categories.find((cat) => cat.id === r.category_id);
        return {
          ...r,
          student_nis: student?.nis ?? '—',
          student_name: student?.full_name ?? '—',
          class_name: cls?.name ?? null,
          category_name: category?.name ?? 'Lainnya',
          reviewed_by_name: findUserName(r.reviewed_by),
        };
      })
      .filter((r) => !search || r.report_number.toLowerCase().includes(search) || r.title.toLowerCase().includes(search) || r.student_name.toLowerCase().includes(search) || r.student_nis.toLowerCase().includes(search))
      .filter((r) => !status || r.status === status)
      .filter((r) => !urgency || r.urgency === urgency)
      .filter((r) => !categoryId || r.category_id === categoryId)
      .filter((r) => !studentId || r.student_id === studentId)
      .sort((a, b) => b.report_date.localeCompare(a.report_date) || b.id - a.id);

    sendSuccess(res, paginateItems(items, page, limit), 'Daftar laporan masalah berhasil dimuat.');
  });

  router.get('/bk/problem-reports/:id', requireAuth, requirePermission('bk.problem_reports.view'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const report = coreBk.problemReports.find((r) => r.id === id && r.deleted_at === null);
    if (!report) {
      sendError(res, 'Laporan masalah tidak ditemukan.', 404);
      return;
    }
    const allowed = filterProblemReportsByRoleScope([report], buildScope(req));
    if (allowed.length === 0) {
      sendError(res, 'Anda tidak memiliki izin mengakses laporan masalah ini.', 403);
      return;
    }
    const student = masterData.students.find((s) => s.id === report.student_id);
    const cls = student?.current_class_id ? masterData.classes.find((c) => c.id === student.current_class_id) : null;
    const category = coreBk.categories.find((c) => c.id === report.category_id);
    sendSuccess(res, {
      ...report,
      student_nis: student?.nis ?? '—',
      student_name: student?.full_name ?? '—',
      class_name: cls?.name ?? null,
      category_name: category?.name ?? 'Lainnya',
      reviewed_by_name: findUserName(report.reviewed_by),
    }, 'Detail laporan masalah berhasil dimuat.');
  });

  router.post('/bk/problem-reports', requireAuth, requirePermission('bk.problem_reports.create'), (req: AuthedRequest, res) => {
    const studentId = parseIntOpt(req.body?.student_id) ?? 0;
    const categoryId = parseIntOpt(req.body?.category_id) ?? 0;
    const title = str(req.body?.title);
    const description = str(req.body?.description);
    const reportDate = str(req.body?.report_date, todayIso()) || todayIso();
    const urgency = str(req.body?.urgency, 'SEDANG').toUpperCase() as CasePriority;
    const roleCode = req.authUser?.role_code ?? '';
    const defaultRepType = (VALID_REPORTER_TYPES.includes(roleCode as ReporterType) ? roleCode : 'LAINNYA') as ReporterType;
    const reporterType = str(req.body?.reporter_type, defaultRepType).toUpperCase() as ReporterType;
    const reporterName = str(req.body?.reporter_name, req.authUser?.full_name ?? 'Pelapor');

    const errors: Record<string, string> = {};
    if (studentId <= 0) errors.student_id = 'Siswa wajib dipilih dari Master Data.';
    if (categoryId <= 0) errors.category_id = 'Kategori masalah wajib dipilih.';
    if (title.length < 4 || title.length > 200) errors.title = 'Judul laporan wajib diisi (4–200 karakter).';
    if (description.length < 10) errors.description = 'Deskripsi laporan minimal 10 karakter.';
    if (!VALID_PRIORITIES.includes(urgency)) errors.urgency = 'Urgensi tidak valid.';
    if (!VALID_REPORTER_TYPES.includes(reporterType)) errors.reporter_type = 'Jenis pelapor tidak valid.';
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data laporan masalah tidak valid.', 422, errors);
      return;
    }

    const student = masterData.students.find((s) => s.id === studentId && s.deleted_at === null);
    if (!student) {
      sendError(res, 'Siswa tidak ditemukan pada Master Data.', 404);
      return;
    }
    const scope = buildScope(req);
    if (roleCode !== 'GURU_MAPEL' && !canAccessStudentByRole(student, scope)) {
      sendError(res, 'Anda tidak memiliki izin membuat laporan untuk siswa tersebut.', 403);
      return;
    }

    const now = new Date().toISOString();
    const id = nextReportId++;
    const reportNumber = nextDocNumber('LAP', coreBk.problemReports.length);
    coreBk.problemReports.push({
      id,
      report_number: reportNumber,
      student_id: studentId,
      reporter_user_id: req.authUser?.id ?? null,
      reporter_type: reporterType,
      reporter_name: reporterName,
      category_id: categoryId,
      report_date: reportDate,
      title,
      description,
      urgency,
      status: 'BARU',
      reviewed_by: null,
      reviewed_at: null,
      review_notes: null,
      converted_case_id: null,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });

    recordAudit(req, 'bk.problem_report.created', findActor(req), 'bk_problem_report', id);
    sendSuccess(res, { id, report_number: reportNumber, status: 'BARU' }, 'Laporan masalah berhasil dikirim.', 201);
  });

  router.put('/bk/problem-reports/:id', requireAuth, requirePermission('bk.problem_reports.update'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = coreBk.problemReports.find((r) => r.id === id && r.deleted_at === null);
    if (!existing) {
      sendError(res, 'Laporan masalah tidak ditemukan.', 404);
      return;
    }

    let status = str(req.body?.status, existing.status).toUpperCase() as ReportStatus;
    const urgency = str(req.body?.urgency, existing.urgency).toUpperCase() as CasePriority;
    const reviewNotes = req.body?.review_notes !== undefined ? nullableStr(req.body.review_notes) : existing.review_notes;
    const convertToCase = Boolean(req.body?.convert_to_case);

    if (!VALID_REPORT_STATUSES.includes(status)) {
      sendError(res, 'Status laporan tidak valid.', 422, { status: 'Status tidak valid.' });
      return;
    }
    if (!VALID_PRIORITIES.includes(urgency)) {
      sendError(res, 'Urgensi tidak valid.', 422, { urgency: 'Urgensi tidak valid.' });
      return;
    }

    const now = new Date().toISOString();
    let convertedCaseId = existing.converted_case_id;

    if (convertToCase && convertedCaseId === null) {
      if (!req.authPermissions?.includes('bk.cases.create')) {
        sendError(res, 'Anda tidak memiliki izin mengonversi laporan menjadi kasus BK.', 403);
        return;
      }
      const newCaseId = nextCaseId++;
      const caseNumber = nextDocNumber('KSS', coreBk.cases.length);
      coreBk.cases.push({
        id: newCaseId,
        case_number: caseNumber,
        student_id: existing.student_id,
        problem_report_id: existing.id,
        category_id: existing.category_id,
        title: existing.title,
        initial_description: existing.description,
        identification: null,
        initial_assessment: null,
        priority: urgency,
        status: 'OPEN',
        assigned_counselor_id: req.authUser?.id ?? null,
        opened_at: now,
        closed_at: null,
        resolution_result: null,
        resolution_evaluation: null,
        resolution_recommendation: null,
        referral_reason: null,
        referred_at: null,
        created_by: req.authUser?.id ?? null,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      });
      convertedCaseId = newCaseId;
      status = 'DIUBAH_MENJADI_KASUS';
      recordAudit(req, 'bk.case.created_from_report', findActor(req), 'bk_case', newCaseId);
    }

    existing.status = status;
    existing.urgency = urgency;
    existing.review_notes = reviewNotes;
    existing.reviewed_by = req.authUser?.id ?? null;
    existing.reviewed_at = now;
    existing.converted_case_id = convertedCaseId;
    existing.updated_at = now;

    recordAudit(req, 'bk.problem_report.updated', findActor(req), 'bk_problem_report', id);
    sendSuccess(
      res,
      { id, status, converted_case_id: convertedCaseId },
      convertToCase ? 'Laporan berhasil dikonversi menjadi Kasus BK.' : 'Status laporan masalah berhasil diperbarui.'
    );
  });

  // ── 3. KASUS BK ────────────────────────────────────────────────────────────
  router.get('/bk/cases', requireAuth, requirePermission('bk.cases.view'), (req: AuthedRequest, res) => {
    const page = Number.parseInt(String(req.query.page ?? '1'), 10) || 1;
    const limit = Number.parseInt(String(req.query.limit ?? '15'), 10) || 15;
    const search = str(req.query.search).toLowerCase();
    const categoryId = parseIntOpt(req.query.category_id);
    const priority = str(req.query.priority).toUpperCase();
    const status = str(req.query.status).toUpperCase();
    const activeOnly = String(req.query.active_only ?? '0') === '1';
    const gradeLevel = str(req.query.grade_level);
    const classId = parseIntOpt(req.query.class_id);
    const counselorId = parseIntOpt(req.query.counselor_id);
    const studentId = parseIntOpt(req.query.student_id);
    const dateFrom = str(req.query.date_from);
    const dateTo = str(req.query.date_to);

    const priorityOrder: Record<CasePriority, number> = { DARURAT: 0, TINGGI: 1, SEDANG: 2, RENDAH: 3 };
    const scoped = filterCasesByRoleScope(coreBk.cases, buildScope(req));

    const items = scoped
      .map((c) => {
        const student = masterData.students.find((s) => s.id === c.student_id);
        const cls = student?.current_class_id ? masterData.classes.find((cl) => cl.id === student.current_class_id) : null;
        const cat = coreBk.categories.find((k) => k.id === c.category_id);
        const enriched = {
          ...c,
          student_nis: student?.nis ?? '—',
          student_nisn: student?.nisn ?? null,
          student_name: student?.full_name ?? '—',
          class_id: cls?.id ?? null,
          class_name: cls?.name ?? null,
          grade_level: cls?.grade_level ?? null,
          category_name: cat?.name ?? 'Lainnya',
          counselor_name: findUserName(c.assigned_counselor_id),
        };
        return sanitizeCaseForRole(enriched, req.authUser?.role_code ?? '', req.authPermissions ?? []);
      })
      .filter((c) => {
        if (!search) return true;
        return (
          c.case_number.toLowerCase().includes(search) ||
          c.title.toLowerCase().includes(search) ||
          c.student_name.toLowerCase().includes(search) ||
          c.student_nis.toLowerCase().includes(search) ||
          (c.student_nisn?.toLowerCase().includes(search) ?? false)
        );
      })
      .filter((c) => !categoryId || c.category_id === categoryId)
      .filter((c) => !priority || c.priority === priority)
      .filter((c) => {
        if (status) return c.status === status;
        if (activeOnly) return c.status !== 'RESOLVED' && c.status !== 'REFERRED' && c.status !== 'CLOSED';
        return true;
      })
      .filter((c) => !gradeLevel || c.grade_level === gradeLevel)
      .filter((c) => !classId || c.class_id === classId)
      .filter((c) => !counselorId || c.assigned_counselor_id === counselorId)
      .filter((c) => !studentId || c.student_id === studentId)
      .filter((c) => !dateFrom || c.opened_at.slice(0, 10) >= dateFrom)
      .filter((c) => !dateTo || c.opened_at.slice(0, 10) <= dateTo)
      .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority] || b.opened_at.localeCompare(a.opened_at));

    sendSuccess(res, paginateItems(items, page, limit), 'Daftar kasus BK berhasil dimuat.');
  });

  router.get('/bk/cases/:id', requireAuth, requirePermission('bk.cases.view'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const bkCase = coreBk.cases.find((c) => c.id === id && c.deleted_at === null);
    if (!bkCase) {
      sendError(res, 'Kasus BK tidak ditemukan.', 404);
      return;
    }
    const allowed = filterCasesByRoleScope([bkCase], buildScope(req));
    if (allowed.length === 0) {
      sendError(res, 'Anda tidak memiliki izin mengakses detail kasus siswa ini.', 403);
      return;
    }

    const sensitive = isSensitiveAllowed(req);
    const student = masterData.students.find((s) => s.id === bkCase.student_id);
    const cls = student?.current_class_id ? masterData.classes.find((c) => c.id === student.current_class_id) : null;
    const cat = coreBk.categories.find((c) => c.id === bkCase.category_id);
    const report = bkCase.problem_report_id
      ? coreBk.problemReports.find((r) => r.id === bkCase.problem_report_id && r.deleted_at === null) ?? null
      : null;

    const notes = sensitive
      ? coreBk.caseNotes
          .filter((n) => n.case_id === id && n.deleted_at === null)
          .map((n) => ({ ...n, author_name: findUserName(n.author_id) ?? 'Guru BK' }))
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
      : [];

    const counselings = sensitive && req.authPermissions?.includes('bk.counseling.view')
      ? coreBk.counselingSessions
          .filter((cs) => cs.case_id === id && cs.deleted_at === null)
          .map((cs) => ({
            ...cs,
            counselor_name: findUserName(cs.counselor_id) ?? 'Guru BK',
            participants: hydrateCounselingParticipants(cs.id),
          }))
          .sort((a, b) => b.session_date.localeCompare(a.session_date))
      : [];

    const services = coreBk.services
      .filter((sv) => sv.case_id === id && sv.deleted_at === null)
      .map((sv) => ({
        ...sv,
        counselor_name: findUserName(sv.counselor_id) ?? 'Guru BK',
        participants: hydrateServiceParticipants(sv.id),
      }))
      .sort((a, b) => b.service_date.localeCompare(a.service_date));

    const today = todayIso();
    const followUps = coreBk.followUps
      .filter((fu) => fu.case_id === id && fu.deleted_at === null)
      .map((fu) => ({
        ...fu,
        responsible_name: findUserName(fu.responsible_user_id) ?? 'Guru BK',
        effective_status: computeEffectiveFollowUpStatus(fu.status, fu.due_date, today),
      }))
      .sort((a, b) => a.due_date.localeCompare(b.due_date));

    const monitorings = coreBk.monitorings
      .filter((m) => m.case_id === id && m.deleted_at === null)
      .map((m) => ({
        ...m,
        created_by_name: findUserName(m.created_by) ?? 'Guru BK',
      }))
      .sort((a, b) => b.monitoring_date.localeCompare(a.monitoring_date) || b.id - a.id);

    const timeline = buildCaseTimeline({
      bkCase,
      report,
      notes,
      counselings,
      services,
      followUps,
      monitorings,
      includeSensitive: sensitive,
    });

    const sanitized = sanitizeCaseForRole(
      {
        ...bkCase,
        student_nis: student?.nis ?? '—',
        student_nisn: student?.nisn ?? null,
        student_name: student?.full_name ?? '—',
        class_name: cls?.name ?? null,
        grade_level: cls?.grade_level ?? null,
        category_name: cat?.name ?? 'Lainnya',
        counselor_name: findUserName(bkCase.assigned_counselor_id),
      },
      req.authUser?.role_code ?? '',
      req.authPermissions ?? []
    );

    sendSuccess(
      res,
      {
        ...sanitized,
        notes,
        counseling_sessions: counselings,
        services,
        follow_ups: followUps,
        monitorings,
        timeline,
        counts: {
          notes: sensitive ? notes.length : null,
          counseling_sessions: sensitive ? counselings.length : null,
          services: services.length,
          follow_ups: followUps.length,
          monitorings: monitorings.length,
        },
      },
      'Detail kasus BK berhasil dimuat.'
    );
  });

  router.post('/bk/cases', requireAuth, requirePermission('bk.cases.create'), (req: AuthedRequest, res) => {
    const studentId = parseIntOpt(req.body?.student_id) ?? 0;
    const categoryId = parseIntOpt(req.body?.category_id) ?? 0;
    const problemReportId = parseIntOpt(req.body?.problem_report_id);
    const title = str(req.body?.title);
    const initialDescription = str(req.body?.initial_description);
    const identification = nullableStr(req.body?.identification);
    const initialAssessment = nullableStr(req.body?.initial_assessment);
    const priority = str(req.body?.priority, 'SEDANG').toUpperCase() as CasePriority;
    const assignedCounselorId = parseIntOpt(req.body?.assigned_counselor_id) ?? req.authUser?.id ?? null;

    const errors: Record<string, string> = {};
    if (studentId <= 0) errors.student_id = 'Siswa wajib dipilih dari Master Data.';
    if (categoryId <= 0) errors.category_id = 'Kategori masalah wajib dipilih.';
    if (title.length < 4 || title.length > 200) errors.title = 'Judul kasus wajib diisi (4–200 karakter).';
    if (initialDescription.length < 10) errors.initial_description = 'Deskripsi awal minimal 10 karakter.';
    if (!VALID_PRIORITIES.includes(priority)) errors.priority = 'Prioritas tidak valid.';
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data kasus BK tidak valid.', 422, errors);
      return;
    }

    const now = new Date().toISOString();
    const id = nextCaseId++;
    const caseNumber = nextDocNumber('KSS', coreBk.cases.length);
    coreBk.cases.push({
      id,
      case_number: caseNumber,
      student_id: studentId,
      problem_report_id: problemReportId,
      category_id: categoryId,
      title,
      initial_description: initialDescription,
      identification,
      initial_assessment: initialAssessment,
      priority,
      status: 'OPEN',
      assigned_counselor_id: assignedCounselorId,
      opened_at: now,
      closed_at: null,
      resolution_result: null,
      resolution_evaluation: null,
      resolution_recommendation: null,
      referral_reason: null,
      referred_at: null,
      created_by: req.authUser?.id ?? null,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });

    if (problemReportId) {
      const rep = coreBk.problemReports.find((r) => r.id === problemReportId);
      if (rep) {
        rep.status = 'DIUBAH_MENJADI_KASUS';
        rep.converted_case_id = id;
        rep.updated_at = now;
      }
    }

    recordAudit(req, 'bk.case.created', findActor(req), 'bk_case', id);
    sendSuccess(res, { id, case_number: caseNumber, status: 'OPEN' }, 'Kasus BK berhasil dibuat.', 201);
  });

  router.put('/bk/cases/:id', requireAuth, requirePermission('bk.cases.update'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = coreBk.cases.find((c) => c.id === id && c.deleted_at === null);
    if (!existing) {
      sendError(res, 'Kasus BK tidak ditemukan.', 404);
      return;
    }

    const prevStatus = existing.status;
    const status = str(req.body?.status, existing.status).toUpperCase() as CaseStatus;
    const priority = str(req.body?.priority, existing.priority).toUpperCase() as CasePriority;

    if (!VALID_CASE_STATUSES.includes(status)) {
      sendError(res, 'Status kasus tidak valid.', 422, { status: 'Status tidak valid.' });
      return;
    }
    if (!VALID_PRIORITIES.includes(priority)) {
      sendError(res, 'Prioritas kasus tidak valid.', 422, { priority: 'Prioritas tidak valid.' });
      return;
    }

    const resolutionResult = req.body?.resolution_result !== undefined ? nullableStr(req.body.resolution_result) : existing.resolution_result;
    const resolutionEvaluation = req.body?.resolution_evaluation !== undefined ? nullableStr(req.body.resolution_evaluation) : existing.resolution_evaluation;
    const resolutionRecommendation = req.body?.resolution_recommendation !== undefined ? nullableStr(req.body.resolution_recommendation) : existing.resolution_recommendation;
    const referralReason = req.body?.referral_reason !== undefined ? nullableStr(req.body.referral_reason) : existing.referral_reason;

    if (status === 'RESOLVED' || status === 'CLOSED') {
      const errs = validateCaseResolution({
        resolution_result: resolutionResult,
        resolution_evaluation: resolutionEvaluation,
        resolution_recommendation: resolutionRecommendation,
      });
      if (Object.keys(errs).length > 0) {
        sendError(res, 'Data penyelesaian kasus belum lengkap.', 422, errs);
        return;
      }
    }

    if (status === 'REFERRED') {
      const errs = validateCaseReferral({
        referral_reason: referralReason,
        resolution_recommendation: resolutionRecommendation,
      });
      if (Object.keys(errs).length > 0) {
        sendError(res, 'Data rujukan dasar belum lengkap.', 422, errs);
        return;
      }
    }

    const now = new Date().toISOString();
    existing.category_id = parseIntOpt(req.body?.category_id) ?? existing.category_id;
    existing.title = str(req.body?.title, existing.title);
    existing.initial_description = str(req.body?.initial_description, existing.initial_description);
    existing.identification = req.body?.identification !== undefined ? nullableStr(req.body.identification) : existing.identification;
    existing.initial_assessment = req.body?.initial_assessment !== undefined ? nullableStr(req.body.initial_assessment) : existing.initial_assessment;
    existing.priority = priority;
    existing.status = status;
    existing.assigned_counselor_id = req.body?.assigned_counselor_id !== undefined
      ? parseIntOpt(req.body.assigned_counselor_id)
      : existing.assigned_counselor_id;
    existing.resolution_result = resolutionResult;
    existing.resolution_evaluation = resolutionEvaluation;
    existing.resolution_recommendation = resolutionRecommendation;
    existing.referral_reason = referralReason;
    existing.closed_at = status === 'RESOLVED' || status === 'CLOSED' ? (existing.closed_at ?? now) : null;
    existing.referred_at = status === 'REFERRED' ? (existing.referred_at ?? now) : existing.referred_at;
    existing.updated_at = now;

    recordAudit(req, prevStatus !== status ? 'bk.case.status_changed' : 'bk.case.updated', findActor(req), 'bk_case', id);
    sendSuccess(res, { id, status, priority }, 'Data kasus BK berhasil diperbarui.');
  });

  // ── 4. CATATAN KASUS (SENSITIF — HANYA GURU BK & SUPER ADMIN) ──────────────
  router.get('/bk/cases/:id/notes', requireAuth, requirePermission('bk.case_notes.view'), (req: AuthedRequest, res) => {
    if (!isSensitiveAllowed(req)) {
      sendError(res, 'Catatan kasus bersifat rahasia dan hanya dapat diakses Guru BK berwenang.', 403);
      return;
    }
    const caseId = Number.parseInt(String(req.params.id), 10);
    const items = coreBk.caseNotes
      .filter((n) => n.case_id === caseId && n.deleted_at === null)
      .map((n) => ({ ...n, author_name: findUserName(n.author_id) ?? 'Guru BK' }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    sendSuccess(res, { items }, 'Daftar catatan kasus berhasil dimuat.');
  });

  router.post('/bk/cases/:id/notes', requireAuth, requirePermission('bk.case_notes.create'), (req: AuthedRequest, res) => {
    if (!isSensitiveAllowed(req)) {
      sendError(res, 'Anda tidak memiliki izin menambahkan catatan kasus rahasia.', 403);
      return;
    }
    const caseId = Number.parseInt(String(req.params.id), 10);
    const noteType = str(req.body?.note_type, 'OBSERVASI').toUpperCase() as CaseNoteType;
    const noteContent = str(req.body?.note_content);
    const isConfidential = req.body?.is_confidential !== undefined ? Boolean(req.body.is_confidential) : true;

    const errors: Record<string, string> = {};
    if (!VALID_NOTE_TYPES.includes(noteType)) errors.note_type = 'Jenis catatan kasus tidak valid.';
    if (noteContent.length < 5) errors.note_content = 'Isi catatan kasus minimal 5 karakter.';
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data catatan kasus tidak valid.', 422, errors);
      return;
    }

    const now = new Date().toISOString();
    const id = nextNoteId++;
    coreBk.caseNotes.push({
      id,
      case_id: caseId,
      author_id: req.authUser!.id,
      note_type: noteType,
      note_content: noteContent,
      is_confidential: isConfidential,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });

    // PRIVASI KETAT: Hanya metadata aksi — isi note_content TIDAK PERNAH dicatat ke audit log
    recordAudit(req, 'bk.case_note.created', findActor(req), 'bk_case_note', id);
    sendSuccess(res, { id, case_id: caseId, note_type: noteType }, 'Catatan kasus berhasil ditambahkan.', 201);
  });

  router.put('/bk/cases/:id/notes/:noteId', requireAuth, requirePermission('bk.case_notes.update'), (req: AuthedRequest, res) => {
    if (!isSensitiveAllowed(req)) {
      sendError(res, 'Anda tidak memiliki izin mengubah catatan kasus.', 403);
      return;
    }
    const caseId = Number.parseInt(String(req.params.id), 10);
    const noteId = Number.parseInt(String(req.params.noteId), 10);
    const existing = coreBk.caseNotes.find((n) => n.id === noteId && n.case_id === caseId && n.deleted_at === null);
    if (!existing) {
      sendError(res, 'Catatan kasus tidak ditemukan.', 404);
      return;
    }
    const noteType = str(req.body?.note_type, existing.note_type).toUpperCase() as CaseNoteType;
    existing.note_type = VALID_NOTE_TYPES.includes(noteType) ? noteType : existing.note_type;
    existing.note_content = str(req.body?.note_content, existing.note_content);
    existing.is_confidential = req.body?.is_confidential !== undefined ? Boolean(req.body.is_confidential) : existing.is_confidential;
    existing.updated_at = new Date().toISOString();

    recordAudit(req, 'bk.case_note.updated', findActor(req), 'bk_case_note', noteId);
    sendSuccess(res, { id: noteId }, 'Catatan kasus berhasil diperbarui.');
  });

  router.delete('/bk/cases/:id/notes/:noteId', requireAuth, requirePermission('bk.case_notes.delete'), (req: AuthedRequest, res) => {
    if (!isSensitiveAllowed(req)) {
      sendError(res, 'Anda tidak memiliki izin menghapus catatan kasus.', 403);
      return;
    }
    const caseId = Number.parseInt(String(req.params.id), 10);
    const noteId = Number.parseInt(String(req.params.noteId), 10);
    const existing = coreBk.caseNotes.find((n) => n.id === noteId && n.case_id === caseId && n.deleted_at === null);
    if (!existing) {
      sendError(res, 'Catatan kasus tidak ditemukan.', 404);
      return;
    }
    existing.deleted_at = new Date().toISOString();
    recordAudit(req, 'bk.case_note.deleted', findActor(req), 'bk_case_note', noteId);
    sendSuccess(res, { id: noteId }, 'Catatan kasus berhasil dihapus secara lunak.');
  });

  // ── 5. KONSELING INDIVIDU & KELOMPOK (SENSITIF) ────────────────────────────
  router.get('/bk/counseling', requireAuth, requirePermission('bk.counseling.view'), (req: AuthedRequest, res) => {
    if (!isSensitiveAllowed(req)) {
      sendError(res, 'Data konseling bersifat rahasia dan hanya dapat diakses oleh Guru BK berwenang.', 403);
      return;
    }
    const page = Number.parseInt(String(req.query.page ?? '1'), 10) || 1;
    const limit = Number.parseInt(String(req.query.limit ?? '15'), 10) || 15;
    const sessionType = str(req.query.session_type).toUpperCase();
    const studentId = parseIntOpt(req.query.student_id);
    const caseId = parseIntOpt(req.query.case_id);
    const search = str(req.query.search).toLowerCase();

    const items = coreBk.counselingSessions
      .filter((cs) => cs.deleted_at === null)
      .filter((cs) => !sessionType || cs.session_type === sessionType)
      .filter((cs) => !caseId || cs.case_id === caseId)
      .filter((cs) => {
        if (!studentId) return true;
        if (cs.student_id === studentId) return true;
        return coreBk.counselingParticipants.some((p) => p.counseling_session_id === cs.id && p.student_id === studentId);
      })
      .map((cs) => {
        const student = cs.student_id ? masterData.students.find((s) => s.id === cs.student_id) : null;
        const cls = student?.current_class_id ? masterData.classes.find((c) => c.id === student.current_class_id) : null;
        const bkCase = cs.case_id ? coreBk.cases.find((c) => c.id === cs.case_id) : null;
        const participants = hydrateCounselingParticipants(cs.id);
        return {
          ...cs,
          student_nis: student?.nis ?? null,
          student_name: student?.full_name ?? null,
          class_name: cls?.name ?? null,
          case_number: bkCase?.case_number ?? null,
          counselor_name: findUserName(cs.counselor_id) ?? 'Guru BK',
          participant_count: participants.length,
          participants,
        };
      })
      .filter((cs) => {
        if (!search) return true;
        return (
          cs.session_number.toLowerCase().includes(search) ||
          cs.topic.toLowerCase().includes(search) ||
          (cs.student_name?.toLowerCase().includes(search) ?? false) ||
          cs.participants.some((p) => p.student_name.toLowerCase().includes(search))
        );
      })
      .sort((a, b) => b.session_date.localeCompare(a.session_date) || b.start_time.localeCompare(a.start_time));

    sendSuccess(res, paginateItems(items, page, limit), 'Daftar sesi konseling berhasil dimuat.');
  });

  router.get('/bk/counseling/:id', requireAuth, requirePermission('bk.counseling.view'), (req: AuthedRequest, res) => {
    if (!isSensitiveAllowed(req)) {
      sendError(res, 'Anda tidak memiliki izin mengakses detail sesi konseling.', 403);
      return;
    }
    const id = Number.parseInt(String(req.params.id), 10);
    const cs = coreBk.counselingSessions.find((s) => s.id === id && s.deleted_at === null);
    if (!cs) {
      sendError(res, 'Sesi konseling tidak ditemukan.', 404);
      return;
    }
    const student = cs.student_id ? masterData.students.find((s) => s.id === cs.student_id) : null;
    const cls = student?.current_class_id ? masterData.classes.find((c) => c.id === student.current_class_id) : null;
    const bkCase = cs.case_id ? coreBk.cases.find((c) => c.id === cs.case_id) : null;
    sendSuccess(res, {
      ...cs,
      student_nis: student?.nis ?? null,
      student_name: student?.full_name ?? null,
      class_name: cls?.name ?? null,
      case_number: bkCase?.case_number ?? null,
      counselor_name: findUserName(cs.counselor_id) ?? 'Guru BK',
      participants: hydrateCounselingParticipants(id),
    }, 'Detail sesi konseling berhasil dimuat.');
  });

  router.post('/bk/counseling', requireAuth, requirePermission('bk.counseling.create'), (req: AuthedRequest, res) => {
    if (!isSensitiveAllowed(req)) {
      sendError(res, 'Anda tidak memiliki izin mencatat sesi konseling.', 403);
      return;
    }
    const sessionType = str(req.body?.session_type, 'INDIVIDU').toUpperCase() as CounselingType;
    const caseId = parseIntOpt(req.body?.case_id);
    const studentId = parseIntOpt(req.body?.student_id);
    const participantIds = Array.isArray(req.body?.participant_student_ids)
      ? (req.body.participant_student_ids as unknown[]).map((v) => parseIntOpt(v)).filter((v): v is number => v !== null)
      : [];
    const sessionDate = str(req.body?.session_date, todayIso()) || todayIso();
    const startTime = str(req.body?.start_time, '09:00') || '09:00';
    const endTime = nullableStr(req.body?.end_time);
    const location = str(req.body?.location, 'Ruang BK') || 'Ruang BK';
    const topic = str(req.body?.topic);
    const processSummary = str(req.body?.process_summary);
    const resultSummary = nullableStr(req.body?.result_summary);
    const followUpPlan = nullableStr(req.body?.follow_up_plan);
    const confidentiality = str(req.body?.confidentiality_level, 'INTERNAL_BK').toUpperCase() as ConfidentialityLevel;

    const errors: Record<string, string> = {};
    if (!VALID_COUNSELING_TYPES.includes(sessionType)) errors.session_type = 'Jenis konseling harus INDIVIDU atau KELOMPOK.';
    if (!VALID_CONFIDENTIALITY.includes(confidentiality)) errors.confidentiality_level = 'Level kerahasiaan tidak valid.';
    if (topic.length < 4) errors.topic = 'Topik konseling minimal 4 karakter.';
    if (processSummary.length < 10) errors.process_summary = 'Ringkasan proses konseling minimal 10 karakter.';
    if (sessionType === 'INDIVIDU' && !studentId) errors.student_id = 'Siswa wajib dipilih untuk konseling individu.';
    if (sessionType === 'KELOMPOK' && participantIds.length < 2) errors.participant_student_ids = 'Konseling kelompok minimal memiliki 2 peserta siswa.';
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data sesi konseling tidak valid.', 422, errors);
      return;
    }

    const now = new Date().toISOString();
    const id = nextCounselingId++;
    const sessionNumber = nextDocNumber('KSL', coreBk.counselingSessions.length);
    coreBk.counselingSessions.push({
      id,
      session_number: sessionNumber,
      case_id: caseId,
      session_type: sessionType,
      student_id: sessionType === 'INDIVIDU' ? studentId : null,
      counselor_id: req.authUser!.id,
      session_date: sessionDate,
      start_time: startTime,
      end_time: endTime,
      location,
      topic,
      process_summary: processSummary,
      result_summary: resultSummary,
      follow_up_plan: followUpPlan,
      confidentiality_level: confidentiality,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });

    if (sessionType === 'KELOMPOK') {
      const uniqueIds = Array.from(new Set(participantIds));
      for (const sid of uniqueIds) {
        coreBk.counselingParticipants.push({
          id: nextCounselingParticipantId++,
          counseling_session_id: id,
          student_id: sid,
          attendance_status: 'HADIR',
          participant_note: null,
          created_at: now,
        });
      }
    }

    recordAudit(req, 'bk.counseling.created', findActor(req), 'counseling_session', id);
    sendSuccess(res, { id, session_number: sessionNumber }, 'Sesi konseling berhasil disimpan.', 201);
  });

  router.put('/bk/counseling/:id', requireAuth, requirePermission('bk.counseling.update'), (req: AuthedRequest, res) => {
    if (!isSensitiveAllowed(req)) {
      sendError(res, 'Anda tidak memiliki izin memperbarui sesi konseling.', 403);
      return;
    }
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = coreBk.counselingSessions.find((s) => s.id === id && s.deleted_at === null);
    if (!existing) {
      sendError(res, 'Sesi konseling tidak ditemukan.', 404);
      return;
    }
    const confidentiality = str(req.body?.confidentiality_level, existing.confidentiality_level).toUpperCase() as ConfidentialityLevel;
    existing.session_date = str(req.body?.session_date, existing.session_date);
    existing.start_time = str(req.body?.start_time, existing.start_time);
    existing.end_time = req.body?.end_time !== undefined ? nullableStr(req.body.end_time) : existing.end_time;
    existing.location = req.body?.location !== undefined ? nullableStr(req.body.location) : existing.location;
    existing.topic = str(req.body?.topic, existing.topic);
    existing.process_summary = str(req.body?.process_summary, existing.process_summary);
    existing.result_summary = req.body?.result_summary !== undefined ? nullableStr(req.body.result_summary) : existing.result_summary;
    existing.follow_up_plan = req.body?.follow_up_plan !== undefined ? nullableStr(req.body.follow_up_plan) : existing.follow_up_plan;
    existing.confidentiality_level = VALID_CONFIDENTIALITY.includes(confidentiality) ? confidentiality : existing.confidentiality_level;
    existing.updated_at = new Date().toISOString();

    recordAudit(req, 'bk.counseling.updated', findActor(req), 'counseling_session', id);
    sendSuccess(res, { id }, 'Sesi konseling berhasil diperbarui.');
  });

  router.delete('/bk/counseling/:id', requireAuth, requirePermission('bk.counseling.delete'), (req: AuthedRequest, res) => {
    if (!isSensitiveAllowed(req)) {
      sendError(res, 'Anda tidak memiliki izin menghapus sesi konseling.', 403);
      return;
    }
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = coreBk.counselingSessions.find((s) => s.id === id && s.deleted_at === null);
    if (!existing) {
      sendError(res, 'Sesi konseling tidak ditemukan.', 404);
      return;
    }
    existing.deleted_at = new Date().toISOString();
    recordAudit(req, 'bk.counseling.deleted', findActor(req), 'counseling_session', id);
    sendSuccess(res, { id }, 'Sesi konseling berhasil dihapus secara lunak.');
  });

  router.post('/bk/counseling/:id/participants', requireAuth, requirePermission('bk.counseling.update'), (req: AuthedRequest, res) => {
    if (!isSensitiveAllowed(req)) {
      sendError(res, 'Anda tidak memiliki izin mengelola peserta konseling.', 403);
      return;
    }
    const sessionId = Number.parseInt(String(req.params.id), 10);
    const studentId = parseIntOpt(req.body?.student_id) ?? 0;
    const attendanceRaw = str(req.body?.attendance_status, 'HADIR').toUpperCase() as AttendanceStatus;
    const attendance = VALID_ATTENDANCE.includes(attendanceRaw) ? attendanceRaw : 'HADIR';
    const note = nullableStr(req.body?.participant_note);

    if (studentId <= 0) {
      sendError(res, 'Siswa peserta wajib dipilih.', 422, { student_id: 'Siswa wajib dipilih.' });
      return;
    }
    const existing = coreBk.counselingParticipants.find(
      (p) => p.counseling_session_id === sessionId && p.student_id === studentId
    );
    if (existing) {
      existing.attendance_status = attendance;
      existing.participant_note = note;
    } else {
      coreBk.counselingParticipants.push({
        id: nextCounselingParticipantId++,
        counseling_session_id: sessionId,
        student_id: studentId,
        attendance_status: attendance,
        participant_note: note,
        created_at: new Date().toISOString(),
      });
    }

    recordAudit(req, 'bk.counseling.participant_added', findActor(req), 'counseling_session', sessionId);
    sendSuccess(res, { participants: hydrateCounselingParticipants(sessionId) }, 'Peserta konseling berhasil ditambahkan.', 201);
  });

  router.delete('/bk/counseling/:id/participants/:studentId', requireAuth, requirePermission('bk.counseling.update'), (req: AuthedRequest, res) => {
    if (!isSensitiveAllowed(req)) {
      sendError(res, 'Anda tidak memiliki izin mengelola peserta konseling.', 403);
      return;
    }
    const sessionId = Number.parseInt(String(req.params.id), 10);
    const studentId = Number.parseInt(String(req.params.studentId), 10);
    coreBk.counselingParticipants = coreBk.counselingParticipants.filter(
      (p) => !(p.counseling_session_id === sessionId && p.student_id === studentId)
    );
    recordAudit(req, 'bk.counseling.participant_removed', findActor(req), 'counseling_session', sessionId);
    sendSuccess(res, { participants: hydrateCounselingParticipants(sessionId) }, 'Peserta berhasil dihapus dari sesi konseling kelompok.');
  });

  // ── 6. LAYANAN BK (TERPISAH DARI KONSELING) ────────────────────────────────
  router.get('/bk/services', requireAuth, requirePermission('bk.services.view'), (req: AuthedRequest, res) => {
    const page = Number.parseInt(String(req.query.page ?? '1'), 10) || 1;
    const limit = Number.parseInt(String(req.query.limit ?? '15'), 10) || 15;
    const serviceType = str(req.query.service_type).toUpperCase();
    const caseId = parseIntOpt(req.query.case_id);
    const classId = parseIntOpt(req.query.class_id);
    const search = str(req.query.search).toLowerCase();
    const scope = buildScope(req);

    const items = coreBk.services
      .filter((sv) => sv.deleted_at === null)
      .filter((sv) => {
        if (['SUPER_ADMIN', 'ADMIN_SEKOLAH', 'KEPALA_SEKOLAH', 'GURU_BK'].includes(scope.roleCode)) return true;
        const pIds = coreBk.serviceParticipants.filter((p) => p.service_id === sv.id).map((p) => p.student_id);
        const accessibleStudents = masterData.students.filter((s) => s.deleted_at === null && canAccessStudentByRole(s, scope));
        const accessibleIds = new Set(accessibleStudents.map((s) => s.id));
        const accessibleClassIds = new Set(accessibleStudents.map((s) => s.current_class_id).filter((id): id is number => id !== null));
        return pIds.some((id) => accessibleIds.has(id)) || (sv.class_id !== null && accessibleClassIds.has(sv.class_id));
      })
      .filter((sv) => !serviceType || sv.service_type === serviceType)
      .filter((sv) => !caseId || sv.case_id === caseId)
      .filter((sv) => !classId || sv.class_id === classId)
      .map((sv) => {
        const cls = sv.class_id ? masterData.classes.find((c) => c.id === sv.class_id) : null;
        const bkCase = sv.case_id ? coreBk.cases.find((c) => c.id === sv.case_id) : null;
        const participants = hydrateServiceParticipants(sv.id);
        return {
          ...sv,
          class_name: cls?.name ?? null,
          case_number: bkCase?.case_number ?? null,
          counselor_name: findUserName(sv.counselor_id) ?? 'Guru BK',
          participant_count: participants.length,
          participants,
        };
      })
      .filter((sv) => !search || sv.service_number.toLowerCase().includes(search) || sv.title.toLowerCase().includes(search) || (sv.location?.toLowerCase().includes(search) ?? false))
      .sort((a, b) => b.service_date.localeCompare(a.service_date) || b.start_time.localeCompare(a.start_time));

    sendSuccess(res, paginateItems(items, page, limit), 'Daftar layanan BK berhasil dimuat.');
  });

  router.post('/bk/services', requireAuth, requirePermission('bk.services.create'), (req: AuthedRequest, res) => {
    const serviceType = str(req.body?.service_type).toUpperCase() as ServiceType;
    const caseId = parseIntOpt(req.body?.case_id);
    const classId = parseIntOpt(req.body?.class_id);
    const title = str(req.body?.title);
    const description = str(req.body?.description);
    const serviceDate = str(req.body?.service_date, todayIso()) || todayIso();
    const startTime = str(req.body?.start_time, '08:00') || '08:00';
    const endTime = nullableStr(req.body?.end_time);
    const location = str(req.body?.location, 'Ruang BK') || 'Ruang BK';
    const resultSummary = nullableStr(req.body?.result_summary);
    const followUpPlan = nullableStr(req.body?.follow_up_plan);
    const participantIds = Array.isArray(req.body?.participant_student_ids)
      ? (req.body.participant_student_ids as unknown[]).map((v) => parseIntOpt(v)).filter((v): v is number => v !== null)
      : [];

    const errors: Record<string, string> = {};
    if (!VALID_SERVICE_TYPES.includes(serviceType)) errors.service_type = 'Jenis layanan BK tidak valid.';
    if (title.length < 4) errors.title = 'Judul layanan BK minimal 4 karakter.';
    if (description.length < 8) errors.description = 'Deskripsi layanan BK minimal 8 karakter.';
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data layanan BK tidak valid.', 422, errors);
      return;
    }

    const now = new Date().toISOString();
    const id = nextServiceId++;
    const serviceNumber = nextDocNumber('LYN', coreBk.services.length);
    coreBk.services.push({
      id,
      service_number: serviceNumber,
      service_type: serviceType,
      case_id: caseId,
      class_id: classId,
      title,
      description,
      service_date: serviceDate,
      start_time: startTime,
      end_time: endTime,
      location,
      counselor_id: req.authUser!.id,
      result_summary: resultSummary,
      follow_up_plan: followUpPlan,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });

    for (const sid of Array.from(new Set(participantIds))) {
      coreBk.serviceParticipants.push({
        id: nextServiceParticipantId++,
        service_id: id,
        student_id: sid,
        attendance_status: 'HADIR',
        notes: null,
        created_at: now,
      });
    }

    recordAudit(req, 'bk.service.created', findActor(req), 'bk_service', id);
    sendSuccess(res, { id, service_number: serviceNumber }, 'Layanan BK berhasil dicatat.', 201);
  });

  router.put('/bk/services/:id', requireAuth, requirePermission('bk.services.update'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = coreBk.services.find((s) => s.id === id && s.deleted_at === null);
    if (!existing) {
      sendError(res, 'Layanan BK tidak ditemukan.', 404);
      return;
    }
    existing.title = str(req.body?.title, existing.title);
    existing.description = str(req.body?.description, existing.description);
    existing.service_date = str(req.body?.service_date, existing.service_date);
    existing.start_time = str(req.body?.start_time, existing.start_time);
    existing.end_time = req.body?.end_time !== undefined ? nullableStr(req.body.end_time) : existing.end_time;
    existing.location = req.body?.location !== undefined ? nullableStr(req.body.location) : existing.location;
    existing.result_summary = req.body?.result_summary !== undefined ? nullableStr(req.body.result_summary) : existing.result_summary;
    existing.follow_up_plan = req.body?.follow_up_plan !== undefined ? nullableStr(req.body.follow_up_plan) : existing.follow_up_plan;
    existing.updated_at = new Date().toISOString();

    if (Array.isArray(req.body?.participant_student_ids)) {
      coreBk.serviceParticipants = coreBk.serviceParticipants.filter((p) => p.service_id !== id);
      const now = new Date().toISOString();
      const ids = (req.body.participant_student_ids as unknown[]).map((v) => parseIntOpt(v)).filter((v): v is number => v !== null);
      for (const sid of Array.from(new Set(ids))) {
        coreBk.serviceParticipants.push({
          id: nextServiceParticipantId++,
          service_id: id,
          student_id: sid,
          attendance_status: 'HADIR',
          notes: null,
          created_at: now,
        });
      }
    }

    recordAudit(req, 'bk.service.updated', findActor(req), 'bk_service', id);
    sendSuccess(res, { id }, 'Data layanan BK berhasil diperbarui.');
  });

  // ── 7. TINDAK LANJUT ───────────────────────────────────────────────────────
  router.get('/bk/follow-ups', requireAuth, requirePermission('bk.follow_ups.view'), (req: AuthedRequest, res) => {
    const page = Number.parseInt(String(req.query.page ?? '1'), 10) || 1;
    const limit = Number.parseInt(String(req.query.limit ?? '15'), 10) || 15;
    const statusFilter = str(req.query.status).toUpperCase();
    const caseId = parseIntOpt(req.query.case_id);
    const responsibleId = parseIntOpt(req.query.responsible_user_id);
    const dueBefore = str(req.query.due_before);
    const today = todayIso();
    const scope = buildScope(req);

    const items = coreBk.followUps
      .filter((fu) => fu.deleted_at === null)
      .map((fu) => {
        const bkCase = fu.case_id ? coreBk.cases.find((c) => c.id === fu.case_id) : null;
        const resolvedStudentId = fu.student_id ?? bkCase?.student_id ?? null;
        const student = resolvedStudentId ? masterData.students.find((s) => s.id === resolvedStudentId) : null;
        const cls = student?.current_class_id ? masterData.classes.find((c) => c.id === student.current_class_id) : null;
        return {
          ...fu,
          effective_status: computeEffectiveFollowUpStatus(fu.status, fu.due_date, today),
          case_number: bkCase?.case_number ?? null,
          case_title: bkCase?.title ?? null,
          resolved_student_id: resolvedStudentId,
          student_name: student?.full_name ?? null,
          class_name: cls?.name ?? null,
          responsible_name: findUserName(fu.responsible_user_id) ?? 'Guru BK',
          _student: student ?? null,
        };
      })
      .filter((fu) => {
        if (scope.roleCode === 'WALI_KELAS') {
          return fu._student ? canAccessStudentByRole(fu._student, scope) : false;
        }
        return true;
      })
      .filter((fu) => !caseId || fu.case_id === caseId)
      .filter((fu) => !responsibleId || fu.responsible_user_id === responsibleId)
      .filter((fu) => !dueBefore || fu.due_date <= dueBefore)
      .filter((fu) => {
        if (!statusFilter) return true;
        if (statusFilter === 'OVERDUE') return fu.effective_status === 'OVERDUE';
        return fu.status === statusFilter || fu.effective_status === statusFilter;
      })
      .sort((a, b) => a.due_date.localeCompare(b.due_date) || b.id - a.id)
      .map(({ _student: _ignored, ...rest }) => rest);

    sendSuccess(res, paginateItems(items, page, limit), 'Daftar tindak lanjut berhasil dimuat.');
  });

  router.post('/bk/follow-ups', requireAuth, requirePermission('bk.follow_ups.create'), (req: AuthedRequest, res) => {
    const caseId = parseIntOpt(req.body?.case_id);
    const studentId = parseIntOpt(req.body?.student_id);
    const sourceType = str(req.body?.source_type, 'CASE').toUpperCase() as FollowUpSource;
    const sourceId = parseIntOpt(req.body?.source_id) ?? caseId;
    const actionPlan = str(req.body?.action_plan);
    const responsibleUserId = parseIntOpt(req.body?.responsible_user_id) ?? req.authUser!.id;
    const dueDate = str(req.body?.due_date);

    const errors: Record<string, string> = {};
    if (!VALID_FOLLOWUP_SOURCES.includes(sourceType)) errors.source_type = 'Sumber tindak lanjut tidak valid.';
    if (actionPlan.length < 5) errors.action_plan = 'Rencana tindakan minimal 5 karakter.';
    if (!dueDate) errors.due_date = 'Tanggal tenggat wajib diisi.';
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data tindak lanjut tidak valid.', 422, errors);
      return;
    }

    const now = new Date().toISOString();
    const id = nextFollowUpId++;
    coreBk.followUps.push({
      id,
      case_id: caseId,
      source_type: sourceType,
      source_id: sourceId,
      student_id: studentId,
      action_plan: actionPlan,
      responsible_user_id: responsibleUserId,
      due_date: dueDate,
      status: 'PLANNED',
      completion_notes: null,
      completed_at: null,
      created_by: req.authUser?.id ?? null,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });

    recordAudit(req, 'bk.follow_up.created', findActor(req), 'follow_up', id);
    sendSuccess(res, { id, status: 'PLANNED' }, 'Tindak lanjut berhasil ditambahkan.', 201);
  });

  router.put('/bk/follow-ups/:id', requireAuth, requirePermission('bk.follow_ups.update'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = coreBk.followUps.find((f) => f.id === id && f.deleted_at === null);
    if (!existing) {
      sendError(res, 'Data tindak lanjut tidak ditemukan.', 404);
      return;
    }
    const status = str(req.body?.status, existing.status).toUpperCase() as FollowUpStatus;
    if (!VALID_FOLLOWUP_STATUSES.includes(status)) {
      sendError(res, 'Status tindak lanjut tidak valid.', 422, { status: 'Status tidak valid.' });
      return;
    }

    const now = new Date().toISOString();
    existing.action_plan = str(req.body?.action_plan, existing.action_plan);
    existing.responsible_user_id = parseIntOpt(req.body?.responsible_user_id) ?? existing.responsible_user_id;
    existing.due_date = str(req.body?.due_date, existing.due_date);
    existing.status = status;
    existing.completion_notes = req.body?.completion_notes !== undefined ? nullableStr(req.body.completion_notes) : existing.completion_notes;
    existing.completed_at = status === 'COMPLETED' ? (existing.completed_at ?? now) : null;
    existing.updated_at = now;

    recordAudit(req, 'bk.follow_up.updated', findActor(req), 'follow_up', id);
    sendSuccess(res, { id, status }, 'Tindak lanjut berhasil diperbarui.');
  });

  // ── 8. MONITORING PERKEMBANGAN KASUS ───────────────────────────────────────
  router.get('/bk/monitoring', requireAuth, requirePermission('bk.monitoring.view'), (req: AuthedRequest, res) => {
    const page = Number.parseInt(String(req.query.page ?? '1'), 10) || 1;
    const limit = Number.parseInt(String(req.query.limit ?? '15'), 10) || 15;
    const caseId = parseIntOpt(req.query.case_id);
    const statusProgress = str(req.query.status_progress).toUpperCase();
    const scope = buildScope(req);

    const items = coreBk.monitorings
      .filter((m) => m.deleted_at === null)
      .map((m) => {
        const bkCase = coreBk.cases.find((c) => c.id === m.case_id);
        const student = bkCase ? masterData.students.find((s) => s.id === bkCase.student_id) : null;
        const cls = student?.current_class_id ? masterData.classes.find((c) => c.id === student.current_class_id) : null;
        return {
          ...m,
          case_number: bkCase?.case_number ?? '—',
          case_title: bkCase?.title ?? '—',
          student_name: student?.full_name ?? '—',
          class_name: cls?.name ?? null,
          created_by_name: findUserName(m.created_by) ?? 'Guru BK',
          _student: student ?? null,
        };
      })
      .filter((m) => {
        if (scope.roleCode === 'WALI_KELAS') {
          return m._student ? canAccessStudentByRole(m._student, scope) : false;
        }
        return true;
      })
      .filter((m) => !caseId || m.case_id === caseId)
      .filter((m) => !statusProgress || m.status_progress === statusProgress)
      .sort((a, b) => b.monitoring_date.localeCompare(a.monitoring_date) || b.id - a.id)
      .map(({ _student: _ignored, ...rest }) => rest);

    sendSuccess(res, paginateItems(items, page, limit), 'Daftar monitoring perkembangan berhasil dimuat.');
  });

  router.post('/bk/monitoring', requireAuth, requirePermission('bk.monitoring.create'), (req: AuthedRequest, res) => {
    const caseId = parseIntOpt(req.body?.case_id) ?? 0;
    const followUpId = parseIntOpt(req.body?.follow_up_id);
    const monitoringDate = str(req.body?.monitoring_date, todayIso()) || todayIso();
    const statusProgress = str(req.body?.status_progress, 'MULAI_BERKEMBANG').toUpperCase() as MonitoringProgress;
    const progressSummary = str(req.body?.progress_summary);
    const observedChange = nullableStr(req.body?.observed_change);
    const recommendation = nullableStr(req.body?.recommendation);
    const nextMonitoringDate = nullableStr(req.body?.next_monitoring_date);

    const errors: Record<string, string> = {};
    if (caseId <= 0) errors.case_id = 'Kasus BK wajib dipilih.';
    if (!VALID_MONITORING_PROGRESS.includes(statusProgress)) errors.status_progress = 'Status perkembangan tidak valid.';
    if (progressSummary.length < 5) errors.progress_summary = 'Ringkasan perkembangan minimal 5 karakter.';
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data monitoring tidak valid.', 422, errors);
      return;
    }

    const now = new Date().toISOString();
    const id = nextMonitoringId++;
    coreBk.monitorings.push({
      id,
      case_id: caseId,
      follow_up_id: followUpId,
      monitoring_date: monitoringDate,
      status_progress: statusProgress,
      progress_summary: progressSummary,
      observed_change: observedChange,
      recommendation,
      next_monitoring_date: nextMonitoringDate,
      created_by: req.authUser!.id,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });

    recordAudit(req, 'bk.monitoring.created', findActor(req), 'monitoring', id);
    sendSuccess(res, { id, status_progress: statusProgress }, 'Catatan monitoring berhasil disimpan.', 201);
  });

  router.put('/bk/monitoring/:id', requireAuth, requirePermission('bk.monitoring.update'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = coreBk.monitorings.find((m) => m.id === id && m.deleted_at === null);
    if (!existing) {
      sendError(res, 'Data monitoring tidak ditemukan.', 404);
      return;
    }
    const statusProgress = str(req.body?.status_progress, existing.status_progress).toUpperCase() as MonitoringProgress;
    if (!VALID_MONITORING_PROGRESS.includes(statusProgress)) {
      sendError(res, 'Status perkembangan tidak valid.', 422, { status_progress: 'Status perkembangan tidak valid.' });
      return;
    }
    existing.monitoring_date = str(req.body?.monitoring_date, existing.monitoring_date);
    existing.status_progress = statusProgress;
    existing.progress_summary = str(req.body?.progress_summary, existing.progress_summary);
    existing.observed_change = req.body?.observed_change !== undefined ? nullableStr(req.body.observed_change) : existing.observed_change;
    existing.recommendation = req.body?.recommendation !== undefined ? nullableStr(req.body.recommendation) : existing.recommendation;
    existing.next_monitoring_date = req.body?.next_monitoring_date !== undefined ? nullableStr(req.body.next_monitoring_date) : existing.next_monitoring_date;
    existing.updated_at = new Date().toISOString();

    recordAudit(req, 'bk.monitoring.updated', findActor(req), 'monitoring', id);
    sendSuccess(res, { id, status_progress: statusProgress }, 'Catatan monitoring berhasil diperbarui.');
  });

  return router;
}
