import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  createJwt,
  generateRandomToken,
  hashPassword,
  hashToken,
  parseCookieHeader,
  safeCompareHex,
  verifyJwt,
  verifyPassword,
} from './authLogic';
import { computeBkDashboardAnalytics } from './coreBkLogic';
import { createCoreBkRouter } from './coreBkRouter';
import { createMasterDataRouter } from './masterDataRouter';
import {
  createInitialCoreBkData,
  createInitialMasterData,
  createInitialPreviewUsers,
  PREVIEW_BRANDING,
  PREVIEW_PERMISSIONS,
  PREVIEW_ROLES,
  type PreviewUser,
} from './previewData';

interface SessionRecord {
  id: number;
  user_id: number;
  refresh_token_hash: string;
  csrf_token_hash: string;
  ip_address: string;
  user_agent: string;
  expires_at: number;
  revoked_at: number | null;
}

interface AuditLogRecord {
  id: number;
  user_id: number | null;
  username: string | null;
  full_name: string | null;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  ip_address: string;
  created_at: string;
}

interface AuthUserPayload {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role_id: number;
  role_code: string;
  role_name: string;
}

interface AuthedRequest extends Request {
  authUser?: AuthUserPayload;
  authPermissions?: string[];
}

const COOKIE_NAME = 'bksmart_refresh';
const ACCESS_TTL_SEC = 900; // 15 menit
const REFRESH_TTL_SEC = 604800; // 7 hari
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export function createDevApiRouter(): express.Router {
  const router = express.Router();

  const envJwtSecret = process.env.JWT_SECRET?.trim() ?? '';
  const jwtSecret =
    envJwtSecret.length >= 32 ? envJwtSecret : crypto.randomBytes(32).toString('hex');

  const users: PreviewUser[] = createInitialPreviewUsers();
  const masterData = createInitialMasterData();
  const coreBk = createInitialCoreBkData();
  const sessions: SessionRecord[] = [];
  const auditLogs: AuditLogRecord[] = [];
  let nextSessionId = 1;
  let nextAuditId = 1;
  let previewBootstrapped = false;

  // Jika DEV_PREVIEW_PASSWORD dikonfigurasi di environment server, hash langsung di memori
  const envPreviewPassword = process.env.DEV_PREVIEW_PASSWORD?.trim() ?? '';
  if (envPreviewPassword.length >= 8) {
    const initialHash = hashPassword(envPreviewPassword);
    for (const user of users) {
      user.password_hash = initialHash;
    }
    previewBootstrapped = true;
  }

  function sendSuccess(res: Response, data: unknown, message = 'OK', status = 200): void {
    res.status(status).json({ success: true, message, data });
  }

  function sendError(
    res: Response,
    message: string,
    status = 400,
    errors: Record<string, string> = {}
  ): void {
    res.status(status).json({ success: false, message, errors });
  }

  function getClientIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
      return forwarded.split(',')[0].trim();
    }
    return req.socket.remoteAddress ?? '127.0.0.1';
  }

  function recordAudit(
    req: Request,
    action: string,
    user: PreviewUser | null = null,
    entityType: string | null = null,
    entityId: number | null = null
  ): void {
    auditLogs.unshift({
      id: nextAuditId++,
      user_id: user?.id ?? null,
      username: user?.username ?? null,
      full_name: user?.full_name ?? null,
      action,
      entity_type: entityType,
      entity_id: entityId,
      ip_address: getClientIp(req),
      created_at: new Date().toISOString(),
    });
    if (auditLogs.length > 500) {
      auditLogs.pop();
    }
  }

  function getRoleById(roleId: number) {
    return PREVIEW_ROLES.find((r) => r.id === roleId);
  }

  function toAuthUser(user: PreviewUser): AuthUserPayload {
    const role = getRoleById(user.role_id)!;
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      full_name: user.full_name,
      role_id: role.id,
      role_code: role.code,
      role_name: role.name,
    };
  }

  function isHttpsRequest(req: Request): boolean {
    const proto = req.headers['x-forwarded-proto'];
    return req.secure || proto === 'https';
  }

  function setRefreshCookie(req: Request, res: Response, token: string): void {
    const secure = isHttpsRequest(req);
    const parts = [
      `${COOKIE_NAME}=${encodeURIComponent(token)}`,
      `Max-Age=${REFRESH_TTL_SEC}`,
      'Path=/api/v1/auth',
      'HttpOnly',
      secure ? 'SameSite=None' : 'SameSite=Lax',
    ];
    if (secure) {
      parts.push('Secure', 'Partitioned');
    }
    res.setHeader('Set-Cookie', parts.join('; '));
  }

  function clearRefreshCookie(req: Request, res: Response): void {
    const secure = isHttpsRequest(req);
    const parts = [
      `${COOKIE_NAME}=`,
      'Max-Age=0',
      'Path=/api/v1/auth',
      'HttpOnly',
      secure ? 'SameSite=None' : 'SameSite=Lax',
    ];
    if (secure) {
      parts.push('Secure', 'Partitioned');
    }
    res.setHeader('Set-Cookie', parts.join('; '));
  }

  function issueTokens(req: Request, res: Response, user: PreviewUser) {
    const role = getRoleById(user.role_id)!;
    const accessToken = createJwt({ sub: user.id, role: role.code }, jwtSecret, ACCESS_TTL_SEC);
    const refreshToken = generateRandomToken(32);
    const csrfToken = generateRandomToken(24);

    sessions.push({
      id: nextSessionId++,
      user_id: user.id,
      refresh_token_hash: hashToken(refreshToken),
      csrf_token_hash: hashToken(csrfToken),
      ip_address: getClientIp(req),
      user_agent: String(req.headers['user-agent'] ?? '').slice(0, 255),
      expires_at: Date.now() + REFRESH_TTL_SEC * 1000,
      revoked_at: null,
    });

    setRefreshCookie(req, res, refreshToken);

    return {
      access_token: accessToken,
      csrf_token: csrfToken,
      token_type: 'Bearer',
      expires_in: ACCESS_TTL_SEC,
      user: toAuthUser(user),
      permissions: role.permissions,
    };
  }

  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      sendError(res, 'Sesi autentikasi tidak ditemukan. Silakan login kembali.', 401);
      return;
    }
    const token = authHeader.slice(7).trim();
    const claims = verifyJwt(token, jwtSecret);
    if (!claims) {
      sendError(res, 'Token tidak valid atau telah kedaluwarsa.', 401);
      return;
    }
    const user = users.find((u) => u.id === claims.sub && u.is_active);
    if (!user) {
      sendError(res, 'Akun tidak aktif atau tidak ditemukan.', 401);
      return;
    }
    const role = getRoleById(user.role_id);
    if (!role) {
      sendError(res, 'Role pengguna tidak valid.', 401);
      return;
    }
    req.authUser = toAuthUser(user);
    req.authPermissions = role.permissions;
    next();
  }

  function requirePermission(permissionCode: string) {
    return (req: AuthedRequest, res: Response, next: NextFunction): void => {
      if (!req.authUser || !req.authPermissions) {
        sendError(res, 'Autentikasi diperlukan.', 401);
        return;
      }
      if (!req.authPermissions.includes(permissionCode)) {
        sendError(res, 'Anda tidak memiliki izin untuk mengakses sumber daya ini.', 403, {
          required_permission: permissionCode,
        });
        return;
      }
      next();
    };
  }

  // ── Public Endpoints ────────────────────────────────────────────────────────
  router.get('/health', (_req, res) => {
    sendSuccess(
      res,
      {
        service: 'BK SMART API',
        status: 'ok',
        milestone: '03-core-bk',
        runtime: 'preview-dev-api',
      },
      'Layanan Preview Dev API aktif.'
    );
  });

  router.get('/branding', (_req, res) => {
    sendSuccess(res, PREVIEW_BRANDING, 'Branding sekolah berhasil dimuat.');
  });

  // Status aktivasi sandi awal khusus preview (tidak menggantikan arsitektur PHP)
  router.get('/auth/bootstrap-status', (_req, res) => {
    sendSuccess(
      res,
      {
        mode: 'preview',
        requires_bootstrap: !previewBootstrapped,
        preview_accounts: users.map((u) => {
          const role = getRoleById(u.role_id)!;
          return {
            username: u.username,
            role_code: role.code,
            role_name: role.name,
            full_name: u.full_name,
          };
        }),
      },
      'Status preview berhasil dimuat.'
    );
  });

  router.post('/auth/bootstrap', (req, res) => {
    if (previewBootstrapped) {
      sendError(res, 'Aktivasi sandi preview sudah dilakukan sebelumnya.', 409);
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirm_password === 'string' ? req.body.confirm_password : '';

    const errors: Record<string, string> = {};
    if (password.length < 8) {
      errors.password = 'Sandi awal minimal 8 karakter.';
    } else if (password.length > 128) {
      errors.password = 'Sandi awal maksimal 128 karakter.';
    }
    if (confirmPassword !== password) {
      errors.confirm_password = 'Konfirmasi sandi tidak cocok.';
    }
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data aktivasi tidak valid.', 422, errors);
      return;
    }

    const hashed = hashPassword(password);
    for (const user of users) {
      user.password_hash = hashed;
    }
    previewBootstrapped = true;
    recordAudit(req, 'auth.preview.bootstrap', users[0], 'system', null);

    sendSuccess(
      res,
      { initialized: true },
      'Sandi awal mode preview berhasil disimpan dengan hash scrypt. Silakan login.'
    );
  });

  // ── Authentication Endpoints (Contract 1:1 dengan PHP API) ─────────────────
  router.post('/auth/login', (req, res) => {
    if (!previewBootstrapped) {
      sendError(
        res,
        'Sandi awal mode preview belum diaktifkan. Silakan tetapkan sandi terlebih dahulu.',
        428
      );
      return;
    }

    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const errors: Record<string, string> = {};
    if (identifier.length < 3) {
      errors.identifier = 'Username atau email wajib diisi (minimal 3 karakter).';
    }
    if (password.length < 8) {
      errors.password = 'Password wajib diisi (minimal 8 karakter).';
    }
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data login tidak valid.', 422, errors);
      return;
    }

    const normalized = identifier.toLowerCase();
    const user = users.find(
      (u) =>
        u.is_active &&
        (u.username.toLowerCase() === normalized || u.email.toLowerCase() === normalized)
    );

    if (!user || !user.password_hash) {
      recordAudit(req, 'auth.login.failed', null, 'user', null);
      sendError(res, 'Username atau password salah.', 401);
      return;
    }

    if (user.locked_until !== null && user.locked_until > Date.now()) {
      recordAudit(req, 'auth.login.locked', user, 'user', user.id);
      sendError(
        res,
        'Akun sementara dikunci karena terlalu banyak percobaan gagal. Coba lagi nanti.',
        429
      );
      return;
    }

    if (!verifyPassword(password, user.password_hash)) {
      user.failed_login_attempts += 1;
      if (user.failed_login_attempts >= MAX_FAILED_ATTEMPTS) {
        user.locked_until = Date.now() + LOCKOUT_MS;
      }
      recordAudit(req, 'auth.login.failed', user, 'user', user.id);
      sendError(res, 'Username atau password salah.', 401);
      return;
    }

    user.failed_login_attempts = 0;
    user.locked_until = null;
    user.last_login_at = new Date().toISOString();

    const payload = issueTokens(req, res, user);
    recordAudit(req, 'auth.login.success', user, 'user', user.id);
    sendSuccess(res, payload, 'Login berhasil.');
  });

  router.post('/auth/refresh', (req, res) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const refreshToken = cookies[COOKIE_NAME];
    const csrfToken = String(req.headers['x-csrf-token'] ?? '');
    const requestedWith = String(req.headers['x-requested-with'] ?? '');

    if (!refreshToken || !csrfToken || requestedWith !== 'XMLHttpRequest') {
      clearRefreshCookie(req, res);
      sendError(res, 'Sesi refresh tidak valid.', 401);
      return;
    }

    const session = sessions.find((s) => s.refresh_token_hash === hashToken(refreshToken));
    if (!session) {
      clearRefreshCookie(req, res);
      sendError(res, 'Sesi tidak ditemukan.', 401);
      return;
    }

    if (session.revoked_at !== null) {
      for (const s of sessions) {
        if (s.user_id === session.user_id && s.revoked_at === null) {
          s.revoked_at = Date.now();
        }
      }
      const affectedUser = users.find((u) => u.id === session.user_id) ?? null;
      recordAudit(req, 'auth.refresh.reuse_detected', affectedUser, 'session', session.id);
      clearRefreshCookie(req, res);
      sendError(res, 'Sesi dicabut demi keamanan. Silakan login kembali.', 401);
      return;
    }

    if (session.expires_at <= Date.now()) {
      session.revoked_at = Date.now();
      clearRefreshCookie(req, res);
      sendError(res, 'Sesi telah kedaluwarsa.', 401);
      return;
    }

    if (!safeCompareHex(session.csrf_token_hash, hashToken(csrfToken))) {
      sendError(res, 'Validasi CSRF gagal.', 403);
      return;
    }

    const user = users.find((u) => u.id === session.user_id && u.is_active);
    if (!user) {
      session.revoked_at = Date.now();
      clearRefreshCookie(req, res);
      sendError(res, 'Akun tidak aktif.', 401);
      return;
    }

    session.revoked_at = Date.now();
    const payload = issueTokens(req, res, user);
    sendSuccess(res, payload, 'Token berhasil diperbarui.');
  });

  router.post('/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const refreshToken = cookies[COOKIE_NAME];
    if (refreshToken) {
      const session = sessions.find((s) => s.refresh_token_hash === hashToken(refreshToken));
      if (session && session.revoked_at === null) {
        session.revoked_at = Date.now();
      }
    }
    const user = users.find((u) => u.id === req.authUser?.id) ?? null;
    recordAudit(req, 'auth.logout', user, 'user', user?.id ?? null);
    clearRefreshCookie(req, res);
    sendSuccess(res, {}, 'Berhasil keluar dari sistem.');
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    sendSuccess(
      res,
      {
        user: req.authUser,
        permissions: req.authPermissions,
      },
      'Profil pengguna aktif.'
    );
  });

  router.post('/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
    const currentPassword =
      typeof req.body?.current_password === 'string' ? req.body.current_password : '';
    const newPassword = typeof req.body?.new_password === 'string' ? req.body.new_password : '';

    const errors: Record<string, string> = {};
    if (currentPassword.length < 8) {
      errors.current_password = 'Password saat ini minimal 8 karakter.';
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      errors.new_password = 'Password baru harus 8–128 karakter.';
    }
    if (Object.keys(errors).length > 0) {
      sendError(res, 'Data perubahan password tidak valid.', 422, errors);
      return;
    }

    const user = users.find((u) => u.id === req.authUser?.id);
    if (!user || !user.password_hash || !verifyPassword(currentPassword, user.password_hash)) {
      sendError(res, 'Password saat ini tidak sesuai.', 422, {
        current_password: 'Password saat ini tidak sesuai.',
      });
      return;
    }

    user.password_hash = hashPassword(newPassword);
    for (const s of sessions) {
      if (s.user_id === user.id && s.revoked_at === null) {
        s.revoked_at = Date.now();
      }
    }
    recordAudit(req, 'auth.password.changed', user, 'user', user.id);
    clearRefreshCookie(req, res);
    sendSuccess(res, {}, 'Password berhasil diperbarui. Silakan login kembali.');
  });

  // ── Protected Foundation Endpoints (Backend-Enforced RBAC) ──────────────────
  router.get(
    '/dashboard/summary',
    requireAuth,
    requirePermission('dashboard.view'),
    (req: AuthedRequest, res) => {
      const roleCode = req.authUser!.role_code;
      const roleName = req.authUser!.role_name;
      const userPermCount = req.authPermissions!.length;

      const activeStudentsCount = masterData.students.filter((s) => s.deleted_at === null && s.status === 'aktif').length;
      const activeTeachersCount = masterData.teachers.filter((t) => t.deleted_at === null && t.is_active).length;
      const activeClassesCount = masterData.classes.filter((c) => c.deleted_at === null && c.is_active).length;

      const todayIso = new Date().toISOString().slice(0, 10);
      const bkAnalytics = computeBkDashboardAnalytics(coreBk, masterData.students, masterData.classes, todayIso);
      const canSeeSchoolAnalytics = ['SUPER_ADMIN', 'ADMIN_SEKOLAH', 'KEPALA_SEKOLAH', 'GURU_BK'].includes(roleCode);

      let metrics: Array<{ key: string; label: string; value: number; note: string }>;
      if (roleCode === 'SUPER_ADMIN' || roleCode === 'ADMIN_SEKOLAH') {
        metrics = [
          { key: 'students', label: 'Siswa Aktif', value: activeStudentsCount, note: 'Single source of truth' },
          { key: 'active_cases', label: 'Kasus BK Aktif', value: bkAnalytics.summary.active_cases, note: `${bkAnalytics.summary.high_priority_cases} prioritas tinggi/darurat` },
          { key: 'teachers', label: 'Guru & Rombel', value: activeTeachersCount, note: `${activeClassesCount} kelas aktif` },
          { key: 'audit_logs', label: 'Catatan Audit', value: auditLogs.length, note: 'Jejak aktivitas sistem' },
        ];
      } else if (roleCode === 'GURU_BK' || roleCode === 'KEPALA_SEKOLAH') {
        metrics = [
          { key: 'active_cases', label: 'Kasus Aktif', value: bkAnalytics.summary.active_cases, note: `${bkAnalytics.summary.high_priority_cases} prioritas tinggi/darurat` },
          { key: 'counseling_sessions', label: 'Konseling Bulan Ini', value: bkAnalytics.summary.counseling_this_month, note: 'Individu & kelompok' },
          { key: 'services', label: 'Layanan BK Bulan Ini', value: bkAnalytics.summary.services_this_month, note: 'Bimbingan, mediasi, klasikal' },
          { key: 'follow_ups', label: 'Tindak Lanjut Aktif', value: bkAnalytics.summary.active_follow_ups, note: `${bkAnalytics.summary.overdue_follow_ups} terlambat` },
        ];
      } else {
        metrics = [
          { key: 'permissions_granted', label: 'Hak Akses Peran', value: userPermCount, note: 'Sesuai matriks RBAC' },
          { key: 'classes', label: 'Rombel Sekolah', value: activeClassesCount, note: `TA ${PREVIEW_BRANDING.active_academic_year}` },
          { key: 'open_reports', label: 'Laporan Terbuka', value: bkAnalytics.summary.open_reports, note: 'Alur pelaporan aktif' },
          { key: 'services', label: 'Layanan BK Bulan Ini', value: bkAnalytics.summary.services_this_month, note: 'Layanan BK non-rahasia' },
        ];
      }

      sendSuccess(
        res,
        {
          role_code: roleCode,
          role_name: roleName,
          milestone: '03-core-bk',
          metrics,
          bk_analytics: canSeeSchoolAnalytics ? bkAnalytics : null,
          roadmap: [
            { milestone: 'Milestone 01', title: 'Foundation, Auth, RBAC & Branding', status: 'active' },
            { milestone: 'Milestone 02', title: 'Master Data (Sekolah, TA, Guru, Siswa, Orang Tua, Kelas)', status: 'active' },
            { milestone: 'Milestone 03', title: 'Core BK (Laporan, Kasus, Konseling, Layanan, Monitoring)', status: 'active' },
            { milestone: 'Milestone 04', title: 'Asesmen & Pengembangan Siswa', status: 'planned' },
          ],
        },
        'Ringkasan dashboard berhasil dimuat.'
      );
    }
  );

  router.get(
    '/roles',
    requireAuth,
    requirePermission('roles.view'),
    (_req, res) => {
      sendSuccess(
        res,
        {
          roles: PREVIEW_ROLES.map((r) => ({
            id: r.id,
            code: r.code,
            name: r.name,
            description: r.description,
            is_system: r.is_system,
            permission_count: r.permissions.length,
            permissions: r.permissions,
          })),
        },
        'Daftar role berhasil dimuat.'
      );
    }
  );

  router.get(
    '/permissions',
    requireAuth,
    requirePermission('roles.view'),
    (_req, res) => {
      sendSuccess(
        res,
        { permissions: PREVIEW_PERMISSIONS },
        'Daftar permission berhasil dimuat.'
      );
    }
  );

  router.get(
    '/audit-logs',
    requireAuth,
    requirePermission('audit.view'),
    (req, res) => {
      const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
      const limit = Math.min(50, Math.max(5, Number.parseInt(String(req.query.limit ?? '15'), 10) || 15));
      const actionFilter = String(req.query.action ?? '').trim().toLowerCase();

      const filtered = actionFilter
        ? auditLogs.filter((item) => item.action.toLowerCase().includes(actionFilter))
        : auditLogs;

      const total = filtered.length;
      const start = (page - 1) * limit;
      const items = filtered.slice(start, start + limit);

      sendSuccess(
        res,
        {
          items,
          pagination: {
            page,
            limit,
            total,
            total_pages: Math.max(1, Math.ceil(total / limit)),
          },
        },
        'Daftar audit log berhasil dimuat.'
      );
    }
  );

  // ── Milestone 02: Master Data Endpoints (Contract 1:1 dengan PHP REST API) ──
  router.use(
    createMasterDataRouter({
      state: masterData,
      users,
      requireAuth,
      requirePermission,
      sendSuccess,
      sendError,
      recordAudit,
      getStudentBkSummary: (studentId: number, currentClassId: number | null, permissions: string[]) => {
        const studentCases = coreBk.cases.filter((c) => c.deleted_at === null && c.student_id === studentId);
        const activeCases = studentCases.filter(
          (c) => c.status !== 'RESOLVED' && c.status !== 'REFERRED' && c.status !== 'CLOSED'
        ).length;
        const canSeeCounseling = permissions.includes('bk.counseling.view');
        const counselingCount = canSeeCounseling
          ? coreBk.counselingSessions.filter(
              (cs) =>
                cs.deleted_at === null &&
                (cs.student_id === studentId ||
                  coreBk.counselingParticipants.some(
                    (p) => p.counseling_session_id === cs.id && p.student_id === studentId
                  ))
            ).length
          : null;
        const serviceCount = coreBk.services.filter(
          (sv) =>
            sv.deleted_at === null &&
            ((currentClassId !== null && sv.class_id === currentClassId) ||
              coreBk.serviceParticipants.some((p) => p.service_id === sv.id && p.student_id === studentId))
        ).length;
        return {
          total_cases: studentCases.length,
          active_cases: activeCases,
          counseling_count: counselingCount,
          service_count: serviceCount,
        };
      },
    })
  );

  // ── Milestone 03: Core BK Endpoints (Contract 1:1 dengan PHP REST API) ──────
  router.use(
    createCoreBkRouter({
      coreBk,
      masterData,
      users,
      requireAuth,
      requirePermission,
      sendSuccess,
      sendError,
      recordAudit,
    })
  );

  // Fallback 404 JSON untuk rute /api/v1/* yang tidak ditemukan
  router.use((_req, res) => {
    sendError(res, 'Endpoint tidak ditemukan.', 404);
  });

  return router;
}
