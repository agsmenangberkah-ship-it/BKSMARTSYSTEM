<?php

declare(strict_types=1);

namespace App\Modules\CoreBk;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class ServiceController
{
    private const ALLOWED_SERVICE_TYPES = [
        'KONSELING_INDIVIDU',
        'KONSELING_KELOMPOK',
        'BIMBINGAN_INDIVIDU',
        'BIMBINGAN_KELOMPOK',
        'BIMBINGAN_KLASIKAL',
        'KONSULTASI',
        'MEDIASI',
        'ADVOKASI',
        'ORIENTASI',
        'INFORMASI',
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
        $serviceType = strtoupper(trim((string) ($request->query['service_type'] ?? '')));
        $caseId = (int) ($request->query['case_id'] ?? 0);
        $classId = (int) ($request->query['class_id'] ?? 0);
        $search = trim((string) ($request->query['search'] ?? ''));
        $offset = ($page - 1) * $limit;

        $where = ['sv.deleted_at IS NULL'];
        $params = [];

        $role = (string) ($request->authUser['role_code'] ?? '');
        $userId = (int) ($request->authUser['id'] ?? 0);

        if ($role === 'SISWA') {
            $where[] = "(EXISTS (SELECT 1 FROM service_participants sp INNER JOIN students s ON s.id = sp.student_id WHERE sp.service_id = sv.id AND s.user_id = :sc_uid) OR EXISTS (SELECT 1 FROM students s2 WHERE s2.user_id = :sc_uid2 AND s2.current_class_id = sv.class_id))";
            $params['sc_uid'] = $userId;
            $params['sc_uid2'] = $userId;
        } elseif ($role === 'ORANG_TUA') {
            $where[] = "EXISTS (SELECT 1 FROM service_participants sp INNER JOIN student_parents stp ON stp.student_id = sp.student_id INNER JOIN parents p ON p.id = stp.parent_id WHERE sp.service_id = sv.id AND p.user_id = :sc_puid AND p.deleted_at IS NULL)";
            $params['sc_puid'] = $userId;
        } elseif ($role === 'WALI_KELAS') {
            $where[] = "(EXISTS (SELECT 1 FROM class_teacher_assignments cta INNER JOIN teachers t ON t.id = cta.teacher_id INNER JOIN academic_years ay ON ay.id = cta.academic_year_id AND ay.is_active = 1 WHERE cta.class_id = sv.class_id AND t.user_id = :sc_wk_uid) OR EXISTS (SELECT 1 FROM service_participants sp INNER JOIN students s ON s.id = sp.student_id INNER JOIN class_teacher_assignments cta2 ON cta2.class_id = s.current_class_id INNER JOIN teachers t2 ON t2.id = cta2.teacher_id WHERE sp.service_id = sv.id AND t2.user_id = :sc_wk_uid2))";
            $params['sc_wk_uid'] = $userId;
            $params['sc_wk_uid2'] = $userId;
        }

        if (in_array($serviceType, self::ALLOWED_SERVICE_TYPES, true)) {
            $where[] = 'sv.service_type = :service_type';
            $params['service_type'] = $serviceType;
        }
        if ($caseId > 0) {
            $where[] = 'sv.case_id = :case_id';
            $params['case_id'] = $caseId;
        }
        if ($classId > 0) {
            $where[] = 'sv.class_id = :class_id';
            $params['class_id'] = $classId;
        }
        if ($search !== '') {
            $where[] = '(sv.service_number LIKE :search OR sv.title LIKE :search OR sv.location LIKE :search)';
            $params['search'] = '%' . $search . '%';
        }

        $whereSql = 'WHERE ' . implode(' AND ', $where);
        $countStmt = $this->pdo->prepare("SELECT COUNT(*) FROM bk_services sv {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT sv.*, c.name AS class_name, bc.case_number, u.full_name AS counselor_name,
                       (SELECT COUNT(*) FROM service_participants sp WHERE sp.service_id = sv.id) AS participant_count
                FROM bk_services sv
                LEFT JOIN classes c ON c.id = sv.class_id
                LEFT JOIN bk_cases bc ON bc.id = sv.case_id
                INNER JOIN users u ON u.id = sv.counselor_id
                {$whereSql}
                ORDER BY sv.service_date DESC, sv.start_time DESC
                LIMIT :limit OFFSET :offset";
        $stmt = $this->pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = $stmt->fetchAll();
        foreach ($items as &$item) {
            $item['participants'] = $this->loadParticipants((int) $item['id']);
        }
        unset($item);

        Response::success([
            'items' => $items,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $limit)),
            ],
        ], 'Daftar layanan BK berhasil dimuat.');
    }

    public function show(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare(
            'SELECT sv.*, c.name AS class_name, bc.case_number, u.full_name AS counselor_name
             FROM bk_services sv
             LEFT JOIN classes c ON c.id = sv.class_id
             LEFT JOIN bk_cases bc ON bc.id = sv.case_id
             INNER JOIN users u ON u.id = sv.counselor_id
             WHERE sv.id = :id AND sv.deleted_at IS NULL LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $service = $stmt->fetch();
        if (!$service) {
            Response::error('Data layanan BK tidak ditemukan.', 404);
        }

        $service['participants'] = $this->loadParticipants($id);
        Response::success($service, 'Detail layanan BK berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        $serviceType = strtoupper(trim((string) $request->input('service_type', '')));
        $caseId = $request->input('case_id') ? (int) $request->input('case_id') : null;
        $classId = $request->input('class_id') ? (int) $request->input('class_id') : null;
        $title = trim((string) $request->input('title', ''));
        $description = trim((string) $request->input('description', ''));
        $serviceDate = trim((string) $request->input('service_date', date('Y-m-d'))) ?: date('Y-m-d');
        $startTime = trim((string) $request->input('start_time', '08:00')) ?: '08:00';
        $endTime = trim((string) $request->input('end_time', '')) ?: null;
        $location = trim((string) $request->input('location', 'Ruang BK')) ?: 'Ruang BK';
        $resultSummary = trim((string) $request->input('result_summary', '')) ?: null;
        $followUpPlan = trim((string) $request->input('follow_up_plan', '')) ?: null;
        $participantIds = is_array($request->input('participant_student_ids')) ? $request->input('participant_student_ids') : [];

        $errors = Validator::validate(['title' => $title, 'description' => $description], [
            'title' => ['required', 'min:4', 'max:200'],
            'description' => ['required', 'min:8', 'max:5000'],
        ]);
        if (!in_array($serviceType, self::ALLOWED_SERVICE_TYPES, true)) {
            $errors['service_type'] = 'Jenis layanan BK tidak valid.';
        }
        if ($errors !== []) {
            Response::error('Data layanan BK tidak valid.', 422, $errors);
        }

        $serviceNumber = CoreBkScopeHelper::generateCode($this->pdo, 'bk_services', 'service_number', 'LYN');
        $counselorId = (int) ($request->authUser['id'] ?? 0);

        $stmt = $this->pdo->prepare(
            'INSERT INTO bk_services
                (service_number, service_type, case_id, class_id, title, description, service_date,
                 start_time, end_time, location, counselor_id, result_summary, follow_up_plan)
             VALUES
                (:service_number, :service_type, :case_id, :class_id, :title, :description, :service_date,
                 :start_time, :end_time, :location, :counselor_id, :result_summary, :follow_up_plan)'
        );
        $stmt->execute([
            'service_number' => $serviceNumber,
            'service_type' => $serviceType,
            'case_id' => $caseId,
            'class_id' => $classId,
            'title' => $title,
            'description' => $description,
            'service_date' => $serviceDate,
            'start_time' => $startTime,
            'end_time' => $endTime,
            'location' => $location,
            'counselor_id' => $counselorId,
            'result_summary' => $resultSummary,
            'follow_up_plan' => $followUpPlan,
        ]);
        $serviceId = (int) $this->pdo->lastInsertId();

        $pIns = $this->pdo->prepare(
            'INSERT IGNORE INTO service_participants (service_id, student_id, attendance_status) VALUES (:sid, :student_id, "HADIR")'
        );
        foreach ($participantIds as $pid) {
            $sid = (int) $pid;
            if ($sid > 0) {
                $pIns->execute(['sid' => $serviceId, 'student_id' => $sid]);
            }
        }

        $this->audit->log($request, 'bk.service.created', $counselorId, 'bk_service', $serviceId, null, [
            'service_number' => $serviceNumber,
            'service_type' => $serviceType,
            'participant_count' => count($participantIds),
        ]);

        Response::success(['id' => $serviceId, 'service_number' => $serviceNumber], 'Layanan BK berhasil dicatat.', 201);
    }

    public function update(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $st = $this->pdo->prepare('SELECT * FROM bk_services WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $st->execute(['id' => $id]);
        $existing = $st->fetch();
        if (!$existing) {
            Response::error('Layanan BK tidak ditemukan.', 404);
        }

        $upd = $this->pdo->prepare(
            'UPDATE bk_services
             SET title = :title, description = :description, service_date = :service_date,
                 start_time = :start_time, end_time = :end_time, location = :location,
                 result_summary = :result_summary, follow_up_plan = :follow_up_plan
             WHERE id = :id'
        );
        $upd->execute([
            'title' => trim((string) $request->input('title', $existing['title'])),
            'description' => trim((string) $request->input('description', $existing['description'])),
            'service_date' => trim((string) $request->input('service_date', $existing['service_date'])),
            'start_time' => trim((string) $request->input('start_time', $existing['start_time'])),
            'end_time' => trim((string) $request->input('end_time', (string) ($existing['end_time'] ?? ''))) ?: null,
            'location' => trim((string) $request->input('location', (string) ($existing['location'] ?? ''))) ?: null,
            'result_summary' => trim((string) $request->input('result_summary', (string) ($existing['result_summary'] ?? ''))) ?: null,
            'follow_up_plan' => trim((string) $request->input('follow_up_plan', (string) ($existing['follow_up_plan'] ?? ''))) ?: null,
            'id' => $id,
        ]);

        if (is_array($request->input('participant_student_ids'))) {
            $this->pdo->prepare('DELETE FROM service_participants WHERE service_id = :sid')->execute(['sid' => $id]);
            $pIns = $this->pdo->prepare('INSERT IGNORE INTO service_participants (service_id, student_id, attendance_status) VALUES (:sid, :student_id, "HADIR")');
            foreach ($request->input('participant_student_ids') as $pid) {
                $sid = (int) $pid;
                if ($sid > 0) {
                    $pIns->execute(['sid' => $id, 'student_id' => $sid]);
                }
            }
        }

        $this->audit->log($request, 'bk.service.updated', (int) ($request->authUser['id'] ?? 0) ?: null, 'bk_service', $id);
        Response::success(['id' => $id], 'Data layanan BK berhasil diperbarui.');
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function loadParticipants(int $serviceId): array
    {
        $st = $this->pdo->prepare(
            'SELECT sp.id, sp.student_id, s.nis AS student_nis, s.full_name AS student_name,
                    c.name AS class_name, sp.attendance_status, sp.notes
             FROM service_participants sp
             INNER JOIN students s ON s.id = sp.student_id
             LEFT JOIN classes c ON c.id = s.current_class_id
             WHERE sp.service_id = :sid
             ORDER BY s.full_name ASC'
        );
        $st->execute(['sid' => $serviceId]);
        return $st->fetchAll();
    }
}
