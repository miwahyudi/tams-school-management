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
  InstitutionAuditActionType,
  InstitutionAuditEntry,
} from '../../../types/institution';
import type { ColumnDef, DataViewMode, SemanticVariant } from '../../../types/ui';

export interface InstitutionAuditLogProps {
  logs: InstitutionAuditEntry[];
  viewMode: DataViewMode;
  onRetry: () => void;
}

function actionVariant(type: InstitutionAuditActionType): SemanticVariant {
  switch (type) {
    case 'UBAH_PROFIL_LEMBAGA':
      return 'info';
    case 'UBAH_KEPALA_SEKOLAH':
      return 'warning';
    case 'TAMBAH_TAHUN_AJARAN':
      return 'success';
    case 'AKTIFKAN_TAHUN_AJARAN':
      return 'info';
    case 'GANTI_SEMESTER_AKTIF':
      return 'neutral';
  }
}

export function InstitutionAuditLog({
  logs,
  viewMode,
  onRetry,
}: InstitutionAuditLogProps) {
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [selectedLog, setSelectedLog] = useState<InstitutionAuditEntry | null>(
    null
  );

  const filteredByType = useMemo(() => {
    if (typeFilter === 'ALL') return logs;
    return logs.filter((entry) => entry.actionType === typeFilter);
  }, [logs, typeFilter]);

  const table = useTableState<InstitutionAuditEntry>({
    data: filteredByType,
    searchFields: (row) => [
      row.timestampLabel,
      row.actionLabel,
      row.actorName,
      row.summary,
      ...row.changes.map((c) => `${c.label} ${c.before} ${c.after}`),
    ],
    initialPageSize: 5,
  });

  const columns: ColumnDef<InstitutionAuditEntry>[] = [
    {
      key: 'timestamp',
      header: 'Waktu Perubahan',
      widthClass: 'w-44',
      render: (row) => (
        <span className="font-mono text-xs text-slate-600 whitespace-nowrap">
          {row.timestampLabel}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Jenis Perubahan',
      widthClass: 'w-56',
      render: (row) => (
        <Badge variant={actionVariant(row.actionType)}>{row.actionLabel}</Badge>
      ),
    },
    {
      key: 'summary',
      header: 'Ringkasan & Pelaksana',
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
      key: 'count',
      header: 'Atribut',
      align: 'right',
      widthClass: 'w-24',
      render: (row) => `${row.changes.length} kolom`,
    },
    {
      key: 'detail',
      header: 'Perbandingan',
      align: 'right',
      widthClass: 'w-28',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setSelectedLog(row)}
          leftIcon={<Eye className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          Detail
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card
        title="Audit Perubahan Manajemen Lembaga"
        description="Rekam jejak kronologis setiap pembaruan profil lembaga, identitas kepala sekolah, tahun ajaran, dan semester aktif."
        noPadding
      >
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari pelaksana, kolom, atau nilai perubahan..."
          />
          <div className="w-full sm:w-64">
            <Select
              aria-label="Filter jenis perubahan audit"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                table.setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Jenis Perubahan' },
                { value: 'UBAH_PROFIL_LEMBAGA', label: 'Perubahan Profil Lembaga' },
                {
                  value: 'UBAH_KEPALA_SEKOLAH',
                  label: 'Perubahan Kepala Sekolah',
                },
                { value: 'TAMBAH_TAHUN_AJARAN', label: 'Penambahan Tahun Ajaran' },
                {
                  value: 'AKTIFKAN_TAHUN_AJARAN',
                  label: 'Pergantian Tahun Ajaran Aktif',
                },
                {
                  value: 'GANTI_SEMESTER_AKTIF',
                  label: 'Pergantian Semester Aktif',
                },
              ]}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={table.paginate(table.filteredData)}
          rowKey={(row) => row.id}
          viewMode={viewMode}
          onRetry={onRetry}
          emptyTitle="Belum ada catatan audit yang cocok"
          emptyDescription="Setiap penyimpanan perubahan pada profil atau periode akademik akan otomatis tercatat di sini."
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
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={selectedLog?.actionLabel ?? 'Detail Perubahan'}
        description={
          selectedLog
            ? `${selectedLog.timestampLabel} · ${selectedLog.actorName} (${selectedLog.actorRole})`
            : undefined
        }
        size="lg"
        footer={
          <Button variant="outline" onClick={() => setSelectedLog(null)}>
            Tutup
          </Button>
        }
      >
        {selectedLog && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">
              {selectedLog.summary}
            </p>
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
                  {selectedLog.changes.map((diff) => (
                    <tr key={`${selectedLog.id}-${diff.field}`}>
                      <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                        {diff.label}
                      </td>
                      <td className="px-3 py-2 text-slate-500">{diff.before}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">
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
    </div>
  );
}
