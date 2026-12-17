import { useState } from 'react';
import {
  Archive,
  Eye,
  Pencil,
  Power,
  RotateCcw,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Pagination,
  SearchInput,
  Select,
} from '../../../components/ui';
import { formatCurriculumStatusLabel } from '../../../services/curriculum/curriculumValidation';
import type { CurriculumEntity } from '../../../types/curriculum';
import type { ColumnDef, DataViewMode } from '../../../types/ui';
import { formatNumberID } from '../../../utils/format';

export interface CurriculumTableSectionProps {
  curriculums: CurriculumEntity[];
  structureCounts: Record<string, { mappingCount: number; totalJp: number }>;
  archivedView?: boolean;
  viewMode: DataViewMode;
  onRetry: () => void;
  onOpenDetail: (curriculum: CurriculumEntity) => void;
  onEdit: (curriculum: CurriculumEntity) => void;
  onToggleStatus: (curriculum: CurriculumEntity) => void;
  onArchiveOrRestore: (curriculum: CurriculumEntity) => void;
}

const PAGE_SIZE = 5;

export function CurriculumTableSection({
  curriculums,
  structureCounts,
  archivedView = false,
  viewMode,
  onRetry,
  onOpenDetail,
  onEdit,
  onToggleStatus,
  onArchiveOrRestore,
}: CurriculumTableSectionProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<string>('effectiveYear');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
    setPage(1);
  };

  const query = search.trim().toLowerCase();
  const filtered = curriculums.filter((cur) => {
    if (!archivedView && statusFilter !== 'ALL' && cur.status !== statusFilter) {
      return false;
    }
    if (!query) return true;
    return (
      cur.code.toLowerCase().includes(query) ||
      cur.name.toLowerCase().includes(query) ||
      cur.effectiveYear.toLowerCase().includes(query) ||
      cur.description.toLowerCase().includes(query)
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    let cmp: number;
    switch (sortKey) {
      case 'code':
        cmp = a.code.localeCompare(b.code, 'id');
        break;
      case 'name':
        cmp = a.name.localeCompare(b.name, 'id');
        break;
      case 'status':
        cmp = a.status.localeCompare(b.status, 'id');
        break;
      case 'effectiveYear':
      default:
        cmp = a.effectiveYear.localeCompare(b.effectiveYear, 'id');
        if (cmp === 0) {
          cmp = a.effectiveStartDate.localeCompare(b.effectiveStartDate, 'id');
        }
        break;
    }
    return sortDirection === 'asc' ? cmp : -cmp;
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = sorted.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const columns: ColumnDef<CurriculumEntity>[] = [
    {
      key: 'name',
      header: 'Kurikulum & Kode',
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-slate-900">{row.name}</span>
            <Badge variant="neutral">{row.code}</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
            Jenjang {row.educationLevel} · {row.description}
          </p>
        </div>
      ),
    },
    {
      key: 'effectiveYear',
      header: 'Periode Berlaku',
      sortable: true,
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-sm font-medium text-slate-900">
            TA {row.effectiveYear}
          </p>
          <p className="text-xs text-slate-500">
            {row.effectiveStartDate} s.d.{' '}
            {row.effectiveEndDate || 'Berlaku aktif'}
          </p>
        </div>
      ),
    },
    {
      key: 'structure',
      header: 'Pemetaan Struktur',
      align: 'right',
      render: (row) => {
        const meta = structureCounts[row.id] ?? { mappingCount: 0, totalJp: 0 };
        return (
          <div className="whitespace-nowrap">
            <p className="text-sm font-semibold text-slate-900">
              {formatNumberID(meta.mappingCount)} pemetaan
            </p>
            <p className="text-xs text-slate-500">
              {formatNumberID(meta.totalJp)} JP/minggu
            </p>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (row) => (
        <div className="whitespace-nowrap">
          {row.archived ? (
            <Badge variant="neutral">Arsip Historis</Badge>
          ) : (
            <Badge variant={row.status === 'AKTIF' ? 'success' : 'warning'}>
              {formatCurriculumStatusLabel(row.status)}
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
          <Button
            size="sm"
            variant="ghost"
            className="px-2"
            onClick={() => onOpenDetail(row)}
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
            variant="ghost"
            className={
              row.archived
                ? 'px-2 text-[#1E3A8A] hover:text-[#1E3A8A]'
                : 'px-2 text-rose-700 hover:text-rose-800 hover:bg-rose-50'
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
    <Card
      title={
        archivedView
          ? 'Arsip Kurikulum Historis'
          : 'Daftar Kurikulum Lembaga'
      }
      description={
        archivedView
          ? 'Kurikulum yang diarsipkan tetap menyimpan struktur historis secara utuh dan dapat dipulihkan kapan saja.'
          : 'Kelola identitas kurikulum aktif/nonaktif, periode berlaku, dan status operasional.'
      }
      noPadding
    >
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 min-w-0">
          <SearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Cari kode, nama kurikulum, atau tahun berlaku..."
            ariaLabel="Cari kurikulum"
          />
        </div>
        {!archivedView && (
          <div className="w-full sm:w-48 shrink-0">
            <Select
              aria-label="Filter status kurikulum"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Status' },
                { value: 'AKTIF', label: 'Aktif' },
                { value: 'NONAKTIF', label: 'Nonaktif' },
              ]}
            />
          </div>
        )}
      </div>

      <DataTable
        columns={columns}
        data={paginated}
        rowKey={(row) => row.id}
        viewMode={viewMode}
        sortKey={sortKey}
        sortDirection={sortDirection}
        onSort={handleSort}
        onRetry={onRetry}
        emptyTitle={
          archivedView
            ? 'Belum ada kurikulum di arsip'
            : 'Kurikulum tidak ditemukan'
        }
        emptyDescription={
          archivedView
            ? 'Kurikulum yang diarsipkan akan tampil di sini beserta seluruh catatan struktur historisnya.'
            : 'Ubah kata kunci pencarian atau filter status untuk melihat kurikulum yang terdaftar.'
        }
      />

      {sorted.length > 0 && viewMode === 'ready' && (
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/40">
          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalItems={sorted.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}
    </Card>
  );
}
