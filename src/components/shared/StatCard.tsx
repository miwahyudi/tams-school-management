import { cn } from '../../utils/cn';

export interface StatCardProps {
  label: string;
  value: string | number;
  unit?: string;
  caption?: string;
  className?: string;
}

export function StatCard({
  label,
  value,
  unit,
  caption,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-slate-200 bg-white px-5 py-4 flex flex-col justify-between',
        className
      )}
    >
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
        <span className="text-2xl font-semibold tracking-tight text-slate-900">
          {value}
        </span>
        {unit && <span className="text-xs font-medium text-slate-500">{unit}</span>}
      </div>
      {caption && (
        <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{caption}</p>
      )}
    </div>
  );
}
