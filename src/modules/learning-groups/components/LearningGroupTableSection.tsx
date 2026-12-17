import { useMemo, useState } from 'react';
import { Archive, Pencil, Power, RotateCcw, Users } from 'lucide-react';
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
import { formatLearningGroupStatusLabel } from '../../../services/learningGroup/learningGroupValidation';
import type { ResolvedLearningGroup } from '../../../types/learningGroup';
import type { ColumnDef, DataViewMode } from '../../../types/ui';
import { formatNumberID } from '../../../utils/format';

export interface LearningGroupTableSectionProps {
  groups: ResolvedLearningGroup[];
  gradeLevels: string[];
  archivedView?: boolean;
  viewMode: DataViewMode;
  onRetry: () => void;
  onOpenDetail: (group: ResolvedLearningGroup) => void;
  onEdit: (group: ResolvedLearningGroup) => void;
  onToggleStatus: (group: ResolvedLearningGroup) => void;
  onArchiveOrRestore: (group: ResolvedLearningGroup) => void;
}

export function LearningGroupTableSection({
  groups,
  gradeLevels,
  archivedView = false,
  viewMode,
  onRetry,
  onOpenDetail,
  onEdit,
  onToggleStatus,
  onArchiveOrRestore,
}: LearningGroupTableSectionProps) {
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const filteredBySelects = useMemo(() => {
    return groups.filter((item) => {
      if (gradeFilter !== 'ALL' && item.gradeLevel !== gradeFilter) {
        return false;
      }
      if (
        !archivedView &&
        statusFilter !== 'ALL' &&
        item.status !== statusFilter
      ) {
        return false;
      }
      return true;
    });
  }, [groups, gradeFilter, statusFilter, archivedView]);

  const table = useTableState<ResolvedLearningGroup>({
    data: filteredBySelects,
    searchFields: (row) => [
      row.name,
      row.gradeLevel,
      row.academicYearLabel,
      row.homeroomTeacherName,
      row.notes,
    ],
    initialPageSize: 5,
  });

  const sortedRows = useMemo(() => {
    const rows = [...table.filteredData];
    if (!table.sortKey) return rows;
    rows.sort((a, b) => {
      if (table.sortKey === 'activeMemberCount') {
        const diff = a.activeMemberCount - b.activeMemberCount;
        return table.sortDirection === 'asc' ? diff : -diff;
      }
      let av: string;
      let bv: string;
      switch (table.sortKey) {
        case 'name':
          av = a.name;
          bv = b.name;
          break;
        case 'homeroomTeacherName':
          av = a.homeroomTeacherName;
          bv = b.homeroomTeacherName;
          break;
        case 'status':
          av = formatLearningGroupStatusLabel(a.status);
          bv = formatLearningGroupStatusLabel(b.status);
          break;
        default:
          av = a.name;
          bv = b.name;
      }
      return table.sortDirection === 'asc'
        ? av.localeCompare(bv, 'id')
        : bv.localeCompare(av, 'id');
    });
    return rows;
  }, [table.filteredData, table.sortKey, table.sortDirection]);

  const pageRows = table.paginate(sortedRows);

  const columns: ColumnDef<ResolvedLearningGroup>[] = [
    {
      key: 'name',
      header: 'Rombongan Belajar',
      sortable: true,
      render: (row) => (
        <div className="min-w-[140px]">
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {row.gradeLevel} · TA {row.academicYearLabel}
          </p>
        </div>
      ),
    },
    {
      key: 'homeroomTeacherName',
      header: 'Wali Kelas',
      sortable: true,
      render: (row) => (
        <div className="min-w-[140px]">
          <p className="text-sm text-slate-800">{row.homeroomTeacherName}</p>
          {row.homeroomTeacherStatus !== 'AKTIF' && (
            <p className="text-[11px] text-amber-700 mt-0.5">
              Status guru: {row.homeroomTeacherStatus}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'activeMemberCount',
      header: 'Anggota / Kapasitas',
      sortable: true,
      render: (row) => {
        const isFull = row.activeMemberCount >= row.maxCapacity;
        return (
          <div className="min-w-[115px] space-y-1">
            <p className="text-xs font-semibold tabular-nums text-slate-900">
              {formatNumberID(row.activeMemberCount)} /{' '}
              {formatNumberID(row.maxCapacity)}{' '}
              <span className="font-normal text-slate-500">
                ({row.occupancyPercent}%)
              </span>
            </p>
            <div className="h-1.5 w-24 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  isFull ? 'bg-rose-600' : 'bg-[#1E3A8A]'
                }`}
                style={{ width: `${Math.min(100, row.occupancyPercent)}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (row) =>
        row.archived ? (
          <div className="space-y-1 whitespace-nowrap">
            <Badge variant="neutral">Diarsipkan</Badge>
            {row.archivedAt && (
              <p className="text-[11px] text-slate-500">{row.archivedAt}</p>
            )}
          </div>
        ) : (
          <Badge variant={row.status === 'AKTIF' ? 'success' : 'warning'}>
            {formatLearningGroupStatusLabel(row.status)}
          </Badge>
        ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (row) => (
        <div
          className="inline-flex items-center justify-end gap-1 whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="sm"
            variant="outline"
            className="px-2"
            onClick={() => onOpenDetail(row)}
            leftIcon={<Users className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Detail & Anggota
          </Button>
          {!row.archived && (
            <>
              <Button
                size="sm"
                variant="ghost"
                className="px-2"
                onClick={() => onEdit(row)}
                leftIcon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Ubah
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="px-2"
                onClick={() => onToggleStatus(row)}
                leftIcon={<Power className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                {row.status === 'AKTIF' ? 'Nonaktifkan' : 'Aktifkan'}
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant={row.archived ? 'primary' : 'ghost'}
            className="px-2"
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

  const gradeOptions = [
    { value: 'ALL', label: 'Semua Tingkat' },
    ...gradeLevels.map((g) => ({ value: g, label: g })),
  ];

  return (
    <Card noPadding>
      <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <SearchInput
          value={table.searchQuery}
          onChange={table.setSearchQuery}
          placeholder="Cari nama rombel, tingkat, wali kelas, atau tahun ajaran..."
          className="lg:max-w-sm"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full lg:w-auto">
          <Select
            aria-label="Filter tingkat rombongan belajar"
            value={gradeFilter}
            onChange={(e) => {
              setGradeFilter(e.target.value);
              table.setPage(1);
            }}
            options={gradeOptions}
          />

          {!archivedView && (
            <Select
              aria-label="Filter status rombongan belajar"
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
        </div>
      </div>

      <DataTable
        columns={columns}
        data={pageRows}
        rowKey={(row) => row.id}
        viewMode={viewMode}
        sortKey={table.sortKey}
        sortDirection={table.sortDirection}
        onSort={table.handleSort}
        onRowClick={onOpenDetail}
        onRetry={onRetry}
        emptyTitle={
          archivedView
            ? 'Belum ada rombongan belajar diarsipkan'
            : 'Rombongan belajar tidak ditemukan'
        }
        emptyDescription={
          archivedView
            ? 'Rombongan belajar yang diarsipkan akan tampil di sini dan dapat dipulihkan kapan saja.'
            : 'Sesuaikan kata kunci pencarian, filter tingkat/status, atau pilih tahun ajaran lain.'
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
