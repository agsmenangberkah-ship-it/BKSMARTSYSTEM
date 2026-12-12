import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { Select } from '../../components/ui/Select';
import { Toast, type FeedbackBanner } from '../../components/ui/Toast';
import { PERMISSIONS } from '../../config/permissions';
import { masterDataService } from '../../services/masterDataService';
import { ApiRequestError } from '../../types/api';
import type {
  ParentItem,
  ParentRelationship,
  ParentStudentLink,
  StudentListItem,
} from '../../types/masterData';

interface ParentFormState {
  full_name: string;
  nik: string;
  gender: 'L' | 'P';
  birth_place: string;
  birth_date: string;
  occupation: string;
  education: string;
  phone: string;
  email: string;
  address: string;
  is_active: boolean;
  student_links: ParentStudentLink[];
}

const EMPTY_FORM: ParentFormState = {
  full_name: '',
  nik: '',
  gender: 'L',
  birth_place: '',
  birth_date: '',
  occupation: '',
  education: '',
  phone: '',
  email: '',
  address: '',
  is_active: true,
  student_links: [],
};

export function ParentsPage() {
  const { user, can } = useAuth();
  const canManage = can(PERMISSIONS.PARENTS_MANAGE);

  const [items, setItems] = useState<ParentItem[]>([]);
  const [availableStudents, setAvailableStudents] = useState<StudentListItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ParentItem | null>(null);
  const [form, setForm] = useState<ParentFormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ParentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadParents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await masterDataService.listParents({
        page,
        limit: 15,
        search: search || undefined,
      });
      setItems(res.items);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.total_pages);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat data orang tua/wali.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    void loadParents();
  }, [loadParents]);

  useEffect(() => {
    if (!canManage) return;
    void masterDataService
      .listStudents({ page: 1, limit: 50 })
      .then((res) => setAvailableStudents(res.items))
      .catch(() => {});
  }, [canManage]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (item: ParentItem) => {
    setEditing(item);
    setForm({
      full_name: item.full_name,
      nik: item.nik ?? '',
      gender: item.gender,
      birth_place: item.birth_place ?? '',
      birth_date: item.birth_date ?? '',
      occupation: item.occupation ?? '',
      education: item.education ?? '',
      phone: item.phone ?? '',
      email: item.email ?? '',
      address: item.address ?? '',
      is_active: item.is_active,
      student_links: item.students.map((s) => ({
        student_id: s.student_id,
        relationship: s.relationship,
        is_primary_contact: Boolean(s.is_primary_contact),
        is_primary_guardian: Boolean(s.is_primary_guardian),
      })),
    });
    setFieldErrors({});
    setModalOpen(true);
  };

  const addStudentLinkRow = () => {
    const firstUnused = availableStudents.find(
      (st) => !form.student_links.some((l) => l.student_id === st.id)
    );
    const defaultId = firstUnused?.id ?? availableStudents[0]?.id ?? 0;
    if (!defaultId) return;

    setForm((prev) => ({
      ...prev,
      student_links: [
        ...prev.student_links,
        {
          student_id: defaultId,
          relationship: 'Ayah',
          is_primary_contact: prev.student_links.length === 0,
          is_primary_guardian: prev.student_links.length === 0,
        },
      ],
    }));
  };

  const updateStudentLinkRow = (idx: number, patch: Partial<ParentStudentLink>) => {
    setForm((prev) => ({
      ...prev,
      student_links: prev.student_links.map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    }));
  };

  const removeStudentLinkRow = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      student_links: prev.student_links.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    try {
      if (editing) {
        await masterDataService.updateParent(editing.id, form);
        setFeedback({ type: 'success', message: `Data orang tua/wali ${form.full_name} berhasil diperbarui.` });
      } else {
        await masterDataService.createParent(form);
        setFeedback({ type: 'success', message: `Data orang tua/wali ${form.full_name} berhasil ditambahkan.` });
      }
      setModalOpen(false);
      await loadParents();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFieldErrors(err.errors);
        setFeedback({ type: 'error', message: err.message });
      } else {
        setFeedback({ type: 'error', message: 'Gagal menyimpan data orang tua/wali.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await masterDataService.deleteParent(deleteTarget.id);
      setFeedback({
        type: 'success',
        message: `Data orang tua/wali ${deleteTarget.full_name} berhasil dihapus secara lunak.`,
      });
      setDeleteTarget(null);
      await loadParents();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof ApiRequestError ? err.message : 'Gagal menghapus data orang tua/wali.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const scopeNotice =
    user?.role_code === 'ORANG_TUA'
      ? 'Menampilkan data akun Orang Tua/Wali Anda dan anak yang terhubung.'
      : user?.role_code === 'WALI_KELAS'
        ? 'Menampilkan data orang tua/wali dari siswa di kelas binaan Anda.'
        : null;

  return (
    <div className="space-y-6">
      <Toast feedback={feedback} onDismiss={() => setFeedback(null)} />

      {scopeNotice && (
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm text-slate-700">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-navy-800" aria-hidden="true" />
          <p>{scopeNotice}</p>
        </div>
      )}

      <Card
        title="Master Data Orang Tua / Wali"
        description="Mendukung relasi banyak-ke-banyak: satu orang tua dapat terhubung ke lebih dari satu anak, dan satu siswa dapat memiliki Ayah, Ibu, serta Wali."
        action={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Orang Tua / Wali
            </Button>
          ) : undefined
        }
        noPadding
      >
        <div className="border-b border-slate-200 px-6 py-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari nama orang tua, nomor HP, atau nama siswa"
              placeholder="Cari nama orang tua, nomor HP, atau nama siswa..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6">
            <LoadingState label="Memuat daftar orang tua/wali..." />
          </div>
        ) : error ? (
          <div className="p-6">
            <ErrorState message={error} onRetry={loadParents} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="Data orang tua/wali tidak ditemukan"
            description="Tambahkan data orang tua/wali atau sesuaikan pencarian."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <th className="px-6 py-3">Nama Orang Tua / Wali</th>
                    <th className="px-6 py-3">Kontak & Pekerjaan</th>
                    <th className="px-6 py-3">Siswa Terhubung</th>
                    {canManage && <th className="px-6 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <p className="font-medium text-slate-900">{item.full_name}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                          {item.education ? ` · ${item.education}` : ''}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-700">
                        <div className="font-mono text-slate-900">{item.phone || '—'}</div>
                        <div className="mt-0.5 text-slate-500">
                          {item.occupation || 'Pekerjaan belum diisi'}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {item.students.length === 0 ? (
                          <span className="text-xs text-slate-400">Belum ditautkan ke siswa</span>
                        ) : (
                          <ul className="space-y-1 text-xs">
                            {item.students.map((st) => (
                              <li key={`${item.id}-${st.student_id}`}>
                                <Link
                                  to={`/master-data/siswa/${st.student_id}`}
                                  className="font-medium text-navy-800 hover:underline"
                                >
                                  {st.student_name}
                                </Link>{' '}
                                <span className="text-slate-600">
                                  ({st.relationship}
                                  {st.is_primary_contact ? ' · Kontak Utama' : ''}
                                  {st.is_primary_guardian ? ' · Wali Utama' : ''})
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      {canManage && (
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEdit(item)}
                              aria-label={`Ubah ${item.full_name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              Ubah
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Hapus ${item.full_name}`}
                            >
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

            <div className="border-t border-slate-200 px-6 py-3">
              <Pagination
                page={page}
                totalPages={totalPages}
                total={total}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </Card>

      {/* Modal Tambah / Ubah Orang Tua */}
      <Modal
        open={modalOpen}
        title={editing ? `Ubah Data Orang Tua — ${editing.full_name}` : 'Tambah Data Orang Tua / Wali'}
        description="Tautkan satu atau lebih siswa beserta jenis hubungan keluarga (Ayah / Ibu / Wali)."
        size="xl"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                label="Nama Lengkap"
                required
                value={form.full_name}
                onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                error={fieldErrors.full_name}
              />
            </div>
            <Select
              label="Jenis Kelamin"
              options={[
                { value: 'L', label: 'Laki-laki' },
                { value: 'P', label: 'Perempuan' },
              ]}
              value={form.gender}
              onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value as 'L' | 'P' }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="NIK (Opsional)"
              value={form.nik}
              onChange={(e) => setForm((p) => ({ ...p, nik: e.target.value }))}
              className="font-mono"
            />
            <Input
              label="Nomor HP / WhatsApp"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
            <Input
              label="Email (Opsional)"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Pekerjaan"
              value={form.occupation}
              onChange={(e) => setForm((p) => ({ ...p, occupation: e.target.value }))}
            />
            <Input
              label="Pendidikan Terakhir"
              placeholder="SD / SMP / SMA / D3 / S1 / S2"
              value={form.education}
              onChange={(e) => setForm((p) => ({ ...p, education: e.target.value }))}
            />
          </div>

          <Input
            label="Alamat Lengkap"
            value={form.address}
            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
          />

          {/* Relasi Siswa (Many-to-Many) */}
          <div className="border-t border-slate-200 pt-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Relasi Siswa Terhubung
                </h3>
                <p className="text-xs text-slate-500">
                  Pilih siswa dan hubungan keluarga (Ayah, Ibu, atau Wali).
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={addStudentLinkRow}
                disabled={availableStudents.length === 0}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Hubungkan Siswa
              </Button>
            </div>

            {form.student_links.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada siswa yang ditautkan. Klik &ldquo;Hubungkan Siswa&rdquo; untuk menambahkan relasi.
              </p>
            ) : (
              <div className="space-y-3">
                {form.student_links.map((link, idx) => (
                  <div
                    key={`${idx}-${link.student_id}`}
                    className="grid grid-cols-1 items-center gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-5">
                      <select
                        aria-label={`Pilih siswa baris ${idx + 1}`}
                        value={String(link.student_id)}
                        onChange={(e) =>
                          updateStudentLinkRow(idx, {
                            student_id: Number.parseInt(e.target.value, 10),
                          })
                        }
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900"
                      >
                        {availableStudents.map((st) => (
                          <option key={st.id} value={String(st.id)}>
                            {st.full_name} ({st.nis})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <select
                        aria-label={`Hubungan keluarga baris ${idx + 1}`}
                        value={link.relationship}
                        onChange={(e) =>
                          updateStudentLinkRow(idx, {
                            relationship: e.target.value as ParentRelationship,
                          })
                        }
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900"
                      >
                        <option value="Ayah">Ayah</option>
                        <option value="Ibu">Ibu</option>
                        <option value="Wali">Wali</option>
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 sm:col-span-3">
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={link.is_primary_contact}
                          onChange={(e) =>
                            updateStudentLinkRow(idx, { is_primary_contact: e.target.checked })
                          }
                        />
                        Kontak Utama
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={link.is_primary_guardian}
                          onChange={(e) =>
                            updateStudentLinkRow(idx, { is_primary_guardian: e.target.checked })
                          }
                        />
                        Wali Utama
                      </label>
                    </div>

                    <div className="flex justify-end sm:col-span-1">
                      <button
                        type="button"
                        onClick={() => removeStudentLinkRow(idx)}
                        aria-label="Hapus tautan siswa"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-red-700"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              Simpan Data Orang Tua
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Hapus Data Orang Tua / Wali"
        message={`Hapus data ${deleteTarget?.full_name ?? ''}? Data akan dihapus secara lunak (soft delete).`}
        confirmLabel="Ya, Hapus"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
