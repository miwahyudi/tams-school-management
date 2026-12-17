import { useMemo, useState } from 'react';
import { FilePlus2 } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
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
import type { AdministrationDoc } from '../../types/domain';
import type { ColumnDef } from '../../types/ui';

function formatCategoryLabel(cat: AdministrationDoc['category']): string {
  switch (cat) {
    case 'JURNAL_MENGAJAR':
      return 'Jurnal Mengajar';
    case 'RPM_MODUL':
      return 'RPM / Modul Ajar';
    case 'KALENDER_AKADEMIK':
      return 'Kalender Akademik';
    case 'SURAT_TUGAS':
      return 'Surat Tugas';
  }
}

export function AdministrationModule() {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const docs = foundationService.getAdminDocs();
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const filtered = useMemo(() => {
    if (categoryFilter === 'ALL') return docs;
    return docs.filter((item) => item.category === categoryFilter);
  }, [docs, categoryFilter]);

  const table = useTableState<AdministrationDoc>({
    data: filtered,
    searchFields: (row) => [
      row.docNumber,
      row.title,
      row.owner,
      formatCategoryLabel(row.category),
    ],
    initialPageSize: 5,
  });

  const columns: ColumnDef<AdministrationDoc>[] = [
    {
      key: 'docNumber',
      header: 'Nomor Dokumen',
      widthClass: 'w-36',
      render: (row) => (
        <span className="font-mono text-xs text-slate-600">{row.docNumber}</span>
      ),
    },
    {
      key: 'title',
      header: 'Judul Dokumen Administrasi',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.title}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {formatCategoryLabel(row.category)} · {row.owner}
          </p>
        </div>
      ),
    },
    {
      key: 'format',
      header: 'Format',
      widthClass: 'w-24',
      render: (row) => (
        <span className="font-mono text-xs font-medium text-slate-700">
          {row.format}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      header: 'Pembaruan',
      widthClass: 'w-32',
      render: (row) => (
        <span className="text-xs text-slate-600 whitespace-nowrap">
          {row.updatedAt}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      widthClass: 'w-28',
      render: (row) => (
        <Badge
          variant={
            row.status === 'TERARSIP'
              ? 'success'
              : row.status === 'VERIFIKASI'
                ? 'info'
                : 'warning'
          }
        >
          {row.status === 'TERARSIP'
            ? 'Terarsip'
            : row.status === 'VERIFIKASI'
              ? 'Verifikasi'
              : 'Draf'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Administrasi & Sistem · Dokumen Operasional Pendidik"
        title="Administrasi"
        description="Pengelolaan arsip jurnal mengajar, rencana pembelajaran mendalam (RPM), kalender akademik, dan dokumen surat tugas guru."
        viewMode={mode}
        onViewModeChange={setMode}
        primaryAction={
          <Button
            size="sm"
            onClick={() =>
              addToast({
                variant: 'info',
                title: 'Pencatatan dokumen administrasi (Placeholder)',
                description:
                  'Integrasi pembuatan dokumen DOCX/PDF dan penyimpanan metadata siap dihubungkan di fase berikutnya.',
              })
            }
            leftIcon={<FilePlus2 className="w-4 h-4" aria-hidden="true" />}
          >
            Buat Dokumen
          </Button>
        }
      />

      <Card noPadding>
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari nomor, judul, atau penyusun..."
          />
          <div className="w-full sm:w-56">
            <Select
              aria-label="Filter kategori administrasi"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                table.setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Kategori Dokumen' },
                { value: 'JURNAL_MENGAJAR', label: 'Jurnal Mengajar' },
                { value: 'RPM_MODUL', label: 'RPM / Modul Ajar' },
                { value: 'KALENDER_AKADEMIK', label: 'Kalender Akademik' },
                { value: 'SURAT_TUGAS', label: 'Surat Tugas' },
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
