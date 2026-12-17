import { useMemo, useState } from 'react';
import { Archive, Eye, Pencil, RotateCcw } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Pagination,
  SearchInput,
  Select,
} from '../../../components/ui';
import { useTableState } from '../../../hooks/useTableState';
import {
  formatEmploymentStatusLabel,
  formatPtkTypeLabel,
  formatTeacherStatusLabel,
} from '../../../services/teacher/teacherValidation';
import type { TeacherProfileRecord } from '../../../types/teacher';
import type { ColumnDef, DataViewMode } from '../../../types/ui';

export interface TeacherTableSectionProps {
  teachers: TeacherProfileRecord[];
  archivedView?: boolean;
  viewMode: DataViewMode;
  onRetry: () => void;
  onViewDetail: (teacher: TeacherProfileRecord) => void;
  onEdit: (teacher: TeacherProfileRecord) => void;
  onToggleStatus: (teacher: TeacherProfileRecord) => void;
  onArchiveOrRestore: (teacher: TeacherProfileRecord) => void;
}

export function TeacherTableSection({
  teachers,
  archivedView = false,
  viewMode,
  onRetry,
  onViewDetail,
  onEdit,
  onToggleStatus,
  onArchiveOrRestore,
}: TeacherTableSectionProps) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [employmentFilter, setEmploymentFilter] = useState('ALL');
  const [ptkFilter, setPtkFilter] = useState('ALL');

  const filteredByDropdowns = useMemo(() => {
    return teachers.filter((t) => {
      if (!archivedView && statusFilter !== 'ALL' && t.status !== statusFilter) {
        return false;
      }
      if (
        employmentFilter !== 'ALL' &&
        t.employmentStatus !== employmentFilter
      ) {
        return false;
      }
      if (ptkFilter !== 'ALL' && t.ptkType !== ptkFilter) {
        return false;
      }
      return true;
    });
  }, [teachers, archivedView, statusFilter, employmentFilter, ptkFilter]);

  const table = useTableState<TeacherProfileRecord>({
    data: filteredByDropdowns,
    searchFields: (row) => [
      row.fullName,
      row.nip,
      row.nuptk,
      row.email,
      row.phone,
      row.positionTitle,
      row.studyField,
      formatEmploymentStatusLabel(row.employmentStatus),
      formatPtkTypeLabel(row.ptkType),
    ],
    initialPageSize: 5,
  });

  const sortedRows = useMemo(() => {
    const rows = [...table.filteredData];
    if (!table.sortKey) return rows;
    rows.sort((a, b) => {
      const av =
        table.sortKey === 'fullName'
          ? a.fullName
          : table.sortKey === 'startDate'
            ? a.startDate
            : a.employmentStatus;
      const bv =
        table.sortKey === 'fullName'
          ? b.fullName
          : table.sortKey === 'startDate'
            ? b.startDate
            : b.employmentStatus;
      return table.sortDirection === 'asc'
        ? av.localeCompare(bv)
        : bv.localeCompare(av);
    });
    return rows;
  }, [table.filteredData, table.sortKey, table.sortDirection]);

  const columns: ColumnDef<TeacherProfileRecord>[] = [
    {
      key: 'fullName',
      header: 'Nama & Identitas',
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.fullName}</p>
          <p className="text-xs text-slate-500 mt-0.5 font-mono">
            {row.nip ? `NIP ${row.nip}` : 'NIP —'} ·{' '}
            {row.nuptk ? `NUPTK ${row.nuptk}` : 'NUPTK —'}
          </p>
        </div>
      ),
    },
    {
      key: 'employmentStatus',
      header: 'Kepegawaian & PTK',
      sortable: true,
      render: (row) => (
        <div>
          <p className="text-sm text-slate-800">{row.positionTitle}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {formatEmploymentStatusLabel(row.employmentStatus)} ·{' '}
            {formatPtkTypeLabel(row.ptkType)}
          </p>
        </div>
      ),
    },
    {
      key: 'studyField',
      header: 'Bidang Studi & TMT',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-800">{row.studyField}</p>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Mulai {row.startDate}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      widthClass: 'w-28',
      render: (row) =>
        row.archived ? (
          <Badge variant="warning">Diarsipkan</Badge>
        ) : (
          <Badge variant={row.status === 'AKTIF' ? 'success' : 'danger'}>
            {formatTeacherStatusLabel(row.status)}
          </Badge>
        ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      widthClass: 'w-64',
      render: (row) => (
        <div
          className="inline-flex items-center justify-end gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onViewDetail(row)}
            leftIcon={<Eye className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Detail
          </Button>

          {!row.archived && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEdit(row)}
                leftIcon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Ubah
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onToggleStatus(row)}
              >
                {row.status === 'AKTIF' ? 'Nonaktifkan' : 'Aktifkan'}
              </Button>
            </>
          )}

          <Button
            variant="ghost"
            size="sm"
            aria-label={
              row.archived
                ? `Pulihkan ${row.fullName}`
                : `Arsipkan ${row.fullName}`
            }
            onClick={() => onArchiveOrRestore(row)}
            leftIcon={
              row.archived ? (
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Archive className="w-3.5 h-3.5" aria-hidden="true" />
              )
            }
          >
            {row.archived ? 'Pulihkan' : 'Arsip'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Card noPadding>
      <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <SearchInput
          value={table.searchQuery}
          onChange={table.setSearchQuery}
          placeholder="Cari nama, NIP, NUPTK, email, atau jabatan..."
          className="lg:max-w-sm"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full lg:w-auto">
          {!archivedView && (
            <Select
              aria-label="Filter status keaktifan guru"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                table.setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Status' },
                { value: 'AKTIF', label: 'Aktif' },
                { value: 'NONAKTIF', label: 'Nonaktif' },
              ]}
            />
          )}

          <Select
            aria-label="Filter status kepegawaian guru"
            value={employmentFilter}
            onChange={(e) => {
              setEmploymentFilter(e.target.value);
              table.setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Kepegawaian' },
              { value: 'PNS', label: 'PNS' },
              { value: 'PPPK', label: 'PPPK' },
              { value: 'GTY', label: 'GTY (Tetap Yayasan)' },
              { value: 'GTT_HONORER', label: 'GTT / Honorer' },
            ]}
          />

          <Select
            aria-label="Filter jenis PTK"
            value={ptkFilter}
            onChange={(e) => {
              setPtkFilter(e.target.value);
              table.setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Jenis PTK' },
              { value: 'GURU_KELAS', label: 'Guru Kelas' },
              { value: 'GURU_MAPEL', label: 'Guru Mata Pelajaran' },
              { value: 'GURU_BK', label: 'Guru BK' },
              { value: 'KEPALA_SEKOLAH', label: 'Kepala Sekolah' },
              { value: 'TENAGA_KEPENDIDIKAN', label: 'Tenaga Kependidikan' },
            ]}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={table.paginate(sortedRows)}
        rowKey={(row) => row.id}
        viewMode={viewMode}
        sortKey={table.sortKey}
        sortDirection={table.sortDirection}
        onSort={table.handleSort}
        onRowClick={onViewDetail}
        onRetry={onRetry}
        emptyTitle={
          archivedView
            ? 'Belum ada data guru diarsipkan'
            : 'Tidak ada data guru yang cocok'
        }
        emptyDescription={
          archivedView
            ? 'Data guru yang diarsipkan akan tampil di sini dan tetap dapat dipulihkan.'
            : 'Sesuaikan kata kunci pencarian atau filter status kepegawaian.'
        }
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
