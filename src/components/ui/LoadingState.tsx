interface LoadingStateProps {
  label?: string;
  rows?: number;
}

export function LoadingState({ label = 'Memuat data...', rows = 4 }: LoadingStateProps) {
  return (
    <div className="space-y-4 py-4" role="status" aria-live="polite">
      <p className="text-sm text-slate-600">{label}</p>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-10 w-full animate-pulse rounded-lg bg-slate-100"
            aria-hidden="true"
          />
        ))}
      </div>
    </div>
  );
}
