import { useMemo, useState } from 'react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { StatCard } from '../../components/shared/StatCard';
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
import type { AtpRecord } from '../../types/domain';
import type { ColumnDef } from '../../types/ui';
import { formatNumberID } from '../../utils/format';

export function AtpModule() {
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const atps = foundationService.getAtps();
  const [subjectFilter, setSubjectFilter] = useState('ALL');

  const filtered = useMemo(() => {
    if (subjectFilter === 'ALL') return atps;
    return atps.filter((item) => item.subject === subjectFilter);
  }, [atps, subjectFilter]);

  const table = useTableState<AtpRecord>({
    data: filtered,
    searchFields: (row) => [row.tpCode, row.tpSummary, row.subject, row.phase],
    initialPageSize: 5,
  });

  const totalHours = filtered.reduce((sum, item) => sum + item.estimatedHours, 0);

  const columns: ColumnDef<AtpRecord>[] = [
    {
      key: 'order',
      header: 'Urutan',
      align: 'center',
      widthClass: 'w-20',
      render: (row) => (
        <span className="font-mono font-semibold text-slate-900">
          {String(row.sequenceOrder).padStart(2, '0')}
        </span>
      ),
    },
    {
      key: 'subject',
      header: 'Mata Pelajaran',
      widthClass: 'w-44',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.subject}</p>
          <p className="text-xs text-slate-500">
            {row.phase} · Semester {row.semester}
          </p>
        </div>
      ),
    },
    {
      key: 'tp',
      header: 'Tujuan Pembelajaran Terkait',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-800">{row.tpSummary}</p>
          <p className="font-mono text-xs text-slate-500 mt-0.5">{row.tpCode}</p>
        </div>
      ),
    },
    {
      key: 'hours',
      header: 'Alokasi JP',
      align: 'right',
      widthClass: 'w-28',
      render: (row) => `${row.estimatedHours} JP`,
    },
    {
      key: 'status',
      header: 'Status',
      widthClass: 'w-32',
      render: (row) => (
        <Badge
          variant={
            row.status === 'SELESAI'
              ? 'success'
              : row.status === 'TERJADWAL'
                ? 'info'
                : 'warning'
          }
        >
          {row.status === 'SELESAI'
            ? 'Selesai'
            : row.status === 'TERJADWAL'
              ? 'Terjadwal'
              : 'Draf'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Kurikulum & Pembelajaran · Pengurutan Alur Semester"
        title="Alur Tujuan Pembelajaran (ATP)"
        description="Pengurutan logis Tujuan Pembelajaran per fase dan semester beserta estimasi alokasi jam pelajaran (JP)."
        viewMode={mode}
        onViewModeChange={setMode}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Langkah Alur"
          value={formatNumberID(filtered.length)}
          unit="entri TP"
          caption="Terurut berdasarkan urutan penyampaian semester"
        />
        <StatCard
          label="Total Estimasi Alokasi"
          value={formatNumberID(totalHours)}
          unit="JP"
          caption="Akumulasi jam pelajaran untuk filter aktif"
        />
        <StatCard
          label="Semester Rujukan"
          value="Ganjil"
          unit="2026/2027"
          caption="Siap diturunkan ke instrumen Penilaian"
        />
      </div>

      <Card noPadding>
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari kode TP atau ringkasan materi..."
          />
          <div className="w-full sm:w-52">
            <Select
              aria-label="Filter mata pelajaran ATP"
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
