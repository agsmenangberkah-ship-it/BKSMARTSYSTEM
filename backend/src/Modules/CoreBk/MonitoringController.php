<?php

declare(strict_types=1);

namespace App\Modules\CoreBk;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class MonitoringController
{
    private const ALLOWED_PROGRESS = [
        'BELUM_ADA_PERUBAHAN',
        'MULAI_BERKEMBANG',
        'BERKEMBANG',
        'SIGNIFIKAN',
        'PERLU_PENANGANAN_LANJUT',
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
        $caseId = (int) ($request->query['case_id'] ?? 0);
        $statusProgress = strtoupper(trim((string) ($request->query['status_progress'] ?? '')));
        $offset = ($page - 1) * $limit;

        $where = ['m.deleted_at IS NULL'];
        $params = [];

        $role = (string) ($request->authUser['role_code'] ?? '');
        if ($role === 'WALI_KELAS') {
            CoreBkScopeHelper::appendStudentScope($request, 's', $where, $params, 'mon_scope');
        }

        if ($caseId > 0) {
            $where[] = 'm.case_id = :case_id';
            $params['case_id'] = $caseId;
        }
        if (in_array($statusProgress, self::ALLOWED_PROGRESS, true)) {
            $where[] = 'm.status_progress = :status_progress';
            $params['status_progress'] = $statusProgress;
        }

        $whereSql = 'WHERE ' . implode(' AND ', $where);
        $countStmt = $this->pdo->prepare(
            "SELECT COUNT(*) FROM monitoring m INNER JOIN bk_cases bc ON bc.id = m.case_id INNER JOIN students s ON s.id = bc.student_id {$whereSql}"
        );
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT m.*, bc.case_number, bc.title AS case_title, s.full_name AS student_name,
                       c.name AS class_name, u.full_name AS created_by_name
                FROM monitoring m
                INNER JOIN bk_cases bc ON bc.id = m.case_id
                INNER JOIN students s ON s.id = bc.student_id
                LEFT JOIN classes c ON c.id = s.current_class_id
                INNER JOIN users u ON u.id = m.created_by
                {$whereSql}
                ORDER BY m.monitoring_date DESC, m.id DESC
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
        ], 'Daftar monitoring perkembangan berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        $caseId = (int) $request->input('case_id', 0);
        $followUpId = $request->input('follow_up_id') ? (int) $request->input('follow_up_id') : null;
        $monitoringDate = trim((string) $request->input('monitoring_date', date('Y-m-d'))) ?: date('Y-m-d');
        $statusProgress = strtoupper(trim((string) $request->input('status_progress', 'MULAI_BERKEMBANG')));
        $progressSummary = trim((string) $request->input('progress_summary', ''));
        $observedChange = trim((string) $request->input('observed_change', '')) ?: null;
        $recommendation = trim((string) $request->input('recommendation', '')) ?: null;
        $nextMonitoringDate = trim((string) $request->input('next_monitoring_date', '')) ?: null;

        $errors = Validator::validate(['progress_summary' => $progressSummary], [
            'progress_summary' => ['required', 'min:5', 'max:3000'],
        ]);
        if ($caseId <= 0) {
            $errors['case_id'] = 'Kasus BK wajib dipilih.';
        }
        if (!in_array($statusProgress, self::ALLOWED_PROGRESS, true)) {
            $errors['status_progress'] = 'Status perkembangan tidak valid.';
        }
        if ($errors !== []) {
            Response::error('Data monitoring tidak valid.', 422, $errors);
        }

        $userId = (int) ($request->authUser['id'] ?? 0);
        $stmt = $this->pdo->prepare(
            'INSERT INTO monitoring
                (case_id, follow_up_id, monitoring_date, status_progress, progress_summary,
                 observed_change, recommendation, next_monitoring_date, created_by)
             VALUES
                (:case_id, :follow_up_id, :monitoring_date, :status_progress, :progress_summary,
                 :observed_change, :recommendation, :next_monitoring_date, :created_by)'
        );
        $stmt->execute([
            'case_id' => $caseId,
            'follow_up_id' => $followUpId,
            'monitoring_date' => $monitoringDate,
            'status_progress' => $statusProgress,
            'progress_summary' => $progressSummary,
            'observed_change' => $observedChange,
            'recommendation' => $recommendation,
            'next_monitoring_date' => $nextMonitoringDate,
            'created_by' => $userId,
        ]);
        $id = (int) $this->pdo->lastInsertId();

        $this->audit->log($request, 'bk.monitoring.created', $userId, 'monitoring', $id, null, [
            'case_id' => $caseId,
            'status_progress' => $statusProgress,
        ]);

        Response::success(['id' => $id, 'status_progress' => $statusProgress], 'Catatan monitoring berhasil disimpan.', 201);
    }

    public function update(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $st = $this->pdo->prepare('SELECT * FROM monitoring WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $st->execute(['id' => $id]);
        $existing = $st->fetch();
        if (!$existing) {
            Response::error('Data monitoring tidak ditemukan.', 404);
        }

        $statusProgress = strtoupper(trim((string) $request->input('status_progress', $existing['status_progress'])));
        if (!in_array($statusProgress, self::ALLOWED_PROGRESS, true)) {
            Response::error('Status perkembangan tidak valid.', 422, ['status_progress' => 'Status perkembangan tidak valid.']);
        }

        $upd = $this->pdo->prepare(
            'UPDATE monitoring
             SET monitoring_date = :monitoring_date, status_progress = :status_progress,
                 progress_summary = :progress_summary, observed_change = :observed_change,
                 recommendation = :recommendation, next_monitoring_date = :next_monitoring_date
             WHERE id = :id'
        );
        $upd->execute([
            'monitoring_date' => trim((string) $request->input('monitoring_date', $existing['monitoring_date'])),
            'status_progress' => $statusProgress,
            'progress_summary' => trim((string) $request->input('progress_summary', $existing['progress_summary'])),
            'observed_change' => trim((string) $request->input('observed_change', (string) ($existing['observed_change'] ?? ''))) ?: null,
            'recommendation' => trim((string) $request->input('recommendation', (string) ($existing['recommendation'] ?? ''))) ?: null,
            'next_monitoring_date' => trim((string) $request->input('next_monitoring_date', (string) ($existing['next_monitoring_date'] ?? ''))) ?: null,
            'id' => $id,
        ]);

        $this->audit->log($request, 'bk.monitoring.updated', (int) ($request->authUser['id'] ?? 0) ?: null, 'monitoring', $id, ['status_progress' => $existing['status_progress']], ['status_progress' => $statusProgress]);
        Response::success(['id' => $id, 'status_progress' => $statusProgress], 'Catatan monitoring berhasil diperbarui.');
    }
}
