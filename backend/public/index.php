<?php

declare(strict_types=1);

/**
 * BK SMART — PHP 8.x REST API Front Controller
 * SMPN 1 Tanjungsari Sumedang
 */

spl_autoload_register(static function (string $class): void {
    $prefix = 'App\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $relative = str_replace('\\', DIRECTORY_SEPARATOR, substr($class, strlen($prefix)));
    $file = __DIR__ . '/../src/' . $relative . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});

use App\Core\Database;
use App\Core\Env;
use App\Core\Request;
use App\Core\Response;
use App\Core\Router;
use App\Middleware\CorsMiddleware;

Env::load(__DIR__ . '/../.env');

$appConfig = require __DIR__ . '/../config/app.php';
$dbConfig = require __DIR__ . '/../config/database.php';
$authConfig = require __DIR__ . '/../config/auth.php';

date_default_timezone_set((string) ($appConfig['timezone'] ?? 'Asia/Jakarta'));

set_exception_handler(static function (Throwable $e) use ($appConfig): void {
    $debug = (bool) ($appConfig['debug'] ?? false);
    $message = $debug ? $e->getMessage() : 'Terjadi kesalahan internal pada server.';
    Response::error($message, 500);
});

$request = Request::capture();
CorsMiddleware::handle($request, (array) ($appConfig['cors_allowed_origins'] ?? []));

$pdo = Database::connect($dbConfig);
$router = new Router();

require __DIR__ . '/../src/Routes/v1.php';

$router->dispatch($request);
