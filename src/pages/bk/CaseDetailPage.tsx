import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Lock, Plus, Shield, Trash2 } from 'lucide-react';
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
import { ApiRequestError } from '../../types/api';
import {
  CASE_STATUS_LABELS,
  FOLLOW_UP_STATUS_LABELS,
  MONITORING_PROGRESS_LABELS,
  NOTE_TYPE_LABELS,
  PRIORITY_LABELS,
  PRIORITY_STYLES,
  SERVICE_TYPE_LABELS,
  type BkCaseDetail,
  type CaseNoteType,
  type CasePriority,
  type CaseStatus,
  type MonitoringProgress,
} from '../../types/coreBk';

type CaseTabKey =
  | 'ringkasan'
  | 'identifikasi'
  | 'catatan'
  | 'konseling'
  | 'layanan'
  | 'tindak-lanjut'
  | 'monitoring'
  | 'timeline';

const CASE_TABS: Array<{ key: CaseTabKey; label: string; sensitive?: boolean }> = [
  { key: 'ringkasan', label: 'Ringkasan' },
  { key: 'identifikasi', label: 'Identifikasi', sensitive: true },
  { key: 'catatan', label: 'Catatan', sensitive: true },
  { key: 'konseling', label: 'Konseling', sensitive: true },
  { key: 'layanan', label: 'Layanan' },
  { key: 'tindak-lanjut', label: 'Tindak Lanjut' },
  { key: 'monitoring', label: 'Monitoring' },
  { key: 'timeline', label: 'Timeline' },
];

export function CaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const caseId = Number.parseInt(id ?? '0', 10);
  const { can } = useAuth();

  const canUpdateCase = can(PERMISSIONS.BK_CASES_UPDATE);
  const canSeeNotes = can(PERMISSIONS.BK_CASE_NOTES_VIEW);
  const canCreateNotes = can(PERMISSIONS.BK_CASE_NOTES_CREATE);
  const canDeleteNotes = can(PERMISSIONS.BK_CASE_NOTES_DELETE);
  const canSeeCounseling = can(PERMISSIONS.BK_COUNSELING_VIEW);
  const canCreateFollowUp = can(PERMISSIONS.BK_FOLLOW_UPS_CREATE);
  const canUpdateFollowUp = can(PERMISSIONS.BK_FOLLOW_UPS_UPDATE);
  const canCreateMonitoring = can(PERMISSIONS.BK_MONITORING_CREATE);

  const [detail, setDetail] = useState<BkCaseDetail | null>(null);
  const [activeTab, setActiveTab] = useState<CaseTabKey>('ringkasan');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit Identifikasi
  const [identText, setIdentText] = useState('');
  const [assessText, setAssessText] = useState('');
  const [identSaving, setIdentSaving] = useState(false);
  const [identMessage, setIdentMessage] = useState<string | null>(null);

  // Status / Penyelesaian / Rujukan modal
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [nextStatus, setNextStatus] = useState<CaseStatus>('IN_PROGRESS');
  const [nextPriority, setNextPriority] = useState<CasePriority>('SEDANG');
  const [resResult, setResResult] = useState('');
  const [resEval, setResEval] = useState('');
  const [resRec, setResRec] = useState('');
  const [refReason, setRefReason] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSaving, setStatusSaving] = useState(false);

  // Tambah Catatan Kasus
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteType, setNoteType] = useState<CaseNoteType>('OBSERVASI');
  const [noteContent, setNoteContent] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [noteSaving, setNoteSaving] = useState(false);

  // Tambah Tindak Lanjut
  const [fuModalOpen, setFuModalOpen] = useState(false);
  const [fuActionPlan, setFuActionPlan] = useState('');
  const [fuDueDate, setFuDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [fuError, setFuError] = useState<string | null>(null);
  const [fuSaving, setFuSaving] = useState(false);

  // Tambah Monitoring
  const [monModalOpen, setMonModalOpen] = useState(false);
  const [monDate, setMonDate] = useState(new Date().toISOString().slice(0, 10));
  const [monProgress, setMonProgress] = useState<MonitoringProgress>('MULAI_BERKEMBANG');
  const [monSummary, setMonSummary] = useState('');
  const [monChange, setMonChange] = useState('');
  const [monRec, setMonRec] = useState('');
  const [monNextDate, setMonNextDate] = useState('');
  const [monError, setMonError] = useState<string | null>(null);
  const [monSaving, setMonSaving] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!Number.isFinite(caseId) || caseId <= 0) {
      setError('ID kasus tidak valid.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await coreBkService.getCaseDetail(caseId);
      setDetail(data);
      setIdentText(data.identification ?? '');
      setAssessText(data.initial_assessment ?? '');
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat detail kasus BK.');
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const openStatusModal = () => {
    if (!detail) return;
    setNextStatus(detail.status);
    setNextPriority(detail.priority);
    setResResult(detail.resolution_result ?? '');
    setResEval(detail.resolution_evaluation ?? '');
    setResRec(detail.resolution_recommendation ?? '');
    setRefReason(detail.referral_reason ?? '');
    setStatusError(null);
    setStatusModalOpen(true);
  };

  const handleSaveIdentification = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setIdentSaving(true);
    setIdentMessage(null);
    try {
      await coreBkService.updateCase(detail.id, {
        identification: identText,
        initial_assessment: assessText,
        status: detail.status === 'OPEN' ? 'IDENTIFICATION' : detail.status,
      });
      setIdentMessage('Identifikasi dan asesmen awal berhasil disimpan.');
      await loadDetail();
    } catch (err) {
      setIdentMessage(err instanceof ApiRequestError ? err.message : 'Gagal menyimpan identifikasi.');
    } finally {
      setIdentSaving(false);
    }
  };

  const handleUpdateStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setStatusError(null);
    setStatusSaving(true);
    try {
      await coreBkService.updateCase(detail.id, {
        status: nextStatus,
        priority: nextPriority,
        resolution_result: resResult,
        resolution_evaluation: resEval,
        resolution_recommendation: resRec,
        referral_reason: refReason,
      });
      setStatusModalOpen(false);
      await loadDetail();
    } catch (err) {
      setStatusError(err instanceof ApiRequestError ? err.message : 'Gagal memperbarui status kasus.');
    } finally {
      setStatusSaving(false);
    }
  };

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setNoteError(null);
    setNoteSaving(true);
    try {
      await coreBkService.createCaseNote(detail.id, {
        note_type: noteType,
        note_content: noteContent,
        is_confidential: true,
      });
      setNoteModalOpen(false);
      setNoteContent('');
      await loadDetail();
    } catch (err) {
      setNoteError(err instanceof ApiRequestError ? err.message : 'Gagal menambahkan catatan kasus.');
    } finally {
      setNoteSaving(false);
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    if (!detail) return;
    try {
      await coreBkService.deleteCaseNote(detail.id, noteId);
      await loadDetail();
    } catch {
      // Abaikan jika gagal
    }
  };

  const handleAddFollowUp = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setFuError(null);
    setFuSaving(true);
    try {
      await coreBkService.createFollowUp({
        case_id: detail.id,
        student_id: detail.student_id,
        source_type: 'CASE',
        source_id: detail.id,
        action_plan: fuActionPlan,
        due_date: fuDueDate,
      });
      setFuModalOpen(false);
      setFuActionPlan('');
      await loadDetail();
    } catch (err) {
      setFuError(err instanceof ApiRequestError ? err.message : 'Gagal menyimpan tindak lanjut.');
    } finally {
      setFuSaving(false);
    }
  };

  const handleCompleteFollowUp = async (fuId: number) => {
    try {
      await coreBkService.updateFollowUp(fuId, { status: 'COMPLETED' });
      await loadDetail();
    } catch {
      // Abaikan
    }
  };

  const handleAddMonitoring = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setMonError(null);
    setMonSaving(true);
    try {
      await coreBkService.createMonitoring({
        case_id: detail.id,
        monitoring_date: monDate,
        status_progress: monProgress,
        progress_summary: monSummary,
        observed_change: monChange || undefined,
        recommendation: monRec || undefined,
        next_monitoring_date: monNextDate || undefined,
      });
      setMonModalOpen(false);
      setMonSummary('');
      setMonChange('');
      setMonRec('');
      setMonNextDate('');
      await loadDetail();
    } catch (err) {
      setMonError(err instanceof ApiRequestError ? err.message : 'Gagal menyimpan monitoring.');
    } finally {
      setMonSaving(false);
    }
  };

  if (loading) return <LoadingState label="Memuat detail kasus BK..." />;
  if (error || !detail) {
    return (
      <div className="space-y-4">
        <Link to="/bk/kasus" className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Daftar Kasus
        </Link>
        <ErrorState message={error ?? 'Kasus BK tidak ditemukan.'} onRetry={loadDetail} />
      </div>
    );
  }

  const isFullBk = detail.access_level === 'FULL_BK';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/bk/kasus" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-800">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Daftar Kasus
        </Link>
        {canUpdateCase && (
          <Button type="button" onClick={openStatusModal}>
            Ubah Status / Selesaikan Kasus
          </Button>
        )}
      </div>

      {/* Case Header */}
      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-navy-800">{detail.case_number}</span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-600">{detail.category_name}</span>
              <span className="text-slate-300">·</span>
              <span className={PRIORITY_STYLES[detail.priority]}>Prioritas {PRIORITY_LABELS[detail.priority]}</span>
            </div>
            <h1 className="font-display text-xl font-bold text-slate-900">{detail.title}</h1>
            <p className="text-sm text-slate-600">
              Siswa:{' '}
              <Link to={`/master-data/siswa/${detail.student_id}`} className="font-semibold text-navy-800 hover:underline">
                {detail.student_name}
              </Link>{' '}
              <span className="font-mono text-xs text-slate-500">
                (NIS {detail.student_nis} · {detail.class_name || '—'})
              </span>
            </p>
          </div>

          <div className="text-sm lg:text-right">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Status Penanganan</p>
            <p className="mt-0.5 font-semibold text-slate-900">{CASE_STATUS_LABELS[detail.status]}</p>
            <p className="mt-1 text-xs text-slate-500">
              Guru BK: {detail.counselor_name || 'Belum ditetapkan'} · Dibuka{' '}
              <span className="font-mono">{detail.opened_at.slice(0, 10)}</span>
            </p>
          </div>
        </div>
      </Card>

      {/* 8-Tab Case Navigation */}
      <div className="border-b border-slate-200">
        <div role="tablist" aria-label="Tab Detail Kasus BK" className="-mb-px flex gap-1 overflow-x-auto pb-px">
          {CASE_TABS.map((tab) => {
            const selected = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  selected
                    ? 'border-navy-800 text-navy-800'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {tab.sensitive && <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />}
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: Ringkasan */}
      {activeTab === 'ringkasan' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8" title="Ringkasan Kasus BK">
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Deskripsi Awal</dt>
                <dd className="mt-1 whitespace-pre-line text-slate-800">
                  {isFullBk
                    ? detail.initial_description
                    : 'Terlindungi oleh kebijakan kerahasiaan data BK (hanya tampil untuk Guru BK berwenang).'}
                </dd>
              </div>
              {detail.resolution_result && (
                <div className="border-t border-slate-200 pt-4">
                  <dt className="text-xs font-medium uppercase tracking-wider text-emerald-700">Hasil Penyelesaian Kasus</dt>
                  <dd className="mt-1 text-slate-800">{detail.resolution_result}</dd>
                  {isFullBk && detail.resolution_evaluation && (
                    <p className="mt-2 text-xs text-slate-600">
                      <strong>Evaluasi:</strong> {detail.resolution_evaluation}
                    </p>
                  )}
                  {detail.resolution_recommendation && (
                    <p className="mt-1 text-xs text-slate-600">
                      <strong>Rekomendasi:</strong> {detail.resolution_recommendation}
                    </p>
                  )}
                </div>
              )}
              {detail.status === 'REFERRED' && (
                <div className="border-t border-slate-200 pt-4">
                  <dt className="text-xs font-medium uppercase tracking-wider text-amber-700">Informasi Rujukan Dasar</dt>
                  <dd className="mt-1 text-slate-800">
                    {isFullBk ? detail.referral_reason || '—' : 'Status kasus dirujuk oleh Guru BK.'}
                  </dd>
                  {detail.resolution_recommendation && (
                    <p className="mt-1 text-xs text-slate-600">
                      <strong>Rekomendasi:</strong> {detail.resolution_recommendation}
                    </p>
                  )}
                </div>
              )}
            </dl>
          </Card>

          <Card className="lg:col-span-4" title="Statistik Penanganan">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Catatan Kasus</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {detail.counts.notes !== null ? detail.counts.notes : 'Terbatas'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Sesi Konseling</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {detail.counts.counseling_sessions !== null ? detail.counts.counseling_sessions : 'Terbatas'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Layanan BK Terkait</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">{detail.counts.services}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-600">Tindak Lanjut</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">{detail.counts.follow_ups}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Catatan Monitoring</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">{detail.counts.monitorings}</dd>
              </div>
            </dl>
          </Card>
        </div>
      )}

      {/* Tab 2: Identifikasi */}
      {activeTab === 'identifikasi' && (
        <Card title="Identifikasi & Asesmen Awal" description="Data profesional internal Guru BK.">
          {!isFullBk ? (
            <div className="flex items-start gap-3 py-4 text-sm text-slate-600">
              <Shield className="mt-0.5 h-5 w-5 shrink-0 text-navy-800" aria-hidden="true" />
              <p>Identifikasi dan asesmen awal hanya dapat diakses oleh Guru BK dan Super Admin.</p>
            </div>
          ) : (
            <form onSubmit={handleSaveIdentification} className="space-y-4">
              {identMessage && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
                  {identMessage}
                </div>
              )}
              <div className="space-y-1.5">
                <label htmlFor="ident-text" className="block text-sm font-medium text-slate-800">
                  Hasil Identifikasi Masalah
                </label>
                <textarea
                  id="ident-text"
                  rows={4}
                  disabled={!canUpdateCase}
                  value={identText}
                  onChange={(e) => setIdentText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="assess-text" className="block text-sm font-medium text-slate-800">
                  Asesmen Awal Penanganan
                </label>
                <textarea
                  id="assess-text"
                  rows={4}
                  disabled={!canUpdateCase}
                  value={assessText}
                  onChange={(e) => setAssessText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>
              {canUpdateCase && (
                <div className="flex justify-end">
                  <Button type="submit" loading={identSaving}>
                    Simpan Identifikasi
                  </Button>
                </div>
              )}
            </form>
          )}
        </Card>
      )}

      {/* Tab 3: Catatan Kasus (Sensitif) */}
      {activeTab === 'catatan' && (
        <Card
          title="Catatan Kasus (Rahasia BK)"
          description="Isi catatan tidak dicatat dalam audit log dan hanya dapat diakses oleh Guru BK berwenang."
          action={
            canCreateNotes && isFullBk ? (
              <Button type="button" size="sm" onClick={() => setNoteModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Tambah Catatan
              </Button>
            ) : undefined
          }
          noPadding
        >
          {!canSeeNotes || !isFullBk ? (
            <div className="flex items-start gap-3 p-6 text-sm text-slate-600">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-navy-800" aria-hidden="true" />
              <p>Akses terbatas. Catatan kasus bersifat rahasia dan tidak terbuka untuk peran Anda.</p>
            </div>
          ) : detail.notes.length === 0 ? (
            <EmptyState title="Belum ada catatan kasus" description="Tambahkan catatan identifikasi, observasi, intervensi, atau evaluasi." />
          ) : (
            <div className="divide-y divide-slate-200">
              {detail.notes.map((n) => (
                <div key={n.id} className="flex items-start justify-between gap-4 px-6 py-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-navy-800">{NOTE_TYPE_LABELS[n.note_type]}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-600">{n.author_name}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono text-slate-500">{n.created_at.slice(0, 16).replace('T', ' ')}</span>
                    </div>
                    <p className="whitespace-pre-line text-sm text-slate-800">{n.note_content}</p>
                  </div>
                  {canDeleteNotes && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => void handleDeleteNote(n.id)} aria-label="Hapus catatan">
                      <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Tab 4: Konseling */}
      {activeTab === 'konseling' && (
        <Card
          title="Sesi Konseling Terkait"
          description="Sesi konseling individu maupun kelompok yang terkait langsung dengan kasus ini."
          action={
            canSeeCounseling ? (
              <Link
                to="/bk/konseling/individu"
                className="inline-flex items-center gap-1 text-xs font-medium text-navy-800 hover:underline"
              >
                Kelola Sesi Konseling
              </Link>
            ) : undefined
          }
          noPadding
        >
          {!canSeeCounseling || !isFullBk ? (
            <div className="flex items-start gap-3 p-6 text-sm text-slate-600">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-navy-800" aria-hidden="true" />
              <p>Data sesi konseling bersifat rahasia dan hanya dapat diakses oleh Guru BK berwenang.</p>
            </div>
          ) : detail.counseling_sessions.length === 0 ? (
            <EmptyState title="Belum ada sesi konseling terkait" description="Catat sesi konseling dari menu Layanan BK → Konseling Individu / Kelompok." />
          ) : (
            <div className="divide-y divide-slate-200">
              {detail.counseling_sessions.map((cs) => (
                <div key={cs.id} className="px-6 py-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-navy-800">
                      {cs.session_number} · Konseling {cs.session_type}
                    </span>
                    <span className="font-mono text-xs text-slate-500">
                      {cs.session_date} ({cs.start_time}{cs.end_time ? `–${cs.end_time}` : ''})
                    </span>
                  </div>
                  <p className="mt-1 font-medium text-slate-900">{cs.topic}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Konselor: {cs.counselor_name} · Lokasi: {cs.location || 'Ruang BK'} · Kerahasiaan: {cs.confidentiality_level}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Tab 5: Layanan */}
      {activeTab === 'layanan' && (
        <Card title="Layanan BK Terkait" noPadding>
          {detail.services.length === 0 ? (
            <EmptyState title="Belum ada layanan BK terkait" description="Layanan bimbingan, konsultasi, mediasi, atau advokasi yang ditautkan ke kasus ini akan tampil di sini." />
          ) : (
            <div className="divide-y divide-slate-200">
              {detail.services.map((sv) => (
                <div key={sv.id} className="px-6 py-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-navy-800">
                      {sv.service_number} · {SERVICE_TYPE_LABELS[sv.service_type]}
                    </span>
                    <span className="font-mono text-xs text-slate-500">{sv.service_date}</span>
                  </div>
                  <p className="mt-1 font-medium text-slate-900">{sv.title}</p>
                  <p className="mt-1 text-xs text-slate-600">{sv.description}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Tab 6: Tindak Lanjut */}
      {activeTab === 'tindak-lanjut' && (
        <Card
          title="Rencana & Status Tindak Lanjut"
          action={
            canCreateFollowUp ? (
              <Button type="button" size="sm" onClick={() => setFuModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Tambah Tindak Lanjut
              </Button>
            ) : undefined
          }
          noPadding
        >
          {detail.follow_ups.length === 0 ? (
            <EmptyState title="Belum ada tindak lanjut" description="Buat rencana tindak lanjut beserta tenggat waktu agar penanganan terpantau." />
          ) : (
            <div className="divide-y divide-slate-200">
              {detail.follow_ups.map((fu) => (
                <div key={fu.id} className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1 text-sm">
                    <p className="font-medium text-slate-900">{fu.action_plan}</p>
                    <p className="text-xs text-slate-600">
                      Penanggung jawab: {fu.responsible_name} · Tenggat:{' '}
                      <span className="font-mono font-medium">{fu.due_date}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={
                        fu.effective_status === 'OVERDUE'
                          ? 'font-semibold text-red-700'
                          : fu.effective_status === 'COMPLETED'
                          ? 'font-semibold text-emerald-700'
                          : 'font-medium text-slate-700'
                      }
                    >
                      {FOLLOW_UP_STATUS_LABELS[fu.effective_status]}
                    </span>
                    {canUpdateFollowUp && fu.effective_status !== 'COMPLETED' && fu.effective_status !== 'CANCELLED' && (
                      <Button type="button" variant="secondary" size="sm" onClick={() => void handleCompleteFollowUp(fu.id)}>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Selesai
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Tab 7: Monitoring */}
      {activeTab === 'monitoring' && (
        <Card
          title="Riwayat Monitoring Perkembangan"
          action={
            canCreateMonitoring ? (
              <Button type="button" size="sm" onClick={() => setMonModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Catat Monitoring
              </Button>
            ) : undefined
          }
          noPadding
        >
          {detail.monitorings.length === 0 ? (
            <EmptyState title="Belum ada catatan monitoring" description="Catat perkembangan berkala siswa untuk mengevaluasi efektivitas penanganan." />
          ) : (
            <div className="divide-y divide-slate-200">
              {detail.monitorings.map((m) => (
                <div key={m.id} className="space-y-1.5 px-6 py-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-navy-800">
                      {MONITORING_PROGRESS_LABELS[m.status_progress]}
                    </span>
                    <span className="font-mono text-slate-500">
                      {m.monitoring_date} · oleh {m.created_by_name}
                    </span>
                  </div>
                  <p className="text-slate-800">{m.progress_summary}</p>
                  {m.observed_change && (
                    <p className="text-xs text-slate-600">
                      <strong>Perubahan teramati:</strong> {m.observed_change}
                    </p>
                  )}
                  {m.next_monitoring_date && (
                    <p className="font-mono text-xs text-slate-500">
                      Monitoring berikutnya: {m.next_monitoring_date}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Tab 8: Timeline Dinamis */}
      {activeTab === 'timeline' && (
        <Card title="Case Timeline Kronologis" description="Dibangun secara dinamis dari seluruh catatan aktual kasus.">
          {detail.timeline.length === 0 ? (
            <EmptyState title="Belum ada aktivitas timeline" description="Timeline akan terisi otomatis seiring perkembangan kasus." />
          ) : (
            <ol className="relative space-y-5 border-l border-slate-200 pl-6">
              {detail.timeline.map((ev, idx) => (
                <li key={`${ev.event_type}-${ev.ref_id}-${idx}`} className="relative">
                  <span className="absolute -left-[31px] top-1 flex h-4 w-4 items-center justify-center rounded-full border border-navy-800 bg-white">
                    <Clock className="h-2.5 w-2.5 text-navy-800" aria-hidden="true" />
                  </span>
                  <p className="font-mono text-xs text-slate-500">{ev.event_date.slice(0, 16).replace('T', ' ')}</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">{ev.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{ev.summary}</p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}

      {/* Modal Ubah Status / Penyelesaian / Rujukan */}
      <Modal
        open={statusModalOpen}
        size="lg"
        title="Perbarui Status & Penyelesaian Kasus"
        description="Status Selesai/Ditutup mewajibkan hasil akhir, evaluasi, dan rekomendasi. Status Dirujuk mewajibkan alasan & rekomendasi rujukan dasar."
        onClose={() => setStatusModalOpen(false)}
      >
        <form onSubmit={handleUpdateStatus} className="space-y-4">
          {statusError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {statusError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="st-status" className="block text-sm font-medium text-slate-800">
                Status Kasus
              </label>
              <select
                id="st-status"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as CaseStatus)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {Object.entries(CASE_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="st-prio" className="block text-sm font-medium text-slate-800">
                Prioritas
              </label>
              <select
                id="st-prio"
                value={nextPriority}
                onChange={(e) => setNextPriority(e.target.value as CasePriority)}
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

          {(nextStatus === 'RESOLVED' || nextStatus === 'CLOSED') && (
            <div className="space-y-3 border-t border-slate-200 pt-3">
              <div className="space-y-1.5">
                <label htmlFor="res-result" className="block text-sm font-medium text-slate-800">
                  Hasil Akhir Penanganan (Wajib)
                </label>
                <textarea
                  id="res-result"
                  required
                  rows={2}
                  value={resResult}
                  onChange={(e) => setResResult(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="res-eval" className="block text-sm font-medium text-slate-800">
                  Evaluasi Penanganan (Wajib)
                </label>
                <textarea
                  id="res-eval"
                  required
                  rows={2}
                  value={resEval}
                  onChange={(e) => setResEval(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="res-rec" className="block text-sm font-medium text-slate-800">
                  Rekomendasi Pasca-Penanganan (Wajib)
                </label>
                <textarea
                  id="res-rec"
                  required
                  rows={2}
                  value={resRec}
                  onChange={(e) => setResRec(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          {nextStatus === 'REFERRED' && (
            <div className="space-y-3 border-t border-slate-200 pt-3">
              <div className="space-y-1.5">
                <label htmlFor="ref-reason" className="block text-sm font-medium text-slate-800">
                  Alasan Rujukan Dasar (Wajib)
                </label>
                <textarea
                  id="ref-reason"
                  required
                  rows={2}
                  value={refReason}
                  onChange={(e) => setRefReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="ref-rec" className="block text-sm font-medium text-slate-800">
                  Rekomendasi Rujukan (Wajib)
                </label>
                <textarea
                  id="ref-rec"
                  required
                  rows={2}
                  value={resRec}
                  onChange={(e) => setResRec(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setStatusModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={statusSaving}>
              Simpan Perubahan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Tambah Catatan Kasus */}
      <Modal open={noteModalOpen} title="Tambah Catatan Kasus (Rahasia BK)" onClose={() => setNoteModalOpen(false)}>
        <form onSubmit={handleAddNote} className="space-y-4">
          {noteError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {noteError}
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor="note-type" className="block text-sm font-medium text-slate-800">
              Jenis Catatan
            </label>
            <select
              id="note-type"
              value={noteType}
              onChange={(e) => setNoteType(e.target.value as CaseNoteType)}
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              {Object.entries(NOTE_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="note-content" className="block text-sm font-medium text-slate-800">
              Isi Catatan (Terenkripsi Akses Khusus BK)
            </label>
            <textarea
              id="note-content"
              required
              rows={4}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNoteModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={noteSaving}>
              Simpan Catatan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Tambah Tindak Lanjut */}
      <Modal open={fuModalOpen} title="Tambah Rencana Tindak Lanjut" onClose={() => setFuModalOpen(false)}>
        <form onSubmit={handleAddFollowUp} className="space-y-4">
          {fuError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {fuError}
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor="fu-plan" className="block text-sm font-medium text-slate-800">
              Rencana Tindakan
            </label>
            <textarea
              id="fu-plan"
              required
              rows={3}
              value={fuActionPlan}
              onChange={(e) => setFuActionPlan(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>
          <Input label="Tanggal Tenggat" type="date" required value={fuDueDate} onChange={(e) => setFuDueDate(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setFuModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={fuSaving}>
              Simpan Tindak Lanjut
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Tambah Monitoring */}
      <Modal open={monModalOpen} title="Catat Monitoring Perkembangan" onClose={() => setMonModalOpen(false)}>
        <form onSubmit={handleAddMonitoring} className="space-y-4">
          {monError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {monError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Tanggal Monitoring" type="date" required value={monDate} onChange={(e) => setMonDate(e.target.value)} />
            <div className="space-y-1.5">
              <label htmlFor="mon-prog" className="block text-sm font-medium text-slate-800">
                Status Perkembangan
              </label>
              <select
                id="mon-prog"
                value={monProgress}
                onChange={(e) => setMonProgress(e.target.value as MonitoringProgress)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                {Object.entries(MONITORING_PROGRESS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="mon-sum" className="block text-sm font-medium text-slate-800">
              Ringkasan Perkembangan
            </label>
            <textarea
              id="mon-sum"
              required
              rows={3}
              value={monSummary}
              onChange={(e) => setMonSummary(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>
          <Input label="Perubahan Teramati (Opsional)" value={monChange} onChange={(e) => setMonChange(e.target.value)} />
          <Input label="Rekomendasi (Opsional)" value={monRec} onChange={(e) => setMonRec(e.target.value)} />
          <Input label="Jadwal Monitoring Berikutnya (Opsional)" type="date" value={monNextDate} onChange={(e) => setMonNextDate(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setMonModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={monSaving}>
              Simpan Monitoring
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
