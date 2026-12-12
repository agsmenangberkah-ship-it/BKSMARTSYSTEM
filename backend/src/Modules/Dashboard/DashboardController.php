<?php

declare(strict_types=1);

namespace App\Modules\Dashboard;

use App\Core\Request;
use App\Core\Response;
use PDO;

final class DashboardController
{
    public function __construct(private readonly PDO $pdo) {}

    public function summary(Request $request): void
    {
        $roleCode = (string) ($request->authUser['role_code'] ?? '');
        $roleName = (string) ($request->authUser['role_name'] ?? '');

        $activeStudents = (int) $this->pdo->query("SELECT COUNT(*) FROM students WHERE deleted_at IS NULL AND status = 'aktif'")->fetchColumn();
        $activeTeachers = (int) $this->pdo->query('SELECT COUNT(*) FROM teachers WHERE deleted_at IS NULL AND is_active = 1')->fetchColumn();
        $activeClasses = (int) $this->pdo->query('SELECT COUNT(*) FROM classes WHERE deleted_at IS NULL AND is_active = 1')->fetchColumn();
        $auditCount = (int) $this->pdo->query('SELECT COUNT(*) FROM audit_logs')->fetchColumn();

        // Statistik agregat Core BK (TANPA isi catatan sensitif)
        $activeCases = (int) $this->pdo->query("SELECT COUNT(*) FROM bk_cases WHERE deleted_at IS NULL AND status NOT IN ('RESOLVED', 'REFERRED', 'CLOSED')")->fetchColumn();
        $highPriorityCases = (int) $this->pdo->query("SELECT COUNT(*) FROM bk_cases WHERE deleted_at IS NULL AND status NOT IN ('RESOLVED', 'REFERRED', 'CLOSED') AND priority IN ('TINGGI', 'DARURAT')")->fetchColumn();
        $openCases = (int) $this->pdo->query("SELECT COUNT(*) FROM bk_cases WHERE deleted_at IS NULL AND status = 'OPEN'")->fetchColumn();
        $resolvedCases = (int) $this->pdo->query("SELECT COUNT(*) FROM bk_cases WHERE deleted_at IS NULL AND status IN ('RESOLVED', 'CLOSED')")->fetchColumn();
        $counselingThisMonth = (int) $this->pdo->query("SELECT COUNT(*) FROM counseling_sessions WHERE deleted_at IS NULL AND DATE_FORMAT(session_date, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')")->fetchColumn();
        $servicesThisMonth = (int) $this->pdo->query("SELECT COUNT(*) FROM bk_services WHERE deleted_at IS NULL AND DATE_FORMAT(service_date, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')")->fetchColumn();
        $activeFollowUps = (int) $this->pdo->query("SELECT COUNT(*) FROM follow_ups WHERE deleted_at IS NULL AND status IN ('PLANNED', 'IN_PROGRESS', 'OVERDUE')")->fetchColumn();
        $overdueFollowUps = (int) $this->pdo->query("SELECT COUNT(*) FROM follow_ups WHERE deleted_at IS NULL AND (status = 'OVERDUE' OR (status IN ('PLANNED', 'IN_PROGRESS') AND due_date < CURDATE()))")->fetchColumn();
        $dueMonitorings = (int) $this->pdo->query("SELECT COUNT(*) FROM monitoring WHERE deleted_at IS NULL AND next_monitoring_date IS NOT NULL AND next_monitoring_date <= CURDATE()")->fetchColumn();
        $openReports = (int) $this->pdo->query("SELECT COUNT(*) FROM bk_problem_reports WHERE deleted_at IS NULL AND status IN ('BARU', 'DITINJAU')")->fetchColumn();

        $byCategory = $this->pdo->query(
            'SELECT cat.name AS label, COUNT(bc.id) AS value
             FROM bk_cases bc INNER JOIN bk_case_categories cat ON cat.id = bc.category_id
             WHERE bc.deleted_at IS NULL
             GROUP BY cat.id, cat.name ORDER BY value DESC LIMIT 8'
        )->fetchAll();

        $byStatus = $this->pdo->query(
            'SELECT status AS label, COUNT(*) AS value
             FROM bk_cases WHERE deleted_at IS NULL
             GROUP BY status ORDER BY value DESC'
        )->fetchAll();

        $byGrade = $this->pdo->query(
            'SELECT COALESCE(c.grade_level, "Lainnya") AS label, COUNT(bc.id) AS value
             FROM bk_cases bc INNER JOIN students s ON s.id = bc.student_id LEFT JOIN classes c ON c.id = s.current_class_id
             WHERE bc.deleted_at IS NULL
             GROUP BY COALESCE(c.grade_level, "Lainnya") ORDER BY label ASC'
        )->fetchAll();

        $monthlyTrend = $this->pdo->query(
            "SELECT DATE_FORMAT(opened_at, '%Y-%m') AS label, COUNT(*) AS value
             FROM bk_cases WHERE deleted_at IS NULL
             GROUP BY DATE_FORMAT(opened_at, '%Y-%m') ORDER BY label ASC LIMIT 6"
        )->fetchAll();

        $userPermissionsCount = count($request->authPermissions);
        $metrics = $this->metricsForRole(
            $roleCode,
            $activeStudents,
            $activeTeachers,
            $activeClasses,
            $auditCount,
            $activeCases,
            $highPriorityCases,
            $counselingThisMonth,
            $activeFollowUps,
            $servicesThisMonth,
            $userPermissionsCount
        );

        $canSeeSchoolAnalytics = in_array($roleCode, ['SUPER_ADMIN', 'ADMIN_SEKOLAH', 'KEPALA_SEKOLAH', 'GURU_BK'], true);

        Response::success([
            'role_code' => $roleCode,
            'role_name' => $roleName,
            'milestone' => '03-core-bk',
            'metrics' => $metrics,
            'bk_analytics' => $canSeeSchoolAnalytics ? [
                'summary' => [
                    'active_cases' => $activeCases,
                    'high_priority_cases' => $highPriorityCases,
                    'new_cases' => $openCases,
                    'open_reports' => $openReports,
                    'counseling_this_month' => $counselingThisMonth,
                    'services_this_month' => $servicesThisMonth,
                    'active_follow_ups' => $activeFollowUps,
                    'overdue_follow_ups' => $overdueFollowUps,
                    'due_monitorings' => $dueMonitorings,
                    'resolved_cases' => $resolvedCases,
                ],
                'by_category' => $byCategory,
                'by_status' => $byStatus,
                'by_grade' => $byGrade,
                'monthly_trend' => $monthlyTrend,
            ] : null,
            'roadmap' => [
                ['milestone' => 'Milestone 01', 'title' => 'Foundation, Auth, RBAC & Branding', 'status' => 'active'],
                ['milestone' => 'Milestone 02', 'title' => 'Master Data (Sekolah, TA, Guru, Siswa, Orang Tua, Kelas)', 'status' => 'active'],
                ['milestone' => 'Milestone 03', 'title' => 'Core BK (Laporan, Kasus, Konseling, Layanan, Monitoring)', 'status' => 'active'],
                ['milestone' => 'Milestone 04', 'title' => 'Asesmen & Pengembangan Siswa', 'status' => 'planned'],
            ],
        ], 'Ringkasan dashboard berhasil dimuat.');
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function metricsForRole(
        string $roleCode,
        int $activeStudents,
        int $activeTeachers,
        int $activeClasses,
        int $auditCount,
        int $activeCases,
        int $highPriorityCases,
        int $counselingThisMonth,
        int $activeFollowUps,
        int $servicesThisMonth,
        int $userPermissionsCount
    ): array {
        if (in_array($roleCode, ['SUPER_ADMIN', 'ADMIN_SEKOLAH'], true)) {
            return [
                ['key' => 'students', 'label' => 'Siswa Aktif', 'value' => $activeStudents, 'note' => 'Single source of truth'],
                ['key' => 'active_cases', 'label' => 'Kasus BK Aktif', 'value' => $activeCases, 'note' => 'Ringkasan agregat sekolah'],
                ['key' => 'teachers', 'label' => 'Guru & Kelas', 'value' => $activeTeachers, 'note' => $activeClasses . ' rombel aktif'],
                ['key' => 'audit_logs', 'label' => 'Catatan Audit', 'value' => $auditCount, 'note' => 'Jejak aktivitas sistem'],
            ];
        }

        if ($roleCode === 'GURU_BK' || $roleCode === 'KEPALA_SEKOLAH') {
            return [
                ['key' => 'active_cases', 'label' => 'Kasus Aktif', 'value' => $activeCases, 'note' => $highPriorityCases . ' prioritas tinggi/darurat'],
                ['key' => 'counseling_sessions', 'label' => 'Konseling Bulan Ini', 'value' => $counselingThisMonth, 'note' => 'Individu & kelompok'],
                ['key' => 'services', 'label' => 'Layanan BK Bulan Ini', 'value' => $servicesThisMonth, 'note' => 'Bimbingan, mediasi, klasikal'],
                ['key' => 'follow_ups', 'label' => 'Tindak Lanjut Aktif', 'value' => $activeFollowUps, 'note' => 'Dalam pemantauan berkala'],
            ];
        }

        return [
            ['key' => 'permissions_granted', 'label' => 'Hak Akses Peran', 'value' => $userPermissionsCount, 'note' => 'Sesuai matriks RBAC'],
            ['key' => 'classes', 'label' => 'Rombel Sekolah', 'value' => $activeClasses, 'note' => 'Master data aktif'],
            ['key' => 'active_cases', 'label' => 'Kasus Terkait', 'value' => 0, 'note' => 'Terbatas sesuai cakupan peran'],
            ['key' => 'services', 'label' => 'Layanan BK', 'value' => $servicesThisMonth, 'note' => 'Layanan BK non-rahasia'],
        ];
    }
}
