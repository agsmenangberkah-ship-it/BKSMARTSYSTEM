import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { NAVIGATION_ITEMS } from '../../config/navigation';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ForbiddenPage } from '../errors/ForbiddenPage';

interface ResolvedModule {
  label: string;
  groupLabel: string;
  milestone: string;
  permission?: string;
}

export function MilestoneModulePage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { can } = useAuth();

  const resolved = useMemo<ResolvedModule | null>(() => {
    const targetPath = `/modul/${slug ?? ''}`;
    for (const group of NAVIGATION_ITEMS) {
      if (group.path === targetPath) {
        return {
          label: group.label,
          groupLabel: group.label,
          milestone: group.milestone,
          permission: group.permission,
        };
      }
      if (group.children) {
        for (const child of group.children) {
          if (child.path === targetPath) {
            return {
              label: child.label,
              groupLabel: group.label,
              milestone: child.milestone,
              permission: child.permission,
            };
          }
        }
      }
    }
    return null;
  }, [slug]);

  if (!resolved) {
    return (
      <Card>
        <div className="py-10 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Modul tidak dikenali
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Rute modul yang diminta tidak terdaftar dalam struktur navigasi BK SMART.
          </p>
          <div className="mt-5">
            <Button type="button" onClick={() => navigate('/dashboard')}>
              Kembali ke Dashboard
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  if (resolved.permission && !can(resolved.permission)) {
    return <ForbiddenPage requiredPermission={resolved.permission} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {resolved.groupLabel} · {resolved.milestone}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
            {resolved.label}
          </h2>
        </div>
        <Button type="button" variant="secondary" onClick={() => navigate('/dashboard')}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Dashboard
        </Button>
      </div>

      <Card>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-navy-800">
            <Layers className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Terjadwal pada {resolved.milestone}
            </h3>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
              Saat ini sistem berada pada tahap <strong>Milestone 01 — Foundation</strong>. Struktur
              rute, otorisasi peran (izin{' '}
              <span className="font-mono text-xs text-slate-800">
                {resolved.permission ?? 'terverifikasi'}
              </span>
              ), dan tata letak navigasi untuk modul <strong>{resolved.label}</strong> telah
              disiapkan agar implementasi pada {resolved.milestone} dapat berlangsung modular tanpa
              mengubah fondasi aplikasi.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
