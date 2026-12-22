import { useEffect, useState } from 'react';
import {
  ArrowRight,
  GitBranch,
  History,
  LayoutDashboard,
  ListChecks,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  CurriculumPipelineBar,
  type PipelineNavigationOptions,
} from '../../components/shared/CurriculumPipelineBar';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { Alert, Button, Modal } from '../../components/ui';
import { useAtpState } from '../../hooks/useAtpState';
import { useCpState } from '../../hooks/useCpState';
import { useCurriculumState } from '../../hooks/useCurriculumState';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useInstitutionState } from '../../hooks/useInstitutionState';
import { useToast } from '../../hooks/useToast';
import { useTpState } from '../../hooks/useTpState';
import { atpService } from '../../services/atp/atpService';
import { curriculumService } from '../../services/curriculum/curriculumService';
import { getPhasesForInstitutionLevel } from '../../services/curriculum/curriculumValidation';
import { institutionService } from '../../services/institution/institutionService';
import { tpService } from '../../services/tp/tpService';
import type { ResolvedAtpEntity } from '../../types/atp';
import type { MockUserProfile } from '../../types/domain';
import type { ModuleId } from '../../types/navigation';
import { cn } from '../../utils/cn';
import { formatNumberID } from '../../utils/format';
import { AtpAuditTrailSection } from './components/AtpAuditTrailSection';
import { AtpBuilderWizard } from './components/AtpBuilderWizard';
import { AtpDashboardSection } from './components/AtpDashboardSection';
import { AtpDetailModal } from './components/AtpDetailModal';
import { AtpManagementSection } from './components/AtpManagementSection';
import { AtpVersionCompareModal } from './components/AtpVersionCompareModal';

type AtpWorkspaceTab = 'dashboard' | 'manage' | 'builder' | 'audit';

export interface AtpModuleProps {
  currentProfile?: MockUserProfile;
  onNavigate: (moduleId: ModuleId, options?: PipelineNavigationOptions) => void;
  navIntent?: {
    tab?: string;
    documentId?: string;
    cpId?: string;
    nonce: number;
  } | null;
}

export function AtpModule({
  currentProfile,
  onNavigate,
  navIntent,
}: AtpModuleProps) {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  useInstitutionState();
  const curriculumState = useCurriculumState();
  useCpState();
  useTpState();
  const atpState = useAtpState();

  const institutionSummary = institutionService.getShellSummary();
  const lockedLevel = curriculumService.getLockedEducationLevel();
  const phases = getPhasesForInstitutionLevel(lockedLevel);

  const actor = {
    name: currentProfile?.name ?? institutionSummary.principalName ?? 'Koordinator Kurikulum',
    roleLabel: currentProfile?.roleLabel ?? 'Guru / Pengembang ATP',
  };

  const [activeTab, setActiveTab] = useState<AtpWorkspaceTab>(() =>
    navIntent?.tab === 'manage' ||
    navIntent?.tab === 'builder' ||
    navIntent?.tab === 'audit'
      ? navIntent.tab
      : 'dashboard'
  );

  useEffect(() => {
    if (
      navIntent?.tab === 'dashboard' ||
      navIntent?.tab === 'manage' ||
      navIntent?.tab === 'builder' ||
      navIntent?.tab === 'audit'
    ) {
      setActiveTab(navIntent.tab);
    }
  }, [navIntent]);

  const [editingAtpId, setEditingAtpId] = useState<string | null>(null);
  const [detailAtpId, setDetailAtpId] = useState<string | null>(null);
  const [versionAtpId, setVersionAtpId] = useState<string | null>(null);
  const [pendingArchiveTarget, setPendingArchiveTarget] =
    useState<ResolvedAtpEntity | null>(null);
  const [pendingDeleteTarget, setPendingDeleteTarget] =
    useState<ResolvedAtpEntity | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const resolvedAtps = atpService.getResolvedAtps();
  const activeAtps = resolvedAtps.filter((a) => !a.archived);
  const archivedAtps = resolvedAtps.filter((a) => a.archived);
  const stats = atpService.getSummaryStats();

  const approvedTpCount = tpService
    .getResolvedTps()
    .filter((tp) => !tp.archived && tp.status === 'APPROVED').length;

  const editingAtp = editingAtpId
    ? resolvedAtps.find((a) => a.id === editingAtpId) ?? null
    : null;
  const detailAtp = detailAtpId
    ? resolvedAtps.find((a) => a.id === detailAtpId) ?? null
    : null;
  const versionAtp = versionAtpId
    ? resolvedAtps.find((a) => a.id === versionAtpId) ?? null
    : null;

  const handleOpenCreate = () => {
    setEditingAtpId(null);
    setActiveTab('builder');
  };

  const handleOpenEdit = (atp: ResolvedAtpEntity) => {
    setDetailAtpId(null);
    setEditingAtpId(atp.id);
    setActiveTab('builder');
  };

  const handleDuplicate = (atp: ResolvedAtpEntity) => {
    const res = atpService.duplicateAtpAsDraft(atp.id, actor);
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok ? 'ATP digandakan sebagai Draf' : 'Gagal menggandakan ATP',
      description: res.message,
    });
    if (res.ok && res.atp) {
      setDetailAtpId(null);
      setEditingAtpId(res.atp.id);
      setActiveTab('builder');
    }
  };

  const handleConfirmArchiveOrRestore = () => {
    if (!pendingArchiveTarget) return;
    const res = pendingArchiveTarget.archived
      ? atpService.restoreAtp(pendingArchiveTarget.id, actor)
      : atpService.archiveAtp(pendingArchiveTarget.id, actor);

    addToast({
      variant: res.ok ? 'info' : 'warning',
      title: res.ok
        ? pendingArchiveTarget.archived
          ? 'ATP dipulihkan'
          : 'ATP diarsipkan'
        : 'Gagal mengubah status arsip',
      description: res.message,
    });
    setPendingArchiveTarget(null);
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteTarget) return;
    const res = atpService.deleteAtp(pendingDeleteTarget.id, actor);
    addToast({
      variant: res.ok ? 'info' : 'danger',
      title: res.ok ? 'ATP dihapus' : 'Penghapusan ATP diblokir',
      description: res.message,
    });
    if (res.ok) setPendingDeleteTarget(null);
  };

  const handleResetSeed = () => {
    atpService.resetToSeed();
    setResetModalOpen(false);
    setEditingAtpId(null);
    setDetailAtpId(null);
    setVersionAtpId(null);
    addToast({
      variant: 'info',
      title: 'Data ATP simulasi dipulihkan',
      description:
        'Dokumen ATP dikembalikan ke data awal tanpa mengubah Master CP atau Master TP.',
    });
  };

  const tabs: Array<{
    id: AtpWorkspaceTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard ATP', icon: LayoutDashboard },
    {
      id: 'manage',
      label: 'Daftar & Manajemen ATP',
      icon: ListChecks,
      count: activeAtps.length,
    },
    {
      id: 'builder',
      label: editingAtp ? `Builder (${editingAtp.code})` : 'Builder ATP 5-Tahap',
      icon: GitBranch,
    },
    {
      id: 'audit',
      label: 'Riwayat & Audit',
      icon: History,
      count: atpState.auditLogs.length,
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText={`Kurikulum & Pembelajaran · Jenjang ${lockedLevel} · ${institutionSummary.name}`}
        title="Alur Tujuan Pembelajaran (ATP)"
        description="Susun dokumen Alur Tujuan Pembelajaran berbasis Kurikulum, CP, dan Master TP berstatus Disetujui lengkap dengan tahapan, prasyarat asiklik, mesin progresi lokal, serta riwayat versi."
        viewMode={mode}
        onViewModeChange={setMode}
        primaryAction={
          <Button
            size="sm"
            onClick={handleOpenCreate}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            Buat ATP Baru
          </Button>
        }
        secondaryAction={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate('tp', { tab: 'manage' })}
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Modul Master TP
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setResetModalOpen(true)}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              Reset Simulasi
            </Button>
          </div>
        }
      />

      <CurriculumPipelineBar activeStage="atp" onNavigate={onNavigate} />

      {/* Navigasi Tab Workspace ATP */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer',
                active
                  ? 'border-[#1E3A8A] text-[#1E3A8A]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              )}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 tabular-nums">
                  {formatNumberID(tab.count)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'dashboard' && (
        <AtpDashboardSection
          stats={stats}
          institutionName={institutionSummary.name}
          approvedTpCount={approvedTpCount}
          onCreateNew={handleOpenCreate}
          onGoToList={() => setActiveTab('manage')}
          onGoToTp={() => onNavigate('tp', { tab: 'manage' })}
        />
      )}

      {activeTab === 'manage' && (
        <AtpManagementSection
          activeAtps={activeAtps}
          archivedAtps={archivedAtps}
          curriculums={curriculumState.curriculums}
          subjects={curriculumState.subjects}
          phases={phases}
          viewMode={mode}
          onRetry={simulateReload}
          onCreateNew={handleOpenCreate}
          onOpenDetail={(atp) => setDetailAtpId(atp.id)}
          onEditInBuilder={handleOpenEdit}
          onOpenVersions={(atp) => setVersionAtpId(atp.id)}
          onDuplicate={handleDuplicate}
          onArchiveOrRestore={(atp) => setPendingArchiveTarget(atp)}
          onDelete={(atp) => setPendingDeleteTarget(atp)}
        />
      )}

      {activeTab === 'builder' && (
        <AtpBuilderWizard
          key={editingAtp?.id ?? 'new-atp-builder'}
          editingAtp={editingAtp}
          curriculums={curriculumState.curriculums}
          subjects={curriculumState.subjects}
          structures={curriculumState.structures}
          phases={phases}
          lockedLevel={lockedLevel}
          actor={actor}
          onSaved={(savedId) => {
            setEditingAtpId(null);
            setActiveTab('manage');
            setDetailAtpId(savedId);
          }}
          onCancel={() => {
            setEditingAtpId(null);
            setActiveTab('manage');
          }}
          onNavigateToTp={() => onNavigate('tp', { tab: 'manage' })}
        />
      )}

      {activeTab === 'audit' && (
        <AtpAuditTrailSection auditLogs={atpState.auditLogs} />
      )}

      <AtpDetailModal
        open={Boolean(detailAtp)}
        atp={detailAtp}
        onClose={() => setDetailAtpId(null)}
        onEditInBuilder={handleOpenEdit}
        onOpenVersions={(atp) => {
          setDetailAtpId(null);
          setVersionAtpId(atp.id);
        }}
        onDuplicate={handleDuplicate}
      />

      <AtpVersionCompareModal
        open={Boolean(versionAtp)}
        atp={versionAtp}
        onClose={() => setVersionAtpId(null)}
      />

      {/* Modal Arsip / Pulihkan ATP */}
      <Modal
        open={Boolean(pendingArchiveTarget)}
        onClose={() => setPendingArchiveTarget(null)}
        title={
          pendingArchiveTarget?.archived
            ? 'Pulihkan ATP dari Arsip?'
            : 'Arsipkan Dokumen ATP?'
        }
        description={
          pendingArchiveTarget
            ? `${pendingArchiveTarget.code} — ${pendingArchiveTarget.title}`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPendingArchiveTarget(null)}
            >
              Batal
            </Button>
            <Button onClick={handleConfirmArchiveOrRestore}>
              {pendingArchiveTarget?.archived ? 'Ya, Pulihkan' : 'Ya, Arsipkan'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700 leading-relaxed">
          {pendingArchiveTarget?.archived
            ? 'Dokumen ATP akan dipulihkan ke daftar aktif dengan status Perlu Revisi untuk ditinjau sebelum digunakan kembali.'
            : 'Dokumen ATP akan dipindahkan ke Arsip. Riwayat versi serta snapshot CP dan TP historis tetap tersimpan utuh.'}
        </p>
      </Modal>

      {/* Modal Hapus Permanen ATP */}
      <Modal
        open={Boolean(pendingDeleteTarget)}
        onClose={() => setPendingDeleteTarget(null)}
        title="Hapus Permanen Dokumen ATP?"
        description={
          pendingDeleteTarget
            ? `${pendingDeleteTarget.code} — ${pendingDeleteTarget.title}`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPendingDeleteTarget(null)}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              disabled={(pendingDeleteTarget?.linkedRpmCount ?? 0) > 0}
              onClick={handleConfirmDelete}
            >
              Hapus Permanen
            </Button>
          </>
        }
      >
        {pendingDeleteTarget && pendingDeleteTarget.linkedRpmCount > 0 ? (
          <Alert variant="danger" title="Penghapusan Diblokir Referensi RPM">
            ATP {pendingDeleteTarget.code} sedang dirujuk oleh{' '}
            {pendingDeleteTarget.linkedRpmCount} modul RPM (
            {pendingDeleteTarget.linkedRpmCodes.join(', ')}). Gunakan aksi
            Arsipkan agar integritas referensi tetap terjaga.
          </Alert>
        ) : (
          <p className="text-sm text-slate-700 leading-relaxed">
            Dokumen ATP ini akan dihapus permanen. Data Master CP pada Modul CP
            dan Master TP pada Modul TP tidak akan ikut terhapus.
          </p>
        )}
      </Modal>

      {/* Modal Reset Simulasi */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Data Simulasi ATP?"
        description="Daftar dokumen ATP akan dikembalikan ke kondisi awal Sprint 8."
        footer={
          <>
            <Button variant="outline" onClick={() => setResetModalOpen(false)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleResetSeed}>
              Ya, Reset ATP
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700 leading-relaxed">
          Master Kurikulum, Master CP, dan Master TP tidak akan terpengaruh oleh
          tindakan ini.
        </p>
      </Modal>
    </div>
  );
}
