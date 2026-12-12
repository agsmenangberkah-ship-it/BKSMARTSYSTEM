<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Core\Request;
use App\Core\Response;
use App\Core\Security;
use App\Modules\Rbac\RbacRepository;
use PDO;

final class AuthMiddleware
{
    /**
     * @param array<string, mixed> $authConfig
     */
    public static function requireAuth(PDO $pdo, array $authConfig): callable
    {
        return static function (Request $request) use ($pdo, $authConfig): void {
            $token = $request->bearerToken();
            if ($token === null) {
                Response::error('Sesi autentikasi tidak ditemukan. Silakan login kembali.', 401);
            }

            $claims = Security::verifyJwt($token, (string) ($authConfig['jwt_secret'] ?? ''));
            if ($claims === null || !isset($claims['sub'])) {
                Response::error('Token tidak valid atau telah kedaluwarsa.', 401);
            }

            $stmt = $pdo->prepare(
                'SELECT u.id, u.username, u.email, u.full_name, u.is_active, r.id AS role_id, r.code AS role_code, r.name AS role_name
                 FROM users u
                 INNER JOIN roles r ON r.id = u.role_id
                 WHERE u.id = :id AND u.deleted_at IS NULL
                 LIMIT 1'
            );
            $stmt->execute(['id' => (int) $claims['sub']]);
            $user = $stmt->fetch();

            if (!$user || (int) $user['is_active'] !== 1) {
                Response::error('Akun tidak aktif atau tidak ditemukan.', 401);
            }

            $rbac = new RbacRepository($pdo);
            $request->authUser = [
                'id' => (int) $user['id'],
                'username' => (string) $user['username'],
                'email' => $user['email'],
                'full_name' => (string) $user['full_name'],
                'role_id' => (int) $user['role_id'],
                'role_code' => (string) $user['role_code'],
                'role_name' => (string) $user['role_name'],
            ];
            $request->authPermissions = $rbac->getPermissionsByRoleId((int) $user['role_id']);
        };
    }
}
