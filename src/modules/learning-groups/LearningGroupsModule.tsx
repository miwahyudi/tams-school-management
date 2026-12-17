import { useMemo, useState } from 'react';
import { Calendar, Plus, RotateCcw } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { Alert, Button, Modal, Select } from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useInstitutionState } from '../../hooks/useInstitutionState';
import { useLearningGroupState } from '../../hooks/useLearningGroupState';
import { useStudentState } from '../../hooks/useStudentState';
import { useTeacherState } from '../../hooks/useTeacherState';
import { useToast } from '../../hooks/useToast';
import { institutionService } from '../../services/institution/institutionService';
import { learningGroupService } from '../../services/learningGroup/learningGroupService';
import {
  formatLearningGroupStatusLabel,
  getGradeLevelsForInstitutionLevel,
} from '../../services/learningGroup/learningGroupValidation';
import type { MockUserProfile } from '../../types/domain';
import type { ResolvedLearningGroup } from '../../types/learningGroup';
import { cn } from '../../utils/cn';
import { formatNumberID } from '../../utils/format';
import { LearningGroupAuditLog } from './components/LearningGroupAuditLog';
import { LearningGroupDetailModal } from './components/LearningGroupDetailModal';
import { LearningGroupFormModal } from './components/LearningGroupFormModal';
import { LearningGroupSummaryDashboard } from './components/LearningGroupSummaryDashboard';
import { LearningGroupTableSection } from './components/LearningGroupTableSection';
import { MembershipHistorySection } from './components/MembershipHistorySection';

type LearningGroupsTab = 'active' | 'archived' | 'history' | 'audit';

export interface LearningGroupsModuleProps {
  currentProfile: MockUserProfile;
}

export function LearningGroupsModule({
  currentProfile,
}: LearningGroupsModuleProps) {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const institutionState = useInstitutionState();
  useTeacherState();
  useStudentState();
  const learningGroupState = useLearningGroupState();

  const institutionSummary = institutionService.getShellSummary();
  const activeAcademicYearId = institutionState.activeAcademicYearId;

  const [selectedAcademicYearId, setSelectedAcademicYearId] =
    useState<string>(activeAcademicYearId);
  const [activeTab, setActiveTab] = useState<LearningGroupsTab>('active');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [detailGroupId, setDetailGroupId] = useState<string | null>(null);

  const [pendingStatusTarget, setPendingStatusTarget] =
    useState<ResolvedLearningGroup | null>(null);
  const [pendingArchiveTarget, setPendingArchiveTarget] =
    useState<ResolvedLearningGroup | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const actor = {
    name: currentProfile.name,
    roleLabel: currentProfile.roleLabel,
  };

  const gradeLevels = useMemo(
    () => getGradeLevelsForInstitutionLevel(institutionState.profile.level),
    [institutionState.profile.level]
  );

  const eligibleTeachers = learningGroupService.getEligibleHomeroomTeachers();
  const resolvedGroups = learningGroupService.getResolvedGroups(
    selectedAcademicYearId
  );

  const activeGroups = useMemo(
    () => resolvedGroups.filter((g) => !g.archived),
    [resolvedGroups]
  );
  const archivedGroups = useMemo(
    () => resolvedGroups.filter((g) => g.archived),
    [resolvedGroups]
  );

  const stats = learningGroupService.getSummaryStats(selectedAcademicYearId);
  const membershipHistory = learningGroupService.getMembershipHistory({
    academicYearId: selectedAcademicYearId,
  });

  const detailGroup = detailGroupId
    ? learningGroupService.getResolvedGroupById(detailGroupId)
    : null;
  const editingGroup = editingGroupId
    ? learningGroupService.getResolvedGroupById(editingGroupId)
    : null;

  const selectedYearMeta = institutionState.academicYears.find(
    (ay) => ay.id === selectedAcademicYearId
  );
  const selectedAcademicYearLabel =
    selectedAcademicYearId === 'ALL'
      ? 'Semua Tahun Ajaran'
      : `TA ${selectedYearMeta?.year ?? institutionSummary.activeAcademicYear}`;

  const defaultCreateAcademicYearId =
    selectedAcademicYearId === 'ALL'
      ? activeAcademicYearId
      : selectedAcademicYearId;

  const handleOpenCreate = () => {
    setEditingGroupId(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (group: ResolvedLearningGroup) => {
    setDetailGroupId(null);
    setEditingGroupId(group.id);
    setFormModalOpen(true);
  };

  const handleConfirmStatusToggle = () => {
    if (!pendingStatusTarget) return;
    const nextStatus =
      pendingStatusTarget.status === 'AKTIF' ? 'NONAKTIF' : 'AKTIF';
    const result = learningGroupService.setLearningGroupStatus(
      pendingStatusTarget.id,
      nextStatus,
      actor
    );
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Status rombongan belajar diperbarui',
        description: result.message,
      });
    } else {
      addToast({
        variant: 'warning',
        title: 'Gagal mengubah status rombel',
        description: result.message,
      });
    }
    setPendingStatusTarget(null);
  };

  const handleConfirmArchiveAction = () => {
    if (!pendingArchiveTarget) return;
    const result = pendingArchiveTarget.archived
      ? learningGroupService.restoreLearningGroup(
          pendingArchiveTarget.id,
          actor
        )
      : learningGroupService.archiveLearningGroup(
          pendingArchiveTarget.id,
          actor
        );

    if (result.ok) {
      addToast({
        variant: 'success',
        title: pendingArchiveTarget.archived
          ? 'Rombongan belajar dipulihkan'
          : 'Rombongan belajar diarsipkan',
        description: result.message,
      });
      if (
        !pendingArchiveTarget.archived &&
        detailGroupId === pendingArchiveTarget.id
      ) {
        setDetailGroupId(null);
      }
    } else {
      addToast({
        variant: 'warning',
        title: 'Operasi arsip gagal',
        description: result.message,
      });
    }
    setPendingArchiveTarget(null);
  };

  const handleReset = () => {
    learningGroupService.resetToSeed();
    setResetModalOpen(false);
    setDetailGroupId(null);
    setSelectedAcademicYearId(activeAcademicYearId);
    addToast({
      variant: 'info',
      title: 'Data rombongan belajar simulasi dikembalikan',
      description:
        'Struktur kelas, keanggotaan, riwayat, dan audit kembali ke data awal Sprint 4.',
    });
  };

  const tabs: Array<{ id: LearningGroupsTab; label: string }> = [
    {
      id: 'active',
      label: `Daftar Rombel (${formatNumberID(activeGroups.length)})`,
    },
    {
      id: 'archived',
      label: `Arsip Rombel (${formatNumberID(archivedGroups.length)})`,
    },
    {
      id: 'history',
      label: `Riwayat Keanggotaan (${formatNumberID(membershipHistory.length)})`,
    },
    {
      id: 'audit',
      label: `Audit Perubahan (${formatNumberID(learningGroupState.auditLogs.length)})`,
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText={`Master & Kelembagaan · ${institutionSummary.name} · ${selectedAcademicYearLabel} · Sprint 4 · Persistensi Mock Lokal`}
        title="Rombongan Belajar"
        description="Pengelolaan struktur kelas, penetapan wali kelas aktif, keanggotaan peserta didik per tahun ajaran, perpindahan kelas, riwayat keanggotaan, dan audit perubahan."
        viewMode={mode}
        onViewModeChange={setMode}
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
        primaryAction={
          <Button
            size="sm"
            onClick={handleOpenCreate}
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Tambah Rombel
          </Button>
        }
      />

      {/* Konteks Tahun Ajaran (terintegrasi dengan InstitutionService) */}
      <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5">
          <Calendar
            className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5 sm:mt-0"
            aria-hidden="true"
          />
          <div className="text-xs">
            <p className="font-semibold text-slate-900">
              Konteks Tahun Ajaran Rombongan Belajar
            </p>
            <p className="text-slate-500">
              Data tahun ajaran aktif dan historis bersumber dari Manajemen
              Lembaga. Ubah pilihan untuk menelusuri rombel tahun ajaran lama.
            </p>
          </div>
        </div>
        <div className="w-full sm:w-64 shrink-0">
          <Select
            aria-label="Pilih konteks tahun ajaran rombongan belajar"
            value={selectedAcademicYearId}
            onChange={(e) => setSelectedAcademicYearId(e.target.value)}
            options={[
              ...institutionState.academicYears.map((ay) => ({
                value: ay.id,
                label: `TA ${ay.year} (${ay.status === 'AKTIF' ? 'Aktif' : ay.status})`,
              })),
              { value: 'ALL', label: 'Semua Tahun Ajaran (Lintas Periode)' },
            ]}
          />
        </div>
      </div>

      <LearningGroupSummaryDashboard
        stats={stats}
        academicYearLabel={selectedAcademicYearLabel}
        institutionName={institutionSummary.name}
      />

      <div
        role="tablist"
        aria-label="Bagian modul Rombongan Belajar"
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

      {activeTab === 'active' && (
        <LearningGroupTableSection
          groups={activeGroups}
          gradeLevels={gradeLevels}
          viewMode={mode}
          onRetry={simulateReload}
          onOpenDetail={(g) => setDetailGroupId(g.id)}
          onEdit={handleOpenEdit}
          onToggleStatus={(g) => setPendingStatusTarget(g)}
          onArchiveOrRestore={(g) => setPendingArchiveTarget(g)}
        />
      )}

      {activeTab === 'archived' && (
        <LearningGroupTableSection
          groups={archivedGroups}
          gradeLevels={gradeLevels}
          archivedView
          viewMode={mode}
          onRetry={simulateReload}
          onOpenDetail={(g) => setDetailGroupId(g.id)}
          onEdit={handleOpenEdit}
          onToggleStatus={(g) => setPendingStatusTarget(g)}
          onArchiveOrRestore={(g) => setPendingArchiveTarget(g)}
        />
      )}

      {activeTab === 'history' && (
        <MembershipHistorySection
          history={membershipHistory}
          viewMode={mode}
          onRetry={simulateReload}
        />
      )}

      {activeTab === 'audit' && (
        <LearningGroupAuditLog
          logs={learningGroupState.auditLogs}
          viewMode={mode}
          onRetry={simulateReload}
        />
      )}

      {/* Detail & Member Management Modal */}
      <LearningGroupDetailModal
        group={detailGroup}
        actor={actor}
        onClose={() => setDetailGroupId(null)}
        onEdit={handleOpenEdit}
        onArchiveOrRestore={(g) => {
          setDetailGroupId(null);
          setPendingArchiveTarget(g);
        }}
      />

      {/* Add / Edit Rombel Form Modal + Confirmation Diff */}
      <LearningGroupFormModal
        open={formModalOpen}
        editingGroup={editingGroup}
        defaultAcademicYearId={defaultCreateAcademicYearId}
        academicYears={institutionState.academicYears}
        eligibleTeachers={eligibleTeachers}
        gradeLevels={gradeLevels}
        actor={actor}
        onClose={() => {
          setFormModalOpen(false);
          setEditingGroupId(null);
        }}
      />

      {/* Confirm Status Toggle Modal */}
      <Modal
        open={Boolean(pendingStatusTarget)}
        onClose={() => setPendingStatusTarget(null)}
        title="Konfirmasi Perubahan Status Rombongan Belajar"
        description="Perubahan status akan dicatat pada Audit Perubahan."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPendingStatusTarget(null)}
            >
              Batal
            </Button>
            <Button onClick={handleConfirmStatusToggle}>
              Ya, Ubah Status
            </Button>
          </>
        }
      >
        {pendingStatusTarget && (
          <Alert
            variant={
              pendingStatusTarget.status === 'AKTIF' ? 'warning' : 'info'
            }
            title={`${pendingStatusTarget.name} (TA ${pendingStatusTarget.academicYearLabel})`}
          >
            Status rombongan belajar akan diubah dari{' '}
            <strong>
              {formatLearningGroupStatusLabel(pendingStatusTarget.status)}
            </strong>{' '}
            menjadi{' '}
            <strong>
              {pendingStatusTarget.status === 'AKTIF' ? 'Nonaktif' : 'Aktif'}
            </strong>
            .
          </Alert>
        )}
      </Modal>

      {/* Confirm Archive / Restore Modal */}
      <Modal
        open={Boolean(pendingArchiveTarget)}
        onClose={() => setPendingArchiveTarget(null)}
        title={
          pendingArchiveTarget?.archived
            ? 'Konfirmasi Pemulihan Rombongan Belajar'
            : 'Konfirmasi Pengarsipan Rombongan Belajar'
        }
        description={
          pendingArchiveTarget?.archived
            ? 'Rombongan belajar akan dikembalikan ke daftar aktif.'
            : 'Rombongan belajar dipindahkan ke tab Arsip Rombel tanpa menghapus riwayat keanggotaan peserta didik.'
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPendingArchiveTarget(null)}
            >
              Batal
            </Button>
            <Button
              variant={pendingArchiveTarget?.archived ? 'primary' : 'danger'}
              onClick={handleConfirmArchiveAction}
            >
              {pendingArchiveTarget?.archived
                ? 'Ya, Pulihkan Rombel'
                : 'Ya, Arsipkan Rombel'}
            </Button>
          </>
        }
      >
        {pendingArchiveTarget && (
          <p className="text-sm text-slate-700 leading-relaxed">
            {pendingArchiveTarget.archived ? (
              <>
                Pulihkan rombongan belajar{' '}
                <strong>{pendingArchiveTarget.name}</strong> (TA{' '}
                {pendingArchiveTarget.academicYearLabel}) kembali ke daftar
                rombel aktif?
              </>
            ) : (
              <>
                Arsipkan rombongan belajar{' '}
                <strong>{pendingArchiveTarget.name}</strong> (TA{' '}
                {pendingArchiveTarget.academicYearLabel})? Seluruh catatan
                riwayat keanggotaan dan audit tetap tersimpan utuh.
              </>
            )}
          </p>
        )}
      </Modal>

      {/* Confirm Reset Simulation */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Data Rombongan Belajar Simulasi?"
        description="Seluruh perubahan rombongan belajar, anggota kelas, riwayat keanggotaan, dan audit lokal akan dikembalikan ke data awal."
        footer={
          <>
            <Button variant="outline" onClick={() => setResetModalOpen(false)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleReset}>
              Ya, Reset Data
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700 leading-relaxed">
          Gunakan fitur ini untuk mengulang pengujian modul Rombongan Belajar
          dari data awal Sprint 4.
        </p>
      </Modal>
    </div>
  );
}
