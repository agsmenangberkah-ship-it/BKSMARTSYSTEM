import { useNavigate } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { Button } from '../../components/ui/Button';

interface ForbiddenPageProps {
  requiredPermission?: string;
}

export function ForbiddenPage({ requiredPermission }: ForbiddenPageProps) {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700">
        <ShieldOff className="h-6 w-6" aria-hidden="true" />
      </div>
      <p className="mt-4 font-mono text-xs font-medium text-red-700">HTTP 403</p>
      <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">Akses Ditolak</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
        Peran akun Anda tidak memiliki izin untuk membuka halaman ini. Pembatasan akses divalidasi
        pada antarmuka dan server API.
      </p>
      {requiredPermission && (
        <p className="mt-2 font-mono text-xs text-slate-500">
          Izin diperlukan: {requiredPermission}
        </p>
      )}
      <div className="mt-6">
        <Button type="button" onClick={() => navigate('/dashboard')}>
          Kembali ke Dashboard
        </Button>
      </div>
    </div>
  );
}
