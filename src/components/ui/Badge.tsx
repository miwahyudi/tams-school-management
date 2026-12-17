import type { ReactNode } from 'react';
import type { SemanticVariant } from '../../types/ui';
import { cn } from '../../utils/cn';

export interface BadgeProps {
  variant?: SemanticVariant;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<SemanticVariant, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  info: 'bg-blue-50 text-[#1E3A8A] border-blue-200',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-800 border-red-200',
};

export function Badge({
  variant = 'neutral',
  children,
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border whitespace-nowrap shrink-0',
        VARIANT_CLASSES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
