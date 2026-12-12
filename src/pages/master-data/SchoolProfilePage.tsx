import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Building2, Globe, Save } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { SchoolLogo } from '../../components/branding/SchoolLogo';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { Select } from '../../components/ui/Select';
import { Toast, type FeedbackBanner } from '../../components/ui/Toast';
import { PERMISSIONS } from '../../config/permissions';
import { masterDataService } from '../../services/masterDataService';
import { ApiRequestError } from '../../types/api';
import type { EducationLevel, SchoolProfile } from '../../types/masterData';

const LEVEL_OPTIONS: Array<{ value: EducationLevel; label: string }> = [
  { value: 'SD', label: 'SD — Sekolah Dasar' },
  { value: 'SMP', label: 'SMP — Sekolah Menengah Pertama' },
  { value: 'SMA', label: 'SMA — Sekolah Menengah Atas' },
  { value: 'SMK', label: 'SMK — Sekolah Menengah Kejuruan' },
];

export function SchoolProfilePage() {
  const { can } = useAuth();
  const canUpdate = can(PERMISSIONS.SCHOOL_UPDATE);

  const [profile, setProfile] = useState<SchoolProfile | null>(null);
  const [form, setForm] = useState<Partial<SchoolProfile>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await masterDataService.getSchoolProfile();
      setProfile(data);
      setForm(data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat profil sekolah.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  const handleChange = (field: keyof SchoolProfile, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canUpdate) return;
    setSaving(true);
    setFeedback(null);
    setFieldErrors({});
    try {
      const updated = await masterDataService.updateSchoolProfile(form);
      setProfile(updated);
      setForm(updated);
      setFeedback({ type: 'success', message: 'Profil sekolah berhasil diperbarui.' });
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFieldErrors(err.errors);
        setFeedback({ type: 'error', message: err.message });
      } else {
        setFeedback({ type: 'error', message: 'Gagal menyimpan perubahan profil sekolah.' });
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingState label="Memuat profil resmi sekolah..." />;
  }

  if (error || !profile) {
    return <ErrorState message={error ?? 'Profil sekolah belum tersedia.'} onRetry={fetchProfile} />;
  }

  return (
    <div className="space-y-6">
      <Toast feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Ringkasan Identitas Resmi Sekolah dengan Logo Resmi */}
      <Card>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <SchoolLogo size="lg" />
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Identitas Instansi · Jenjang {profile.education_level}
              </p>
              <h1 className="mt-0.5 font-display text-xl font-bold text-slate-900">
                {profile.school_name}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  NPSN:{' '}
                  <span className="font-mono font-medium text-slate-800">
                    {profile.npsn || 'Belum diisi'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <a
                    href={profile.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-navy-800 underline-offset-2 hover:underline"
                  >
                    {profile.website}
                  </a>
                </span>
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-500 sm:text-right">
            <p className="font-medium text-slate-700">
              {canUpdate ? 'Mode Kelola Aktif' : 'Mode Baca Saja'}
            </p>
            <p className="mt-0.5">Sumber logo: asset lokal resmi sekolah</p>
          </div>
        </div>
      </Card>

      {/* Form Data Profil Sekolah */}
      <Card
        title="Data Administratif & Alamat Sekolah"
        description={
          canUpdate
            ? 'Perbarui identitas resmi, alamat lengkap, dan informasi kepala sekolah yang digunakan pada dokumen dan laporan BK.'
            : 'Informasi resmi satuan pendidikan yang tercatat pada sistem BK SMART.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              label="Nama Sekolah"
              required
              disabled={!canUpdate}
              value={form.school_name ?? ''}
              onChange={(e) => handleChange('school_name', e.target.value)}
              error={fieldErrors.school_name}
            />
            <Select
              label="Jenjang Pendidikan"
              disabled={!canUpdate}
              options={LEVEL_OPTIONS}
              value={form.education_level ?? 'SMP'}
              onChange={(e) => handleChange('education_level', e.target.value)}
              error={fieldErrors.education_level}
            />
            <Input
              label="NPSN"
              placeholder="Contoh: 202084xx"
              disabled={!canUpdate}
              value={form.npsn ?? ''}
              onChange={(e) => handleChange('npsn', e.target.value)}
              className="font-mono"
            />
            <Input
              label="NSS (Opsional)"
              placeholder="Nomor Statistik Sekolah"
              disabled={!canUpdate}
              value={form.nss ?? ''}
              onChange={(e) => handleChange('nss', e.target.value)}
              className="font-mono"
            />
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h3 className="mb-4 font-display text-sm font-semibold text-slate-900">
              Alamat & Kontak Resmi
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <Input
                  label="Alamat Jalan"
                  disabled={!canUpdate}
                  value={form.address ?? ''}
                  onChange={(e) => handleChange('address', e.target.value)}
                />
              </div>
              <Input
                label="Desa / Kelurahan"
                disabled={!canUpdate}
                value={form.village ?? ''}
                onChange={(e) => handleChange('village', e.target.value)}
              />
              <Input
                label="Kecamatan"
                disabled={!canUpdate}
                value={form.district ?? ''}
                onChange={(e) => handleChange('district', e.target.value)}
              />
              <Input
                label="Kabupaten / Kota"
                disabled={!canUpdate}
                value={form.regency ?? ''}
                onChange={(e) => handleChange('regency', e.target.value)}
              />
              <Input
                label="Provinsi"
                disabled={!canUpdate}
                value={form.province ?? ''}
                onChange={(e) => handleChange('province', e.target.value)}
              />
              <Input
                label="Kode Pos"
                disabled={!canUpdate}
                value={form.postal_code ?? ''}
                onChange={(e) => handleChange('postal_code', e.target.value)}
                className="font-mono"
              />
              <Input
                label="Nomor Telepon"
                disabled={!canUpdate}
                value={form.phone ?? ''}
                onChange={(e) => handleChange('phone', e.target.value)}
              />
              <Input
                label="Email Resmi"
                type="email"
                disabled={!canUpdate}
                value={form.email ?? ''}
                onChange={(e) => handleChange('email', e.target.value)}
                error={fieldErrors.email}
              />
              <Input
                label="Website Resmi"
                required
                disabled={!canUpdate}
                value={form.website ?? ''}
                onChange={(e) => handleChange('website', e.target.value)}
                error={fieldErrors.website}
              />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h3 className="mb-4 font-display text-sm font-semibold text-slate-900">
              Pimpinan Satuan Pendidikan
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input
                label="Nama Kepala Sekolah"
                placeholder="Nama lengkap beserta gelar"
                disabled={!canUpdate}
                value={form.principal_name ?? ''}
                onChange={(e) => handleChange('principal_name', e.target.value)}
              />
              <Input
                label="NIP Kepala Sekolah"
                placeholder="18 digit NIP"
                disabled={!canUpdate}
                value={form.principal_nip ?? ''}
                onChange={(e) => handleChange('principal_nip', e.target.value)}
                className="font-mono"
              />
            </div>
          </div>

          {canUpdate && (
            <div className="flex items-center justify-end border-t border-slate-200 pt-5">
              <Button type="submit" loading={saving}>
                <Save className="h-4 w-4" aria-hidden="true" />
                Simpan Profil Sekolah
              </Button>
            </div>
          )}
        </form>
      </Card>
    </div>
  );
}
