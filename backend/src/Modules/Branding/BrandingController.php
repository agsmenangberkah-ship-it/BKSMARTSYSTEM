<?php

declare(strict_types=1);

namespace App\Modules\Branding;

use App\Core\Request;
use App\Core\Response;
use PDO;

final class BrandingController
{
    public function __construct(private readonly PDO $pdo) {}

    public function show(Request $request): void
    {
        $stmt = $this->pdo->query(
            'SELECT app_name, app_subtitle, school_name, website, logo_path FROM school_profile ORDER BY id ASC LIMIT 1'
        );
        $profile = $stmt->fetch() ?: [
            'app_name' => 'BK SMART',
            'app_subtitle' => 'Sistem Digital Bimbingan & Konseling',
            'school_name' => 'SMPN 1 Tanjungsari Sumedang',
            'website' => 'https://www.smpn1tjssmd.sch.id/',
            'logo_path' => '/assets/branding/logo-smpn1-tanjungsari.png',
        ];

        $settingsStmt = $this->pdo->query(
            "SELECT setting_key, setting_value FROM system_settings WHERE is_public = 1"
        );
        $publicSettings = [];
        foreach ($settingsStmt->fetchAll() as $row) {
            $publicSettings[(string) $row['setting_key']] = (string) $row['setting_value'];
        }

        Response::success([
            'app_name' => $profile['app_name'],
            'app_subtitle' => $profile['app_subtitle'],
            'school_name' => $profile['school_name'],
            'website' => $profile['website'],
            'logo_path' => $profile['logo_path'],
            'active_academic_year' => $publicSettings['active_academic_year'] ?? 'Belum Ditetapkan',
            'active_semester' => $publicSettings['active_semester'] ?? 'Ganjil',
        ], 'Branding sekolah berhasil dimuat.');
    }
}
