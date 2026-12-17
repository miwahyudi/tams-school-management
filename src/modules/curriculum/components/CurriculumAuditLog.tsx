import { useState } from 'react';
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
import type {
  CurriculumAuditActionType,
  CurriculumAuditEntry,
} from '../../../types/curriculum';
import type { ColumnDef, DataViewMode, SemanticVariant } from '../../../types/ui';

export interface CurriculumAuditLogProps {
  logs: CurriculumAuditEntry[];
  viewMode: DataViewMode;
  onRetry: () => void;
}

const PAGE_SIZE = 6;

const ACTION_FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'Semua Jenis Perubahan' },
  { value: 'TAMBAH_KURIKULUM', label: 'Penambahan Kurikulum' },
  { value: 'UBAH_IDENTITAS_KURIKULUM', label: 'Perubahan Identitas Kurikulum' },
  { value: 'UBAH_STATUS_KURIKULUM', label: 'Perubahan Status Kurikulum' },
  { value: 'ARSIPKAN_KURIKULUM', label: 'Pengarsipan Kurikulum' },
  { value: 'PULIHKAN_KURIKULUM', label: 'Pemulihan Kurikulum' },
  { value: 'TAMBAH_MAPEL', label: 'Penambahan Mata Pelajaran' },
  { value: 'UBAH_MAPEL', label: 'Perubahan Mata Pelajaran' },
  { value: 'ARSIPKAN_MAPEL', label: 'Pengarsipan Mata Pelajaran' },
  { value: 'PULIHKAN_MAPEL', label: 'Pemulihan Mata Pelajaran' },
  { value: 'TAMBAH_STRUKTUR', label: 'Penambahan Struktur Kurikulum' },
  { value: 'UBAH_STRUKTUR', label: 'Perubahan Struktur Kurikulum' },
  { value: 'UBAH_ALOKASI_JP', label: 'Perubahan Alokasi JP' },
  { value: 'HAPUS_STRUKTUR', label: 'Penghapusan Pemetaan Struktur' },
];

function getActionBadgeVariant(
  actionType: CurriculumAuditActionType
): SemanticVariant {
  switch (actionType) {
    case 'TAMBAH_KURIKULUM':
    case 'TAMBAH_MAPEL':
    case 'TAMBAH_STRUKTUR':
    case 'PULIHKAN_KURIKULUM':
    case 'PULIHKAN_MAPEL':
      return 'success';
    case 'ARSIPKAN_KURIKULUM':
    case 'ARSIPKAN_MAPEL':
    case 'HAPUS_STRUKTUR':
      return 'danger';
    case 'UBAH_ALOKASI_JP':
    case 'UBAH_STATUS_KURIKULUM':
      return 'warning';
    default:
      return 'info';
  }
}

export function CurriculumAuditLog({
  logs,
  viewMode,
  onRetry,
}: CurriculumAuditLogProps) {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selectedEntry, setSelectedEntry] =
    useState<CurriculumAuditEntry | null>(null);

  const query = search.trim().toLowerCase();
  const filtered = logs.filter((entry) => {
    if (actionFilter !== 'ALL' && entry.actionType !== actionFilter) {
      return false;
    }
    if (!query) return true;
    return (
      entry.actionLabel.toLowerCase().includes(query) ||
      entry.targetName.toLowerCase().includes(query) ||
      entry.summary.toLowerCase().includes(query) ||
      entry.actorName.toLowerCase().includes(query)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const columns: ColumnDef<CurriculumAuditEntry>[] = [
    {
      key: 'timestamp',
      header: 'Waktu',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700 whitespace-nowrap tabular-nums">
          {row.timestampLabel}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Jenis Perubahan',
      render: (row) => (
        <Badge variant={getActionBadgeVariant(row.actionType)}>
          {row.actionLabel}
        </Badge>
      ),
    },
    {
      key: 'summary',
      header: 'Target & Ringkasan',
      render: (row) => (
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900">
            {row.targetName}
          </p>
          <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
            {row.summary}
          </p>
        </div>
      ),
    },
    {
      key: 'actor',
      header: 'Aktor',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-xs font-medium text-slate-900">{row.actorName}</p>
          <p className="text-[11px] text-slate-500">{row.actorRole}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Perbandingan',
      align: 'right',
      render: (row) => (
        <Button
          size="sm"
          variant="ghost"
          className="px-2 whitespace-nowrap"
          onClick={() => setSelectedEntry(row)}
          leftIcon={<Eye className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          Lihat Diff
        </Button>
      ),
    },
  ];

  return (
    <>
      <Card
        title="Audit Perubahan Kurikulum"
        description="Jejak audit lengkap perubahan identitas kurikulum, mata pelajaran, struktur fase/tingkat, alokasi JP, pengarsipan, dan pemulihan."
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
              placeholder="Cari target, ringkasan, atau nama aktor..."
              ariaLabel="Cari catatan audit kurikulum"
            />
          </div>
          <div className="w-full sm:w-64 shrink-0">
            <Select
              aria-label="Filter jenis perubahan audit kurikulum"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              options={ACTION_FILTER_OPTIONS}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={paginated}
          rowKey={(row) => row.id}
          viewMode={viewMode}
          onRetry={onRetry}
          emptyTitle="Belum ada catatan audit yang cocok"
          emptyDescription="Ubah kata kunci pencarian atau filter jenis perubahan untuk meninjau riwayat audit."
        />

        {filtered.length > 0 && viewMode === 'ready' && (
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/40">
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        size="lg"
        title={
          selectedEntry
            ? `Detail Audit — ${selectedEntry.actionLabel}`
            : 'Detail Audit'
        }
        description={
          selectedEntry
            ? `${selectedEntry.timestampLabel} · ${selectedEntry.actorName} (${selectedEntry.actorRole})`
            : undefined
        }
        footer={
          <Button variant="outline" onClick={() => setSelectedEntry(null)}>
            Tutup
          </Button>
        }
      >
        {selectedEntry && (
          <div className="space-y-4">
            <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3.5 text-xs space-y-1">
              <p className="font-semibold text-slate-900">
                Target: {selectedEntry.targetName}
              </p>
              <p className="text-slate-700 leading-relaxed">
                {selectedEntry.summary}
              </p>
            </div>

            <div className="rounded-md border border-slate-200 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="px-3 py-2">Atribut</th>
                    <th className="px-3 py-2">Data Sebelum</th>
                    <th className="px-3 py-2">Data Sesudah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {selectedEntry.changes.map((diff, idx) => (
                    <tr key={`${diff.field}-${idx}`}>
                      <td className="px-3 py-2 font-medium text-slate-800 whitespace-nowrap">
                        {diff.label}
                      </td>
                      <td className="px-3 py-2 text-slate-500">
                        {diff.before}
                      </td>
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
