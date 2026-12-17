import type { ReactNode } from 'react';
import type { DataViewMode } from '../../types/ui';
import { cn } from '../../utils/cn';

export interface ModuleHeaderProps {
  title: string;
  description: string;
  metaText?: string;
  primaryAction?: ReactNode;
  secondaryAction?: ReactNode;
  viewMode?: DataViewMode;
  onViewModeChange?: (mode: DataViewMode) => void;
}

const VIEW_MODE_OPTIONS: Array<{ id: DataViewMode; label: string }> = [
  { id: 'ready', label: 'Data' },
  { id: 'loading', label: 'Muat' },
  { id: 'empty', label: 'Kosong' },
  { id: 'error', label: 'Galat' },
];

export function ModuleHeader({
  title,
  description,
  metaText,
  primaryAction,
  secondaryAction,
  viewMode,
  onViewModeChange,
}: ModuleHeaderProps) {
  return (
    <div className="flex flex-col gap-4 pb-6 border-b border-slate-200">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          {metaText && (
            <p className="text-xs font-medium text-slate-500">{metaText}</p>
          )}
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
            {title}
          </h1>
          <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
            {description}
          </p>
        </div>

        {(primaryAction || secondaryAction) && (
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {secondaryAction}
            {primaryAction}
          </div>
        )}
      </div>

      {viewMode && onViewModeChange && (
        <div className="flex items-center justify-between gap-3 flex-wrap text-xs text-slate-500">
          <span>Pratinjau status tampilan antarmuka (fondasi UI)</span>
          <div
            role="group"
            aria-label="Pengalih status tampilan"
            className="inline-flex items-center p-0.5 rounded-md bg-slate-100 border border-slate-200"
          >
            {VIEW_MODE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onViewModeChange(opt.id)}
                className={cn(
                  'px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0',
                  viewMode === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
