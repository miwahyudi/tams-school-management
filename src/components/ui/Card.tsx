import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

export interface CardProps {
  title?: string;
  description?: string;
  action?: ReactNode;
  footer?: ReactNode;
  noPadding?: boolean;
  children: ReactNode;
  className?: string;
}

export function Card({
  title,
  description,
  action,
  footer,
  noPadding = false,
  children,
  className,
}: CardProps) {
  return (
    <section
      className={cn(
        'rounded-lg border border-slate-200 bg-white overflow-hidden',
        className
      )}
    >
      {(title || description || action) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
            )}
            {description && (
              <p className="text-xs text-slate-500 mt-0.5">{description}</p>
            )}
          </div>
          {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
        </div>
      )}

      <div className={cn(!noPadding && 'p-5')}>{children}</div>

      {footer && (
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70">
          {footer}
        </div>
      )}
    </section>
  );
}
