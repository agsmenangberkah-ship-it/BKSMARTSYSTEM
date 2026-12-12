/**
 * Pure domain logic untuk Master Data (Milestone 02).
 * Diuji langsung menggunakan node:test dan digunakan oleh Preview Dev API Server
 * (mirror 1:1 dengan validasi & scoping di PHP REST API controllers).
 */

export type EducationLevel = 'SD' | 'SMP' | 'SMA' | 'SMK';
export type SemesterName = 'Ganjil' | 'Genap';
export type StudentStatus = 'aktif' | 'lulus' | 'pindah' | 'keluar' | 'cuti';
export type ParentRelationship = 'Ayah' | 'Ibu' | 'Wali';

export const ALLOWED_GRADES_BY_LEVEL: Record<EducationLevel, readonly string[]> = {
  SD: ['1', '2', '3', '4', '5', '6'],
  SMP: ['VII', 'VIII', 'IX'],
  SMA: ['X', 'XI', 'XII'],
  SMK: ['X', 'XI', 'XII'],
};

export interface AcademicYearEntity {
  id: number;
  name: string;
  start_year: number;
  end_year: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SemesterEntity {
  id: number;
  academic_year_id: number;
  name: SemesterName;
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
}

export interface ClassTeacherAssignmentEntity {
  id: number;
  academic_year_id: number;
  class_id: number;
  teacher_id: number;
  is_active: boolean;
}

export interface TeacherScopeEntity {
  id: number;
  user_id: number | null;
  deleted_at: string | null;
}

export interface StudentScopeEntity {
  id: number;
  user_id: number | null;
  current_class_id: number | null;
  deleted_at: string | null;
}

export interface ParentScopeEntity {
  id: number;
  user_id: number | null;
  deleted_at: string | null;
}

export interface StudentParentLinkEntity {
  student_id: number;
  parent_id: number;
  relationship: ParentRelationship;
  is_primary_contact: boolean;
  is_primary_guardian: boolean;
}

export interface ScopeContext {
  roleCode: string;
  userId: number;
  activeAcademicYearId: number | null;
  teachers: TeacherScopeEntity[];
  assignments: ClassTeacherAssignmentEntity[];
  parents: ParentScopeEntity[];
  studentParents: StudentParentLinkEntity[];
  students?: StudentScopeEntity[];
}

export function isEducationLevel(value: string): value is EducationLevel {
  return value === 'SD' || value === 'SMP' || value === 'SMA' || value === 'SMK';
}

export function validateClassGrade(
  level: string,
  grade: string
): { valid: boolean; error?: string } {
  const normalizedLevel = level.trim().toUpperCase();
  const normalizedGrade = grade.trim();

  if (!isEducationLevel(normalizedLevel)) {
    return { valid: false, error: 'Jenjang harus SD, SMP, SMA, atau SMK.' };
  }

  const allowed = ALLOWED_GRADES_BY_LEVEL[normalizedLevel];
  if (!allowed.includes(normalizedGrade)) {
    return {
      valid: false,
      error: `Tingkat untuk ${normalizedLevel} harus salah satu dari: ${allowed.join(', ')}`,
    };
  }

  return { valid: true };
}

export function buildClassName(grade: string, rombel: string, majorCode?: string | null): string {
  const base = `${grade.trim()}-${rombel.trim()}`;
  return majorCode && majorCode.trim().length > 0 ? `${base} ${majorCode.trim()}` : base;
}

/**
 * Memastikan tepat 1 tahun pelajaran aktif dan 1 semester aktif di seluruh sistem.
 */
export function enforceSingleActiveYearAndSemester(
  years: AcademicYearEntity[],
  semesters: SemesterEntity[],
  targetYearId: number,
  targetSemester: SemesterName
): { years: AcademicYearEntity[]; semesters: SemesterEntity[] } {
  const updatedYears = years.map((y) => ({
    ...y,
    is_active: y.id === targetYearId,
  }));
  const updatedSemesters = semesters.map((s) => ({
    ...s,
    is_active: s.academic_year_id === targetYearId && s.name === targetSemester,
  }));
  return { years: updatedYears, semesters: updatedSemesters };
}

function getHomeroomClassIds(ctx: ScopeContext): Set<number> {
  if (!ctx.activeAcademicYearId) {
    return new Set();
  }
  const teacherIds = new Set(
    ctx.teachers
      .filter((t) => t.deleted_at === null && t.user_id === ctx.userId)
      .map((t) => t.id)
  );
  if (teacherIds.size === 0) {
    return new Set();
  }
  return new Set(
    ctx.assignments
      .filter(
        (a) =>
          a.is_active &&
          a.academic_year_id === ctx.activeAcademicYearId &&
          teacherIds.has(a.teacher_id)
      )
      .map((a) => a.class_id)
  );
}

function getLinkedStudentIdsForParentUser(ctx: ScopeContext): Set<number> {
  const parentIds = new Set(
    ctx.parents
      .filter((p) => p.deleted_at === null && p.user_id === ctx.userId)
      .map((p) => p.id)
  );
  if (parentIds.size === 0) {
    return new Set();
  }
  return new Set(
    ctx.studentParents
      .filter((sp) => parentIds.has(sp.parent_id))
      .map((sp) => sp.student_id)
  );
}

export function filterStudentsByRoleScope<T extends StudentScopeEntity>(
  students: T[],
  ctx: ScopeContext
): T[] {
  const activeStudents = students.filter((s) => s.deleted_at === null);

  if (
    ctx.roleCode === 'SUPER_ADMIN' ||
    ctx.roleCode === 'ADMIN_SEKOLAH' ||
    ctx.roleCode === 'KEPALA_SEKOLAH' ||
    ctx.roleCode === 'GURU_BK' ||
    ctx.roleCode === 'GURU_MAPEL'
  ) {
    return activeStudents;
  }

  if (ctx.roleCode === 'SISWA') {
    return activeStudents.filter((s) => s.user_id === ctx.userId);
  }

  if (ctx.roleCode === 'ORANG_TUA') {
    const allowedIds = getLinkedStudentIdsForParentUser(ctx);
    return activeStudents.filter((s) => allowedIds.has(s.id));
  }

  if (ctx.roleCode === 'WALI_KELAS') {
    const homeroomClasses = getHomeroomClassIds(ctx);
    return activeStudents.filter(
      (s) => s.current_class_id !== null && homeroomClasses.has(s.current_class_id)
    );
  }

  return [];
}

export function canAccessStudentByRole(
  student: StudentScopeEntity | undefined,
  ctx: ScopeContext
): boolean {
  if (!student || student.deleted_at !== null) {
    return false;
  }
  return filterStudentsByRoleScope([student], ctx).length === 1;
}

export function filterParentsByRoleScope<T extends ParentScopeEntity>(
  parents: T[],
  ctx: ScopeContext
): T[] {
  const activeParents = parents.filter((p) => p.deleted_at === null);

  if (
    ctx.roleCode === 'SUPER_ADMIN' ||
    ctx.roleCode === 'ADMIN_SEKOLAH' ||
    ctx.roleCode === 'KEPALA_SEKOLAH' ||
    ctx.roleCode === 'GURU_BK'
  ) {
    return activeParents;
  }

  if (ctx.roleCode === 'ORANG_TUA') {
    return activeParents.filter((p) => p.user_id === ctx.userId);
  }

  if (ctx.roleCode === 'WALI_KELAS') {
    const homeroomClasses = getHomeroomClassIds(ctx);
    const homeroomStudentIds = new Set(
      (ctx.students ?? [])
        .filter(
          (s) =>
            s.deleted_at === null &&
            s.current_class_id !== null &&
            homeroomClasses.has(s.current_class_id)
        )
        .map((s) => s.id)
    );
    const allowedParentIds = new Set(
      ctx.studentParents
        .filter((sp) => homeroomStudentIds.has(sp.student_id))
        .map((sp) => sp.parent_id)
    );
    return activeParents.filter((p) => allowedParentIds.has(p.id));
  }

  return [];
}

export function paginateItems<T>(
  items: T[],
  pageInput: number,
  limitInput: number
): {
  items: T[];
  pagination: { page: number; limit: number; total: number; total_pages: number };
} {
  const limit = Math.min(50, Math.max(5, Math.floor(limitInput) || 15));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(totalPages, Math.max(1, Math.floor(pageInput) || 1));
  const start = (page - 1) * limit;

  return {
    items: items.slice(start, start + limit),
    pagination: {
      page,
      limit,
      total,
      total_pages: totalPages,
    },
  };
}
