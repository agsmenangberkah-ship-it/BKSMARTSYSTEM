<?php

declare(strict_types=1);

namespace App\Modules\MasterData;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class MajorController
{
    private readonly AuditLogger $audit;

    public function __construct(private readonly PDO $pdo)
    {
        $this->audit = new AuditLogger($pdo);
    }

    public function index(Request $request): void
    {
        $search = trim((string) ($request->query['search'] ?? ''));
        $where = ['deleted_at IS NULL'];
        $params = [];

        if ($search !== '') {
            $where[] = '(code LIKE :search OR name LIKE :search)';
            $params['search'] = '%' . $search . '%';
        }

        $sql = 'SELECT id, code, name, education_level, description, is_active, created_at, updated_at
                FROM majors
                WHERE ' . implode(' AND ', $where) . '
                ORDER BY code ASC';
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);

        $items = array_map(static function (array $row): array {
            $row['id'] = (int) $row['id'];
            $row['is_active'] = (bool) $row['is_active'];
            return $row;
        }, $stmt->fetchAll());

        Response::success(['items' => $items], 'Daftar jurusan berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        $code = strtoupper(trim((string) $request->input('code', '')));
        $name = trim((string) $request->input('name', ''));
        $level = strtoupper(trim((string) $request->input('education_level', 'SMK')));
        $description = trim((string) $request->input('description', ''));
        $isActive = (bool) $request->input('is_active', true);

        $errors = Validator::validate(['code' => $code, 'name' => $name], [
            'code' => ['required', 'min:2', 'max:20'],
            'name' => ['required', 'min:3', 'max:120'],
        ]);
        if (!in_array($level, ['SD', 'SMP', 'SMA', 'SMK'], true)) {
            $errors['education_level'] = 'Jenjang tidak valid.';
        }
        if ($errors !== []) {
            Response::error('Data jurusan tidak valid.', 422, $errors);
        }

        $dup = $this->pdo->prepare('SELECT id FROM majors WHERE code = :code AND deleted_at IS NULL LIMIT 1');
        $dup->execute(['code' => $code]);
        if ($dup->fetch()) {
            Response::error('Kode jurusan sudah terdaftar.', 422, ['code' => 'Kode jurusan duplikat.']);
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO majors (code, name, education_level, description, is_active)
             VALUES (:code, :name, :level, :description, :is_active)'
        );
        $stmt->execute([
            'code' => $code,
            'name' => $name,
            'level' => $level,
            'description' => $description !== '' ? $description : null,
            'is_active' => $isActive ? 1 : 0,
        ]);
        $id = (int) $this->pdo->lastInsertId();

        $this->audit->log($request, 'master.major.created', (int) ($request->authUser['id'] ?? 0) ?: null, 'major', $id, null, ['code' => $code, 'name' => $name]);
        Response::success(['id' => $id, 'code' => $code, 'name' => $name], 'Jurusan berhasil ditambahkan.', 201);
    }

    public function update(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare('SELECT * FROM majors WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $stmt->execute(['id' => $id]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::error('Jurusan tidak ditemukan.', 404);
        }

        $code = strtoupper(trim((string) $request->input('code', $existing['code'])));
        $name = trim((string) $request->input('name', $existing['name']));
        $level = strtoupper(trim((string) $request->input('education_level', $existing['education_level'])));
        $description = trim((string) $request->input('description', (string) ($existing['description'] ?? '')));
        $isActive = (bool) $request->input('is_active', (bool) $existing['is_active']);

        $upd = $this->pdo->prepare(
            'UPDATE majors SET code = :code, name = :name, education_level = :level, description = :description, is_active = :is_active WHERE id = :id'
        );
        $upd->execute([
            'code' => $code,
            'name' => $name,
            'level' => $level,
            'description' => $description !== '' ? $description : null,
            'is_active' => $isActive ? 1 : 0,
            'id' => $id,
        ]);

        $this->audit->log($request, 'master.major.updated', (int) ($request->authUser['id'] ?? 0) ?: null, 'major', $id, ['code' => $existing['code']], ['code' => $code, 'name' => $name]);
        Response::success(['id' => $id, 'code' => $code, 'name' => $name], 'Jurusan berhasil diperbarui.');
    }

    public function destroy(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $upd = $this->pdo->prepare('UPDATE majors SET deleted_at = NOW(), is_active = 0 WHERE id = :id AND deleted_at IS NULL');
        $upd->execute(['id' => $id]);
        if ($upd->rowCount() === 0) {
            Response::error('Jurusan tidak ditemukan.', 404);
        }

        $this->audit->log($request, 'master.major.deleted', (int) ($request->authUser['id'] ?? 0) ?: null, 'major', $id);
        Response::success(['id' => $id], 'Jurusan berhasil dihapus.');
    }
}
