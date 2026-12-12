<?php

declare(strict_types=1);

return [
    'jwt_secret' => $_ENV['JWT_SECRET'] ?? '',
    'access_ttl' => (int) ($_ENV['JWT_ACCESS_TTL'] ?? 900),          // 15 minutes
    'refresh_ttl' => (int) ($_ENV['REFRESH_TOKEN_TTL'] ?? 604800),   // 7 days
    'cookie_name' => 'bksmart_refresh',
    'cookie_secure' => filter_var($_ENV['COOKIE_SECURE'] ?? 'true', FILTER_VALIDATE_BOOLEAN),
    'cookie_samesite' => $_ENV['COOKIE_SAMESITE'] ?? 'Lax',
    'cookie_domain' => $_ENV['COOKIE_DOMAIN'] ?? '',
    'max_failed_attempts' => (int) ($_ENV['AUTH_MAX_FAILED_ATTEMPTS'] ?? 5),
    'lockout_minutes' => (int) ($_ENV['AUTH_LOCKOUT_MINUTES'] ?? 15),
];
