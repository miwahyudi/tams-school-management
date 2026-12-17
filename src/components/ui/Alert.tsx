import type { ReactNode } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import type { SemanticVariant } from '../../types/ui';
import { cn } from '../../utils/cn';

export interface AlertProps {
  variant?: Exclude<SemanticVariant, 'neutral'>;
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
  action?: ReactNode;
  className?: string;
}

const ALERT_STYLES: Record<
  Exclude<SemanticVariant, 'neutral'>,
  { container: string; iconColor: string; Icon: typeof Info }
> = {
  info: {
    container: 'bg-slate-50 border-slate-200 text-slate-800',
    iconColor: 'text-[#1E3A8A]',
    Icon: Info,
  },
  success: {
    container: 'bg-emerald-50/70 border-emerald-200 text-emerald-950',
    iconColor: 'text-emerald-700',
    Icon: CheckCircle2,
  },
  warning: {
    container: 'bg-amber-50/80 border-amber-200 text-amber-950',
    iconColor: 'text-amber-700',
    Icon: AlertTriangle,
  },
  danger: {
    container: 'bg-red-50/80 border-red-200 text-red-950',
    iconColor: 'text-red-700',
    Icon: AlertCircle,
  },
};

export function Alert({
  variant = 'info',
  title,
  children,
  onDismiss,
  action,
  className,
}: AlertProps) {
  const { container, iconColor, Icon } = ALERT_STYLES[variant];

  return (
    <div
      role={variant === 'danger' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-3 rounded-lg border px-4 py-3.5 text-sm',
        container,
        className
      )}
    >
      <Icon
        className={cn('w-4 h-4 mt-0.5 shrink-0', iconColor)}
        aria-hidden="true"
      />
      <div className="flex-1 min-w-0 space-y-1">
        {title && <p className="font-semibold text-slate-900">{title}</p>}
        <div className="text-slate-700 leading-relaxed">{children}</div>
        {action && <div className="pt-1.5">{action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup pemberitahuan"
          className="p-1 rounded text-slate-500 hover:text-slate-800 hover:bg-black/5 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
