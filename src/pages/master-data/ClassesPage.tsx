import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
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
import {
  GRADES_BY_LEVEL,
  type ClassItem,
  type EducationLevel,
  type MajorItem,
  type TeacherItem,
} from '../../types/masterData';

interface ClassFormState {
  education_level: EducationLevel;
  grade_level: string;
  rombel: string;
  name: string;
  major_id: string;
  capacity: string;
  homeroom_teacher_id: string;
  is_active: boolean;
}

const DEFAULT_FORM: ClassFormState = {
  education_level: 'SMP',
  grade_level: 'VII',
  rombel: '',
  name: '',
  major_id: '',
  capacity: '32',
  homeroom_teacher_id: '',
  is_active: true,
};

export function ClassesPage() {
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.CLASSES_MANAGE);
  const canViewTeachers = can(PERMISSIONS.TEACHERS_VIEW);
  const canViewMajors = can(PERMISSIONS.MAJORS_VIEW);

  const [items, setItems] = useState<ClassItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [majors, setMajors] = useState<MajorItem[]>([]);

  const [filterLevel, setFilterLevel] = useState('');
  const [filterGrade, setFilterGrade] = useState('');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClassItem | null>(null);
  const [form, setForm] = useState<ClassFormState>(DEFAULT_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ClassItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await masterDataService.listClasses({
        education_level: filterLevel || undefined,
        grade_level: filterGrade || undefined,
        search: search || undefined,
      });
      setItems(data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat daftar kelas.');
    } finally {
      setLoading(false);
    }
  }, [filterLevel, filterGrade, search]);

  useEffect(() => {
    void loadClasses();
  }, [loadClasses]);

  useEffect(() => {
    if (!canManage) return;
    if (canViewTeachers) {
      void masterDataService
        .listTeachers({ page: 1, limit: 50, status: 'active' })
        .then((res) => setTeachers(res.items))
        .catch(() => {});
    }
    if (canViewMajors) {
      void masterDataService
        .listMajors()
        .then((res) => setMajors(res.filter((m) => m.is_active)))
        .catch(() => {});
    }
  }, [canManage, canViewTeachers, canViewMajors]);

  const openCreate = () => {
    setEditing(null);
    setForm(DEFAULT_FORM);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (item: ClassItem) => {
    setEditing(item);
    setForm({
      education_level: item.education_level,
      grade_level: item.grade_level,
      rombel: item.rombel,
      name: item.name,
      major_id: item.major_id ? String(item.major_id) : '',
      capacity: item.capacity ? String(item.capacity) : '',
      homeroom_teacher_id: item.homeroom_teacher_id ? String(item.homeroom_teacher_id) : '',
      is_active: item.is_active,
    });
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleLevelChange = (nextLevel: EducationLevel) => {
    const allowedGrades = GRADES_BY_LEVEL[nextLevel];
    setForm((prev) => ({
      ...prev,
      education_level: nextLevel,
      grade_level: allowedGrades[0],
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    try {
      const payload = {
        education_level: form.education_level,
        grade_level: form.grade_level,
        rombel: form.rombel.trim(),
        name: form.name.trim() || undefined,
        major_id: form.major_id ? Number.parseInt(form.major_id, 10) : null,
        capacity: form.capacity ? Number.parseInt(form.capacity, 10) : null,
        homeroom_teacher_id: form.homeroom_teacher_id
          ? Number.parseInt(form.homeroom_teacher_id, 10)
          : null,
        is_active: form.is_active,
      };
      if (editing) {
        await masterDataService.updateClass(editing.id, payload);
        setFeedback({ type: 'success', message: `Kelas ${form.name || `${form.grade_level}-${form.rombel}`} berhasil diperbarui.` });
      } else {
        await masterDataService.createClass(payload);
        setFeedback({ type: 'success', message: `Kelas ${form.grade_level}-${form.rombel} berhasil ditambahkan.` });
      }
      setModalOpen(false);
      await loadClasses();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFieldErrors(err.errors);
        setFeedback({ type: 'error', message: err.message });
      } else {
        setFeedback({ type: 'error', message: 'Gagal menyimpan data kelas.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await masterDataService.deleteClass(deleteTarget.id);
      setFeedback({ type: 'success', message: `Kelas ${deleteTarget.name} berhasil dihapus.` });
      setDeleteTarget(null);
      await loadClasses();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof ApiRequestError ? err.message : 'Gagal menghapus kelas.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const gradeOptionsForFilter =
    filterLevel && filterLevel in GRADES_BY_LEVEL
      ? GRADES_BY_LEVEL[filterLevel as EducationLevel]
      : ['1', '2', '3', '4', '5', '6', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

  const modalGradeOptions = GRADES_BY_LEVEL[form.education_level].map((g) => ({
    value: g,
    label: `Tingkat ${g}`,
  }));

  return (
    <div className="space-y-6">
      <Toast feedback={feedback} onDismiss={() => setFeedback(null)} />

      <Card
        title="Data Kelas & Rombongan Belajar (Rombel)"
        description="Mendukung jenjang SD (1–6), SMP (VII–IX), serta SMA/SMK (X–XII) beserta penugasan wali kelas per tahun pelajaran aktif."
        action={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Kelas
            </Button>
          ) : undefined
        }
        noPadding
      >
        {/* Filter Bar */}
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 px-6 py-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari nama kelas atau rombel"
              placeholder="Cari nama kelas / rombel..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
            />
          </div>

          <select
            aria-label="Filter jenjang"
            value={filterLevel}
            onChange={(e) => {
              setFilterLevel(e.target.value);
              setFilterGrade('');
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
          >
            <option value="">Semua Jenjang (SD / SMP / SMA / SMK)</option>
            <option value="SD">SD</option>
            <option value="SMP">SMP</option>
            <option value="SMA">SMA</option>
            <option value="SMK">SMK</option>
          </select>

          <select
            aria-label="Filter tingkat"
            value={filterGrade}
            onChange={(e) => setFilterGrade(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
          >
            <option value="">Semua Tingkat</option>
            {gradeOptionsForFilter.map((g) => (
              <option key={g} value={g}>
                Tingkat {g}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="p-6">
            <LoadingState label="Memuat data kelas dan rombel..." />
          </div>
        ) : error ? (
          <div className="p-6">
            <ErrorState message={error} onRetry={loadClasses} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="Belum ada kelas/rombel sesuai filter"
            description="Tambahkan kelas baru atau ubah kriteria pencarian."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-6 py-3">Kelas</th>
                  <th className="px-6 py-3">Jenjang / Tingkat</th>
                  <th className="px-6 py-3">Wali Kelas (TA Aktif)</th>
                  <th className="px-6 py-3">Jumlah Siswa</th>
                  <th className="px-6 py-3">Status</th>
                  {canManage && <th className="px-6 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <p className="font-mono font-semibold text-slate-900">{item.name}</p>
                      {item.major_name && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.major_code} · {item.major_name}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-slate-700">
                      {item.education_level} · Tingkat {item.grade_level} · Rombel {item.rombel}
                    </td>
                    <td className="px-6 py-4 text-slate-700">
                      {item.homeroom_teacher_name ? (
                        <div>
                          <p className="font-medium text-slate-900">{item.homeroom_teacher_name}</p>
                          {item.active_academic_year_name && (
                            <p className="text-xs text-slate-500">TA {item.active_academic_year_name}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">Belum ditetapkan</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 font-mono text-slate-800">
                        <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {item.student_count}
                        {item.capacity ? ` / ${item.capacity}` : ''}
                      </span>
                    </td>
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
        title={editing ? `Ubah Kelas ${editing.name}` : 'Tambah Kelas / Rombel'}
        description="Penamaan rombel dinamis mengikuti jenjang (contoh: VII-A, VIII-B, XI-1 RPL)."
        size="lg"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Select
              label="Jenjang"
              options={[
                { value: 'SMP', label: 'SMP (VII–IX)' },
                { value: 'SD', label: 'SD (1–6)' },
                { value: 'SMA', label: 'SMA (X–XII)' },
                { value: 'SMK', label: 'SMK (X–XII)' },
              ]}
              value={form.education_level}
              onChange={(e) => handleLevelChange(e.target.value as EducationLevel)}
              error={fieldErrors.education_level}
            />
            <Select
              label="Tingkat"
              options={modalGradeOptions}
              value={form.grade_level}
              onChange={(e) => setForm((p) => ({ ...p, grade_level: e.target.value }))}
              error={fieldErrors.grade_level}
            />
            <Input
              label="Rombel"
              required
              placeholder="A, B, 1, 2..."
              value={form.rombel}
              onChange={(e) => setForm((p) => ({ ...p, rombel: e.target.value }))}
              error={fieldErrors.rombel}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Nama Kelas (Opsional — otomatis jika kosong)"
              placeholder={`${form.grade_level}-${form.rombel || 'A'}`}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              error={fieldErrors.name}
            />
            <Input
              label="Kapasitas Siswa (Opsional)"
              type="number"
              min={1}
              max={60}
              value={form.capacity}
              onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))}
              className="font-mono"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Wali Kelas (Tahun Pelajaran Aktif)"
              placeholder="— Belum ditetapkan —"
              options={teachers.map((t) => ({
                value: String(t.id),
                label: `${t.full_name}${t.subject ? ` (${t.subject})` : ''}`,
              }))}
              value={form.homeroom_teacher_id}
              onChange={(e) => setForm((p) => ({ ...p, homeroom_teacher_id: e.target.value }))}
            />
            <Select
              label="Jurusan / Kompetensi (Opsional)"
              placeholder="— Tanpa jurusan (Umum / SMP) —"
              options={majors.map((m) => ({
                value: String(m.id),
                label: `${m.code} — ${m.name}`,
              }))}
              value={form.major_id}
              onChange={(e) => setForm((p) => ({ ...p, major_id: e.target.value }))}
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-navy-800 focus:ring-navy-800"
            />
            Kelas aktif
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              Simpan Kelas
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Hapus Kelas / Rombel"
        message={`Hapus kelas ${deleteTarget?.name ?? ''}? Data kelas akan dihapus secara lunak (soft delete) tanpa menghilangkan histori siswa.`}
        confirmLabel="Ya, Hapus"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
