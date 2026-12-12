import { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Bell,
  Bot,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileBarChart2,
  GraduationCap,
  HeartHandshake,
  KeyRound,
  LayoutDashboard,
  LogOut,
  School,
  Settings,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useBranding } from '../../app/providers/ThemeBrandingProvider';
import { NAVIGATION_ITEMS, type NavIconKey } from '../../config/navigation';
import { filterNavigationByPermissions } from '../../utils/rbac';
import { SchoolLogo } from '../branding/SchoolLogo';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenChangePassword: () => void;
}

const ICON_MAP: Record<NavIconKey, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  school: School,
  assessment: ClipboardCheck,
  services: HeartHandshake,
  cases: ShieldAlert,
  development: GraduationCap,
  parents: Users,
  program: CalendarDays,
  reports: FileBarChart2,
  ai: Bot,
  notifications: Bell,
  settings: Settings,
};

export function Sidebar({
  mobileOpen,
  onCloseMobile,
  onOpenChangePassword,
}: SidebarProps) {
  const { user, permissions, logout } = useAuth();
  const { branding } = useBranding();
  const location = useLocation();

  const visibleNav = useMemo(
    () => filterNavigationByPermissions(NAVIGATION_ITEMS, permissions),
    [permissions]
  );

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    pengaturan: true,
    'master-data': false,
    'kasus-bk': false,
  });

  useEffect(() => {
    for (const item of visibleNav) {
      if (item.children?.some((child) => location.pathname === child.path)) {
        setExpandedGroups((prev) => ({ ...prev, [item.id]: true }));
      }
    }
  }, [location.pathname, visibleNav]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const toggleGroup = (id: string) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Institutional Branding Header */}
      <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <SchoolLogo size="sm" />
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold tracking-tight text-navy-900">
              {branding.app_name}
            </p>
            <p className="truncate text-xs text-slate-500">{branding.school_name}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Navigation Tree */}
      <nav
        aria-label="Navigasi utama BK SMART"
        className="flex-1 overflow-y-auto px-3 py-4"
      >
        <ul className="space-y-1">
          {visibleNav.map((item) => {
            const Icon = ICON_MAP[item.icon];
            const hasChildren = Boolean(item.children && item.children.length > 0);
            const isExpanded = Boolean(expandedGroups[item.id]);

            if (!hasChildren && item.path) {
              return (
                <li key={item.id}>
                  <NavLink
                    to={item.path}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      `flex min-h-10 items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                        isActive
                          ? 'bg-navy-50 font-semibold text-navy-900'
                          : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {!item.implemented && (
                      <span className="shrink-0 font-mono text-[11px] text-slate-400">
                        {item.milestone.replace('Milestone ', 'M')}
                      </span>
                    )}
                  </NavLink>
                </li>
              );
            }

            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleGroup(item.id)}
                  className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  )}
                </button>

                {isExpanded && item.children && (
                  <ul className="mt-1 space-y-0.5 pl-6">
                    {item.children.map((child) => (
                      <li key={child.id}>
                        <NavLink
                          to={child.path}
                          onClick={onCloseMobile}
                          className={({ isActive }) =>
                            `flex min-h-9 items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                              isActive
                                ? 'bg-navy-50 font-semibold text-navy-900'
                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            }`
                          }
                        >
                          <span className="truncate">{child.label}</span>
                          {!child.implemented && (
                            <span className="shrink-0 font-mono text-[11px] text-slate-400">
                              {child.milestone.replace('Milestone ', 'M')}
                            </span>
                          )}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Account Footer */}
      <div className="shrink-0 border-t border-slate-200 p-3">
        <div className="px-2 pb-2.5">
          <p className="truncate text-sm font-semibold text-slate-900">{user?.full_name}</p>
          <p className="truncate text-xs text-slate-500">
            {user?.role_name} · @{user?.username}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenChangePassword();
            }}
            className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            Ganti Sandi
          </button>
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              void logout();
            }}
            className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-red-700 whitespace-nowrap transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Keluar
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden w-[264px] shrink-0 border-r border-slate-200 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu Navigasi">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
