import { ArrowRight, FilePlus2, GitBranch } from 'lucide-react';
import { StatCard } from '../../../components/shared/StatCard';
import { Badge, Button, Card } from '../../../components/ui';
import type { AtpSummaryStats } from '../../../types/atp';
import { formatNumberID } from '../../../utils/format';

export interface AtpDashboardSectionProps {
  stats: AtpSummaryStats;
  institutionName: string;
  approvedTpCount: number;
  onCreateNew: () => void;
  onGoToList: () => void;
  onGoToTp: () => void;
}

export function AtpDashboardSection({
  stats,
  institutionName,
  approvedTpCount,
  onCreateNew,
  onGoToList,
  onGoToTp,
}: AtpDashboardSectionProps) {
  return (
    <div className="space-y-5">
      {/* KPI Utama ATP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total ATP Aktif"
          value={formatNumberID(stats.totalAtps)}
          unit="dokumen"
          caption={`Mencakup ${formatNumberID(stats.totalItems)} TP tersusun pada ${institutionName}.`}
        />
        <StatCard
          label="Draf & Dalam Proses"
          value={formatNumberID(stats.draftCount)}
          unit="draf"
          caption={`Tinjauan: ${formatNumberID(stats.inReviewCount)} · Perlu Revisi: ${formatNumberID(stats.revisedCount)}.`}
        />
        <StatCard
          label="ATP Disetujui"
          value={formatNumberID(stats.approvedCount)}
          unit="dokumen"
          caption="Siap dirujuk oleh modul perencanaan pembelajaran berikutnya (RPM)."
        />
        <StatCard
          label="ATP Diarsipkan"
          value={formatNumberID(stats.archivedCount)}
          unit="arsip"
          caption={`Riwayat versi & snapshot CP/TP historis tetap terjaga.`}
        />
      </div>

      {/* Akses Cepat Penyusunan ATP */}
      <div className="rounded-lg border border-slate-200 bg-white px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
            Penyusunan Alur Tujuan Pembelajaran Terstruktur
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            Saat ini tersedia{' '}
            <strong className="tabular-nums">
              {formatNumberID(approvedTpCount)} TP berstatus Disetujui (APPROVED)
            </strong>{' '}
            di Modul TP yang dapat dipilih ke dalam builder ATP 5-tahap beserta
            pemetaan prasyarat dan mesin progresi lokal (0-token AI).
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={onGoToTp}
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Tinjau Master TP
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onGoToList}
          >
            Lihat Daftar ATP
          </Button>
          <Button
            size="sm"
            onClick={onCreateNew}
            leftIcon={<FilePlus2 className="w-3.5 h-3.5" />}
          >
            Buat ATP Baru
          </Button>
        </div>
      </div>

      {/* Distribusi Multi-Dimensi */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card
          title="Sebaran ATP per Kurikulum"
          description="Rekap jumlah ATP aktif dan disetujui berdasarkan kurikulum rujukan."
        >
          {stats.byCurriculum.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada data ATP aktif.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.byCurriculum.map((item) => (
                <div
                  key={item.key}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">
                      {item.code}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <Badge variant="neutral">{item.total} ATP</Badge>
                    <Badge variant="success">{item.approved} disetujui</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Sebaran ATP per Mata Pelajaran"
          description="Cakupan dokumen ATP lintas mata pelajaran pada satuan pendidikan."
        >
          {stats.bySubject.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada data ATP aktif.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.bySubject.map((item) => (
                <div
                  key={item.key}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">
                      {item.code}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <Badge variant="neutral">{item.total} ATP</Badge>
                    <Badge variant="success">{item.approved} disetujui</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Sebaran ATP per Fase Pembelajaran"
          description="Kesesuaian dokumen ATP terhadap fase pada jenjang instalasi."
        >
          {stats.byPhase.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada data ATP aktif.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.byPhase.map((item) => (
                <div
                  key={item.key}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <span className="font-semibold text-slate-900">
                    {item.label}
                  </span>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <Badge variant="neutral">{item.total} ATP</Badge>
                    <Badge variant="success">{item.approved} disetujui</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Rekap Status Siklus Hidup ATP"
          description="Distribusi dokumen ATP menurut tahapan validasi dan pengarsipan."
        >
          <div className="divide-y divide-slate-100">
            {stats.byStatus.map((row) => (
              <div
                key={row.status}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <span className="font-medium text-slate-800">{row.label}</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatNumberID(row.total)} dokumen
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
