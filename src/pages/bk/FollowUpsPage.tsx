import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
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
  FOLLOW_UP_STATUS_LABELS,
  type BkCaseItem,
  type FollowUpItem,
  type FollowUpSource,
  type FollowUpStatus,
} from '../../types/coreBk';

const SOURCE_LABELS: Record<FollowUpSource, string> = {
  CASE: 'Kasus BK',
  COUNSELING: 'Konseling',
  SERVICE: 'Layanan BK',
};

export function FollowUpsPage() {
  const { can } = useAuth();
  const canCreate = can(PERMISSIONS.BK_FOLLOW_UPS_CREATE);
  const canUpdate = can(PERMISSIONS.BK_FOLLOW_UPS_UPDATE);

  const [items, setItems] = useState<FollowUpItem[]>([]);
  const [cases, setCases] = useState<BkCaseItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [dueBefore, setDueBefore] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [caseId, setCaseId] = useState('');
  const [sourceType, setSourceType] = useState<FollowUpSource>('CASE');
  const [actionPlan, setActionPlan] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().slice(0, 10);
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editTarget, setEditTarget] = useState<FollowUpItem | null>(null);
  const [editStatus, setEditStatus] = useState<FollowUpStatus>('IN_PROGRESS');
  const [editNotes, setEditNotes] = useState('');

  const loadRefs = useCallback(async () => {
    try {
      if (can(PERMISSIONS.BK_CASES_VIEW)) {
        const res = await coreBkService.listCases({ page: 1, limit: 50, active_only: 1 });
        setCases(res.items);
      }
    } catch {
      // Abaikan jika referensi terbatas
    }
  }, [can]);

  const loadFollowUps = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await coreBkService.listFollowUps({
        page,
        limit: 15,
        status: statusFilter,
        due_before: dueBefore,
      });
      setItems(res.items);
      setTotalPages(res.pagination.total_pages);
      setTotal(res.pagination.total);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat daftar tindak lanjut.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, dueBefore]);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    void loadFollowUps();
  }, [loadFollowUps]);

  const openCreateModal = () => {
    setCaseId(cases[0] ? String(cases[0].id) : '');
    setSourceType('CASE');
    setActionPlan('');
    const d = new Date();
    d.setDate(d.getDate() + 5);
    setDueDate(d.toISOString().slice(0, 10));
    setFormError(null);
    setCreateOpen(true);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const selectedCase = cases.find((c) => String(c.id) === caseId);
      await coreBkService.createFollowUp({
        case_id: caseId ? Number.parseInt(caseId, 10) : null,
        student_id: selectedCase?.student_id ?? null,
        source_type: sourceType,
        action_plan: actionPlan,
        due_date: dueDate,
      });
      setCreateOpen(false);
      await loadFollowUps();
    } catch (err) {
      setFormError(err instanceof ApiRequestError ? err.message : 'Gagal menambahkan rencana tindak lanjut.');
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (item: FollowUpItem) => {
    setEditTarget(item);
    setEditStatus(item.status === 'OVERDUE' ? 'IN_PROGRESS' : item.status);
    setEditNotes(item.completion_notes ?? '');
    setFormError(null);
  };

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setFormError(null);
    setSaving(true);
    try {
      await coreBkService.updateFollowUp(editTarget.id, {
        status: editStatus,
        completion_notes: editNotes || null,
      });
      setEditTarget(null);
      await loadFollowUps();
    } catch (err) {
      setFormError(err instanceof ApiRequestError ? err.message : 'Gagal memperbarui status tindak lanjut.');
    } finally {
      setSaving(false);
    }
  };

  const quickComplete = async (item: FollowUpItem) => {
    try {
      await coreBkService.updateFollowUp(item.id, {
        status: 'COMPLETED',
        completion_notes: item.completion_notes || 'Tindak lanjut telah dilaksanakan sesuai rencana.',
      });
      await loadFollowUps();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal menandai tindak lanjut selesai.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Tindak Lanjut BK</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pantau rencana aksi lanjutan kasus, konseling, maupun layanan BK beserta deteksi otomatis keterlambatan (overdue).
          </p>
        </div>
        {canCreate && (
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Tindak Lanjut
          </Button>
        )}
      </div>

      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select
            aria-label="Filter status tindak lanjut"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
          >
            <option value="">Semua Status</option>
            {Object.entries(FOLLOW_UP_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <label htmlFor="fu-due-before" className="shrink-0 text-xs font-medium text-slate-600">
              Tenggat ≤
            </label>
            <input
              id="fu-due-before"
              type="date"
              value={dueBefore}
              onChange={(e) => {
                setDueBefore(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
            />
          </div>
          <div className="flex items-center justify-end">
            {(statusFilter || dueBefore) && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStatusFilter('');
                  setDueBefore('');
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
          <LoadingState label="Memuat daftar tindak lanjut..." />
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={loadFollowUps} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Belum ada rencana tindak lanjut"
            description="Tambahkan rencana tindak lanjut dari halaman ini atau langsung dari Detail Kasus BK."
          />
        </Card>
      ) : (
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">Tenggat &amp; Status</th>
                  <th className="px-4 py-3">Siswa &amp; Kasus</th>
                  <th className="px-4 py-3">Rencana Tindakan</th>
                  <th className="px-4 py-3">Penanggung Jawab</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item) => {
                  const isOverdue = item.effective_status === 'OVERDUE';
                  const isCompleted = item.effective_status === 'COMPLETED';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 align-top text-xs">
                        <p className={`font-mono font-semibold ${isOverdue ? 'text-red-700' : 'text-slate-900'}`}>
                          {item.due_date}
                        </p>
                        <p
                          className={`mt-1 inline-flex items-center gap-1 font-semibold ${
                            isOverdue
                              ? 'text-red-700'
                              : isCompleted
                                ? 'text-emerald-700'
                                : 'text-navy-800'
                          }`}
                        >
                          {isOverdue && <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
                          {isCompleted && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                          {FOLLOW_UP_STATUS_LABELS[item.effective_status]}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-medium text-slate-900">{item.student_name || '—'}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.class_name ? `Kelas ${item.class_name} · ` : ''}
                          {SOURCE_LABELS[item.source_type]}
                        </p>
                        {item.case_id && (
                          <Link
                            to={`/bk/kasus/${item.case_id}`}
                            className="mt-0.5 inline-block font-mono text-xs font-medium text-navy-800 hover:underline"
                          >
                            {item.case_number || `Kasus #${item.case_id}`}
                          </Link>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="text-slate-900">{item.action_plan}</p>
                        {item.completion_notes && (
                          <p className="mt-1 text-xs text-slate-600">Catatan: {item.completion_notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs text-slate-700">{item.responsible_name}</td>
                      <td className="px-4 py-3.5 align-top text-right">
                        {canUpdate && (
                          <div className="inline-flex items-center gap-1">
                            {!isCompleted && (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => void quickComplete(item)}
                              >
                                Selesai
                              </Button>
                            )}
                            <Button type="button" variant="ghost" size="sm" onClick={() => openEditModal(item)}>
                              Ubah
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span className="tabular-nums">Total {total} tindak lanjut</span>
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

      {/* Modal Tambah Tindak Lanjut */}
      <Modal
        open={createOpen}
        size="lg"
        title="Tambah Rencana Tindak Lanjut"
        description="Histori tindak lanjut lama tidak akan tertimpa dan keterlambatan terdeteksi otomatis dari tanggal tenggat."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="fu-case" className="block text-sm font-medium text-slate-800">
                Kasus BK Terkait
              </label>
              <select
                id="fu-case"
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">Pilih kasus...</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.case_number} — {c.student_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="fu-source" className="block text-sm font-medium text-slate-800">
                Sumber Tindak Lanjut
              </label>
              <select
                id="fu-source"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as FollowUpSource)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="CASE">Kasus BK</option>
                <option value="COUNSELING">Konseling</option>
                <option value="SERVICE">Layanan BK</option>
              </select>
            </div>
          </div>

          <Input
            label="Tanggal Tenggat"
            type="date"
            required
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />

          <div className="space-y-1.5">
            <label htmlFor="fu-plan" className="block text-sm font-medium text-slate-800">
              Rencana Tindakan
            </label>
            <textarea
              id="fu-plan"
              required
              rows={3}
              placeholder="Contoh: Koordinasi dengan wali kelas dan orang tua terkait jadwal kehadiran siswa"
              value={actionPlan}
              onChange={(e) => setActionPlan(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={saving}>
              Simpan Tindak Lanjut
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Ubah Status Tindak Lanjut */}
      <Modal
        open={Boolean(editTarget)}
        size="md"
        title="Perbarui Status Tindak Lanjut"
        description={editTarget?.action_plan}
        onClose={() => setEditTarget(null)}
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="fu-edit-status" className="block text-sm font-medium text-slate-800">
              Status
            </label>
            <select
              id="fu-edit-status"
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as FollowUpStatus)}
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="PLANNED">Direncanakan</option>
              <option value="IN_PROGRESS">Berjalan</option>
              <option value="COMPLETED">Selesai</option>
              <option value="CANCELLED">Dibatalkan</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="fu-edit-notes" className="block text-sm font-medium text-slate-800">
              Catatan Pelaksanaan / Penyelesaian
            </label>
            <textarea
              id="fu-edit-notes"
              rows={3}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditTarget(null)}>
              Batal
            </Button>
            <Button type="submit" loading={saving}>
              Simpan Status
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
