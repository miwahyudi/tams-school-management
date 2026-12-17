import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { StatCard } from '../../components/shared/StatCard';
import { Button, Modal } from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useInstitutionState } from '../../hooks/useInstitutionState';
import { useToast } from '../../hooks/useToast';
import { institutionService } from '../../services/institution/institutionService';
import type { MockUserProfile } from '../../types/domain';
import { cn } from '../../utils/cn';
import { formatNumberID } from '../../utils/format';
import { AcademicPeriodManager } from './components/AcademicPeriodManager';
import { InstitutionAuditLog } from './components/InstitutionAuditLog';
import { InstitutionProfileForm } from './components/InstitutionProfileForm';

type InstitutionTab = 'profile' | 'periods' | 'audit';

export interface InstitutionModuleProps {
  currentProfile: MockUserProfile;
}

export function InstitutionModule({ currentProfile }: InstitutionModuleProps) {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const state = useInstitutionState();
  const [activeTab, setActiveTab] = useState<InstitutionTab>('profile');
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const activeYear =
    state.academicYears.find((ay) => ay.id === state.activeAcademicYearId) ??
    state.academicYears[0];

  const actor = {
    name: currentProfile.name,
    roleLabel: currentProfile.roleLabel,
  };

  const handleResetPersistence = () => {
    institutionService.resetToSeed();
    setResetModalOpen(false);
    addToast({
      variant: 'info',
      title: 'Data simulasi dikembalikan',
      description:
        'Profil lembaga, tahun ajaran, semester, dan log audit dikembalikan ke data awal.',
    });
  };

  const tabs: Array<{ id: InstitutionTab; label: string }> = [
    { id: 'profile', label: 'Profil & Kepala Sekolah' },
    { id: 'periods', label: 'Tahun Ajaran & Semester' },
    {
      id: 'audit',
      label: `Audit Perubahan (${formatNumberID(state.auditLogs.length)})`,
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText={`Master & Kelembagaan · Sprint 1 · Persistensi Mock Lokal`}
        title="Manajemen Lembaga"
        description="Pengelolaan identitas satuan pendidikan, identitas kepala sekolah, tahun ajaran dan semester aktif, serta audit riwayat perubahan."
        viewMode={activeTab === 'profile' ? undefined : mode}
        onViewModeChange={activeTab === 'profile' ? undefined : setMode}
        secondaryAction={
          <Button
            variant="outline"
            size="sm"
            onClick={() => setResetModalOpen(true)}
            leftIcon={<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Reset Simulasi
          </Button>
        }
      />

      {/* Institutional Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Jenjang Instalasi (Terkunci)"
          value={state.profile.level}
          unit={state.profile.schoolStatus === 'NEGERI' ? 'Negeri' : 'Swasta'}
          caption={`NPSN ${state.profile.npsn} · ${state.profile.regencyCity}`}
        />
        <StatCard
          label="Periode Akademik Aktif"
          value={activeYear?.year ?? '—'}
          unit={`Semester ${state.activeSemester}`}
          caption={`${state.academicYears.length} tahun ajaran tercatat`}
        />
        <StatCard
          label="Kepala Sekolah"
          value={state.principal.name}
          caption={
            state.principal.nip
              ? `NIP ${state.principal.nip}`
              : 'NIP belum dicantumkan (opsional)'
          }
          className="[&_.text-2xl]:text-base [&_.text-2xl]:leading-snug"
        />
        <StatCard
          label="Rekam Audit Perubahan"
          value={formatNumberID(state.auditLogs.length)}
          unit="catatan"
          caption="Tersimpan persisten di penyimpanan lokal"
        />
      </div>

      {/* Section Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Bagian modul Manajemen Lembaga"
        className="inline-flex items-center gap-1 p-1 rounded-md bg-slate-100 border border-slate-200 max-w-full overflow-x-auto"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'px-3.5 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0',
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'profile' && (
        <InstitutionProfileForm
          profile={state.profile}
          principal={state.principal}
          actor={actor}
        />
      )}

      {activeTab === 'periods' && (
        <AcademicPeriodManager
          academicYears={state.academicYears}
          semesters={state.semesters}
          activeAcademicYearId={state.activeAcademicYearId}
          activeSemester={state.activeSemester}
          actor={actor}
          viewMode={mode}
          onRetry={simulateReload}
        />
      )}

      {activeTab === 'audit' && (
        <InstitutionAuditLog
          logs={state.auditLogs}
          viewMode={mode}
          onRetry={simulateReload}
        />
      )}

      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Data Simulasi Manajemen Lembaga?"
        description="Seluruh perubahan profil, tahun ajaran baru, semester aktif, dan riwayat audit di penyimpanan lokal akan dikembalikan ke kondisi awal."
        footer={
          <>
            <Button variant="outline" onClick={() => setResetModalOpen(false)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleResetPersistence}>
              Ya, Reset Data
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700 leading-relaxed">
          Gunakan fitur ini hanya untuk mengulang pengujian simulasi Sprint 1 dari kondisi awal.
        </p>
      </Modal>
    </div>
  );
}
