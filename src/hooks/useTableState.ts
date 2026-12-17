import { useMemo, useState } from 'react';

export interface UseTableStateOptions<T> {
  data: T[];
  searchFields: (row: T) => string[];
  initialPageSize?: number;
}

export function useTableState<T>({
  data,
  searchFields,
  initialPageSize = 5,
}: UseTableStateOptions<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data;
    return data.filter((row) =>
      searchFields(row).some((field) => field.toLowerCase().includes(q))
    );
  }, [data, searchQuery, searchFields]);

  const totalItems = filteredData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPage(1);
  };

  const handlePageSizeChange = (nextSize: number) => {
    setPageSize(nextSize);
    setPage(1);
  };

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
    setPage(1);
  };

  const paginate = (rows: T[]): T[] => {
    const start = (safePage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  };

  return {
    searchQuery,
    setSearchQuery: handleSearchChange,
    page: safePage,
    setPage,
    pageSize,
    setPageSize: handlePageSizeChange,
    totalItems,
    totalPages,
    sortKey,
    sortDirection,
    handleSort,
    filteredData,
    paginate,
  };
}
