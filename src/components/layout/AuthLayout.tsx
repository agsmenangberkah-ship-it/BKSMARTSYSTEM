import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { useBranding } from '../../app/providers/ThemeBrandingProvider';
import { SchoolLogo } from '../branding/SchoolLogo';

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const { branding } = useBranding();

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-12">
      {/* Left Institutional Panel */}
      <section className="flex flex-col justify-between bg-navy-800 px-8 py-10 text-white lg:col-span-5 lg:px-12 lg:py-14">
        <div className="flex items-center gap-4">
          <div className="rounded-xl bg-white p-1.5">
            <SchoolLogo size="md" />
          </div>
          <div>
            <p className="font-display text-lg font-bold tracking-tight">{branding.app_name}</p>
            <p className="text-xs text-slate-200">{branding.school_name}</p>
          </div>
        </div>

        <div className="my-10 space-y-5 lg:my-0">
          <p className="text-sm font-medium text-slate-200">{branding.app_subtitle}</p>
          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white lg:text-4xl">
            Manajemen Kasus &amp; Perkembangan Siswa Terpadu
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-slate-200">
            Platform resmi layanan Bimbingan &amp; Konseling untuk mendukung pendampingan siswa,
            kolaborasi Guru BK, Wali Kelas, Orang Tua, dan pimpinan sekolah secara aman serta
            terdokumentasi.
          </p>

          <dl className="grid grid-cols-2 gap-6 border-t border-white/15 pt-6 text-sm">
            <div>
              <dt className="text-xs text-slate-300">Akses Berbasis Peran</dt>
              <dd className="mt-1 font-display text-base font-semibold text-white tabular-nums">
                8 Role Terstruktur
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-300">Keamanan Data BK</dt>
              <dd className="mt-1 font-display text-base font-semibold text-white">
                RBAC &amp; Audit Log
              </dd>
            </div>
          </dl>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-6 text-xs text-slate-300">
          <span>{branding.school_name}</span>
          <a
            href={branding.website}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-slate-100 underline-offset-4 hover:underline"
          >
            Website Sekolah
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </footer>
      </section>

      {/* Right Authentication Form Area */}
      <main className="flex items-center justify-center px-6 py-10 sm:px-10 lg:col-span-7">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
