import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { Pagination } from '../../components/ui/Pagination';
import { foundationService } from '../../services/foundationService';
import { ApiRequestError, type PaginationMeta } from '../../types/api';
import type { AuditLogItem } from '../../types/auth';
import { formatActionLabel, formatDateTimeId } from '../../utils/formatters';

const ACTION_FILTERS = [
  { value: '', label: 'Semua Aktivitas' },
  { value: 'auth.login.success', label: 'Login Berhasil' },
  { value: 'auth.login.failed', label: 'Login Gagal' },
  { value: 'auth.logout', label: 'Logout' },
  { value: 'auth.password.changed', label: 'Perubahan Sandi' },
];

export function AuditLogPage() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 15,
    total: 0,
    total_pages: 1,
  });
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async (page: number, action: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await foundationService.getAuditLogs({ page, limit: 15, action });
      setItems(data.items);
      setPagination(data.pagination);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message);
      } else {
        setError('Gagal memuat data audit log.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs(1, actionFilter);
  }, [actionFilter, loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">Audit Log Keamanan</h2>
          <p className="mt-1 text-sm text-slate-600">
            Catatan aktivitas autentikasi dan akses data sensitif BK (bersifat append-only).
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => void loadLogs(pagination.page, actionFilter)}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Segarkan
        </Button>
      </div>

      <Card
        title="Riwayat Aktivitas"
        noPadding
        action={
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {ACTION_FILTERS.map((filter) => (
              <button
                key={filter.value || 'all'}
                type="button"
                onClick={() => setActionFilter(filter.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  actionFilter === filter.value
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        }
      >
        {loading ? (
          <div className="p-6">
            <LoadingState label="Memuat catatan audit..." rows={5} />
          </div>
        ) : error ? (
          <div className="p-6">
            <ErrorState message={error} onRetry={() => void loadLogs(pagination.page, actionFilter)} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="Belum ada catatan audit"
            description="Aktivitas login, logout, dan perubahan keamanan akan tercatat otomatis di sini."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-6 py-3">Waktu</th>
                    <th className="px-4 py-3">Pengguna</th>
                    <th className="px-4 py-3">Aktivitas</th>
                    <th className="px-4 py-3">Kode Aksi</th>
                    <th className="px-6 py-3 text-right">Alamat IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateTimeId(item.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {item.full_name ?? 'Anonim / Tidak Dikenal'}
                        </p>
                        <p className="font-mono text-xs text-slate-500">
                          {item.username ? `@${item.username}` : '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-slate-800">
                        {formatActionLabel(item.action)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        {item.action}
                      </td>
                      <td className="px-6 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {item.ip_address ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={pagination.page}
              totalPages={pagination.total_pages}
              total={pagination.total}
              onPageChange={(nextPage) => void loadLogs(nextPage, actionFilter)}
            />
          </>
        )}
      </Card>
    </div>
  );
}
