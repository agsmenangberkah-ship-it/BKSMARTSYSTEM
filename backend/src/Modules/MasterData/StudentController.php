<?php

declare(strict_types=1);

namespace App\Modules\MasterData;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class StudentController
{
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
        $gradeLevel = trim((string) ($request->query['grade_level'] ?? ''));
        $classId = (int) ($request->query['class_id'] ?? 0);
        $rombel = trim((string) ($request->query['rombel'] ?? ''));
        $gender = strtoupper(trim((string) ($request->query['gender'] ?? '')));
        $status = trim((string) ($request->query['status'] ?? ''));
        $offset = ($page - 1) * $limit;

        $where = ['s.deleted_at IS NULL'];
        $params = [];

        // Row-level data privacy scoping berdasarkan role
        $roleCode = (string) ($request->authUser['role_code'] ?? '');
        $userId = (int) ($request->authUser['id'] ?? 0);

        if ($roleCode === 'SISWA') {
            $where[] = 's.user_id = :scope_user_id';
            $params['scope_user_id'] = $userId;
        } elseif ($roleCode === 'ORANG_TUA') {
            $where[] = 'EXISTS (SELECT 1 FROM student_parents sp INNER JOIN parents p ON p.id = sp.parent_id WHERE sp.student_id = s.id AND p.user_id = :scope_parent_user_id AND p.deleted_at IS NULL)';
            $params['scope_parent_user_id'] = $userId;
        } elseif ($roleCode === 'WALI_KELAS') {
            $where[] = 'EXISTS (SELECT 1 FROM class_teacher_assignments cta INNER JOIN teachers t ON t.id = cta.teacher_id INNER JOIN academic_years ay ON ay.id = cta.academic_year_id AND ay.is_active = 1 WHERE cta.class_id = s.current_class_id AND t.user_id = :scope_teacher_user_id AND t.deleted_at IS NULL)';
            $params['scope_teacher_user_id'] = $userId;
        }

        if ($search !== '') {
            $where[] = '(s.full_name LIKE :search OR s.nis LIKE :search OR s.nisn LIKE :search)';
            $params['search'] = '%' . $search . '%';
        }
        if ($gradeLevel !== '') {
            $where[] = 'c.grade_level = :grade_level';
            $params['grade_level'] = $gradeLevel;
        }
        if ($classId > 0) {
            $where[] = 's.current_class_id = :class_id';
            $params['class_id'] = $classId;
        }
        if ($rombel !== '') {
            $where[] = 'c.rombel = :rombel';
            $params['rombel'] = $rombel;
        }
        if (in_array($gender, ['L', 'P'], true)) {
            $where[] = 's.gender = :gender';
            $params['gender'] = $gender;
        }
        if (in_array($status, ['aktif', 'lulus', 'pindah', 'keluar', 'cuti'], true)) {
            $where[] = 's.status = :status';
            $params['status'] = $status;
        }

        $whereSql = 'WHERE ' . implode(' AND ', $where);
        $countStmt = $this->pdo->prepare("SELECT COUNT(*) FROM students s LEFT JOIN classes c ON c.id = s.current_class_id {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT s.id, s.nis, s.nisn, s.full_name, s.nickname, s.gender, s.status, s.phone, s.entry_year,
                       s.current_class_id, c.name AS class_name, c.grade_level, c.rombel
                FROM students s
                LEFT JOIN classes c ON c.id = s.current_class_id
                {$whereSql}
                ORDER BY s.full_name ASC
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
        ], 'Daftar siswa berhasil dimuat.');
    }

    public function show(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        if (!$this->canAccessStudent($request, $id)) {
            Response::error('Anda tidak memiliki izin melihat detail siswa ini.', 403);
        }

        $stmt = $this->pdo->prepare(
            'SELECT s.*, c.name AS class_name, c.grade_level, c.rombel, c.education_level
             FROM students s
             LEFT JOIN classes c ON c.id = s.current_class_id
             WHERE s.id = :id AND s.deleted_at IS NULL
             LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $student = $stmt->fetch();
        if (!$student) {
            Response::error('Data siswa tidak ditemukan.', 404);
        }

        $parentsStmt = $this->pdo->prepare(
            'SELECT p.id, p.full_name, p.nik, p.gender, p.occupation, p.education, p.phone, p.email, p.address,
                    sp.relationship, sp.is_primary_contact, sp.is_primary_guardian
             FROM student_parents sp
             INNER JOIN parents p ON p.id = sp.parent_id
             WHERE sp.student_id = :student_id AND p.deleted_at IS NULL
             ORDER BY sp.is_primary_contact DESC, sp.id ASC'
        );
        $parentsStmt->execute(['student_id' => $id]);

        $historyStmt = $this->pdo->prepare(
            'SELECT h.id, h.academic_year_id, ay.name AS academic_year_name, h.class_id, c.name AS class_name,
                    h.homeroom_teacher_id, t.full_name AS homeroom_teacher_name,
                    h.status, h.start_date, h.end_date, h.notes
             FROM student_class_histories h
             INNER JOIN academic_years ay ON ay.id = h.academic_year_id
             INNER JOIN classes c ON c.id = h.class_id
             LEFT JOIN teachers t ON t.id = h.homeroom_teacher_id
             WHERE h.student_id = :student_id
             ORDER BY ay.start_year DESC, h.id DESC'
        );
        $historyStmt->execute(['student_id' => $id]);

        $student['parents'] = $parentsStmt->fetchAll();
        $student['class_histories'] = $historyStmt->fetchAll();

        // Ringkasan hitungan Core BK (tanpa isi catatan sensitif)
        $caseCountStmt = $this->pdo->prepare(
            "SELECT COUNT(*) AS total_cases,
                    SUM(CASE WHEN status NOT IN ('RESOLVED', 'REFERRED', 'CLOSED') THEN 1 ELSE 0 END) AS active_cases
             FROM bk_cases WHERE student_id = :sid AND deleted_at IS NULL"
        );
        $caseCountStmt->execute(['sid' => $id]);
        $caseStats = $caseCountStmt->fetch() ?: ['total_cases' => 0, 'active_cases' => 0];

        $canSeeCounseling = in_array('bk.counseling.view', $request->authPermissions, true);
        $counselingCount = null;
        if ($canSeeCounseling) {
            $cStmt = $this->pdo->prepare(
                'SELECT COUNT(*) FROM counseling_sessions cs
                 WHERE cs.deleted_at IS NULL
                   AND (cs.student_id = :sid OR EXISTS (SELECT 1 FROM counseling_participants cp WHERE cp.counseling_session_id = cs.id AND cp.student_id = :sid2))'
            );
            $cStmt->execute(['sid' => $id, 'sid2' => $id]);
            $counselingCount = (int) $cStmt->fetchColumn();
        }

        $svcStmt = $this->pdo->prepare(
            'SELECT COUNT(*) FROM bk_services sv
             WHERE sv.deleted_at IS NULL
               AND (EXISTS (SELECT 1 FROM service_participants sp WHERE sp.service_id = sv.id AND sp.student_id = :sid)
                    OR (sv.class_id IS NOT NULL AND sv.class_id = :cid))'
        );
        $svcStmt->execute(['sid' => $id, 'cid' => (int) ($student['current_class_id'] ?? 0)]);
        $serviceCount = (int) $svcStmt->fetchColumn();

        $student['bk_summary'] = [
            'total_cases' => (int) ($caseStats['total_cases'] ?? 0),
            'active_cases' => (int) ($caseStats['active_cases'] ?? 0),
            'counseling_count' => $counselingCount,
            'service_count' => $serviceCount,
        ];

        Response::success($student, 'Detail profil siswa berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        $nis = trim((string) $request->input('nis', ''));
        $fullName = trim((string) $request->input('full_name', ''));
        $gender = strtoupper(trim((string) $request->input('gender', 'L')));
        $entryYear = (int) $request->input('entry_year', (int) date('Y'));
        $classId = $request->input('current_class_id') ? (int) $request->input('current_class_id') : null;

        $errors = Validator::validate(['nis' => $nis, 'full_name' => $fullName], [
            'nis' => ['required', 'min:3', 'max:30'],
            'full_name' => ['required', 'min:3', 'max:150'],
        ]);
        if (!in_array($gender, ['L', 'P'], true)) {
            $errors['gender'] = 'Jenis kelamin harus L atau P.';
        }
        if ($errors !== []) {
            Response::error('Data siswa tidak valid.', 422, $errors);
        }

        $dup = $this->pdo->prepare('SELECT id FROM students WHERE nis = :nis AND deleted_at IS NULL LIMIT 1');
        $dup->execute(['nis' => $nis]);
        if ($dup->fetch()) {
            Response::error('NIS sudah terdaftar.', 422, ['nis' => 'NIS sudah digunakan siswa lain.']);
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO students (nis, nisn, nik, full_name, nickname, gender, birth_place, birth_date, religion, status,
                                   phone, email, address, rt, rw, village, district, regency, province, postal_code,
                                   entry_year, current_class_id, exam_number, admin_notes)
             VALUES (:nis, :nisn, :nik, :full_name, :nickname, :gender, :birth_place, :birth_date, :religion, :status,
                     :phone, :email, :address, :rt, :rw, :village, :district, :regency, :province, :postal_code,
                     :entry_year, :current_class_id, :exam_number, :admin_notes)'
        );
        $stmt->execute([
            'nis' => $nis,
            'nisn' => trim((string) $request->input('nisn', '')) ?: null,
            'nik' => trim((string) $request->input('nik', '')) ?: null,
            'full_name' => $fullName,
            'nickname' => trim((string) $request->input('nickname', '')) ?: null,
            'gender' => $gender,
            'birth_place' => trim((string) $request->input('birth_place', '')) ?: null,
            'birth_date' => trim((string) $request->input('birth_date', '')) ?: null,
            'religion' => trim((string) $request->input('religion', '')) ?: null,
            'status' => trim((string) $request->input('status', 'aktif')) ?: 'aktif',
            'phone' => trim((string) $request->input('phone', '')) ?: null,
            'email' => trim((string) $request->input('email', '')) ?: null,
            'address' => trim((string) $request->input('address', '')) ?: null,
            'rt' => trim((string) $request->input('rt', '')) ?: null,
            'rw' => trim((string) $request->input('rw', '')) ?: null,
            'village' => trim((string) $request->input('village', '')) ?: null,
            'district' => trim((string) $request->input('district', '')) ?: null,
            'regency' => trim((string) $request->input('regency', '')) ?: null,
            'province' => trim((string) $request->input('province', '')) ?: null,
            'postal_code' => trim((string) $request->input('postal_code', '')) ?: null,
            'entry_year' => $entryYear,
            'current_class_id' => $classId,
            'exam_number' => trim((string) $request->input('exam_number', '')) ?: null,
            'admin_notes' => trim((string) $request->input('admin_notes', '')) ?: null,
        ]);
        $studentId = (int) $this->pdo->lastInsertId();

        if ($classId !== null) {
            $this->recordClassHistory($studentId, $classId, 'Penempatan kelas awal');
        }

        $this->audit->log($request, 'master.student.created', (int) ($request->authUser['id'] ?? 0) ?: null, 'student', $studentId, null, ['nis' => $nis, 'full_name' => $fullName]);
        Response::success(['id' => $studentId, 'nis' => $nis, 'full_name' => $fullName], 'Data siswa berhasil ditambahkan.', 201);
    }

    public function update(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare('SELECT * FROM students WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $stmt->execute(['id' => $id]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::error('Data siswa tidak ditemukan.', 404);
        }

        $newClassId = $request->input('current_class_id') !== null && $request->input('current_class_id') !== ''
            ? (int) $request->input('current_class_id')
            : null;
        $fullName = trim((string) $request->input('full_name', $existing['full_name']));

        $upd = $this->pdo->prepare(
            'UPDATE students
             SET nis = :nis, nisn = :nisn, nik = :nik, full_name = :full_name, nickname = :nickname, gender = :gender,
                 birth_place = :birth_place, birth_date = :birth_date, religion = :religion, status = :status,
                 phone = :phone, email = :email, address = :address, rt = :rt, rw = :rw, village = :village,
                 district = :district, regency = :regency, province = :province, postal_code = :postal_code,
                 entry_year = :entry_year, current_class_id = :current_class_id, exam_number = :exam_number, admin_notes = :admin_notes
             WHERE id = :id'
        );
        $upd->execute([
            'nis' => trim((string) $request->input('nis', $existing['nis'])),
            'nisn' => trim((string) $request->input('nisn', (string) ($existing['nisn'] ?? ''))) ?: null,
            'nik' => trim((string) $request->input('nik', (string) ($existing['nik'] ?? ''))) ?: null,
            'full_name' => $fullName,
            'nickname' => trim((string) $request->input('nickname', (string) ($existing['nickname'] ?? ''))) ?: null,
            'gender' => strtoupper(trim((string) $request->input('gender', $existing['gender']))),
            'birth_place' => trim((string) $request->input('birth_place', (string) ($existing['birth_place'] ?? ''))) ?: null,
            'birth_date' => trim((string) $request->input('birth_date', (string) ($existing['birth_date'] ?? ''))) ?: null,
            'religion' => trim((string) $request->input('religion', (string) ($existing['religion'] ?? ''))) ?: null,
            'status' => trim((string) $request->input('status', $existing['status'])),
            'phone' => trim((string) $request->input('phone', (string) ($existing['phone'] ?? ''))) ?: null,
            'email' => trim((string) $request->input('email', (string) ($existing['email'] ?? ''))) ?: null,
            'address' => trim((string) $request->input('address', (string) ($existing['address'] ?? ''))) ?: null,
            'rt' => trim((string) $request->input('rt', (string) ($existing['rt'] ?? ''))) ?: null,
            'rw' => trim((string) $request->input('rw', (string) ($existing['rw'] ?? ''))) ?: null,
            'village' => trim((string) $request->input('village', (string) ($existing['village'] ?? ''))) ?: null,
            'district' => trim((string) $request->input('district', (string) ($existing['district'] ?? ''))) ?: null,
            'regency' => trim((string) $request->input('regency', (string) ($existing['regency'] ?? ''))) ?: null,
            'province' => trim((string) $request->input('province', (string) ($existing['province'] ?? ''))) ?: null,
            'postal_code' => trim((string) $request->input('postal_code', (string) ($existing['postal_code'] ?? ''))) ?: null,
            'entry_year' => (int) $request->input('entry_year', $existing['entry_year']),
            'current_class_id' => $newClassId,
            'exam_number' => trim((string) $request->input('exam_number', (string) ($existing['exam_number'] ?? ''))) ?: null,
            'admin_notes' => trim((string) $request->input('admin_notes', (string) ($existing['admin_notes'] ?? ''))) ?: null,
            'id' => $id,
        ]);

        if ($newClassId !== null && (int) ($existing['current_class_id'] ?? 0) !== $newClassId) {
            $this->recordClassHistory($id, $newClassId, 'Perubahan penempatan kelas');
        }

        $this->audit->log($request, 'master.student.updated', (int) ($request->authUser['id'] ?? 0) ?: null, 'student', $id, ['full_name' => $existing['full_name']], ['full_name' => $fullName]);
        Response::success(['id' => $id, 'full_name' => $fullName], 'Data siswa berhasil diperbarui.');
    }

    public function destroy(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $upd = $this->pdo->prepare('UPDATE students SET deleted_at = NOW(), status = "keluar" WHERE id = :id AND deleted_at IS NULL');
        $upd->execute(['id' => $id]);
        if ($upd->rowCount() === 0) {
            Response::error('Data siswa tidak ditemukan.', 404);
        }

        $this->audit->log($request, 'master.student.deleted', (int) ($request->authUser['id'] ?? 0) ?: null, 'student', $id);
        Response::success(['id' => $id], 'Data siswa berhasil dihapus secara lunak.');
    }

    private function canAccessStudent(Request $request, int $studentId): bool
    {
        $roleCode = (string) ($request->authUser['role_code'] ?? '');
        $userId = (int) ($request->authUser['id'] ?? 0);

        if (in_array($roleCode, ['SUPER_ADMIN', 'ADMIN_SEKOLAH', 'KEPALA_SEKOLAH', 'GURU_BK', 'GURU_MAPEL'], true)) {
            return true;
        }
        if ($roleCode === 'SISWA') {
            $st = $this->pdo->prepare('SELECT id FROM students WHERE id = :id AND user_id = :uid AND deleted_at IS NULL LIMIT 1');
            $st->execute(['id' => $studentId, 'uid' => $userId]);
            return (bool) $st->fetch();
        }
        if ($roleCode === 'ORANG_TUA') {
            $st = $this->pdo->prepare(
                'SELECT sp.id FROM student_parents sp INNER JOIN parents p ON p.id = sp.parent_id
                 WHERE sp.student_id = :sid AND p.user_id = :uid AND p.deleted_at IS NULL LIMIT 1'
            );
            $st->execute(['sid' => $studentId, 'uid' => $userId]);
            return (bool) $st->fetch();
        }
        if ($roleCode === 'WALI_KELAS') {
            $st = $this->pdo->prepare(
                'SELECT s.id FROM students s
                 INNER JOIN class_teacher_assignments cta ON cta.class_id = s.current_class_id
                 INNER JOIN academic_years ay ON ay.id = cta.academic_year_id AND ay.is_active = 1
                 INNER JOIN teachers t ON t.id = cta.teacher_id AND t.user_id = :uid
                 WHERE s.id = :sid AND s.deleted_at IS NULL LIMIT 1'
            );
            $st->execute(['sid' => $studentId, 'uid' => $userId]);
            return (bool) $st->fetch();
        }
        return false;
    }

    private function recordClassHistory(int $studentId, int $classId, string $notes): void
    {
        $year = $this->pdo->query('SELECT id FROM academic_years WHERE is_active = 1 LIMIT 1')->fetch();
        if (!$year) {
            return;
        }
        $yearId = (int) $year['id'];

        $ctaStmt = $this->pdo->prepare('SELECT teacher_id FROM class_teacher_assignments WHERE academic_year_id = :y AND class_id = :c LIMIT 1');
        $ctaStmt->execute(['y' => $yearId, 'c' => $classId]);
        $cta = $ctaStmt->fetch();
        $homeroomId = $cta ? (int) $cta['teacher_id'] : null;

        $this->pdo->prepare('UPDATE student_class_histories SET status = "pindah_kelas", end_date = CURDATE() WHERE student_id = :sid AND status = "aktif"')
            ->execute(['sid' => $studentId]);

        $ins = $this->pdo->prepare(
            'INSERT INTO student_class_histories (student_id, academic_year_id, class_id, homeroom_teacher_id, status, start_date, notes)
             VALUES (:sid, :yid, :cid, :tid, "aktif", CURDATE(), :notes)'
        );
        $ins->execute([
            'sid' => $studentId,
            'yid' => $yearId,
            'cid' => $classId,
            'tid' => $homeroomId,
            'notes' => $notes,
        ]);
    }
}
