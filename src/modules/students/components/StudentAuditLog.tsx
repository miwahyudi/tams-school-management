import { useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Modal,
  Pagination,
  SearchInput,
  Select,
} from '../../../components/ui';
import { useTableState } from '../../../hooks/useTableState';
import type {
  StudentAuditActionType,
  StudentAuditEntry,
} from '../../../types/student';
import type { ColumnDef, DataViewMode, SemanticVariant } from '../../../types/ui';

export interface StudentAuditLogProps {
  logs: StudentAuditEntry[];
  viewMode: DataViewMode;
  onRetry: () => void;
}

function actionVariant(actionType: StudentAuditActionType): SemanticVariant {
  switch (actionType) {
    case 'TAMBAH_SISWA':
      return 'success';
    case 'UBAH_DATA_SISWA':
      return 'info';
    case 'UBAH_STATUS_SISWA':
      return 'warning';
    case 'ARSIPKAN_SISWA':
      return 'danger';
    case 'PULIHKAN_SISWA':
      return 'success';
  }
}

export function StudentAuditLog({
  logs,
  viewMode,
  onRetry,
}: StudentAuditLogProps) {
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [selectedEntry, setSelectedEntry] = useState<StudentAuditEntry | null>(
    null
  );

  const filteredByAction = useMemo(() => {
    if (actionFilter === 'ALL') return logs;
    return logs.filter((entry) => entry.actionType === actionFilter);
  }, [logs, actionFilter]);

  const table = useTableState<StudentAuditEntry>({
    data: filteredByAction,
    searchFields: (row) => [
      row.targetStudentName,
      row.actionLabel,
      row.summary,
      row.actorName,
      row.actorRole,
    ],
    initialPageSize: 5,
  });

  const pageRows = table.paginate(table.filteredData);

  const columns: ColumnDef<StudentAuditEntry>[] = [
    {
      key: 'timestampLabel',
      header: 'Waktu Perubahan',
      widthClass: 'w-40',
      render: (row) => (
        <span className="font-mono text-xs text-slate-600 whitespace-nowrap">
          {row.timestampLabel}
        </span>
      ),
    },
    {
      key: 'actionLabel',
      header: 'Jenis Perubahan',
      widthClass: 'w-52',
      render: (row) => (
        <Badge variant={actionVariant(row.actionType)}>{row.actionLabel}</Badge>
      ),
    },
    {
      key: 'summary',
      header: 'Ringkasan & Pelaku',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-900">{row.summary}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {row.actorName} · {row.actorRole}
          </p>
        </div>
      ),
    },
    {
      key: 'changes',
      header: 'Atribut',
      widthClass: 'w-28',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700 tabular-nums">
          {row.changes.length} kolom
        </span>
      ),
    },
    {
      key: 'detail',
      header: 'Perbandingan',
      align: 'right',
      widthClass: 'w-28',
      render: (row) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedEntry(row);
          }}
          leftIcon={<Eye className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          Detail
        </Button>
      ),
    },
  ];

  return (
    <>
      <Card
        title="Audit Perubahan Data Peserta Didik"
        description="Seluruh penambahan, pembaruan, perubahan status, pengarsipan, dan pemulihan data peserta didik dicatat secara kronologis."
        noPadding
      >
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari nama peserta didik, pelaku, atau ringkasan perubahan..."
          />
          <div className="w-full sm:w-64">
            <Select
              aria-label="Filter jenis perubahan audit peserta didik"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                table.setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Jenis Perubahan' },
                { value: 'TAMBAH_SISWA', label: 'Penambahan Data Peserta Didik' },
                { value: 'UBAH_DATA_SISWA', label: 'Perubahan Data Peserta Didik' },
                {
                  value: 'UBAH_STATUS_SISWA',
                  label: 'Perubahan Status Peserta Didik',
                },
                { value: 'ARSIPKAN_SISWA', label: 'Pengarsipan Data Peserta Didik' },
                { value: 'PULIHKAN_SISWA', label: 'Pemulihan Data Peserta Didik' },
              ]}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={pageRows}
          rowKey={(row) => row.id}
          viewMode={viewMode}
          onRowClick={(row) => setSelectedEntry(row)}
          onRetry={onRetry}
          emptyTitle="Belum ada riwayat perubahan"
          emptyDescription="Perubahan data peserta didik yang disimpan akan tercatat otomatis di sini."
        />

        {viewMode === 'ready' && (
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

      <Modal
        open={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        title={selectedEntry?.actionLabel ?? 'Detail Audit Perubahan'}
        description={
          selectedEntry
            ? `${selectedEntry.timestampLabel} · ${selectedEntry.actorName} (${selectedEntry.actorRole})`
            : undefined
        }
        size="lg"
        footer={
          <Button variant="outline" onClick={() => setSelectedEntry(null)}>
            Tutup
          </Button>
        }
      >
        {selectedEntry && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">{selectedEntry.summary}</p>
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="px-3 py-2 font-semibold">Atribut</th>
                    <th className="px-3 py-2 font-semibold">Data Sebelum</th>
                    <th className="px-3 py-2 font-semibold">Data Sesudah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedEntry.changes.map((diff) => (
                    <tr key={`${selectedEntry.id}-${diff.field}`}>
                      <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                        {diff.label}
                      </td>
                      <td className="px-3 py-2 text-slate-500 font-mono">
                        {diff.before}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900 font-mono">
                        {diff.after}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
