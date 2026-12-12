import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useBranding } from '../../app/providers/ThemeBrandingProvider';
import { SchoolLogo } from '../../components/branding/SchoolLogo';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PERMISSIONS } from '../../config/permissions';
import { foundationService } from '../../services/foundationService';
import { ApiRequestError } from '../../types/api';
import type { DashboardSummary } from '../../types/auth';
import { CASE_STATUS_LABELS, type CaseStatus } from '../../types/coreBk';

interface BarRow {
  label: string;
  value: number;
}

function HorizontalBarList({
  rows,
  emptyLabel,
  barColorClass = 'fill-navy-800',
}: {
  rows: BarRow[];
  emptyLabel: string;
  barColorClass?: string;
}) {
  if (rows.length === 0) {
    return <p className="py-6 text-center text-xs text-slate-500">{emptyLabel}</p>;
  }
  const maxVal = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const widthPct = Math.max(4, Math.round((row.value / maxVal) * 100));
        return (
          <div key={row.label} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-700">{row.label}</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">{row.value}</span>
            </div>
            <svg
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
              role="img"
              aria-label={`${row.label}: ${row.value}`}
            >
              <rect x="0" y="0" width={widthPct} height="6" rx="3" className={barColorClass} />
            </svg>
          </div>
        );
      })}
    </div>
  );
}

function MonthlyTrendChart({ rows }: { rows: BarRow[] }) {
  if (rows.length === 0) {
    return <p className="py-6 text-center text-xs text-slate-500">Belum ada data tren bulanan.</p>;
  }
  const maxVal = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
      {rows.map((row) => {
        const heightPct = Math.max(12, Math.round((row.value / maxVal) * 80));
        const yPos = 100 - heightPct;
        return (
          <div key={row.label} className="flex flex-col items-center gap-1.5">
            <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
              {row.value}
            </span>
            <svg
              viewBox="0 0 32 100"
              className="h-24 w-8"
              role="img"
              aria-label={`Bulan ${row.label}: ${row.value} kasus`}
            >
              <rect x="4" y="0" width="24" height="100" rx="4" className="fill-slate-100" />
              <rect x="4" y={yPos} width="24" height={heightPct} rx="4" className="fill-navy-800" />
            </svg>
            <span className="font-mono text-[11px] text-slate-600">{row.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function DashboardPage() {
  const { user, permissions, can } = useAuth();
  const { branding } = useBranding();
  const navigate = useNavigate();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await foundationService.getDashboardSummary();
      setSummary(data);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message);
      } else {
        setError('Gagal memuat ringkasan dashboard.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const bkAnalytics = summary?.bk_analytics ?? null;

  return (
    <div className="space-y-6">
      {/* Institutional Greeting Header */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <SchoolLogo size="lg" />
            <div>
              <p className="text-xs font-medium text-slate-500">
                {branding.school_name} · {branding.app_subtitle}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
                Selamat datang, {user?.full_name}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Peran aktif: <span className="font-semibold text-slate-800">{user?.role_name}</span>
                <span className="mx-2 text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="tabular-nums">{permissions.length} hak akses terverifikasi</span>
              </p>
            </div>
          </div>

          <Button type="button" variant="secondary" size="sm" onClick={() => void loadSummary()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Muat Ulang
          </Button>
        </div>
      </section>

      {/* Role-Specific Metric Strip */}
      {loading ? (
        <Card>
          <LoadingState label="Memuat ringkasan dashboard sesuai peran..." rows={3} />
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadSummary()} />
      ) : summary ? (
        <>
          <section aria-label="Ringkasan indikator peran" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {summary.metrics.map((metric) => (
              <div
                key={metric.key}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <p className="text-xs font-medium text-slate-500">{metric.label}</p>
                <p className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {metric.value}
                </p>
                <p className="mt-1.5 text-xs text-slate-500">{metric.note}</p>
              </div>
            ))}
          </section>

          {/* Core BK Operational Indicators & Aggregate Charts (Zero Sensitive Note Content) */}
          {bkAnalytics && (
            <section aria-label="Statistik agregat Core BK" className="space-y-6">
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
                  <p className="text-xs font-medium text-slate-500">Kasus Baru</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {bkAnalytics.summary.new_cases}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
                  <p className="text-xs font-medium text-slate-500">Laporan Terbuka</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-navy-800 tabular-nums">
                    {bkAnalytics.summary.open_reports}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
                  <p className="text-xs font-medium text-slate-500">Layanan Bulan Ini</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {bkAnalytics.summary.services_this_month}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
                  <p className="text-xs font-medium text-slate-500">Tindak Lanjut Terlambat</p>
                  <p
                    className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                      bkAnalytics.summary.overdue_follow_ups > 0 ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {bkAnalytics.summary.overdue_follow_ups}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
                  <p className="text-xs font-medium text-slate-500">Monitoring Jatuh Tempo</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                    {bkAnalytics.summary.due_monitorings}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
                  <p className="text-xs font-medium text-slate-500">Kasus Selesai</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                    {bkAnalytics.summary.resolved_cases}
                  </p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card
                  title="Kasus per Kategori Masalah"
                  description="Distribusi agregat seluruh kasus BK berdasarkan kategori masalah."
                >
                  <HorizontalBarList
                    rows={bkAnalytics.by_category}
                    emptyLabel="Belum ada kasus tercatat pada kategori masalah."
                  />
                </Card>

                <Card
                  title="Kasus per Status Penanganan"
                  description="Sebaran tahapan penanganan kasus BK aktif hingga selesai/rujukan."
                >
                  <HorizontalBarList
                    rows={bkAnalytics.by_status.map((item) => ({
                      label: CASE_STATUS_LABELS[item.label as CaseStatus] ?? item.label,
                      value: item.value,
                    }))}
                    emptyLabel="Belum ada data status kasus."
                    barColorClass="fill-sky-700"
                  />
                </Card>

                <Card
                  title="Kasus per Tingkat / Kelas"
                  description="Agregat sebaran kasus per jenjang kelas tanpa menampilkan identitas sensitif."
                >
                  <HorizontalBarList
                    rows={bkAnalytics.by_grade}
                    emptyLabel="Belum ada data sebaran tingkat kelas."
                    barColorClass="fill-slate-700"
                  />
                </Card>

                <Card
                  title="Tren Kasus per Bulan"
                  description="Jumlah pembukaan kasus BK per bulan (agregat non-rahasia)."
                >
                  <MonthlyTrendChart rows={bkAnalytics.monthly_trend} />
                </Card>
              </div>
            </section>
          )}

          {/* Two-column Roadmap Status & Quick Access */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card
              className="lg:col-span-7"
              title="Tahapan Pengembangan Sistem"
              description="Pengembangan BK SMART dilakukan bertahap dan tervalidasi per milestone."
              noPadding
            >
              <div className="divide-y divide-slate-200">
                {summary.roadmap.map((item) => (
                  <div
                    key={item.milestone}
                    className="flex flex-wrap items-center justify-between gap-2 px-6 py-4"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-medium text-slate-500">
                        {item.milestone}
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-slate-900">{item.title}</p>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        item.status === 'active' ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {item.status === 'active' ? 'Aktif' : 'Terjadwal'}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            <Card
              className="lg:col-span-5"
              title="Akses Cepat & Identitas Sistem"
              description="Pintasan modul aktif sesuai kewenangan peran Anda."
              noPadding
            >
              <div className="divide-y divide-slate-200">
                {can(PERMISSIONS.BK_CASES_VIEW) && (
                  <button
                    type="button"
                    onClick={() => navigate('/bk/kasus-aktif')}
                    className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy-800"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Kasus BK Aktif</p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Pantau penanganan kasus, tindak lanjut, dan monitoring berkala
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  </button>
                )}

                {can(PERMISSIONS.BK_PROBLEM_REPORTS_VIEW) && (
                  <button
                    type="button"
                    onClick={() => navigate('/bk/laporan-masalah')}
                    className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy-800"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Laporan Masalah Siswa</p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Catat laporan masuk atau tinjau untuk dikonversi menjadi kasus BK
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  </button>
                )}

                {can(PERMISSIONS.ROLES_VIEW) && (
                  <button
                    type="button"
                    onClick={() => navigate('/pengaturan/role-permission')}
                    className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy-800"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Matriks Role &amp; Permission
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Lihat daftar 8 role dan izin akses per modul
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  </button>
                )}

                {can(PERMISSIONS.AUDIT_VIEW) && (
                  <button
                    type="button"
                    onClick={() => navigate('/pengaturan/audit-log')}
                    className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy-800"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Audit Log Keamanan</p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Pantau aktivitas login, kasus BK, dan perubahan data sensitif
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  </button>
                )}

                <div className="px-6 py-4">
                  <p className="text-xs font-semibold text-slate-800">
                    Cakupan Akses Peran ({user?.role_name})
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Akun Anda memiliki{' '}
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {permissions.length}
                    </span>{' '}
                    izin aktif yang divalidasi di sisi server API. Navigasi di sebelah kiri otomatis
                    menyesuaikan kewenangan peran Anda.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}

