import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Info, Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
import type { EducationLevel, MajorItem } from '../../types/masterData';

interface MajorFormState {
  code: string;
  name: string;
  education_level: EducationLevel;
  description: string;
  is_active: boolean;
}

const EMPTY_FORM: MajorFormState = {
  code: '',
  name: '',
  education_level: 'SMK',
  description: '',
  is_active: true,
};

export function MajorsPage() {
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.MAJORS_MANAGE);

  const [items, setItems] = useState<MajorItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MajorItem | null>(null);
  const [form, setForm] = useState<MajorFormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<MajorItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadMajors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await masterDataService.listMajors(search);
      setItems(data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat daftar jurusan.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadMajors();
  }, [loadMajors]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (item: MajorItem) => {
    setEditing(item);
    setForm({
      code: item.code,
      name: item.name,
      education_level: item.education_level,
      description: item.description ?? '',
      is_active: item.is_active,
    });
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    try {
      if (editing) {
        await masterDataService.updateMajor(editing.id, form);
        setFeedback({ type: 'success', message: `Jurusan ${form.name} berhasil diperbarui.` });
      } else {
        await masterDataService.createMajor(form);
        setFeedback({ type: 'success', message: `Jurusan ${form.name} berhasil ditambahkan.` });
      }
      setModalOpen(false);
      await loadMajors();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFieldErrors(err.errors);
        setFeedback({ type: 'error', message: err.message });
      } else {
        setFeedback({ type: 'error', message: 'Gagal menyimpan data jurusan.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await masterDataService.deleteMajor(deleteTarget.id);
      setFeedback({ type: 'success', message: `Jurusan ${deleteTarget.name} berhasil dihapus.` });
      setDeleteTarget(null);
      await loadMajors();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof ApiRequestError ? err.message : 'Gagal menghapus jurusan.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Toast feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Catatan fleksibilitas jenjang */}
      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-navy-800" aria-hidden="true" />
        <div>
          <p className="font-medium text-slate-900">Modul Opsional untuk Fleksibilitas SD / SMP / SMA / SMK</p>
          <p className="mt-0.5 text-slate-600">
            Untuk jenjang SMP (termasuk SMPN 1 Tanjungsari), data jurusan tidak wajib diisi. Struktur ini disiapkan agar sistem tetap kompatibel untuk peminatan SMA atau kompetensi keahlian SMK.
          </p>
        </div>
      </div>

      <Card
        title="Struktur Jurusan / Kompetensi Keahlian"
        description="Kelola daftar jurusan atau peminatan opsional yang dapat ditautkan ke kelas/rombel."
        action={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Jurusan
            </Button>
          ) : undefined
        }
        noPadding
      >
        <div className="border-b border-slate-200 px-6 py-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari kode atau nama jurusan"
              placeholder="Cari kode atau nama jurusan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6">
            <LoadingState label="Memuat data jurusan..." />
          </div>
        ) : error ? (
          <div className="p-6">
            <ErrorState message={error} onRetry={loadMajors} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="Belum ada jurusan terdaftar"
            description="Jenjang SMP tidak mewajibkan jurusan. Klik Tambah Jurusan jika ingin mengaktifkan struktur peminatan SMA atau kompetensi SMK."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-6 py-3">Kode</th>
                  <th className="px-6 py-3">Nama Jurusan / Kompetensi</th>
                  <th className="px-6 py-3">Jenjang</th>
                  <th className="px-6 py-3">Status</th>
                  {canManage && <th className="px-6 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4 font-mono font-semibold text-slate-900">{item.code}</td>
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-900">{item.name}</p>
                      {item.description && (
                        <p className="mt-0.5 text-xs text-slate-500">{item.description}</p>
                      )}
                    </td>
                    <td className="px-6 py-4 font-mono text-slate-700">{item.education_level}</td>
                    <td className="px-6 py-4 text-slate-700">
                      {item.is_active ? 'Aktif' : 'Nonaktif'}
                    </td>
                    {canManage && (
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button size="sm" variant="ghost" onClick={() => openEdit(item)}>
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Ubah
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(item)}>
                            <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                            Hapus
                          </Button>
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

      <Modal
        open={modalOpen}
        title={editing ? `Ubah Jurusan ${editing.code}` : 'Tambah Jurusan / Kompetensi'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Kode Jurusan"
              required
              placeholder="Contoh: IPA, IPS, RPL"
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
              error={fieldErrors.code}
              className="font-mono"
            />
            <Select
              label="Jenjang"
              options={[
                { value: 'SMA', label: 'SMA' },
                { value: 'SMK', label: 'SMK' },
                { value: 'SMP', label: 'SMP' },
                { value: 'SD', label: 'SD' },
              ]}
              value={form.education_level}
              onChange={(e) =>
                setForm((p) => ({ ...p, education_level: e.target.value as EducationLevel }))
              }
            />
          </div>

          <Input
            label="Nama Jurusan / Kompetensi"
            required
            placeholder="Contoh: Rekayasa Perangkat Lunak"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            error={fieldErrors.name}
          />

          <Input
            label="Keterangan (Opsional)"
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
          />

          <label className="flex items-center gap-2.5 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-navy-800 focus:ring-navy-800"
            />
            Jurusan aktif
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              Simpan
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Hapus Jurusan"
        message={`Apakah Anda yakin ingin menghapus jurusan ${deleteTarget?.name ?? ''}? Data akan dihapus secara lunak (soft delete).`}
        confirmLabel="Ya, Hapus"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
