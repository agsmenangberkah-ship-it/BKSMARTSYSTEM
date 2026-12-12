import express, { type NextFunction, type Request, type Response } from 'express';
import {
  buildClassName,
  canAccessStudentByRole,
  enforceSingleActiveYearAndSemester,
  filterParentsByRoleScope,
  filterStudentsByRoleScope,
  isEducationLevel,
  paginateItems,
  validateClassGrade,
  type ParentRelationship,
  type ScopeContext,
  type SemesterName,
  type StudentStatus,
} from './masterDataLogic';
import {
  PREVIEW_BRANDING,
  type PreviewMasterDataState,
  type PreviewUser,
} from './previewData';

export interface MasterDataRouterDeps {
  state: PreviewMasterDataState;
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
  getStudentBkSummary?: (
    studentId: number,
    currentClassId: number | null,
    permissions: string[]
  ) => {
    total_cases: number;
    active_cases: number;
    counseling_count: number | null;
    service_count: number;
  };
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

const VALID_STUDENT_STATUSES: StudentStatus[] = ['aktif', 'lulus', 'pindah', 'keluar', 'cuti'];
const VALID_RELATIONSHIPS: ParentRelationship[] = ['Ayah', 'Ibu', 'Wali'];

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function nullableStr(value: unknown): string | null {
  const s = str(value);
  return s.length > 0 ? s : null;
}

function parseOptionalInt(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const parsed = Number.parseInt(String(value), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createMasterDataRouter(deps: MasterDataRouterDeps): express.Router {
  const router = express.Router();
  const { state, users, requireAuth, requirePermission, sendSuccess, sendError, recordAudit } = deps;

  let nextYearId = Math.max(0, ...state.academicYears.map((y) => y.id)) + 1;
  let nextSemesterId = Math.max(0, ...state.semesters.map((s) => s.id)) + 1;
  let nextMajorId = Math.max(0, ...state.majors.map((m) => m.id)) + 1;
  let nextClassId = Math.max(0, ...state.classes.map((c) => c.id)) + 1;
  let nextTeacherId = Math.max(0, ...state.teachers.map((t) => t.id)) + 1;
  let nextAssignmentId = Math.max(0, ...state.classTeacherAssignments.map((a) => a.id)) + 1;
  let nextStudentId = Math.max(0, ...state.students.map((s) => s.id)) + 1;
  let nextHistoryId = Math.max(0, ...state.studentClassHistories.map((h) => h.id)) + 1;
  let nextParentId = Math.max(0, ...state.parents.map((p) => p.id)) + 1;

  function findActor(req: AuthedRequest): PreviewUser | null {
    const id = req.authUser?.id;
    return id ? users.find((u) => u.id === id) ?? null : null;
  }

  function getActiveAcademicYear() {
    return state.academicYears.find((y) => y.is_active) ?? null;
  }

  function buildScopeContext(req: AuthedRequest): ScopeContext {
    return {
      roleCode: req.authUser?.role_code ?? '',
      userId: req.authUser?.id ?? 0,
      activeAcademicYearId: getActiveAcademicYear()?.id ?? null,
      teachers: state.teachers,
      assignments: state.classTeacherAssignments,
      parents: state.parents,
      studentParents: state.studentParents,
      students: state.students,
    };
  }

  function syncActiveBranding(yearName: string, semesterName: SemesterName): void {
    PREVIEW_BRANDING.active_academic_year = yearName;
    PREVIEW_BRANDING.active_semester = semesterName;
  }

  function assignHomeroomTeacher(classId: number, teacherId: number | null, academicYearId: number | null): void {
    const targetYearId = academicYearId ?? getActiveAcademicYear()?.id ?? null;
    if (!targetYearId) {
      return;
    }
    const existingIdx = state.classTeacherAssignments.findIndex(
      (a) => a.academic_year_id === targetYearId && a.class_id === classId
    );
    if (teacherId === null) {
      if (existingIdx >= 0) {
        state.classTeacherAssignments.splice(existingIdx, 1);
      }
      return;
    }
    if (existingIdx >= 0) {
      state.classTeacherAssignments[existingIdx] = {
        ...state.classTeacherAssignments[existingIdx],
        teacher_id: teacherId,
        is_active: true,
      };
    } else {
      state.classTeacherAssignments.push({
        id: nextAssignmentId++,
        academic_year_id: targetYearId,
        class_id: classId,
        teacher_id: teacherId,
        is_active: true,
      });
    }
  }

  function recordClassHistory(studentId: number, classId: number, notes: string): void {
    const activeYear = getActiveAcademicYear();
    if (!activeYear) {
      return;
    }
    const assignment = state.classTeacherAssignments.find(
      (a) => a.academic_year_id === activeYear.id && a.class_id === classId && a.is_active
    );
    const today = todayIsoDate();

    for (const h of state.studentClassHistories) {
      if (h.student_id === studentId && h.status === 'aktif') {
        h.status = 'pindah_kelas';
        h.end_date = today;
      }
    }

    state.studentClassHistories.push({
      id: nextHistoryId++,
      student_id: studentId,
      academic_year_id: activeYear.id,
      class_id: classId,
      homeroom_teacher_id: assignment?.teacher_id ?? null,
      status: 'aktif',
      start_date: today,
      end_date: null,
      notes,
    });
  }

  function syncParentStudentLinks(parentId: number, links: unknown[]): void {
    state.studentParents = state.studentParents.filter((sp) => sp.parent_id !== parentId);
    const seen = new Set<number>();
    for (const raw of links) {
      if (!raw || typeof raw !== 'object') {
        continue;
      }
      const item = raw as Record<string, unknown>;
      const studentId = parseOptionalInt(item.student_id);
      const rel = str(item.relationship, 'Wali') as ParentRelationship;
      if (!studentId || seen.has(studentId) || !VALID_RELATIONSHIPS.includes(rel)) {
        continue;
      }
      const studentExists = state.students.some((s) => s.id === studentId && s.deleted_at === null);
      if (!studentExists) {
        continue;
      }
      seen.add(studentId);
      state.studentParents.push({
        student_id: studentId,
        parent_id: parentId,
        relationship: rel,
        is_primary_contact: Boolean(item.is_primary_contact),
        is_primary_guardian: Boolean(item.is_primary_guardian),
      });
    }
  }

  // ── 1. PROFIL SEKOLAH ──────────────────────────────────────────────────────
  router.get('/school', requireAuth, requirePermission('school.view'), (_req, res) => {
    sendSuccess(res, state.schoolProfile, 'Profil sekolah berhasil dimuat.');
  });

  router.put('/school', requireAuth, requirePermission('school.update'), (req: AuthedRequest, res) => {
    const schoolName = str(req.body?.school_name);
    const level = str(req.body?.education_level, 'SMP').toUpperCase();
    const website = str(req.body?.website, 'https://www.smpn1tjssmd.sch.id/');
    const email = str(req.body?.email);

    const errors: Record<string, string> = {};
    if (schoolName.length < 3 || schoolName.length > 150) {
      errors.school_name = 'Nama sekolah wajib diisi (3–150 karakter).';
    }
    if (!website || website.length > 255) {
      errors.website = 'Website resmi sekolah wajib diisi.';
    }
    if (!isEducationLevel(level)) {
      errors.education_level = 'Jenjang pendidikan harus SD, SMP, SMA, atau SMK.';
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Format email sekolah tidak valid.';
    }
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data profil sekolah tidak valid.', 422, errors);
      return;
    }

    state.schoolProfile = {
      ...state.schoolProfile,
      school_name: schoolName,
      education_level: level as 'SD' | 'SMP' | 'SMA' | 'SMK',
      npsn: nullableStr(req.body?.npsn),
      nss: nullableStr(req.body?.nss),
      address: nullableStr(req.body?.address),
      village: nullableStr(req.body?.village),
      district: nullableStr(req.body?.district),
      regency: nullableStr(req.body?.regency),
      province: nullableStr(req.body?.province),
      postal_code: nullableStr(req.body?.postal_code),
      phone: nullableStr(req.body?.phone),
      email: email || null,
      website,
      principal_name: nullableStr(req.body?.principal_name),
      principal_nip: nullableStr(req.body?.principal_nip),
      updated_at: new Date().toISOString(),
    };

    PREVIEW_BRANDING.school_name = state.schoolProfile.school_name;
    PREVIEW_BRANDING.website = state.schoolProfile.website;

    recordAudit(req, 'master.school.updated', findActor(req), 'school_profile', state.schoolProfile.id);
    sendSuccess(res, state.schoolProfile, 'Profil sekolah berhasil diperbarui.');
  });

  // ── 2. TAHUN PELAJARAN & SEMESTER ──────────────────────────────────────────
  router.get('/academic-years', requireAuth, requirePermission('academic_year.view'), (_req, res) => {
    const items = [...state.academicYears]
      .sort((a, b) => b.start_year - a.start_year || b.id - a.id)
      .map((y) => ({
        ...y,
        semesters: state.semesters
          .filter((s) => s.academic_year_id === y.id)
          .sort((a, b) => (a.name === 'Ganjil' ? -1 : b.name === 'Ganjil' ? 1 : 0)),
      }));
    sendSuccess(res, { items }, 'Daftar tahun pelajaran berhasil dimuat.');
  });

  router.get('/academic-years/:id', requireAuth, requirePermission('academic_year.view'), (req, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const year = state.academicYears.find((y) => y.id === id);
    if (!year) {
      sendError(res, 'Tahun pelajaran tidak ditemukan.', 404);
      return;
    }
    const semesters = state.semesters.filter((s) => s.academic_year_id === id);
    sendSuccess(res, { ...year, semesters }, 'Detail tahun pelajaran berhasil dimuat.');
  });

  router.post('/academic-years', requireAuth, requirePermission('academic_year.manage'), (req: AuthedRequest, res) => {
    const startYear = Number.parseInt(String(req.body?.start_year ?? '0'), 10);
    const endYear = Number.parseInt(String(req.body?.end_year ?? '0'), 10);
    const rawName = str(req.body?.name);
    const name = rawName || (startYear > 0 && endYear > 0 ? `${startYear}/${endYear}` : '');
    const isActive = Boolean(req.body?.is_active);
    const activeSemester = str(req.body?.active_semester, 'Ganjil') as SemesterName;

    const errors: Record<string, string> = {};
    if (!Number.isFinite(startYear) || startYear < 2000 || startYear > 2100) {
      errors.start_year = 'Tahun mulai tidak valid.';
    }
    if (endYear !== startYear + 1) {
      errors.end_year = 'Tahun selesai harus 1 tahun setelah tahun mulai.';
    }
    if (!name) {
      errors.name = 'Nama tahun pelajaran wajib diisi.';
    }
    if (activeSemester !== 'Ganjil' && activeSemester !== 'Genap') {
      errors.active_semester = 'Semester aktif harus Ganjil atau Genap.';
    }
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data tahun pelajaran tidak valid.', 422, errors);
      return;
    }

    if (state.academicYears.some((y) => y.name.toLowerCase() === name.toLowerCase())) {
      sendError(res, 'Nama tahun pelajaran sudah terdaftar.', 422, { name: 'Tahun pelajaran sudah ada.' });
      return;
    }

    const now = new Date().toISOString();
    const id = nextYearId++;
    state.academicYears.push({
      id,
      name,
      start_year: startYear,
      end_year: endYear,
      is_active: false,
      created_at: now,
      updated_at: now,
    });
    state.semesters.push(
      { id: nextSemesterId++, academic_year_id: id, name: 'Ganjil', is_active: false, start_date: null, end_date: null },
      { id: nextSemesterId++, academic_year_id: id, name: 'Genap', is_active: false, start_date: null, end_date: null }
    );

    if (isActive) {
      const synced = enforceSingleActiveYearAndSemester(state.academicYears, state.semesters, id, activeSemester);
      state.academicYears = synced.years;
      state.semesters = synced.semesters;
      syncActiveBranding(name, activeSemester);
    }

    recordAudit(req, 'master.academic_year.created', findActor(req), 'academic_year', id);
    sendSuccess(res, { id, name, is_active: isActive }, 'Tahun pelajaran berhasil ditambahkan.', 201);
  });

  router.put('/academic-years/:id', requireAuth, requirePermission('academic_year.manage'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = state.academicYears.find((y) => y.id === id);
    if (!existing) {
      sendError(res, 'Tahun pelajaran tidak ditemukan.', 404);
      return;
    }

    const startYear = Number.parseInt(String(req.body?.start_year ?? existing.start_year), 10);
    const endYear = Number.parseInt(String(req.body?.end_year ?? existing.end_year), 10);
    const name = str(req.body?.name, existing.name);
    const isActive = req.body?.is_active !== undefined ? Boolean(req.body.is_active) : existing.is_active;
    const activeSemester = str(req.body?.active_semester, 'Ganjil') as SemesterName;

    if (endYear !== startYear + 1) {
      sendError(res, 'Tahun selesai harus 1 tahun setelah tahun mulai.', 422, { end_year: 'Rentang tahun tidak valid.' });
      return;
    }
    if (activeSemester !== 'Ganjil' && activeSemester !== 'Genap') {
      sendError(res, 'Semester harus Ganjil atau Genap.', 422, { active_semester: 'Semester tidak valid.' });
      return;
    }
    if (state.academicYears.some((y) => y.id !== id && y.name.toLowerCase() === name.toLowerCase())) {
      sendError(res, 'Nama tahun pelajaran sudah digunakan.', 422, { name: 'Nama tahun pelajaran duplikat.' });
      return;
    }

    existing.name = name;
    existing.start_year = startYear;
    existing.end_year = endYear;
    existing.updated_at = new Date().toISOString();

    if (isActive) {
      const synced = enforceSingleActiveYearAndSemester(state.academicYears, state.semesters, id, activeSemester);
      state.academicYears = synced.years;
      state.semesters = synced.semesters;
      syncActiveBranding(name, activeSemester);
    } else if (existing.is_active) {
      sendError(
        res,
        'Tahun pelajaran aktif tidak dapat dinonaktifkan langsung. Aktifkan tahun pelajaran lain terlebih dahulu.',
        422
      );
      return;
    }

    recordAudit(req, 'master.academic_year.updated', findActor(req), 'academic_year', id);
    sendSuccess(res, { id, name, is_active: isActive }, 'Tahun pelajaran berhasil diperbarui.');
  });

  router.delete('/academic-years/:id', requireAuth, requirePermission('academic_year.manage'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = state.academicYears.find((y) => y.id === id);
    if (!existing) {
      sendError(res, 'Tahun pelajaran tidak ditemukan.', 404);
      return;
    }
    if (existing.is_active) {
      sendError(
        res,
        'Tahun pelajaran aktif tidak boleh dinonaktifkan/dihapus langsung. Aktifkan tahun pelajaran lain terlebih dahulu.',
        422
      );
      return;
    }
    existing.is_active = false;
    for (const s of state.semesters) {
      if (s.academic_year_id === id) {
        s.is_active = false;
      }
    }
    recordAudit(req, 'master.academic_year.deactivated', findActor(req), 'academic_year', id);
    sendSuccess(res, { id }, 'Tahun pelajaran berstatus nonaktif (histori tetap tersimpan).');
  });

  // ── 3. JURUSAN / KOMPETENSI (OPSIONAL) ─────────────────────────────────────
  router.get('/majors', requireAuth, requirePermission('majors.view'), (req, res) => {
    const search = str(req.query.search).toLowerCase();
    const items = state.majors
      .filter((m) => m.deleted_at === null)
      .filter((m) => !search || m.code.toLowerCase().includes(search) || m.name.toLowerCase().includes(search))
      .sort((a, b) => a.code.localeCompare(b.code));
    sendSuccess(res, { items }, 'Daftar jurusan berhasil dimuat.');
  });

  router.post('/majors', requireAuth, requirePermission('majors.manage'), (req: AuthedRequest, res) => {
    const code = str(req.body?.code).toUpperCase();
    const name = str(req.body?.name);
    const level = str(req.body?.education_level, 'SMK').toUpperCase();
    const description = nullableStr(req.body?.description);
    const isActive = req.body?.is_active !== undefined ? Boolean(req.body.is_active) : true;

    const errors: Record<string, string> = {};
    if (code.length < 2 || code.length > 20) {
      errors.code = 'Kode jurusan wajib diisi (2–20 karakter).';
    }
    if (name.length < 3 || name.length > 120) {
      errors.name = 'Nama jurusan wajib diisi (3–120 karakter).';
    }
    if (!isEducationLevel(level)) {
      errors.education_level = 'Jenjang tidak valid.';
    }
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data jurusan tidak valid.', 422, errors);
      return;
    }
    if (state.majors.some((m) => m.deleted_at === null && m.code === code)) {
      sendError(res, 'Kode jurusan sudah terdaftar.', 422, { code: 'Kode jurusan duplikat.' });
      return;
    }

    const now = new Date().toISOString();
    const id = nextMajorId++;
    state.majors.push({
      id,
      code,
      name,
      education_level: level as 'SD' | 'SMP' | 'SMA' | 'SMK',
      description,
      is_active: isActive,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });
    recordAudit(req, 'master.major.created', findActor(req), 'major', id);
    sendSuccess(res, { id, code, name }, 'Jurusan berhasil ditambahkan.', 201);
  });

  router.put('/majors/:id', requireAuth, requirePermission('majors.manage'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = state.majors.find((m) => m.id === id && m.deleted_at === null);
    if (!existing) {
      sendError(res, 'Jurusan tidak ditemukan.', 404);
      return;
    }
    const code = str(req.body?.code, existing.code).toUpperCase();
    const name = str(req.body?.name, existing.name);
    const level = str(req.body?.education_level, existing.education_level).toUpperCase();
    if (!isEducationLevel(level)) {
      sendError(res, 'Jenjang tidak valid.', 422, { education_level: 'Jenjang tidak valid.' });
      return;
    }
    if (state.majors.some((m) => m.id !== id && m.deleted_at === null && m.code === code)) {
      sendError(res, 'Kode jurusan sudah terdaftar.', 422, { code: 'Kode jurusan duplikat.' });
      return;
    }
    existing.code = code;
    existing.name = name;
    existing.education_level = level;
    existing.description = nullableStr(req.body?.description ?? existing.description);
    existing.is_active = req.body?.is_active !== undefined ? Boolean(req.body.is_active) : existing.is_active;
    existing.updated_at = new Date().toISOString();

    recordAudit(req, 'master.major.updated', findActor(req), 'major', id);
    sendSuccess(res, { id, code, name }, 'Jurusan berhasil diperbarui.');
  });

  router.delete('/majors/:id', requireAuth, requirePermission('majors.manage'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = state.majors.find((m) => m.id === id && m.deleted_at === null);
    if (!existing) {
      sendError(res, 'Jurusan tidak ditemukan.', 404);
      return;
    }
    existing.deleted_at = new Date().toISOString();
    existing.is_active = false;
    recordAudit(req, 'master.major.deleted', findActor(req), 'major', id);
    sendSuccess(res, { id }, 'Jurusan berhasil dihapus.');
  });

  // ── 4. KELAS / ROMBEL ──────────────────────────────────────────────────────
  router.get('/classes', requireAuth, requirePermission('classes.view'), (req, res) => {
    const level = str(req.query.education_level).toUpperCase();
    const grade = str(req.query.grade_level);
    const search = str(req.query.search).toLowerCase();
    const activeYear = getActiveAcademicYear();

    const gradeOrder = ['1', '2', '3', '4', '5', '6', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
    const items = state.classes
      .filter((c) => c.deleted_at === null)
      .filter((c) => !level || c.education_level === level)
      .filter((c) => !grade || c.grade_level === grade)
      .filter((c) => !search || c.name.toLowerCase().includes(search) || c.rombel.toLowerCase().includes(search))
      .sort(
        (a, b) =>
          a.education_level.localeCompare(b.education_level) ||
          gradeOrder.indexOf(a.grade_level) - gradeOrder.indexOf(b.grade_level) ||
          a.rombel.localeCompare(b.rombel)
      )
      .map((c) => {
        const major = c.major_id ? state.majors.find((m) => m.id === c.major_id && m.deleted_at === null) : null;
        const assignment = activeYear
          ? state.classTeacherAssignments.find(
              (a) => a.academic_year_id === activeYear.id && a.class_id === c.id && a.is_active
            )
          : null;
        const homeroom = assignment
          ? state.teachers.find((t) => t.id === assignment.teacher_id && t.deleted_at === null)
          : null;
        const studentCount = state.students.filter(
          (s) => s.deleted_at === null && s.status === 'aktif' && s.current_class_id === c.id
        ).length;

        return {
          id: c.id,
          education_level: c.education_level,
          grade_level: c.grade_level,
          rombel: c.rombel,
          name: c.name,
          major_id: c.major_id,
          major_code: major?.code ?? null,
          major_name: major?.name ?? null,
          capacity: c.capacity,
          is_active: c.is_active,
          homeroom_teacher_id: homeroom?.id ?? null,
          homeroom_teacher_name: homeroom?.full_name ?? null,
          active_academic_year_id: activeYear?.id ?? null,
          active_academic_year_name: activeYear?.name ?? null,
          student_count: studentCount,
        };
      });

    sendSuccess(res, { items }, 'Daftar kelas/rombel berhasil dimuat.');
  });

  router.post('/classes', requireAuth, requirePermission('classes.manage'), (req: AuthedRequest, res) => {
    const level = str(req.body?.education_level, 'SMP').toUpperCase();
    const grade = str(req.body?.grade_level);
    const rombel = str(req.body?.rombel);
    const majorId = parseOptionalInt(req.body?.major_id);
    const capacity = parseOptionalInt(req.body?.capacity);
    const homeroomTeacherId = parseOptionalInt(req.body?.homeroom_teacher_id);
    const academicYearId = parseOptionalInt(req.body?.academic_year_id);

    const errors: Record<string, string> = {};
    const gradeCheck = validateClassGrade(level, grade);
    if (!gradeCheck.valid) {
      if (!isEducationLevel(level)) {
        errors.education_level = gradeCheck.error!;
      } else {
        errors.grade_level = gradeCheck.error!;
      }
    }
    if (!rombel || rombel.length > 20) {
      errors.rombel = 'Rombel wajib diisi (maksimal 20 karakter).';
    }
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data kelas tidak valid.', 422, errors);
      return;
    }

    let majorCode: string | null = null;
    if (majorId !== null) {
      const major = state.majors.find((m) => m.id === majorId && m.deleted_at === null);
      if (!major) {
        sendError(res, 'Jurusan tidak ditemukan.', 422, { major_id: 'Jurusan tidak valid.' });
        return;
      }
      majorCode = major.code;
    }

    const name = str(req.body?.name) || buildClassName(grade, rombel, majorCode);
    if (state.classes.some((c) => c.deleted_at === null && c.education_level === level && c.name.toLowerCase() === name.toLowerCase())) {
      sendError(res, 'Nama kelas sudah terdaftar.', 422, { name: 'Kelas sudah ada.' });
      return;
    }

    const now = new Date().toISOString();
    const id = nextClassId++;
    state.classes.push({
      id,
      education_level: level as 'SD' | 'SMP' | 'SMA' | 'SMK',
      grade_level: grade,
      rombel,
      name,
      major_id: majorId,
      capacity,
      is_active: true,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });

    if (homeroomTeacherId !== null) {
      assignHomeroomTeacher(id, homeroomTeacherId, academicYearId);
    }

    recordAudit(req, 'master.class.created', findActor(req), 'class', id);
    sendSuccess(res, { id, name }, 'Kelas berhasil ditambahkan.', 201);
  });

  router.put('/classes/:id', requireAuth, requirePermission('classes.manage'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = state.classes.find((c) => c.id === id && c.deleted_at === null);
    if (!existing) {
      sendError(res, 'Kelas tidak ditemukan.', 404);
      return;
    }

    const level = str(req.body?.education_level, existing.education_level).toUpperCase();
    const grade = str(req.body?.grade_level, existing.grade_level);
    const rombel = str(req.body?.rombel, existing.rombel);
    const gradeCheck = validateClassGrade(level, grade);
    if (!gradeCheck.valid) {
      sendError(res, 'Data kelas tidak valid.', 422, { grade_level: gradeCheck.error! });
      return;
    }

    const majorId = req.body?.major_id !== undefined ? parseOptionalInt(req.body.major_id) : existing.major_id;
    const major = majorId ? state.majors.find((m) => m.id === majorId && m.deleted_at === null) : null;
    const name = str(req.body?.name) || buildClassName(grade, rombel, major?.code ?? null);

    existing.education_level = level as 'SD' | 'SMP' | 'SMA' | 'SMK';
    existing.grade_level = grade;
    existing.rombel = rombel;
    existing.name = name;
    existing.major_id = majorId;
    existing.capacity = req.body?.capacity !== undefined ? parseOptionalInt(req.body.capacity) : existing.capacity;
    existing.is_active = req.body?.is_active !== undefined ? Boolean(req.body.is_active) : existing.is_active;
    existing.updated_at = new Date().toISOString();

    if (req.body?.homeroom_teacher_id !== undefined) {
      assignHomeroomTeacher(id, parseOptionalInt(req.body.homeroom_teacher_id), parseOptionalInt(req.body?.academic_year_id));
    }

    recordAudit(req, 'master.class.updated', findActor(req), 'class', id);
    sendSuccess(res, { id, name }, 'Kelas berhasil diperbarui.');
  });

  router.delete('/classes/:id', requireAuth, requirePermission('classes.manage'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = state.classes.find((c) => c.id === id && c.deleted_at === null);
    if (!existing) {
      sendError(res, 'Kelas tidak ditemukan.', 404);
      return;
    }
    existing.deleted_at = new Date().toISOString();
    existing.is_active = false;
    recordAudit(req, 'master.class.deleted', findActor(req), 'class', id);
    sendSuccess(res, { id }, 'Kelas berhasil dihapus.');
  });

  // ── 5. DATA GURU ───────────────────────────────────────────────────────────
  router.get('/teachers', requireAuth, requirePermission('teachers.view'), (req, res) => {
    const page = Number.parseInt(String(req.query.page ?? '1'), 10) || 1;
    const limit = Number.parseInt(String(req.query.limit ?? '15'), 10) || 15;
    const search = str(req.query.search).toLowerCase();
    const subject = str(req.query.subject).toLowerCase();
    const status = str(req.query.status).toLowerCase();

    const filtered = state.teachers
      .filter((t) => t.deleted_at === null)
      .filter((t) => {
        if (!search) return true;
        return (
          t.full_name.toLowerCase().includes(search) ||
          (t.nip?.toLowerCase().includes(search) ?? false) ||
          (t.nuptk?.toLowerCase().includes(search) ?? false)
        );
      })
      .filter((t) => !subject || (t.subject?.toLowerCase().includes(subject) ?? false))
      .filter((t) => {
        if (status === 'active') return t.is_active;
        if (status === 'inactive') return !t.is_active;
        return true;
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name))
      .map((t) => {
        const linked = t.user_id ? users.find((u) => u.id === t.user_id) : null;
        return { ...t, linked_username: linked?.username ?? null };
      });

    sendSuccess(res, paginateItems(filtered, page, limit), 'Daftar guru berhasil dimuat.');
  });

  router.get('/teachers/:id', requireAuth, requirePermission('teachers.view'), (req, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const teacher = state.teachers.find((t) => t.id === id && t.deleted_at === null);
    if (!teacher) {
      sendError(res, 'Data guru tidak ditemukan.', 404);
      return;
    }
    const linked = teacher.user_id ? users.find((u) => u.id === teacher.user_id) : null;
    sendSuccess(res, { ...teacher, linked_username: linked?.username ?? null }, 'Detail guru berhasil dimuat.');
  });

  router.post('/teachers', requireAuth, requirePermission('teachers.manage'), (req: AuthedRequest, res) => {
    const fullName = str(req.body?.full_name);
    const gender = str(req.body?.gender, 'L').toUpperCase();
    const errors: Record<string, string> = {};
    if (fullName.length < 3 || fullName.length > 150) {
      errors.full_name = 'Nama lengkap guru wajib diisi (3–150 karakter).';
    }
    if (gender !== 'L' && gender !== 'P') {
      errors.gender = 'Jenis kelamin harus L atau P.';
    }
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data guru tidak valid.', 422, errors);
      return;
    }

    const now = new Date().toISOString();
    const id = nextTeacherId++;
    state.teachers.push({
      id,
      user_id: parseOptionalInt(req.body?.user_id),
      nip: nullableStr(req.body?.nip),
      nuptk: nullableStr(req.body?.nuptk),
      full_name: fullName,
      front_title: nullableStr(req.body?.front_title),
      back_title: nullableStr(req.body?.back_title),
      gender: gender as 'L' | 'P',
      birth_place: nullableStr(req.body?.birth_place),
      birth_date: nullableStr(req.body?.birth_date),
      phone: nullableStr(req.body?.phone),
      email: nullableStr(req.body?.email),
      address: nullableStr(req.body?.address),
      employment_status: str(req.body?.employment_status, 'PNS') || 'PNS',
      subject: nullableStr(req.body?.subject),
      school_role: str(req.body?.school_role, 'Guru Mapel') || 'Guru Mapel',
      is_active: req.body?.is_active !== undefined ? Boolean(req.body.is_active) : true,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });

    recordAudit(req, 'master.teacher.created', findActor(req), 'teacher', id);
    sendSuccess(res, { id, full_name: fullName }, 'Data guru berhasil ditambahkan.', 201);
  });

  router.put('/teachers/:id', requireAuth, requirePermission('teachers.manage'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = state.teachers.find((t) => t.id === id && t.deleted_at === null);
    if (!existing) {
      sendError(res, 'Data guru tidak ditemukan.', 404);
      return;
    }

    const fullName = str(req.body?.full_name, existing.full_name);
    const gender = str(req.body?.gender, existing.gender).toUpperCase();
    if (fullName.length < 3) {
      sendError(res, 'Data guru tidak valid.', 422, { full_name: 'Nama lengkap minimal 3 karakter.' });
      return;
    }

    existing.nip = req.body?.nip !== undefined ? nullableStr(req.body.nip) : existing.nip;
    existing.nuptk = req.body?.nuptk !== undefined ? nullableStr(req.body.nuptk) : existing.nuptk;
    existing.full_name = fullName;
    existing.front_title = req.body?.front_title !== undefined ? nullableStr(req.body.front_title) : existing.front_title;
    existing.back_title = req.body?.back_title !== undefined ? nullableStr(req.body.back_title) : existing.back_title;
    existing.gender = (gender === 'P' ? 'P' : 'L');
    existing.birth_place = req.body?.birth_place !== undefined ? nullableStr(req.body.birth_place) : existing.birth_place;
    existing.birth_date = req.body?.birth_date !== undefined ? nullableStr(req.body.birth_date) : existing.birth_date;
    existing.phone = req.body?.phone !== undefined ? nullableStr(req.body.phone) : existing.phone;
    existing.email = req.body?.email !== undefined ? nullableStr(req.body.email) : existing.email;
    existing.address = req.body?.address !== undefined ? nullableStr(req.body.address) : existing.address;
    existing.employment_status = str(req.body?.employment_status, existing.employment_status);
    existing.subject = req.body?.subject !== undefined ? nullableStr(req.body.subject) : existing.subject;
    existing.school_role = str(req.body?.school_role, existing.school_role);
    existing.is_active = req.body?.is_active !== undefined ? Boolean(req.body.is_active) : existing.is_active;
    existing.updated_at = new Date().toISOString();

    recordAudit(req, 'master.teacher.updated', findActor(req), 'teacher', id);
    sendSuccess(res, { id, full_name: fullName }, 'Data guru berhasil diperbarui.');
  });

  router.delete('/teachers/:id', requireAuth, requirePermission('teachers.manage'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = state.teachers.find((t) => t.id === id && t.deleted_at === null);
    if (!existing) {
      sendError(res, 'Data guru tidak ditemukan.', 404);
      return;
    }
    existing.deleted_at = new Date().toISOString();
    existing.is_active = false;
    recordAudit(req, 'master.teacher.deleted', findActor(req), 'teacher', id);
    sendSuccess(res, { id }, 'Data guru berhasil dihapus secara lunak.');
  });

  // ── 6. DATA SISWA (SINGLE SOURCE OF TRUTH + ROW-LEVEL SCOPING) ─────────────
  router.get('/students', requireAuth, requirePermission('students.view'), (req: AuthedRequest, res) => {
    const page = Number.parseInt(String(req.query.page ?? '1'), 10) || 1;
    const limit = Number.parseInt(String(req.query.limit ?? '15'), 10) || 15;
    const search = str(req.query.search).toLowerCase();
    const gradeLevel = str(req.query.grade_level);
    const classId = parseOptionalInt(req.query.class_id);
    const rombel = str(req.query.rombel);
    const gender = str(req.query.gender).toUpperCase();
    const status = str(req.query.status).toLowerCase();

    const scoped = filterStudentsByRoleScope(state.students, buildScopeContext(req));

    const enriched = scoped
      .map((s) => {
        const cls = s.current_class_id ? state.classes.find((c) => c.id === s.current_class_id) : null;
        return {
          id: s.id,
          nis: s.nis,
          nisn: s.nisn,
          full_name: s.full_name,
          nickname: s.nickname,
          gender: s.gender,
          status: s.status,
          phone: s.phone,
          entry_year: s.entry_year,
          current_class_id: s.current_class_id,
          class_name: cls?.name ?? null,
          grade_level: cls?.grade_level ?? null,
          rombel: cls?.rombel ?? null,
        };
      })
      .filter((s) => {
        if (!search) return true;
        return (
          s.full_name.toLowerCase().includes(search) ||
          s.nis.toLowerCase().includes(search) ||
          (s.nisn?.toLowerCase().includes(search) ?? false)
        );
      })
      .filter((s) => !gradeLevel || s.grade_level === gradeLevel)
      .filter((s) => !classId || s.current_class_id === classId)
      .filter((s) => !rombel || s.rombel === rombel)
      .filter((s) => !gender || s.gender === gender)
      .filter((s) => !status || s.status === status)
      .sort((a, b) => a.full_name.localeCompare(b.full_name));

    sendSuccess(res, paginateItems(enriched, page, limit), 'Daftar siswa berhasil dimuat.');
  });

  router.get('/students/:id', requireAuth, requirePermission('students.view'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const student = state.students.find((s) => s.id === id && s.deleted_at === null);
    if (!student) {
      sendError(res, 'Data siswa tidak ditemukan.', 404);
      return;
    }
    if (!canAccessStudentByRole(student, buildScopeContext(req))) {
      sendError(res, 'Anda tidak memiliki izin melihat detail siswa ini.', 403);
      return;
    }

    const cls = student.current_class_id ? state.classes.find((c) => c.id === student.current_class_id) : null;
    const parents = state.studentParents
      .filter((sp) => sp.student_id === id)
      .map((sp) => {
        const parent = state.parents.find((p) => p.id === sp.parent_id && p.deleted_at === null);
        if (!parent) return null;
        return {
          id: parent.id,
          full_name: parent.full_name,
          nik: parent.nik,
          gender: parent.gender,
          occupation: parent.occupation,
          education: parent.education,
          phone: parent.phone,
          email: parent.email,
          address: parent.address,
          relationship: sp.relationship,
          is_primary_contact: sp.is_primary_contact,
          is_primary_guardian: sp.is_primary_guardian,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null)
      .sort((a, b) => Number(b.is_primary_contact) - Number(a.is_primary_contact));

    const classHistories = state.studentClassHistories
      .filter((h) => h.student_id === id)
      .map((h) => {
        const ay = state.academicYears.find((y) => y.id === h.academic_year_id);
        const hc = state.classes.find((c) => c.id === h.class_id);
        const teacher = h.homeroom_teacher_id
          ? state.teachers.find((t) => t.id === h.homeroom_teacher_id)
          : null;
        return {
          id: h.id,
          academic_year_id: h.academic_year_id,
          academic_year_name: ay?.name ?? '—',
          class_id: h.class_id,
          class_name: hc?.name ?? '—',
          homeroom_teacher_id: h.homeroom_teacher_id,
          homeroom_teacher_name: teacher?.full_name ?? null,
          status: h.status,
          start_date: h.start_date,
          end_date: h.end_date,
          notes: h.notes,
          _start_year: ay?.start_year ?? 0,
        };
      })
      .sort((a, b) => b._start_year - a._start_year || b.id - a.id)
      .map(({ _start_year: _ignored, ...rest }) => rest);

    const bkSummary = deps.getStudentBkSummary
      ? deps.getStudentBkSummary(id, student.current_class_id, req.authPermissions ?? [])
      : { total_cases: 0, active_cases: 0, counseling_count: null, service_count: 0 };

    sendSuccess(
      res,
      {
        ...student,
        class_name: cls?.name ?? null,
        grade_level: cls?.grade_level ?? null,
        rombel: cls?.rombel ?? null,
        education_level: cls?.education_level ?? null,
        parents,
        class_histories: classHistories,
        bk_summary: bkSummary,
      },
      'Detail profil siswa berhasil dimuat.'
    );
  });

  router.post('/students', requireAuth, requirePermission('students.create'), (req: AuthedRequest, res) => {
    const nis = str(req.body?.nis);
    const fullName = str(req.body?.full_name);
    const gender = str(req.body?.gender, 'L').toUpperCase();
    const entryYear = Number.parseInt(String(req.body?.entry_year ?? new Date().getFullYear()), 10) || new Date().getFullYear();
    const classId = parseOptionalInt(req.body?.current_class_id);
    const statusRaw = str(req.body?.status, 'aktif') as StudentStatus;
    const status: StudentStatus = VALID_STUDENT_STATUSES.includes(statusRaw) ? statusRaw : 'aktif';

    const errors: Record<string, string> = {};
    if (nis.length < 3 || nis.length > 30) {
      errors.nis = 'NIS wajib diisi (3–30 karakter).';
    }
    if (fullName.length < 3 || fullName.length > 150) {
      errors.full_name = 'Nama lengkap siswa wajib diisi (3–150 karakter).';
    }
    if (gender !== 'L' && gender !== 'P') {
      errors.gender = 'Jenis kelamin harus L atau P.';
    }
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data siswa tidak valid.', 422, errors);
      return;
    }

    if (state.students.some((s) => s.deleted_at === null && s.nis === nis)) {
      sendError(res, 'NIS sudah terdaftar.', 422, { nis: 'NIS sudah digunakan siswa lain.' });
      return;
    }

    const now = new Date().toISOString();
    const id = nextStudentId++;
    state.students.push({
      id,
      user_id: parseOptionalInt(req.body?.user_id),
      nis,
      nisn: nullableStr(req.body?.nisn),
      nik: nullableStr(req.body?.nik),
      full_name: fullName,
      nickname: nullableStr(req.body?.nickname),
      gender: gender as 'L' | 'P',
      birth_place: nullableStr(req.body?.birth_place),
      birth_date: nullableStr(req.body?.birth_date),
      religion: nullableStr(req.body?.religion),
      status,
      phone: nullableStr(req.body?.phone),
      email: nullableStr(req.body?.email),
      address: nullableStr(req.body?.address),
      rt: nullableStr(req.body?.rt),
      rw: nullableStr(req.body?.rw),
      village: nullableStr(req.body?.village),
      district: nullableStr(req.body?.district),
      regency: nullableStr(req.body?.regency),
      province: nullableStr(req.body?.province),
      postal_code: nullableStr(req.body?.postal_code),
      entry_year: entryYear,
      current_class_id: classId,
      exam_number: nullableStr(req.body?.exam_number),
      photo_path: null,
      admin_notes: nullableStr(req.body?.admin_notes),
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });

    if (classId !== null) {
      recordClassHistory(id, classId, 'Penempatan kelas awal');
    }

    recordAudit(req, 'master.student.created', findActor(req), 'student', id);
    sendSuccess(res, { id, nis, full_name: fullName }, 'Data siswa berhasil ditambahkan.', 201);
  });

  router.put('/students/:id', requireAuth, requirePermission('students.update'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = state.students.find((s) => s.id === id && s.deleted_at === null);
    if (!existing) {
      sendError(res, 'Data siswa tidak ditemukan.', 404);
      return;
    }

    const nis = str(req.body?.nis, existing.nis);
    const fullName = str(req.body?.full_name, existing.full_name);
    if (nis.length < 3 || fullName.length < 3) {
      sendError(res, 'Data siswa tidak valid.', 422, { full_name: 'NIS dan nama lengkap wajib diisi.' });
      return;
    }
    if (state.students.some((s) => s.id !== id && s.deleted_at === null && s.nis === nis)) {
      sendError(res, 'NIS sudah terdaftar.', 422, { nis: 'NIS sudah digunakan siswa lain.' });
      return;
    }

    const prevClassId = existing.current_class_id;
    const newClassId =
      req.body?.current_class_id !== undefined
        ? parseOptionalInt(req.body.current_class_id)
        : existing.current_class_id;
    const statusRaw = str(req.body?.status, existing.status) as StudentStatus;

    existing.nis = nis;
    existing.nisn = req.body?.nisn !== undefined ? nullableStr(req.body.nisn) : existing.nisn;
    existing.nik = req.body?.nik !== undefined ? nullableStr(req.body.nik) : existing.nik;
    existing.full_name = fullName;
    existing.nickname = req.body?.nickname !== undefined ? nullableStr(req.body.nickname) : existing.nickname;
    existing.gender = str(req.body?.gender, existing.gender).toUpperCase() === 'P' ? 'P' : 'L';
    existing.birth_place = req.body?.birth_place !== undefined ? nullableStr(req.body.birth_place) : existing.birth_place;
    existing.birth_date = req.body?.birth_date !== undefined ? nullableStr(req.body.birth_date) : existing.birth_date;
    existing.religion = req.body?.religion !== undefined ? nullableStr(req.body.religion) : existing.religion;
    existing.status = VALID_STUDENT_STATUSES.includes(statusRaw) ? statusRaw : existing.status;
    existing.phone = req.body?.phone !== undefined ? nullableStr(req.body.phone) : existing.phone;
    existing.email = req.body?.email !== undefined ? nullableStr(req.body.email) : existing.email;
    existing.address = req.body?.address !== undefined ? nullableStr(req.body.address) : existing.address;
    existing.rt = req.body?.rt !== undefined ? nullableStr(req.body.rt) : existing.rt;
    existing.rw = req.body?.rw !== undefined ? nullableStr(req.body.rw) : existing.rw;
    existing.village = req.body?.village !== undefined ? nullableStr(req.body.village) : existing.village;
    existing.district = req.body?.district !== undefined ? nullableStr(req.body.district) : existing.district;
    existing.regency = req.body?.regency !== undefined ? nullableStr(req.body.regency) : existing.regency;
    existing.province = req.body?.province !== undefined ? nullableStr(req.body.province) : existing.province;
    existing.postal_code = req.body?.postal_code !== undefined ? nullableStr(req.body.postal_code) : existing.postal_code;
    existing.entry_year = Number.parseInt(String(req.body?.entry_year ?? existing.entry_year), 10) || existing.entry_year;
    existing.current_class_id = newClassId;
    existing.exam_number = req.body?.exam_number !== undefined ? nullableStr(req.body.exam_number) : existing.exam_number;
    existing.admin_notes = req.body?.admin_notes !== undefined ? nullableStr(req.body.admin_notes) : existing.admin_notes;
    existing.updated_at = new Date().toISOString();

    if (newClassId !== null && prevClassId !== newClassId) {
      recordClassHistory(id, newClassId, 'Perubahan penempatan kelas');
    }

    recordAudit(req, 'master.student.updated', findActor(req), 'student', id);
    sendSuccess(res, { id, full_name: fullName }, 'Data siswa berhasil diperbarui.');
  });

  router.delete('/students/:id', requireAuth, requirePermission('students.delete'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = state.students.find((s) => s.id === id && s.deleted_at === null);
    if (!existing) {
      sendError(res, 'Data siswa tidak ditemukan.', 404);
      return;
    }
    existing.deleted_at = new Date().toISOString();
    existing.status = 'keluar';
    recordAudit(req, 'master.student.deleted', findActor(req), 'student', id);
    sendSuccess(res, { id }, 'Data siswa berhasil dihapus secara lunak.');
  });

  // ── 7. DATA ORANG TUA / WALI ───────────────────────────────────────────────
  router.get('/parents', requireAuth, requirePermission('parents.view'), (req: AuthedRequest, res) => {
    const page = Number.parseInt(String(req.query.page ?? '1'), 10) || 1;
    const limit = Number.parseInt(String(req.query.limit ?? '15'), 10) || 15;
    const search = str(req.query.search).toLowerCase();

    const scoped = filterParentsByRoleScope(state.parents, buildScopeContext(req));

    const enriched = scoped
      .map((p) => {
        const linkedStudents = state.studentParents
          .filter((sp) => sp.parent_id === p.id)
          .map((sp) => {
            const st = state.students.find((s) => s.id === sp.student_id && s.deleted_at === null);
            if (!st) return null;
            return {
              student_id: st.id,
              student_name: st.full_name,
              nis: st.nis,
              relationship: sp.relationship,
              is_primary_contact: sp.is_primary_contact,
              is_primary_guardian: sp.is_primary_guardian,
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);

        return { ...p, students: linkedStudents };
      })
      .filter((p) => {
        if (!search) return true;
        return (
          p.full_name.toLowerCase().includes(search) ||
          (p.phone?.toLowerCase().includes(search) ?? false) ||
          p.students.some((st) => st.student_name.toLowerCase().includes(search))
        );
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name));

    sendSuccess(res, paginateItems(enriched, page, limit), 'Daftar orang tua/wali berhasil dimuat.');
  });

  router.post('/parents', requireAuth, requirePermission('parents.manage'), (req: AuthedRequest, res) => {
    const fullName = str(req.body?.full_name);
    const gender = str(req.body?.gender, 'L').toUpperCase();
    const errors: Record<string, string> = {};
    if (fullName.length < 3 || fullName.length > 150) {
      errors.full_name = 'Nama lengkap orang tua/wali wajib diisi (3–150 karakter).';
    }
    if (gender !== 'L' && gender !== 'P') {
      errors.gender = 'Jenis kelamin harus L atau P.';
    }
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data orang tua/wali tidak valid.', 422, errors);
      return;
    }

    const now = new Date().toISOString();
    const id = nextParentId++;
    state.parents.push({
      id,
      user_id: parseOptionalInt(req.body?.user_id),
      full_name: fullName,
      nik: nullableStr(req.body?.nik),
      gender: gender as 'L' | 'P',
      birth_place: nullableStr(req.body?.birth_place),
      birth_date: nullableStr(req.body?.birth_date),
      occupation: nullableStr(req.body?.occupation),
      education: nullableStr(req.body?.education),
      phone: nullableStr(req.body?.phone),
      email: nullableStr(req.body?.email),
      address: nullableStr(req.body?.address),
      is_active: req.body?.is_active !== undefined ? Boolean(req.body.is_active) : true,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });

    if (Array.isArray(req.body?.student_links)) {
      syncParentStudentLinks(id, req.body.student_links);
    }

    recordAudit(req, 'master.parent.created', findActor(req), 'parent', id);
    sendSuccess(res, { id, full_name: fullName }, 'Data orang tua/wali berhasil ditambahkan.', 201);
  });

  router.put('/parents/:id', requireAuth, requirePermission('parents.manage'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = state.parents.find((p) => p.id === id && p.deleted_at === null);
    if (!existing) {
      sendError(res, 'Data orang tua/wali tidak ditemukan.', 404);
      return;
    }

    const fullName = str(req.body?.full_name, existing.full_name);
    if (fullName.length < 3) {
      sendError(res, 'Data orang tua/wali tidak valid.', 422, { full_name: 'Nama lengkap minimal 3 karakter.' });
      return;
    }

    existing.full_name = fullName;
    existing.nik = req.body?.nik !== undefined ? nullableStr(req.body.nik) : existing.nik;
    existing.gender = str(req.body?.gender, existing.gender).toUpperCase() === 'P' ? 'P' : 'L';
    existing.birth_place = req.body?.birth_place !== undefined ? nullableStr(req.body.birth_place) : existing.birth_place;
    existing.birth_date = req.body?.birth_date !== undefined ? nullableStr(req.body.birth_date) : existing.birth_date;
    existing.occupation = req.body?.occupation !== undefined ? nullableStr(req.body.occupation) : existing.occupation;
    existing.education = req.body?.education !== undefined ? nullableStr(req.body.education) : existing.education;
    existing.phone = req.body?.phone !== undefined ? nullableStr(req.body.phone) : existing.phone;
    existing.email = req.body?.email !== undefined ? nullableStr(req.body.email) : existing.email;
    existing.address = req.body?.address !== undefined ? nullableStr(req.body.address) : existing.address;
    existing.is_active = req.body?.is_active !== undefined ? Boolean(req.body.is_active) : existing.is_active;
    existing.updated_at = new Date().toISOString();

    if (Array.isArray(req.body?.student_links)) {
      syncParentStudentLinks(id, req.body.student_links);
    }

    recordAudit(req, 'master.parent.updated', findActor(req), 'parent', id);
    sendSuccess(res, { id, full_name: fullName }, 'Data orang tua/wali berhasil diperbarui.');
  });

  router.delete('/parents/:id', requireAuth, requirePermission('parents.manage'), (req: AuthedRequest, res) => {
    const id = Number.parseInt(String(req.params.id), 10);
    const existing = state.parents.find((p) => p.id === id && p.deleted_at === null);
    if (!existing) {
      sendError(res, 'Data orang tua/wali tidak ditemukan.', 404);
      return;
    }
    existing.deleted_at = new Date().toISOString();
    existing.is_active = false;
    recordAudit(req, 'master.parent.deleted', findActor(req), 'parent', id);
    sendSuccess(res, { id }, 'Data orang tua/wali berhasil dihapus secara lunak.');
  });

  return router;
}
