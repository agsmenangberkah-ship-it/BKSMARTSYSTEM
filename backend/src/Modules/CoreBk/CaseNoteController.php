<?php

declare(strict_types=1);

namespace App\Modules\CoreBk;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class CaseNoteController
{
    private const ALLOWED_TYPES = [
        'IDENTIFIKASI', 'OBSERVASI', 'INTERVENSI', 'KONSELING', 'KOMUNIKASI', 'EVALUASI', 'LAINNYA',
    ];

    private readonly AuditLogger $audit;

    public function __construct(private readonly PDO $pdo)
    {
        $this->audit = new AuditLogger($pdo);
    }

    public function index(Request $request): void
    {
        if (!CoreBkScopeHelper::hasSensitiveBkAccess($request)) {
            Response::error('Catatan kasus bersifat rahasia dan hanya dapat diakses Guru BK berwenang.', 403);
        }

        $caseId = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare(
            'SELECT n.id, n.case_id, n.author_id, u.full_name AS author_name, n.note_type,
                    n.note_content, n.is_confidential, n.created_at, n.updated_at
             FROM bk_case_notes n
             INNER JOIN users u ON u.id = n.author_id
             WHERE n.case_id = :case_id AND n.deleted_at IS NULL
             ORDER BY n.created_at DESC'
        );
        $stmt->execute(['case_id' => $caseId]);
        Response::success(['items' => $stmt->fetchAll()], 'Daftar catatan kasus berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        if (!CoreBkScopeHelper::hasSensitiveBkAccess($request)) {
            Response::error('Anda tidak memiliki izin menambahkan catatan kasus rahasia.', 403);
        }

        $caseId = (int) ($request->params['id'] ?? 0);
        $noteType = strtoupper(trim((string) $request->input('note_type', 'OBSERVASI')));
        $noteContent = trim((string) $request->input('note_content', ''));
        $isConfidential = $request->input('is_confidential') !== null ? ((bool) $request->input('is_confidential') ? 1 : 0) : 1;

        $errors = Validator::validate(['note_content' => $noteContent], [
            'note_content' => ['required', 'min:5', 'max:8000'],
        ]);
        if (!in_array($noteType, self::ALLOWED_TYPES, true)) {
            $errors['note_type'] = 'Jenis catatan kasus tidak valid.';
        }
        if ($errors !== []) {
            Response::error('Data catatan kasus tidak valid.', 422, $errors);
        }

        $userId = (int) ($request->authUser['id'] ?? 0);
        $stmt = $this->pdo->prepare(
            'INSERT INTO bk_case_notes (case_id, author_id, note_type, note_content, is_confidential)
             VALUES (:case_id, :author_id, :note_type, :note_content, :is_confidential)'
        );
        $stmt->execute([
            'case_id' => $caseId,
            'author_id' => $userId,
            'note_type' => $noteType,
            'note_content' => $noteContent,
            'is_confidential' => $isConfidential,
        ]);
        $noteId = (int) $this->pdo->lastInsertId();

        // PRIVASI KETAT: JANGAN PERNAH menyimpan isi note_content ke audit_logs!
        $this->audit->log($request, 'bk.case_note.created', $userId, 'bk_case_note', $noteId, null, [
            'case_id' => $caseId,
            'note_type' => $noteType,
            'is_confidential' => (bool) $isConfidential,
        ]);

        Response::success(['id' => $noteId, 'case_id' => $caseId, 'note_type' => $noteType], 'Catatan kasus berhasil ditambahkan.', 201);
    }

    public function update(Request $request): void
    {
        if (!CoreBkScopeHelper::hasSensitiveBkAccess($request)) {
            Response::error('Anda tidak memiliki izin mengubah catatan kasus.', 403);
        }

        $caseId = (int) ($request->params['id'] ?? 0);
        $noteId = (int) ($request->params['noteId'] ?? 0);
        $st = $this->pdo->prepare('SELECT * FROM bk_case_notes WHERE id = :nid AND case_id = :cid AND deleted_at IS NULL LIMIT 1');
        $st->execute(['nid' => $noteId, 'cid' => $caseId]);
        $existing = $st->fetch();
        if (!$existing) {
            Response::error('Catatan kasus tidak ditemukan.', 404);
        }

        $noteType = strtoupper(trim((string) $request->input('note_type', $existing['note_type'])));
        $noteContent = trim((string) $request->input('note_content', $existing['note_content']));
        $isConfidential = $request->input('is_confidential') !== null
            ? ((bool) $request->input('is_confidential') ? 1 : 0)
            : (int) $existing['is_confidential'];

        $upd = $this->pdo->prepare(
            'UPDATE bk_case_notes SET note_type = :note_type, note_content = :note_content, is_confidential = :is_confidential WHERE id = :id'
        );
        $upd->execute([
            'note_type' => in_array($noteType, self::ALLOWED_TYPES, true) ? $noteType : $existing['note_type'],
            'note_content' => $noteContent,
            'is_confidential' => $isConfidential,
            'id' => $noteId,
        ]);

        // PRIVASI KETAT: Hanya metadata aksi, tanpa isi catatan
        $this->audit->log($request, 'bk.case_note.updated', (int) ($request->authUser['id'] ?? 0) ?: null, 'bk_case_note', $noteId, null, [
            'case_id' => $caseId,
            'note_type' => $noteType,
        ]);

        Response::success(['id' => $noteId], 'Catatan kasus berhasil diperbarui.');
    }

    public function destroy(Request $request): void
    {
        if (!CoreBkScopeHelper::hasSensitiveBkAccess($request)) {
            Response::error('Anda tidak memiliki izin menghapus catatan kasus.', 403);
        }

        $caseId = (int) ($request->params['id'] ?? 0);
        $noteId = (int) ($request->params['noteId'] ?? 0);
        $upd = $this->pdo->prepare('UPDATE bk_case_notes SET deleted_at = NOW() WHERE id = :nid AND case_id = :cid AND deleted_at IS NULL');
        $upd->execute(['nid' => $noteId, 'cid' => $caseId]);
        if ($upd->rowCount() === 0) {
            Response::error('Catatan kasus tidak ditemukan.', 404);
        }

        $this->audit->log($request, 'bk.case_note.deleted', (int) ($request->authUser['id'] ?? 0) ?: null, 'bk_case_note', $noteId, null, ['case_id' => $caseId]);
        Response::success(['id' => $noteId], 'Catatan kasus berhasil dihapus secara lunak.');
    }
}
