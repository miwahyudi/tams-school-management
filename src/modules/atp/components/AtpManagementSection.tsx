import { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowUpDown,
  Copy,
  Eye,
  GitCompare,
  Pencil,
  Plus,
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
import { formatAtpStatusLabel } from '../../../services/atp/atpValidation';
import type { AtpLifecycleStatus, ResolvedAtpEntity } from '../../../types/atp';
import type { CurriculumEntity, SubjectEntity } from '../../../types/curriculum';
import type { ColumnDef, DataViewMode } from '../../../types/ui';
import { formatNumberID } from '../../../utils/format';

export interface AtpManagementSectionProps {
  activeAtps: ResolvedAtpEntity[];
  archivedAtps: ResolvedAtpEntity[];
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  phases: string[];
  viewMode: DataViewMode;
  onRetry: () => void;
  onCreateNew: () => void;
  onOpenDetail: (atp: ResolvedAtpEntity) => void;
  onEditInBuilder: (atp: ResolvedAtpEntity) => void;
  onOpenVersions: (atp: ResolvedAtpEntity) => void;
  onDuplicate: (atp: ResolvedAtpEntity) => void;
  onArchiveOrRestore: (atp: ResolvedAtpEntity) => void;
  onDelete: (atp: ResolvedAtpEntity) => void;
}

type SortField = 'updatedAt' | 'code' | 'title' | 'status' | 'items';
const DEFAULT_PAGE_SIZE = 6;

function getStatusBadgeVariant(
  status: AtpLifecycleStatus
): 'success' | 'warning' | 'info' | 'neutral' | 'danger' {
  switch (status) {
    case 'APPROVED':
      return 'success';
    case 'IN_REVIEW':
      return 'info';
    case 'REVISED':
      return 'warning';
    case 'ARCHIVED':
      return 'neutral';
    default:
      return 'neutral';
  }
}

export function AtpManagementSection({
  activeAtps,
  archivedAtps,
  curriculums,
  subjects,
  phases,
  viewMode,
  onRetry,
  onCreateNew,
  onOpenDetail,
  onEditInBuilder,
  onOpenVersions,
  onDuplicate,
  onArchiveOrRestore,
  onDelete,
}: AtpManagementSectionProps) {
  const [scope, setScope] = useState<'ACTIVE' | 'ARCHIVED'>('ACTIVE');
  const [search, setSearch] = useState('');
  const [curriculumFilter, setCurriculumFilter] = useState('ALL');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [phaseFilter, setPhaseFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AtpLifecycleStatus>('ALL');
  const [sortBy, setSortBy] = useState<SortField>('updatedAt');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const sourceList = scope === 'ACTIVE' ? activeAtps : archivedAtps;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = sourceList.filter((a) => {
      if (curriculumFilter !== 'ALL' && a.curriculumId !== curriculumFilter) {
        return false;
      }
      if (subjectFilter !== 'ALL' && a.subjectId !== subjectFilter) {
        return false;
      }
      if (phaseFilter !== 'ALL' && a.phase !== phaseFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && a.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        a.code.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q) ||
        a.subjectName.toLowerCase().includes(q) ||
        a.curriculumCode.toLowerCase().includes(q) ||
        a.academicYear.toLowerCase().includes(q)
      );
    });

    const sorted = [...list].sort((a, b) => {
      let cmp: number;
      switch (sortBy) {
        case 'code':
          cmp = a.code.localeCompare(b.code, 'id');
          break;
        case 'title':
          cmp = a.title.localeCompare(b.title, 'id');
          break;
        case 'status':
          cmp = a.status.localeCompare(b.status, 'id');
          break;
        case 'items':
          cmp = a.items.length - b.items.length;
          break;
        default:
          cmp = a.updatedAt.localeCompare(b.updatedAt, 'id');
          break;
      }
      return sortAsc ? cmp : -cmp;
    });

    return sorted;
  }, [
    sourceList,
    curriculumFilter,
    subjectFilter,
    phaseFilter,
    statusFilter,
    search,
    sortBy,
    sortAsc,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageData = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const columns: ColumnDef<ResolvedAtpEntity>[] = [
    {
      key: 'identity',
      header: 'Kode & Judul ATP',
      render: (row) => (
        <div className="space-y-1 max-w-[300px]">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-mono text-xs font-semibold text-slate-900">
              {row.code}
            </span>
            <Badge variant="neutral">{row.version}</Badge>
          </div>
          <p className="text-xs font-medium text-slate-800 line-clamp-2 leading-snug">
            {row.title}
          </p>
          <p className="text-[11px] text-slate-500">
            TA {row.academicYear} · Diperbarui {row.updatedAt}
          </p>
        </div>
      ),
    },
    {
      key: 'context',
      header: 'Kurikulum, Mapel & Fase',
      render: (row) => (
        <div className="space-y-0.5 text-xs">
          <p className="font-semibold text-slate-900">{row.subjectName}</p>
          <p className="text-[11px] text-slate-600">
            {row.curriculumCode} · {row.phase}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {row.selectedCpIds.length} CP rujukan
          </p>
        </div>
      ),
    },
    {
      key: 'structure',
      header: 'Alur & Beban JP',
      render: (row) => (
        <div className="space-y-0.5 text-xs tabular-nums">
          <p className="font-medium text-slate-900">
            {row.stages.length} Tahap · {row.items.length} TP
          </p>
          <p className="text-[11px] text-slate-500">
            Estimasi {row.totalEstimatedHours} JP
          </p>
          {(row.cpDriftCount > 0 || row.tpDriftCount > 0) && (
            <Badge variant="warning">Pembaruan CP/TP tersedia</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status & Validasi',
      render: (row) => (
        <div className="space-y-1">
          <Badge variant={getStatusBadgeVariant(row.status)}>
            {formatAtpStatusLabel(row.status)}
          </Badge>
          {row.validation.errorCount > 0 ? (
            <p className="text-[11px] text-red-700 font-medium tabular-nums">
              {row.validation.errorCount} error
              {row.validation.warningCount > 0
                ? ` · ${row.validation.warningCount} peringatan`
                : ''}
            </p>
          ) : row.validation.warningCount > 0 ? (
            <p className="text-[11px] text-amber-700 tabular-nums">
              {row.validation.warningCount} peringatan
            </p>
          ) : (
            <p className="text-[11px] text-emerald-700">Validasi lengkap</p>
          )}
          {row.linkedRpmCount > 0 && (
            <p className="text-[11px] text-[#1E3A8A] font-medium">
              Dirujuk {row.linkedRpmCount} RPM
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
        <div className="flex items-center justify-end gap-1 flex-wrap">
          <Button
            size="sm"
            variant="ghost"
            className="px-2"
            title="Lihat Detail ATP"
            aria-label={`Detail ${row.code}`}
            onClick={() => onOpenDetail(row)}
          >
            <Eye className="w-3.5 h-3.5" />
          </Button>
          {!row.archived && (
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              title="Sunting di Builder 5-Tahap"
              aria-label={`Sunting ${row.code}`}
              onClick={() => onEditInBuilder(row)}
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="px-2"
            title="Riwayat & Bandingkan Versi"
            aria-label={`Versi ${row.code}`}
            onClick={() => onOpenVersions(row)}
          >
            <GitCompare className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="px-2"
            title="Duplikasi sebagai Draf"
            aria-label={`Duplikasi ${row.code}`}
            onClick={() => onDuplicate(row)}
          >
            <Copy className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="px-2"
            title={row.archived ? 'Pulihkan dari Arsip' : 'Arsipkan ATP'}
            aria-label={row.archived ? `Pulihkan ${row.code}` : `Arsipkan ${row.code}`}
            onClick={() => onArchiveOrRestore(row)}
          >
            {row.archived ? (
              <ArchiveRestore className="w-3.5 h-3.5" />
            ) : (
              <Archive className="w-3.5 h-3.5" />
            )}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="px-2 text-red-600 hover:text-red-700 hover:bg-red-50"
            title="Hapus ATP"
            aria-label={`Hapus ${row.code}`}
            onClick={() => onDelete(row)}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  if (viewMode === 'loading') {
    return (
      <Card title="Daftar Dokumen ATP">
        <LoadingState label="Memuat daftar Alur Tujuan Pembelajaran..." />
      </Card>
    );
  }

  if (viewMode === 'error') {
    return (
      <Card title="Daftar Dokumen ATP">
        <ErrorState
          title="Gagal memuat data ATP"
          description="Terjadi kendala saat membaca penyimpanan lokal modul ATP."
          onRetry={onRetry}
        />
      </Card>
    );
  }

  return (
    <Card
      title="Manajemen Dokumen ATP"
      description="Kelola dokumen Alur Tujuan Pembelajaran, filter multi-dimensi, pengarsipan, duplikasi draf, serta pelacakan versi historis."
      action={
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center p-0.5 rounded-md bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setScope('ACTIVE');
                setPage(1);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                scope === 'ACTIVE'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Aktif ({formatNumberID(activeAtps.length)})
            </button>
            <button
              type="button"
              onClick={() => {
                setScope('ARCHIVED');
                setPage(1);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                scope === 'ARCHIVED'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Arsip ({formatNumberID(archivedAtps.length)})
            </button>
          </div>
          <Button
            size="sm"
            onClick={onCreateNew}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            Buat ATP
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Bar Pencarian & Filter */}
        <div className="grid grid-cols-1 md:grid-cols-6 gap-2.5">
          <div className="md:col-span-2">
            <SearchInput
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Cari kode, judul ATP, mapel, atau tahun ajaran..."
              ariaLabel="Cari dokumen ATP"
            />
          </div>
          <Select
            aria-label="Filter kurikulum"
            value={curriculumFilter}
            onChange={(e) => {
              setCurriculumFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Kurikulum' },
              ...curriculums.map((c) => ({ value: c.id, label: c.code })),
            ]}
          />
          <Select
            aria-label="Filter mata pelajaran"
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Mapel' },
              ...subjects.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
          <Select
            aria-label="Filter fase"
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
            aria-label="Filter status ATP"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | AtpLifecycleStatus);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Status' },
              { value: 'DRAFT', label: 'Draf' },
              { value: 'IN_REVIEW', label: 'Dalam Tinjauan' },
              { value: 'APPROVED', label: 'Disetujui' },
              { value: 'REVISED', label: 'Perlu Revisi' },
              { value: 'ARCHIVED', label: 'Diarsipkan' },
            ]}
          />
        </div>

        {/* Kontrol Pengurutan */}
        <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-slate-600">
          <span className="tabular-nums">
            Menampilkan <strong>{formatNumberID(filtered.length)}</strong> dokumen ATP
          </span>
          <div className="flex items-center gap-2">
            <span>Urutkan:</span>
            <Select
              aria-label="Urutkan daftar ATP"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortField)}
              options={[
                { value: 'updatedAt', label: 'Terakhir Diperbarui' },
                { value: 'code', label: 'Kode ATP' },
                { value: 'title', label: 'Judul ATP' },
                { value: 'status', label: 'Status' },
                { value: 'items', label: 'Jumlah TP' },
              ]}
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSortAsc((prev) => !prev)}
              leftIcon={<ArrowUpDown className="w-3.5 h-3.5" />}
            >
              {sortAsc ? 'Naik' : 'Turun'}
            </Button>
          </div>
        </div>

        {viewMode === 'empty' || filtered.length === 0 ? (
          <EmptyState
            title={
              scope === 'ARCHIVED'
                ? 'Belum ada dokumen ATP yang diarsipkan'
                : 'Tidak ada dokumen ATP yang sesuai filter'
            }
            description={
              scope === 'ARCHIVED'
                ? 'Dokumen ATP yang diarsipkan akan tampil di sini bersama riwayat versinya.'
                : 'Buat ATP baru melalui builder 5-tahap atau ubah kriteria pencarian.'
            }
            action={
              scope === 'ACTIVE' ? (
                <Button size="sm" onClick={onCreateNew}>
                  Buat ATP Baru
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={pageData}
              rowKey={(r) => r.id}
            />
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filtered.length}
              pageSize={pageSize}
              pageSizeOptions={[2, 6, 12, 24]}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
            />
          </>
        )}
      </div>
    </Card>
  );
}
