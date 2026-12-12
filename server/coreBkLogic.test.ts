import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCaseTimeline,
  computeBkDashboardAnalytics,
  computeEffectiveFollowUpStatus,
  filterCasesByRoleScope,
  filterProblemReportsByRoleScope,
  hasSensitiveBkAccess,
  sanitizeCaseForRole,
  validateCaseReferral,
  validateCaseResolution,
  type BkCaseEntity,
  type CoreBkState,
  type ProblemReportEntity,
} from './coreBkLogic';
import type { ScopeContext } from './masterDataLogic';

function makeScope(roleCode: string, userId: number): ScopeContext {
  return {
    roleCode,
    userId,
    activeAcademicYearId: 2,
    teachers: [{ id: 2, user_id: 5, deleted_at: null }],
    assignments: [{ id: 1, academic_year_id: 2, class_id: 1, teacher_id: 2, is_active: true }],
    parents: [{ id: 1, user_id: 8, deleted_at: null }],
    studentParents: [
      { student_id: 1, parent_id: 1, relationship: 'Ayah', is_primary_contact: true, is_primary_guardian: true },
    ],
    students: [
      { id: 1, user_id: 7, current_class_id: 1, deleted_at: null },
      { id: 2, user_id: null, current_class_id: 1, deleted_at: null },
      { id: 3, user_id: null, current_class_id: 2, deleted_at: null },
    ],
  };
}

describe('Core BK Domain Logic (Milestone 03)', () => {
  it('detects OVERDUE automatically for PLANNED/IN_PROGRESS follow-ups past due_date', () => {
    assert.equal(computeEffectiveFollowUpStatus('PLANNED', '2026-10-01', '2026-10-15'), 'OVERDUE');
    assert.equal(computeEffectiveFollowUpStatus('IN_PROGRESS', '2026-10-14', '2026-10-15'), 'OVERDUE');
    assert.equal(computeEffectiveFollowUpStatus('PLANNED', '2026-10-15', '2026-10-15'), 'PLANNED');
    assert.equal(computeEffectiveFollowUpStatus('COMPLETED', '2026-10-01', '2026-10-15'), 'COMPLETED');
    assert.equal(computeEffectiveFollowUpStatus('CANCELLED', '2026-10-01', '2026-10-15'), 'CANCELLED');
  });

  it('requires mandatory resolution and referral fields when closing or referring a case', () => {
    const emptyRes = validateCaseResolution({});
    assert.ok(emptyRes.resolution_result);
    assert.ok(emptyRes.resolution_evaluation);
    assert.ok(emptyRes.resolution_recommendation);

    const validRes = validateCaseResolution({
      resolution_result: 'Siswa hadir tepat waktu selama 3 minggu berturut-turut.',
      resolution_evaluation: 'Pendampingan konseling dan koordinasi orang tua berjalan efektif.',
      resolution_recommendation: 'Pertahankan komunikasi berkala bersama wali kelas.',
    });
    assert.deepEqual(validRes, {});

    const emptyRef = validateCaseReferral({});
    assert.ok(emptyRef.referral_reason);
    assert.ok(emptyRef.resolution_recommendation);

    const validRef = validateCaseReferral({
      referral_reason: 'Memerlukan asesmen lanjutan oleh psikolog klinis eksternal.',
      resolution_recommendation: 'Koordinasi persetujuan orang tua sebelum proses rujukan.',
    });
    assert.deepEqual(validRef, {});
  });

  it('enforces strict privacy for sensitive BK notes/counseling access and case output sanitization', () => {
    assert.equal(hasSensitiveBkAccess('GURU_BK', ['bk.case_notes.view', 'bk.counseling.view']), true);
    assert.equal(hasSensitiveBkAccess('SUPER_ADMIN', ['bk.case_notes.view']), true);

    // Non-BK roles must NEVER have sensitive access even if checked directly
    for (const nonBkRole of ['ADMIN_SEKOLAH', 'KEPALA_SEKOLAH', 'WALI_KELAS', 'GURU_MAPEL', 'SISWA', 'ORANG_TUA']) {
      assert.equal(hasSensitiveBkAccess(nonBkRole, ['bk.case_notes.view', 'bk.counseling.view']), false);
    }

    const rawCase = {
      id: 1,
      case_number: 'KSS-2026-0001',
      title: 'Pendampingan Kedisiplinan',
      initial_description: 'Deskripsi sensitif awal',
      identification: 'Hasil identifikasi mendalam rahasia',
      initial_assessment: 'Asesmen awal internal BK',
      resolution_evaluation: 'Evaluasi klinis rahasia',
      referral_reason: 'Alasan rujukan rahasia',
    };

    const fullBk = sanitizeCaseForRole(rawCase, 'GURU_BK', ['bk.case_notes.view']);
    assert.equal(fullBk.access_level, 'FULL_BK');
    assert.equal(fullBk.identification, 'Hasil identifikasi mendalam rahasia');

    const waliSanitized = sanitizeCaseForRole(rawCase, 'WALI_KELAS', ['bk.cases.view']);
    assert.equal(waliSanitized.access_level, 'SUMMARY_ONLY');
    assert.equal(waliSanitized.initial_description, null);
    assert.equal(waliSanitized.identification, null);
    assert.equal(waliSanitized.initial_assessment, null);
    assert.equal(waliSanitized.resolution_evaluation, null);
    assert.equal(waliSanitized.referral_reason, null);
  });

  it('enforces row-level scoping for Problem Reports and Cases across roles', () => {
    const reports: ProblemReportEntity[] = [
      {
        id: 1, report_number: 'LAP-2026-0001', student_id: 1, reporter_user_id: 5,
        reporter_type: 'WALI_KELAS', reporter_name: 'Wali Kelas', category_id: 6,
        report_date: '2026-10-01', title: 'R1', description: 'Desc 1', urgency: 'SEDANG',
        status: 'BARU', reviewed_by: null, reviewed_at: null, review_notes: null,
        converted_case_id: null, created_at: '2026-10-01', updated_at: '2026-10-01', deleted_at: null,
      },
      {
        id: 2, report_number: 'LAP-2026-0002', student_id: 3, reporter_user_id: 6,
        reporter_type: 'GURU_MAPEL', reporter_name: 'Guru Mapel', category_id: 3,
        report_date: '2026-10-02', title: 'R2', description: 'Desc 2', urgency: 'TINGGI',
        status: 'BARU', reviewed_by: null, reviewed_at: null, review_notes: null,
        converted_case_id: null, created_at: '2026-10-02', updated_at: '2026-10-02', deleted_at: null,
      },
    ];

    // Guru Mapel (user 6) sees only own report (#2)
    assert.deepEqual(
      filterProblemReportsByRoleScope(reports, makeScope('GURU_MAPEL', 6)).map((r) => r.id),
      [2]
    );
    // Wali Kelas VII-A (user 5) sees student 1's report (#1), not student 3 (#2)
    assert.deepEqual(
      filterProblemReportsByRoleScope(reports, makeScope('WALI_KELAS', 5)).map((r) => r.id),
      [1]
    );
    // Siswa (user 7 -> student 1) sees only #1
    assert.deepEqual(
      filterProblemReportsByRoleScope(reports, makeScope('SISWA', 7)).map((r) => r.id),
      [1]
    );
    // Orang Tua (user 8 -> student 1) sees only #1
    assert.deepEqual(
      filterProblemReportsByRoleScope(reports, makeScope('ORANG_TUA', 8)).map((r) => r.id),
      [1]
    );

    const cases: BkCaseEntity[] = [
      {
        id: 10, case_number: 'KSS-2026-0001', student_id: 1, problem_report_id: 1, category_id: 6,
        title: 'Kasus Siswa 1', initial_description: 'Desc', identification: null, initial_assessment: null,
        priority: 'SEDANG', status: 'IN_PROGRESS', assigned_counselor_id: 4,
        opened_at: '2026-10-02T09:00:00Z', closed_at: null, resolution_result: null,
        resolution_evaluation: null, resolution_recommendation: null, referral_reason: null,
        referred_at: null, created_by: 4, created_at: '2026-10-02T09:00:00Z', updated_at: '2026-10-02T09:00:00Z', deleted_at: null,
      },
      {
        id: 11, case_number: 'KSS-2026-0002', student_id: 3, problem_report_id: 2, category_id: 3,
        title: 'Kasus Siswa 3', initial_description: 'Desc', identification: null, initial_assessment: null,
        priority: 'TINGGI', status: 'OPEN', assigned_counselor_id: 4,
        opened_at: '2026-10-03T09:00:00Z', closed_at: null, resolution_result: null,
        resolution_evaluation: null, resolution_recommendation: null, referral_reason: null,
        referred_at: null, created_by: 4, created_at: '2026-10-03T09:00:00Z', updated_at: '2026-10-03T09:00:00Z', deleted_at: null,
      },
    ];

    assert.deepEqual(filterCasesByRoleScope(cases, makeScope('GURU_MAPEL', 6)), []);
    assert.deepEqual(filterCasesByRoleScope(cases, makeScope('WALI_KELAS', 5)).map((c) => c.id), [10]);
    assert.deepEqual(filterCasesByRoleScope(cases, makeScope('SISWA', 7)).map((c) => c.id), [10]);
    assert.deepEqual(filterCasesByRoleScope(cases, makeScope('ORANG_TUA', 8)).map((c) => c.id), [10]);
    assert.deepEqual(filterCasesByRoleScope(cases, makeScope('GURU_BK', 4)).map((c) => c.id), [10, 11]);
  });

  it('builds chronological Case Timeline and hides sensitive events for non-BK roles', () => {
    const bkCase: BkCaseEntity = {
      id: 1, case_number: 'KSS-2026-0001', student_id: 1, problem_report_id: 1, category_id: 3,
      title: 'Pendampingan Belajar', initial_description: 'Desc', identification: 'Ident', initial_assessment: null,
      priority: 'TINGGI', status: 'RESOLVED', assigned_counselor_id: 4,
      opened_at: '2026-10-02T09:00:00.000Z', closed_at: '2026-10-10T10:00:00.000Z',
      resolution_result: 'Tuntas', resolution_evaluation: 'Baik', resolution_recommendation: 'Lanjutkan',
      referral_reason: null, referred_at: null, created_by: 4,
      created_at: '2026-10-02T09:00:00.000Z', updated_at: '2026-10-10T10:00:00.000Z', deleted_at: null,
    };

    const fullTimeline = buildCaseTimeline({
      bkCase,
      report: {
        id: 1, report_number: 'LAP-2026-0001', student_id: 1, reporter_user_id: 5,
        reporter_type: 'WALI_KELAS', reporter_name: 'Wali Kelas', category_id: 3,
        report_date: '2026-10-01', title: 'Laporan Awal', description: 'Desc', urgency: 'TINGGI',
        status: 'DIUBAH_MENJADI_KASUS', reviewed_by: 4, reviewed_at: null, review_notes: null,
        converted_case_id: 1, created_at: '2026-10-01', updated_at: '2026-10-01', deleted_at: null,
      },
      notes: [{
        id: 1, case_id: 1, author_id: 4, author_name: 'Guru BK', note_type: 'IDENTIFIKASI',
        note_content: 'Rahasia', is_confidential: true, created_at: '2026-10-03T10:00:00.000Z',
        updated_at: '2026-10-03T10:00:00.000Z', deleted_at: null,
      }],
      counselings: [{
        id: 1, session_number: 'KSL-2026-0001', case_id: 1, session_type: 'INDIVIDU', student_id: 1,
        counselor_id: 4, counselor_name: 'Guru BK', session_date: '2026-10-04', start_time: '09:00',
        end_time: '09:45', location: 'Ruang BK', topic: 'Konseling Awal', process_summary: 'Rahasia',
        result_summary: null, follow_up_plan: null, confidentiality_level: 'INTERNAL_BK',
        created_at: '2026-10-04', updated_at: '2026-10-04', deleted_at: null,
      }],
      services: [],
      followUps: [],
      monitorings: [{
        id: 1, case_id: 1, follow_up_id: null, monitoring_date: '2026-10-08',
        status_progress: 'SIGNIFIKAN', progress_summary: 'Perkembangan sangat baik',
        observed_change: null, recommendation: null, next_monitoring_date: null,
        created_by: 4, created_at: '2026-10-08', updated_at: '2026-10-08', deleted_at: null,
      }],
      includeSensitive: true,
    });

    assert.deepEqual(
      fullTimeline.map((e) => e.event_type),
      ['PROBLEM_REPORT', 'CASE_OPENED', 'CASE_NOTE', 'COUNSELING', 'MONITORING', 'CASE_CLOSED']
    );

    const safeTimeline = buildCaseTimeline({
      bkCase,
      report: null,
      notes: [{
        id: 1, case_id: 1, author_id: 4, author_name: 'Guru BK', note_type: 'IDENTIFIKASI',
        note_content: 'Rahasia', is_confidential: true, created_at: '2026-10-03T10:00:00.000Z',
        updated_at: '2026-10-03T10:00:00.000Z', deleted_at: null,
      }],
      counselings: [],
      services: [],
      followUps: [],
      monitorings: [],
      includeSensitive: false,
    });
    assert.equal(safeTimeline.some((e) => e.event_type === 'CASE_NOTE' || e.event_type === 'COUNSELING'), false);
  });

  it('computes accurate aggregate Dashboard BK metrics without exposing sensitive fields', () => {
    const state: CoreBkState = {
      categories: [
        { id: 1, code: 'BELAJAR', name: 'Belajar', description: null, is_active: true, sort_order: 1, created_at: '', updated_at: '', deleted_at: null },
      ],
      problemReports: [
        {
          id: 1, report_number: 'LAP-1', student_id: 1, reporter_user_id: 5, reporter_type: 'WALI_KELAS',
          reporter_name: 'Wali', category_id: 1, report_date: '2026-10-01', title: 'R', description: 'D',
          urgency: 'TINGGI', status: 'BARU', reviewed_by: null, reviewed_at: null, review_notes: null,
          converted_case_id: null, created_at: '', updated_at: '', deleted_at: null,
        },
      ],
      cases: [
        {
          id: 1, case_number: 'KSS-1', student_id: 1, problem_report_id: null, category_id: 1,
          title: 'Active High', initial_description: 'Secret', identification: null, initial_assessment: null,
          priority: 'TINGGI', status: 'OPEN', assigned_counselor_id: 4, opened_at: '2026-10-05T08:00:00Z',
          closed_at: null, resolution_result: null, resolution_evaluation: null, resolution_recommendation: null,
          referral_reason: null, referred_at: null, created_by: 4, created_at: '', updated_at: '', deleted_at: null,
        },
        {
          id: 2, case_number: 'KSS-2', student_id: 1, problem_report_id: null, category_id: 1,
          title: 'Resolved', initial_description: 'Secret', identification: null, initial_assessment: null,
          priority: 'SEDANG', status: 'RESOLVED', assigned_counselor_id: 4, opened_at: '2026-09-10T08:00:00Z',
          closed_at: '2026-09-20T08:00:00Z', resolution_result: 'Ok', resolution_evaluation: 'Ok',
          resolution_recommendation: 'Ok', referral_reason: null, referred_at: null, created_by: 4,
          created_at: '', updated_at: '', deleted_at: null,
        },
      ],
      caseNotes: [],
      counselingSessions: [
        {
          id: 1, session_number: 'KSL-1', case_id: 1, session_type: 'INDIVIDU', student_id: 1,
          counselor_id: 4, session_date: '2026-10-06', start_time: '09:00', end_time: '09:30',
          location: 'Ruang BK', topic: 'T', process_summary: 'Secret', result_summary: null,
          follow_up_plan: null, confidentiality_level: 'INTERNAL_BK', created_at: '', updated_at: '', deleted_at: null,
        },
      ],
      counselingParticipants: [],
      services: [
        {
          id: 1, service_number: 'LYN-1', service_type: 'BIMBINGAN_KLASIKAL', case_id: null, class_id: 1,
          title: 'Klasikal', description: 'Desc', service_date: '2026-10-07', start_time: '10:00',
          end_time: '10:45', location: 'VII-A', counselor_id: 4, result_summary: null,
          follow_up_plan: null, created_at: '', updated_at: '', deleted_at: null,
        },
      ],
      serviceParticipants: [],
      followUps: [
        {
          id: 1, case_id: 1, source_type: 'CASE', source_id: 1, student_id: 1, action_plan: 'Call',
          responsible_user_id: 4, due_date: '2026-10-01', status: 'PLANNED', completion_notes: null,
          completed_at: null, created_by: 4, created_at: '', updated_at: '', deleted_at: null,
        },
      ],
      monitorings: [
        {
          id: 1, case_id: 1, follow_up_id: 1, monitoring_date: '2026-10-08', status_progress: 'MULAI_BERKEMBANG',
          progress_summary: 'OK', observed_change: null, recommendation: null,
          next_monitoring_date: '2026-10-10', created_by: 4, created_at: '', updated_at: '', deleted_at: null,
        },
      ],
    };

    const analytics = computeBkDashboardAnalytics(
      state,
      [{ id: 1, current_class_id: 1 }],
      [{ id: 1, grade_level: 'VII', name: 'VII-A' }],
      '2026-10-15'
    );

    assert.equal(analytics.summary.active_cases, 1);
    assert.equal(analytics.summary.high_priority_cases, 1);
    assert.equal(analytics.summary.new_cases, 1);
    assert.equal(analytics.summary.open_reports, 1);
    assert.equal(analytics.summary.counseling_this_month, 1);
    assert.equal(analytics.summary.services_this_month, 1);
    assert.equal(analytics.summary.active_follow_ups, 1);
    assert.equal(analytics.summary.overdue_follow_ups, 1);
    assert.equal(analytics.summary.due_monitorings, 1);
    assert.equal(analytics.summary.resolved_cases, 1);
    assert.equal(analytics.by_category[0].label, 'Belajar');
    assert.equal(analytics.by_category[0].value, 2);
  });
});
