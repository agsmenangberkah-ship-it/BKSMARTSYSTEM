<?php

declare(strict_types=1);

namespace App\Modules\CoreBk;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class CaseCategoryController
{
    private readonly AuditLogger $audit;

    public function __construct(private readonly PDO $pdo)
    {
        $this->audit = new AuditLogger($pdo);
    }

    public function index(Request $request): void
    {
        $includeInactive = ($request->query['include_inactive'] ?? '0') === '1';
        $where = ['deleted_at IS NULL'];
        if (!$includeInactive) {
            $where[] = 'is_active = 1';
        }

        $sql = 'SELECT id, code, name, description, is_active, sort_order, created_at, updated_at
                FROM bk_case_categories
                WHERE ' . implode(' AND ', $where) . '
                ORDER BY sort_order ASC, name ASC';
        $items = $this->pdo->query($sql)->fetchAll();

        Response::success(['items' => $items], 'Daftar kategori masalah BK berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        $code = strtoupper(trim((string) $request->input('code', '')));
        $name = trim((string) $request->input('name', ''));
        $description = trim((string) $request->input('description', '')) ?: null;
        $sortOrder = max(1, (int) $request->input('sort_order', 100));
        $isActive = (bool) $request->input('is_active', true) ? 1 : 0;

        $errors = Validator::validate(['code' => $code, 'name' => $name], [
            'code' => ['required', 'min:2', 'max:40'],
            'name' => ['required', 'min:2', 'max:120'],
        ]);
        if ($errors !== []) {
            Response::error('Data kategori masalah tidak valid.', 422, $errors);
        }

        $dup = $this->pdo->prepare('SELECT id FROM bk_case_categories WHERE code = :code AND deleted_at IS NULL LIMIT 1');
        $dup->execute(['code' => $code]);
        if ($dup->fetch()) {
            Response::error('Kode kategori sudah terdaftar.', 422, ['code' => 'Kode kategori sudah digunakan.']);
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO bk_case_categories (code, name, description, is_active, sort_order)
             VALUES (:code, :name, :description, :is_active, :sort_order)'
        );
        $stmt->execute([
            'code' => $code,
            'name' => $name,
            'description' => $description,
            'is_active' => $isActive,
            'sort_order' => $sortOrder,
        ]);
        $id = (int) $this->pdo->lastInsertId();

        $this->audit->log($request, 'bk.category.created', (int) ($request->authUser['id'] ?? 0) ?: null, 'bk_case_category', $id, null, ['code' => $code, 'name' => $name]);
        Response::success(['id' => $id, 'code' => $code, 'name' => $name], 'Kategori masalah berhasil ditambahkan.', 201);
    }

    public function update(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $st = $this->pdo->prepare('SELECT * FROM bk_case_categories WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $st->execute(['id' => $id]);
        $existing = $st->fetch();
        if (!$existing) {
            Response::error('Kategori masalah tidak ditemukan.', 404);
        }

        $name = trim((string) $request->input('name', $existing['name']));
        $description = trim((string) $request->input('description', (string) ($existing['description'] ?? ''))) ?: null;
        $sortOrder = max(1, (int) $request->input('sort_order', $existing['sort_order']));
        $isActive = $request->input('is_active') !== null ? ((bool) $request->input('is_active') ? 1 : 0) : (int) $existing['is_active'];

        $upd = $this->pdo->prepare(
            'UPDATE bk_case_categories SET name = :name, description = :description, is_active = :is_active, sort_order = :sort_order WHERE id = :id'
        );
        $upd->execute([
            'name' => $name,
            'description' => $description,
            'is_active' => $isActive,
            'sort_order' => $sortOrder,
            'id' => $id,
        ]);

        $this->audit->log($request, 'bk.category.updated', (int) ($request->authUser['id'] ?? 0) ?: null, 'bk_case_category', $id, ['name' => $existing['name']], ['name' => $name, 'is_active' => $isActive]);
        Response::success(['id' => $id, 'name' => $name, 'is_active' => (bool) $isActive], 'Kategori masalah berhasil diperbarui.');
    }

    public function destroy(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $upd = $this->pdo->prepare('UPDATE bk_case_categories SET is_active = 0, deleted_at = NOW() WHERE id = :id AND deleted_at IS NULL');
        $upd->execute(['id' => $id]);
        if ($upd->rowCount() === 0) {
            Response::error('Kategori masalah tidak ditemukan.', 404);
        }

        $this->audit->log($request, 'bk.category.deleted', (int) ($request->authUser['id'] ?? 0) ?: null, 'bk_case_category', $id);
        Response::success(['id' => $id], 'Kategori masalah berhasil dinonaktifkan.');
    }
}
