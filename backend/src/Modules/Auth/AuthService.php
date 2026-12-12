<?php

declare(strict_types=1);

namespace App\Modules\Auth;

use App\Core\Request;
use App\Core\Security;
use App\Modules\Audit\AuditLogger;
use App\Modules\Rbac\RbacRepository;
use PDO;

final class AuthService
{
    private readonly SessionRepository $sessions;
    private readonly RbacRepository $rbac;
    private readonly AuditLogger $audit;

    /**
     * @param array<string, mixed> $authConfig
     */
    public function __construct(
        private readonly PDO $pdo,
        private readonly array $authConfig
    ) {
        $this->sessions = new SessionRepository($pdo);
        $this->rbac = new RbacRepository($pdo);
        $this->audit = new AuditLogger($pdo);
    }

    /**
     * @return array{ok: bool, status?: int, message?: string, payload?: array<string, mixed>, refresh_token?: string}
     */
    public function login(Request $request, string $identifier, string $password): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT u.id, u.role_id, u.username, u.email, u.password_hash, u.full_name,
                    u.is_active, u.failed_login_attempts, u.locked_until,
                    r.code AS role_code, r.name AS role_name
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE (u.username = :identifier OR u.email = :identifier) AND u.deleted_at IS NULL
             LIMIT 1'
        );
        $stmt->execute(['identifier' => $identifier]);
        $user = $stmt->fetch();

        if (!$user || (int) $user['is_active'] !== 1) {
            $this->audit->log($request, 'auth.login.failed', null, 'user', null, null, ['identifier' => $identifier]);
            return ['ok' => false, 'status' => 401, 'message' => 'Username atau password salah.'];
        }

        if ($user['locked_until'] !== null && strtotime((string) $user['locked_until']) > time()) {
            $this->audit->log($request, 'auth.login.locked', (int) $user['id'], 'user', (int) $user['id']);
            return ['ok' => false, 'status' => 429, 'message' => 'Akun sementara dikunci karena terlalu banyak percobaan gagal. Coba lagi nanti.'];
        }

        if (!Security::verifyPassword($password, (string) $user['password_hash'])) {
            $attempts = ((int) $user['failed_login_attempts']) + 1;
            $maxAttempts = (int) ($this->authConfig['max_failed_attempts'] ?? 5);
            $lockMinutes = (int) ($this->authConfig['lockout_minutes'] ?? 15);

            if ($attempts >= $maxAttempts) {
                $upd = $this->pdo->prepare(
                    'UPDATE users SET failed_login_attempts = :attempts, locked_until = DATE_ADD(NOW(), INTERVAL :mins MINUTE) WHERE id = :id'
                );
                $upd->bindValue(':attempts', $attempts, PDO::PARAM_INT);
                $upd->bindValue(':mins', $lockMinutes, PDO::PARAM_INT);
                $upd->bindValue(':id', (int) $user['id'], PDO::PARAM_INT);
                $upd->execute();
            } else {
                $upd = $this->pdo->prepare('UPDATE users SET failed_login_attempts = :attempts WHERE id = :id');
                $upd->execute(['attempts' => $attempts, 'id' => (int) $user['id']]);
            }

            $this->audit->log($request, 'auth.login.failed', (int) $user['id'], 'user', (int) $user['id']);
            return ['ok' => false, 'status' => 401, 'message' => 'Username atau password salah.'];
        }

        $resetStmt = $this->pdo->prepare(
            'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW() WHERE id = :id'
        );
        $resetStmt->execute(['id' => (int) $user['id']]);

        $issued = $this->issueTokens($request, $user);
        $this->audit->log($request, 'auth.login.success', (int) $user['id'], 'user', (int) $user['id']);

        return [
            'ok' => true,
            'payload' => $issued['payload'],
            'refresh_token' => $issued['refresh_token'],
        ];
    }

    /**
     * @return array{ok: bool, status?: int, message?: string, payload?: array<string, mixed>, refresh_token?: string}
     */
    public function refresh(Request $request, ?string $refreshToken, ?string $csrfToken): array
    {
        if ($refreshToken === null || $refreshToken === '' || $csrfToken === null || $csrfToken === '') {
            return ['ok' => false, 'status' => 401, 'message' => 'Sesi refresh tidak valid.'];
        }

        $session = $this->sessions->findByRefreshHash(Security::hashToken($refreshToken));
        if ($session === null) {
            return ['ok' => false, 'status' => 401, 'message' => 'Sesi tidak ditemukan.'];
        }

        if ($session['revoked_at'] !== null) {
            // Deteksi penggunaan ulang refresh token -> cabut seluruh sesi user
            $this->sessions->revokeAllForUser((int) $session['user_id']);
            $this->audit->log($request, 'auth.refresh.reuse_detected', (int) $session['user_id'], 'session', (int) $session['id']);
            return ['ok' => false, 'status' => 401, 'message' => 'Sesi dicabut demi keamanan. Silakan login kembali.'];
        }

        if (strtotime((string) $session['expires_at']) <= time()) {
            $this->sessions->revokeById((int) $session['id']);
            return ['ok' => false, 'status' => 401, 'message' => 'Sesi telah kedaluwarsa.'];
        }

        if (!hash_equals((string) $session['csrf_token_hash'], Security::hashToken($csrfToken))) {
            return ['ok' => false, 'status' => 403, 'message' => 'Validasi CSRF gagal.'];
        }

        $stmt = $this->pdo->prepare(
            'SELECT u.id, u.role_id, u.username, u.email, u.full_name, u.is_active,
                    r.code AS role_code, r.name AS role_name
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE u.id = :id AND u.deleted_at IS NULL
             LIMIT 1'
        );
        $stmt->execute(['id' => (int) $session['user_id']]);
        $user = $stmt->fetch();

        if (!$user || (int) $user['is_active'] !== 1) {
            $this->sessions->revokeById((int) $session['id']);
            return ['ok' => false, 'status' => 401, 'message' => 'Akun tidak aktif.'];
        }

        // Rotasi refresh token
        $this->sessions->revokeById((int) $session['id']);
        $issued = $this->issueTokens($request, $user);

        return [
            'ok' => true,
            'payload' => $issued['payload'],
            'refresh_token' => $issued['refresh_token'],
        ];
    }

    public function logout(Request $request, ?string $refreshToken): void
    {
        if ($refreshToken !== null && $refreshToken !== '') {
            $session = $this->sessions->findByRefreshHash(Security::hashToken($refreshToken));
            if ($session !== null) {
                $this->sessions->revokeById((int) $session['id']);
            }
        }

        $userId = $request->authUser !== null ? (int) $request->authUser['id'] : null;
        $this->audit->log($request, 'auth.logout', $userId, 'user', $userId);
    }

    /**
     * @return array{ok: bool, status?: int, message?: string}
     */
    public function changePassword(Request $request, string $currentPassword, string $newPassword): array
    {
        $userId = (int) ($request->authUser['id'] ?? 0);
        $stmt = $this->pdo->prepare('SELECT password_hash FROM users WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $stmt->execute(['id' => $userId]);
        $row = $stmt->fetch();

        if (!$row || !Security::verifyPassword($currentPassword, (string) $row['password_hash'])) {
            return ['ok' => false, 'status' => 422, 'message' => 'Password saat ini tidak sesuai.'];
        }

        $newHash = Security::hashPassword($newPassword);
        $upd = $this->pdo->prepare('UPDATE users SET password_hash = :hash, must_change_password = 0 WHERE id = :id');
        $upd->execute(['hash' => $newHash, 'id' => $userId]);

        $this->sessions->revokeAllForUser($userId);
        $this->audit->log($request, 'auth.password.changed', $userId, 'user', $userId);

        return ['ok' => true];
    }

    /**
     * @param array<string, mixed> $user
     * @return array{payload: array<string, mixed>, refresh_token: string}
     */
    private function issueTokens(Request $request, array $user): array
    {
        $accessTtl = (int) ($this->authConfig['access_ttl'] ?? 900);
        $refreshTtl = (int) ($this->authConfig['refresh_ttl'] ?? 604800);

        $accessToken = Security::createJwt([
            'sub' => (int) $user['id'],
            'role' => (string) $user['role_code'],
        ], (string) ($this->authConfig['jwt_secret'] ?? ''), $accessTtl);

        $refreshToken = Security::randomToken(32);
        $csrfToken = Security::randomToken(24);

        $this->sessions->create(
            (int) $user['id'],
            Security::hashToken($refreshToken),
            Security::hashToken($csrfToken),
            $request->ipAddress,
            $request->userAgent,
            $refreshTtl
        );

        $permissions = $this->rbac->getPermissionsByRoleId((int) $user['role_id']);

        return [
            'refresh_token' => $refreshToken,
            'payload' => [
                'access_token' => $accessToken,
                'csrf_token' => $csrfToken,
                'token_type' => 'Bearer',
                'expires_in' => $accessTtl,
                'user' => [
                    'id' => (int) $user['id'],
                    'username' => (string) $user['username'],
                    'email' => $user['email'],
                    'full_name' => (string) $user['full_name'],
                    'role_id' => (int) $user['role_id'],
                    'role_code' => (string) $user['role_code'],
                    'role_name' => (string) $user['role_name'],
                ],
                'permissions' => $permissions,
            ],
        ];
    }
}
