<?php

declare(strict_types=1);

namespace App\Modules\Auth;

use PDO;

final class SessionRepository
{
    public function __construct(private readonly PDO $pdo) {}

    public function create(
        int $userId,
        string $refreshTokenHash,
        string $csrfTokenHash,
        string $ipAddress,
        string $userAgent,
        int $ttlSeconds
    ): int {
        $stmt = $this->pdo->prepare(
            'INSERT INTO user_sessions (user_id, refresh_token_hash, csrf_token_hash, ip_address, user_agent, expires_at)
             VALUES (:user_id, :refresh_token_hash, :csrf_token_hash, :ip_address, :user_agent, DATE_ADD(NOW(), INTERVAL :ttl SECOND))'
        );
        $stmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':refresh_token_hash', $refreshTokenHash, PDO::PARAM_STR);
        $stmt->bindValue(':csrf_token_hash', $csrfTokenHash, PDO::PARAM_STR);
        $stmt->bindValue(':ip_address', $ipAddress, PDO::PARAM_STR);
        $stmt->bindValue(':user_agent', $userAgent, PDO::PARAM_STR);
        $stmt->bindValue(':ttl', $ttlSeconds, PDO::PARAM_INT);
        $stmt->execute();

        return (int) $this->pdo->lastInsertId();
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findByRefreshHash(string $refreshTokenHash): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, user_id, csrf_token_hash, expires_at, revoked_at
             FROM user_sessions
             WHERE refresh_token_hash = :hash
             LIMIT 1'
        );
        $stmt->execute(['hash' => $refreshTokenHash]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public function revokeById(int $sessionId): void
    {
        $stmt = $this->pdo->prepare('UPDATE user_sessions SET revoked_at = NOW() WHERE id = :id AND revoked_at IS NULL');
        $stmt->execute(['id' => $sessionId]);
    }

    public function revokeAllForUser(int $userId): void
    {
        $stmt = $this->pdo->prepare('UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = :user_id AND revoked_at IS NULL');
        $stmt->execute(['user_id' => $userId]);
    }
}
