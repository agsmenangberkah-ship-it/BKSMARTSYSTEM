<?php

declare(strict_types=1);

use App\Core\Router;
use App\Middleware\AuthMiddleware;
use App\Middleware\PermissionMiddleware;
use App\Modules\Audit\AuditController;
use App\Modules\Auth\AuthController;
use App\Modules\Branding\BrandingController;
use App\Modules\CoreBk\CaseCategoryController;
use App\Modules\CoreBk\CaseController;
use App\Modules\CoreBk\CaseNoteController;
use App\Modules\CoreBk\CounselingController;
use App\Modules\CoreBk\FollowUpController;
use App\Modules\CoreBk\MonitoringController;
use App\Modules\CoreBk\ProblemReportController;
use App\Modules\CoreBk\ServiceController;
use App\Modules\Dashboard\DashboardController;
use App\Modules\Health\HealthController;
use App\Modules\MasterData\AcademicYearController;
use App\Modules\MasterData\ClassController;
use App\Modules\MasterData\MajorController;
use App\Modules\MasterData\ParentController;
use App\Modules\MasterData\SchoolController;
use App\Modules\MasterData\StudentController;
use App\Modules\MasterData\TeacherController;
use App\Modules\Rbac\RbacController;

/**
 * @var Router $router
 * @var PDO $pdo
 * @var array<string, mixed> $authConfig
 */

$requireAuth = AuthMiddleware::requireAuth($pdo, $authConfig);

$health = new HealthController($pdo);
$branding = new BrandingController($pdo);
$auth = new AuthController($pdo, $authConfig);
$rbac = new RbacController($pdo);
$dashboard = new DashboardController($pdo);
$audit = new AuditController($pdo);

// Master Data Controllers (Milestone 02)
$school = new SchoolController($pdo);
$academicYears = new AcademicYearController($pdo);
$majors = new MajorController($pdo);
$classes = new ClassController($pdo);
$teachers = new TeacherController($pdo);
$students = new StudentController($pdo);
$parents = new ParentController($pdo);

// Core BK Controllers (Milestone 03)
$bkCategories = new CaseCategoryController($pdo);
$bkReports = new ProblemReportController($pdo);
$bkCases = new CaseController($pdo);
$bkCaseNotes = new CaseNoteController($pdo);
$bkCounseling = new CounselingController($pdo);
$bkServices = new ServiceController($pdo);
$bkFollowUps = new FollowUpController($pdo);
$bkMonitoring = new MonitoringController($pdo);

// Public Foundation Endpoints
$router->add('GET', '/api/v1/health', [$health, 'check']);
$router->add('GET', '/api/v1/branding', [$branding, 'show']);

// Authentication Endpoints
$router->add('POST', '/api/v1/auth/login', [$auth, 'login']);
$router->add('POST', '/api/v1/auth/refresh', [$auth, 'refresh']);
$router->add('POST', '/api/v1/auth/logout', [$auth, 'logout'], [$requireAuth]);
$router->add('GET', '/api/v1/auth/me', [$auth, 'me'], [$requireAuth]);
$router->add('POST', '/api/v1/auth/change-password', [$auth, 'changePassword'], [$requireAuth]);

// Protected Foundation Endpoints (Backend-Enforced RBAC)
$router->add('GET', '/api/v1/dashboard/summary', [$dashboard, 'summary'], [
    $requireAuth,
    PermissionMiddleware::requirePermission('dashboard.view'),
]);
$router->add('GET', '/api/v1/roles', [$rbac, 'listRoles'], [
    $requireAuth,
    PermissionMiddleware::requirePermission('roles.view'),
]);
$router->add('GET', '/api/v1/permissions', [$rbac, 'listPermissions'], [
    $requireAuth,
    PermissionMiddleware::requirePermission('roles.view'),
]);
$router->add('GET', '/api/v1/audit-logs', [$audit, 'index'], [
    $requireAuth,
    PermissionMiddleware::requirePermission('audit.view'),
]);

// ============================================================================
// Milestone 02 — Master Data Endpoints
// ============================================================================

// School Profile
$router->add('GET', '/api/v1/school', [$school, 'show'], [$requireAuth, PermissionMiddleware::requirePermission('school.view')]);
$router->add('PUT', '/api/v1/school', [$school, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('school.update')]);

// Academic Years & Semesters
$router->add('GET', '/api/v1/academic-years', [$academicYears, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('academic_year.view')]);
$router->add('GET', '/api/v1/academic-years/{id}', [$academicYears, 'show'], [$requireAuth, PermissionMiddleware::requirePermission('academic_year.view')]);
$router->add('POST', '/api/v1/academic-years', [$academicYears, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('academic_year.manage')]);
$router->add('PUT', '/api/v1/academic-years/{id}', [$academicYears, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('academic_year.manage')]);
$router->add('DELETE', '/api/v1/academic-years/{id}', [$academicYears, 'destroy'], [$requireAuth, PermissionMiddleware::requirePermission('academic_year.manage')]);

// Majors (Optional)
$router->add('GET', '/api/v1/majors', [$majors, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('majors.view')]);
$router->add('POST', '/api/v1/majors', [$majors, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('majors.manage')]);
$router->add('PUT', '/api/v1/majors/{id}', [$majors, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('majors.manage')]);
$router->add('DELETE', '/api/v1/majors/{id}', [$majors, 'destroy'], [$requireAuth, PermissionMiddleware::requirePermission('majors.manage')]);

// Classes / Rombel
$router->add('GET', '/api/v1/classes', [$classes, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('classes.view')]);
$router->add('POST', '/api/v1/classes', [$classes, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('classes.manage')]);
$router->add('PUT', '/api/v1/classes/{id}', [$classes, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('classes.manage')]);
$router->add('DELETE', '/api/v1/classes/{id}', [$classes, 'destroy'], [$requireAuth, PermissionMiddleware::requirePermission('classes.manage')]);

// Teachers
$router->add('GET', '/api/v1/teachers', [$teachers, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('teachers.view')]);
$router->add('GET', '/api/v1/teachers/{id}', [$teachers, 'show'], [$requireAuth, PermissionMiddleware::requirePermission('teachers.view')]);
$router->add('POST', '/api/v1/teachers', [$teachers, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('teachers.manage')]);
$router->add('PUT', '/api/v1/teachers/{id}', [$teachers, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('teachers.manage')]);
$router->add('DELETE', '/api/v1/teachers/{id}', [$teachers, 'destroy'], [$requireAuth, PermissionMiddleware::requirePermission('teachers.manage')]);

// Students (Single Source of Truth + Row-Level Scoping)
$router->add('GET', '/api/v1/students', [$students, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('students.view')]);
$router->add('GET', '/api/v1/students/{id}', [$students, 'show'], [$requireAuth, PermissionMiddleware::requirePermission('students.view')]);
$router->add('POST', '/api/v1/students', [$students, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('students.create')]);
$router->add('PUT', '/api/v1/students/{id}', [$students, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('students.update')]);
$router->add('DELETE', '/api/v1/students/{id}', [$students, 'destroy'], [$requireAuth, PermissionMiddleware::requirePermission('students.delete')]);

// Parents / Guardians
$router->add('GET', '/api/v1/parents', [$parents, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('parents.view')]);
$router->add('POST', '/api/v1/parents', [$parents, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('parents.manage')]);
$router->add('PUT', '/api/v1/parents/{id}', [$parents, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('parents.manage')]);
$router->add('DELETE', '/api/v1/parents/{id}', [$parents, 'destroy'], [$requireAuth, PermissionMiddleware::requirePermission('parents.manage')]);

// ============================================================================
// Milestone 03 — Core BK Endpoints (Backend-Enforced RBAC & Privacy Scoping)
// ============================================================================

// Master Kategori Masalah BK
$router->add('GET', '/api/v1/bk/categories', [$bkCategories, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('bk.categories.view')]);
$router->add('POST', '/api/v1/bk/categories', [$bkCategories, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('bk.categories.manage')]);
$router->add('PUT', '/api/v1/bk/categories/{id}', [$bkCategories, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('bk.categories.manage')]);
$router->add('DELETE', '/api/v1/bk/categories/{id}', [$bkCategories, 'destroy'], [$requireAuth, PermissionMiddleware::requirePermission('bk.categories.manage')]);

// Laporan Masalah
$router->add('GET', '/api/v1/bk/problem-reports', [$bkReports, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('bk.problem_reports.view')]);
$router->add('GET', '/api/v1/bk/problem-reports/{id}', [$bkReports, 'show'], [$requireAuth, PermissionMiddleware::requirePermission('bk.problem_reports.view')]);
$router->add('POST', '/api/v1/bk/problem-reports', [$bkReports, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('bk.problem_reports.create')]);
$router->add('PUT', '/api/v1/bk/problem-reports/{id}', [$bkReports, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('bk.problem_reports.update')]);

// Kasus BK
$router->add('GET', '/api/v1/bk/cases', [$bkCases, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('bk.cases.view')]);
$router->add('GET', '/api/v1/bk/cases/{id}', [$bkCases, 'show'], [$requireAuth, PermissionMiddleware::requirePermission('bk.cases.view')]);
$router->add('POST', '/api/v1/bk/cases', [$bkCases, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('bk.cases.create')]);
$router->add('PUT', '/api/v1/bk/cases/{id}', [$bkCases, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('bk.cases.update')]);

// Catatan Kasus (Sensitif — hanya Guru BK & Super Admin)
$router->add('GET', '/api/v1/bk/cases/{id}/notes', [$bkCaseNotes, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('bk.case_notes.view')]);
$router->add('POST', '/api/v1/bk/cases/{id}/notes', [$bkCaseNotes, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('bk.case_notes.create')]);
$router->add('PUT', '/api/v1/bk/cases/{id}/notes/{noteId}', [$bkCaseNotes, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('bk.case_notes.update')]);
$router->add('DELETE', '/api/v1/bk/cases/{id}/notes/{noteId}', [$bkCaseNotes, 'destroy'], [$requireAuth, PermissionMiddleware::requirePermission('bk.case_notes.delete')]);

// Konseling Individu & Kelompok (Sensitif — hanya Guru BK & Super Admin)
$router->add('GET', '/api/v1/bk/counseling', [$bkCounseling, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('bk.counseling.view')]);
$router->add('GET', '/api/v1/bk/counseling/{id}', [$bkCounseling, 'show'], [$requireAuth, PermissionMiddleware::requirePermission('bk.counseling.view')]);
$router->add('POST', '/api/v1/bk/counseling', [$bkCounseling, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('bk.counseling.create')]);
$router->add('PUT', '/api/v1/bk/counseling/{id}', [$bkCounseling, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('bk.counseling.update')]);
$router->add('DELETE', '/api/v1/bk/counseling/{id}', [$bkCounseling, 'destroy'], [$requireAuth, PermissionMiddleware::requirePermission('bk.counseling.delete')]);
$router->add('POST', '/api/v1/bk/counseling/{id}/participants', [$bkCounseling, 'addParticipant'], [$requireAuth, PermissionMiddleware::requirePermission('bk.counseling.update')]);
$router->add('DELETE', '/api/v1/bk/counseling/{id}/participants/{studentId}', [$bkCounseling, 'removeParticipant'], [$requireAuth, PermissionMiddleware::requirePermission('bk.counseling.update')]);

// Layanan BK (Terpisah dari Konseling)
$router->add('GET', '/api/v1/bk/services', [$bkServices, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('bk.services.view')]);
$router->add('GET', '/api/v1/bk/services/{id}', [$bkServices, 'show'], [$requireAuth, PermissionMiddleware::requirePermission('bk.services.view')]);
$router->add('POST', '/api/v1/bk/services', [$bkServices, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('bk.services.create')]);
$router->add('PUT', '/api/v1/bk/services/{id}', [$bkServices, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('bk.services.update')]);

// Tindak Lanjut
$router->add('GET', '/api/v1/bk/follow-ups', [$bkFollowUps, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('bk.follow_ups.view')]);
$router->add('POST', '/api/v1/bk/follow-ups', [$bkFollowUps, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('bk.follow_ups.create')]);
$router->add('PUT', '/api/v1/bk/follow-ups/{id}', [$bkFollowUps, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('bk.follow_ups.update')]);

// Monitoring Perkembangan Kasus
$router->add('GET', '/api/v1/bk/monitoring', [$bkMonitoring, 'index'], [$requireAuth, PermissionMiddleware::requirePermission('bk.monitoring.view')]);
$router->add('POST', '/api/v1/bk/monitoring', [$bkMonitoring, 'store'], [$requireAuth, PermissionMiddleware::requirePermission('bk.monitoring.create')]);
$router->add('PUT', '/api/v1/bk/monitoring/{id}', [$bkMonitoring, 'update'], [$requireAuth, PermissionMiddleware::requirePermission('bk.monitoring.update')]);
