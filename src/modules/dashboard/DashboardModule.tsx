import { ArrowRight, RefreshCw } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { StatCard } from '../../components/shared/StatCard';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  LoadingState,
} from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useInstitutionState } from '../../hooks/useInstitutionState';
import { useLearningGroupState } from '../../hooks/useLearningGroupState';
import { useStudentState } from '../../hooks/useStudentState';
import { useTeacherState } from '../../hooks/useTeacherState';
import { useToast } from '../../hooks/useToast';
import { foundationService } from '../../services/foundationService';
import { institutionService } from '../../services/institution/institutionService';
import { learningGroupService } from '../../services/learningGroup/learningGroupService';
import { studentService } from '../../services/student/studentService';
import { teacherService } from '../../services/teacher/teacherService';
import type { ActivityLogItem, MockUserProfile } from '../../types/domain';
import type { ModuleId } from '../../types/navigation';
import type { ColumnDef } from '../../types/ui';
import { formatNumberID, formatPercent } from '../../utils/format';

export interface DashboardModuleProps {
  currentProfile: MockUserProfile;
  onNavigate: (moduleId: ModuleId) => void;
}

export function DashboardModule({
  currentProfile,
  onNavigate,
}: DashboardModuleProps) {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const institutionState = useInstitutionState();
  useTeacherState();
  useStudentState();
  useLearningGroupState();

  const institution = institutionService.getShellSummary();
  const teacherStats = teacherService.getSummaryStats();
  const studentStats = studentService.getSummaryStats();
  const learningGroupStats = learningGroupService.getSummaryStats(
    institutionState.activeAcademicYearId
  );
  const reportCards = foundationService.getReportCards();
  const activities = foundationService.getRecentActivities();

  const activeStudents = studentStats.activeCount;
  const totalRegisteredStudents = studentStats.totalRegistered;
  const activeTeachers = teacherStats.activeCount;
  const totalRegisteredTeachers = teacherStats.totalRegistered;
  const finalizedReports = reportCards.filter(
    (r) => r.lockStatus === 'FINAL_SNAPSHOT'
  ).length;
  const accountUsagePct = Math.round(
    (institution.registeredAccounts / institution.accountCapacityLimit) * 100
  );

  const activityColumns: ColumnDef<ActivityLogItem>[] = [
    {
      key: 'timestamp',
      header: 'Waktu',
      widthClass: 'w-36',
      render: (row) => (
        <span className="text-xs font-mono text-slate-600 whitespace-nowrap">
          {row.timestamp}
        </span>
      ),
    },
    {
      key: 'module',
      header: 'Modul',
      widthClass: 'w-44',
      render: (row) => <Badge variant="info">{row.module}</Badge>,
    },
    {
      key: 'action',
      header: 'Aktivitas Simulasi',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-900">{row.action}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {row.actor} · {row.reference}
          </p>
        </div>
      ),
    },
  ];

  const quickShortcuts: Array<{
    id: ModuleId;
    title: string;
    detail: string;
    metric: string;
  }> = [
    {
      id: 'students',
      title: 'Data Peserta Didik',
      detail: 'Kelola buku induk, NISN nol di depan, dan status siswa.',
      metric: `${formatNumberID(totalRegisteredStudents)} terdaftar`,
    },
    {
      id: 'tp',
      title: 'Tujuan Pembelajaran (TP)',
      detail: 'Susun TP deterministik dari CP tanpa layanan AI runtime.',
      metric: '5 TP terdaftar',
    },
    {
      id: 'grade-processing',
      title: 'Pengolahan Nilai',
      detail: 'Rekap formatif & sumatif serta penguncian nilai semester.',
      metric: '3 terkunci',
    },
    {
      id: 'report-cards',
      title: 'Raport',
      detail: 'Pratinjau narasi deterministik 4 bagian & snapshot final.',
      metric: `${finalizedReports}/${reportCards.length} final`,
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText={`${institution.name} · Jenjang ${institution.level} · Peran aktif simulasi: ${currentProfile.roleLabel}`}
        title="Dashboard Operasional"
        description="Ikhtisar kesiapan fondasi aplikasi TAMS, kapasitas akun lembaga (D-49), dan pintasan menuju 14 modul administrasi pendidikan."
        viewMode={mode}
        onViewModeChange={setMode}
        primaryAction={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              simulateReload();
              addToast({
                variant: 'info',
                title: 'Ringkasan diperbarui',
                description: 'Data simulasi dashboard telah dimuat ulang.',
              });
            }}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Segarkan Ringkasan
          </Button>
        }
      />

      <Alert variant="info" title="Tahap Fondasi Aplikasi (Mock Data)">
        Seluruh metrik dan tabel pada ruang kerja ini menggunakan data simulasi lokal untuk pengembangan antarmuka. Autentikasi produksi, kontrol lintas instalasi (O-13), dan penyimpanan data akademik produksi belum diaktifkan.
      </Alert>

      {mode === 'loading' ? (
        <LoadingState variant="cards" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Akun Terdaftar (Kuota D-49)"
            value={`${institution.registeredAccounts} / ${institution.accountCapacityLimit}`}
            unit="akun"
            caption={`${accountUsagePct}% dari batas lembaga · ${institution.activeAccounts} akun aktif`}
          />
          <StatCard
            label="Pendidik Aktif"
            value={formatNumberID(activeTeachers)}
            unit={`dari ${totalRegisteredTeachers} terdaftar`}
            caption="Tersinkronisasi langsung dengan modul Data Guru"
          />
          <StatCard
            label="Peserta Didik Aktif"
            value={formatNumberID(activeStudents)}
            unit={`dari ${formatNumberID(totalRegisteredStudents)} terdaftar`}
            caption="Tersinkronisasi langsung dengan modul Data Peserta Didik"
          />
          <StatCard
            label="Rombongan Belajar"
            value={formatNumberID(learningGroupStats.activeGroups)}
            unit={`kelas aktif (${formatNumberID(learningGroupStats.totalEnrolledStudents)} siswa)`}
            caption={`TA ${institution.activeAcademicYear} · Semester ${institution.activeSemester}`}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card
          title="Pintasan Modul Operasional"
          description="Akses cepat ke area kerja inti kurikulum dan asesmen."
          className="lg:col-span-1"
        >
          <div className="divide-y divide-slate-200 -my-2">
            {quickShortcuts.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="w-full py-3 flex items-start justify-between gap-3 text-left group cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 group-hover:text-[#1E3A8A] transition-colors">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    {item.detail}
                  </p>
                  <p className="text-xs font-medium text-slate-600 mt-1 tabular-nums">
                    {item.metric}
                  </p>
                </div>
                <ArrowRight
                  className="w-4 h-4 text-slate-400 group-hover:text-[#1E3A8A] shrink-0 mt-1 transition-colors"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </Card>

        <Card
          title="Aktivitas Simulasi Terbaru"
          description="Log aktivitas tiruan untuk memverifikasi komponen DataTable dan hierarki informasi."
          noPadding
          className="lg:col-span-2"
        >
          <DataTable
            columns={activityColumns}
            data={activities}
            rowKey={(row) => row.id}
            viewMode={mode}
            onRetry={simulateReload}
            emptyTitle="Belum ada aktivitas tercatat"
            emptyDescription="Aktivitas simulasi akan muncul saat operasi pada modul dilakukan."
          />
        </Card>
      </div>

      <Card
        title="Ringkasan Kapasitas Instalasi Lembaga"
        description="Acuan arsitektur satu instalasi untuk satu lembaga sesuai TAMS Master Framework v2.4."
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
            <span>Utilisasi Kapasitas Akun Terkonfigurasi</span>
            <span className="font-semibold text-slate-900">
              {institution.registeredAccounts} dari {institution.accountCapacityLimit} akun (
              {formatPercent(
                institution.registeredAccounts,
                institution.accountCapacityLimit
              )}
              )
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-[#1E3A8A] rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, accountUsagePct)}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Batas default 100 akun per lembaga dan target 50 pengguna bersamaan (D-49) dipantau di tingkat lembaga tanpa mengaktifkan billing berbayar.
          </p>
        </div>
      </Card>
    </div>
  );
}
