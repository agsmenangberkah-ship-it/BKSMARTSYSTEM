import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Plus, Search, Trash2, UserMinus, UserPlus, Users } from 'lucide-react';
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
import type {
  AttendanceStatus,
  BkCaseItem,
  ConfidentialityLevel,
  CounselingSessionItem,
  CounselingType,
} from '../../types/coreBk';
import type { StudentListItem } from '../../types/masterData';

interface CounselingPageProps {
  sessionType: CounselingType;
}

const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  HADIR: 'Hadir',
  IZIN: 'Izin',
  TIDAK_HADIR: 'Tidak Hadir',
};

const CONFIDENTIALITY_LABELS: Record<ConfidentialityLevel, string> = {
  INTERNAL_BK: 'Internal BK',
  RESTRICTED: 'Sangat Rahasia',
};

export function CounselingPage({ sessionType }: CounselingPageProps) {
  const { can } = useAuth();
  const canCreate = can(PERMISSIONS.BK_COUNSELING_CREATE);
  const canUpdate = can(PERMISSIONS.BK_COUNSELING_UPDATE);
  const canDelete = can(PERMISSIONS.BK_COUNSELING_DELETE);

  const [items, setItems] = useState<CounselingSessionItem[]>([]);
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [cases, setCases] = useState<BkCaseItem[]>([]);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CounselingSessionItem | null>(null);
  const [caseId, setCaseId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('09:45');
  const [location, setLocation] = useState('Ruang BK SMPN 1 Tanjungsari');
  const [topic, setTopic] = useState('');
  const [processSummary, setProcessSummary] = useState('');
  const [resultSummary, setResultSummary] = useState('');
  const [followUpPlan, setFollowUpPlan] = useState('');
  const [confidentiality, setConfidentiality] = useState<ConfidentialityLevel>('INTERNAL_BK');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Detail & Group Participant modal state
  const [detailSession, setDetailSession] = useState<CounselingSessionItem | null>(null);
  const [addStudentId, setAddStudentId] = useState('');
  const [addAttendance, setAddAttendance] = useState<AttendanceStatus>('HADIR');
  const [addParticipantNote, setAddParticipantNote] = useState('');
  const [participantBusy, setParticipantBusy] = useState(false);
  const [participantError, setParticipantError] = useState<string | null>(null);

  const isGroup = sessionType === 'KELOMPOK';

  const loadRefs = useCallback(async () => {
    try {
      const [stuRes, caseRes] = await Promise.all([
        masterDataService.listStudents({ page: 1, limit: 100 }),
        can(PERMISSIONS.BK_CASES_VIEW)
          ? coreBkService.listCases({ page: 1, limit: 50, active_only: 1 })
          : Promise.resolve({ items: [], pagination: { page: 1, limit: 50, total: 0, total_pages: 1 } }),
      ]);
      setStudents(stuRes.items);
      setCases(caseRes.items);
    } catch {
      // Abaikan jika referensi sebagian terbatas
    }
  }, [can]);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await coreBkService.listCounseling({
        page,
        limit: 15,
        session_type: sessionType,
        search,
      });
      setItems(res.items);
      setTotalPages(res.pagination.total_pages);
      setTotal(res.pagination.total);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat daftar sesi konseling.');
    } finally {
      setLoading(false);
    }
  }, [page, search, sessionType]);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    setPage(1);
    setSearch('');
  }, [sessionType]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const openCreateModal = () => {
    setEditing(null);
    setCaseId('');
    setStudentId(students[0] ? String(students[0].id) : '');
    setSelectedStudentIds(students.slice(0, 2).map((s) => s.id));
    setSessionDate(new Date().toISOString().slice(0, 10));
    setStartTime('09:00');
    setEndTime('09:45');
    setLocation('Ruang BK SMPN 1 Tanjungsari');
    setTopic('');
    setProcessSummary('');
    setResultSummary('');
    setFollowUpPlan('');
    setConfidentiality('INTERNAL_BK');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (session: CounselingSessionItem) => {
    setEditing(session);
    setCaseId(session.case_id ? String(session.case_id) : '');
    setStudentId(session.student_id ? String(session.student_id) : '');
    setSelectedStudentIds(session.participants.map((p) => p.student_id));
    setSessionDate(session.session_date);
    setStartTime(session.start_time.slice(0, 5));
    setEndTime(session.end_time ? session.end_time.slice(0, 5) : '');
    setLocation(session.location ?? '');
    setTopic(session.topic);
    setProcessSummary(session.process_summary);
    setResultSummary(session.result_summary ?? '');
    setFollowUpPlan(session.follow_up_plan ?? '');
    setConfidentiality(session.confidentiality_level);
    setFormError(null);
    setModalOpen(true);
  };

  const toggleGroupStudent = (id: number) => {
    setSelectedStudentIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!editing && isGroup && selectedStudentIds.length < 2) {
      setFormError('Konseling kelompok minimal melibatkan 2 peserta siswa.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await coreBkService.updateCounseling(editing.id, {
          session_date: sessionDate,
          start_time: startTime,
          end_time: endTime || null,
          location: location || null,
          topic,
          process_summary: processSummary,
          result_summary: resultSummary || null,
          follow_up_plan: followUpPlan || null,
          confidentiality_level: confidentiality,
        });
      } else {
        await coreBkService.createCounseling({
          session_type: sessionType,
          case_id: caseId ? Number.parseInt(caseId, 10) : null,
          student_id: !isGroup && studentId ? Number.parseInt(studentId, 10) : null,
          participant_student_ids: isGroup ? selectedStudentIds : [],
          session_date: sessionDate,
          start_time: startTime,
          end_time: endTime || null,
          location: location || 'Ruang BK',
          topic,
          process_summary: processSummary,
          result_summary: resultSummary || null,
          follow_up_plan: followUpPlan || null,
          confidentiality_level: confidentiality,
        });
      }
      setModalOpen(false);
      await loadSessions();
    } catch (err) {
      setFormError(err instanceof ApiRequestError ? err.message : 'Gagal menyimpan sesi konseling.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (session: CounselingSessionItem) => {
    try {
      await coreBkService.deleteCounseling(session.id);
      if (detailSession?.id === session.id) {
        setDetailSession(null);
      }
      await loadSessions();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal menghapus sesi konseling.');
    }
  };

  const openDetailModal = (session: CounselingSessionItem) => {
    setDetailSession(session);
    const existingIds = new Set(session.participants.map((p) => p.student_id));
    const firstAvailable = students.find((s) => !existingIds.has(s.id));
    setAddStudentId(firstAvailable ? String(firstAvailable.id) : '');
    setAddAttendance('HADIR');
    setAddParticipantNote('');
    setParticipantError(null);
  };

  const handleAddParticipant = async (e: FormEvent) => {
    e.preventDefault();
    if (!detailSession || !addStudentId) return;
    setParticipantError(null);
    setParticipantBusy(true);
    try {
      const updatedParticipants = await coreBkService.addCounselingParticipant(detailSession.id, {
        student_id: Number.parseInt(addStudentId, 10),
        attendance_status: addAttendance,
        participant_note: addParticipantNote.trim() || undefined,
      });
      const updatedSession: CounselingSessionItem = {
        ...detailSession,
        participants: updatedParticipants,
        participant_count: updatedParticipants.length,
      };
      setDetailSession(updatedSession);
      setItems((prev) => prev.map((it) => (it.id === updatedSession.id ? updatedSession : it)));
      const used = new Set(updatedParticipants.map((p) => p.student_id));
      const nextAvail = students.find((s) => !used.has(s.id));
      setAddStudentId(nextAvail ? String(nextAvail.id) : '');
      setAddParticipantNote('');
    } catch (err) {
      setParticipantError(err instanceof ApiRequestError ? err.message : 'Gagal menambah peserta sesi.');
    } finally {
      setParticipantBusy(false);
    }
  };

  const handleRemoveParticipant = async (studentIdToRemove: number) => {
    if (!detailSession) return;
    setParticipantError(null);
    setParticipantBusy(true);
    try {
      const updatedParticipants = await coreBkService.removeCounselingParticipant(
        detailSession.id,
        studentIdToRemove
      );
      const updatedSession: CounselingSessionItem = {
        ...detailSession,
        participants: updatedParticipants,
        participant_count: updatedParticipants.length,
      };
      setDetailSession(updatedSession);
      setItems((prev) => prev.map((it) => (it.id === updatedSession.id ? updatedSession : it)));
    } catch (err) {
      setParticipantError(err instanceof ApiRequestError ? err.message : 'Gagal menghapus peserta sesi.');
    } finally {
      setParticipantBusy(false);
    }
  };

  const availableToAdd = detailSession
    ? students.filter((s) => !detailSession.participants.some((p) => p.student_id === s.id))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {isGroup ? 'Konseling Kelompok' : 'Konseling Individu'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isGroup
              ? 'Dokumentasi sesi konseling kelompok dengan manajemen peserta multi-siswa tanpa duplikasi sesi.'
              : 'Dokumentasi sesi konseling individu rahasia yang terhubung ke Master Data Siswa dan Kasus BK.'}
          </p>
        </div>
        {canCreate && (
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {isGroup ? 'Catat Konseling Kelompok' : 'Catat Konseling Individu'}
          </Button>
        )}
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-navy-800" aria-hidden="true" />
        <p>
          <strong>Data Sensitif Rahasia BK:</strong> Isi proses dan hasil konseling hanya dapat diakses oleh Guru BK
          dan Super Admin. Audit log mencatat metadata aksi tanpa menyalin teks catatan konseling.
        </p>
      </div>

      <Card>
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Cari sesi konseling"
            placeholder="Cari nomor sesi, topik, atau nama siswa..."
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
          <LoadingState label="Memuat daftar sesi konseling..." />
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={loadSessions} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title={`Belum ada sesi ${isGroup ? 'konseling kelompok' : 'konseling individu'}`}
            description="Catat sesi baru melalui tombol di kanan atas untuk memulai dokumentasi konseling."
          />
        </Card>
      ) : (
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">Sesi &amp; Waktu</th>
                  <th className="px-4 py-3">{isGroup ? 'Peserta Kelompok' : 'Siswa'}</th>
                  <th className="px-4 py-3">Topik &amp; Kasus Terkait</th>
                  <th className="px-4 py-3">Kerahasiaan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-mono text-xs font-semibold text-navy-800">{item.session_number}</p>
                      <p className="mt-0.5 font-mono text-xs text-slate-600">
                        {item.session_date} · {item.start_time.slice(0, 5)}
                        {item.end_time ? `–${item.end_time.slice(0, 5)}` : ''}
                      </p>
                      {item.location && <p className="mt-0.5 text-xs text-slate-500">{item.location}</p>}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      {isGroup ? (
                        <div>
                          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                            <Users className="h-3.5 w-3.5 text-navy-800" aria-hidden="true" />
                            {item.participants.length} siswa peserta
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {item.participants
                              .slice(0, 3)
                              .map((p) => p.student_name)
                              .join(', ')}
                            {item.participants.length > 3 ? ` +${item.participants.length - 3} lainnya` : ''}
                          </p>
                        </div>
                      ) : item.student_id ? (
                        <div>
                          <Link
                            to={`/master-data/siswa/${item.student_id}`}
                            className="font-medium text-slate-900 hover:text-navy-800 hover:underline"
                          >
                            {item.student_name}
                          </Link>
                          <p className="mt-0.5 font-mono text-xs text-slate-500">
                            {item.student_nis} · {item.class_name || '—'}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-slate-900">{item.topic}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.process_summary}</p>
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
                      <p className="font-medium text-slate-800">
                        {CONFIDENTIALITY_LABELS[item.confidentiality_level]}
                      </p>
                      <p className="mt-0.5 text-slate-500">{item.counselor_name}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button type="button" variant="secondary" size="sm" onClick={() => openDetailModal(item)}>
                          {isGroup ? 'Detail & Peserta' : 'Detail'}
                        </Button>
                        {canUpdate && (
                          <Button type="button" variant="ghost" size="sm" onClick={() => openEditModal(item)}>
                            Ubah
                          </Button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(item)}
                            aria-label={`Hapus sesi ${item.session_number}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span className="tabular-nums">Total {total} sesi konseling</span>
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

      {/* Modal Tambah / Ubah Sesi Konseling */}
      <Modal
        open={modalOpen}
        size="lg"
        title={
          editing
            ? `Ubah Sesi ${editing.session_number}`
            : isGroup
              ? 'Catat Sesi Konseling Kelompok'
              : 'Catat Sesi Konseling Individu'
        }
        description="Catatan ini tersimpan sebagai data sensitif BK dan dilindungi kebijakan privasi."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {formError}
            </div>
          )}

          {!editing && !isGroup && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="csl-student" className="block text-sm font-medium text-slate-800">
                  Siswa
                </label>
                <select
                  id="csl-student"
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
                <label htmlFor="csl-case" className="block text-sm font-medium text-slate-800">
                  Hubungkan Kasus BK (Opsional)
                </label>
                <select
                  id="csl-case"
                  value={caseId}
                  onChange={(e) => setCaseId(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">Tanpa kasus terkait</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.case_number} — {c.student_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {!editing && isGroup && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-slate-800">
                  Pilih Peserta Kelompok (Minimal 2 Siswa)
                </label>
                <span className="font-mono text-xs text-slate-600 tabular-nums">
                  {selectedStudentIds.length} dipilih
                </span>
              </div>
              <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-3">
                {students.map((s) => (
                  <label key={s.id} className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-800">
                    <input
                      type="checkbox"
                      checked={selectedStudentIds.includes(s.id)}
                      onChange={() => toggleGroupStudent(s.id)}
                      className="h-4 w-4 rounded border-slate-300 text-navy-800"
                    />
                    <span>{s.full_name}</span>
                    <span className="font-mono text-xs text-slate-500">
                      ({s.nis} · {s.class_name || '—'})
                    </span>
                  </label>
                ))}
              </div>
              <div className="space-y-1.5">
                <label htmlFor="csl-grp-case" className="block text-sm font-medium text-slate-800">
                  Hubungkan Kasus BK (Opsional)
                </label>
                <select
                  id="csl-grp-case"
                  value={caseId}
                  onChange={(e) => setCaseId(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">Tanpa kasus terkait</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.case_number} — {c.student_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Tanggal Sesi"
              type="date"
              required
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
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
              label="Lokasi Pelaksanaan"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ruang BK SMPN 1 Tanjungsari"
            />
            <div className="space-y-1.5">
              <label htmlFor="csl-conf" className="block text-sm font-medium text-slate-800">
                Level Kerahasiaan
              </label>
              <select
                id="csl-conf"
                value={confidentiality}
                onChange={(e) => setConfidentiality(e.target.value as ConfidentialityLevel)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="INTERNAL_BK">Internal BK</option>
                <option value="RESTRICTED">Sangat Rahasia (Restricted)</option>
              </select>
            </div>
          </div>

          <Input
            label="Topik Konseling"
            required
            placeholder="Contoh: Manajemen kecemasan belajar atau mediasi pertemanan"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />

          <div className="space-y-1.5">
            <label htmlFor="csl-proc" className="block text-sm font-medium text-slate-800">
              Ringkasan Proses Konseling
            </label>
            <textarea
              id="csl-proc"
              required
              rows={3}
              value={processSummary}
              onChange={(e) => setProcessSummary(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="csl-res" className="block text-sm font-medium text-slate-800">
                Hasil Konseling (Opsional)
              </label>
              <textarea
                id="csl-res"
                rows={2}
                value={resultSummary}
                onChange={(e) => setResultSummary(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="csl-fu" className="block text-sm font-medium text-slate-800">
                Rencana Tindak Lanjut (Opsional)
              </label>
              <textarea
                id="csl-fu"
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
              {editing ? 'Simpan Perubahan' : 'Simpan Sesi Konseling'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Detail & Manajemen Peserta Kelompok */}
      <Modal
        open={Boolean(detailSession)}
        size="xl"
        title={detailSession ? `Detail Sesi ${detailSession.session_number}` : 'Detail Sesi'}
        description={
          detailSession
            ? `${detailSession.topic} · ${detailSession.session_date} (${detailSession.start_time.slice(0, 5)})`
            : undefined
        }
        onClose={() => setDetailSession(null)}
      >
        {detailSession && (
          <div className="space-y-5 text-sm">
            <dl className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Konselor</dt>
                <dd className="mt-1 font-medium text-slate-900">{detailSession.counselor_name}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Lokasi</dt>
                <dd className="mt-1 text-slate-800">{detailSession.location || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Kerahasiaan</dt>
                <dd className="mt-1 font-medium text-navy-800">
                  {CONFIDENTIALITY_LABELS[detailSession.confidentiality_level]}
                </dd>
              </div>
            </dl>

            <div className="space-y-3">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Proses Konseling</h4>
                <p className="mt-1 whitespace-pre-line text-slate-800">{detailSession.process_summary}</p>
              </div>
              {detailSession.result_summary && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Hasil Konseling</h4>
                  <p className="mt-1 whitespace-pre-line text-slate-800">{detailSession.result_summary}</p>
                </div>
              )}
              {detailSession.follow_up_plan && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Rencana Tindak Lanjut</h4>
                  <p className="mt-1 whitespace-pre-line text-slate-800">{detailSession.follow_up_plan}</p>
                </div>
              )}
            </div>

            {isGroup && (
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-semibold text-slate-900">
                    Daftar Peserta Konseling Kelompok ({detailSession.participants.length} siswa)
                  </h4>
                </div>

                {participantError && (
                  <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    {participantError}
                  </div>
                )}

                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                  {detailSession.participants.map((p) => (
                    <div key={p.student_id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div>
                        <p className="font-medium text-slate-900">{p.student_name}</p>
                        <p className="font-mono text-xs text-slate-500">
                          {p.student_nis} · {p.class_name || '—'} · {ATTENDANCE_LABELS[p.attendance_status]}
                        </p>
                        {p.participant_note && <p className="mt-0.5 text-xs text-slate-600">{p.participant_note}</p>}
                      </div>
                      {canUpdate && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={participantBusy}
                          onClick={() => void handleRemoveParticipant(p.student_id)}
                        >
                          <UserMinus className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                          Keluarkan
                        </Button>
                      )}
                    </div>
                  ))}
                </div>

                {canUpdate && availableToAdd.length > 0 && (
                  <form onSubmit={handleAddParticipant} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-3">
                    <p className="text-xs font-semibold text-slate-800">Tambah Peserta ke Sesi Ini</p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <select
                        aria-label="Pilih siswa peserta tambahan"
                        value={addStudentId}
                        onChange={(e) => setAddStudentId(e.target.value)}
                        className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                      >
                        {availableToAdd.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.full_name} ({s.class_name || '—'})
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Kehadiran peserta"
                        value={addAttendance}
                        onChange={(e) => setAddAttendance(e.target.value as AttendanceStatus)}
                        className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                      >
                        <option value="HADIR">Hadir</option>
                        <option value="IZIN">Izin</option>
                        <option value="TIDAK_HADIR">Tidak Hadir</option>
                      </select>
                      <input
                        type="text"
                        aria-label="Catatan peserta opsional"
                        placeholder="Catatan peserta (opsional)"
                        value={addParticipantNote}
                        onChange={(e) => setAddParticipantNote(e.target.value)}
                        className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" loading={participantBusy}>
                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        Tambah Peserta
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
