import { useState, type FormEvent } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { NAVIGATION_ITEMS } from '../../config/navigation';
import { authService } from '../../services/authService';
import { ApiRequestError } from '../../types/api';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

function resolveRouteHeader(pathname: string): { title: string; section?: string } {
  if (pathname === '/dashboard') {
    return { title: 'Dashboard' };
  }
  if (/^\/master-data\/siswa\/\d+$/.test(pathname)) {
    return { title: 'Profil Siswa', section: 'Master Data' };
  }
  if (/^\/bk\/kasus\/\d+$/.test(pathname)) {
    return { title: 'Detail Kasus BK', section: 'Kasus BK' };
  }
  for (const item of NAVIGATION_ITEMS) {
    if (item.path === pathname) {
      return { title: item.label };
    }
    if (item.children) {
      for (const child of item.children) {
        if (child.path === pathname) {
          return { title: child.label, section: item.label };
        }
      }
    }
  }
  return { title: 'BK SMART' };
}

export function AppShell() {
  const location = useLocation();
  const { logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSubmitting, setPwSubmitting] = useState(false);

  const headerInfo = resolveRouteHeader(location.pathname);

  const handleClosePasswordModal = () => {
    setPasswordModalOpen(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPwError(null);
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPwError(null);

    if (newPassword.length < 8) {
      setPwError('Password baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Konfirmasi password baru tidak cocok.');
      return;
    }

    setPwSubmitting(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      handleClosePasswordModal();
      await logout();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setPwError(err.message);
      } else {
        setPwError('Gagal memperbarui password.');
      }
    } finally {
      setPwSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenChangePassword={() => setPasswordModalOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={headerInfo.title}
          section={headerInfo.section}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      <Modal
        open={passwordModalOpen}
        title="Ganti Sandi Akun"
        description="Setelah sandi diperbarui, seluruh sesi aktif akan dicabut dan Anda perlu login kembali."
        onClose={handleClosePasswordModal}
      >
        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          {pwError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {pwError}
            </div>
          )}

          <Input
            label="Sandi Saat Ini"
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
          <Input
            label="Sandi Baru"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            helperText="Minimal 8 karakter."
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Input
            label="Konfirmasi Sandi Baru"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={handleClosePasswordModal}>
              Batal
            </Button>
            <Button type="submit" loading={pwSubmitting}>
              Simpan Sandi
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
