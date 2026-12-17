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
  TeacherAuditActionType,
  TeacherAuditEntry,
} from '../../../types/teacher';
import type { ColumnDef, DataViewMode, SemanticVariant } from '../../../types/ui';

export interface TeacherAuditLogProps {
  logs: TeacherAuditEntry[];
  viewMode: DataViewMode;
  onRetry: () => void;
}

function actionVariant(type: TeacherAuditActionType): SemanticVariant {
  switch (type) {
    case 'TAMBAH_GURU':
      return 'success';
    case 'UBAH_DATA_GURU':
      return 'info';
    case 'UBAH_STATUS_GURU':
      return 'warning';
    case 'ARSIPKAN_GURU':
      return 'danger';
    case 'PULIHKAN_GURU':
      return 'info';
  }
}

export function TeacherAuditLog({
  logs,
  viewMode,
  onRetry,
}: TeacherAuditLogProps) {
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [selected, setSelected] = useState<TeacherAuditEntry | null>(null);

  const filtered = useMemo(() => {
    if (typeFilter === 'ALL') return logs;
    return logs.filter((entry) => entry.actionType === typeFilter);
  }, [logs, typeFilter]);

  const table = useTableState<TeacherAuditEntry>({
    data: filtered,
    searchFields: (row) => [
      row.timestampLabel,
      row.actionLabel,
      row.targetTeacherName,
      row.actorName,
      row.summary,
      ...row.changes.map((c) => `${c.label} ${c.before} ${c.after}`),
    ],
    initialPageSize: 5,
  });

  const columns: ColumnDef<TeacherAuditEntry>[] = [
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
      widthClass: 'w-48',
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
          onClick={() => setSelected(row)}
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
        title="Audit Perubahan Data Guru"
        description="Seluruh penambahan, pembaruan, pergantian status, dan pengarsipan data guru dicatat secara kronologis."
        noPadding
      >
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari nama guru, pelaksana, atau atribut..."
          />
          <div className="w-full sm:w-60">
            <Select
              aria-label="Filter jenis perubahan audit guru"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                table.setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Jenis Perubahan' },
                { value: 'TAMBAH_GURU', label: 'Penambahan Data Guru' },
                { value: 'UBAH_DATA_GURU', label: 'Perubahan Data Guru' },
                { value: 'UBAH_STATUS_GURU', label: 'Perubahan Status Guru' },
                { value: 'ARSIPKAN_GURU', label: 'Pengarsipan Data Guru' },
                { value: 'PULIHKAN_GURU', label: 'Pemulihan Data Guru' },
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
          emptyTitle="Belum ada catatan audit guru"
          emptyDescription="Setiap operasi perubahan pada modul Data Guru akan tercatat otomatis di sini."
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
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.actionLabel ?? 'Detail Audit Guru'}
        description={
          selected
            ? `${selected.timestampLabel} · ${selected.actorName} (${selected.actorRole})`
            : undefined
        }
        size="lg"
        footer={
          <Button variant="outline" onClick={() => setSelected(null)}>
            Tutup
          </Button>
        }
      >
        {selected && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">
              {selected.summary}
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
                  {selected.changes.map((diff) => (
                    <tr key={`${selected.id}-${diff.field}`}>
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
    </>
  );
}
