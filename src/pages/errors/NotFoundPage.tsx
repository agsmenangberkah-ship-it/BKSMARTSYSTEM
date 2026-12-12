import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
      <p className="font-mono text-xs font-medium text-slate-500">HTTP 404</p>
      <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
        Halaman Tidak Ditemukan
      </h2>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        Alamat yang Anda tuju tidak tersedia di sistem BK SMART.
      </p>
      <div className="mt-6">
        <Button type="button" onClick={() => navigate('/dashboard')}>
          Kembali ke Dashboard
        </Button>
      </div>
    </div>
  );
}
