import { StatCard } from '../../../components/shared/StatCard';
import { Badge, Card } from '../../../components/ui';
import type { LearningGroupSummaryStats } from '../../../types/learningGroup';
import { formatNumberID, formatPercent } from '../../../utils/format';

export interface LearningGroupSummaryDashboardProps {
  stats: LearningGroupSummaryStats;
  academicYearLabel: string;
  institutionName: string;
}

export function LearningGroupSummaryDashboard({
  stats,
  academicYearLabel,
  institutionName,
}: LearningGroupSummaryDashboardProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Rombongan Belajar"
          value={formatNumberID(stats.totalGroups)}
          unit="rombel"
          caption={`${institutionName} · ${academicYearLabel} · ${formatNumberID(stats.archivedGroups)} arsip`}
        />
        <StatCard
          label="Rombongan Belajar Aktif"
          value={formatNumberID(stats.activeGroups)}
          unit="aktif"
          caption={`${formatNumberID(stats.inactiveGroups)} rombel nonaktif pada konteks tahun ajaran ini`}
        />
        <StatCard
          label="Peserta Didik Terdaftar"
          value={formatNumberID(stats.totalEnrolledStudents)}
          unit="anggota aktif"
          caption="Terpetakan pada rombongan belajar terdaftar"
        />
        <StatCard
          label="Utilisasi Kapasitas Kelas"
          value={`${stats.occupancyPercent}%`}
          unit={`${formatNumberID(stats.totalEnrolledStudents)} / ${formatNumberID(stats.totalCapacity)}`}
          caption={`Sisa ${formatNumberID(Math.max(0, stats.totalCapacity - stats.totalEnrolledStudents))} kursi tersedia`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card
          title="Distribusi Rombel Berdasarkan Tingkat"
          description="Jumlah rombongan belajar dan peserta didik aktif pada setiap tingkat kelas."
        >
          {stats.byGradeLevel.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada rombongan belajar terdaftar pada konteks tahun ajaran yang dipilih.
            </p>
          ) : (
            <div className="space-y-3">
              {stats.byGradeLevel.map((item) => {
                const pct =
                  stats.totalGroups > 0
                    ? Math.round((item.groupCount / stats.totalGroups) * 100)
                    : 0;
                return (
                  <div key={item.gradeLevel} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-slate-800">
                        {item.gradeLevel}
                      </span>
                      <span className="tabular-nums text-slate-700">
                        <strong className="text-slate-900">
                          {formatNumberID(item.groupCount)} rombel
                        </strong>{' '}
                        · {formatNumberID(item.studentCount)} /{' '}
                        {formatNumberID(item.capacity)} siswa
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
              })}
            </div>
          )}
        </Card>

        <Card
          title="Kapasitas & Jumlah Siswa per Rombel"
          description="Pemantauan okupansi masing-masing rombongan belajar agar kapasitas tidak terlampaui."
        >
          {stats.groupCapacitySummary.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada rombongan belajar yang ditampilkan pada konteks ini.
            </p>
          ) : (
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {stats.groupCapacitySummary.map((item) => {
                const isFull = item.memberCount >= item.maxCapacity;
                return (
                  <div key={item.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-slate-900 truncate">
                          {item.name}
                        </span>
                        <span className="text-slate-500 shrink-0">
                          TA {item.academicYearLabel}
                        </span>
                        {item.status === 'NONAKTIF' && (
                          <Badge variant="neutral">Nonaktif</Badge>
                        )}
                      </div>
                      <span className="tabular-nums font-medium text-slate-900 shrink-0">
                        {formatNumberID(item.memberCount)} /{' '}
                        {formatNumberID(item.maxCapacity)}{' '}
                        <span className="text-slate-500 font-normal">
                          ({formatPercent(item.memberCount, item.maxCapacity)})
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isFull
                            ? 'bg-rose-600'
                            : item.occupancyPercent >= 80
                              ? 'bg-amber-500'
                              : 'bg-emerald-600'
                        }`}
                        style={{
                          width: `${Math.min(100, item.occupancyPercent)}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
