<?php

declare(strict_types=1);

namespace App\Modules\CoreBk;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class FollowUpController
{
    private const ALLOWED_SOURCES = ['CASE', 'COUNSELING', 'SERVICE'];
    private const ALLOWED_STATUSES = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE', 'CANCELLED'];

    private readonly AuditLogger $audit;

    public function __construct(private readonly PDO $pdo)
    {
        $this->audit = new AuditLogger($pdo);
    }

    public function index(Request $request): void
    {
        $page = max(1, (int) ($request->query['page'] ?? 1));
        $limit = min(50, max(5, (int) ($request->query['limit'] ?? 15)));
        $statusFilter = strtoupper(trim((string) ($request->query['status'] ?? '')));
        $caseId = (int) ($request->query['case_id'] ?? 0);
        $responsibleId = (int) ($request->query['responsible_user_id'] ?? 0);
        $dueBefore = trim((string) ($request->query['due_before'] ?? ''));
        $offset = ($page - 1) * $limit;

        $where = ['fu.deleted_at IS NULL'];
        $params = [];

        $role = (string) ($request->authUser['role_code'] ?? '');
        if ($role === 'WALI_KELAS') {
            CoreBkScopeHelper::appendStudentScope($request, 's', $where, $params, 'fu_scope');
        }

        if ($caseId > 0) {
            $where[] = 'fu.case_id = :case_id';
            $params['case_id'] = $caseId;
        }
        if ($responsibleId > 0) {
            $where[] = 'fu.responsible_user_id = :responsible_id';
            $params['responsible_id'] = $responsibleId;
        }
        if ($dueBefore !== '') {
            $where[] = 'fu.due_date <= :due_before';
            $params['due_before'] = $dueBefore;
        }
        if ($statusFilter === 'OVERDUE') {
            $where[] = "(fu.status = 'OVERDUE' OR (fu.status IN ('PLANNED', 'IN_PROGRESS') AND fu.due_date < CURDATE()))";
        } elseif (in_array($statusFilter, self::ALLOWED_STATUSES, true)) {
            $where[] = 'fu.status = :status';
            $params['status'] = $statusFilter;
        }

        $whereSql = 'WHERE ' . implode(' AND ', $where);
        $countStmt = $this->pdo->prepare(
            "SELECT COUNT(*) FROM follow_ups fu LEFT JOIN bk_cases bc ON bc.id = fu.case_id LEFT JOIN students s ON s.id = COALESCE(fu.student_id, bc.student_id) {$whereSql}"
        );
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT fu.*, bc.case_number, bc.title AS case_title, s.id AS resolved_student_id,
                       s.full_name AS student_name, c.name AS class_name, u.full_name AS responsible_name
                FROM follow_ups fu
                LEFT JOIN bk_cases bc ON bc.id = fu.case_id
                LEFT JOIN students s ON s.id = COALESCE(fu.student_id, bc.student_id)
                LEFT JOIN classes c ON c.id = s.current_class_id
                INNER JOIN users u ON u.id = fu.responsible_user_id
                {$whereSql}
                ORDER BY fu.due_date ASC, fu.id DESC
                LIMIT :limit OFFSET :offset";
        $stmt = $this->pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = array_map(static function (array $row): array {
            $row['effective_status'] = CoreBkScopeHelper::computeEffectiveFollowUpStatus((string) $row['status'], (string) $row['due_date']);
            return $row;
        }, $stmt->fetchAll());

        Response::success([
            'items' => $items,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $limit)),
            ],
        ], 'Daftar tindak lanjut berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        $caseId = $request->input('case_id') ? (int) $request->input('case_id') : null;
        $studentId = $request->input('student_id') ? (int) $request->input('student_id') : null;
        $sourceType = strtoupper(trim((string) $request->input('source_type', 'CASE')));
        $sourceId = $request->input('source_id') ? (int) $request->input('source_id') : $caseId;
        $actionPlan = trim((string) $request->input('action_plan', ''));
        $responsibleUserId = $request->input('responsible_user_id')
            ? (int) $request->input('responsible_user_id')
            : (int) ($request->authUser['id'] ?? 0);
        $dueDate = trim((string) $request->input('due_date', ''));

        $errors = Validator::validate(['action_plan' => $actionPlan, 'due_date' => $dueDate], [
            'action_plan' => ['required', 'min:5', 'max:3000'],
            'due_date' => ['required'],
        ]);
        if (!in_array($sourceType, self::ALLOWED_SOURCES, true)) {
            $errors['source_type'] = 'Sumber tindak lanjut tidak valid.';
        }
        if ($errors !== []) {
            Response::error('Data tindak lanjut tidak valid.', 422, $errors);
        }

        $userId = (int) ($request->authUser['id'] ?? 0) ?: null;
        $stmt = $this->pdo->prepare(
            'INSERT INTO follow_ups
                (case_id, source_type, source_id, student_id, action_plan, responsible_user_id, due_date, status, created_by)
             VALUES
                (:case_id, :source_type, :source_id, :student_id, :action_plan, :responsible_user_id, :due_date, "PLANNED", :created_by)'
        );
        $stmt->execute([
            'case_id' => $caseId,
            'source_type' => $sourceType,
            'source_id' => $sourceId,
            'student_id' => $studentId,
            'action_plan' => $actionPlan,
            'responsible_user_id' => $responsibleUserId,
            'due_date' => $dueDate,
            'created_by' => $userId,
        ]);
        $id = (int) $this->pdo->lastInsertId();

        $this->audit->log($request, 'bk.follow_up.created', $userId, 'follow_up', $id, null, [
            'case_id' => $caseId,
            'due_date' => $dueDate,
            'source_type' => $sourceType,
        ]);

        Response::success(['id' => $id, 'status' => 'PLANNED'], 'Tindak lanjut berhasil ditambahkan.', 201);
    }

    public function update(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $st = $this->pdo->prepare('SELECT * FROM follow_ups WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $st->execute(['id' => $id]);
        $existing = $st->fetch();
        if (!$existing) {
            Response::error('Data tindak lanjut tidak ditemukan.', 404);
        }

        $status = strtoupper(trim((string) $request->input('status', $existing['status'])));
        if (!in_array($status, self::ALLOWED_STATUSES, true)) {
            Response::error('Status tindak lanjut tidak valid.', 422, ['status' => 'Status tidak valid.']);
        }

        $completedAt = $status === 'COMPLETED' ? ($existing['completed_at'] ?: date('Y-m-d H:i:s')) : null;
        $upd = $this->pdo->prepare(
            'UPDATE follow_ups
             SET action_plan = :action_plan, responsible_user_id = :responsible_user_id,
                 due_date = :due_date, status = :status, completion_notes = :completion_notes, completed_at = :completed_at
             WHERE id = :id'
        );
        $upd->execute([
            'action_plan' => trim((string) $request->input('action_plan', $existing['action_plan'])),
            'responsible_user_id' => (int) $request->input('responsible_user_id', $existing['responsible_user_id']),
            'due_date' => trim((string) $request->input('due_date', $existing['due_date'])),
            'status' => $status,
            'completion_notes' => trim((string) $request->input('completion_notes', (string) ($existing['completion_notes'] ?? ''))) ?: null,
            'completed_at' => $completedAt,
            'id' => $id,
        ]);

        $this->audit->log($request, 'bk.follow_up.updated', (int) ($request->authUser['id'] ?? 0) ?: null, 'follow_up', $id, ['status' => $existing['status']], ['status' => $status]);
        Response::success(['id' => $id, 'status' => $status], 'Tindak lanjut berhasil diperbarui.');
    }
}
