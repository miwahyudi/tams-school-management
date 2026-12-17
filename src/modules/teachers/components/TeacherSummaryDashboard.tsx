import { StatCard } from '../../../components/shared/StatCard';
import { Card } from '../../../components/ui';
import { formatEmploymentStatusLabel } from '../../../services/teacher/teacherValidation';
import type {
  EmploymentStatus,
  TeacherSummaryStats,
} from '../../../types/teacher';
import { formatNumberID, formatPercent } from '../../../utils/format';

export interface TeacherSummaryDashboardProps {
  stats: TeacherSummaryStats;
  institutionName: string;
}

const EMPLOYMENT_ORDER: EmploymentStatus[] = [
  'PNS',
  'PPPK',
  'GTY',
  'GTT_HONORER',
];

export function TeacherSummaryDashboard({
  stats,
  institutionName,
}: TeacherSummaryDashboardProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Guru Terdaftar"
          value={formatNumberID(stats.totalRegistered)}
          unit={`/ ${formatNumberID(stats.institutionCapacityLimit)} kuota`}
          caption={`Utilisasi ${formatPercent(
            stats.totalRegistered,
            stats.institutionCapacityLimit
          )} pada ${institutionName}`}
        />
        <StatCard
          label="Guru Aktif"
          value={formatNumberID(stats.activeCount)}
          unit="pendidik"
          caption={`${formatPercent(
            stats.activeCount,
            Math.max(1, stats.totalRegistered)
          )} dari guru terdaftar`}
        />
        <StatCard
          label="Guru Nonaktif"
          value={formatNumberID(stats.inactiveCount)}
          unit="pendidik"
          caption="Cuti, tugas belajar, atau nonaktif sementara"
        />
        <StatCard
          label="Data Diarsipkan"
          value={formatNumberID(stats.archivedCount)}
          unit="arsip"
          caption="Tersimpan historis dan dapat dipulihkan"
        />
      </div>

      <Card
        title="Sebaran Guru Berdasarkan Status Kepegawaian"
        description="Ringkasan komposisi guru terdaftar (tidak termasuk data yang diarsipkan)."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {EMPLOYMENT_ORDER.map((statusKey) => {
            const count = stats.byEmploymentStatus[statusKey];
            const pct =
              stats.totalRegistered > 0
                ? Math.round((count / stats.totalRegistered) * 100)
                : 0;
            return (
              <div key={statusKey} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="text-xs font-medium text-slate-600">
                    {formatEmploymentStatusLabel(statusKey)}
                  </span>
                  <span className="text-sm font-semibold text-slate-900">
                    {formatNumberID(count)}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      ({pct}%)
                    </span>
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1E3A8A] transition-all duration-200"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
