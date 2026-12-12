<?php

declare(strict_types=1);

namespace App\Modules\Rbac;

use App\Core\Request;
use App\Core\Response;
use PDO;

final class RbacController
{
    private readonly RbacRepository $repo;

    public function __construct(PDO $pdo)
    {
        $this->repo = new RbacRepository($pdo);
    }

    public function listRoles(Request $request): void
    {
        Response::success([
            'roles' => $this->repo->listRolesWithPermissions(),
        ], 'Daftar role berhasil dimuat.');
    }

    public function listPermissions(Request $request): void
    {
        Response::success([
            'permissions' => $this->repo->listPermissions(),
        ], 'Daftar permission berhasil dimuat.');
    }
}
