import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Pencil, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react';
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
import type { ClassItem, StudentListItem, StudentStatus } from '../../types/masterData';

interface StudentFormState {
  nis: string;
  nisn: string;
  nik: string;
  full_name: string;
  nickname: string;
  gender: 'L' | 'P';
  birth_place: string;
  birth_date: string;
  religion: string;
  status: StudentStatus;
  phone: string;
  email: string;
  address: string;
  rt: string;
  rw: string;
  village: string;
  district: string;
  regency: string;
  province: string;
  postal_code: string;
  entry_year: string;
  current_class_id: string;
  exam_number: string;
  admin_notes: string;
}

const EMPTY_FORM: StudentFormState = {
  nis: '',
  nisn: '',
  nik: '',
  full_name: '',
  nickname: '',
  gender: 'L',
  birth_place: '',
  birth_date: '',
  religion: 'Islam',
  status: 'aktif',
  phone: '',
  email: '',
  address: '',
  rt: '',
  rw: '',
  village: '',
  district: '',
  regency: 'Sumedang',
  province: 'Jawa Barat',
  postal_code: '',
  entry_year: String(new Date().getFullYear()),
  current_class_id: '',
  exam_number: '',
  admin_notes: '',
};

const STATUS_LABELS: Record<StudentStatus, string> = {
  aktif: 'Aktif',
  lulus: 'Lulus',
  pindah: 'Pindah',
  keluar: 'Keluar',
  cuti: 'Cuti',
};

export function StudentsPage() {
  const { user, can } = useAuth();
  const canCreate = can(PERMISSIONS.STUDENTS_CREATE);
  const canUpdate = can(PERMISSIONS.STUDENTS_UPDATE);
  const canDelete = can(PERMISSIONS.STUDENTS_DELETE);
  const canViewClasses = can(PERMISSIONS.CLASSES_VIEW);

  const [items, setItems] = useState<StudentListItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<StudentFormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<StudentListItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await masterDataService.listStudents({
        page,
        limit: 15,
        search: search || undefined,
        grade_level: gradeFilter || undefined,
        class_id: classFilter || undefined,
        gender: genderFilter || undefined,
        status: statusFilter || undefined,
      });
      setItems(res.items);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.total_pages);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat daftar siswa.');
    } finally {
      setLoading(false);
    }
  }, [page, search, gradeFilter, classFilter, genderFilter, statusFilter]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    if (!canViewClasses) return;
    void masterDataService
      .listClasses()
      .then((data) => setClasses(data.filter((c) => c.is_active)))
      .catch(() => {});
  }, [canViewClasses]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = async (student: StudentListItem) => {
    setFeedback(null);
    setFieldErrors({});
    try {
      const detail = await masterDataService.getStudentDetail(student.id);
      setEditingId(detail.id);
      setForm({
        nis: detail.nis,
        nisn: detail.nisn ?? '',
        nik: detail.nik ?? '',
        full_name: detail.full_name,
        nickname: detail.nickname ?? '',
        gender: detail.gender,
        birth_place: detail.birth_place ?? '',
        birth_date: detail.birth_date ?? '',
        religion: detail.religion ?? 'Islam',
        status: detail.status,
        phone: detail.phone ?? '',
        email: detail.email ?? '',
        address: detail.address ?? '',
        rt: detail.rt ?? '',
        rw: detail.rw ?? '',
        village: detail.village ?? '',
        district: detail.district ?? '',
        regency: detail.regency ?? '',
        province: detail.province ?? '',
        postal_code: detail.postal_code ?? '',
        entry_year: String(detail.entry_year),
        current_class_id: detail.current_class_id ? String(detail.current_class_id) : '',
        exam_number: detail.exam_number ?? '',
        admin_notes: detail.admin_notes ?? '',
      });
      setModalOpen(true);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof ApiRequestError ? err.message : 'Gagal memuat detail siswa.',
      });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    try {
      const payload = {
        ...form,
        entry_year: Number.parseInt(form.entry_year, 10) || new Date().getFullYear(),
        current_class_id: form.current_class_id ? Number.parseInt(form.current_class_id, 10) : null,
      };
      if (editingId !== null) {
        await masterDataService.updateStudent(editingId, payload);
        setFeedback({ type: 'success', message: `Data siswa ${form.full_name} berhasil diperbarui.` });
      } else {
        await masterDataService.createStudent(payload);
        setFeedback({ type: 'success', message: `Data siswa ${form.full_name} berhasil ditambahkan.` });
      }
      setModalOpen(false);
      await loadStudents();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFieldErrors(err.errors);
        setFeedback({ type: 'error', message: err.message });
      } else {
        setFeedback({ type: 'error', message: 'Gagal menyimpan data siswa.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await masterDataService.deleteStudent(deleteTarget.id);
      setFeedback({
        type: 'success',
        message: `Data siswa ${deleteTarget.full_name} berhasil dihapus secara lunak.`,
      });
      setDeleteTarget(null);
      await loadStudents();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof ApiRequestError ? err.message : 'Gagal menghapus data siswa.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const scopeNotice =
    user?.role_code === 'WALI_KELAS'
      ? 'Menampilkan siswa pada kelas binaan Anda sesuai penugasan wali kelas tahun pelajaran aktif.'
      : user?.role_code === 'SISWA'
        ? 'Menampilkan profil data siswa milik akun Anda sendiri.'
        : user?.role_code === 'ORANG_TUA'
          ? 'Menampilkan data anak yang terhubung dengan akun Orang Tua/Wali Anda.'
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
        title="Master Data Siswa"
        description="Sumber data tunggal (Single Source of Truth) yang digunakan oleh seluruh modul layanan BK, asesmen, prestasi, dan laporan."
        action={
          canCreate ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Siswa
            </Button>
          ) : undefined
        }
        noPadding
      >
        {/* Filter & Search Bar */}
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 px-6 py-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari nama, NIS, atau NISN siswa"
              placeholder="Cari nama, NIS, atau NISN..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
            />
          </div>

          <select
            aria-label="Filter kelas"
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
          >
            <option value="">Semua Kelas / Rombel</option>
            {classes.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter tingkat"
            value={gradeFilter}
            onChange={(e) => {
              setGradeFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
          >
            <option value="">Semua Tingkat</option>
            <option value="VII">Tingkat VII</option>
            <option value="VIII">Tingkat VIII</option>
            <option value="IX">Tingkat IX</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Filter jenis kelamin"
              value={genderFilter}
              onChange={(e) => {
                setGenderFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
            >
              <option value="">L / P</option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>

            <select
              aria-label="Filter status siswa"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
            >
              <option value="">Status</option>
              <option value="aktif">Aktif</option>
              <option value="lulus">Lulus</option>
              <option value="pindah">Pindah</option>
              <option value="keluar">Keluar</option>
              <option value="cuti">Cuti</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-6">
            <LoadingState label="Memuat daftar siswa..." />
          </div>
        ) : error ? (
          <div className="p-6">
            <ErrorState message={error} onRetry={loadStudents} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="Tidak ada data siswa"
            description="Belum ada siswa yang sesuai dengan kriteria filter atau ruang lingkup peran Anda."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <th className="px-6 py-3">Siswa</th>
                    <th className="px-6 py-3">NIS / NISN</th>
                    <th className="px-6 py-3">Kelas</th>
                    <th className="px-6 py-3">L/P</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <Link
                          to={`/master-data/siswa/${item.id}`}
                          className="font-medium text-navy-800 hover:underline"
                        >
                          {item.full_name}
                        </Link>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Angkatan {item.entry_year}
                          {item.phone ? ` · ${item.phone}` : ''}
                        </p>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-slate-700">
                        <div>NIS: {item.nis}</div>
                        <div className="mt-0.5 text-slate-500">NISN: {item.nisn || '—'}</div>
                      </td>
                      <td className="px-6 py-4 font-mono font-medium text-slate-800">
                        {item.class_name || 'Belum ditempatkan'}
                      </td>
                      <td className="px-6 py-4 text-slate-700">{item.gender}</td>
                      <td className="px-6 py-4 text-slate-700">
                        {STATUS_LABELS[item.status] ?? item.status}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/master-data/siswa/${item.id}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-navy-800 hover:bg-navy-50"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Profil
                          </Link>
                          {canUpdate && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => void openEdit(item)}
                              aria-label={`Ubah ${item.full_name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              Ubah
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Hapus ${item.full_name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                              Hapus
                            </Button>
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

      {/* Modal Tambah / Ubah Siswa */}
      <Modal
        open={modalOpen}
        title={editingId !== null ? 'Ubah Master Data Siswa' : 'Tambah Data Siswa Baru'}
        description="Perubahan kelas akan tercatat otomatis ke histori kelas siswa pada tahun pelajaran aktif."
        size="xl"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="NIS"
              required
              value={form.nis}
              onChange={(e) => setForm((p) => ({ ...p, nis: e.target.value }))}
              error={fieldErrors.nis}
              className="font-mono"
            />
            <Input
              label="NISN"
              value={form.nisn}
              onChange={(e) => setForm((p) => ({ ...p, nisn: e.target.value }))}
              className="font-mono"
            />
            <Input
              label="NIK (Opsional)"
              value={form.nik}
              onChange={(e) => setForm((p) => ({ ...p, nik: e.target.value }))}
              className="font-mono"
            />
          </div>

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
            <Input
              label="Nama Panggilan"
              value={form.nickname}
              onChange={(e) => setForm((p) => ({ ...p, nickname: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <Select
              label="Jenis Kelamin"
              options={[
                { value: 'L', label: 'Laki-laki' },
                { value: 'P', label: 'Perempuan' },
              ]}
              value={form.gender}
              onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value as 'L' | 'P' }))}
            />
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
              label="Agama"
              value={form.religion}
              onChange={(e) => setForm((p) => ({ ...p, religion: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <Select
              label="Kelas Saat Ini"
              placeholder="— Pilih Kelas —"
              options={classes.map((c) => ({ value: String(c.id), label: c.name }))}
              value={form.current_class_id}
              onChange={(e) => setForm((p) => ({ ...p, current_class_id: e.target.value }))}
            />
            <Select
              label="Status Siswa"
              options={[
                { value: 'aktif', label: 'Aktif' },
                { value: 'lulus', label: 'Lulus' },
                { value: 'pindah', label: 'Pindah' },
                { value: 'keluar', label: 'Keluar' },
                { value: 'cuti', label: 'Cuti' },
              ]}
              value={form.status}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as StudentStatus }))}
            />
            <Input
              label="Tahun Masuk"
              type="number"
              required
              min={2010}
              max={2100}
              value={form.entry_year}
              onChange={(e) => setForm((p) => ({ ...p, entry_year: e.target.value }))}
              className="font-mono"
            />
            <Input
              label="Nomor Ujian (Opsional)"
              value={form.exam_number}
              onChange={(e) => setForm((p) => ({ ...p, exam_number: e.target.value }))}
              className="font-mono"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Nomor HP Siswa (Opsional)"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
            <Input
              label="Email Siswa (Opsional)"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            />
            <div className="sm:col-span-2">
              <Input
                label="Alamat Lengkap"
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              />
            </div>
            <Input
              label="Desa / Kelurahan"
              value={form.village}
              onChange={(e) => setForm((p) => ({ ...p, village: e.target.value }))}
            />
            <Input
              label="Kecamatan"
              value={form.district}
              onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
            />
            <Input
              label="Kabupaten / Kota"
              value={form.regency}
              onChange={(e) => setForm((p) => ({ ...p, regency: e.target.value }))}
            />
            <Input
              label="Provinsi"
              value={form.province}
              onChange={(e) => setForm((p) => ({ ...p, province: e.target.value }))}
            />
          </div>

          <Input
            label="Catatan Administratif Non-Rahasia (Opsional)"
            helperText="Jangan mencatat data rahasia konseling di sini. Catatan konseling akan dikelola pada Milestone 03."
            value={form.admin_notes}
            onChange={(e) => setForm((p) => ({ ...p, admin_notes: e.target.value }))}
          />

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              {editingId !== null ? 'Simpan Perubahan' : 'Simpan Data Siswa'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Hapus Data Siswa (Soft Delete)"
        message={`Data siswa ${deleteTarget?.full_name ?? ''} (NIS ${deleteTarget?.nis ?? ''}) akan dihapus secara lunak. Histori kelas tidak hilang dari arsip database.`}
        confirmLabel="Ya, Hapus"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
