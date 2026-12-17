import { useMemo, useState } from 'react';
import { Archive, Eye, Pencil, Power, RotateCcw } from 'lucide-react';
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
import { formatStudentGenderLabel } from '../../../services/student/studentValidation';
import type {
  StudentProfileRecord,
  StudentStatus,
} from '../../../types/student';
import type { ColumnDef, DataViewMode, SemanticVariant } from '../../../types/ui';
import {
  formatStudentStatusLabel,
  preserveLeadingZeroCode,
} from '../../../utils/format';

export interface StudentTableSectionProps {
  students: StudentProfileRecord[];
  entryYears: string[];
  archivedView?: boolean;
  viewMode: DataViewMode;
  onRetry: () => void;
  onViewDetail: (student: StudentProfileRecord) => void;
  onEdit: (student: StudentProfileRecord) => void;
  onChangeStatus: (student: StudentProfileRecord) => void;
  onArchiveOrRestore: (student: StudentProfileRecord) => void;
}

export function studentStatusVariant(status: StudentStatus): SemanticVariant {
  switch (status) {
    case 'AKTIF':
      return 'success';
    case 'PINDAH_MASUK':
      return 'info';
    case 'PINDAH_KELUAR':
      return 'warning';
    case 'LULUS':
      return 'neutral';
    case 'TIDAK_AKTIF':
      return 'danger';
  }
}

export function StudentTableSection({
  students,
  entryYears,
  archivedView = false,
  viewMode,
  onRetry,
  onViewDetail,
  onEdit,
  onChangeStatus,
  onArchiveOrRestore,
}: StudentTableSectionProps) {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [genderFilter, setGenderFilter] = useState<string>('ALL');
  const [yearFilter, setYearFilter] = useState<string>('ALL');

  const filteredBySelects = useMemo(() => {
    return students.filter((item) => {
      if (!archivedView && statusFilter !== 'ALL' && item.status !== statusFilter) {
        return false;
      }
      if (genderFilter !== 'ALL' && item.gender !== genderFilter) {
        return false;
      }
      if (yearFilter !== 'ALL' && item.entryYear !== yearFilter) {
        return false;
      }
      return true;
    });
  }, [students, archivedView, statusFilter, genderFilter, yearFilter]);

  const table = useTableState<StudentProfileRecord>({
    data: filteredBySelects,
    searchFields: (row) => [
      row.nis,
      row.nisn,
      row.fullName,
      row.fatherName,
      row.motherName,
      row.previousSchool,
      row.entryYear,
      row.city,
    ],
    initialPageSize: 5,
  });

  const sortedRows = useMemo(() => {
    const rows = [...table.filteredData];
    if (!table.sortKey) return rows;
    rows.sort((a, b) => {
      let av: string;
      let bv: string;
      switch (table.sortKey) {
        case 'nisn':
          av = a.nisn || a.nis;
          bv = b.nisn || b.nis;
          break;
        case 'fullName':
          av = a.fullName;
          bv = b.fullName;
          break;
        case 'entryYear':
          av = `${a.entryYear}-${a.entryDate}`;
          bv = `${b.entryYear}-${b.entryDate}`;
          break;
        case 'status':
          av = formatStudentStatusLabel(a.status);
          bv = formatStudentStatusLabel(b.status);
          break;
        default:
          av = a.fullName;
          bv = b.fullName;
      }
      return table.sortDirection === 'asc'
        ? av.localeCompare(bv, 'id')
        : bv.localeCompare(av, 'id');
    });
    return rows;
  }, [table.filteredData, table.sortKey, table.sortDirection]);

  const pageRows = table.paginate(sortedRows);

  const columns: ColumnDef<StudentProfileRecord>[] = [
    {
      key: 'fullName',
      header: 'Peserta Didik & NIS/NISN',
      sortable: true,
      render: (row) => (
        <div className="min-w-[205px]">
          <p className="font-medium text-slate-900">{row.fullName}</p>
          <p className="font-mono text-xs text-slate-600 mt-0.5">
            NIS {preserveLeadingZeroCode(row.nis)} · NISN{' '}
            {row.nisn ? preserveLeadingZeroCode(row.nisn) : '—'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {formatStudentGenderLabel(row.gender)} · {row.birthPlace},{' '}
            {row.birthDate}
          </p>
        </div>
      ),
    },
    {
      key: 'parent',
      header: 'Orang Tua / Wali',
      render: (row) => (
        <div className="min-w-[140px]">
          <p className="text-sm text-slate-800">{row.fatherName}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Ibu: {row.motherName}
          </p>
        </div>
      ),
    },
    {
      key: 'entryYear',
      header: 'Angkatan',
      sortable: true,
      render: (row) => (
        <div className="min-w-[96px]">
          <p className="text-xs font-semibold text-slate-900 tabular-nums">
            {row.entryYear}
          </p>
          <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[115px]">
            {row.previousSchool}
          </p>
        </div>
      ),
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
          <Badge variant={studentStatusVariant(row.status)}>
            {formatStudentStatusLabel(row.status)}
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
            variant="ghost"
            className="px-2"
            onClick={() => onViewDetail(row)}
            leftIcon={<Eye className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Detail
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
                variant="outline"
                className="px-2"
                onClick={() => onChangeStatus(row)}
                leftIcon={<Power className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                {row.status === 'TIDAK_AKTIF' ? 'Status' : 'Nonaktifkan'}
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

  const yearOptions = [
    { value: 'ALL', label: 'Semua Tahun Masuk' },
    ...entryYears.map((y) => ({ value: y, label: `Angkatan ${y}` })),
  ];

  return (
    <Card noPadding>
      <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <SearchInput
          value={table.searchQuery}
          onChange={table.setSearchQuery}
          placeholder="Cari NIS, NISN, nama siswa, orang tua, atau asal sekolah..."
          className="lg:max-w-sm"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full lg:w-auto">
          {!archivedView && (
            <Select
              aria-label="Filter status peserta didik"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                table.setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Status' },
                { value: 'AKTIF', label: 'Aktif' },
                { value: 'PINDAH_MASUK', label: 'Pindah Masuk' },
                { value: 'PINDAH_KELUAR', label: 'Pindah Keluar' },
                { value: 'LULUS', label: 'Lulus' },
                { value: 'TIDAK_AKTIF', label: 'Tidak Aktif' },
              ]}
            />
          )}

          <Select
            aria-label="Filter jenis kelamin peserta didik"
            value={genderFilter}
            onChange={(e) => {
              setGenderFilter(e.target.value);
              table.setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Jenis Kelamin' },
              { value: 'L', label: 'Laki-laki' },
              { value: 'P', label: 'Perempuan' },
            ]}
          />

          <Select
            aria-label="Filter tahun masuk peserta didik"
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value);
              table.setPage(1);
            }}
            options={yearOptions}
          />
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
        onRowClick={onViewDetail}
        onRetry={onRetry}
        emptyTitle={
          archivedView
            ? 'Belum ada data peserta didik diarsipkan'
            : 'Data peserta didik tidak ditemukan'
        }
        emptyDescription={
          archivedView
            ? 'Data peserta didik yang diarsipkan akan tampil di sini dan dapat dipulihkan kapan saja.'
            : 'Sesuaikan kata kunci pencarian atau filter status, jenis kelamin, dan tahun masuk.'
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
