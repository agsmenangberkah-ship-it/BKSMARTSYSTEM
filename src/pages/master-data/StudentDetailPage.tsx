import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calendar, Clock, GraduationCap, Lock, Phone, Shield, Users } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PERMISSIONS } from '../../config/permissions';
import { coreBkService } from '../../services/coreBkService';
import { masterDataService } from '../../services/masterDataService';
import { ApiRequestError } from '../../types/api';
import {
  CASE_STATUS_LABELS,
  PRIORITY_LABELS,
  PRIORITY_STYLES,
  type BkCaseItem,
  type CounselingSessionItem,
} from '../../types/coreBk';
import type { StudentDetail } from '../../types/masterData';

type StudentTabKey =
  | 'identitas'
  | 'keluarga'
  | 'akademik'
  | 'kasus'
  | 'konseling'
  | 'kehadiran'
  | 'prestasi'
  | 'asesmen'
  | 'beasiswa'
  | 'karier'
  | 'studi-lanjut';

interface TabConfig {
  key: StudentTabKey;
  label: string;
  implemented: boolean;
  plannedMilestone?: string;
  plannedDescription?: string;
}

const STUDENT_TABS: TabConfig[] = [
  { key: 'identitas', label: 'Identitas', implemented: true },
  { key: 'keluarga', label: 'Keluarga', implemented: true },
  { key: 'akademik', label: 'Akademik', implemented: true },
  { key: 'kasus', label: 'Kasus', implemented: true },
  { key: 'konseling', label: 'Konseling', implemented: true },
  {
    key: 'kehadiran',
    label: 'Kehadiran',
    implemented: false,
    plannedMilestone: 'Milestone 04 — Monitoring Kehadiran Lanjutan',
    plannedDescription: 'Ringkasan kehadiran dan keterlambatan harian siswa terintegrasi presensi akan aktif pada milestone berikutnya.',
  },
  {
    key: 'prestasi',
    label: 'Prestasi',
    implemented: false,
    plannedMilestone: 'Milestone 04 — Pengembangan Siswa',
    plannedDescription: 'Catatan prestasi akademik, non-akademik, dan portofolio penghargaan siswa akan aktif pada Milestone 04.',
  },
  {
    key: 'asesmen',
    label: 'Asesmen',
    implemented: false,
    plannedMilestone: 'Milestone 04 — Asesmen & Inventori',
    plannedDescription: 'Hasil inventori masalah, asesmen kebutuhan belajar, serta minat & bakat siswa akan aktif pada Milestone 04.',
  },
  {
    key: 'beasiswa',
    label: 'Beasiswa',
    implemented: false,
    plannedMilestone: 'Milestone 04 — Pengembangan Siswa',
    plannedDescription: 'Data pengajuan dan penerimaan beasiswa / bantuan pendidikan siswa akan aktif pada Milestone 04.',
  },
  {
    key: 'karier',
    label: 'Karier',
    implemented: false,
    plannedMilestone: 'Milestone 04 — Karier & Studi Lanjut',
    plannedDescription: 'Pemetaan minat karier, rencana peminatan, dan bimbingan karier siswa akan aktif pada Milestone 04.',
  },
  {
    key: 'studi-lanjut',
    label: 'Studi Lanjut',
    implemented: false,
    plannedMilestone: 'Milestone 04 — Karier & Studi Lanjut',
    plannedDescription: 'Rencana dan penelusuran studi lanjut ke jenjang SMA/SMK/MA atau pendidikan lanjutan akan aktif pada Milestone 04.',
  },
];

const HISTORY_STATUS_LABELS: Record<string, string> = {
  aktif: 'Aktif',
  naik_kelas: 'Naik Kelas',
  tinggal_kelas: 'Tinggal Kelas',
  lulus: 'Lulus',
  pindah_kelas: 'Pindah Kelas',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const studentId = Number.parseInt(id ?? '0', 10);
  const { can } = useAuth();

  const canViewCases = can(PERMISSIONS.BK_CASES_VIEW);
  const canViewCounseling = can(PERMISSIONS.BK_COUNSELING_VIEW);

  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [activeTab, setActiveTab] = useState<StudentTabKey>('identitas');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [studentCases, setStudentCases] = useState<BkCaseItem[]>([]);
  const [casesLoaded, setCasesLoaded] = useState(false);
  const [casesLoading, setCasesLoading] = useState(false);
  const [casesError, setCasesError] = useState<string | null>(null);

  const [studentCounseling, setStudentCounseling] = useState<CounselingSessionItem[]>([]);
  const [counselingLoaded, setCounselingLoaded] = useState(false);
  const [counselingLoading, setCounselingLoading] = useState(false);
  const [counselingError, setCounselingError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!Number.isFinite(studentId) || studentId <= 0) {
      setError('ID siswa tidak valid.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setCasesLoaded(false);
    setCounselingLoaded(false);
    try {
      const data = await masterDataService.getStudentDetail(studentId);
      setStudent(data);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'Gagal memuat detail profil siswa.'
      );
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const loadStudentCases = useCallback(async () => {
    if (!canViewCases || studentId <= 0) return;
    setCasesLoading(true);
    setCasesError(null);
    try {
      const res = await coreBkService.listCases({ student_id: studentId, page: 1, limit: 20 });
      setStudentCases(res.items);
      setCasesLoaded(true);
    } catch (err) {
      setCasesError(err instanceof ApiRequestError ? err.message : 'Gagal memuat riwayat kasus BK siswa.');
    } finally {
      setCasesLoading(false);
    }
  }, [canViewCases, studentId]);

  const loadStudentCounseling = useCallback(async () => {
    if (!canViewCounseling || studentId <= 0) return;
    setCounselingLoading(true);
    setCounselingError(null);
    try {
      const res = await coreBkService.listCounseling({ student_id: studentId, page: 1, limit: 20 });
      setStudentCounseling(res.items);
      setCounselingLoaded(true);
    } catch (err) {
      setCounselingError(err instanceof ApiRequestError ? err.message : 'Gagal memuat riwayat konseling siswa.');
    } finally {
      setCounselingLoading(false);
    }
  }, [canViewCounseling, studentId]);

  useEffect(() => {
    if (activeTab === 'kasus' && canViewCases && !casesLoaded && !casesLoading) {
      void loadStudentCases();
    }
  }, [activeTab, canViewCases, casesLoaded, casesLoading, loadStudentCases]);

  useEffect(() => {
    if (activeTab === 'konseling' && canViewCounseling && !counselingLoaded && !counselingLoading) {
      void loadStudentCounseling();
    }
  }, [activeTab, canViewCounseling, counselingLoaded, counselingLoading, loadStudentCounseling]);

  if (loading) {
    return <LoadingState label="Memuat profil lengkap siswa..." />;
  }

  if (error || !student) {
    return (
      <div className="space-y-4">
        <Link
          to="/master-data/siswa"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Daftar Siswa
        </Link>
        <ErrorState message={error ?? 'Data siswa tidak ditemukan.'} onRetry={loadDetail} />
      </div>
    );
  }

  const activeTabConfig = STUDENT_TABS.find((t) => t.key === activeTab)!;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/master-data/siswa"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Daftar Siswa
        </Link>
      </div>

      {/* Header Profil Siswa */}
      <Card>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-navy-800 font-display text-lg font-bold text-white">
              {getInitials(student.full_name)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Profil Master Siswa · Angkatan {student.entry_year}
              </p>
              <h1 className="mt-0.5 font-display text-xl font-bold text-slate-900">
                {student.full_name}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
                <span>
                  NIS: <strong className="font-mono text-slate-900">{student.nis}</strong>
                </span>
                <span>
                  NISN:{' '}
                  <strong className="font-mono text-slate-900">{student.nisn || '—'}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  Kelas:{' '}
                  <strong className="font-mono text-slate-900">
                    {student.class_name || 'Belum ditempatkan'}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div className="text-sm sm:text-right">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Status</p>
            <p className="mt-0.5 font-semibold capitalize text-slate-900">{student.status}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {student.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
            </p>
          </div>
        </div>

        {/* Ringkasan Non-Sensitif Core BK */}
        {student.bk_summary && (
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Kasus BK</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {student.bk_summary.total_cases}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Kasus Aktif</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-navy-800 tabular-nums">
                {student.bk_summary.active_cases}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Layanan BK Diikuti</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {student.bk_summary.service_count}
              </p>
            </div>
            {student.bk_summary.counseling_count !== null && (
              <div>
                <p className="text-xs font-medium text-slate-500">Sesi Konseling (Rahasia)</p>
                <p className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {student.bk_summary.counseling_count}
                </p>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Navigasi Tab Profil Siswa (5 Tab Aktif di M02-M03 + 6 Terjadwal M04) */}
      <div className="border-b border-slate-200">
        <div
          role="tablist"
          aria-label="Tab Profil Siswa"
          className="-mb-px flex gap-1 overflow-x-auto pb-px"
        >
          {STUDENT_TABS.map((tab) => {
            const selected = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.key)}
                className={`whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800 ${
                  selected
                    ? 'border-navy-800 text-navy-800'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Konten Tab Aktif */}
      {activeTab === 'identitas' && (
        <Card
          title="Identitas & Alamat Siswa"
          description="Data administratif inti siswa (tidak memuat catatan rahasia konseling)."
        >
          <dl className="grid grid-cols-1 gap-x-6 gap-y-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Nama Lengkap</dt>
              <dd className="mt-1 font-medium text-slate-900">{student.full_name}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Nama Panggilan</dt>
              <dd className="mt-1 text-slate-800">{student.nickname || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">NIK</dt>
              <dd className="mt-1 font-mono text-slate-800">{student.nik || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Tempat, Tanggal Lahir</dt>
              <dd className="mt-1 text-slate-800">
                {student.birth_place || '—'}, {student.birth_date || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Agama</dt>
              <dd className="mt-1 text-slate-800">{student.religion || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Nomor Ujian</dt>
              <dd className="mt-1 font-mono text-slate-800">{student.exam_number || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Nomor HP Siswa</dt>
              <dd className="mt-1 text-slate-800">{student.phone || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Email</dt>
              <dd className="mt-1 text-slate-800">{student.email || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Kode Pos</dt>
              <dd className="mt-1 font-mono text-slate-800">{student.postal_code || '—'}</dd>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 border-t border-slate-200 pt-4">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Alamat Domisili</dt>
              <dd className="mt-1 text-slate-800">
                {[
                  student.address,
                  student.rt || student.rw ? `RT ${student.rt || '-'}/RW ${student.rw || '-'}` : null,
                  student.village,
                  student.district ? `Kec. ${student.district}` : null,
                  student.regency,
                  student.province,
                ]
                  .filter(Boolean)
                  .join(', ') || '—'}
              </dd>
            </div>
            {student.admin_notes && (
              <div className="sm:col-span-2 lg:col-span-3 border-t border-slate-200 pt-4">
                <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Catatan Administratif Non-Rahasia
                </dt>
                <dd className="mt-1 text-slate-700">{student.admin_notes}</dd>
              </div>
            )}
          </dl>
        </Card>
      )}

      {activeTab === 'keluarga' && (
        <Card
          title="Data Orang Tua / Wali Terhubung"
          description="Relasi banyak-ke-banyak mendukung Ayah, Ibu, dan Wali sekaligus penetapan kontak utama serta wali utama."
          noPadding
        >
          {student.parents.length === 0 ? (
            <EmptyState
              title="Belum ada data orang tua/wali terhubung"
              description="Hubungkan siswa ini melalui menu Master Data → Orang Tua / Wali."
            />
          ) : (
            <div className="divide-y divide-slate-200">
              {student.parents.map((parent) => (
                <div
                  key={parent.id}
                  className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Users className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      <h3 className="font-medium text-slate-900">{parent.full_name}</h3>
                      <span className="text-xs font-medium text-navy-800">· {parent.relationship}</span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {[parent.occupation, parent.education].filter(Boolean).join(' · ') || 'Pekerjaan & pendidikan belum diisi'}
                    </p>
                    <p className="text-xs text-slate-500">{parent.address || 'Alamat belum diisi'}</p>
                  </div>

                  <div className="space-y-1 text-xs sm:text-right">
                    <p className="inline-flex items-center gap-1.5 font-mono text-slate-800">
                      <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {parent.phone || '—'}
                    </p>
                    <p className="text-slate-600">
                      {[
                        parent.is_primary_contact ? 'Kontak Utama' : null,
                        parent.is_primary_guardian ? 'Wali Utama' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Kontak Pendukung'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'akademik' && (
        <Card
          title="Riwayat Penempatan Kelas (Histori Akademik)"
          description="Menyimpan riwayat kelas dan wali kelas siswa lintas tahun pelajaran tanpa menimpa histori lama."
          noPadding
        >
          {student.class_histories.length === 0 ? (
            <EmptyState
              title="Belum ada histori penempatan kelas"
              description="Histori akan tercatat otomatis saat kelas siswa ditetapkan pada tahun pelajaran aktif."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <th className="px-6 py-3">Tahun Pelajaran</th>
                    <th className="px-6 py-3">Kelas / Rombel</th>
                    <th className="px-6 py-3">Wali Kelas</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Periode &amp; Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {student.class_histories.map((h) => (
                    <tr key={h.id}>
                      <td className="px-6 py-4 font-mono font-medium text-slate-900">
                        {h.academic_year_name}
                      </td>
                      <td className="px-6 py-4 font-mono font-semibold text-navy-800">
                        {h.class_name}
                      </td>
                      <td className="px-6 py-4 text-slate-700">
                        {h.homeroom_teacher_name || 'Belum ditetapkan'}
                      </td>
                      <td className="px-6 py-4 text-slate-700">
                        {HISTORY_STATUS_LABELS[h.status] ?? h.status}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600">
                        <div className="inline-flex items-center gap-1.5 font-mono">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          {h.start_date || '—'} s.d. {h.end_date || 'Sekarang'}
                        </div>
                        {h.notes && <p className="mt-1 text-slate-500">{h.notes}</p>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {activeTab === 'kasus' && (
        <Card
          title="Riwayat Kasus BK Siswa"
          description="Terhubung langsung ke modul Kasus BK menggunakan Master Data Siswa sebagai sumber tunggal."
          noPadding
        >
          {!canViewCases ? (
            <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-navy-800">
                <Shield className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
                Akses Riwayat Kasus Terbatas
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-slate-600">
                Peran Anda tidak memiliki izin melihat daftar kasus BK. Gunakan menu Laporan Masalah untuk melaporkan kendala siswa.
              </p>
            </div>
          ) : casesLoading ? (
            <div className="p-6">
              <LoadingState label="Memuat riwayat kasus BK siswa..." rows={3} />
            </div>
          ) : casesError ? (
            <div className="p-6">
              <ErrorState message={casesError} onRetry={loadStudentCases} />
            </div>
          ) : studentCases.length === 0 ? (
            <EmptyState
              title="Belum ada riwayat kasus BK"
              description="Siswa ini belum memiliki catatan kasus BK yang tercatat."
            />
          ) : (
            <div>
              {studentCases.some((c) => c.access_level === 'SUMMARY_ONLY') && (
                <div className="flex items-start gap-2.5 border-b border-slate-200 bg-slate-50 px-6 py-3 text-xs text-slate-700">
                  <Shield className="mt-0.5 h-4 w-4 shrink-0 text-navy-800" aria-hidden="true" />
                  <p>
                    Mode Ringkasan: hanya status dan metadata kasus yang ditampilkan tanpa isi catatan rahasia BK.
                  </p>
                </div>
              )}
              <div className="divide-y divide-slate-200">
                {studentCases.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-navy-800">{c.case_number}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600">{c.category_name}</span>
                        <span className="text-slate-400">·</span>
                        <span className={PRIORITY_STYLES[c.priority]}>{PRIORITY_LABELS[c.priority]}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-medium text-slate-800">{CASE_STATUS_LABELS[c.status]}</span>
                      </div>
                      <p className="mt-1 font-medium text-slate-900">{c.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Dibuka {c.opened_at.slice(0, 10)} · Konselor: {c.counselor_name || 'Belum ditetapkan'}
                      </p>
                    </div>
                    <Link
                      to={`/bk/kasus/${c.id}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-navy-800 hover:bg-slate-50"
                    >
                      Buka Detail Kasus
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {activeTab === 'konseling' && (
        <Card
          title="Riwayat Sesi Konseling (Rahasia BK)"
          description="Hanya dapat diakses oleh Guru BK dan Super Admin sesuai kebijakan privasi konseling sekolah."
          noPadding
        >
          {!canViewCounseling ? (
            <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-navy-800">
                <Lock className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-navy-800">
                Data Rahasia Terlindungi
              </p>
              <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
                Akses Riwayat Konseling Dibatasi
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-slate-600">
                Isi sesi konseling individu maupun kelompok bersifat konfidensial dan hanya dapat dilihat oleh Guru BK yang berwenang.
              </p>
            </div>
          ) : counselingLoading ? (
            <div className="p-6">
              <LoadingState label="Memuat riwayat sesi konseling siswa..." rows={3} />
            </div>
          ) : counselingError ? (
            <div className="p-6">
              <ErrorState message={counselingError} onRetry={loadStudentCounseling} />
            </div>
          ) : studentCounseling.length === 0 ? (
            <EmptyState
              title="Belum ada sesi konseling"
              description="Sesi konseling individu maupun kelompok yang melibatkan siswa ini akan tampil otomatis di sini."
            />
          ) : (
            <div className="divide-y divide-slate-200">
              {studentCounseling.map((s) => (
                <div key={s.id} className="space-y-1.5 px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-navy-800">{s.session_number}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-semibold text-slate-700">
                        {s.session_type === 'KELOMPOK' ? 'Konseling Kelompok' : 'Konseling Individu'}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-slate-600">
                        {s.session_date} ({s.start_time.slice(0, 5)})
                      </span>
                    </div>
                    <span className="text-slate-500">Konselor: {s.counselor_name}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{s.topic}</p>
                  <p className="text-sm text-slate-700">{s.process_summary}</p>
                  {s.result_summary && (
                    <p className="text-xs text-slate-600">
                      <strong>Hasil:</strong> {s.result_summary}
                    </p>
                  )}
                  {s.case_id && (
                    <Link
                      to={`/bk/kasus/${s.case_id}`}
                      className="inline-block font-mono text-xs font-medium text-navy-800 hover:underline"
                    >
                      Lihat Kasus Terkait: {s.case_number || `#${s.case_id}`}
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {!activeTabConfig.implemented && (
        <Card>
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <Clock className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-navy-800">
              Belum Tersedia · {activeTabConfig.plannedMilestone}
            </p>
            <h2 className="mt-1 font-display text-lg font-semibold text-slate-900">
              Tab {activeTabConfig.label} Belum Diaktifkan
            </h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
              {activeTabConfig.plannedDescription}
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}

