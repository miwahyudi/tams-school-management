import { useMemo, useState } from 'react';
import {
  Badge,
  Card,
  DataTable,
  Pagination,
  SearchInput,
  Select,
} from '../../../components/ui';
import { useTableState } from '../../../hooks/useTableState';
import { formatMembershipStatusLabel } from '../../../services/learningGroup/learningGroupValidation';
import type {
  MembershipStatus,
  ResolvedMembership,
} from '../../../types/learningGroup';
import type { ColumnDef, DataViewMode, SemanticVariant } from '../../../types/ui';

export interface MembershipHistorySectionProps {
  history: ResolvedMembership[];
  viewMode: DataViewMode;
  onRetry: () => void;
}

function membershipStatusVariant(status: MembershipStatus): SemanticVariant {
  switch (status) {
    case 'AKTIF':
      return 'success';
    case 'PINDAH':
      return 'info';
    case 'KELUAR':
      return 'warning';
  }
}

export function MembershipHistorySection({
  history,
  viewMode,
  onRetry,
}: MembershipHistorySectionProps) {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const filteredByStatus = useMemo(() => {
    if (statusFilter === 'ALL') return history;
    return history.filter((item) => item.status === statusFilter);
  }, [history, statusFilter]);

  const table = useTableState<ResolvedMembership>({
    data: filteredByStatus,
    searchFields: (row) => [
      row.studentName,
      row.studentNis,
      row.studentNisn,
      row.learningGroupName,
      row.academicYearLabel,
      row.reason,
      row.transferredFromGroupName ?? '',
      row.transferredToGroupName ?? '',
    ],
    initialPageSize: 5,
  });

  const pageRows = table.paginate(table.filteredData);

  const columns: ColumnDef<ResolvedMembership>[] = [
    {
      key: 'studentName',
      header: 'Peserta Didik',
      render: (row) => (
        <div className="min-w-[175px]">
          <p className="font-medium text-slate-900">{row.studentName}</p>
          <p className="font-mono text-xs text-slate-500 mt-0.5">
            NIS {row.studentNis} · NISN {row.studentNisn}
          </p>
        </div>
      ),
    },
    {
      key: 'learningGroupName',
      header: 'Rombel & Tahun Ajaran',
      render: (row) => (
        <div className="min-w-[135px]">
          <p className="font-semibold text-slate-900">{row.learningGroupName}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {row.gradeLevel} · TA {row.academicYearLabel}
          </p>
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Periode Keanggotaan',
      render: (row) => (
        <div className="font-mono text-xs whitespace-nowrap">
          <p className="text-slate-800">Masuk: {row.joinedDate}</p>
          <p className="text-slate-500 mt-0.5">
            Keluar: {row.leftDate ?? 'Masih aktif'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={membershipStatusVariant(row.status)}>
          {formatMembershipStatusLabel(row.status)}
        </Badge>
      ),
    },
    {
      key: 'reason',
      header: 'Jejak Perpindahan & Keterangan',
      render: (row) => (
        <div className="min-w-[200px] text-xs text-slate-600">
          {row.transferredFromGroupName && (
            <p className="font-medium text-slate-900">
              Pindahan dari {row.transferredFromGroupName}
            </p>
          )}
          {row.transferredToGroupName && (
            <p className="font-medium text-slate-900">
              Dipindahkan ke {row.transferredToGroupName}
            </p>
          )}
          <p className="mt-0.5">{row.reason}</p>
        </div>
      ),
    },
  ];

  return (
    <Card
      title="Riwayat Keanggotaan & Perpindahan Kelas"
      description="Seluruh riwayat masuk, keluar, dan perpindahan peserta didik antar rombel tersimpan permanen tanpa penghapusan catatan lama."
      noPadding
    >
      <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SearchInput
          value={table.searchQuery}
          onChange={table.setSearchQuery}
          placeholder="Cari nama siswa, NIS/NISN, nama rombel, atau alasan perpindahan..."
        />
        <div className="w-full sm:w-56">
          <Select
            aria-label="Filter status riwayat keanggotaan"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              table.setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Status Keanggotaan' },
              { value: 'AKTIF', label: 'Aktif' },
              { value: 'PINDAH', label: 'Pindah Kelas' },
              { value: 'KELUAR', label: 'Keluar' },
            ]}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={pageRows}
        rowKey={(row) => row.id}
        viewMode={viewMode}
        onRetry={onRetry}
        emptyTitle="Belum ada catatan riwayat keanggotaan"
        emptyDescription="Penambahan, pengeluaran, dan perpindahan peserta didik akan tercatat otomatis di sini."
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
  );
}
