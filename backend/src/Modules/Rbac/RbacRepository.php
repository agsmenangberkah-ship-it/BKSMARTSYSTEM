<?php

declare(strict_types=1);

namespace App\Modules\Rbac;

use PDO;

final class RbacRepository
{
    public function __construct(private readonly PDO $pdo) {}

    /**
     * @return list<string>
     */
    public function getPermissionsByRoleId(int $roleId): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT p.code
             FROM permissions p
             INNER JOIN role_permissions rp ON rp.permission_id = p.id
             WHERE rp.role_id = :role_id
             ORDER BY p.module ASC, p.code ASC'
        );
        $stmt->execute(['role_id' => $roleId]);
        return array_values(array_map(static fn (array $row): string => (string) $row['code'], $stmt->fetchAll()));
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listRolesWithPermissions(): array
    {
        $roles = $this->pdo->query(
            'SELECT id, code, name, description, is_system FROM roles ORDER BY id ASC'
        )->fetchAll();

        $result = [];
        foreach ($roles as $role) {
            $perms = $this->getPermissionsByRoleId((int) $role['id']);
            $result[] = [
                'id' => (int) $role['id'],
                'code' => (string) $role['code'],
                'name' => (string) $role['name'],
                'description' => (string) ($role['description'] ?? ''),
                'is_system' => (bool) $role['is_system'],
                'permission_count' => count($perms),
                'permissions' => $perms,
            ];
        }
        return $result;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listPermissions(): array
    {
        return $this->pdo->query(
            'SELECT id, code, module, name, description FROM permissions ORDER BY module ASC, id ASC'
        )->fetchAll();
    }
}
