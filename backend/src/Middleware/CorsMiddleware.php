<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Core\Request;

final class CorsMiddleware
{
    /**
     * @param list<string> $allowedOrigins
     */
    public static function handle(Request $request, array $allowedOrigins): void
    {
        $origin = $request->header('origin');

        if ($origin !== null && in_array($origin, $allowedOrigins, true)) {
            header("Access-Control-Allow-Origin: {$origin}");
            header('Vary: Origin');
            header('Access-Control-Allow-Credentials: true');
            header('Access-Control-Allow-Headers: Content-Type, Authorization, X-CSRF-Token, X-Requested-With');
            header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        }

        if ($request->method === 'OPTIONS') {
            http_response_code(204);
            exit;
        }
    }
}
