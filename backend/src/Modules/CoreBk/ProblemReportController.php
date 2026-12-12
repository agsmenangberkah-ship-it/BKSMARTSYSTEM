<?php

declare(strict_types=1);

namespace App\Modules\CoreBk;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class ProblemReportController
{
    private const ALLOWED_REPORTER_TYPES = [
        'GURU_BK', 'WALI_KELAS', 'GURU_MAPEL', 'SISWA', 'ORANG_TUA',
        'KEPALA_SEKOLAH', 'TENAGA_KEPENDIDIKAN', 'OBSERVASI', 'LAINNYA',
    ];
    private const ALLOWED_URGENCY = ['RENDAH', 'SEDANG', 'TINGGI', 'DARURAT'];
    private const ALLOWED_STATUS = ['BARU', 'DITINJAU', 'DITINDAKLANJUTI', 'DIUBAH_MENJADI_KASUS', 'DITUTUP'];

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
        $status = strtoupper(trim((string) ($request->query['status'] ?? '')));
        $urgency = strtoupper(trim((string) ($request->query['urgency'] ?? '')));
        $categoryId = (int) ($request->query['category_id'] ?? 0);
        $studentId = (int) ($request->query['student_id'] ?? 0);
        $offset = ($page - 1) * $limit;

        $where = ['r.deleted_at IS NULL'];
        $params = [];

        $role = (string) ($request->authUser['role_code'] ?? '');
        $userId = (int) ($request->authUser['id'] ?? 0);

        if ($role === 'GURU_MAPEL') {
            $where[] = 'r.reporter_user_id = :scope_rep_uid';
            $params['scope_rep_uid'] = $userId;
        } elseif ($role === 'WALI_KELAS') {
            $where[] = '(r.reporter_user_id = :scope_wk_uid OR EXISTS (SELECT 1 FROM class_teacher_assignments cta INNER JOIN teachers t ON t.id = cta.teacher_id INNER JOIN academic_years ay ON ay.id = cta.academic_year_id AND ay.is_active = 1 WHERE cta.class_id = s.current_class_id AND t.user_id = :scope_wk_tuid AND t.deleted_at IS NULL))';
            $params['scope_wk_uid'] = $userId;
            $params['scope_wk_tuid'] = $userId;
        } else {
            CoreBkScopeHelper::appendStudentScope($request, 's', $where, $params, 'rep_scope');
        }

        if ($search !== '') {
            $where[] = '(r.report_number LIKE :search OR r.title LIKE :search OR s.full_name LIKE :search OR s.nis LIKE :search)';
            $params['search'] = '%' . $search . '%';
        }
        if (in_array($status, self::ALLOWED_STATUS, true)) {
            $where[] = 'r.status = :status';
            $params['status'] = $status;
        }
        if (in_array($urgency, self::ALLOWED_URGENCY, true)) {
            $where[] = 'r.urgency = :urgency';
            $params['urgency'] = $urgency;
        }
        if ($categoryId > 0) {
            $where[] = 'r.category_id = :category_id';
            $params['category_id'] = $categoryId;
        }
        if ($studentId > 0) {
            $where[] = 'r.student_id = :student_id';
            $params['student_id'] = $studentId;
        }

        $whereSql = 'WHERE ' . implode(' AND ', $where);
        $countStmt = $this->pdo->prepare(
            "SELECT COUNT(*) FROM bk_problem_reports r INNER JOIN students s ON s.id = r.student_id {$whereSql}"
        );
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT r.id, r.report_number, r.student_id, s.nis AS student_nis, s.full_name AS student_name,
                       c.name AS class_name, r.reporter_user_id, r.reporter_type, r.reporter_name,
                       r.category_id, cat.name AS category_name, r.report_date, r.title, r.description,
                       r.urgency, r.status, r.reviewed_by, rev.full_name AS reviewed_by_name,
                       r.reviewed_at, r.review_notes, r.converted_case_id, r.created_at
                FROM bk_problem_reports r
                INNER JOIN students s ON s.id = r.student_id
                LEFT JOIN classes c ON c.id = s.current_class_id
                INNER JOIN bk_case_categories cat ON cat.id = r.category_id
                LEFT JOIN users rev ON rev.id = r.reviewed_by
                {$whereSql}
                ORDER BY r.report_date DESC, r.id DESC
                LIMIT :limit OFFSET :offset";
        $stmt = $this->pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        Response::success([
            'items' => $stmt->fetchAll(),
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $limit)),
            ],
        ], 'Daftar laporan masalah berhasil dimuat.');
    }

    public function show(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare(
            'SELECT r.*, s.nis AS student_nis, s.full_name AS student_name, c.name AS class_name,
                    cat.name AS category_name, rev.full_name AS reviewed_by_name
             FROM bk_problem_reports r
             INNER JOIN students s ON s.id = r.student_id
             LEFT JOIN classes c ON c.id = s.current_class_id
             INNER JOIN bk_case_categories cat ON cat.id = r.category_id
             LEFT JOIN users rev ON rev.id = r.reviewed_by
             WHERE r.id = :id AND r.deleted_at IS NULL LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $report = $stmt->fetch();
        if (!$report) {
            Response::error('Laporan masalah tidak ditemukan.', 404);
        }

        $role = (string) ($request->authUser['role_code'] ?? '');
        $userId = (int) ($request->authUser['id'] ?? 0);
        if ($role === 'GURU_MAPEL' && (int) $report['reporter_user_id'] !== $userId) {
            Response::error('Anda hanya dapat mengakses laporan yang Anda kirimkan.', 403);
        }
        if (!CoreBkScopeHelper::canAccessStudent($this->pdo, $request, (int) $report['student_id'])) {
            Response::error('Anda tidak memiliki izin mengakses laporan siswa ini.', 403);
        }

        Response::success($report, 'Detail laporan masalah berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        $studentId = (int) $request->input('student_id', 0);
        $categoryId = (int) $request->input('category_id', 0);
        $title = trim((string) $request->input('title', ''));
        $description = trim((string) $request->input('description', ''));
        $reportDate = trim((string) $request->input('report_date', date('Y-m-d'))) ?: date('Y-m-d');
        $urgency = strtoupper(trim((string) $request->input('urgency', 'SEDANG')));

        $role = (string) ($request->authUser['role_code'] ?? '');
        $defaultReporterType = in_array($role, self::ALLOWED_REPORTER_TYPES, true) ? $role : 'LAINNYA';
        $reporterType = strtoupper(trim((string) $request->input('reporter_type', $defaultReporterType)));
        $reporterName = trim((string) $request->input('reporter_name', (string) ($request->authUser['full_name'] ?? '')));

        $errors = Validator::validate(['title' => $title, 'description' => $description], [
            'title' => ['required', 'min:4', 'max:200'],
            'description' => ['required', 'min:10', 'max:5000'],
        ]);
        if ($studentId <= 0) {
            $errors['student_id'] = 'Siswa wajib dipilih dari Master Data.';
        }
        if ($categoryId <= 0) {
            $errors['category_id'] = 'Kategori masalah wajib dipilih.';
        }
        if (!in_array($urgency, self::ALLOWED_URGENCY, true)) {
            $errors['urgency'] = 'Tingkat urgensi tidak valid.';
        }
        if (!in_array($reporterType, self::ALLOWED_REPORTER_TYPES, true)) {
            $errors['reporter_type'] = 'Jenis pelapor tidak valid.';
        }
        if ($errors !== []) {
            Response::error('Data laporan masalah tidak valid.', 422, $errors);
        }

        if (!CoreBkScopeHelper::canAccessStudent($this->pdo, $request, $studentId)) {
            Response::error('Anda tidak memiliki izin membuat laporan untuk siswa tersebut.', 403);
        }

        $reportNumber = CoreBkScopeHelper::generateCode($this->pdo, 'bk_problem_reports', 'report_number', 'LAP');
        $stmt = $this->pdo->prepare(
            'INSERT INTO bk_problem_reports
                (report_number, student_id, reporter_user_id, reporter_type, reporter_name, category_id,
                 report_date, title, description, urgency, status)
             VALUES
                (:report_number, :student_id, :reporter_user_id, :reporter_type, :reporter_name, :category_id,
                 :report_date, :title, :description, :urgency, "BARU")'
        );
        $stmt->execute([
            'report_number' => $reportNumber,
            'student_id' => $studentId,
            'reporter_user_id' => (int) ($request->authUser['id'] ?? 0) ?: null,
            'reporter_type' => $reporterType,
            'reporter_name' => $reporterName !== '' ? $reporterName : 'Pelapor',
            'category_id' => $categoryId,
            'report_date' => $reportDate,
            'title' => $title,
            'description' => $description,
            'urgency' => $urgency,
        ]);
        $id = (int) $this->pdo->lastInsertId();

        // Audit log: hanya metadata aman, TANPA isi deskripsi sensitif
        $this->audit->log($request, 'bk.problem_report.created', (int) ($request->authUser['id'] ?? 0) ?: null, 'bk_problem_report', $id, null, [
            'report_number' => $reportNumber,
            'student_id' => $studentId,
            'urgency' => $urgency,
            'reporter_type' => $reporterType,
        ]);

        Response::success(['id' => $id, 'report_number' => $reportNumber, 'status' => 'BARU'], 'Laporan masalah berhasil dikirim.', 201);
    }

    public function update(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $st = $this->pdo->prepare('SELECT * FROM bk_problem_reports WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $st->execute(['id' => $id]);
        $existing = $st->fetch();
        if (!$existing) {
            Response::error('Laporan masalah tidak ditemukan.', 404);
        }

        $status = strtoupper(trim((string) $request->input('status', $existing['status'])));
        $urgency = strtoupper(trim((string) $request->input('urgency', $existing['urgency'])));
        $reviewNotes = trim((string) $request->input('review_notes', (string) ($existing['review_notes'] ?? ''))) ?: null;
        $convertToCase = (bool) $request->input('convert_to_case', false);

        if (!in_array($status, self::ALLOWED_STATUS, true)) {
            Response::error('Status laporan tidak valid.', 422, ['status' => 'Status laporan tidak valid.']);
        }
        if (!in_array($urgency, self::ALLOWED_URGENCY, true)) {
            Response::error('Urgensi tidak valid.', 422, ['urgency' => 'Urgensi tidak valid.']);
        }

        $userId = (int) ($request->authUser['id'] ?? 0) ?: null;
        $convertedCaseId = $existing['converted_case_id'] ? (int) $existing['converted_case_id'] : null;

        if ($convertToCase && $convertedCaseId === null) {
            if (!in_array('bk.cases.create', $request->authPermissions, true)) {
                Response::error('Anda tidak memiliki izin mengonversi laporan menjadi kasus BK.', 403);
            }
            $caseNumber = CoreBkScopeHelper::generateCode($this->pdo, 'bk_cases', 'case_number', 'KSS');
            $insCase = $this->pdo->prepare(
                'INSERT INTO bk_cases
                    (case_number, student_id, problem_report_id, category_id, title, initial_description,
                     priority, status, assigned_counselor_id, opened_at, created_by)
                 VALUES
                    (:case_number, :student_id, :problem_report_id, :category_id, :title, :initial_description,
                     :priority, "OPEN", :assigned_counselor_id, NOW(), :created_by)'
            );
            $insCase->execute([
                'case_number' => $caseNumber,
                'student_id' => (int) $existing['student_id'],
                'problem_report_id' => $id,
                'category_id' => (int) $existing['category_id'],
                'title' => (string) $existing['title'],
                'initial_description' => (string) $existing['description'],
                'priority' => $urgency,
                'assigned_counselor_id' => $userId,
                'created_by' => $userId,
            ]);
            $convertedCaseId = (int) $this->pdo->lastInsertId();
            $status = 'DIUBAH_MENJADI_KASUS';

            $this->audit->log($request, 'bk.case.created_from_report', $userId, 'bk_case', $convertedCaseId, null, [
                'case_number' => $caseNumber,
                'problem_report_id' => $id,
                'student_id' => (int) $existing['student_id'],
            ]);
        }

        $upd = $this->pdo->prepare(
            'UPDATE bk_problem_reports
             SET status = :status, urgency = :urgency, review_notes = :review_notes,
                 reviewed_by = :reviewed_by, reviewed_at = NOW(), converted_case_id = :converted_case_id
             WHERE id = :id'
        );
        $upd->execute([
            'status' => $status,
            'urgency' => $urgency,
            'review_notes' => $reviewNotes,
            'reviewed_by' => $userId,
            'converted_case_id' => $convertedCaseId,
            'id' => $id,
        ]);

        $this->audit->log($request, 'bk.problem_report.updated', $userId, 'bk_problem_report', $id, ['status' => $existing['status']], [
            'status' => $status,
            'converted_case_id' => $convertedCaseId,
        ]);

        Response::success([
            'id' => $id,
            'status' => $status,
            'converted_case_id' => $convertedCaseId,
        ], $convertToCase ? 'Laporan berhasil dikonversi menjadi Kasus BK.' : 'Status laporan masalah berhasil diperbarui.');
    }
}
