import { useMemo, useState } from 'react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import {
  Badge,
  Card,
  DataTable,
  Pagination,
  SearchInput,
  Select,
} from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useTableState } from '../../hooks/useTableState';
import { foundationService } from '../../services/foundationService';
import type { CpRecord } from '../../types/domain';
import type { ColumnDef } from '../../types/ui';

export function CpModule() {
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const cps = foundationService.getCps();
  const [subjectFilter, setSubjectFilter] = useState('ALL');

  const filtered = useMemo(() => {
    if (subjectFilter === 'ALL') return cps;
    return cps.filter((c) => c.subject === subjectFilter);
  }, [cps, subjectFilter]);

  const table = useTableState<CpRecord>({
    data: filtered,
    searchFields: (row) => [
      row.code,
      row.subject,
      row.phase,
      row.element,
      row.statement,
    ],
    initialPageSize: 5,
  });

  const columns: ColumnDef<CpRecord>[] = [
    {
      key: 'code',
      header: 'Kode CP',
      widthClass: 'w-36',
      render: (row) => (
        <span className="font-mono text-xs font-medium text-slate-800">
          {row.code}
        </span>
      ),
    },
    {
      key: 'subject',
      header: 'Mapel & Fase',
      widthClass: 'w-44',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.subject}</p>
          <p className="text-xs text-slate-500">
            {row.phase} · {row.element}
          </p>
        </div>
      ),
    },
    {
      key: 'statement',
      header: 'Rumusan Capaian Pembelajaran',
      render: (row) => (
        <p className="text-sm text-slate-700 leading-relaxed max-w-xl">
          {row.statement}
        </p>
      ),
    },
    {
      key: 'status',
      header: 'Versi & Status',
      widthClass: 'w-36',
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-slate-500">{row.version}</span>
          <Badge variant={row.status === 'AKTIF' ? 'success' : 'warning'}>
            {row.status === 'AKTIF' ? 'Aktif' : 'Revisi'}
          </Badge>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Kurikulum & Pembelajaran · Rujukan Kompetensi"
        title="Capaian Pembelajaran (CP)"
        description="Daftar Capaian Pembelajaran per mata pelajaran, fase, dan elemen sebagai dasar penurunan Tujuan Pembelajaran (TP)."
        viewMode={mode}
        onViewModeChange={setMode}
      />

      <Card noPadding>
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari kode CP, elemen, atau rumusan..."
          />
          <div className="w-full sm:w-52">
            <Select
              aria-label="Filter mata pelajaran CP"
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                table.setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Mata Pelajaran' },
                { value: 'Matematika', label: 'Matematika' },
                { value: 'IPAS', label: 'IPAS' },
                { value: 'Bahasa Indonesia', label: 'Bahasa Indonesia' },
              ]}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={table.paginate(table.filteredData)}
          rowKey={(row) => row.id}
          viewMode={mode}
          onRetry={simulateReload}
        />

        {mode === 'ready' && (
          <Pagination
            page={table.page}
            totalPages={table.totalPages}
            totalItems={table.totalItems}
            pageSize={table.pageSize}
            onPageChange={table.setPage}
            onPageSizeChange={table.setPageSize}
          />
        )}
      </Card>
    </div>
  );
}
