import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Plus } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { Modal } from '../../components/ui/Modal';
import { PERMISSIONS } from '../../config/permissions';
import { coreBkService } from '../../services/coreBkService';
import { ApiRequestError } from '../../types/api';
import {
  MONITORING_PROGRESS_LABELS,
  type BkCaseItem,
  type MonitoringItem,
  type MonitoringProgress,
} from '../../types/coreBk';

const PROGRESS_STYLES: Record<MonitoringProgress, string> = {
  BELUM_ADA_PERUBAHAN: 'text-slate-600',
  MULAI_BERKEMBANG: 'text-sky-700 font-medium',
  BERKEMBANG: 'text-navy-800 font-semibold',
  SIGNIFIKAN: 'text-emerald-700 font-semibold',
  PERLU_PENANGANAN_LANJUT: 'text-amber-700 font-semibold',
};

export function MonitoringPage() {
  const { can } = useAuth();
  const canCreate = can(PERMISSIONS.BK_MONITORING_CREATE);
  const canUpdate = can(PERMISSIONS.BK_MONITORING_UPDATE);

  const [items, setItems] = useState<MonitoringItem[]>([]);
  const [cases, setCases] = useState<BkCaseItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [progressFilter, setProgressFilter] = useState('');
  const [caseFilter, setCaseFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MonitoringItem | null>(null);
  const [caseId, setCaseId] = useState('');
  const [monitoringDate, setMonitoringDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [statusProgress, setStatusProgress] = useState<MonitoringProgress>('MULAI_BERKEMBANG');
  const [progressSummary, setProgressSummary] = useState('');
  const [observedChange, setObservedChange] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [nextMonitoringDate, setNextMonitoringDate] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadRefs = useCallback(async () => {
    try {
      if (can(PERMISSIONS.BK_CASES_VIEW)) {
        const res = await coreBkService.listCases({ page: 1, limit: 60 });
        setCases(res.items);
      }
    } catch {
      // Abaikan jika terbatas
    }
  }, [can]);

  const loadMonitoring = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await coreBkService.listMonitoring({
        page,
        limit: 15,
        status_progress: progressFilter,
        case_id: caseFilter ? Number.parseInt(caseFilter, 10) : undefined,
      });
      setItems(res.items);
      setTotalPages(res.pagination.total_pages);
      setTotal(res.pagination.total);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat daftar monitoring perkembangan.');
    } finally {
      setLoading(false);
    }
  }, [page, progressFilter, caseFilter]);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    void loadMonitoring();
  }, [loadMonitoring]);

  const openCreateModal = () => {
    setEditing(null);
    setCaseId(cases[0] ? String(cases[0].id) : '');
    setMonitoringDate(new Date().toISOString().slice(0, 10));
    setStatusProgress('MULAI_BERKEMBANG');
    setProgressSummary('');
    setObservedChange('');
    setRecommendation('');
    setNextMonitoringDate('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: MonitoringItem) => {
    setEditing(item);
    setCaseId(String(item.case_id));
    setMonitoringDate(item.monitoring_date);
    setStatusProgress(item.status_progress);
    setProgressSummary(item.progress_summary);
    setObservedChange(item.observed_change ?? '');
    setRecommendation(item.recommendation ?? '');
    setNextMonitoringDate(item.next_monitoring_date ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        case_id: Number.parseInt(caseId, 10),
        monitoring_date: monitoringDate,
        status_progress: statusProgress,
        progress_summary: progressSummary,
        observed_change: observedChange || null,
        recommendation: recommendation || null,
        next_monitoring_date: nextMonitoringDate || null,
      };
      if (editing) {
        await coreBkService.updateMonitoring(editing.id, payload);
      } else {
        await coreBkService.createMonitoring(payload);
      }
      setModalOpen(false);
      await loadMonitoring();
    } catch (err) {
      setFormError(err instanceof ApiRequestError ? err.message : 'Gagal menyimpan catatan monitoring.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Monitoring Perkembangan</h1>
          <p className="mt-1 text-sm text-slate-600">
            Catat evaluasi berkala atas perubahan perilaku, akademik, dan efektivitas penanganan kasus BK siswa.
          </p>
        </div>
        {canCreate && (
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Catat Monitoring
          </Button>
        )}
      </div>

      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select
            aria-label="Filter status perkembangan"
            value={progressFilter}
            onChange={(e) => {
              setProgressFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
          >
            <option value="">Semua Status Perkembangan</option>
            {Object.entries(MONITORING_PROGRESS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter berdasarkan kasus"
            value={caseFilter}
            onChange={(e) => {
              setCaseFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
          >
            <option value="">Semua Kasus</option>
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.case_number} — {c.student_name}
              </option>
            ))}
          </select>

          <div className="flex items-center justify-end">
            {(progressFilter || caseFilter) && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setProgressFilter('');
                  setCaseFilter('');
                  setPage(1);
                }}
              >
                Reset Filter
              </Button>
            )}
          </div>
        </div>
      </Card>

      {loading ? (
        <Card>
          <LoadingState label="Memuat catatan monitoring..." />
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={loadMonitoring} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Belum ada catatan monitoring"
            description="Tambahkan pemantauan berkala untuk memastikan tindak lanjut berjalan efektif."
          />
        </Card>
      ) : (
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">Tanggal &amp; Status</th>
                  <th className="px-4 py-3">Kasus &amp; Siswa</th>
                  <th className="px-4 py-3">Ringkasan Perkembangan</th>
                  <th className="px-4 py-3">Jadwal Berikutnya</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 align-top text-xs">
                      <p className="font-mono font-semibold text-slate-900">{item.monitoring_date}</p>
                      <p className={`mt-1 ${PROGRESS_STYLES[item.status_progress]}`}>
                        {MONITORING_PROGRESS_LABELS[item.status_progress]}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <Link
                        to={`/bk/kasus/${item.case_id}`}
                        className="font-mono text-xs font-semibold text-navy-800 hover:underline"
                      >
                        {item.case_number}
                      </Link>
                      <p className="mt-0.5 font-medium text-slate-900">{item.student_name}</p>
                      <p className="text-xs text-slate-500">
                        {item.class_name || '—'} · {item.case_title}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="text-slate-900">{item.progress_summary}</p>
                      {item.observed_change && (
                        <p className="mt-1 text-xs text-slate-600">Perubahan: {item.observed_change}</p>
                      )}
                      {item.recommendation && (
                        <p className="mt-0.5 text-xs text-navy-800">Rekomendasi: {item.recommendation}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-slate-700">
                      {item.next_monitoring_date ? (
                        <span className="inline-flex items-center gap-1 font-mono text-slate-800">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          {item.next_monitoring_date}
                        </span>
                      ) : (
                        <span className="text-slate-400">Tidak dijadwalkan</span>
                      )}
                      <p className="mt-0.5 text-slate-500">Oleh: {item.created_by_name}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      {canUpdate && (
                        <Button type="button" variant="secondary" size="sm" onClick={() => openEditModal(item)}>
                          Ubah
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span className="tabular-nums">Total {total} monitoring</span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Sebelumnya
              </Button>
              <span className="font-mono tabular-nums">
                {page} / {totalPages}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        size="lg"
        title={editing ? 'Ubah Catatan Monitoring' : 'Catat Monitoring Perkembangan'}
        description="Satu kasus dapat memiliki banyak catatan monitoring berkala sepanjang masa penanganan."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {formError}
            </div>
          )}

          {!editing && (
            <div className="space-y-1.5">
              <label htmlFor="mon-case" className="block text-sm font-medium text-slate-800">
                Kasus BK
              </label>
              <select
                id="mon-case"
                required
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">Pilih kasus...</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.case_number} — {c.student_name} ({c.title})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Tanggal Monitoring"
              type="date"
              required
              value={monitoringDate}
              onChange={(e) => setMonitoringDate(e.target.value)}
            />
            <div className="space-y-1.5">
              <label htmlFor="mon-status" className="block text-sm font-medium text-slate-800">
                Status Perkembangan
              </label>
              <select
                id="mon-status"
                value={statusProgress}
                onChange={(e) => setStatusProgress(e.target.value as MonitoringProgress)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {Object.entries(MONITORING_PROGRESS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Monitoring Berikutnya"
              type="date"
              value={nextMonitoringDate}
              onChange={(e) => setNextMonitoringDate(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="mon-summary" className="block text-sm font-medium text-slate-800">
              Ringkasan Perkembangan
            </label>
            <textarea
              id="mon-summary"
              required
              rows={3}
              value={progressSummary}
              onChange={(e) => setProgressSummary(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="mon-change" className="block text-sm font-medium text-slate-800">
                Perubahan Teramati (Opsional)
              </label>
              <textarea
                id="mon-change"
                rows={2}
                value={observedChange}
                onChange={(e) => setObservedChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="mon-rec" className="block text-sm font-medium text-slate-800">
                Rekomendasi Lanjutan (Opsional)
              </label>
              <textarea
                id="mon-rec"
                rows={2}
                value={recommendation}
                onChange={(e) => setRecommendation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Simpan Perubahan' : 'Simpan Monitoring'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
