import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarCheck2, CheckCircle2, Pencil, Plus, PowerOff } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { Toast, type FeedbackBanner } from '../../components/ui/Toast';
import { PERMISSIONS } from '../../config/permissions';
import { masterDataService } from '../../services/masterDataService';
import { ApiRequestError } from '../../types/api';
import type { AcademicYearItem, SemesterName } from '../../types/masterData';

interface YearFormState {
  start_year: string;
  end_year: string;
  name: string;
  is_active: boolean;
  active_semester: SemesterName;
}

const DEFAULT_FORM: YearFormState = {
  start_year: String(new Date().getFullYear()),
  end_year: String(new Date().getFullYear() + 1),
  name: `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
  is_active: false,
  active_semester: 'Ganjil',
};

export function AcademicYearsPage() {
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.ACADEMIC_YEAR_MANAGE);

  const [items, setItems] = useState<AcademicYearItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AcademicYearItem | null>(null);
  const [form, setForm] = useState<YearFormState>(DEFAULT_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [deactivateTarget, setDeactivateTarget] = useState<AcademicYearItem | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const loadYears = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await masterDataService.listAcademicYears();
      setItems(data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat tahun pelajaran.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadYears();
  }, [loadYears]);

  const openCreateModal = () => {
    setEditingItem(null);
    const highestStart = items.length > 0 ? Math.max(...items.map((y) => y.start_year)) + 1 : new Date().getFullYear();
    setForm({
      start_year: String(highestStart),
      end_year: String(highestStart + 1),
      name: `${highestStart}/${highestStart + 1}`,
      is_active: false,
      active_semester: 'Ganjil',
    });
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEditModal = (item: AcademicYearItem) => {
    const activeSem = item.semesters.find((s) => s.is_active)?.name ?? 'Ganjil';
    setEditingItem(item);
    setForm({
      start_year: String(item.start_year),
      end_year: String(item.end_year),
      name: item.name,
      is_active: item.is_active,
      active_semester: activeSem,
    });
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleStartYearChange = (val: string) => {
    const parsed = Number.parseInt(val, 10);
    if (Number.isFinite(parsed) && val.length === 4) {
      setForm((prev) => ({
        ...prev,
        start_year: val,
        end_year: String(parsed + 1),
        name: `${parsed}/${parsed + 1}`,
      }));
    } else {
      setForm((prev) => ({ ...prev, start_year: val }));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    try {
      const payload = {
        start_year: Number.parseInt(form.start_year, 10),
        end_year: Number.parseInt(form.end_year, 10),
        name: form.name.trim(),
        is_active: form.is_active,
        active_semester: form.active_semester,
      };
      if (editingItem) {
        await masterDataService.updateAcademicYear(editingItem.id, payload);
        setFeedback({ type: 'success', message: `Tahun pelajaran ${payload.name} berhasil diperbarui.` });
      } else {
        await masterDataService.createAcademicYear(payload);
        setFeedback({ type: 'success', message: `Tahun pelajaran ${payload.name} berhasil ditambahkan.` });
      }
      setModalOpen(false);
      await loadYears();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFieldErrors(err.errors);
        setFeedback({ type: 'error', message: err.message });
      } else {
        setFeedback({ type: 'error', message: 'Gagal menyimpan tahun pelajaran.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickActivate = async (item: AcademicYearItem, semester: SemesterName) => {
    setFeedback(null);
    try {
      await masterDataService.updateAcademicYear(item.id, {
        is_active: true,
        active_semester: semester,
      });
      setFeedback({
        type: 'success',
        message: `Tahun Pelajaran ${item.name} — Semester ${semester} ditetapkan sebagai periode aktif.`,
      });
      await loadYears();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof ApiRequestError ? err.message : 'Gagal mengaktifkan periode.',
      });
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      await masterDataService.deactivateAcademicYear(deactivateTarget.id);
      setFeedback({
        type: 'success',
        message: `Tahun Pelajaran ${deactivateTarget.name} berstatus nonaktif (histori tetap tersimpan).`,
      });
      setDeactivateTarget(null);
      await loadYears();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof ApiRequestError ? err.message : 'Gagal menonaktifkan tahun pelajaran.',
      });
    } finally {
      setDeactivating(false);
    }
  };

  const activeYear = items.find((y) => y.is_active);
  const activeSemester = activeYear?.semesters.find((s) => s.is_active);

  if (loading) {
    return <LoadingState label="Memuat data tahun pelajaran dan semester..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadYears} />;
  }

  return (
    <div className="space-y-6">
      <Toast feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Ringkasan Periode Aktif */}
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
              <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Periode Akademik Aktif Saat Ini
              </p>
              <h1 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                {activeYear
                  ? `Tahun Pelajaran ${activeYear.name} · Semester ${activeSemester?.name ?? 'Ganjil'}`
                  : 'Belum ada tahun pelajaran aktif'}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Sistem menjaga tepat 1 tahun pelajaran aktif dan 1 semester aktif. Histori tahun pelajaran sebelumnya tetap tersimpan.
              </p>
            </div>
          </div>

          {canManage && (
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Tahun Pelajaran
            </Button>
          )}
        </div>
      </Card>

      {/* Tabel Tahun Pelajaran */}
      <Card
        title="Daftar Tahun Pelajaran & Semester"
        description="Setiap tahun pelajaran memiliki Semester Ganjil dan Semester Genap untuk referensi penempatan kelas dan histori siswa."
        noPadding
      >
        {items.length === 0 ? (
          <EmptyState
            title="Belum ada data tahun pelajaran"
            description="Tambahkan tahun pelajaran pertama untuk memulai pengelolaan kelas dan histori siswa."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-6 py-3">Tahun Pelajaran</th>
                  <th className="px-6 py-3">Rentang</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Semester (Ganjil / Genap)</th>
                  {canManage && <th className="px-6 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4 font-mono font-semibold text-slate-900">{item.name}</td>
                    <td className="px-6 py-4 font-mono text-slate-600">
                      {item.start_year} – {item.end_year}
                    </td>
                    <td className="px-6 py-4">
                      {item.is_active ? (
                        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Aktif
                        </span>
                      ) : (
                        <span className="text-sm text-slate-500">Arsip / Nonaktif</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.semesters.map((sem) => (
                          <div key={sem.id} className="inline-flex items-center gap-1.5">
                            {canManage ? (
                              <button
                                type="button"
                                onClick={() => void handleQuickActivate(item, sem.name)}
                                disabled={item.is_active && sem.is_active}
                                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                                  sem.is_active
                                    ? 'border-navy-800 bg-navy-800 text-white'
                                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                {sem.name} {sem.is_active ? '✓' : ''}
                              </button>
                            ) : (
                              <span
                                className={`text-xs font-medium ${
                                  sem.is_active ? 'text-navy-800 underline' : 'text-slate-500'
                                }`}
                              >
                                {sem.name}
                                {sem.is_active ? ' (Aktif)' : ''}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </td>
                    {canManage && (
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openEditModal(item)}
                            aria-label={`Ubah ${item.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Ubah
                          </Button>
                          {!item.is_active && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeactivateTarget(item)}
                              aria-label={`Nonaktifkan ${item.name}`}
                            >
                              <PowerOff className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                              Arsipkan
                            </Button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modal Tambah / Ubah */}
      <Modal
        open={modalOpen}
        title={editingItem ? `Ubah Tahun Pelajaran ${editingItem.name}` : 'Tambah Tahun Pelajaran'}
        description="Semester Ganjil dan Genap akan dibuat otomatis."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Tahun Mulai"
              type="number"
              required
              min={2000}
              max={2100}
              value={form.start_year}
              onChange={(e) => handleStartYearChange(e.target.value)}
              error={fieldErrors.start_year}
              className="font-mono"
            />
            <Input
              label="Tahun Selesai"
              type="number"
              required
              min={2001}
              max={2101}
              value={form.end_year}
              onChange={(e) => setForm((prev) => ({ ...prev, end_year: e.target.value }))}
              error={fieldErrors.end_year}
              className="font-mono"
            />
          </div>

          <Input
            label="Nama Tahun Pelajaran"
            required
            placeholder="2026/2027"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            error={fieldErrors.name}
            className="font-mono"
          />

          <label className="flex items-center gap-2.5 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-navy-800 focus:ring-navy-800"
            />
            Jadikan sebagai tahun pelajaran aktif sekarang
          </label>

          {form.is_active && (
            <Select
              label="Semester Aktif"
              options={[
                { value: 'Ganjil', label: 'Semester Ganjil' },
                { value: 'Genap', label: 'Semester Genap' },
              ]}
              value={form.active_semester}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, active_semester: e.target.value as SemesterName }))
              }
            />
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              {editingItem ? 'Simpan Perubahan' : 'Simpan Tahun Pelajaran'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deactivateTarget !== null}
        title="Konfirmasi Pengarsipan Tahun Pelajaran"
        message={`Tahun pelajaran ${deactivateTarget?.name ?? ''} akan dipastikan berstatus nonaktif. Histori akademik dan penempatan kelas pada periode ini tidak akan dihapus.`}
        confirmLabel="Ya, Arsipkan"
        variant="primary"
        loading={deactivating}
        onConfirm={() => void handleConfirmDeactivate()}
        onCancel={() => setDeactivateTarget(null)}
      />
    </div>
  );
}
