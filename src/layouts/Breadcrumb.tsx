import { ChevronRight } from 'lucide-react';
import type { BreadcrumbItem, ModuleId } from '../types/navigation';

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  onNavigate: (moduleId: ModuleId) => void;
}

export function Breadcrumb({ items, onNavigate }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1.5 text-sm min-w-0 overflow-hidden">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.label}-${idx}`} className="flex items-center gap-1.5 min-w-0">
              {idx > 0 && (
                <ChevronRight
                  className="w-3.5 h-3.5 text-slate-400 shrink-0"
                  aria-hidden="true"
                />
              )}
              {isLast ? (
                <span
                  aria-current="page"
                  className="font-semibold text-slate-900 truncate"
                >
                  {item.label}
                </span>
              ) : item.moduleId ? (
                <button
                  type="button"
                  onClick={() => onNavigate(item.moduleId!)}
                  className="text-slate-500 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {item.label}
                </button>
              ) : (
                <span className="text-slate-500 hidden sm:inline whitespace-nowrap shrink-0">
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
