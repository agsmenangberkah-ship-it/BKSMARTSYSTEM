<?php

declare(strict_types=1);

namespace App\Modules\Audit;

use App\Core\Request;
use App\Core\Response;
use PDO;

final class AuditController
{
    public function __construct(private readonly PDO $pdo) {}

    public function index(Request $request): void
    {
        $page = max(1, (int) ($request->query['page'] ?? 1));
        $limit = min(50, max(5, (int) ($request->query['limit'] ?? 15)));
        $actionFilter = trim((string) ($request->query['action'] ?? ''));
        $offset = ($page - 1) * $limit;

        $where = [];
        $params = [];
        if ($actionFilter !== '') {
            $where[] = 'a.action LIKE :action';
            $params['action'] = '%' . $actionFilter . '%';
        }
        $whereSql = $where !== [] ? 'WHERE ' . implode(' AND ', $where) : '';

        $countStmt = $this->pdo->prepare("SELECT COUNT(*) FROM audit_logs a {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT a.id, a.user_id, u.username, u.full_name, a.action, a.entity_type, a.entity_id, a.ip_address, a.created_at
                FROM audit_logs a
                LEFT JOIN users u ON u.id = a.user_id
                {$whereSql}
                ORDER BY a.created_at DESC
                LIMIT :limit OFFSET :offset";
        $stmt = $this->pdo->prepare($sql);
        foreach ($params as $key => $val) {
            $stmt->bindValue(':' . $key, $val, PDO::PARAM_STR);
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
        ], 'Daftar audit log berhasil dimuat.');
    }
}
