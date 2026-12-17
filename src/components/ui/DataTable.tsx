import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ColumnDef, DataViewMode } from '../../types/ui';
import { cn } from '../../utils/cn';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  rowKey: (row: T) => string;
  viewMode?: DataViewMode;
  sortKey?: string | null;
  sortDirection?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  errorDescription?: string;
  onRetry?: () => void;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  viewMode = 'ready',
  sortKey,
  sortDirection = 'asc',
  onSort,
  onRowClick,
  emptyTitle,
  emptyDescription,
  emptyAction,
  errorDescription,
  onRetry,
  className,
}: DataTableProps<T>) {
  if (viewMode === 'loading') {
    return (
      <div className={cn('overflow-hidden', className)}>
        <LoadingState variant="table" rows={5} />
      </div>
    );
  }

  if (viewMode === 'error') {
    return (
      <div className={cn('overflow-hidden', className)}>
        <ErrorState description={errorDescription} onRetry={onRetry} />
      </div>
    );
  }

  if (viewMode === 'empty' || data.length === 0) {
    return (
      <div className={cn('overflow-hidden', className)}>
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      </div>
    );
  }

  return (
    <div className={cn('w-full overflow-x-auto bg-white', className)}>
      <table className="w-full border-collapse text-left text-sm tabular-nums">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-600">
            {columns.map((col) => {
              const isSorted = sortKey === col.key;
              const alignClass =
                col.align === 'right'
                  ? 'text-right'
                  : col.align === 'center'
                    ? 'text-center'
                    : 'text-left';

              return (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    'px-4 py-3 whitespace-nowrap select-none',
                    alignClass,
                    col.widthClass
                  )}
                >
                  {col.sortable && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(col.key)}
                      className={cn(
                        'inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-slate-950 cursor-pointer',
                        col.align === 'right' && 'flex-row-reverse'
                      )}
                    >
                      <span>{col.header}</span>
                      {isSorted ? (
                        sortDirection === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5 text-[#1E3A8A]" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5 text-[#1E3A8A]" aria-hidden="true" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/80">
          {data.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                'transition-colors duration-100',
                onRowClick
                  ? 'hover:bg-slate-50 cursor-pointer'
                  : 'hover:bg-slate-50/60'
              )}
            >
              {columns.map((col) => {
                const alignClass =
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                      ? 'text-center'
                      : 'text-left';

                return (
                  <td
                    key={col.key}
                    className={cn(
                      'px-4 py-3 text-slate-800 align-middle',
                      alignClass,
                      col.widthClass
                    )}
                  >
                    {col.render(row)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
