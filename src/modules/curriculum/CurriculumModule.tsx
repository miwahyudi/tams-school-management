import { useState } from 'react';
import { Eye } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  Modal,
  SearchInput,
} from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useTableState } from '../../hooks/useTableState';
import { foundationService } from '../../services/foundationService';
import type { CurriculumVersion } from '../../types/domain';
import type { ColumnDef } from '../../types/ui';
import { formatNumberID } from '../../utils/format';

export function CurriculumModule() {
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const curriculums = foundationService.getCurriculums();
  const [selected, setSelected] = useState<CurriculumVersion | null>(null);

  const table = useTableState<CurriculumVersion>({
    data: curriculums,
    searchFields: (row) => [row.code, row.name, row.regulationRef, row.effectiveYear],
    initialPageSize: 5,
  });

  const columns: ColumnDef<CurriculumVersion>[] = [
    {
      key: 'code',
      header: 'Kode Versi',
      widthClass: 'w-28',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-800">
          {row.code}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Nama Kurikulum & Dasar Regulasi',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500 mt-0.5">{row.regulationRef}</p>
        </div>
      ),
    },
    {
      key: 'levels',
      header: 'Jenjang',
      render: (row) => (
        <span className="text-xs text-slate-600">
          {row.applicableLevels.join(' · ')}
        </span>
      ),
    },
    {
      key: 'cpCount',
      header: 'Jumlah CP',
      align: 'right',
      widthClass: 'w-28',
      render: (row) => formatNumberID(row.cpCount),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge
          variant={
            row.status === 'BERLAKU'
              ? 'success'
              : row.status === 'DRAF'
                ? 'warning'
                : 'neutral'
          }
        >
          {row.status === 'BERLAKU'
            ? 'Berlaku'
            : row.status === 'DRAF'
              ? 'Draf'
              : 'Arsip'}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: 'Detail',
      align: 'right',
      widthClass: 'w-24',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setSelected(row)}
          leftIcon={<Eye className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          Lihat
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Kurikulum & Pembelajaran · Registri Versi"
        title="Kurikulum"
        description="Pengelolaan versi kurikulum yang diadopsi lembaga, referensi regulasi resmi, dan arsip kurikulum tahun ajaran sebelumnya."
        viewMode={mode}
        onViewModeChange={setMode}
      />

      <Alert variant="info" title="Prinsip Ketertelusuran Versi Kurikulum">
        Setiap perubahan regulasi dicatat sebagai versi baru tanpa menimpa arsip historis CP/TP/ATP pada tahun ajaran yang sudah selesai.
      </Alert>

      <Card noPadding>
        <div className="p-4 border-b border-slate-200">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari kode, nama kurikulum, atau regulasi..."
          />
        </div>

        <DataTable
          columns={columns}
          data={table.filteredData}
          rowKey={(row) => row.id}
          viewMode={mode}
          onRetry={simulateReload}
        />
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? 'Detail Kurikulum'}
        description="Metadata versi kurikulum pada repositori simulasi."
        footer={
          <Button variant="outline" onClick={() => setSelected(null)}>
            Tutup
          </Button>
        }
      >
        {selected && (
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Kode Versi</dt>
              <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                {selected.code}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Dasar Regulasi</dt>
              <dd className="text-slate-800 mt-0.5">{selected.regulationRef}</dd>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-xs text-slate-500">Tahun Efektif</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {selected.effectiveYear}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Cakupan Jenjang</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {selected.applicableLevels.join(', ')}
                </dd>
              </div>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
