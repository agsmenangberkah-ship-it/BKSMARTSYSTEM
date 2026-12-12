import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClassName,
  canAccessStudentByRole,
  enforceSingleActiveYearAndSemester,
  filterParentsByRoleScope,
  filterStudentsByRoleScope,
  paginateItems,
  validateClassGrade,
  type AcademicYearEntity,
  type ScopeContext,
  type SemesterEntity,
} from './masterDataLogic';

test('validateClassGrade enforces valid education level and grade combinations across SD, SMP, SMA, SMK', () => {
  assert.equal(validateClassGrade('SD', '1').valid, true);
  assert.equal(validateClassGrade('SD', '6').valid, true);
  assert.equal(validateClassGrade('SD', 'VII').valid, false);

  assert.equal(validateClassGrade('SMP', 'VII').valid, true);
  assert.equal(validateClassGrade('SMP', 'IX').valid, true);
  assert.equal(validateClassGrade('SMP', 'X').valid, false);

  assert.equal(validateClassGrade('SMA', 'XI').valid, true);
  assert.equal(validateClassGrade('SMK', 'XII').valid, true);
  assert.equal(validateClassGrade('SMK', 'IX').valid, false);
  assert.equal(validateClassGrade('PAUD', '1').valid, false);
});

test('buildClassName formats class names cleanly with or without major code', () => {
  assert.equal(buildClassName('VII', 'A'), 'VII-A');
  assert.equal(buildClassName('XI', '1', 'RPL'), 'XI-1 RPL');
});

test('enforceSingleActiveYearAndSemester keeps strictly one active year and one active semester', () => {
  const years: AcademicYearEntity[] = [
    { id: 1, name: '2025/2026', start_year: 2025, end_year: 2026, is_active: true, created_at: '', updated_at: '' },
    { id: 2, name: '2026/2027', start_year: 2026, end_year: 2027, is_active: false, created_at: '', updated_at: '' },
  ];
  const semesters: SemesterEntity[] = [
    { id: 1, academic_year_id: 1, name: 'Ganjil', is_active: false, start_date: null, end_date: null },
    { id: 2, academic_year_id: 1, name: 'Genap', is_active: true, start_date: null, end_date: null },
    { id: 3, academic_year_id: 2, name: 'Ganjil', is_active: false, start_date: null, end_date: null },
    { id: 4, academic_year_id: 2, name: 'Genap', is_active: false, start_date: null, end_date: null },
  ];

  const result = enforceSingleActiveYearAndSemester(years, semesters, 2, 'Ganjil');
  assert.deepEqual(
    result.years.filter((y) => y.is_active).map((y) => y.id),
    [2]
  );
  assert.deepEqual(
    result.semesters.filter((s) => s.is_active).map((s) => `${s.academic_year_id}:${s.name}`),
    ['2:Ganjil']
  );
});

test('row-level RBAC scoping restricts SISWA, ORANG_TUA, and WALI_KELAS accurately', () => {
  const students = [
    { id: 1, user_id: 7, current_class_id: 10, deleted_at: null },
    { id: 2, user_id: null, current_class_id: 10, deleted_at: null },
    { id: 3, user_id: null, current_class_id: 20, deleted_at: null },
    { id: 4, user_id: null, current_class_id: 10, deleted_at: '2026-01-01T00:00:00Z' },
  ];
  const parents = [
    { id: 100, user_id: 8, deleted_at: null },
    { id: 101, user_id: null, deleted_at: null },
    { id: 102, user_id: null, deleted_at: null },
  ];
  const baseCtx: Omit<ScopeContext, 'roleCode' | 'userId'> = {
    activeAcademicYearId: 2,
    teachers: [{ id: 50, user_id: 5, deleted_at: null }],
    assignments: [{ id: 1, academic_year_id: 2, class_id: 10, teacher_id: 50, is_active: true }],
    parents,
    studentParents: [
      { student_id: 1, parent_id: 100, relationship: 'Ayah', is_primary_contact: true, is_primary_guardian: true },
      { student_id: 2, parent_id: 101, relationship: 'Ibu', is_primary_contact: true, is_primary_guardian: true },
      { student_id: 3, parent_id: 102, relationship: 'Ayah', is_primary_contact: true, is_primary_guardian: true },
    ],
    students,
  };

  // GURU_BK sees all non-deleted students
  assert.deepEqual(
    filterStudentsByRoleScope(students, { ...baseCtx, roleCode: 'GURU_BK', userId: 4 }).map((s) => s.id),
    [1, 2, 3]
  );

  // WALI_KELAS only sees students in homeroom class 10 (and excludes soft-deleted student 4)
  const waliCtx = { ...baseCtx, roleCode: 'WALI_KELAS', userId: 5 };
  assert.deepEqual(
    filterStudentsByRoleScope(students, waliCtx).map((s) => s.id),
    [1, 2]
  );
  assert.equal(canAccessStudentByRole(students[0], waliCtx), true);
  assert.equal(canAccessStudentByRole(students[2], waliCtx), false);
  assert.deepEqual(
    filterParentsByRoleScope(parents, waliCtx).map((p) => p.id),
    [100, 101]
  );

  // SISWA only sees own record
  const siswaCtx = { ...baseCtx, roleCode: 'SISWA', userId: 7 };
  assert.deepEqual(
    filterStudentsByRoleScope(students, siswaCtx).map((s) => s.id),
    [1]
  );
  assert.equal(canAccessStudentByRole(students[1], siswaCtx), false);

  // ORANG_TUA only sees linked children and own parent record
  const ortuCtx = { ...baseCtx, roleCode: 'ORANG_TUA', userId: 8 };
  assert.deepEqual(
    filterStudentsByRoleScope(students, ortuCtx).map((s) => s.id),
    [1]
  );
  assert.deepEqual(
    filterParentsByRoleScope(parents, ortuCtx).map((p) => p.id),
    [100]
  );
});

test('paginateItems clamps page and limit safely', () => {
  const data = Array.from({ length: 23 }, (_, i) => i + 1);
  const page2 = paginateItems(data, 2, 10);
  assert.deepEqual(page2.items, [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  assert.equal(page2.pagination.total_pages, 3);

  const clamped = paginateItems(data, 99, 10);
  assert.equal(clamped.pagination.page, 3);
  assert.deepEqual(clamped.items, [21, 22, 23]);
});
