import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
import type { TeacherItem } from '../../types/masterData';

interface TeacherFormState {
  nip: string;
  nuptk: string;
  full_name: string;
  front_title: string;
  back_title: string;
  gender: 'L' | 'P';
  birth_place: string;
  birth_date: string;
  phone: string;
  email: string;
  address: string;
  employment_status: string;
  subject: string;
  school_role: string;
  is_active: boolean;
}

const EMPTY_FORM: TeacherFormState = {
  nip: '',
  nuptk: '',
  full_name: '',
  front_title: '',
  back_title: '',
  gender: 'L',
  birth_place: '',
  birth_date: '',
  phone: '',
  email: '',
  address: '',
  employment_status: 'PNS',
  subject: '',
  school_role: 'Guru Mapel',
  is_active: true,
};

const EMPLOYMENT_OPTIONS = [
  { value: 'PNS', label: 'PNS' },
  { value: 'PPPK', label: 'PPPK' },
  { value: 'GTY', label: 'GTY (Guru Tetap Yayasan)' },
  { value: 'GTT', label: 'GTT / Honorer' },
  { value: 'Lainnya', label: 'Lainnya' },
];

const SCHOOL_ROLE_OPTIONS = [
  { value: 'Guru BK', label: 'Guru BK' },
  { value: 'Wali Kelas', label: 'Wali Kelas' },
  { value: 'Guru Mapel', label: 'Guru Mata Pelajaran' },
  { value: 'Kepala Sekolah', label: 'Kepala Sekolah' },
  { value: 'Wakil Kepala Sekolah', label: 'Wakil Kepala Sekolah' },
];

export function TeachersPage() {
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.TEACHERS_MANAGE);

  const [items, setItems] = useState<TeacherItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TeacherItem | null>(null);
  const [form, setForm] = useState<TeacherFormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [detailTeacher, setDetailTeacher] = useState<TeacherItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TeacherItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await masterDataService.listTeachers({
        page,
        limit: 15,
        search: search || undefined,
        subject: subjectFilter || undefined,
        status: statusFilter || undefined,
      });
      setItems(res.items);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.total_pages);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat data guru.');
    } finally {
      setLoading(false);
    }
  }, [page, search, subjectFilter, statusFilter]);

  useEffect(() => {
    void loadTeachers();
  }, [loadTeachers]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (item: TeacherItem) => {
    setEditing(item);
    setForm({
      nip: item.nip ?? '',
      nuptk: item.nuptk ?? '',
      full_name: item.full_name,
      front_title: item.front_title ?? '',
      back_title: item.back_title ?? '',
      gender: item.gender,
      birth_place: item.birth_place ?? '',
      birth_date: item.birth_date ?? '',
      phone: item.phone ?? '',
      email: item.email ?? '',
      address: item.address ?? '',
      employment_status: item.employment_status,
      subject: item.subject ?? '',
      school_role: item.school_role,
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
        await masterDataService.updateTeacher(editing.id, form);
        setFeedback({ type: 'success', message: `Data guru ${form.full_name} berhasil diperbarui.` });
      } else {
        await masterDataService.createTeacher(form);
        setFeedback({ type: 'success', message: `Data guru ${form.full_name} berhasil ditambahkan.` });
      }
      setModalOpen(false);
      await loadTeachers();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFieldErrors(err.errors);
        setFeedback({ type: 'error', message: err.message });
      } else {
        setFeedback({ type: 'error', message: 'Gagal menyimpan data guru.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await masterDataService.deleteTeacher(deleteTarget.id);
      setFeedback({ type: 'success', message: `Data guru ${deleteTarget.full_name} berhasil dinonaktifkan/dihapus.` });
      setDeleteTarget(null);
      await loadTeachers();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof ApiRequestError ? err.message : 'Gagal menghapus data guru.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Toast feedback={feedback} onDismiss={() => setFeedback(null)} />

      <Card
        title="Master Data Guru & Tenaga Pendidik"
        description="Data guru terpisah dari tabel akun pengguna dan dapat ditautkan sebagai Guru BK, Wali Kelas, maupun Guru Mata Pelajaran."
        action={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Guru
            </Button>
          ) : undefined
        }
        noPadding
      >
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 px-6 py-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari nama, NIP, atau NUPTK guru"
              placeholder="Cari nama, NIP, atau NUPTK..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
            />
          </div>

          <input
            type="text"
            aria-label="Filter mata pelajaran"
            placeholder="Filter mata pelajaran..."
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
          />

          <select
            aria-label="Filter status guru"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
          >
            <option value="">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>

        {loading ? (
          <div className="p-6">
            <LoadingState label="Memuat daftar guru..." />
          </div>
        ) : error ? (
          <div className="p-6">
            <ErrorState message={error} onRetry={loadTeachers} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="Data guru tidak ditemukan"
            description="Tambahkan data guru baru atau sesuaikan kata kunci pencarian."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <th className="px-4 py-3">Nama Guru</th>
                    <th className="px-4 py-3">NIP / NUPTK</th>
                    <th className="px-4 py-3">Peran & Mapel</th>
                    <th className="px-4 py-3">Kepegawaian</th>
                    <th className="px-4 py-3">Kontak</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">
                          {[item.front_title, item.full_name, item.back_title].filter(Boolean).join(' ')}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                          {item.linked_username ? ` · @${item.linked_username}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                        <div>{item.nip || '—'}</div>
                        <div className="mt-0.5 text-slate-500">{item.nuptk || '—'}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-800">{item.school_role}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{item.subject || '—'}</p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                        {item.employment_status} · {item.is_active ? 'Aktif' : 'Nonaktif'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <div>{item.phone || '—'}</div>
                        <div className="mt-0.5 text-slate-500">{item.email || '—'}</div>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="px-2"
                            onClick={() => setDetailTeacher(item)}
                            aria-label={`Lihat detail ${item.full_name}`}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Detail
                          </Button>
                          {canManage && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="px-2"
                                onClick={() => openEdit(item)}
                                aria-label={`Ubah ${item.full_name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                Ubah
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="px-2"
                                onClick={() => setDeleteTarget(item)}
                                aria-label={`Hapus ${item.full_name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                                Hapus
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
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

      {/* Modal Detail Guru */}
      <Modal
        open={detailTeacher !== null}
        title={detailTeacher ? detailTeacher.full_name : 'Detail Guru'}
        description="Informasi lengkap master data tenaga pendidik."
        size="lg"
        onClose={() => setDetailTeacher(null)}
      >
        {detailTeacher && (
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">Nama Lengkap & Gelar</dt>
              <dd className="mt-1 font-medium text-slate-900">
                {[detailTeacher.front_title, detailTeacher.full_name, detailTeacher.back_title].filter(Boolean).join(' ')}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">Peran di Sekolah</dt>
              <dd className="mt-1 text-slate-800">{detailTeacher.school_role}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">NIP</dt>
              <dd className="mt-1 font-mono text-slate-800">{detailTeacher.nip || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">NUPTK</dt>
              <dd className="mt-1 font-mono text-slate-800">{detailTeacher.nuptk || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">Mata Pelajaran</dt>
              <dd className="mt-1 text-slate-800">{detailTeacher.subject || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">Status Kepegawaian</dt>
              <dd className="mt-1 text-slate-800">
                {detailTeacher.employment_status} ({detailTeacher.is_active ? 'Aktif' : 'Nonaktif'})
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">Tempat, Tanggal Lahir</dt>
              <dd className="mt-1 text-slate-800">
                {detailTeacher.birth_place || '—'}, {detailTeacher.birth_date || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-slate-500">Kontak</dt>
              <dd className="mt-1 text-slate-800">
                {detailTeacher.phone || '—'} · {detailTeacher.email || '—'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase text-slate-500">Alamat</dt>
              <dd className="mt-1 text-slate-800">{detailTeacher.address || '—'}</dd>
            </div>
          </dl>
        )}
      </Modal>

      {/* Modal Tambah / Ubah Guru */}
      <Modal
        open={modalOpen}
        title={editing ? `Ubah Data Guru — ${editing.full_name}` : 'Tambah Data Guru'}
        size="xl"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Gelar Depan (Opsional)"
              placeholder="Drs., Dra., H."
              value={form.front_title}
              onChange={(e) => setForm((p) => ({ ...p, front_title: e.target.value }))}
            />
            <Input
              label="Nama Lengkap"
              required
              value={form.full_name}
              onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
              error={fieldErrors.full_name}
            />
            <Input
              label="Gelar Belakang (Opsional)"
              placeholder="S.Pd., M.Pd."
              value={form.back_title}
              onChange={(e) => setForm((p) => ({ ...p, back_title: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="NIP (Opsional)"
              value={form.nip}
              onChange={(e) => setForm((p) => ({ ...p, nip: e.target.value }))}
              className="font-mono"
            />
            <Input
              label="NUPTK (Opsional)"
              value={form.nuptk}
              onChange={(e) => setForm((p) => ({ ...p, nuptk: e.target.value }))}
              className="font-mono"
            />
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
            <Select
              label="Peran di Sekolah"
              options={SCHOOL_ROLE_OPTIONS}
              value={form.school_role}
              onChange={(e) => setForm((p) => ({ ...p, school_role: e.target.value }))}
            />
            <Select
              label="Status Kepegawaian"
              options={EMPLOYMENT_OPTIONS}
              value={form.employment_status}
              onChange={(e) => setForm((p) => ({ ...p, employment_status: e.target.value }))}
            />
            <Input
              label="Mata Pelajaran / Bidang"
              placeholder="Contoh: Bimbingan & Konseling"
              value={form.subject}
              onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Tempat Lahir"
              value={form.birth_place}
              onChange={(e) => setForm((p) => ({ ...p, birth_place: e.target.value }))}
            />
            <Input
              label="Tanggal Lahir"
              type="date"
              value={form.birth_date}
              onChange={(e) => setForm((p) => ({ ...p, birth_date: e.target.value }))}
            />
            <Input
              label="Nomor HP / WhatsApp"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            />
          </div>

          <Input
            label="Alamat Lengkap"
            value={form.address}
            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
          />

          <label className="flex items-center gap-2.5 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-navy-800 focus:ring-navy-800"
            />
            Status aktif mengajar / bertugas
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              Simpan Data Guru
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Hapus Data Guru"
        message={`Data guru ${deleteTarget?.full_name ?? ''} akan dihapus secara lunak (soft delete) agar histori wali kelas sebelumnya tetap terjaga.`}
        confirmLabel="Ya, Hapus"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
