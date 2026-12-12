<?php

declare(strict_types=1);

namespace App\Modules\CoreBk;

use App\Core\Request;
use PDO;

final class CoreBkScopeHelper
{
    public static function hasSensitiveBkAccess(Request $request): bool
    {
        $role = (string) ($request->authUser['role_code'] ?? '');
        if (!in_array($role, ['SUPER_ADMIN', 'GURU_BK'], true)) {
            return false;
        }
        return in_array('bk.case_notes.view', $request->authPermissions, true);
    }

    /**
     * Memeriksa apakah user saat ini berhak mengakses student_id tertentu pada konteks Core BK.
     */
    public static function canAccessStudent(PDO $pdo, Request $request, int $studentId): bool
    {
        $role = (string) ($request->authUser['role_code'] ?? '');
        $userId = (int) ($request->authUser['id'] ?? 0);

        if (in_array($role, ['SUPER_ADMIN', 'ADMIN_SEKOLAH', 'KEPALA_SEKOLAH', 'GURU_BK'], true)) {
            return true;
        }
        if ($role === 'GURU_MAPEL') {
            return true; // Guru Mapel boleh memilih siswa saat membuat laporan masalah
        }
        if ($role === 'SISWA') {
            $st = $pdo->prepare('SELECT id FROM students WHERE id = :sid AND user_id = :uid AND deleted_at IS NULL LIMIT 1');
            $st->execute(['sid' => $studentId, 'uid' => $userId]);
            return (bool) $st->fetch();
        }
        if ($role === 'ORANG_TUA') {
            $st = $pdo->prepare(
                'SELECT sp.id FROM student_parents sp INNER JOIN parents p ON p.id = sp.parent_id
                 WHERE sp.student_id = :sid AND p.user_id = :uid AND p.deleted_at IS NULL LIMIT 1'
            );
            $st->execute(['sid' => $studentId, 'uid' => $userId]);
            return (bool) $st->fetch();
        }
        if ($role === 'WALI_KELAS') {
            $st = $pdo->prepare(
                'SELECT s.id FROM students s
                 INNER JOIN class_teacher_assignments cta ON cta.class_id = s.current_class_id
                 INNER JOIN academic_years ay ON ay.id = cta.academic_year_id AND ay.is_active = 1
                 INNER JOIN teachers t ON t.id = cta.teacher_id AND t.user_id = :uid
                 WHERE s.id = :sid AND s.deleted_at IS NULL LIMIT 1'
            );
            $st->execute(['sid' => $studentId, 'uid' => $userId]);
            return (bool) $st->fetch();
        }
        return false;
    }

    /**
     * Menyusun klausa WHERE row-level scoping berdasarkan kolom student_id pada tabel target.
     *
     * @param list<string> $where
     * @param array<string, mixed> $params
     */
    public static function appendStudentScope(
        Request $request,
        string $studentAlias,
        array &$where,
        array &$params,
        string $paramPrefix = 'scope'
    ): void {
        $role = (string) ($request->authUser['role_code'] ?? '');
        $userId = (int) ($request->authUser['id'] ?? 0);

        if ($role === 'SISWA') {
            $where[] = "{$studentAlias}.user_id = :{$paramPrefix}_uid";
            $params["{$paramPrefix}_uid"] = $userId;
        } elseif ($role === 'ORANG_TUA') {
            $where[] = "EXISTS (SELECT 1 FROM student_parents sp INNER JOIN parents p ON p.id = sp.parent_id WHERE sp.student_id = {$studentAlias}.id AND p.user_id = :{$paramPrefix}_puid AND p.deleted_at IS NULL)";
            $params["{$paramPrefix}_puid"] = $userId;
        } elseif ($role === 'WALI_KELAS') {
            $where[] = "EXISTS (SELECT 1 FROM class_teacher_assignments cta INNER JOIN teachers t ON t.id = cta.teacher_id INNER JOIN academic_years ay ON ay.id = cta.academic_year_id AND ay.is_active = 1 WHERE cta.class_id = {$studentAlias}.current_class_id AND t.user_id = :{$paramPrefix}_tuid AND t.deleted_at IS NULL)";
            $params["{$paramPrefix}_tuid"] = $userId;
        }
    }

    /**
     * Prinsip Minimum Necessary Data: menyaring detail klinis/sensitif kasus BK bagi peran non-BK.
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    public static function sanitizeCaseRow(array $row, Request $request): array
    {
        if (self::hasSensitiveBkAccess($request)) {
            $row['access_level'] = 'FULL_BK';
            return $row;
        }

        $row['access_level'] = 'SUMMARY_ONLY';
        $row['initial_description'] = null;
        $row['identification'] = null;
        $row['initial_assessment'] = null;
        $row['resolution_evaluation'] = null;
        $row['referral_reason'] = null;
        return $row;
    }

    public static function computeEffectiveFollowUpStatus(string $status, string $dueDate): string
    {
        if (in_array($status, ['PLANNED', 'IN_PROGRESS'], true) && $dueDate !== '' && $dueDate < date('Y-m-d')) {
            return 'OVERDUE';
        }
        return $status;
    }

    public static function generateCode(PDO $pdo, string $table, string $column, string $prefix): string
    {
        $year = date('Y');
        $like = "{$prefix}-{$year}-%";
        $st = $pdo->prepare("SELECT COUNT(*) FROM {$table} WHERE {$column} LIKE :like");
        $st->execute(['like' => $like]);
        $next = ((int) $st->fetchColumn()) + 1;
        return sprintf('%s-%s-%04d', $prefix, $year, $next);
    }
}
