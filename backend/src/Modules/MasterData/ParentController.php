<?php

declare(strict_types=1);

namespace App\Modules\MasterData;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class ParentController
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
        $offset = ($page - 1) * $limit;

        $where = ['p.deleted_at IS NULL'];
        $params = [];

        $roleCode = (string) ($request->authUser['role_code'] ?? '');
        $userId = (int) ($request->authUser['id'] ?? 0);

        if ($roleCode === 'ORANG_TUA') {
            $where[] = 'p.user_id = :scope_user_id';
            $params['scope_user_id'] = $userId;
        } elseif ($roleCode === 'WALI_KELAS') {
            $where[] = 'EXISTS (SELECT 1 FROM student_parents sp INNER JOIN students s ON s.id = sp.student_id INNER JOIN class_teacher_assignments cta ON cta.class_id = s.current_class_id INNER JOIN academic_years ay ON ay.id = cta.academic_year_id AND ay.is_active = 1 INNER JOIN teachers t ON t.id = cta.teacher_id WHERE sp.parent_id = p.id AND t.user_id = :scope_teacher_id)';
            $params['scope_teacher_id'] = $userId;
        }

        if ($search !== '') {
            $where[] = '(p.full_name LIKE :search OR p.phone LIKE :search OR EXISTS (SELECT 1 FROM student_parents sp2 INNER JOIN students s2 ON s2.id = sp2.student_id WHERE sp2.parent_id = p.id AND s2.full_name LIKE :search))';
            $params['search'] = '%' . $search . '%';
        }

        $whereSql = 'WHERE ' . implode(' AND ', $where);
        $countStmt = $this->pdo->prepare("SELECT COUNT(*) FROM parents p {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT p.* FROM parents p {$whereSql} ORDER BY p.full_name ASC LIMIT :limit OFFSET :offset";
        $stmt = $this->pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = [];
        foreach ($stmt->fetchAll() as $row) {
            $pid = (int) $row['id'];
            $linkStmt = $this->pdo->prepare(
                'SELECT sp.student_id, s.full_name AS student_name, s.nis, sp.relationship, sp.is_primary_contact, sp.is_primary_guardian
                 FROM student_parents sp
                 INNER JOIN students s ON s.id = sp.student_id
                 WHERE sp.parent_id = :pid AND s.deleted_at IS NULL'
            );
            $linkStmt->execute(['pid' => $pid]);
            $row['id'] = $pid;
            $row['is_active'] = (bool) $row['is_active'];
            $row['students'] = $linkStmt->fetchAll();
            $items[] = $row;
        }

        Response::success([
            'items' => $items,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $limit)),
            ],
        ], 'Daftar orang tua/wali berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        $fullName = trim((string) $request->input('full_name', ''));
        $gender = strtoupper(trim((string) $request->input('gender', 'L')));

        $errors = Validator::validate(['full_name' => $fullName], [
            'full_name' => ['required', 'min:3', 'max:150'],
        ]);
        if (!in_array($gender, ['L', 'P'], true)) {
            $errors['gender'] = 'Jenis kelamin harus L atau P.';
        }
        if ($errors !== []) {
            Response::error('Data orang tua/wali tidak valid.', 422, $errors);
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO parents (full_name, nik, gender, birth_place, birth_date, occupation, education, phone, email, address, is_active)
             VALUES (:full_name, :nik, :gender, :birth_place, :birth_date, :occupation, :education, :phone, :email, :address, :is_active)'
        );
        $stmt->execute([
            'full_name' => $fullName,
            'nik' => trim((string) $request->input('nik', '')) ?: null,
            'gender' => $gender,
            'birth_place' => trim((string) $request->input('birth_place', '')) ?: null,
            'birth_date' => trim((string) $request->input('birth_date', '')) ?: null,
            'occupation' => trim((string) $request->input('occupation', '')) ?: null,
            'education' => trim((string) $request->input('education', '')) ?: null,
            'phone' => trim((string) $request->input('phone', '')) ?: null,
            'email' => trim((string) $request->input('email', '')) ?: null,
            'address' => trim((string) $request->input('address', '')) ?: null,
            'is_active' => (bool) $request->input('is_active', true) ? 1 : 0,
        ]);
        $parentId = (int) $this->pdo->lastInsertId();

        $links = $request->input('student_links');
        if (is_array($links)) {
            $this->syncStudentLinks($parentId, $links);
        }

        $this->audit->log($request, 'master.parent.created', (int) ($request->authUser['id'] ?? 0) ?: null, 'parent', $parentId, null, ['full_name' => $fullName]);
        Response::success(['id' => $parentId, 'full_name' => $fullName], 'Data orang tua/wali berhasil ditambahkan.', 201);
    }

    public function update(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare('SELECT * FROM parents WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $stmt->execute(['id' => $id]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::error('Data orang tua/wali tidak ditemukan.', 404);
        }

        $fullName = trim((string) $request->input('full_name', $existing['full_name']));
        $upd = $this->pdo->prepare(
            'UPDATE parents
             SET full_name = :full_name, nik = :nik, gender = :gender, birth_place = :birth_place, birth_date = :birth_date,
                 occupation = :occupation, education = :education, phone = :phone, email = :email, address = :address, is_active = :is_active
             WHERE id = :id'
        );
        $upd->execute([
            'full_name' => $fullName,
            'nik' => trim((string) $request->input('nik', (string) ($existing['nik'] ?? ''))) ?: null,
            'gender' => strtoupper(trim((string) $request->input('gender', $existing['gender']))),
            'birth_place' => trim((string) $request->input('birth_place', (string) ($existing['birth_place'] ?? ''))) ?: null,
            'birth_date' => trim((string) $request->input('birth_date', (string) ($existing['birth_date'] ?? ''))) ?: null,
            'occupation' => trim((string) $request->input('occupation', (string) ($existing['occupation'] ?? ''))) ?: null,
            'education' => trim((string) $request->input('education', (string) ($existing['education'] ?? ''))) ?: null,
            'phone' => trim((string) $request->input('phone', (string) ($existing['phone'] ?? ''))) ?: null,
            'email' => trim((string) $request->input('email', (string) ($existing['email'] ?? ''))) ?: null,
            'address' => trim((string) $request->input('address', (string) ($existing['address'] ?? ''))) ?: null,
            'is_active' => (bool) $request->input('is_active', (bool) $existing['is_active']) ? 1 : 0,
            'id' => $id,
        ]);

        $links = $request->input('student_links');
        if (is_array($links)) {
            $this->syncStudentLinks($id, $links);
        }

        $this->audit->log($request, 'master.parent.updated', (int) ($request->authUser['id'] ?? 0) ?: null, 'parent', $id, ['full_name' => $existing['full_name']], ['full_name' => $fullName]);
        Response::success(['id' => $id, 'full_name' => $fullName], 'Data orang tua/wali berhasil diperbarui.');
    }

    public function destroy(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $upd = $this->pdo->prepare('UPDATE parents SET deleted_at = NOW(), is_active = 0 WHERE id = :id AND deleted_at IS NULL');
        $upd->execute(['id' => $id]);
        if ($upd->rowCount() === 0) {
            Response::error('Data orang tua/wali tidak ditemukan.', 404);
        }

        $this->audit->log($request, 'master.parent.deleted', (int) ($request->authUser['id'] ?? 0) ?: null, 'parent', $id);
        Response::success(['id' => $id], 'Data orang tua/wali berhasil dihapus secara lunak.');
    }

    /**
     * @param list<array<string, mixed>> $links
     */
    private function syncStudentLinks(int $parentId, array $links): void
    {
        $this->pdo->prepare('DELETE FROM student_parents WHERE parent_id = :pid')->execute(['pid' => $parentId]);
        $ins = $this->pdo->prepare(
            'INSERT INTO student_parents (student_id, parent_id, relationship, is_primary_contact, is_primary_guardian)
             VALUES (:sid, :pid, :rel, :primary_contact, :primary_guardian)'
        );
        foreach ($links as $link) {
            $studentId = (int) ($link['student_id'] ?? 0);
            $rel = (string) ($link['relationship'] ?? 'Wali');
            if ($studentId <= 0 || !in_array($rel, ['Ayah', 'Ibu', 'Wali'], true)) {
                continue;
            }
            $ins->execute([
                'sid' => $studentId,
                'pid' => $parentId,
                'rel' => $rel,
                'primary_contact' => !empty($link['is_primary_contact']) ? 1 : 0,
                'primary_guardian' => !empty($link['is_primary_guardian']) ? 1 : 0,
            ]);
        }
    }
}
