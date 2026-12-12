import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface FeedbackBanner {
  type: 'success' | 'error';
  message: string;
}

interface ToastProps {
  feedback: FeedbackBanner | null;
  onDismiss: () => void;
}

export function Toast({ feedback, onDismiss }: ToastProps) {
  if (!feedback) {
    return null;
  }

  const isSuccess = feedback.type === 'success';

  return (
    <div
      role={isSuccess ? 'status' : 'alert'}
      className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
        isSuccess
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : 'border-red-200 bg-red-50 text-red-900'
      }`}
    >
      <div className="flex items-center gap-2.5">
        {isSuccess ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
        ) : (
          <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
        )}
        <span>{feedback.message}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup notifikasi"
        className="rounded p-1 hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
