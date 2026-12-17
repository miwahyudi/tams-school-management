import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Pagination,
  SearchInput,
} from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useTableState } from '../../hooks/useTableState';
import { useToast } from '../../hooks/useToast';
import { foundationService } from '../../services/foundationService';
import type { AssessmentCategory, AssessmentRecord } from '../../types/domain';
import type { ColumnDef, SemanticVariant } from '../../types/ui';
import { cn } from '../../utils/cn';

function categoryVariant(category: AssessmentCategory): SemanticVariant {
  switch (category) {
    case 'DIAGNOSTIK':
      return 'neutral';
    case 'FORMATIF':
      return 'info';
    case 'SUMMATIF':
      return 'warning';
  }
}

export function AssessmentModule() {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const assessments = foundationService.getAssessments();
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | AssessmentCategory>(
    'ALL'
  );

  const filtered = useMemo(() => {
    if (categoryFilter === 'ALL') return assessments;
    return assessments.filter((item) => item.category === categoryFilter);
  }, [assessments, categoryFilter]);

  const table = useTableState<AssessmentRecord>({
    data: filtered,
    searchFields: (row) => [
      row.code,
      row.title,
      row.subject,
      row.className,
      row.tpCode,
    ],
    initialPageSize: 5,
  });

  const tabs: Array<{ id: 'ALL' | AssessmentCategory; label: string }> = [
    { id: 'ALL', label: 'Semua Kategori' },
    { id: 'DIAGNOSTIK', label: 'Diagnostik' },
    { id: 'FORMATIF', label: 'Formatif' },
    { id: 'SUMMATIF', label: 'Sumatif' },
  ];

  const columns: ColumnDef<AssessmentRecord>[] = [
    {
      key: 'code',
      header: 'Kode & Judul Asesmen',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.title}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            <span className="font-mono">{row.code}</span> · {row.subject} · Kelas{' '}
            {row.className} · {row.tpCode}
          </p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Kategori (A-51)',
      widthClass: 'w-32',
      render: (row) => (
        <Badge variant={categoryVariant(row.category)}>{row.category}</Badge>
      ),
    },
    {
      key: 'date',
      header: 'Jadwal',
      widthClass: 'w-32',
      render: (row) => (
        <span className="text-xs text-slate-600 whitespace-nowrap">
          {row.scheduledDate}
        </span>
      ),
    },
    {
      key: 'progress',
      header: 'Input Nilai',
      align: 'right',
      widthClass: 'w-28',
      render: (row) => `${row.gradedStudents} / ${row.totalStudents}`,
    },
    {
      key: 'status',
      header: 'Status',
      widthClass: 'w-28',
      render: (row) => (
        <Badge
          variant={
            row.status === 'SELESAI'
              ? 'success'
              : row.status === 'BERJALAN'
                ? 'info'
                : 'neutral'
          }
        >
          {row.status === 'SELESAI'
            ? 'Selesai'
            : row.status === 'BERJALAN'
              ? 'Berjalan'
              : 'Terjadwal'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Asesmen & Pelaporan · Instrumen Berbasis TP (A-51)"
        title="Penilaian"
        description="Perencanaan dan pemantauan asesmen Diagnostik, Formatif, dan Sumatif yang tertaut langsung ke Tujuan Pembelajaran."
        viewMode={mode}
        onViewModeChange={setMode}
        primaryAction={
          <Button
            size="sm"
            onClick={() =>
              addToast({
                variant: 'info',
                title: 'Pembuatan instrumen penilaian (Placeholder)',
                description:
                  'Alur input rubrik dan skor per siswa akan disambungkan pada tahap modul operasional.',
              })
            }
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Buat Penilaian
          </Button>
        }
      />

      <Card noPadding>
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter kategori penilaian"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={categoryFilter === tab.id}
                onClick={() => {
                  setCategoryFilter(tab.id);
                  table.setPage(1);
                }}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0',
                  categoryFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari kode, judul, atau kelas..."
          />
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
