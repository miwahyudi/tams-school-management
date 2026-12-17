import { useState } from 'react';
import { Lock } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { StatCard } from '../../components/shared/StatCard';
import {
  Alert,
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
import type { GradeSheetRow } from '../../types/domain';
import type { ColumnDef } from '../../types/ui';

export function GradeProcessingModule() {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const [rows, setRows] = useState<GradeSheetRow[]>(() =>
    foundationService.getGradeSheet()
  );

  const table = useTableState<GradeSheetRow>({
    data: rows,
    searchFields: (row) => [
      row.nisn,
      row.studentName,
      row.className,
      row.subject,
      row.predicate,
    ],
    initialPageSize: 5,
  });

  const avgFinal = Math.round(
    rows.reduce((acc, r) => acc + r.finalScore, 0) / Math.max(1, rows.length)
  );
  const lockedCount = rows.filter((r) => r.lockStatus === 'TERKUNCI').length;

  const handleLockAll = () => {
    setRows((prev) => prev.map((r) => ({ ...r, lockStatus: 'TERKUNCI' })));
    addToast({
      variant: 'success',
      title: 'Lembar nilai dikunci (Simulasi)',
      description: 'Seluruh baris nilai sampel kini berstatus TERKUNCI pada state sesi UI.',
    });
  };

  const columns: ColumnDef<GradeSheetRow>[] = [
    {
      key: 'nisn',
      header: 'NISN',
      widthClass: 'w-32',
      render: (row) => (
        <span className="font-mono text-xs text-slate-600">{row.nisn}</span>
      ),
    },
    {
      key: 'student',
      header: 'Peserta Didik',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.studentName}</p>
          <p className="text-xs text-slate-500">
            Kelas {row.className} · {row.subject}
          </p>
        </div>
      ),
    },
    {
      key: 'formative',
      header: 'Rata Formatif',
      align: 'right',
      widthClass: 'w-28',
      render: (row) => row.formativeAvg,
    },
    {
      key: 'summative',
      header: 'Rata Sumatif',
      align: 'right',
      widthClass: 'w-28',
      render: (row) => row.summativeAvg,
    },
    {
      key: 'final',
      header: 'Nilai Akhir',
      align: 'right',
      widthClass: 'w-28',
      render: (row) => (
        <span className="font-semibold text-slate-900">{row.finalScore}</span>
      ),
    },
    {
      key: 'predicate',
      header: 'Predikat',
      widthClass: 'w-36',
      render: (row) => (
        <Badge
          variant={
            row.predicate === 'Sangat Baik'
              ? 'success'
              : row.predicate === 'Baik'
                ? 'info'
                : row.predicate === 'Cukup'
                  ? 'warning'
                  : 'danger'
          }
        >
          {row.predicate}
        </Badge>
      ),
    },
    {
      key: 'lock',
      header: 'Kunci Nilai',
      widthClass: 'w-28',
      render: (row) => (
        <Badge variant={row.lockStatus === 'TERKUNCI' ? 'neutral' : 'warning'}>
          {row.lockStatus === 'TERKUNCI' ? 'Terkunci' : 'Draf'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Asesmen & Pelaporan · Rekapitulasi & Penguncian Nilai"
        title="Pengolahan Nilai"
        description="Agregasi nilai formatif dan sumatif menjadi nilai akhir dan predikat sebelum penyusunan snapshot Raport."
        viewMode={mode}
        onViewModeChange={setMode}
        primaryAction={
          <Button
            size="sm"
            onClick={handleLockAll}
            leftIcon={<Lock className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Kunci Nilai Simulasi
          </Button>
        }
      />

      <Alert variant="warning" title="Formula Pembobotan Menunggu Finalisasi O-05">
        Nilai akhir di bawah ini memakai rata-rata simulasi sementara (50% formatif / 50% sumatif). Formula resmi mengikuti keputusan tata kelola O-05 per jenjang.
      </Alert>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Rata-Rata Nilai Akhir"
          value={avgFinal}
          unit="/ 100"
          caption="Kalkulasi sampel Matematika Kelas IV"
        />
        <StatCard
          label="Baris Terkunci"
          value={`${lockedCount} / ${rows.length}`}
          unit="siswa"
          caption="Siap diteruskan ke snapshot Raport"
        />
        <StatCard
          label="Pembobotan Simulasi"
          value="50 : 50"
          caption="Placeholder antarmuka (O-05)"
        />
      </div>

      <Card noPadding>
        <div className="p-4 border-b border-slate-200">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari NISN, nama siswa, atau predikat..."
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
