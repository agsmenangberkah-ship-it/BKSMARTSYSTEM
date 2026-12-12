<?php

declare(strict_types=1);

namespace App\Modules\Health;

use App\Core\Request;
use App\Core\Response;
use PDO;

final class HealthController
{
    public function __construct(private readonly PDO $pdo) {}

    public function check(Request $request): void
    {
        $this->pdo->query('SELECT 1');

        Response::success([
            'service' => 'BK SMART API',
            'status' => 'ok',
            'milestone' => '01-foundation',
            'runtime' => 'php',
        ], 'Layanan API aktif.');
    }
}
