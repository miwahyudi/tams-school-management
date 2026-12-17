import { Layers } from 'lucide-react';
import { StatCard } from '../../../components/shared/StatCard';
import { Badge, Card } from '../../../components/ui';
import type { CurriculumSummaryStats } from '../../../types/curriculum';
import type { InstitutionLevel } from '../../../types/domain';
import { formatNumberID } from '../../../utils/format';

export interface CurriculumSummaryDashboardProps {
  stats: CurriculumSummaryStats;
  lockedLevel: InstitutionLevel;
  institutionName: string;
}

export function CurriculumSummaryDashboard({
  stats,
  lockedLevel,
  institutionName,
}: CurriculumSummaryDashboardProps) {
  return (
    <section
      aria-label="Ringkasan dashboard kurikulum"
      className="space-y-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Kurikulum"
          value={formatNumberID(stats.totalCurriculums)}
          unit="kurikulum"
          caption={`${formatNumberID(stats.activeCurriculums)} aktif · ${formatNumberID(stats.inactiveCurriculums)} nonaktif (Jenjang ${lockedLevel})`}
        />
        <StatCard
          label="Kurikulum Aktif"
          value={formatNumberID(stats.activeCurriculums)}
          unit="berlaku"
          caption={
            stats.activeCurriculumName
              ? `Rujukan utama: ${stats.activeCurriculumName}`
              : 'Belum ada kurikulum berstatus aktif'
          }
        />
        <StatCard
          label="Kurikulum Arsip"
          value={formatNumberID(stats.archivedCurriculums)}
          unit="historis"
          caption="Struktur historis tetap terjaga untuk ketertelusuran"
        />
        <StatCard
          label="Mata Pelajaran Aktif"
          value={formatNumberID(stats.totalSubjects)}
          unit="mapel"
          caption={`${formatNumberID(stats.archivedSubjects)} arsip · ${formatNumberID(stats.totalStructureMappings)} pemetaan (${formatNumberID(stats.totalWeeklyJp)} JP/minggu)`}
        />
      </div>

      <Card
        title="Ringkasan Struktur Berdasarkan Fase & Tingkat"
        description={`Pemetaan struktur kurikulum rujukan (${stats.activeCurriculumName ?? 'Belum dipilih'}) pada ${institutionName} — terhubung dengan rombongan belajar aktif.`}
        action={
          <Badge variant="info">
            <Layers className="w-3 h-3 mr-1" aria-hidden="true" />
            Jenjang Terkunci: {lockedLevel}
          </Badge>
        }
        noPadding
      >
        {stats.byPhaseAndGrade.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-slate-500">
            Belum ada pemetaan struktur mata pelajaran untuk kurikulum rujukan
            saat ini. Tambahkan pemetaan melalui tab{' '}
            <strong>Struktur &amp; Pemetaan</strong>.
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-600 font-semibold">
                  <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                    Fase
                  </th>
                  <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                    Tingkat / Kelas
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 whitespace-nowrap text-right"
                  >
                    Jumlah Mapel
                  </th>
                  <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                    Komposisi Mapel
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 whitespace-nowrap text-right"
                  >
                    Total Alokasi
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 whitespace-nowrap text-right"
                  >
                    Rombel Aktif
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {stats.byPhaseAndGrade.map((row) => (
                  <tr
                    key={`${row.phase}-${row.gradeLevel}`}
                    className="hover:bg-slate-50/60"
                  >
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Badge variant="info">{row.phase}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      {row.gradeLevel}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatNumberID(row.subjectCount)} mapel
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="neutral">
                          Wajib: {formatNumberID(row.mandatoryCount)}
                        </Badge>
                        {row.electiveCount > 0 && (
                          <Badge variant="warning">
                            Pilihan: {formatNumberID(row.electiveCount)}
                          </Badge>
                        )}
                        {row.localContentCount > 0 && (
                          <Badge variant="success">
                            Mulok: {formatNumberID(row.localContentCount)}
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatNumberID(row.totalJp)} JP/minggu
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <Badge
                        variant={
                          row.activeRombelCount > 0 ? 'success' : 'neutral'
                        }
                      >
                        {formatNumberID(row.activeRombelCount)} rombel
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </section>
  );
}
