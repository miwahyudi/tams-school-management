import { useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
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
import type { AtpAuditActionType, AtpAuditEntry } from '../../../types/atp';
import type { ColumnDef } from '../../../types/ui';
import { formatNumberID } from '../../../utils/format';

export interface AtpAuditTrailSectionProps {
  auditLogs: AtpAuditEntry[];
}

const PAGE_SIZE = 8;

export function AtpAuditTrailSection({ auditLogs }: AtpAuditTrailSectionProps) {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<'ALL' | AtpAuditActionType>(
    'ALL'
  );
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AtpAuditEntry | null>(null);

  const filtered = useMemo(() => {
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

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageLogs = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const columns: ColumnDef<AtpAuditEntry>[] = [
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
      header: 'Aksi & Target ATP',
      render: (row) => (
        <div className="space-y-1">
          <Badge variant="info">{row.actionLabel}</Badge>
          <p className="text-[11px] font-mono text-slate-600">
            {row.targetCode}
          </p>
        </div>
      ),
    },
    {
      key: 'state',
      header: 'Sebelum → Sesudah',
      render: (row) => (
        <div className="text-xs space-y-0.5 max-w-[260px]">
          <p className="text-slate-500 truncate">Sebelum: {row.beforeSummary}</p>
          <p className="text-slate-800 font-medium truncate">
            Sesudah: {row.afterSummary}
          </p>
        </div>
      ),
    },
    {
      key: 'summary',
      header: 'Ringkasan',
      render: (row) => (
        <p className="text-xs text-slate-700 max-w-[320px] leading-relaxed">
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
          onClick={() => setSelected(row)}
          leftIcon={<Eye className="w-3.5 h-3.5" />}
        >
          Lihat ({row.changes.length})
        </Button>
      ),
    },
  ];

  return (
    <Card
      title={`Audit Perubahan ATP (${formatNumberID(auditLogs.length)})`}
      description="Seluruh pembuatan, perubahan identitas, pemilihan CP/TP, penyusunan alur, perubahan prasyarat, persetujuan, duplikasi, pengarsipan, dan penghapusan ATP tercatat lengkap."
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
              placeholder="Cari kode ATP, jenis aksi, ringkasan, atau aktor..."
              ariaLabel="Cari audit perubahan ATP"
            />
          </div>
          <Select
            aria-label="Filter jenis aksi audit ATP"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value as 'ALL' | AtpAuditActionType);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Semua Jenis Aksi' },
              { value: 'BUAT_ATP', label: 'Pembuatan ATP' },
              { value: 'UBAH_IDENTITAS_ATP', label: 'Perubahan Identitas' },
              { value: 'UBAH_CP_ATP', label: 'Perubahan CP Rujukan' },
              { value: 'SUSUN_ALUR_ATP', label: 'Penyusunan Alur & Tahapan' },
              {
                value: 'TERAPKAN_REKOMENDASI_ALUR',
                label: 'Penerapan Rekomendasi Lokal',
              },
              { value: 'UBAH_PRASYARAT_ATP', label: 'Perubahan Prasyarat TP' },
              { value: 'AJUKAN_TINJAUAN_ATP', label: 'Pengajuan Tinjauan' },
              { value: 'SETUJUI_ATP', label: 'Persetujuan ATP' },
              { value: 'REVISI_ATP', label: 'Penetapan Revisi' },
              { value: 'DUPLIKASI_ATP', label: 'Duplikasi ATP' },
              { value: 'ARSIPKAN_ATP', label: 'Pengarsipan ATP' },
              { value: 'PULIHKAN_ATP', label: 'Pemulihan ATP' },
              { value: 'HAPUS_ATP', label: 'Penghapusan ATP' },
            ]}
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Belum ada log audit yang cocok"
            description="Ubah filter pencarian untuk melihat riwayat perubahan dokumen ATP."
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={pageLogs}
              rowKey={(r) => r.id}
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

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        size="lg"
        title={
          selected
            ? `Detail Audit ATP · ${selected.actionLabel}`
            : 'Detail Audit ATP'
        }
        description={
          selected
            ? `${selected.targetCode} · ${selected.timestampLabel} · ${selected.actorName} (${selected.actorRole})`
            : undefined
        }
        footer={
          <Button variant="outline" onClick={() => setSelected(null)}>
            Tutup
          </Button>
        }
      >
        {selected && (
          <div className="space-y-3">
            <p className="text-xs text-slate-700 leading-relaxed">
              {selected.summary}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-[11px] text-slate-500">Status Sebelumnya</p>
                <p className="font-medium text-slate-800 mt-0.5">
                  {selected.beforeSummary}
                </p>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-[11px] text-slate-500">Status Sesudah</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {selected.afterSummary}
                </p>
              </div>
            </div>
            <div className="rounded-md border border-slate-200 overflow-x-auto">
              <table className="w-full min-w-[480px] text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Atribut</th>
                    <th className="px-3 py-2 font-semibold">Sebelum</th>
                    <th className="px-3 py-2 font-semibold">Sesudah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selected.changes.map((diff, idx) => (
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
    </Card>
  );
}
