import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useBranding } from '../../app/providers/ThemeBrandingProvider';
import { SchoolLogo } from '../../components/branding/SchoolLogo';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ENV } from '../../config/env';
import { authService } from '../../services/authService';
import { ApiRequestError } from '../../types/api';
import type { PreviewBootstrapStatus } from '../../types/auth';

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { branding } = useBranding();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Preview first-run bootstrap state (only when VITE_APP_MODE === 'preview')
  const [bootstrapStatus, setBootstrapStatus] = useState<PreviewBootstrapStatus | null>(null);
  const [bootstrapPassword, setBootstrapPassword] = useState('');
  const [bootstrapConfirm, setBootstrapConfirm] = useState('');
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [bootstrapMessage, setBootstrapMessage] = useState<string | null>(null);
  const [bootstrapping, setBootstrapping] = useState(false);

  const redirectTo =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/dashboard';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTo]);

  useEffect(() => {
    if (ENV.appMode !== 'preview') return;
    let mounted = true;
    authService.getPreviewBootstrapStatus().then((status) => {
      if (mounted && status) {
        setBootstrapStatus(status);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleBootstrapSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBootstrapError(null);
    setBootstrapMessage(null);

    if (bootstrapPassword.length < 8) {
      setBootstrapError('Sandi awal preview minimal 8 karakter.');
      return;
    }
    if (bootstrapPassword !== bootstrapConfirm) {
      setBootstrapError('Konfirmasi sandi tidak cocok.');
      return;
    }

    setBootstrapping(true);
    try {
      const msg = await authService.bootstrapPreviewPassword(bootstrapPassword, bootstrapConfirm);
      setBootstrapMessage(msg);
      setBootstrapPassword('');
      setBootstrapConfirm('');
      const refreshed = await authService.getPreviewBootstrapStatus();
      if (refreshed) {
        setBootstrapStatus(refreshed);
      } else {
        setBootstrapStatus((prev) => (prev ? { ...prev, requires_bootstrap: false } : null));
      }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setBootstrapError(err.message);
      } else {
        setBootstrapError('Gagal menyimpan sandi awal preview.');
      }
    } finally {
      setBootstrapping(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    const nextErrors: Record<string, string> = {};
    if (identifier.trim().length < 3) {
      nextErrors.identifier = 'Masukkan username atau email yang valid (minimal 3 karakter).';
    }
    if (password.length < 8) {
      nextErrors.password = 'Masukkan password minimal 8 karakter.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setErrorMessage(err.message);
        if (err.errors && Object.keys(err.errors).length > 0) {
          setFieldErrors(err.errors);
        }
      } else {
        setErrorMessage('Terjadi kesalahan saat menghubungi layanan autentikasi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const requiresPreviewBootstrap = Boolean(
    ENV.appMode === 'preview' && bootstrapStatus?.requires_bootstrap
  );

  return (
    <AuthLayout>
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-3.5 border-b border-slate-200 pb-5">
          <SchoolLogo size="md" />
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-slate-900">{branding.app_name}</h2>
            <p className="truncate text-xs text-slate-600">{branding.school_name}</p>
          </div>
        </div>

        {requiresPreviewBootstrap ? (
          <div className="mt-6 space-y-5">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Aktivasi Sandi Awal (Mode Preview)
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Untuk menjaga keamanan tanpa sandi bawaan di dalam kode, tetapkan sandi uji satu
                kali untuk 8 akun peran preview (akan di-hash dengan <span className="font-mono text-xs">scrypt</span> di
                server lokal).
              </p>
            </div>

            {bootstrapError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {bootstrapError}
              </div>
            )}

            <form onSubmit={handleBootstrapSubmit} className="space-y-4">
              <Input
                label="Tetapkan Sandi Preview"
                id="bootstrap-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Minimal 8 karakter"
                value={bootstrapPassword}
                onChange={(e) => setBootstrapPassword(e.target.value)}
              />
              <Input
                label="Konfirmasi Sandi Preview"
                id="bootstrap-confirm"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Ulangi sandi di atas"
                value={bootstrapConfirm}
                onChange={(e) => setBootstrapConfirm(e.target.value)}
              />
              <Button type="submit" size="lg" loading={bootstrapping} className="w-full">
                Aktifkan &amp; Lanjutkan ke Login
              </Button>
            </form>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <div>
              <h3 className="font-display text-xl font-semibold text-slate-900">
                Masuk ke Sistem
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Gunakan akun resmi sekolah untuk mengakses layanan Bimbingan &amp; Konseling.
              </p>
            </div>

            {bootstrapMessage && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
              >
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>{bootstrapMessage}</span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
              <Input
                label="Username atau Email"
                id="login-identifier"
                type="text"
                autoComplete="username"
                placeholder="Contoh: gurubk"
                value={identifier}
                error={fieldErrors.identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />

              <Input
                label="Password"
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan password Anda"
                value={password}
                error={fieldErrors.password}
                onChange={(e) => setPassword(e.target.value)}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                }
              />

              <Button type="submit" size="lg" loading={submitting} className="w-full">
                Masuk
              </Button>
            </form>

            {ENV.appMode === 'preview' && bootstrapStatus?.preview_accounts && (
              <div className="border-t border-slate-200 pt-5">
                <p className="text-xs font-semibold text-slate-700">
                  Akun Uji Peran (Mode Preview — klik untuk mengisi username)
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  {bootstrapStatus.preview_accounts.map((acc) => (
                    <button
                      key={acc.username}
                      type="button"
                      onClick={() => {
                        setIdentifier(acc.username);
                        setErrorMessage(null);
                      }}
                      className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800 ${
                        identifier === acc.username
                          ? 'border-navy-800 bg-navy-50 text-navy-900'
                          : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-xs font-semibold leading-tight">{acc.role_name}</span>
                      <span className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {acc.username}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
