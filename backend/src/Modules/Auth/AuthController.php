<?php

declare(strict_types=1);

namespace App\Modules\Auth;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use PDO;

final class AuthController
{
    private readonly AuthService $service;

    /**
     * @param array<string, mixed> $authConfig
     */
    public function __construct(
        PDO $pdo,
        private readonly array $authConfig
    ) {
        $this->service = new AuthService($pdo, $authConfig);
    }

    public function login(Request $request): void
    {
        $identifier = trim((string) $request->input('identifier', ''));
        $password = (string) $request->input('password', '');

        $errors = Validator::validate(
            ['identifier' => $identifier, 'password' => $password],
            [
                'identifier' => ['required', 'min:3', 'max:150'],
                'password' => ['required', 'min:8', 'max:128'],
            ]
        );

        if ($errors !== []) {
            Response::error('Data login tidak valid.', 422, $errors);
        }

        $result = $this->service->login($request, $identifier, $password);
        if (!$result['ok']) {
            Response::error((string) $result['message'], (int) ($result['status'] ?? 401));
        }

        $this->setRefreshCookie((string) $result['refresh_token'], (int) ($this->authConfig['refresh_ttl'] ?? 604800));
        Response::success($result['payload'], 'Login berhasil.');
    }

    public function refresh(Request $request): void
    {
        $cookieName = (string) ($this->authConfig['cookie_name'] ?? 'bksmart_refresh');
        $refreshToken = $request->cookies[$cookieName] ?? null;
        $csrfToken = $request->header('x-csrf-token');

        $result = $this->service->refresh($request, $refreshToken, $csrfToken);
        if (!$result['ok']) {
            $this->clearRefreshCookie();
            Response::error((string) $result['message'], (int) ($result['status'] ?? 401));
        }

        $this->setRefreshCookie((string) $result['refresh_token'], (int) ($this->authConfig['refresh_ttl'] ?? 604800));
        Response::success($result['payload'], 'Token berhasil diperbarui.');
    }

    public function logout(Request $request): void
    {
        $cookieName = (string) ($this->authConfig['cookie_name'] ?? 'bksmart_refresh');
        $refreshToken = $request->cookies[$cookieName] ?? null;

        $this->service->logout($request, $refreshToken);
        $this->clearRefreshCookie();
        Response::success([], 'Berhasil keluar dari sistem.');
    }

    public function me(Request $request): void
    {
        Response::success([
            'user' => $request->authUser,
            'permissions' => $request->authPermissions,
        ], 'Profil pengguna aktif.');
    }

    public function changePassword(Request $request): void
    {
        $currentPassword = (string) $request->input('current_password', '');
        $newPassword = (string) $request->input('new_password', '');

        $errors = Validator::validate(
            ['current_password' => $currentPassword, 'new_password' => $newPassword],
            [
                'current_password' => ['required', 'min:8'],
                'new_password' => ['required', 'min:8', 'max:128'],
            ]
        );
        if ($errors !== []) {
            Response::error('Data perubahan password tidak valid.', 422, $errors);
        }

        $result = $this->service->changePassword($request, $currentPassword, $newPassword);
        if (!$result['ok']) {
            Response::error((string) $result['message'], (int) ($result['status'] ?? 422));
        }

        $this->clearRefreshCookie();
        Response::success([], 'Password berhasil diperbarui. Silakan login kembali.');
    }

    private function setRefreshCookie(string $value, int $ttlSeconds): void
    {
        $cookieName = (string) ($this->authConfig['cookie_name'] ?? 'bksmart_refresh');
        setcookie($cookieName, $value, [
            'expires' => time() + $ttlSeconds,
            'path' => '/api/v1/auth',
            'domain' => (string) ($this->authConfig['cookie_domain'] ?? ''),
            'secure' => (bool) ($this->authConfig['cookie_secure'] ?? true),
            'httponly' => true,
            'samesite' => (string) ($this->authConfig['cookie_samesite'] ?? 'Lax'),
        ]);
    }

    private function clearRefreshCookie(): void
    {
        $cookieName = (string) ($this->authConfig['cookie_name'] ?? 'bksmart_refresh');
        setcookie($cookieName, '', [
            'expires' => time() - 3600,
            'path' => '/api/v1/auth',
            'domain' => (string) ($this->authConfig['cookie_domain'] ?? ''),
            'secure' => (bool) ($this->authConfig['cookie_secure'] ?? true),
            'httponly' => true,
            'samesite' => (string) ($this->authConfig['cookie_samesite'] ?? 'Lax'),
        ]);
    }
}
