import { StatCard } from '../../../components/shared/StatCard';
import { Badge, Card } from '../../../components/ui';
import type { TpSummaryStats } from '../../../types/tp';
import { formatNumberID } from '../../../utils/format';

export interface TpSummaryDashboardProps {
  stats: TpSummaryStats;
  institutionName: string;
  documentCount: number;
  importedCpTrackingCount: number;
}

export function TpSummaryDashboard({
  stats,
  institutionName,
  documentCount,
  importedCpTrackingCount,
}: TpSummaryDashboardProps) {
  const pendingCount =
    stats.draftGeneratedTps + stats.needsReviewTps + stats.revisedTps;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total TP Aktif"
          value={formatNumberID(stats.totalTps)}
          unit="TP"
          caption={`${formatNumberID(stats.generatedCount)} generator · ${formatNumberID(stats.manualCount)} manual`}
        />
        <StatCard
          label="TP Disetujui (Siap ATP)"
          value={formatNumberID(stats.approvedTps)}
          unit="TP"
          caption="Terkunci sebagai referensi stabil modul ATP"
        />
        <StatCard
          label="Draf & Perlu Tinjauan"
          value={formatNumberID(pendingCount)}
          unit="TP"
          caption={`${formatNumberID(stats.needsReviewTps)} perlu tinjauan · ${formatNumberID(stats.draftGeneratedTps)} draf`}
        />
        <StatCard
          label="Arsip & Dokumen Sumber"
          value={formatNumberID(stats.archivedTps)}
          unit="Arsip"
          caption={`${formatNumberID(documentCount)} dokumen · ${formatNumberID(importedCpTrackingCount)} jejak CP`}
        />
      </div>

      {stats.bySubject.length > 0 && (
        <Card
          title="Distribusi TP per Mata Pelajaran"
          description={`Ringkasan ketersediaan Tujuan Pembelajaran aktif dan siap ATP pada ${institutionName}.`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {stats.bySubject.map((item) => (
              <div
                key={item.subjectId}
                className="rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {item.subjectName}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500">
                    {item.subjectCode}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Badge variant="neutral">
                    {formatNumberID(item.total)} TP
                  </Badge>
                  <Badge variant={item.approved > 0 ? 'success' : 'warning'}>
                    {formatNumberID(item.approved)} disetujui
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
