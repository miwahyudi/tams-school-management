import type { ReactNode } from 'react';

export type SemanticVariant = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export type DataViewMode = 'ready' | 'loading' | 'empty' | 'error';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: Exclude<SemanticVariant, 'neutral'>;
  durationMs?: number;
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface ColumnDef<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  widthClass?: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
}
