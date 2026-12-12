import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileWarning, Plus, Search } from 'lucide-react';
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
  PRIORITY_LABELS,
  PRIORITY_STYLES,
  REPORT_STATUS_LABELS,
  REPORTER_TYPE_LABELS,
  type CaseCategoryItem,
  type CasePriority,
  type ProblemReportItem,
  type ReporterType,
  type ReportStatus,
} from '../../types/coreBk';
import type { StudentListItem } from '../../types/masterData';

export function ProblemReportsPage() {
  const { user, can } = useAuth();
  const canCreate = can(PERMISSIONS.BK_PROBLEM_REPORTS_CREATE);
  const canReview = can(PERMISSIONS.BK_PROBLEM_REPORTS_UPDATE);
  const canCreateCase = can(PERMISSIONS.BK_CASES_CREATE);

  const [items, setItems] = useState<ProblemReportItem[]>([]);
  const [categories, setCategories] = useState<CaseCategoryItem[]>([]);
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal buat laporan baru
  const [createOpen, setCreateOpen] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [reportDate, setReportDate] = useState(new Date().toISOString().slice(0, 10));
  const [reporterType, setReporterType] = useState<ReporterType>('GURU_BK');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState<CasePriority>('SEDANG');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Modal tinjau / konversi menjadi kasus
  const [reviewItem, setReviewItem] = useState<ProblemReportItem | null>(null);
  const [reviewStatus, setReviewStatus] = useState<ReportStatus>('DITINJAU');
  const [reviewUrgency, setReviewUrgency] = useState<CasePriority>('SEDANG');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSaving, setReviewSaving] = useState(false);

  const loadReference = useCallback(async () => {
    try {
      const [cats, stuRes] = await Promise.all([
        coreBkService.listCategories(false),
        masterDataService.listStudents({ page: 1, limit: 50 }),
      ]);
      setCategories(cats);
      setStudents(stuRes.items);
    } catch {
      // Referensi akan dicoba ulang jika modal dibuka
    }
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await coreBkService.listProblemReports({
        page,
        limit: 15,
        search,
        status: statusFilter,
        urgency: urgencyFilter,
      });
      setItems(res.items);
      setTotalPages(res.pagination.total_pages);
      setTotal(res.pagination.total);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat daftar laporan masalah.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, urgencyFilter]);

  useEffect(() => {
    void loadReference();
  }, [loadReference]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const openCreateModal = () => {
    const roleDefault = (user?.role_code ?? 'LAINNYA') as ReporterType;
    setReporterType(roleDefault in REPORTER_TYPE_LABELS ? roleDefault : 'LAINNYA');
    setStudentId(students[0] ? String(students[0].id) : '');
    setCategoryId(categories[0] ? String(categories[0].id) : '');
    setReportDate(new Date().toISOString().slice(0, 10));
    setTitle('');
    setDescription('');
    setUrgency('SEDANG');
    setFormError(null);
    setCreateOpen(true);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await coreBkService.createProblemReport({
        student_id: Number.parseInt(studentId, 10),
        category_id: Number.parseInt(categoryId, 10),
        report_date: reportDate,
        reporter_type: reporterType,
        reporter_name: user?.full_name,
        title,
        description,
        urgency,
      });
      setCreateOpen(false);
      await loadReports();
    } catch (err) {
      setFormError(err instanceof ApiRequestError ? err.message : 'Gagal mengirim laporan masalah.');
    } finally {
      setSaving(false);
    }
  };

  const openReviewModal = (item: ProblemReportItem) => {
    setReviewItem(item);
    setReviewStatus(item.status === 'BARU' ? 'DITINJAU' : item.status);
    setReviewUrgency(item.urgency);
    setReviewNotes(item.review_notes ?? '');
    setReviewError(null);
  };

  const handleReviewSubmit = async (convertToCase: boolean) => {
    if (!reviewItem) return;
    setReviewError(null);
    setReviewSaving(true);
    try {
      await coreBkService.updateProblemReport(reviewItem.id, {
        status: convertToCase ? 'DIUBAH_MENJADI_KASUS' : reviewStatus,
        urgency: reviewUrgency,
        review_notes: reviewNotes,
        convert_to_case: convertToCase,
      });
      setReviewItem(null);
      await loadReports();
    } catch (err) {
      setReviewError(err instanceof ApiRequestError ? err.message : 'Gagal memproses laporan masalah.');
    } finally {
      setReviewSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Laporan Masalah Siswa</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pintu masuk pelaporan masalah sebelum ditinjau dan diputuskan Guru BK untuk ditindaklanjuti atau dibuka sebagai Kasus BK.
          </p>
        </div>
        {canCreate && (
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Buat Laporan Masalah
          </Button>
        )}
      </div>

      {/* Filter Bar */}
      <Card>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari laporan masalah"
              placeholder="Cari nomor laporan, judul, nama siswa, atau NIS..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
            />
          </div>
          <select
            aria-label="Filter status laporan"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
          >
            <option value="">Semua Status</option>
            {Object.entries(REPORT_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter urgensi laporan"
            value={urgencyFilter}
            onChange={(e) => {
              setUrgencyFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
          >
            <option value="">Semua Urgensi</option>
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading ? (
        <Card>
          <LoadingState label="Memuat daftar laporan masalah..." />
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={loadReports} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Belum ada laporan masalah"
            description="Laporan masalah yang sesuai filter atau cakupan peran Anda akan tampil di sini."
          />
        </Card>
      ) : (
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">No. Laporan</th>
                  <th className="px-4 py-3">Siswa &amp; Kelas</th>
                  <th className="px-4 py-3">Judul &amp; Kategori</th>
                  <th className="px-4 py-3">Pelapor</th>
                  <th className="px-4 py-3">Urgensi / Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-mono text-xs font-semibold text-navy-800">{rep.report_number}</p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">{rep.report_date}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-slate-900">{rep.student_name}</p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">
                        {rep.student_nis} · {rep.class_name || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-slate-900">{rep.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{rep.category_name}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-slate-700">
                      <p className="font-medium">{rep.reporter_name}</p>
                      <p className="text-slate-500">{REPORTER_TYPE_LABELS[rep.reporter_type] ?? rep.reporter_type}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs">
                      <p className={PRIORITY_STYLES[rep.urgency]}>{PRIORITY_LABELS[rep.urgency]}</p>
                      <p className="mt-0.5 text-slate-600">{REPORT_STATUS_LABELS[rep.status]}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {rep.converted_case_id && can(PERMISSIONS.BK_CASES_VIEW) && (
                          <Link
                            to={`/bk/kasus/${rep.converted_case_id}`}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-navy-800 hover:bg-slate-100"
                          >
                            Buka Kasus
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        )}
                        {canReview && !rep.converted_case_id && (
                          <Button type="button" variant="secondary" size="sm" onClick={() => openReviewModal(rep)}>
                            Tinjau
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span className="tabular-nums">Total {total} laporan masalah</span>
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

      {/* Modal Buat Laporan Masalah */}
      <Modal
        open={createOpen}
        size="lg"
        title="Buat Laporan Masalah Siswa"
        description="Laporan akan masuk ke daftar peninjauan Guru BK sebelum diputuskan apakah perlu dibuka sebagai Kasus BK."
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
              <label htmlFor="rep-student" className="block text-sm font-medium text-slate-800">
                Siswa (Master Data)
              </label>
              <select
                id="rep-student"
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
              <label htmlFor="rep-category" className="block text-sm font-medium text-slate-800">
                Kategori Masalah
              </label>
              <select
                id="rep-category"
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
            <Input
              label="Tanggal Laporan"
              type="date"
              required
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
            />
            <div className="space-y-1.5">
              <label htmlFor="rep-type" className="block text-sm font-medium text-slate-800">
                Sumber / Jenis Pelapor
              </label>
              <select
                id="rep-type"
                value={reporterType}
                onChange={(e) => setReporterType(e.target.value as ReporterType)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {Object.entries(REPORTER_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="rep-urgency" className="block text-sm font-medium text-slate-800">
                Tingkat Urgensi
              </label>
              <select
                id="rep-urgency"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as CasePriority)}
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

          <Input
            label="Judul Laporan"
            required
            placeholder="Ringkasan singkat permasalahan yang diamati"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div className="space-y-1.5">
            <label htmlFor="rep-desc" className="block text-sm font-medium text-slate-800">
              Deskripsi Laporan
            </label>
            <textarea
              id="rep-desc"
              required
              rows={4}
              placeholder="Uraikan kronologi singkat, konteks kejadian, dan informasi pendukung bagi Guru BK..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={saving}>
              Kirim Laporan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Tinjau & Konversi Menjadi Kasus BK */}
      <Modal
        open={Boolean(reviewItem)}
        size="lg"
        title="Tinjau Laporan Masalah"
        description={reviewItem ? `${reviewItem.report_number} · ${reviewItem.student_name} (${reviewItem.class_name || '—'})` : undefined}
        onClose={() => setReviewItem(null)}
      >
        {reviewItem && (
          <div className="space-y-4">
            {reviewError && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                {reviewError}
              </div>
            )}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <FileWarning className="h-4 w-4 text-navy-800" aria-hidden="true" />
                {reviewItem.title}
              </div>
              <p className="mt-2 whitespace-pre-line text-slate-700">{reviewItem.description}</p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="rev-status" className="block text-sm font-medium text-slate-800">
                  Status Peninjauan
                </label>
                <select
                  id="rev-status"
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value as ReportStatus)}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="DITINJAU">Ditinjau</option>
                  <option value="DITINDAKLANJUTI">Ditindaklanjuti (Tanpa Kasus)</option>
                  <option value="DITUTUP">Ditutup</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="rev-urgency" className="block text-sm font-medium text-slate-800">
                  Evaluasi Urgensi / Prioritas
                </label>
                <select
                  id="rev-urgency"
                  value={reviewUrgency}
                  onChange={(e) => setReviewUrgency(e.target.value as CasePriority)}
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
              <label htmlFor="rev-notes" className="block text-sm font-medium text-slate-800">
                Catatan Peninjauan Guru BK
              </label>
              <textarea
                id="rev-notes"
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Alasan keputusan peninjauan atau langkah awal penanganan..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setReviewItem(null)}>
                Batal
              </Button>
              <Button type="button" variant="secondary" loading={reviewSaving} onClick={() => void handleReviewSubmit(false)}>
                Simpan Status
              </Button>
              {canCreateCase && (
                <Button type="button" loading={reviewSaving} onClick={() => void handleReviewSubmit(true)}>
                  Konversi Menjadi Kasus BK
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
