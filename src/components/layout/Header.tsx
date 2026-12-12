import { LogOut, Menu } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useBranding } from '../../app/providers/ThemeBrandingProvider';

interface HeaderProps {
  title: string;
  section?: string;
  onOpenMobileMenu: () => void;
}

export function Header({ title, section, onOpenMobileMenu }: HeaderProps) {
  const { user, logout } = useAuth();
  const { branding } = useBranding();

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
      {/* Zone 1: Menu toggle (mobile) + Breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden font-medium text-slate-500 sm:inline whitespace-nowrap">
            {branding.app_name}
          </span>
          {section && (
            <>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="hidden truncate text-slate-500 md:inline">{section}</span>
            </>
          )}
          <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="truncate font-display text-base font-semibold text-slate-900">
            {title}
          </h1>
        </div>
      </div>

      {/* Zone 2: Account summary + Sign out action */}
      <div className="flex shrink-0 items-center gap-4">
        <div className="hidden text-right sm:block">
          <p className="text-sm font-medium leading-tight text-slate-900 whitespace-nowrap">
            {user?.full_name}
          </p>
          <p className="text-xs text-slate-500 whitespace-nowrap">{user?.role_name}</p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Keluar
        </button>
      </div>
    </header>
  );
}
