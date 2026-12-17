import { useState } from 'react';
import { Eye, GitBranchPlus, History } from 'lucide-react';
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
import { formatCpStatusLabel } from '../../../services/cp/cpValidation';
import type { ResolvedCpEntity } from '../../../types/cp';
import type { CurriculumEntity } from '../../../types/curriculum';
import type { ColumnDef, DataViewMode } from '../../../types/ui';
import { formatNumberID } from '../../../utils/format';

export interface CpVersionHistorySectionProps {
  cps: ResolvedCpEntity[];
  curriculums: CurriculumEntity[];
  viewMode: DataViewMode;
  onRetry: () => void;
  onOpenDetail: (cp: ResolvedCpEntity) => void;
  onNewVersion: (cp: ResolvedCpEntity) => void;
}

const PAGE_SIZE = 6;

export function CpVersionHistorySection({
  cps,
  curriculums,
  viewMode,
  onRetry,
  onOpenDetail,
  onNewVersion,
}: CpVersionHistorySectionProps) {
  const [search, setSearch] = useState('');
  const [curriculumFilter, setCurriculumFilter] = useState('ALL');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'MULTI_VERSION' | 'HISTORICAL'>('ALL');
  const [page, setPage] = useState(1);
  const [compareCp, setCompareCp] = useState<ResolvedCpEntity | null>(null);

  const query = search.trim().toLowerCase();
  const filtered = cps.filter((cp) => {
    const isHistorical =
      cp.archived || cp.curriculumArchived || cp.curriculumStatus !== 'AKTIF';
    const isMultiVersion = cp.versionHistory.length > 0;

    if (scopeFilter === 'MULTI_VERSION' && !isMultiVersion) return false;
    if (scopeFilter === 'HISTORICAL' && !isHistorical) return false;
    if (curriculumFilter !== 'ALL' && cp.curriculumId !== curriculumFilter) {
      return false;
    }
    if (!query) return true;
    return (
      cp.code.toLowerCase().includes(query) ||
      cp.subjectName.toLowerCase().includes(query) ||
      cp.curriculumCode.toLowerCase().includes(query) ||
      cp.element.toLowerCase().includes(query) ||
      cp.version.toLowerCase().includes(query)
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    const histDiff = b.versionHistory.length - a.versionHistory.length;
    if (histDiff !== 0) return histDiff;
    return a.code.localeCompare(b.code, 'id');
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
      header: 'Kode CP & Kurikulum',
      render: (row) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-mono text-xs font-semibold text-slate-900">
              {row.code}
            </span>
            <Badge variant={row.curriculumArchived ? 'neutral' : 'info'}>
              {row.curriculumCode}
            </Badge>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[220px]">
            {row.subjectName} · {row.phase}
          </p>
        </div>
      ),
    },
    {
      key: 'element',
      header: 'Elemen & Status',
      render: (row) => (
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-900">{row.element}</p>
          <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
            <Badge
              variant={
                row.archived
                  ? 'neutral'
                  : row.status === 'AKTIF'
                    ? 'success'
                    : row.status === 'REVISI'
                      ? 'warning'
                      : 'neutral'
              }
            >
              {row.archived ? 'Arsip Historis' : formatCpStatusLabel(row.status)}
            </Badge>
            {row.curriculumStatus !== 'AKTIF' && (
              <Badge variant="neutral">Kurikulum Terdahulu</Badge>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'versions',
      header: 'Versi Aktif & Riwayat',
      render: (row) => (
        <div className="whitespace-nowrap">
          <div className="flex items-center gap-1.5">
            <Badge variant="success">{row.version}</Badge>
            <span className="text-xs text-slate-600 tabular-nums">
              {row.versionHistory.length > 0
                ? `+ ${formatNumberID(row.versionHistory.length)} versi terdahulu`
                : 'Versi awal'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Diperbarui: {row.updatedAt}
          </p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
          {row.versionHistory.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              onClick={() => setCompareCp(row)}
              leftIcon={<History className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Bandingkan
            </Button>
          )}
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
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <Card
        title="Manajemen Versi & Penelusuran CP Historis"
        description="Telusuri multi-versi CP dan referensi CP dari kurikulum terdahulu yang tetap dipertahankan saat kurikulum baru diaktifkan."
        noPadding
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/50 grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <SearchInput
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Cari kode CP, kurikulum, mapel, atau versi..."
              ariaLabel="Cari riwayat versi CP"
              className="sm:max-w-none"
            />
          </div>
          <div className="sm:col-span-4">
            <Select
              aria-label="Filter kurikulum riwayat versi CP"
              value={curriculumFilter}
              onChange={(e) => {
                setCurriculumFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Kurikulum (Aktif & Historis)' },
                ...curriculums.map((c) => ({
                  value: c.id,
                  label: `${c.code} — ${c.name}`,
                })),
              ]}
            />
          </div>
          <div className="sm:col-span-3">
            <Select
              aria-label="Filter cakupan riwayat CP"
              value={scopeFilter}
              onChange={(e) => {
                setScopeFilter(
                  e.target.value as 'ALL' | 'MULTI_VERSION' | 'HISTORICAL'
                );
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua CP' },
                { value: 'MULTI_VERSION', label: 'Multi-Versi (>1 Versi)' },
                { value: 'HISTORICAL', label: 'CP Kurikulum Historis' },
              ]}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={paginated}
          rowKey={(row) => row.id}
          viewMode={viewMode}
          onRetry={onRetry}
          emptyTitle="Tidak ada data versi CP yang sesuai"
          emptyDescription="Ubah filter cakupan atau kurikulum untuk menelusuri riwayat versi CP."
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

      <Modal
        open={Boolean(compareCp)}
        onClose={() => setCompareCp(null)}
        size="xl"
        title={
          compareCp
            ? `Perbandingan Versi CP — ${compareCp.code}`
            : 'Perbandingan Versi CP'
        }
        description={
          compareCp
            ? `${compareCp.curriculumCode} · ${compareCp.subjectName} · ${compareCp.phase}`
            : undefined
        }
        footer={
          <Button variant="outline" onClick={() => setCompareCp(null)}>
            Tutup
          </Button>
        }
      >
        {compareCp && (
          <div className="space-y-4">
            <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-4 text-xs space-y-1.5">
              <div className="flex items-center gap-2">
                <Badge variant="success">Versi Saat Ini: {compareCp.version}</Badge>
                <span className="font-semibold text-slate-900">
                  Elemen: {compareCp.element}
                </span>
              </div>
              <p className="text-slate-800 leading-relaxed text-sm">
                {compareCp.description}
              </p>
              <p className="text-[11px] text-slate-500">
                Diperbarui: {compareCp.updatedAt}
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">
                Snapshot Versi Sebelumnya ({compareCp.versionHistory.length})
              </h3>
              {compareCp.versionHistory.map((snap) => (
                <div
                  key={snap.id}
                  className="rounded-md border border-slate-200 bg-slate-50/60 p-4 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Badge variant="neutral">{snap.version}</Badge>
                      <span className="font-semibold text-slate-800">
                        Elemen: {snap.element}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {snap.recordedAt} · {snap.actorName}
                    </span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">
                    {snap.description}
                  </p>
                  <p className="text-[11px] text-slate-500 italic">
                    Catatan perubahan: {snap.changeSummary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
