import { StatCard } from '../../../components/shared/StatCard';
import { Badge, Card } from '../../../components/ui';
import type { CpSummaryStats } from '../../../types/cp';
import { formatNumberID } from '../../../utils/format';

export interface CpSummaryDashboardProps {
  stats: CpSummaryStats;
  institutionName: string;
}

export function CpSummaryDashboard({
  stats,
  institutionName,
}: CpSummaryDashboardProps) {
  return (
    <section
      aria-label="Ringkasan dashboard Capaian Pembelajaran"
      className="space-y-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total CP Terdaftar"
          value={formatNumberID(stats.totalCps)}
          unit="CP"
          caption={`Tersebar pada ${formatNumberID(stats.bySubject.length)} mata pelajaran · ${institutionName}`}
        />
        <StatCard
          label="CP Aktif"
          value={formatNumberID(stats.activeCps)}
          unit="aktif"
          caption="Siap digunakan sebagai rujukan Tujuan Pembelajaran (TP)"
        />
        <StatCard
          label="CP Revisi / Nonaktif"
          value={formatNumberID(stats.revisionCps + stats.inactiveCps)}
          unit="CP"
          caption={`${formatNumberID(stats.revisionCps)} revisi · ${formatNumberID(stats.inactiveCps)} nonaktif/historis`}
        />
        <StatCard
          label="CP Arsip"
          value={formatNumberID(stats.archivedCps)}
          unit="arsip"
          caption="Tetap tersimpan untuk ketertelusuran kurikulum terdahulu"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card
          title="Distribusi per Fase"
          description="Jumlah CP non-arsip berdasarkan fase pembelajaran."
        >
          {stats.byPhase.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada data CP.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs tabular-nums">
              {stats.byPhase.map((item) => (
                <li
                  key={item.phase}
                  className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                >
                  <Badge variant="info">{item.phase}</Badge>
                  <div className="text-right">
                    <span className="font-semibold text-slate-900">
                      {formatNumberID(item.total)} CP
                    </span>
                    <span className="text-slate-500 ml-1.5">
                      ({formatNumberID(item.active)} aktif)
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Distribusi per Mata Pelajaran"
          description="Relasi berbasis ID mata pelajaran CurriculumService."
        >
          {stats.bySubject.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada data CP.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs tabular-nums">
              {stats.bySubject.slice(0, 6).map((item) => (
                <li
                  key={item.subjectId}
                  className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    <Badge variant="neutral">{item.subjectCode}</Badge>
                    <span className="text-slate-800 truncate">
                      {item.subjectName}
                    </span>
                  </div>
                  <span className="font-semibold text-slate-900 whitespace-nowrap shrink-0">
                    {formatNumberID(item.total)} CP
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Distribusi per Kurikulum"
          description="Mencakup kurikulum aktif dan riwayat kurikulum sebelumnya."
        >
          {stats.byCurriculum.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada data CP.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs tabular-nums">
              {stats.byCurriculum.map((item) => (
                <li
                  key={item.curriculumId}
                  className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    <Badge variant={item.archived ? 'neutral' : 'success'}>
                      {item.curriculumCode}
                    </Badge>
                    <span className="text-slate-700 truncate">
                      {item.archived ? 'Arsip Historis' : `${formatNumberID(item.active)} aktif`}
                    </span>
                  </div>
                  <span className="font-semibold text-slate-900 whitespace-nowrap shrink-0">
                    {formatNumberID(item.total)} CP
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </section>
  );
}
