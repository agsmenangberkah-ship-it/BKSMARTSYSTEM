import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Plus, Search, Users } from 'lucide-react';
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
  SERVICE_SLUG_TO_TYPE,
  SERVICE_TYPE_LABELS,
  type BkCaseItem,
  type BkServiceItem,
  type ServiceType,
} from '../../types/coreBk';
import type { ClassItem, StudentListItem } from '../../types/masterData';

export function ServicesPage() {
  const { typeSlug } = useParams<{ typeSlug: string }>();
  const serviceType: ServiceType = (typeSlug && SERVICE_SLUG_TO_TYPE[typeSlug]) || 'BIMBINGAN_KLASIKAL';
  const serviceLabel = SERVICE_TYPE_LABELS[serviceType];
  const isClassical = serviceType === 'BIMBINGAN_KLASIKAL';

  const { can } = useAuth();
  const canCreate = can(PERMISSIONS.BK_SERVICES_CREATE);
  const canUpdate = can(PERMISSIONS.BK_SERVICES_UPDATE);

  const [items, setItems] = useState<BkServiceItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [cases, setCases] = useState<BkCaseItem[]>([]);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BkServiceItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [serviceDate, setServiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('08:45');
  const [location, setLocation] = useState('Ruang Kelas / Ruang BK');
  const [classId, setClassId] = useState('');
  const [caseId, setCaseId] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [resultSummary, setResultSummary] = useState('');
  const [followUpPlan, setFollowUpPlan] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadRefs = useCallback(async () => {
    try {
      const [clsList, stuRes, caseRes] = await Promise.all([
        can(PERMISSIONS.CLASSES_VIEW) ? masterDataService.listClasses() : Promise.resolve([]),
        can(PERMISSIONS.STUDENTS_VIEW)
          ? masterDataService.listStudents({ page: 1, limit: 100 })
          : Promise.resolve({ items: [], pagination: { page: 1, limit: 100, total: 0, total_pages: 1 } }),
        can(PERMISSIONS.BK_CASES_VIEW)
          ? coreBkService.listCases({ page: 1, limit: 50, active_only: 1 })
          : Promise.resolve({ items: [], pagination: { page: 1, limit: 50, total: 0, total_pages: 1 } }),
      ]);
      setClasses(clsList);
      setStudents(stuRes.items);
      setCases(caseRes.items);
    } catch {
      // Abaikan jika referensi sebagian terbatas
    }
  }, [can]);

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await coreBkService.listServices({
        page,
        limit: 15,
        service_type: serviceType,
        search,
      });
      setItems(res.items);
      setTotalPages(res.pagination.total_pages);
      setTotal(res.pagination.total);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat daftar layanan BK.');
    } finally {
      setLoading(false);
    }
  }, [page, search, serviceType]);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    setPage(1);
    setSearch('');
  }, [serviceType]);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  const openCreateModal = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setServiceDate(new Date().toISOString().slice(0, 10));
    setStartTime('08:00');
    setEndTime('08:45');
    setLocation(isClassical ? 'Ruang Kelas' : 'Ruang BK SMPN 1 Tanjungsari');
    setClassId(isClassical && classes[0] ? String(classes[0].id) : '');
    setCaseId('');
    setSelectedStudentIds([]);
    setResultSummary('');
    setFollowUpPlan('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: BkServiceItem) => {
    setEditing(item);
    setTitle(item.title);
    setDescription(item.description);
    setServiceDate(item.service_date);
    setStartTime(item.start_time.slice(0, 5));
    setEndTime(item.end_time ? item.end_time.slice(0, 5) : '');
    setLocation(item.location ?? '');
    setClassId(item.class_id ? String(item.class_id) : '');
    setCaseId(item.case_id ? String(item.case_id) : '');
    setSelectedStudentIds(item.participants.map((p) => p.student_id));
    setResultSummary(item.result_summary ?? '');
    setFollowUpPlan(item.follow_up_plan ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const toggleStudent = (id: number) => {
    setSelectedStudentIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        service_type: serviceType,
        class_id: classId ? Number.parseInt(classId, 10) : null,
        case_id: caseId ? Number.parseInt(caseId, 10) : null,
        title,
        description,
        service_date: serviceDate,
        start_time: startTime,
        end_time: endTime || null,
        location: location || null,
        result_summary: resultSummary || null,
        follow_up_plan: followUpPlan || null,
        participant_student_ids: selectedStudentIds,
      };
      if (editing) {
        await coreBkService.updateService(editing.id, payload);
      } else {
        await coreBkService.createService(payload);
      }
      setModalOpen(false);
      await loadServices();
    } catch (err) {
      setFormError(err instanceof ApiRequestError ? err.message : 'Gagal menyimpan layanan BK.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Layanan {serviceLabel}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pencatatan pelaksanaan layanan {serviceLabel.toLowerCase()} terpisah dari dokumentasi sesi konseling rahasia.
          </p>
        </div>
        {canCreate && (
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Catat {serviceLabel}
          </Button>
        )}
      </div>

      <Card>
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label={`Cari layanan ${serviceLabel}`}
            placeholder="Cari nomor layanan, judul, atau lokasi..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900"
          />
        </div>
      </Card>

      {loading ? (
        <Card>
          <LoadingState label={`Memuat daftar layanan ${serviceLabel}...`} />
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={loadServices} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title={`Belum ada layanan ${serviceLabel}`}
            description="Catat pelaksanaan layanan BK untuk melengkapi riwayat layanan siswa dan kelas."
          />
        </Card>
      ) : (
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">Nomor &amp; Waktu</th>
                  <th className="px-4 py-3">Judul &amp; Deskripsi</th>
                  <th className="px-4 py-3">Sasaran / Peserta</th>
                  <th className="px-4 py-3">Pelaksana</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-mono text-xs font-semibold text-navy-800">{item.service_number}</p>
                      <p className="mt-0.5 font-mono text-xs text-slate-600">
                        {item.service_date} · {item.start_time.slice(0, 5)}
                      </p>
                      {item.location && <p className="mt-0.5 text-xs text-slate-500">{item.location}</p>}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-slate-900">{item.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.description}</p>
                      {item.case_id && (
                        <Link
                          to={`/bk/kasus/${item.case_id}`}
                          className="mt-1 inline-block font-mono text-xs font-medium text-navy-800 hover:underline"
                        >
                          Kasus: {item.case_number || `#${item.case_id}`}
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs">
                      {item.class_name && (
                        <p className="font-mono font-semibold text-navy-800">Kelas {item.class_name}</p>
                      )}
                      {item.participants.length > 0 ? (
                        <div className="mt-0.5">
                          <p className="inline-flex items-center gap-1 font-medium text-slate-800">
                            <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            {item.participants.length} siswa
                          </p>
                          <p className="text-slate-600">
                            {item.participants
                              .slice(0, 2)
                              .map((p) => p.student_name)
                              .join(', ')}
                            {item.participants.length > 2 ? ` +${item.participants.length - 2}` : ''}
                          </p>
                        </div>
                      ) : !item.class_name ? (
                        <span className="text-slate-500">Umum / Seluruh sasaran</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-slate-700">{item.counselor_name}</td>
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
            <span className="tabular-nums">Total {total} layanan</span>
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
        title={editing ? `Ubah Layanan ${editing.service_number}` : `Catat Layanan ${serviceLabel}`}
        description="Lengkapi tanggal, sasaran kelas/siswa, serta ringkasan hasil pelaksanaan."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {formError}
            </div>
          )}

          <Input
            label="Judul / Topik Layanan"
            required
            placeholder={`Contoh: ${serviceLabel} etika pergaulan & kedisiplinan`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Tanggal"
              type="date"
              required
              value={serviceDate}
              onChange={(e) => setServiceDate(e.target.value)}
            />
            <Input
              label="Jam Mulai"
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
            <Input
              label="Jam Selesai"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Lokasi"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ruang Kelas / Aula / Ruang BK"
            />
            <div className="space-y-1.5">
              <label htmlFor="svc-class" className="block text-sm font-medium text-slate-800">
                Kelas Sasaran {isClassical ? '(Disarankan)' : '(Opsional)'}
              </label>
              <select
                id="svc-class"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">Tidak spesifik kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Tingkat {c.grade_level})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {cases.length > 0 && (
            <div className="space-y-1.5">
              <label htmlFor="svc-case" className="block text-sm font-medium text-slate-800">
                Hubungkan ke Kasus BK (Opsional)
              </label>
              <select
                id="svc-case"
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">Layanan reguler / tanpa kasus</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.case_number} — {c.student_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="svc-desc" className="block text-sm font-medium text-slate-800">
              Deskripsi / Materi Layanan
            </label>
            <textarea
              id="svc-desc"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
            />
          </div>

          {students.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-slate-800">Peserta Siswa (Opsional)</label>
                <span className="font-mono text-xs text-slate-600 tabular-nums">
                  {selectedStudentIds.length} dipilih
                </span>
              </div>
              <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-3">
                {students.map((s) => (
                  <label key={s.id} className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-800">
                    <input
                      type="checkbox"
                      checked={selectedStudentIds.includes(s.id)}
                      onChange={() => toggleStudent(s.id)}
                      className="h-4 w-4 rounded border-slate-300 text-navy-800"
                    />
                    <span>{s.full_name}</span>
                    <span className="font-mono text-xs text-slate-500">({s.class_name || '—'})</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="svc-res" className="block text-sm font-medium text-slate-800">
                Ringkasan Hasil (Opsional)
              </label>
              <textarea
                id="svc-res"
                rows={2}
                value={resultSummary}
                onChange={(e) => setResultSummary(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="svc-fu" className="block text-sm font-medium text-slate-800">
                Rencana Tindak Lanjut (Opsional)
              </label>
              <textarea
                id="svc-fu"
                rows={2}
                value={followUpPlan}
                onChange={(e) => setFollowUpPlan(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Simpan Perubahan' : 'Simpan Layanan'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
