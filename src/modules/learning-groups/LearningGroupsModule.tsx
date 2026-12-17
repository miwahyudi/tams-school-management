import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { StatCard } from '../../components/shared/StatCard';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Pagination,
  SearchInput,
  Select,
} from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useTableState } from '../../hooks/useTableState';
import { useToast } from '../../hooks/useToast';
import { foundationService } from '../../services/foundationService';
import type { LearningGroupRecord } from '../../types/domain';
import type { ColumnDef } from '../../types/ui';
import { formatNumberID, formatPercent } from '../../utils/format';

export function LearningGroupsModule() {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const groups = foundationService.getLearningGroups();
  const [phaseFilter, setPhaseFilter] = useState('ALL');

  const phaseFiltered = useMemo(() => {
    if (phaseFilter === 'ALL') return groups;
    return groups.filter((g) => g.phase === phaseFilter);
  }, [groups, phaseFilter]);

  const table = useTableState<LearningGroupRecord>({
    data: phaseFiltered,
    searchFields: (row) => [
      row.name,
      row.gradeLevel,
      row.phase,
      row.homeroomTeacher,
      row.curriculumVersion,
    ],
    initialPageSize: 5,
  });

  const totalStudents = groups.reduce((acc, g) => acc + g.studentCount, 0);
  const totalCapacity = groups.reduce((acc, g) => acc + g.capacity, 0);

  const columns: ColumnDef<LearningGroupRecord>[] = [
    {
      key: 'name',
      header: 'Rombel',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">
            {row.gradeLevel} · {row.phase}
          </p>
        </div>
      ),
    },
    {
      key: 'homeroom',
      header: 'Wali Kelas',
      render: (row) => row.homeroomTeacher,
    },
    {
      key: 'curriculum',
      header: 'Kurikulum',
      render: (row) => <Badge variant="info">{row.curriculumVersion}</Badge>,
    },
    {
      key: 'count',
      header: 'Terisi / Daya Tampung',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums">
          {row.studentCount} / {row.capacity} (
          {formatPercent(row.studentCount, row.capacity)})
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={row.status === 'AKTIF' ? 'success' : 'neutral'}>
          {row.status === 'AKTIF' ? 'Aktif' : 'Arsip'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Master & Kelembagaan · Pengelompokan Kelas"
        title="Rombongan Belajar"
        description="Pemetaan kelas/rombongan belajar per tingkat dan fase, penetapan wali kelas, serta versi kurikulum yang berlaku."
        viewMode={mode}
        onViewModeChange={setMode}
        primaryAction={
          <Button
            size="sm"
            onClick={() =>
              addToast({
                variant: 'info',
                title: 'Pembentukan rombel (Placeholder)',
                description:
                  'Penambahan rombongan belajar akan terhubung dengan Tahun Ajaran aktif pada tahap implementasi operasional.',
              })
            }
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Buat Rombel
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Rombongan Belajar"
          value={formatNumberID(groups.length)}
          unit="kelas aktif"
          caption="Mencakup Fase A, Fase B, dan Fase C"
        />
        <StatCard
          label="Total Peserta Didik Terpetakan"
          value={formatNumberID(totalStudents)}
          unit={`/ ${formatNumberID(totalCapacity)} kursi`}
          caption={`Okupansi ${formatPercent(totalStudents, totalCapacity)}`}
        />
        <StatCard
          label="Kurikulum Rujukan"
          value="KM-2024"
          caption="Seragam pada seluruh rombel aktif TA 2026/2027"
        />
      </div>

      <Card noPadding>
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari nama rombel atau wali kelas..."
          />
          <div className="w-full sm:w-48">
            <Select
              aria-label="Filter fase rombongan belajar"
              value={phaseFilter}
              onChange={(e) => {
                setPhaseFilter(e.target.value);
                table.setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Fase' },
                { value: 'Fase A', label: 'Fase A' },
                { value: 'Fase B', label: 'Fase B' },
                { value: 'Fase C', label: 'Fase C' },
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
