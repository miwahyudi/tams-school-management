import { StatCard } from '../../../components/shared/StatCard';
import { Card } from '../../../components/ui';
import type { StudentStatus, StudentSummaryStats } from '../../../types/student';
import {
  formatNumberID,
  formatPercent,
  formatStudentStatusLabel,
} from '../../../utils/format';

export interface StudentSummaryDashboardProps {
  stats: StudentSummaryStats;
  institutionName: string;
  activeAcademicYear: string;
  activeSemester: string;
}

const STATUS_ROWS: Array<{ key: StudentStatus; barClass: string }> = [
  { key: 'AKTIF', barClass: 'bg-emerald-600' },
  { key: 'PINDAH_MASUK', barClass: 'bg-sky-600' },
  { key: 'PINDAH_KELUAR', barClass: 'bg-amber-500' },
  { key: 'LULUS', barClass: 'bg-slate-500' },
  { key: 'TIDAK_AKTIF', barClass: 'bg-rose-600' },
];

export function StudentSummaryDashboard({
  stats,
  institutionName,
  activeAcademicYear,
  activeSemester,
}: StudentSummaryDashboardProps) {
  const malePct = formatPercent(stats.byGender.L, stats.totalRegistered);
  const femalePct = formatPercent(stats.byGender.P, stats.totalRegistered);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Peserta Didik Terdaftar"
          value={formatNumberID(stats.totalRegistered)}
          unit="siswa"
          caption={`${institutionName} · TA ${activeAcademicYear} (${activeSemester}) · ${formatNumberID(stats.archivedCount)} arsip`}
        />
        <StatCard
          label="Peserta Didik Aktif"
          value={formatNumberID(stats.activeCount)}
          unit="aktif"
          caption={`${formatPercent(stats.activeCount, stats.totalRegistered)} terdaftar (${formatNumberID(stats.byStatus.AKTIF)} Aktif, ${formatNumberID(stats.byStatus.PINDAH_MASUK)} Pindah Masuk)`}
        />
        <StatCard
          label="Peserta Didik Nonaktif"
          value={formatNumberID(stats.inactiveCount)}
          unit="nonaktif"
          caption={`${formatNumberID(stats.byStatus.TIDAK_AKTIF)} Tidak Aktif · ${formatNumberID(stats.byStatus.PINDAH_KELUAR)} Pindah Keluar · ${formatNumberID(stats.byStatus.LULUS)} Lulus`}
        />
        <StatCard
          label="Komposisi Jenis Kelamin"
          value={`${formatNumberID(stats.byGender.L)} L / ${formatNumberID(stats.byGender.P)} P`}
          unit="siswa"
          caption={`Laki-laki ${malePct} · Perempuan ${femalePct}`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card
          title="Sebaran Berdasarkan Status Peserta Didik"
          description="Ringkasan status keaktifan peserta didik terdaftar (tidak termasuk data arsip)."
        >
          <div className="space-y-3">
            {STATUS_ROWS.map((item) => {
              const count = stats.byStatus[item.key];
              const pct =
                stats.totalRegistered > 0
                  ? Math.round((count / stats.totalRegistered) * 100)
                  : 0;
              return (
                <div key={item.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {formatStudentStatusLabel(item.key)}
                    </span>
                    <span className="tabular-nums text-slate-900 font-semibold">
                      {formatNumberID(count)}{' '}
                      <span className="font-normal text-slate-500">
                        ({pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${item.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card
          title="Sebaran Berdasarkan Tahun Masuk & Jenis Kelamin"
          description="Komposisi angkatan masuk serta rasio Laki-laki dan Perempuan pada data terdaftar."
        >
          <div className="space-y-4">
            <div className="space-y-2.5">
              {stats.byEntryYear.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Belum ada peserta didik terdaftar untuk dikelompokkan berdasarkan tahun masuk.
                </p>
              ) : (
                stats.byEntryYear.map((entry) => {
                  const pct =
                    stats.totalRegistered > 0
                      ? Math.round((entry.count / stats.totalRegistered) * 100)
                      : 0;
                  return (
                    <div key={entry.year} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">
                          Angkatan {entry.year}
                        </span>
                        <span className="tabular-nums text-slate-900 font-semibold">
                          {formatNumberID(entry.count)} siswa{' '}
                          <span className="font-normal text-slate-500">
                            ({pct}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#1E3A8A] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-slate-500">Laki-laki (L)</p>
                <p className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                  {formatNumberID(stats.byGender.L)}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({malePct})
                  </span>
                </p>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-slate-500">Perempuan (P)</p>
                <p className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                  {formatNumberID(stats.byGender.P)}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({femalePct})
                  </span>
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
