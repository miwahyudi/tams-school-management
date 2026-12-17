import { useMemo, useState } from 'react';
import { Eye, FileCheck2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Modal,
  Pagination,
  SearchInput,
  Select,
} from '../../../components/ui';
import type {
  CpSourceTrackingRecord,
  DocumentImportHistoryItem,
} from '../../../types/documentImport';
import type { TpAuditActionType, TpAuditEntry } from '../../../types/tp';
import type { ColumnDef } from '../../../types/ui';
import { formatNumberID } from '../../../utils/format';

export interface TpAuditAndHistorySectionProps {
  auditLogs: TpAuditEntry[];
  sourceTrackings: CpSourceTrackingRecord[];
  importHistory: DocumentImportHistoryItem[];
}

const PAGE_SIZE = 6;

export function TpAuditAndHistorySection({
  auditLogs,
  sourceTrackings,
  importHistory,
}: TpAuditAndHistorySectionProps) {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<'ALL' | TpAuditActionType>(
    'ALL'
  );
  const [page, setPage] = useState(1);
  const [selectedAudit, setSelectedAudit] = useState<TpAuditEntry | null>(null);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((entry) => {
      if (actionFilter !== 'ALL' && entry.actionType !== actionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.targetCode.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.actorName.toLowerCase().includes(q) ||
        entry.actionLabel.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, actionFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageLogs = filteredLogs.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const auditColumns: ColumnDef<TpAuditEntry>[] = [
    {
      key: 'time',
      header: 'Waktu & Aktor',
      render: (row) => (
        <div className="space-y-0.5 whitespace-nowrap">
          <p className="text-xs font-medium text-slate-900">
            {row.timestampLabel}
          </p>
          <p className="text-[11px] text-slate-500">
            {row.actorName} · {row.actorRole}
          </p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Jenis Perubahan',
      render: (row) => (
        <div className="space-y-1">
          <Badge variant="info">{row.actionLabel}</Badge>
          <p className="text-[11px] font-mono text-slate-500">
            {row.targetCode}
          </p>
        </div>
      ),
    },
    {
      key: 'summary',
      header: 'Ringkasan',
      render: (row) => (
        <p className="text-xs text-slate-700 max-w-[380px] leading-relaxed">
          {row.summary}
        </p>
      ),
    },
    {
      key: 'diff',
      header: 'Detail Diff',
      align: 'right',
      render: (row) => (
        <Button
          size="sm"
          variant="outline"
          className="px-2.5"
          onClick={() => setSelectedAudit(row)}
          leftIcon={<Eye className="w-3.5 h-3.5" />}
        >
          Lihat Diff ({row.changes.length})
        </Button>
      ),
    },
  ];

  const trackingColumns: ColumnDef<CpSourceTrackingRecord>[] = [
    {
      key: 'cpId',
      header: 'ID CP Master',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-900">
          {row.cpId}
        </span>
      ),
    },
    {
      key: 'doc',
      header: 'Dokumen Sumber & Regulasi',
      render: (row) => (
        <div className="space-y-0.5 max-w-[300px]">
          <p className="text-xs font-semibold text-slate-900 truncate">
            {row.documentName}
          </p>
          <p className="text-[11px] text-slate-500">
            No. {row.regulationNumber || '—'} ({row.regulationYear}) · Hal.{' '}
            {row.sourcePage}
          </p>
        </div>
      ),
    },
    {
      key: 'method',
      header: 'Metode & Versi',
      render: (row) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant="neutral">{row.extractionMethod}</Badge>
          <Badge variant="info">{row.curriculumVersion}</Badge>
        </div>
      ),
    },
    {
      key: 'imported',
      header: 'Waktu Impor',
      render: (row) => (
        <div className="text-xs text-slate-600 whitespace-nowrap">
          <p>{row.importedAt}</p>
          <p className="text-[11px] text-slate-400">oleh {row.importedBy}</p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Audit Perubahan TP */}
      <Card
        title={`Audit Perubahan Tujuan Pembelajaran (${formatNumberID(auditLogs.length)})`}
        description="Seluruh penambahan, generasi otomatis, revisi, persetujuan, duplikasi, pengarsipan, dan penghapusan TP tercatat dengan data sebelum dan sesudah."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <div className="md:col-span-2">
              <SearchInput
                value={search}
                onChange={(val) => {
                  setSearch(val);
                  setPage(1);
                }}
                placeholder="Cari kode TP, ringkasan perubahan, atau aktor..."
                ariaLabel="Cari audit perubahan TP"
              />
            </div>
            <Select
              aria-label="Filter jenis perubahan TP"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value as 'ALL' | TpAuditActionType);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Jenis Aksi' },
                { value: 'TAMBAH_TP_MANUAL', label: 'Penambahan TP Manual' },
                {
                  value: 'GENERATE_TP_OTOMATIS',
                  label: 'Simpan Hasil Generator TP',
                },
                { value: 'UBAH_TP', label: 'Perubahan TP' },
                { value: 'SETUJUI_TP', label: 'Persetujuan TP' },
                { value: 'DUPLIKASI_TP', label: 'Duplikasi TP' },
                { value: 'ARSIPKAN_TP', label: 'Pengarsipan TP' },
                { value: 'PULIHKAN_TP', label: 'Pemulihan TP' },
                { value: 'HAPUS_TP', label: 'Penghapusan TP' },
              ]}
            />
          </div>

          {filteredLogs.length === 0 ? (
            <EmptyState
              title="Belum ada log audit yang cocok"
              description="Ubah filter pencarian untuk melihat riwayat perubahan TP."
            />
          ) : (
            <>
              <DataTable
                columns={auditColumns}
                data={pageLogs}
                rowKey={(r) => r.id}
              />
              {totalPages > 1 && (
                <Pagination
                  page={safePage}
                  totalPages={totalPages}
                  totalItems={filteredLogs.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPage}
                />
              )}
            </>
          )}
        </div>
      </Card>

      {/* Source Tracking CP */}
      <Card
        title={`Jejak Sumber Dokumen CP / Source Tracking (${formatNumberID(sourceTrackings.length)})`}
        description="Setiap CP hasil impor menyimpan nama dokumen, nomor regulasi, nomor halaman sumber, versi, dan tanggal impor."
      >
        {sourceTrackings.length === 0 ? (
          <EmptyState
            title="Belum ada catatan Source Tracking CP"
            description="Impor CP yang telah disetujui pada tab Impor Dokumen & Ekstraksi CP untuk mencatat jejak sumber."
          />
        ) : (
          <DataTable
            columns={trackingColumns}
            data={sourceTrackings}
            rowKey={(r) => `${r.cpId}-${r.sourceDocumentId}-${r.importedAt}`}
          />
        )}
      </Card>

      {/* Riwayat Impor Dokumen */}
      <Card
        title={`Riwayat Impor Dokumen ke CpService (${formatNumberID(importHistory.length)})`}
        description="Log historis setiap sesi impor batch kandidat CP yang disetujui."
      >
        {importHistory.length === 0 ? (
          <EmptyState
            title="Belum ada riwayat impor dokumen"
            description="Riwayat impor akan tercatat otomatis setiap kali admin mengimpor kandidat CP disetujui."
          />
        ) : (
          <div className="space-y-2.5">
            {importHistory.map((item) => (
              <div
                key={item.id}
                className="rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <FileCheck2 className="w-3.5 h-3.5 text-emerald-700" />
                    {item.documentName}
                  </p>
                  <p className="text-slate-600">{item.summary}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="success">
                    {item.importedCount} CP diimpor
                  </Badge>
                  <span className="text-[11px] text-slate-500">
                    {item.timestampLabel} · {item.actorName}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Modal Detail Diff Sebelum & Sesudah */}
      <Modal
        open={Boolean(selectedAudit)}
        onClose={() => setSelectedAudit(null)}
        size="lg"
        title={
          selectedAudit
            ? `Detail Perubahan · ${selectedAudit.actionLabel}`
            : 'Detail Perubahan'
        }
        description={
          selectedAudit
            ? `${selectedAudit.targetCode} · ${selectedAudit.timestampLabel} · ${selectedAudit.actorName}`
            : undefined
        }
        footer={
          <Button variant="outline" onClick={() => setSelectedAudit(null)}>
            Tutup
          </Button>
        }
      >
        {selectedAudit && (
          <div className="space-y-3">
            <p className="text-xs text-slate-700">{selectedAudit.summary}</p>
            <div className="rounded-md border border-slate-200 overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Kolom</th>
                    <th className="px-3 py-2 font-semibold">Sebelum</th>
                    <th className="px-3 py-2 font-semibold">Sesudah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedAudit.changes.map((diff, idx) => (
                    <tr key={`${diff.field}-${idx}`}>
                      <td className="px-3 py-2 font-medium text-slate-800">
                        {diff.label}
                      </td>
                      <td className="px-3 py-2 text-slate-500 break-words">
                        {diff.before}
                      </td>
                      <td className="px-3 py-2 text-slate-900 font-medium break-words">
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
    </div>
  );
}
