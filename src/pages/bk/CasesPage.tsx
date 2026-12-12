import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus, Search, Shield } from 'lucide-react';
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
import { masterDataService } from '../../services/masterDataService';
import { ApiRequestError } from '../../types/api';
import {
  CASE_STATUS_LABELS,
  PRIORITY_LABELS,
  PRIORITY_STYLES,
  type BkCaseItem,
  type CaseCategoryItem,
  type CasePriority,
} from '../../types/coreBk';
import type { ClassItem, StudentListItem } from '../../types/masterData';

interface CasesPageProps {
  activeOnly?: boolean;
}

export function CasesPage({ activeOnly = false }: CasesPageProps) {
  const { can } = useAuth();
  const canCreate = can(PERMISSIONS.BK_CASES_CREATE);

  const [items, setItems] = useState<BkCaseItem[]>([]);
  const [categories, setCategories] = useState<CaseCategoryItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [students, setStudents] = useState<StudentListItem[]>([]);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [priority, setPriority] = useState<CasePriority>('SEDANG');
  const [title, setTitle] = useState('');
  const [initialDescription, setInitialDescription] = useState('');
  const [identification, setIdentification] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadRefs = useCallback(async () => {
    try {
      const [cats, clsList, stuRes] = await Promise.all([
        coreBkService.listCategories(false),
        can(PERMISSIONS.CLASSES_VIEW) ? masterDataService.listClasses() : Promise.resolve([]),
        masterDataService.listStudents({ page: 1, limit: 50 }),
      ]);
      setCategories(cats);
      setClasses(clsList);
      setStudents(stuRes.items);
    } catch {
      // Abaikan jika sebagian referensi terbatas oleh peran
    }
  }, [can]);

  const loadCases = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await coreBkService.listCases({
        page,
        limit: 15,
        search,
        category_id: categoryFilter,
        priority: priorityFilter,
        status: statusFilter,
        active_only: activeOnly ? 1 : 0,
        grade_level: gradeFilter,
        class_id: classFilter,
        date_from: dateFrom,
        date_to: dateTo,
      });
      setItems(res.items);
      setTotalPages(res.pagination.total_pages);
      setTotal(res.pagination.total);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat daftar kasus BK.');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter, priorityFilter, statusFilter, activeOnly, gradeFilter, classFilter, dateFrom, dateTo]);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    setPage(1);
    setStatusFilter('');
  }, [activeOnly]);

  useEffect(() => {
    void loadCases();
  }, [loadCases]);

  const openCreateModal = () => {
    setStudentId(students[0] ? String(students[0].id) : '');
    setCategoryId(categories[0] ? String(categories[0].id) : '');
    setPriority('SEDANG');
    setTitle('');
    setInitialDescription('');
    setIdentification('');
    setFormError(null);
    setCreateOpen(true);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await coreBkService.createCase({
        student_id: Number.parseInt(studentId, 10),
        category_id: Number.parseInt(categoryId, 10),
        priority,
        title,
        initial_description: initialDescription,
        identification: identification || undefined,
      });
      setCreateOpen(false);
      await loadCases();
    } catch (err) {
      setFormError(err instanceof ApiRequestError ? err.message : 'Gagal membuka kasus BK baru.');
    } finally {
      setSaving(false);
    }
  };

  const hasSummaryOnly = items.some((c) => c.access_level === 'SUMMARY_ONLY');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {activeOnly ? 'Kasus BK Aktif' : 'Semua Kasus BK'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {activeOnly
              ? 'Daftar kasus siswa yang sedang dalam tahap identifikasi, penanganan, tindak lanjut, atau monitoring.'
              : 'Seluruh histori kasus BK lintas status terhubung langsung dengan Master Data Siswa.'}
          </p>
        </div>
        {canCreate && (
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Buka Kasus Baru
          </Button>
        )}
      </div>

      {hasSummaryOnly && (
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
          <Shield className="mt-0.5 h-4 w-4 shrink-0 text-navy-800" aria-hidden="true" />
          <p>
            Sesuai kebijakan privasi data konseling, peran Anda hanya menampilkan ringkasan status kasus tanpa isi catatan rahasia Guru BK.
          </p>
        </div>
      )}

      {/* Search & Multi-Filter */}
      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari kasus BK"
              placeholder="Cari nomor kasus, nama siswa, NIS/NISN, atau judul..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900"
            />
          </div>
          <select
            aria-label="Filter kategori kasus"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
          >
            <option value="">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter prioritas kasus"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
          >
            <option value="">Semua Prioritas</option>
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          {!activeOnly && (
            <select
              aria-label="Filter status kasus"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
            >
              <option value="">Semua Status</option>
              {Object.entries(CASE_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter tingkat kelas"
            value={gradeFilter}
            onChange={(e) => {
              setGradeFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
          >
            <option value="">Semua Tingkat</option>
            <option value="VII">Tingkat VII</option>
            <option value="VIII">Tingkat VIII</option>
            <option value="IX">Tingkat IX</option>
          </select>

          {classes.length > 0 && (
            <select
              aria-label="Filter kelas"
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
            >
              <option value="">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              aria-label="Dari tanggal"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
            />
            <input
              type="date"
              aria-label="Sampai tanggal"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
            />
          </div>
        </div>
      </Card>

      {loading ? (
        <Card>
          <LoadingState label="Memuat daftar kasus BK..." />
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={loadCases} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Tidak ada kasus ditemukan"
            description="Ubah filter pencarian atau buka kasus baru dari laporan masalah siswa."
          />
        </Card>
      ) : (
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">No. Kasus</th>
                  <th className="px-4 py-3">Siswa &amp; Kelas</th>
                  <th className="px-4 py-3">Judul &amp; Kategori</th>
                  <th className="px-4 py-3">Prioritas / Status</th>
                  <th className="px-4 py-3">Guru BK</th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-mono text-xs font-semibold text-navy-800">{item.case_number}</p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">{item.opened_at.slice(0, 10)}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <Link to={`/master-data/siswa/${item.student_id}`} className="font-medium text-slate-900 hover:text-navy-800 hover:underline">
                        {item.student_name}
                      </Link>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">
                        {item.student_nis} · {item.class_name || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-slate-900">{item.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{item.category_name}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs">
                      <p className={PRIORITY_STYLES[item.priority]}>{PRIORITY_LABELS[item.priority]}</p>
                      <p className="mt-0.5 text-slate-700">{CASE_STATUS_LABELS[item.status]}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-slate-700">
                      {item.counselor_name || 'Belum ditetapkan'}
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      <Link
                        to={`/bk/kasus/${item.id}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-navy-800 hover:bg-slate-100"
                      >
                        Detail
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span className="tabular-nums">Total {total} kasus</span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Sebelumnya
              </Button>
              <span className="font-mono tabular-nums">
                {page} / {totalPages}
              </span>
              <Button type="button" variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Berikutnya
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Modal
        open={createOpen}
        size="lg"
        title="Buka Kasus BK Baru"
        description="Gunakan siswa dari Master Data. Satu siswa dapat memiliki lebih dari satu kasus sepanjang riwayat sekolah."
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
              <label htmlFor="case-student" className="block text-sm font-medium text-slate-800">
                Siswa
              </label>
              <select
                id="case-student"
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">Pilih siswa...</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.nis} · {s.class_name || '—'})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="case-cat" className="block text-sm font-medium text-slate-800">
                Kategori Masalah
              </label>
              <select
                id="case-cat"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">Pilih kategori...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                label="Judul Kasus"
                required
                placeholder="Judul singkat dan jelas untuk kasus BK"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="case-prio" className="block text-sm font-medium text-slate-800">
                Prioritas
              </label>
              <select
                id="case-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as CasePriority)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="case-desc" className="block text-sm font-medium text-slate-800">
              Deskripsi Awal Kasus
            </label>
            <textarea
              id="case-desc"
              required
              rows={3}
              value={initialDescription}
              onChange={(e) => setInitialDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="case-ident" className="block text-sm font-medium text-slate-800">
              Identifikasi Awal (Opsional · Rahasia BK)
            </label>
            <textarea
              id="case-ident"
              rows={3}
              value={identification}
              onChange={(e) => setIdentification(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={saving}>
              Simpan Kasus
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
