<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Core\Request;
use App\Core\Response;

final class PermissionMiddleware
{
    public static function requirePermission(string $permissionCode): callable
    {
        return static function (Request $request) use ($permissionCode): void {
            if ($request->authUser === null) {
                Response::error('Autentikasi diperlukan.', 401);
            }

            if (!in_array($permissionCode, $request->authPermissions, true)) {
                Response::error('Anda tidak memiliki izin untuk mengakses sumber daya ini.', 403, [
                    'required_permission' => $permissionCode,
                ]);
            }
        };
    }
}
