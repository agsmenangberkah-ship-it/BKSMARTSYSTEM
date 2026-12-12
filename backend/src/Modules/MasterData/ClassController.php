<?php

declare(strict_types=1);

namespace App\Modules\MasterData;

use App\Core\Request;
use App\Core\Response;
use App\Modules\Audit\AuditLogger;
use PDO;

final class ClassController
{
    private readonly AuditLogger $audit;

    private const ALLOWED_GRADES = [
        'SD' => ['1', '2', '3', '4', '5', '6'],
        'SMP' => ['VII', 'VIII', 'IX'],
        'SMA' => ['X', 'XI', 'XII'],
        'SMK' => ['X', 'XI', 'XII'],
    ];

    public function __construct(private readonly PDO $pdo)
    {
        $this->audit = new AuditLogger($pdo);
    }

    public function index(Request $request): void
    {
        $level = strtoupper(trim((string) ($request->query['education_level'] ?? '')));
        $grade = trim((string) ($request->query['grade_level'] ?? ''));
        $search = trim((string) ($request->query['search'] ?? ''));

        $where = ['c.deleted_at IS NULL'];
        $params = [];

        if ($level !== '' && isset(self::ALLOWED_GRADES[$level])) {
            $where[] = 'c.education_level = :level';
            $params['level'] = $level;
        }
        if ($grade !== '') {
            $where[] = 'c.grade_level = :grade';
            $params['grade'] = $grade;
        }
        if ($search !== '') {
            $where[] = '(c.name LIKE :search OR c.rombel LIKE :search)';
            $params['search'] = '%' . $search . '%';
        }

        $sql = 'SELECT c.id, c.education_level, c.grade_level, c.rombel, c.name, c.major_id, c.capacity, c.is_active,
                       m.code AS major_code, m.name AS major_name,
                       cta.teacher_id AS homeroom_teacher_id,
                       t.full_name AS homeroom_teacher_name,
                       ay.id AS active_academic_year_id,
                       ay.name AS active_academic_year_name,
                       (SELECT COUNT(*) FROM students s WHERE s.current_class_id = c.id AND s.deleted_at IS NULL AND s.status = "aktif") AS student_count
                FROM classes c
                LEFT JOIN majors m ON m.id = c.major_id
                LEFT JOIN academic_years ay ON ay.is_active = 1
                LEFT JOIN class_teacher_assignments cta ON cta.class_id = c.id AND cta.academic_year_id = ay.id
                LEFT JOIN teachers t ON t.id = cta.teacher_id
                WHERE ' . implode(' AND ', $where) . '
                ORDER BY c.education_level ASC, c.grade_level ASC, c.rombel ASC';

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);

        $items = array_map(static function (array $row): array {
            $row['id'] = (int) $row['id'];
            $row['major_id'] = $row['major_id'] !== null ? (int) $row['major_id'] : null;
            $row['capacity'] = $row['capacity'] !== null ? (int) $row['capacity'] : null;
            $row['homeroom_teacher_id'] = $row['homeroom_teacher_id'] !== null ? (int) $row['homeroom_teacher_id'] : null;
            $row['student_count'] = (int) $row['student_count'];
            $row['is_active'] = (bool) $row['is_active'];
            return $row;
        }, $stmt->fetchAll());

        Response::success(['items' => $items], 'Daftar kelas/rombel berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        $level = strtoupper(trim((string) $request->input('education_level', 'SMP')));
        $grade = trim((string) $request->input('grade_level', ''));
        $rombel = trim((string) $request->input('rombel', ''));
        $majorId = $request->input('major_id') ? (int) $request->input('major_id') : null;
        $capacity = $request->input('capacity') ? (int) $request->input('capacity') : null;
        $homeroomTeacherId = $request->input('homeroom_teacher_id') ? (int) $request->input('homeroom_teacher_id') : null;
        $academicYearId = $request->input('academic_year_id') ? (int) $request->input('academic_year_id') : null;

        $errors = [];
        if (!isset(self::ALLOWED_GRADES[$level])) {
            $errors['education_level'] = 'Jenjang harus SD, SMP, SMA, atau SMK.';
        } elseif (!in_array($grade, self::ALLOWED_GRADES[$level], true)) {
            $errors['grade_level'] = "Tingkat untuk {$level} harus salah satu dari: " . implode(', ', self::ALLOWED_GRADES[$level]);
        }
        if ($rombel === '' || mb_strlen($rombel) > 20) {
            $errors['rombel'] = 'Rombel wajib diisi (maksimal 20 karakter).';
        }
        if ($errors !== []) {
            Response::error('Data kelas tidak valid.', 422, $errors);
        }

        $majorCode = null;
        if ($majorId !== null) {
            $mStmt = $this->pdo->prepare('SELECT code FROM majors WHERE id = :id AND deleted_at IS NULL LIMIT 1');
            $mStmt->execute(['id' => $majorId]);
            $mRow = $mStmt->fetch();
            if (!$mRow) {
                Response::error('Jurusan tidak ditemukan.', 422, ['major_id' => 'Jurusan tidak valid.']);
            }
            $majorCode = (string) $mRow['code'];
        }

        $name = trim((string) $request->input('name', ''));
        if ($name === '') {
            $name = $majorCode ? "{$grade}-{$rombel} {$majorCode}" : "{$grade}-{$rombel}";
        }

        $dup = $this->pdo->prepare('SELECT id FROM classes WHERE education_level = :level AND name = :name AND deleted_at IS NULL LIMIT 1');
        $dup->execute(['level' => $level, 'name' => $name]);
        if ($dup->fetch()) {
            Response::error('Nama kelas sudah terdaftar.', 422, ['name' => 'Kelas sudah ada.']);
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO classes (education_level, grade_level, rombel, name, major_id, capacity, is_active)
             VALUES (:level, :grade, :rombel, :name, :major_id, :capacity, 1)'
        );
        $stmt->execute([
            'level' => $level,
            'grade' => $grade,
            'rombel' => $rombel,
            'name' => $name,
            'major_id' => $majorId,
            'capacity' => $capacity,
        ]);
        $classId = (int) $this->pdo->lastInsertId();

        if ($homeroomTeacherId !== null) {
            $this->assignHomeroomTeacher($classId, $homeroomTeacherId, $academicYearId);
        }

        $this->audit->log($request, 'master.class.created', (int) ($request->authUser['id'] ?? 0) ?: null, 'class', $classId, null, ['name' => $name]);
        Response::success(['id' => $classId, 'name' => $name], 'Kelas berhasil ditambahkan.', 201);
    }

    public function update(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare('SELECT * FROM classes WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $stmt->execute(['id' => $id]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::error('Kelas tidak ditemukan.', 404);
        }

        $level = strtoupper(trim((string) $request->input('education_level', $existing['education_level'])));
        $grade = trim((string) $request->input('grade_level', $existing['grade_level']));
        $rombel = trim((string) $request->input('rombel', $existing['rombel']));
        $majorId = $request->input('major_id') !== null && $request->input('major_id') !== '' ? (int) $request->input('major_id') : null;
        $capacity = $request->input('capacity') !== null && $request->input('capacity') !== '' ? (int) $request->input('capacity') : null;
        $isActive = (bool) $request->input('is_active', (bool) $existing['is_active']);
        $name = trim((string) $request->input('name', "{$grade}-{$rombel}"));

        $upd = $this->pdo->prepare(
            'UPDATE classes SET education_level = :level, grade_level = :grade, rombel = :rombel, name = :name, major_id = :major_id, capacity = :capacity, is_active = :is_active WHERE id = :id'
        );
        $upd->execute([
            'level' => $level,
            'grade' => $grade,
            'rombel' => $rombel,
            'name' => $name,
            'major_id' => $majorId,
            'capacity' => $capacity,
            'is_active' => $isActive ? 1 : 0,
            'id' => $id,
        ]);

        if ($request->input('homeroom_teacher_id') !== null) {
            $teacherId = (int) $request->input('homeroom_teacher_id');
            $yearId = $request->input('academic_year_id') ? (int) $request->input('academic_year_id') : null;
            if ($teacherId > 0) {
                $this->assignHomeroomTeacher($id, $teacherId, $yearId);
            }
        }

        $this->audit->log($request, 'master.class.updated', (int) ($request->authUser['id'] ?? 0) ?: null, 'class', $id, ['name' => $existing['name']], ['name' => $name]);
        Response::success(['id' => $id, 'name' => $name], 'Kelas berhasil diperbarui.');
    }

    public function destroy(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $upd = $this->pdo->prepare('UPDATE classes SET deleted_at = NOW(), is_active = 0 WHERE id = :id AND deleted_at IS NULL');
        $upd->execute(['id' => $id]);
        if ($upd->rowCount() === 0) {
            Response::error('Kelas tidak ditemukan.', 404);
        }

        $this->audit->log($request, 'master.class.deleted', (int) ($request->authUser['id'] ?? 0) ?: null, 'class', $id);
        Response::success(['id' => $id], 'Kelas berhasil dihapus.');
    }

    private function assignHomeroomTeacher(int $classId, int $teacherId, ?int $academicYearId): void
    {
        $yearId = $academicYearId;
        if ($yearId === null) {
            $activeYear = $this->pdo->query('SELECT id FROM academic_years WHERE is_active = 1 LIMIT 1')->fetch();
            $yearId = $activeYear ? (int) $activeYear['id'] : null;
        }
        if ($yearId === null) {
            return;
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO class_teacher_assignments (academic_year_id, class_id, teacher_id, is_active)
             VALUES (:year_id, :class_id, :teacher_id, 1)
             ON DUPLICATE KEY UPDATE teacher_id = VALUES(teacher_id), is_active = 1'
        );
        $stmt->execute([
            'year_id' => $yearId,
            'class_id' => $classId,
            'teacher_id' => $teacherId,
        ]);
    }
}
