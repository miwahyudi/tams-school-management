import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface LoadingStateProps {
  variant?: 'spinner' | 'table' | 'cards';
  label?: string;
  rows?: number;
  className?: string;
}

export function LoadingState({
  variant = 'spinner',
  label = 'Memuat data lembaga...',
  rows = 5,
  className,
}: LoadingStateProps) {
  if (variant === 'table') {
    return (
      <div
        role="status"
        aria-label={label}
        className={cn('divide-y divide-slate-200 bg-white', className)}
      >
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center gap-4 px-4 h-11 animate-pulse"
          >
            <div className="h-3.5 w-24 rounded bg-slate-200 shrink-0" />
            <div className="h-3.5 flex-1 max-w-xs rounded bg-slate-200" />
            <div className="h-3.5 w-20 rounded bg-slate-100 hidden sm:block" />
            <div className="h-3.5 w-16 rounded bg-slate-200 ml-auto" />
          </div>
        ))}
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  if (variant === 'cards') {
    return (
      <div
        role="status"
        aria-label={label}
        className={cn('grid grid-cols-1 md:grid-cols-3 gap-4', className)}
      >
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-lg border border-slate-200 bg-white p-5 space-y-3 animate-pulse"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="h-7 w-20 rounded bg-slate-200" />
            <div className="h-3 w-40 rounded bg-slate-100" />
          </div>
        ))}
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className={cn(
        'flex flex-col items-center justify-center py-12 px-6 text-center bg-white',
        className
      )}
    >
      <Loader2
        className="w-6 h-6 text-[#1E3A8A] animate-spin mb-3"
        aria-hidden="true"
      />
      <p className="text-sm font-medium text-slate-700">{label}</p>
    </div>
  );
}
