import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PermissionGate } from '../components/guards/PermissionGate';
import { ProtectedRoute } from '../components/guards/ProtectedRoute';
import { AppShell } from '../components/layout/AppShell';
import { PERMISSIONS } from '../config/permissions';
import { LoginPage } from '../pages/auth/LoginPage';
import { CaseCategoriesPage } from '../pages/bk/CaseCategoriesPage';
import { CaseDetailPage } from '../pages/bk/CaseDetailPage';
import { CasesPage } from '../pages/bk/CasesPage';
import { CounselingPage } from '../pages/bk/CounselingPage';
import { FollowUpsPage } from '../pages/bk/FollowUpsPage';
import { MonitoringPage } from '../pages/bk/MonitoringPage';
import { ProblemReportsPage } from '../pages/bk/ProblemReportsPage';
import { ServicesPage } from '../pages/bk/ServicesPage';
import { DashboardPage } from '../pages/dashboard/DashboardPage';
import { NotFoundPage } from '../pages/errors/NotFoundPage';
import { AcademicYearsPage } from '../pages/master-data/AcademicYearsPage';
import { ClassesPage } from '../pages/master-data/ClassesPage';
import { MajorsPage } from '../pages/master-data/MajorsPage';
import { ParentsPage } from '../pages/master-data/ParentsPage';
import { SchoolProfilePage } from '../pages/master-data/SchoolProfilePage';
import { StudentDetailPage } from '../pages/master-data/StudentDetailPage';
import { StudentsPage } from '../pages/master-data/StudentsPage';
import { TeachersPage } from '../pages/master-data/TeachersPage';
import { MilestoneModulePage } from '../pages/modules/MilestoneModulePage';
import { AuditLogPage } from '../pages/settings/AuditLogPage';
import { RolePermissionPage } from '../pages/settings/RolePermissionPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route
              path="/dashboard"
              element={
                <PermissionGate permission={PERMISSIONS.DASHBOARD_VIEW}>
                  <DashboardPage />
                </PermissionGate>
              }
            />

            {/* Milestone 02 — Master Data */}
            <Route
              path="/master-data/profil-sekolah"
              element={
                <PermissionGate permission={PERMISSIONS.SCHOOL_VIEW}>
                  <SchoolProfilePage />
                </PermissionGate>
              }
            />
            <Route
              path="/master-data/tahun-pelajaran"
              element={
                <PermissionGate permission={PERMISSIONS.ACADEMIC_YEAR_VIEW}>
                  <AcademicYearsPage />
                </PermissionGate>
              }
            />
            <Route
              path="/master-data/guru"
              element={
                <PermissionGate permission={PERMISSIONS.TEACHERS_VIEW}>
                  <TeachersPage />
                </PermissionGate>
              }
            />
            <Route
              path="/master-data/siswa"
              element={
                <PermissionGate permission={PERMISSIONS.STUDENTS_VIEW}>
                  <StudentsPage />
                </PermissionGate>
              }
            />
            <Route
              path="/master-data/siswa/:id"
              element={
                <PermissionGate permission={PERMISSIONS.STUDENTS_VIEW}>
                  <StudentDetailPage />
                </PermissionGate>
              }
            />
            <Route
              path="/master-data/orang-tua"
              element={
                <PermissionGate permission={PERMISSIONS.PARENTS_VIEW}>
                  <ParentsPage />
                </PermissionGate>
              }
            />
            <Route
              path="/master-data/kelas"
              element={
                <PermissionGate permission={PERMISSIONS.CLASSES_VIEW}>
                  <ClassesPage />
                </PermissionGate>
              }
            />
            <Route
              path="/master-data/jurusan"
              element={
                <PermissionGate permission={PERMISSIONS.MAJORS_VIEW}>
                  <MajorsPage />
                </PermissionGate>
              }
            />

            {/* Milestone 03 — Core BK */}
            <Route
              path="/bk/kategori"
              element={
                <PermissionGate permission={PERMISSIONS.BK_CATEGORIES_VIEW}>
                  <CaseCategoriesPage />
                </PermissionGate>
              }
            />
            <Route
              path="/bk/laporan-masalah"
              element={
                <PermissionGate permission={PERMISSIONS.BK_PROBLEM_REPORTS_VIEW}>
                  <ProblemReportsPage />
                </PermissionGate>
              }
            />
            <Route
              path="/bk/kasus-aktif"
              element={
                <PermissionGate permission={PERMISSIONS.BK_CASES_VIEW}>
                  <CasesPage activeOnly />
                </PermissionGate>
              }
            />
            <Route
              path="/bk/kasus"
              element={
                <PermissionGate permission={PERMISSIONS.BK_CASES_VIEW}>
                  <CasesPage />
                </PermissionGate>
              }
            />
            <Route
              path="/bk/kasus/:id"
              element={
                <PermissionGate permission={PERMISSIONS.BK_CASES_VIEW}>
                  <CaseDetailPage />
                </PermissionGate>
              }
            />
            <Route
              path="/bk/konseling/individu"
              element={
                <PermissionGate permission={PERMISSIONS.BK_COUNSELING_VIEW}>
                  <CounselingPage sessionType="INDIVIDU" />
                </PermissionGate>
              }
            />
            <Route
              path="/bk/konseling/kelompok"
              element={
                <PermissionGate permission={PERMISSIONS.BK_COUNSELING_VIEW}>
                  <CounselingPage sessionType="KELOMPOK" />
                </PermissionGate>
              }
            />
            <Route
              path="/bk/layanan/:typeSlug"
              element={
                <PermissionGate permission={PERMISSIONS.BK_SERVICES_VIEW}>
                  <ServicesPage />
                </PermissionGate>
              }
            />
            <Route
              path="/bk/tindak-lanjut"
              element={
                <PermissionGate permission={PERMISSIONS.BK_FOLLOW_UPS_VIEW}>
                  <FollowUpsPage />
                </PermissionGate>
              }
            />
            <Route
              path="/bk/monitoring"
              element={
                <PermissionGate permission={PERMISSIONS.BK_MONITORING_VIEW}>
                  <MonitoringPage />
                </PermissionGate>
              }
            />

            {/* Milestone 01 — Pengaturan Foundation */}
            <Route
              path="/pengaturan/role-permission"
              element={
                <PermissionGate permission={PERMISSIONS.ROLES_VIEW}>
                  <RolePermissionPage />
                </PermissionGate>
              }
            />
            <Route
              path="/pengaturan/audit-log"
              element={
                <PermissionGate permission={PERMISSIONS.AUDIT_VIEW}>
                  <AuditLogPage />
                </PermissionGate>
              }
            />
            <Route path="/modul/:slug" element={<MilestoneModulePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
