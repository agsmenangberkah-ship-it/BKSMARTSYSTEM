<?php

declare(strict_types=1);

namespace App\Modules\CoreBk;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class CounselingController
{
    private const ALLOWED_TYPES = ['INDIVIDU', 'KELOMPOK'];
    private const ALLOWED_CONFIDENTIALITY = ['INTERNAL_BK', 'RESTRICTED'];
    private const ALLOWED_ATTENDANCE = ['HADIR', 'IZIN', 'TIDAK_HADIR'];

    private readonly AuditLogger $audit;

    public function __construct(private readonly PDO $pdo)
    {
        $this->audit = new AuditLogger($pdo);
    }

    public function index(Request $request): void
    {
        if (!CoreBkScopeHelper::hasSensitiveBkAccess($request)) {
            Response::error('Data konseling bersifat rahasia dan hanya dapat diakses oleh Guru BK berwenang.', 403);
        }

        $page = max(1, (int) ($request->query['page'] ?? 1));
        $limit = min(50, max(5, (int) ($request->query['limit'] ?? 15)));
        $sessionType = strtoupper(trim((string) ($request->query['session_type'] ?? '')));
        $studentId = (int) ($request->query['student_id'] ?? 0);
        $caseId = (int) ($request->query['case_id'] ?? 0);
        $search = trim((string) ($request->query['search'] ?? ''));
        $offset = ($page - 1) * $limit;

        $where = ['cs.deleted_at IS NULL'];
        $params = [];

        if (in_array($sessionType, self::ALLOWED_TYPES, true)) {
            $where[] = 'cs.session_type = :session_type';
            $params['session_type'] = $sessionType;
        }
        if ($caseId > 0) {
            $where[] = 'cs.case_id = :case_id';
            $params['case_id'] = $caseId;
        }
        if ($studentId > 0) {
            $where[] = '(cs.student_id = :student_id OR EXISTS (SELECT 1 FROM counseling_participants cp WHERE cp.counseling_session_id = cs.id AND cp.student_id = :student_id_p))';
            $params['student_id'] = $studentId;
            $params['student_id_p'] = $studentId;
        }
        if ($search !== '') {
            $where[] = '(cs.session_number LIKE :search OR cs.topic LIKE :search OR s.full_name LIKE :search)';
            $params['search'] = '%' . $search . '%';
        }

        $whereSql = 'WHERE ' . implode(' AND ', $where);
        $countStmt = $this->pdo->prepare(
            "SELECT COUNT(*) FROM counseling_sessions cs LEFT JOIN students s ON s.id = cs.student_id {$whereSql}"
        );
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT cs.*, s.nis AS student_nis, s.full_name AS student_name, c.name AS class_name,
                       bc.case_number, u.full_name AS counselor_name,
                       (SELECT COUNT(*) FROM counseling_participants cp WHERE cp.counseling_session_id = cs.id) AS participant_count
                FROM counseling_sessions cs
                LEFT JOIN students s ON s.id = cs.student_id
                LEFT JOIN classes c ON c.id = s.current_class_id
                LEFT JOIN bk_cases bc ON bc.id = cs.case_id
                INNER JOIN users u ON u.id = cs.counselor_id
                {$whereSql}
                ORDER BY cs.session_date DESC, cs.start_time DESC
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
        ], 'Daftar sesi konseling berhasil dimuat.');
    }

    public function show(Request $request): void
    {
        if (!CoreBkScopeHelper::hasSensitiveBkAccess($request)) {
            Response::error('Anda tidak memiliki izin mengakses detail sesi konseling.', 403);
        }

        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare(
            'SELECT cs.*, s.nis AS student_nis, s.full_name AS student_name, c.name AS class_name,
                    bc.case_number, u.full_name AS counselor_name
             FROM counseling_sessions cs
             LEFT JOIN students s ON s.id = cs.student_id
             LEFT JOIN classes c ON c.id = s.current_class_id
             LEFT JOIN bk_cases bc ON bc.id = cs.case_id
             INNER JOIN users u ON u.id = cs.counselor_id
             WHERE cs.id = :id AND cs.deleted_at IS NULL LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $session = $stmt->fetch();
        if (!$session) {
            Response::error('Sesi konseling tidak ditemukan.', 404);
        }

        $session['participants'] = $this->loadParticipants($id);
        Response::success($session, 'Detail sesi konseling berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        if (!CoreBkScopeHelper::hasSensitiveBkAccess($request)) {
            Response::error('Anda tidak memiliki izin mencatat sesi konseling.', 403);
        }

        $sessionType = strtoupper(trim((string) $request->input('session_type', 'INDIVIDU')));
        $caseId = $request->input('case_id') ? (int) $request->input('case_id') : null;
        $studentId = $request->input('student_id') ? (int) $request->input('student_id') : null;
        $participantIds = is_array($request->input('participant_student_ids')) ? $request->input('participant_student_ids') : [];
        $sessionDate = trim((string) $request->input('session_date', date('Y-m-d'))) ?: date('Y-m-d');
        $startTime = trim((string) $request->input('start_time', '09:00')) ?: '09:00';
        $endTime = trim((string) $request->input('end_time', '')) ?: null;
        $location = trim((string) $request->input('location', 'Ruang BK')) ?: 'Ruang BK';
        $topic = trim((string) $request->input('topic', ''));
        $processSummary = trim((string) $request->input('process_summary', ''));
        $resultSummary = trim((string) $request->input('result_summary', '')) ?: null;
        $followUpPlan = trim((string) $request->input('follow_up_plan', '')) ?: null;
        $confidentiality = strtoupper(trim((string) $request->input('confidentiality_level', 'INTERNAL_BK')));

        $errors = Validator::validate(['topic' => $topic, 'process_summary' => $processSummary], [
            'topic' => ['required', 'min:4', 'max:200'],
            'process_summary' => ['required', 'min:10', 'max:8000'],
        ]);
        if (!in_array($sessionType, self::ALLOWED_TYPES, true)) {
            $errors['session_type'] = 'Jenis konseling harus INDIVIDU atau KELOMPOK.';
        }
        if (!in_array($confidentiality, self::ALLOWED_CONFIDENTIALITY, true)) {
            $errors['confidentiality_level'] = 'Level kerahasiaan tidak valid.';
        }
        if ($sessionType === 'INDIVIDU' && ($studentId === null || $studentId <= 0)) {
            $errors['student_id'] = 'Siswa wajib dipilih untuk konseling individu.';
        }
        if ($sessionType === 'KELOMPOK' && count($participantIds) < 2) {
            $errors['participant_student_ids'] = 'Konseling kelompok minimal memiliki 2 peserta siswa.';
        }
        if ($errors !== []) {
            Response::error('Data sesi konseling tidak valid.', 422, $errors);
        }

        $sessionNumber = CoreBkScopeHelper::generateCode($this->pdo, 'counseling_sessions', 'session_number', 'KSL');
        $counselorId = (int) ($request->authUser['id'] ?? 0);

        $stmt = $this->pdo->prepare(
            'INSERT INTO counseling_sessions
                (session_number, case_id, session_type, student_id, counselor_id, session_date, start_time, end_time,
                 location, topic, process_summary, result_summary, follow_up_plan, confidentiality_level)
             VALUES
                (:session_number, :case_id, :session_type, :student_id, :counselor_id, :session_date, :start_time, :end_time,
                 :location, :topic, :process_summary, :result_summary, :follow_up_plan, :confidentiality_level)'
        );
        $stmt->execute([
            'session_number' => $sessionNumber,
            'case_id' => $caseId,
            'session_type' => $sessionType,
            'student_id' => $sessionType === 'INDIVIDU' ? $studentId : null,
            'counselor_id' => $counselorId,
            'session_date' => $sessionDate,
            'start_time' => $startTime,
            'end_time' => $endTime,
            'location' => $location,
            'topic' => $topic,
            'process_summary' => $processSummary,
            'result_summary' => $resultSummary,
            'follow_up_plan' => $followUpPlan,
            'confidentiality_level' => $confidentiality,
        ]);
        $sessionId = (int) $this->pdo->lastInsertId();

        if ($sessionType === 'KELOMPOK') {
            $pIns = $this->pdo->prepare(
                'INSERT IGNORE INTO counseling_participants (counseling_session_id, student_id, attendance_status)
                 VALUES (:sid, :student_id, "HADIR")'
            );
            foreach ($participantIds as $pid) {
                $sid = (int) $pid;
                if ($sid > 0) {
                    $pIns->execute(['sid' => $sessionId, 'student_id' => $sid]);
                }
            }
        }

        // PRIVASI KETAT: Audit log HANYA mencatat metadata sesi, BUKAN isi proses/hasil konseling!
        $this->audit->log($request, 'bk.counseling.created', $counselorId, 'counseling_session', $sessionId, null, [
            'session_number' => $sessionNumber,
            'session_type' => $sessionType,
            'case_id' => $caseId,
            'confidentiality_level' => $confidentiality,
        ]);

        Response::success(['id' => $sessionId, 'session_number' => $sessionNumber], 'Sesi konseling berhasil disimpan.', 201);
    }

    public function update(Request $request): void
    {
        if (!CoreBkScopeHelper::hasSensitiveBkAccess($request)) {
            Response::error('Anda tidak memiliki izin memperbarui sesi konseling.', 403);
        }

        $id = (int) ($request->params['id'] ?? 0);
        $st = $this->pdo->prepare('SELECT * FROM counseling_sessions WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $st->execute(['id' => $id]);
        $existing = $st->fetch();
        if (!$existing) {
            Response::error('Sesi konseling tidak ditemukan.', 404);
        }

        $confidentiality = strtoupper(trim((string) $request->input('confidentiality_level', $existing['confidentiality_level'])));
        if (!in_array($confidentiality, self::ALLOWED_CONFIDENTIALITY, true)) {
            $confidentiality = (string) $existing['confidentiality_level'];
        }

        $upd = $this->pdo->prepare(
            'UPDATE counseling_sessions
             SET session_date = :session_date, start_time = :start_time, end_time = :end_time,
                 location = :location, topic = :topic, process_summary = :process_summary,
                 result_summary = :result_summary, follow_up_plan = :follow_up_plan,
                 confidentiality_level = :confidentiality_level
             WHERE id = :id'
        );
        $upd->execute([
            'session_date' => trim((string) $request->input('session_date', $existing['session_date'])),
            'start_time' => trim((string) $request->input('start_time', $existing['start_time'])),
            'end_time' => trim((string) $request->input('end_time', (string) ($existing['end_time'] ?? ''))) ?: null,
            'location' => trim((string) $request->input('location', (string) ($existing['location'] ?? ''))) ?: null,
            'topic' => trim((string) $request->input('topic', $existing['topic'])),
            'process_summary' => trim((string) $request->input('process_summary', $existing['process_summary'])),
            'result_summary' => trim((string) $request->input('result_summary', (string) ($existing['result_summary'] ?? ''))) ?: null,
            'follow_up_plan' => trim((string) $request->input('follow_up_plan', (string) ($existing['follow_up_plan'] ?? ''))) ?: null,
            'confidentiality_level' => $confidentiality,
            'id' => $id,
        ]);

        $this->audit->log($request, 'bk.counseling.updated', (int) ($request->authUser['id'] ?? 0) ?: null, 'counseling_session', $id, null, [
            'session_number' => $existing['session_number'],
            'confidentiality_level' => $confidentiality,
        ]);

        Response::success(['id' => $id], 'Sesi konseling berhasil diperbarui.');
    }

    public function destroy(Request $request): void
    {
        if (!CoreBkScopeHelper::hasSensitiveBkAccess($request)) {
            Response::error('Anda tidak memiliki izin menghapus sesi konseling.', 403);
        }

        $id = (int) ($request->params['id'] ?? 0);
        $upd = $this->pdo->prepare('UPDATE counseling_sessions SET deleted_at = NOW() WHERE id = :id AND deleted_at IS NULL');
        $upd->execute(['id' => $id]);
        if ($upd->rowCount() === 0) {
            Response::error('Sesi konseling tidak ditemukan.', 404);
        }

        $this->audit->log($request, 'bk.counseling.deleted', (int) ($request->authUser['id'] ?? 0) ?: null, 'counseling_session', $id);
        Response::success(['id' => $id], 'Sesi konseling berhasil dihapus secara lunak.');
    }

    public function addParticipant(Request $request): void
    {
        if (!CoreBkScopeHelper::hasSensitiveBkAccess($request)) {
            Response::error('Anda tidak memiliki izin mengelola peserta konseling.', 403);
        }

        $sessionId = (int) ($request->params['id'] ?? 0);
        $studentId = (int) $request->input('student_id', 0);
        $attendance = strtoupper(trim((string) $request->input('attendance_status', 'HADIR')));
        $note = trim((string) $request->input('participant_note', '')) ?: null;

        if ($studentId <= 0) {
            Response::error('Siswa peserta wajib dipilih.', 422, ['student_id' => 'Siswa wajib dipilih.']);
        }
        if (!in_array($attendance, self::ALLOWED_ATTENDANCE, true)) {
            $attendance = 'HADIR';
        }

        $ins = $this->pdo->prepare(
            'INSERT INTO counseling_participants (counseling_session_id, student_id, attendance_status, participant_note)
             VALUES (:sid, :student_id, :attendance, :note)
             ON DUPLICATE KEY UPDATE attendance_status = VALUES(attendance_status), participant_note = VALUES(participant_note)'
        );
        $ins->execute([
            'sid' => $sessionId,
            'student_id' => $studentId,
            'attendance' => $attendance,
            'note' => $note,
        ]);

        $this->audit->log($request, 'bk.counseling.participant_added', (int) ($request->authUser['id'] ?? 0) ?: null, 'counseling_session', $sessionId, null, [
            'student_id' => $studentId,
        ]);

        Response::success(['participants' => $this->loadParticipants($sessionId)], 'Peserta konseling kelompok berhasil ditambahkan.', 201);
    }

    public function removeParticipant(Request $request): void
    {
        if (!CoreBkScopeHelper::hasSensitiveBkAccess($request)) {
            Response::error('Anda tidak memiliki izin mengelola peserta konseling.', 403);
        }

        $sessionId = (int) ($request->params['id'] ?? 0);
        $studentId = (int) ($request->params['studentId'] ?? 0);

        $del = $this->pdo->prepare('DELETE FROM counseling_participants WHERE counseling_session_id = :sid AND student_id = :student_id');
        $del->execute(['sid' => $sessionId, 'student_id' => $studentId]);

        $this->audit->log($request, 'bk.counseling.participant_removed', (int) ($request->authUser['id'] ?? 0) ?: null, 'counseling_session', $sessionId, null, [
            'student_id' => $studentId,
        ]);

        Response::success(['participants' => $this->loadParticipants($sessionId)], 'Peserta berhasil dihapus dari sesi konseling kelompok.');
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function loadParticipants(int $sessionId): array
    {
        $st = $this->pdo->prepare(
            'SELECT cp.id, cp.student_id, s.nis AS student_nis, s.full_name AS student_name,
                    c.name AS class_name, cp.attendance_status, cp.participant_note
             FROM counseling_participants cp
             INNER JOIN students s ON s.id = cp.student_id
             LEFT JOIN classes c ON c.id = s.current_class_id
             WHERE cp.counseling_session_id = :sid
             ORDER BY s.full_name ASC'
        );
        $st->execute(['sid' => $sessionId]);
        return $st->fetchAll();
    }
}
