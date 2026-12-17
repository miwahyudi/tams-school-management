import { useState } from 'react';
import {
  Archive,
  Eye,
  GitBranchPlus,
  Link2,
  Pencil,
  RotateCcw,
  Trash2,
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
import { formatCpStatusLabel } from '../../../services/cp/cpValidation';
import type { CpStatus, ResolvedCpEntity } from '../../../types/cp';
import type { CurriculumEntity, SubjectEntity } from '../../../types/curriculum';
import type { ColumnDef, DataViewMode, SemanticVariant } from '../../../types/ui';

export interface CpTableSectionProps {
  cps: ResolvedCpEntity[];
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  phases: string[];
  archivedView?: boolean;
  viewMode: DataViewMode;
  onRetry: () => void;
  onOpenDetail: (cp: ResolvedCpEntity) => void;
  onEdit: (cp: ResolvedCpEntity) => void;
  onNewVersion: (cp: ResolvedCpEntity) => void;
  onArchiveOrRestore: (cp: ResolvedCpEntity) => void;
  onDelete: (cp: ResolvedCpEntity) => void;
}

const PAGE_SIZE = 5;

function cpStatusVariant(status: CpStatus): SemanticVariant {
  switch (status) {
    case 'AKTIF':
      return 'success';
    case 'REVISI':
      return 'warning';
    case 'NONAKTIF':
      return 'neutral';
  }
}

export function CpTableSection({
  cps,
  curriculums,
  subjects,
  phases,
  archivedView = false,
  viewMode,
  onRetry,
  onOpenDetail,
  onEdit,
  onNewVersion,
  onArchiveOrRestore,
  onDelete,
}: CpTableSectionProps) {
  const [search, setSearch] = useState('');
  const [curriculumFilter, setCurriculumFilter] = useState('ALL');
  const [phaseFilter, setPhaseFilter] = useState('ALL');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [elementFilter, setElementFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<string>('code');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const uniqueElements = Array.from(
    new Set(cps.map((c) => c.element).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'id'));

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
  const filtered = cps.filter((cp) => {
    if (curriculumFilter !== 'ALL' && cp.curriculumId !== curriculumFilter) {
      return false;
    }
    if (phaseFilter !== 'ALL' && cp.phase !== phaseFilter) return false;
    if (subjectFilter !== 'ALL' && cp.subjectId !== subjectFilter) return false;
    if (elementFilter !== 'ALL' && cp.element !== elementFilter) return false;
    if (!archivedView && statusFilter !== 'ALL' && cp.status !== statusFilter) {
      return false;
    }
    if (!query) return true;
    return (
      cp.code.toLowerCase().includes(query) ||
      cp.subjectName.toLowerCase().includes(query) ||
      cp.subjectCode.toLowerCase().includes(query) ||
      cp.curriculumCode.toLowerCase().includes(query) ||
      cp.element.toLowerCase().includes(query) ||
      cp.description.toLowerCase().includes(query) ||
      cp.version.toLowerCase().includes(query)
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    let cmp: number;
    switch (sortKey) {
      case 'phase':
        cmp = a.phase.localeCompare(b.phase, 'id');
        if (cmp === 0) cmp = a.code.localeCompare(b.code, 'id');
        break;
      case 'version':
        cmp = a.version.localeCompare(b.version, 'id');
        break;
      case 'status':
        cmp = a.status.localeCompare(b.status, 'id');
        break;
      case 'code':
      default:
        cmp = a.code.localeCompare(b.code, 'id');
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

  const columns: ColumnDef<ResolvedCpEntity>[] = [
    {
      key: 'code',
      header: 'Kode & Kurikulum',
      sortable: true,
      render: (row) => (
        <div className="whitespace-nowrap">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-semibold text-slate-900">
              {row.code}
            </span>
            <Badge variant="neutral">{row.version}</Badge>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {row.curriculumCode}
            {row.curriculumArchived ? ' (Arsip)' : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'phase',
      header: 'Mapel, Fase & Elemen',
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-slate-900 text-xs">
              {row.subjectName}
            </span>
            <Badge variant="info">{row.phase}</Badge>
          </div>
          <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">
            Elemen: <strong className="font-medium">{row.element}</strong>
          </p>
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Rumusan CP',
      render: (row) => (
        <div className="min-w-0 max-w-md">
          <p className="text-xs text-slate-700 leading-relaxed line-clamp-2">
            {row.description}
          </p>
          {row.linkedTpCount > 0 && (
            <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A8A]">
              <Link2 className="w-3 h-3" aria-hidden="true" />
              Dirujuk {row.linkedTpCount} TP ({row.linkedTpCodes.join(', ')})
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (row) => (
        <div className="whitespace-nowrap">
          {row.archived ? (
            <Badge variant="neutral">Arsip</Badge>
          ) : (
            <Badge variant={cpStatusVariant(row.status)}>
              {formatCpStatusLabel(row.status)}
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
          {!row.archived && !row.curriculumArchived && (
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
                onClick={() => onNewVersion(row)}
                leftIcon={
                  <GitBranchPlus className="w-3.5 h-3.5" aria-hidden="true" />
                }
              >
                Versi
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="ghost"
            className={
              row.archived
                ? 'px-2 text-[#1E3A8A] hover:text-[#1E3A8A]'
                : 'px-2 text-amber-700 hover:text-amber-800 hover:bg-amber-50'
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
          {!row.archived && !row.curriculumArchived && (
            <Button
              size="sm"
              variant="ghost"
              className="px-2 text-rose-700 hover:text-rose-800 hover:bg-rose-50"
              onClick={() => onDelete(row)}
              aria-label={`Hapus ${row.code}`}
              leftIcon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Hapus
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card
      title={
        archivedView
          ? 'Arsip Capaian Pembelajaran (Historis)'
          : 'Daftar Capaian Pembelajaran (CP)'
      }
      description={
        archivedView
          ? 'CP yang diarsipkan tetap menyimpan riwayat versi dan referensi historisnya tanpa memengaruhi kurikulum aktif.'
          : 'Kelola rumusan CP per kurikulum, mata pelajaran (berbasis ID), fase struktur, elemen, dan versi.'
      }
      noPadding
    >
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/50 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5">
            <SearchInput
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Cari kode CP, mapel, elemen, versi, atau rumusan..."
              ariaLabel="Cari Capaian Pembelajaran"
              className="sm:max-w-none"
            />
          </div>
          <div className="lg:col-span-4">
            <Select
              aria-label="Filter kurikulum CP"
              value={curriculumFilter}
              onChange={(e) => {
                setCurriculumFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Kurikulum' },
                ...curriculums.map((c) => ({
                  value: c.id,
                  label: `${c.code} — ${c.name}`,
                })),
              ]}
            />
          </div>
          <div className="lg:col-span-3">
            <Select
              aria-label="Filter mata pelajaran CP"
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Mata Pelajaran' },
                ...subjects.map((s) => ({
                  value: s.id,
                  label: `${s.code} — ${s.name}`,
                })),
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Select
            aria-label="Filter fase CP"
            value={phaseFilter}
            onChange={(e) => {
              setPhaseFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Fase' },
              ...phases.map((p) => ({ value: p, label: p })),
            ]}
          />
          <Select
            aria-label="Filter elemen CP"
            value={elementFilter}
            onChange={(e) => {
              setElementFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Elemen' },
              ...uniqueElements.map((el) => ({ value: el, label: el })),
            ]}
          />
          {!archivedView ? (
            <Select
              aria-label="Filter status CP"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Status' },
                { value: 'AKTIF', label: 'Aktif' },
                { value: 'REVISI', label: 'Revisi' },
                { value: 'NONAKTIF', label: 'Nonaktif' },
              ]}
            />
          ) : (
            <div className="flex items-center text-xs text-slate-500 px-1">
              Menampilkan CP berstatus arsip historis.
            </div>
          )}
        </div>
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
            ? 'Belum ada CP di arsip'
            : 'Capaian Pembelajaran tidak ditemukan'
        }
        emptyDescription={
          archivedView
            ? 'CP yang diarsipkan akan tampil di sini beserta seluruh riwayat versinya.'
            : 'Ubah kata kunci pencarian atau filter kurikulum, fase, mapel, dan elemen.'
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
