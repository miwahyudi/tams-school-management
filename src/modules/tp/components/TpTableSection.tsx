import { useMemo, useState } from 'react';
import {
  Archive,
  ArrowUpDown,
  CheckCircle2,
  Copy,
  Eye,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  Pagination,
  SearchInput,
  Select,
} from '../../../components/ui';
import {
  formatComplexityLabel,
  formatSoloLabel,
} from '../../../services/tp/tpGeneratorEngine';
import {
  formatTpSourceLabel,
  formatTpStatusLabel,
} from '../../../services/tp/tpValidation';
import type { CurriculumEntity, SubjectEntity } from '../../../types/curriculum';
import type {
  ResolvedTpEntity,
  TpGenerationSource,
  TpLifecycleStatus,
} from '../../../types/tp';
import type { ColumnDef, DataViewMode } from '../../../types/ui';
import { cn } from '../../../utils/cn';
import { formatNumberID } from '../../../utils/format';

export interface TpTableSectionProps {
  activeTps: ResolvedTpEntity[];
  archivedTps: ResolvedTpEntity[];
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  phases: string[];
  viewMode: DataViewMode;
  onRetry: () => void;
  onOpenDetail: (tp: ResolvedTpEntity) => void;
  onEdit: (tp: ResolvedTpEntity) => void;
  onApprove: (tp: ResolvedTpEntity) => void;
  onApproveMany?: (tps: ResolvedTpEntity[]) => void;
  onDuplicate: (tp: ResolvedTpEntity) => void;
  onArchiveOrRestore: (tp: ResolvedTpEntity) => void;
  onDelete: (tp: ResolvedTpEntity) => void;
  onOpenGenerator: () => void;
}

type SortKey = 'code' | 'suggestedOrder' | 'status';

const PAGE_SIZE = 6;

function statusBadgeVariant(
  status: TpLifecycleStatus
): 'success' | 'warning' | 'info' | 'danger' | 'neutral' {
  switch (status) {
    case 'APPROVED':
      return 'success';
    case 'DRAFT_GENERATED':
      return 'info';
    case 'NEEDS_REVIEW':
      return 'warning';
    case 'REVISED':
      return 'neutral';
    case 'ARCHIVED':
      return 'neutral';
  }
}

export function TpTableSection({
  activeTps,
  archivedTps,
  curriculums,
  subjects,
  phases,
  viewMode,
  onRetry,
  onOpenDetail,
  onEdit,
  onApprove,
  onApproveMany,
  onDuplicate,
  onArchiveOrRestore,
  onDelete,
  onOpenGenerator,
}: TpTableSectionProps) {
  const [scope, setScope] = useState<'active' | 'archived'>('active');
  const [search, setSearch] = useState('');
  const [curriculumFilter, setCurriculumFilter] = useState('ALL');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [phaseFilter, setPhaseFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | TpGenerationSource>(
    'ALL'
  );
  const [statusFilter, setStatusFilter] = useState<'ALL' | TpLifecycleStatus>(
    'ALL'
  );
  const [sortBy, setSortBy] = useState<SortKey>('suggestedOrder');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const sourceList = scope === 'archived' ? archivedTps : activeTps;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sourceList
      .filter((tp) => {
        if (curriculumFilter !== 'ALL' && tp.curriculumId !== curriculumFilter) {
          return false;
        }
        if (subjectFilter !== 'ALL' && tp.subjectId !== subjectFilter) {
          return false;
        }
        if (phaseFilter !== 'ALL' && tp.phase !== phaseFilter) {
          return false;
        }
        if (sourceFilter !== 'ALL' && tp.source !== sourceFilter) {
          return false;
        }
        if (
          scope === 'active' &&
          statusFilter !== 'ALL' &&
          tp.status !== statusFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          tp.code.toLowerCase().includes(q) ||
          tp.title.toLowerCase().includes(q) ||
          tp.formulation.toLowerCase().includes(q) ||
          tp.cpCode.toLowerCase().includes(q) ||
          tp.subjectName.toLowerCase().includes(q) ||
          tp.element.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp: number;
        if (sortBy === 'code') {
          cmp = a.code.localeCompare(b.code, 'id');
        } else if (sortBy === 'suggestedOrder') {
          cmp =
            a.suggestedOrder - b.suggestedOrder ||
            a.code.localeCompare(b.code, 'id');
        } else {
          cmp = a.status.localeCompare(b.status, 'id');
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [
    sourceList,
    curriculumFilter,
    subjectFilter,
    phaseFilter,
    sourceFilter,
    statusFilter,
    scope,
    search,
    sortBy,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setCurriculumFilter('ALL');
    setSubjectFilter('ALL');
    setPhaseFilter('ALL');
    setSourceFilter('ALL');
    setStatusFilter('ALL');
    setPage(1);
  };

  const columns: ColumnDef<ResolvedTpEntity>[] = [
    {
      key: 'code',
      header: 'Kode & Urutan',
      render: (row) => (
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-mono text-xs font-semibold text-slate-900">
              {row.code}
            </span>
            <Badge variant="neutral">#{row.suggestedOrder}</Badge>
          </div>
          <p className="text-[11px] text-slate-500 font-mono">
            {row.cpCode} · {row.version}
          </p>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Mapel & Fase',
      render: (row) => (
        <div className="min-w-0 max-w-[150px]">
          <p className="text-xs font-semibold text-slate-900 truncate">
            {row.subjectName}
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            {row.phase} · {row.element}
          </p>
          <p className="text-[11px] text-slate-400 truncate">
            {row.curriculumCode}
          </p>
        </div>
      ),
    },
    {
      key: 'formulation',
      header: 'Rumusan Tujuan Pembelajaran',
      render: (row) => (
        <div className="min-w-0 max-w-[280px] space-y-1">
          <p className="text-xs font-semibold text-slate-900 truncate">
            {row.title}
          </p>
          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
            {row.formulation}
          </p>
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge variant="info">
              {row.bloomLevel} · {formatComplexityLabel(row.complexity)}
            </Badge>
            <span className="text-[11px] text-slate-500">
              {formatSoloLabel(row.soloLevel)} ·{' '}
              {formatTpSourceLabel(row.source)}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status & Integrasi',
      render: (row) => (
        <div className="space-y-1 whitespace-nowrap">
          <Badge variant={statusBadgeVariant(row.status)}>
            {formatTpStatusLabel(row.status)}
          </Badge>
          {row.linkedAtpCount > 0 && (
            <p className="text-[11px] font-medium text-emerald-700">
              Dipakai {row.linkedAtpCount} ATP
            </p>
          )}
          {row.cpVersionOutdated && (
            <p className="text-[11px] text-amber-700 font-medium">
              Versi CP baru ({row.cpCurrentVersion})
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1 whitespace-nowrap">
          <Button
            size="sm"
            variant="outline"
            className="h-7 w-7 !px-0"
            onClick={() => onOpenDetail(row)}
            title="Lihat detail TP"
            aria-label={`Detail ${row.code}`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
          {!row.archived && (
            <>
              <Button
                size="sm"
                variant="outline"
                className="h-7 w-7 !px-0"
                onClick={() => onEdit(row)}
                title="Ubah TP"
                aria-label={`Ubah ${row.code}`}
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
              {row.status !== 'APPROVED' && (
                <Button
                  size="sm"
                  variant="primary"
                  className="h-7 w-7 !px-0"
                  onClick={() => onApprove(row)}
                  title="Setujui TP agar siap ATP"
                  aria-label={`Setujui ${row.code}`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                className="h-7 w-7 !px-0"
                onClick={() => onDuplicate(row)}
                title="Duplikasi sebagai draf"
                aria-label={`Duplikasi ${row.code}`}
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="outline"
            className="h-7 w-7 !px-0"
            onClick={() => onArchiveOrRestore(row)}
            title={row.archived ? 'Pulihkan dari arsip' : 'Arsipkan TP'}
            aria-label={
              row.archived ? `Pulihkan ${row.code}` : `Arsipkan ${row.code}`
            }
          >
            {row.archived ? (
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Archive className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 w-7 !px-0 text-rose-700 hover:bg-rose-50"
            onClick={() => onDelete(row)}
            title="Hapus permanen TP"
            aria-label={`Hapus ${row.code}`}
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Card
      title={
        scope === 'archived'
          ? 'Arsip Tujuan Pembelajaran (TP)'
          : 'Daftar Tujuan Pembelajaran (TP)'
      }
      description={
        scope === 'archived'
          ? 'TP yang diarsipkan tetap mempertahankan riwayat versi dan referensi CP sumber.'
          : 'Kelola TP hasil generator berbasis aturan maupun input manual, serta setujui TP yang siap digunakan modul ATP.'
      }
      action={
        <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => {
              setScope('active');
              setPage(1);
            }}
            className={cn(
              'px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer',
              scope === 'active'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Aktif ({formatNumberID(activeTps.length)})
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('archived');
              setPage(1);
            }}
            className={cn(
              'px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer',
              scope === 'archived'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Arsip ({formatNumberID(archivedTps.length)})
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="lg:col-span-2">
            <SearchInput
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Cari kode TP, rumusan, CP, mapel, elemen..."
              ariaLabel="Cari Tujuan Pembelajaran"
            />
          </div>
          <Select
            aria-label="Filter Kurikulum"
            value={curriculumFilter}
            onChange={(e) => {
              setCurriculumFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Kurikulum' },
              ...curriculums.map((c) => ({
                value: c.id,
                label: `${c.code} (${c.effectiveYear})`,
              })),
            ]}
          />
          <Select
            aria-label="Filter Mata Pelajaran"
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Mapel' },
              ...subjects.map((s) => ({
                value: s.id,
                label: s.name,
              })),
            ]}
          />
          <Select
            aria-label="Filter Fase"
            value={phaseFilter}
            onChange={(e) => {
              setPhaseFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Fase' },
              ...phases.map((ph) => ({ value: ph, label: ph })),
            ]}
          />
          <Select
            aria-label="Filter Status TP"
            value={scope === 'archived' ? 'ARCHIVED' : statusFilter}
            disabled={scope === 'archived'}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | TpLifecycleStatus);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Status' },
              { value: 'APPROVED', label: 'Disetujui (Siap ATP)' },
              { value: 'DRAFT_GENERATED', label: 'Draf Generator' },
              { value: 'NEEDS_REVIEW', label: 'Perlu Tinjauan' },
              { value: 'REVISED', label: 'Revisi' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex items-center gap-2 flex-wrap">
            <Select
              aria-label="Filter Sumber TP"
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value as 'ALL' | TpGenerationSource);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Sumber' },
                { value: 'RULE_GENERATED', label: 'Generator Berbasis Aturan' },
                { value: 'MANUAL', label: 'Input Manual' },
                { value: 'DUPLICATED', label: 'Duplikasi Draf' },
              ]}
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => toggleSort('suggestedOrder')}
              leftIcon={<ArrowUpDown className="w-3.5 h-3.5" />}
            >
              Urutan ({sortBy === 'suggestedOrder' ? sortDir : 'asc'})
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => toggleSort('code')}
              leftIcon={<ArrowUpDown className="w-3.5 h-3.5" />}
            >
              Kode ({sortBy === 'code' ? sortDir : 'asc'})
            </Button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {scope === 'active' &&
              onApproveMany &&
              (() => {
                const approvable = filtered.filter(
                  (tp) =>
                    !tp.archived &&
                    tp.status !== 'APPROVED' &&
                    tp.formulation.trim().length >= 15
                );
                if (approvable.length === 0) return null;
                return (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => onApproveMany(approvable)}
                    leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  >
                    Setujui Semua Draf ({formatNumberID(approvable.length)})
                  </Button>
                );
              })()}
            <span>
              Menampilkan <strong>{formatNumberID(filtered.length)}</strong> TP
            </span>
            {(search ||
              curriculumFilter !== 'ALL' ||
              subjectFilter !== 'ALL' ||
              phaseFilter !== 'ALL' ||
              sourceFilter !== 'ALL' ||
              statusFilter !== 'ALL') && (
              <Button size="sm" variant="ghost" onClick={resetFilters}>
                Reset Filter
              </Button>
            )}
          </div>
        </div>

        {viewMode === 'loading' && (
          <LoadingState label="Memuat daftar Tujuan Pembelajaran..." />
        )}
        {viewMode === 'error' && (
          <ErrorState
            title="Gagal memuat data Tujuan Pembelajaran"
            description="Simulasi kondisi gangguan akses penyimpanan lokal."
            onRetry={onRetry}
          />
        )}
        {viewMode === 'empty' && (
          <EmptyState
            title="Simulasi Daftar TP Kosong"
            description="Anda dapat menyusun TP secara manual atau menggunakan Generator TP Otomatis berbasis CP."
            action={
              <Button size="sm" onClick={onOpenGenerator}>
                Buka Generator TP Otomatis
              </Button>
            }
          />
        )}
        {viewMode === 'ready' && filtered.length === 0 && (
          <EmptyState
            title={
              scope === 'archived'
                ? 'Belum ada TP di arsip'
                : 'Tidak ada TP yang sesuai filter'
            }
            description={
              scope === 'archived'
                ? 'TP yang diarsipkan akan tampil di sini.'
                : 'Ubah kata kunci pencarian atau gunakan Generator TP Otomatis dari CP.'
            }
            action={
              scope === 'active' ? (
                <Button size="sm" variant="outline" onClick={resetFilters}>
                  Reset Filter
                </Button>
              ) : undefined
            }
          />
        )}
        {viewMode === 'ready' && filtered.length > 0 && (
          <>
            <DataTable
              columns={columns}
              data={pageItems}
              rowKey={(row) => row.id}
            />
            {totalPages > 1 && (
              <Pagination
                page={safePage}
                totalPages={totalPages}
                totalItems={filtered.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </div>
    </Card>
  );
}
