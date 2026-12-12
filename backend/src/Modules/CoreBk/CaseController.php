<?php

declare(strict_types=1);

namespace App\Modules\CoreBk;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class CaseController
{
    private const ALLOWED_PRIORITIES = ['RENDAH', 'SEDANG', 'TINGGI', 'DARURAT'];
    private const ALLOWED_STATUSES = [
        'OPEN', 'IDENTIFICATION', 'IN_PROGRESS', 'FOLLOW_UP',
        'MONITORING', 'RESOLVED', 'REFERRED', 'CLOSED',
    ];

    private readonly AuditLogger $audit;

    public function __construct(private readonly PDO $pdo)
    {
        $this->audit = new AuditLogger($pdo);
    }

    public function index(Request $request): void
    {
        $page = max(1, (int) ($request->query['page'] ?? 1));
        $limit = min(50, max(5, (int) ($request->query['limit'] ?? 15)));
        $search = trim((string) ($request->query['search'] ?? ''));
        $categoryId = (int) ($request->query['category_id'] ?? 0);
        $priority = strtoupper(trim((string) ($request->query['priority'] ?? '')));
        $status = strtoupper(trim((string) ($request->query['status'] ?? '')));
        $activeOnly = ($request->query['active_only'] ?? '0') === '1';
        $gradeLevel = trim((string) ($request->query['grade_level'] ?? ''));
        $classId = (int) ($request->query['class_id'] ?? 0);
        $counselorId = (int) ($request->query['counselor_id'] ?? 0);
        $studentId = (int) ($request->query['student_id'] ?? 0);
        $dateFrom = trim((string) ($request->query['date_from'] ?? ''));
        $dateTo = trim((string) ($request->query['date_to'] ?? ''));
        $offset = ($page - 1) * $limit;

        $where = ['bc.deleted_at IS NULL'];
        $params = [];

        CoreBkScopeHelper::appendStudentScope($request, 's', $where, $params, 'case_scope');

        if ($search !== '') {
            $where[] = '(bc.case_number LIKE :search OR bc.title LIKE :search OR s.full_name LIKE :search OR s.nis LIKE :search OR s.nisn LIKE :search)';
            $params['search'] = '%' . $search . '%';
        }
        if ($categoryId > 0) {
            $where[] = 'bc.category_id = :category_id';
            $params['category_id'] = $categoryId;
        }
        if (in_array($priority, self::ALLOWED_PRIORITIES, true)) {
            $where[] = 'bc.priority = :priority';
            $params['priority'] = $priority;
        }
        if (in_array($status, self::ALLOWED_STATUSES, true)) {
            $where[] = 'bc.status = :status';
            $params['status'] = $status;
        } elseif ($activeOnly) {
            $where[] = "bc.status NOT IN ('RESOLVED', 'REFERRED', 'CLOSED')";
        }
        if ($gradeLevel !== '') {
            $where[] = 'c.grade_level = :grade_level';
            $params['grade_level'] = $gradeLevel;
        }
        if ($classId > 0) {
            $where[] = 's.current_class_id = :class_id';
            $params['class_id'] = $classId;
        }
        if ($counselorId > 0) {
            $where[] = 'bc.assigned_counselor_id = :counselor_id';
            $params['counselor_id'] = $counselorId;
        }
        if ($studentId > 0) {
            $where[] = 'bc.student_id = :student_id';
            $params['student_id'] = $studentId;
        }
        if ($dateFrom !== '') {
            $where[] = 'DATE(bc.opened_at) >= :date_from';
            $params['date_from'] = $dateFrom;
        }
        if ($dateTo !== '') {
            $where[] = 'DATE(bc.opened_at) <= :date_to';
            $params['date_to'] = $dateTo;
        }

        $whereSql = 'WHERE ' . implode(' AND ', $where);
        $countStmt = $this->pdo->prepare(
            "SELECT COUNT(*) FROM bk_cases bc INNER JOIN students s ON s.id = bc.student_id LEFT JOIN classes c ON c.id = s.current_class_id {$whereSql}"
        );
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT bc.*, s.nis AS student_nis, s.nisn AS student_nisn, s.full_name AS student_name,
                       c.name AS class_name, c.grade_level, cat.name AS category_name,
                       u.full_name AS counselor_name
                FROM bk_cases bc
                INNER JOIN students s ON s.id = bc.student_id
                LEFT JOIN classes c ON c.id = s.current_class_id
                INNER JOIN bk_case_categories cat ON cat.id = bc.category_id
                LEFT JOIN users u ON u.id = bc.assigned_counselor_id
                {$whereSql}
                ORDER BY FIELD(bc.priority, 'DARURAT', 'TINGGI', 'SEDANG', 'RENDAH'), bc.opened_at DESC
                LIMIT :limit OFFSET :offset";
        $stmt = $this->pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = array_map(
            static fn (array $row): array => CoreBkScopeHelper::sanitizeCaseRow($row, $request),
            $stmt->fetchAll()
        );

        Response::success([
            'items' => $items,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $limit)),
            ],
        ], 'Daftar kasus BK berhasil dimuat.');
    }

    public function show(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare(
            'SELECT bc.*, s.nis AS student_nis, s.nisn AS student_nisn, s.full_name AS student_name,
                    c.name AS class_name, c.grade_level, cat.name AS category_name,
                    u.full_name AS counselor_name
             FROM bk_cases bc
             INNER JOIN students s ON s.id = bc.student_id
             LEFT JOIN classes c ON c.id = s.current_class_id
             INNER JOIN bk_case_categories cat ON cat.id = bc.category_id
             LEFT JOIN users u ON u.id = bc.assigned_counselor_id
             WHERE bc.id = :id AND bc.deleted_at IS NULL LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $case = $stmt->fetch();
        if (!$case) {
            Response::error('Kasus BK tidak ditemukan.', 404);
        }

        if (!CoreBkScopeHelper::canAccessStudent($this->pdo, $request, (int) $case['student_id'])) {
            Response::error('Anda tidak memiliki izin mengakses detail kasus siswa ini.', 403);
        }

        $hasSensitive = CoreBkScopeHelper::hasSensitiveBkAccess($request);
        $sanitized = CoreBkScopeHelper::sanitizeCaseRow($case, $request);

        // Bangun Case Timeline dinamis dari data aktual
        $timeline = [];
        if (!empty($case['problem_report_id'])) {
            $repStmt = $this->pdo->prepare('SELECT id, report_number, report_date, reporter_type, title FROM bk_problem_reports WHERE id = :id LIMIT 1');
            $repStmt->execute(['id' => (int) $case['problem_report_id']]);
            if ($rep = $repStmt->fetch()) {
                $timeline[] = [
                    'event_type' => 'PROBLEM_REPORT',
                    'event_date' => $rep['report_date'] . ' 08:00:00',
                    'title' => 'Laporan Masalah Diterima (' . $rep['report_number'] . ')',
                    'summary' => 'Pelapor: ' . $rep['reporter_type'] . ' — ' . $rep['title'],
                    'ref_id' => (int) $rep['id'],
                ];
            }
        }

        $timeline[] = [
            'event_type' => 'CASE_OPENED',
            'event_date' => (string) $case['opened_at'],
            'title' => 'Kasus BK Dibuka (' . $case['case_number'] . ')',
            'summary' => 'Prioritas ' . $case['priority'] . ' • Status saat ini: ' . $case['status'],
            'ref_id' => $id,
        ];

        // Catatan kasus (HANYA jika berwenang)
        $notes = [];
        if ($hasSensitive) {
            $nStmt = $this->pdo->prepare(
                'SELECT n.id, n.case_id, n.author_id, u.full_name AS author_name, n.note_type, n.note_content, n.is_confidential, n.created_at, n.updated_at
                 FROM bk_case_notes n INNER JOIN users u ON u.id = n.author_id
                 WHERE n.case_id = :cid AND n.deleted_at IS NULL ORDER BY n.created_at DESC'
            );
            $nStmt->execute(['cid' => $id]);
            $notes = $nStmt->fetchAll();
            foreach ($notes as $n) {
                $timeline[] = [
                    'event_type' => 'CASE_NOTE',
                    'event_date' => (string) $n['created_at'],
                    'title' => 'Catatan Kasus (' . $n['note_type'] . ')',
                    'summary' => 'Dicatat oleh ' . $n['author_name'],
                    'ref_id' => (int) $n['id'],
                ];
            }
        }

        // Konseling terkait (HANYA jika memiliki izin bk.counseling.view)
        $counselings = [];
        if (in_array('bk.counseling.view', $request->authPermissions, true) && $hasSensitive) {
            $csStmt = $this->pdo->prepare(
                'SELECT cs.id, cs.session_number, cs.session_type, cs.session_date, cs.start_time, cs.end_time,
                        cs.location, cs.topic, cs.confidentiality_level, u.full_name AS counselor_name
                 FROM counseling_sessions cs INNER JOIN users u ON u.id = cs.counselor_id
                 WHERE cs.case_id = :cid AND cs.deleted_at IS NULL ORDER BY cs.session_date DESC, cs.start_time DESC'
            );
            $csStmt->execute(['cid' => $id]);
            $counselings = $csStmt->fetchAll();
            foreach ($counselings as $cs) {
                $timeline[] = [
                    'event_type' => 'COUNSELING',
                    'event_date' => $cs['session_date'] . ' ' . $cs['start_time'],
                    'title' => 'Sesi Konseling ' . $cs['session_type'] . ' (' . $cs['session_number'] . ')',
                    'summary' => $cs['topic'] . ' • Konselor: ' . $cs['counselor_name'],
                    'ref_id' => (int) $cs['id'],
                ];
            }
        }

        // Layanan BK terkait
        $svcStmt = $this->pdo->prepare(
            'SELECT sv.id, sv.service_number, sv.service_type, sv.title, sv.service_date, sv.start_time, sv.location, u.full_name AS counselor_name
             FROM bk_services sv INNER JOIN users u ON u.id = sv.counselor_id
             WHERE sv.case_id = :cid AND sv.deleted_at IS NULL ORDER BY sv.service_date DESC'
        );
        $svcStmt->execute(['cid' => $id]);
        $services = $svcStmt->fetchAll();
        foreach ($services as $sv) {
            $timeline[] = [
                'event_type' => 'SERVICE',
                'event_date' => $sv['service_date'] . ' ' . $sv['start_time'],
                'title' => 'Layanan BK: ' . $sv['service_type'] . ' (' . $sv['service_number'] . ')',
                'summary' => $sv['title'],
                'ref_id' => (int) $sv['id'],
            ];
        }

        // Tindak Lanjut terkait
        $fuStmt = $this->pdo->prepare(
            'SELECT fu.*, u.full_name AS responsible_name
             FROM follow_ups fu INNER JOIN users u ON u.id = fu.responsible_user_id
             WHERE fu.case_id = :cid AND fu.deleted_at IS NULL ORDER BY fu.due_date ASC'
        );
        $fuStmt->execute(['cid' => $id]);
        $followUps = array_map(static function (array $fu): array {
            $fu['effective_status'] = CoreBkScopeHelper::computeEffectiveFollowUpStatus((string) $fu['status'], (string) $fu['due_date']);
            return $fu;
        }, $fuStmt->fetchAll());
        foreach ($followUps as $fu) {
            $timeline[] = [
                'event_type' => 'FOLLOW_UP',
                'event_date' => (string) $fu['created_at'],
                'title' => 'Tindak Lanjut (' . $fu['effective_status'] . ')',
                'summary' => 'Tenggat: ' . $fu['due_date'] . ' • PJ: ' . $fu['responsible_name'],
                'ref_id' => (int) $fu['id'],
            ];
        }

        // Monitoring terkait
        $monStmt = $this->pdo->prepare(
            'SELECT m.*, u.full_name AS created_by_name
             FROM monitoring m INNER JOIN users u ON u.id = m.created_by
             WHERE m.case_id = :cid AND m.deleted_at IS NULL ORDER BY m.monitoring_date DESC, m.id DESC'
        );
        $monStmt->execute(['cid' => $id]);
        $monitorings = $monStmt->fetchAll();
        foreach ($monitorings as $m) {
            $timeline[] = [
                'event_type' => 'MONITORING',
                'event_date' => $m['monitoring_date'] . ' 12:00:00',
                'title' => 'Monitoring Perkembangan (' . $m['status_progress'] . ')',
                'summary' => $m['progress_summary'],
                'ref_id' => (int) $m['id'],
            ];
        }

        if (!empty($case['closed_at'])) {
            $timeline[] = [
                'event_type' => 'CASE_CLOSED',
                'event_date' => (string) $case['closed_at'],
                'title' => 'Kasus Selesai / Ditutup (' . $case['status'] . ')',
                'summary' => (string) ($case['resolution_result'] ?? 'Kasus ditutup.'),
                'ref_id' => $id,
            ];
        } elseif (!empty($case['referred_at'])) {
            $timeline[] = [
                'event_type' => 'CASE_REFERRED',
                'event_date' => (string) $case['referred_at'],
                'title' => 'Kasus Dirujuk (REFERRED)',
                'summary' => 'Status rujukan dasar tercatat oleh Guru BK.',
                'ref_id' => $id,
            ];
        }

        usort($timeline, static fn (array $a, array $b): int => strcmp((string) $a['event_date'], (string) $b['event_date']));

        $sanitized['notes'] = $notes;
        $sanitized['counseling_sessions'] = $counselings;
        $sanitized['services'] = $services;
        $sanitized['follow_ups'] = $followUps;
        $sanitized['monitorings'] = $monitorings;
        $sanitized['timeline'] = $timeline;
        $sanitized['counts'] = [
            'notes' => $hasSensitive ? count($notes) : null,
            'counseling_sessions' => $hasSensitive ? count($counselings) : null,
            'services' => count($services),
            'follow_ups' => count($followUps),
            'monitorings' => count($monitorings),
        ];

        Response::success($sanitized, 'Detail kasus BK berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        $studentId = (int) $request->input('student_id', 0);
        $categoryId = (int) $request->input('category_id', 0);
        $problemReportId = $request->input('problem_report_id') ? (int) $request->input('problem_report_id') : null;
        $title = trim((string) $request->input('title', ''));
        $initialDescription = trim((string) $request->input('initial_description', ''));
        $identification = trim((string) $request->input('identification', '')) ?: null;
        $initialAssessment = trim((string) $request->input('initial_assessment', '')) ?: null;
        $priority = strtoupper(trim((string) $request->input('priority', 'SEDANG')));
        $assignedCounselorId = $request->input('assigned_counselor_id')
            ? (int) $request->input('assigned_counselor_id')
            : ((int) ($request->authUser['id'] ?? 0) ?: null);

        $errors = Validator::validate(['title' => $title, 'initial_description' => $initialDescription], [
            'title' => ['required', 'min:4', 'max:200'],
            'initial_description' => ['required', 'min:10', 'max:5000'],
        ]);
        if ($studentId <= 0) {
            $errors['student_id'] = 'Siswa wajib dipilih dari Master Data.';
        }
        if ($categoryId <= 0) {
            $errors['category_id'] = 'Kategori masalah wajib dipilih.';
        }
        if (!in_array($priority, self::ALLOWED_PRIORITIES, true)) {
            $errors['priority'] = 'Prioritas tidak valid.';
        }
        if ($errors !== []) {
            Response::error('Data kasus BK tidak valid.', 422, $errors);
        }

        $caseNumber = CoreBkScopeHelper::generateCode($this->pdo, 'bk_cases', 'case_number', 'KSS');
        $userId = (int) ($request->authUser['id'] ?? 0) ?: null;

        $stmt = $this->pdo->prepare(
            'INSERT INTO bk_cases
                (case_number, student_id, problem_report_id, category_id, title, initial_description,
                 identification, initial_assessment, priority, status, assigned_counselor_id, opened_at, created_by)
             VALUES
                (:case_number, :student_id, :problem_report_id, :category_id, :title, :initial_description,
                 :identification, :initial_assessment, :priority, "OPEN", :assigned_counselor_id, NOW(), :created_by)'
        );
        $stmt->execute([
            'case_number' => $caseNumber,
            'student_id' => $studentId,
            'problem_report_id' => $problemReportId,
            'category_id' => $categoryId,
            'title' => $title,
            'initial_description' => $initialDescription,
            'identification' => $identification,
            'initial_assessment' => $initialAssessment,
            'priority' => $priority,
            'assigned_counselor_id' => $assignedCounselorId,
            'created_by' => $userId,
        ]);
        $id = (int) $this->pdo->lastInsertId();

        if ($problemReportId !== null) {
            $this->pdo->prepare('UPDATE bk_problem_reports SET status = "DIUBAH_MENJADI_KASUS", converted_case_id = :cid WHERE id = :rid')
                ->execute(['cid' => $id, 'rid' => $problemReportId]);
        }

        $this->audit->log($request, 'bk.case.created', $userId, 'bk_case', $id, null, [
            'case_number' => $caseNumber,
            'student_id' => $studentId,
            'priority' => $priority,
            'status' => 'OPEN',
        ]);

        Response::success(['id' => $id, 'case_number' => $caseNumber, 'status' => 'OPEN'], 'Kasus BK berhasil dibuat.', 201);
    }

    public function update(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $st = $this->pdo->prepare('SELECT * FROM bk_cases WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $st->execute(['id' => $id]);
        $existing = $st->fetch();
        if (!$existing) {
            Response::error('Kasus BK tidak ditemukan.', 404);
        }

        $status = strtoupper(trim((string) $request->input('status', $existing['status'])));
        $priority = strtoupper(trim((string) $request->input('priority', $existing['priority'])));
        if (!in_array($status, self::ALLOWED_STATUSES, true)) {
            Response::error('Status kasus tidak valid.', 422, ['status' => 'Status kasus tidak valid.']);
        }
        if (!in_array($priority, self::ALLOWED_PRIORITIES, true)) {
            Response::error('Prioritas kasus tidak valid.', 422, ['priority' => 'Prioritas tidak valid.']);
        }

        $resolutionResult = trim((string) $request->input('resolution_result', (string) ($existing['resolution_result'] ?? ''))) ?: null;
        $resolutionEvaluation = trim((string) $request->input('resolution_evaluation', (string) ($existing['resolution_evaluation'] ?? ''))) ?: null;
        $resolutionRecommendation = trim((string) $request->input('resolution_recommendation', (string) ($existing['resolution_recommendation'] ?? ''))) ?: null;
        $referralReason = trim((string) $request->input('referral_reason', (string) ($existing['referral_reason'] ?? ''))) ?: null;

        if (in_array($status, ['RESOLVED', 'CLOSED'], true)) {
            $errors = [];
            if ($resolutionResult === null || mb_strlen($resolutionResult) < 5) {
                $errors['resolution_result'] = 'Hasil akhir penanganan wajib diisi untuk menyelesaikan kasus.';
            }
            if ($resolutionEvaluation === null || mb_strlen($resolutionEvaluation) < 5) {
                $errors['resolution_evaluation'] = 'Evaluasi penanganan wajib diisi.';
            }
            if ($resolutionRecommendation === null || mb_strlen($resolutionRecommendation) < 5) {
                $errors['resolution_recommendation'] = 'Rekomendasi pasca-penanganan wajib diisi.';
            }
            if ($errors !== []) {
                Response::error('Data penyelesaian kasus belum lengkap.', 422, $errors);
            }
        }

        if ($status === 'REFERRED') {
            $errors = [];
            if ($referralReason === null || mb_strlen($referralReason) < 5) {
                $errors['referral_reason'] = 'Alasan rujukan dasar wajib diisi.';
            }
            if ($resolutionRecommendation === null || mb_strlen($resolutionRecommendation) < 5) {
                $errors['resolution_recommendation'] = 'Rekomendasi rujukan wajib diisi.';
            }
            if ($errors !== []) {
                Response::error('Data rujukan dasar belum lengkap.', 422, $errors);
            }
        }

        $closedAt = in_array($status, ['RESOLVED', 'CLOSED'], true)
            ? ($existing['closed_at'] ?: date('Y-m-d H:i:s'))
            : null;
        $referredAt = $status === 'REFERRED'
            ? ($existing['referred_at'] ?: date('Y-m-d H:i:s'))
            : $existing['referred_at'];

        $upd = $this->pdo->prepare(
            'UPDATE bk_cases
             SET category_id = :category_id, title = :title, initial_description = :initial_description,
                 identification = :identification, initial_assessment = :initial_assessment,
                 priority = :priority, status = :status, assigned_counselor_id = :assigned_counselor_id,
                 closed_at = :closed_at, resolution_result = :resolution_result,
                 resolution_evaluation = :resolution_evaluation, resolution_recommendation = :resolution_recommendation,
                 referral_reason = :referral_reason, referred_at = :referred_at
             WHERE id = :id'
        );
        $upd->execute([
            'category_id' => (int) $request->input('category_id', $existing['category_id']),
            'title' => trim((string) $request->input('title', $existing['title'])),
            'initial_description' => trim((string) $request->input('initial_description', $existing['initial_description'])),
            'identification' => trim((string) $request->input('identification', (string) ($existing['identification'] ?? ''))) ?: null,
            'initial_assessment' => trim((string) $request->input('initial_assessment', (string) ($existing['initial_assessment'] ?? ''))) ?: null,
            'priority' => $priority,
            'status' => $status,
            'assigned_counselor_id' => $request->input('assigned_counselor_id') !== null
                ? ((int) $request->input('assigned_counselor_id') ?: null)
                : $existing['assigned_counselor_id'],
            'closed_at' => $closedAt,
            'resolution_result' => $resolutionResult,
            'resolution_evaluation' => $resolutionEvaluation,
            'resolution_recommendation' => $resolutionRecommendation,
            'referral_reason' => $referralReason,
            'referred_at' => $referredAt,
            'id' => $id,
        ]);

        $userId = (int) ($request->authUser['id'] ?? 0) ?: null;
        $action = $existing['status'] !== $status ? 'bk.case.status_changed' : 'bk.case.updated';
        $this->audit->log($request, $action, $userId, 'bk_case', $id, [
            'status' => $existing['status'],
            'priority' => $existing['priority'],
        ], [
            'status' => $status,
            'priority' => $priority,
        ]);

        Response::success(['id' => $id, 'status' => $status, 'priority' => $priority], 'Data kasus BK berhasil diperbarui.');
    }
}
