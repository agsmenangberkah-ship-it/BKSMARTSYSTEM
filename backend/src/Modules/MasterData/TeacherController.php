<?php

declare(strict_types=1);

namespace App\Modules\MasterData;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class TeacherController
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
        $subject = trim((string) ($request->query['subject'] ?? ''));
        $status = trim((string) ($request->query['status'] ?? ''));
        $offset = ($page - 1) * $limit;

        $where = ['t.deleted_at IS NULL'];
        $params = [];

        if ($search !== '') {
            $where[] = '(t.full_name LIKE :search OR t.nip LIKE :search OR t.nuptk LIKE :search)';
            $params['search'] = '%' . $search . '%';
        }
        if ($subject !== '') {
            $where[] = 't.subject LIKE :subject';
            $params['subject'] = '%' . $subject . '%';
        }
        if ($status === 'active') {
            $where[] = 't.is_active = 1';
        } elseif ($status === 'inactive') {
            $where[] = 't.is_active = 0';
        }

        $whereSql = 'WHERE ' . implode(' AND ', $where);
        $countStmt = $this->pdo->prepare("SELECT COUNT(*) FROM teachers t {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT t.*, u.username AS linked_username
                FROM teachers t
                LEFT JOIN users u ON u.id = t.user_id
                {$whereSql}
                ORDER BY t.full_name ASC
                LIMIT :limit OFFSET :offset";
        $stmt = $this->pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v, PDO::PARAM_STR);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = array_map(static function (array $row): array {
            $row['id'] = (int) $row['id'];
            $row['user_id'] = $row['user_id'] !== null ? (int) $row['user_id'] : null;
            $row['is_active'] = (bool) $row['is_active'];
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
        ], 'Daftar guru berhasil dimuat.');
    }

    public function show(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare('SELECT * FROM teachers WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Data guru tidak ditemukan.', 404);
        }
        $row['id'] = (int) $row['id'];
        $row['is_active'] = (bool) $row['is_active'];
        Response::success($row, 'Detail guru berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        $fullName = trim((string) $request->input('full_name', ''));
        $gender = strtoupper(trim((string) $request->input('gender', 'L')));
        $nip = trim((string) $request->input('nip', '')) ?: null;
        $nuptk = trim((string) $request->input('nuptk', '')) ?: null;

        $errors = Validator::validate(['full_name' => $fullName], [
            'full_name' => ['required', 'min:3', 'max:150'],
        ]);
        if (!in_array($gender, ['L', 'P'], true)) {
            $errors['gender'] = 'Jenis kelamin harus L atau P.';
        }
        if ($errors !== []) {
            Response::error('Data guru tidak valid.', 422, $errors);
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO teachers (nip, nuptk, full_name, front_title, back_title, gender, birth_place, birth_date, phone, email, address, employment_status, subject, school_role, is_active)
             VALUES (:nip, :nuptk, :full_name, :front_title, :back_title, :gender, :birth_place, :birth_date, :phone, :email, :address, :employment_status, :subject, :school_role, :is_active)'
        );
        $stmt->execute([
            'nip' => $nip,
            'nuptk' => $nuptk,
            'full_name' => $fullName,
            'front_title' => trim((string) $request->input('front_title', '')) ?: null,
            'back_title' => trim((string) $request->input('back_title', '')) ?: null,
            'gender' => $gender,
            'birth_place' => trim((string) $request->input('birth_place', '')) ?: null,
            'birth_date' => trim((string) $request->input('birth_date', '')) ?: null,
            'phone' => trim((string) $request->input('phone', '')) ?: null,
            'email' => trim((string) $request->input('email', '')) ?: null,
            'address' => trim((string) $request->input('address', '')) ?: null,
            'employment_status' => trim((string) $request->input('employment_status', 'PNS')) ?: 'PNS',
            'subject' => trim((string) $request->input('subject', '')) ?: null,
            'school_role' => trim((string) $request->input('school_role', 'Guru Mapel')) ?: 'Guru Mapel',
            'is_active' => (bool) $request->input('is_active', true) ? 1 : 0,
        ]);
        $id = (int) $this->pdo->lastInsertId();

        $this->audit->log($request, 'master.teacher.created', (int) ($request->authUser['id'] ?? 0) ?: null, 'teacher', $id, null, ['full_name' => $fullName]);
        Response::success(['id' => $id, 'full_name' => $fullName], 'Data guru berhasil ditambahkan.', 201);
    }

    public function update(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare('SELECT * FROM teachers WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $stmt->execute(['id' => $id]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::error('Data guru tidak ditemukan.', 404);
        }

        $fullName = trim((string) $request->input('full_name', $existing['full_name']));
        $upd = $this->pdo->prepare(
            'UPDATE teachers
             SET nip = :nip, nuptk = :nuptk, full_name = :full_name, front_title = :front_title, back_title = :back_title,
                 gender = :gender, birth_place = :birth_place, birth_date = :birth_date, phone = :phone, email = :email,
                 address = :address, employment_status = :employment_status, subject = :subject, school_role = :school_role, is_active = :is_active
             WHERE id = :id'
        );
        $upd->execute([
            'nip' => trim((string) $request->input('nip', (string) ($existing['nip'] ?? ''))) ?: null,
            'nuptk' => trim((string) $request->input('nuptk', (string) ($existing['nuptk'] ?? ''))) ?: null,
            'full_name' => $fullName,
            'front_title' => trim((string) $request->input('front_title', (string) ($existing['front_title'] ?? ''))) ?: null,
            'back_title' => trim((string) $request->input('back_title', (string) ($existing['back_title'] ?? ''))) ?: null,
            'gender' => strtoupper(trim((string) $request->input('gender', $existing['gender']))),
            'birth_place' => trim((string) $request->input('birth_place', (string) ($existing['birth_place'] ?? ''))) ?: null,
            'birth_date' => trim((string) $request->input('birth_date', (string) ($existing['birth_date'] ?? ''))) ?: null,
            'phone' => trim((string) $request->input('phone', (string) ($existing['phone'] ?? ''))) ?: null,
            'email' => trim((string) $request->input('email', (string) ($existing['email'] ?? ''))) ?: null,
            'address' => trim((string) $request->input('address', (string) ($existing['address'] ?? ''))) ?: null,
            'employment_status' => trim((string) $request->input('employment_status', $existing['employment_status'])),
            'subject' => trim((string) $request->input('subject', (string) ($existing['subject'] ?? ''))) ?: null,
            'school_role' => trim((string) $request->input('school_role', $existing['school_role'])),
            'is_active' => (bool) $request->input('is_active', (bool) $existing['is_active']) ? 1 : 0,
            'id' => $id,
        ]);

        $this->audit->log($request, 'master.teacher.updated', (int) ($request->authUser['id'] ?? 0) ?: null, 'teacher', $id, ['full_name' => $existing['full_name']], ['full_name' => $fullName]);
        Response::success(['id' => $id, 'full_name' => $fullName], 'Data guru berhasil diperbarui.');
    }

    public function destroy(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $upd = $this->pdo->prepare('UPDATE teachers SET deleted_at = NOW(), is_active = 0 WHERE id = :id AND deleted_at IS NULL');
        $upd->execute(['id' => $id]);
        if ($upd->rowCount() === 0) {
            Response::error('Data guru tidak ditemukan.', 404);
        }

        $this->audit->log($request, 'master.teacher.deleted', (int) ($request->authUser['id'] ?? 0) ?: null, 'teacher', $id);
        Response::success(['id' => $id], 'Data guru berhasil dihapus secara lunak.');
    }
}
