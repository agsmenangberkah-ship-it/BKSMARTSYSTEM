import test from 'node:test';
import assert from 'node:assert/strict';
import { NAVIGATION_ITEMS } from '../config/navigation';
import { PERMISSIONS } from '../config/permissions';
import { filterNavigationByPermissions, hasAnyPermission, hasPermission } from './rbac';

test('hasPermission and hasAnyPermission evaluate granted codes accurately', () => {
  const granted = [PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.CASES_REPORT];
  assert.equal(hasPermission(granted, PERMISSIONS.DASHBOARD_VIEW), true);
  assert.equal(hasPermission(granted, PERMISSIONS.AUDIT_VIEW), false);
  assert.equal(hasPermission(granted, undefined), true);

  assert.equal(hasAnyPermission(granted, [PERMISSIONS.CASES_VIEW, PERMISSIONS.CASES_REPORT]), true);
  assert.equal(hasAnyPermission(granted, [PERMISSIONS.ROLES_VIEW, PERMISSIONS.AUDIT_VIEW]), false);
});

test('filterNavigationByPermissions hides Pengaturan, AI Assistant, and admin Master Data from Siswa role', () => {
  const siswaPerms = [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.SCHOOL_VIEW,
    PERMISSIONS.STUDENTS_VIEW,
    PERMISSIONS.ASSESSMENTS_VIEW,
    PERMISSIONS.SERVICES_VIEW,
    PERMISSIONS.BK_PROBLEM_REPORTS_VIEW,
    PERMISSIONS.BK_PROBLEM_REPORTS_CREATE,
    PERMISSIONS.CASES_REPORT,
    PERMISSIONS.DEVELOPMENT_VIEW,
    PERMISSIONS.PROGRAMS_VIEW,
    PERMISSIONS.NOTIFICATIONS_VIEW,
  ];
  const filtered = filterNavigationByPermissions(NAVIGATION_ITEMS, siswaPerms);
  const ids = filtered.map((i) => i.id);

  assert.ok(ids.includes('dashboard'));
  assert.ok(ids.includes('kasus-bk'));
  assert.ok(ids.includes('master-data'));
  assert.ok(!ids.includes('layanan-bk'));
  assert.ok(!ids.includes('pengaturan'));
  assert.ok(!ids.includes('ai-assistant'));

  // Siswa hanya melihat Profil Sekolah dan data Siswa dirinya sendiri pada Master Data
  const masterData = filtered.find((i) => i.id === 'master-data');
  assert.deepEqual(
    masterData?.children?.map((c) => c.id),
    ['profil-sekolah', 'siswa']
  );

  // Siswa hanya melihat Laporan Masalah pada Kasus BK, bukan Kasus Aktif / Home Visit
  const kasus = filtered.find((i) => i.id === 'kasus-bk');
  assert.deepEqual(
    kasus?.children?.map((c) => c.id),
    ['laporan-masalah']
  );
});

test('filterNavigationByPermissions grants Pengaturan (Role & Audit Log) to Super Admin', () => {
  const allPerms = Object.values(PERMISSIONS);
  const filtered = filterNavigationByPermissions(NAVIGATION_ITEMS, allPerms);
  const pengaturan = filtered.find((i) => i.id === 'pengaturan');

  assert.ok(pengaturan);
  const childIds = pengaturan.children?.map((c) => c.id) ?? [];
  assert.ok(childIds.includes('role-permission'));
  assert.ok(childIds.includes('audit-log'));
});
