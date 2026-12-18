import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Plus,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  CurriculumPipelineBar,
  type PipelineNavigationOptions,
} from '../../components/shared/CurriculumPipelineBar';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { Alert, Badge, Button, Modal } from '../../components/ui';
import { useCpState } from '../../hooks/useCpState';
import { useCurriculumState } from '../../hooks/useCurriculumState';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useDocumentImportState } from '../../hooks/useDocumentImportState';
import { useInstitutionState } from '../../hooks/useInstitutionState';
import { useToast } from '../../hooks/useToast';
import { cpService } from '../../services/cp/cpService';
import { curriculumService } from '../../services/curriculum/curriculumService';
import { getPhasesForInstitutionLevel } from '../../services/curriculum/curriculumValidation';
import { institutionService } from '../../services/institution/institutionService';
import type { ResolvedCpEntity } from '../../types/cp';
import type { MockUserProfile } from '../../types/domain';
import type { ModuleId } from '../../types/navigation';
import { cn } from '../../utils/cn';
import { formatNumberID } from '../../utils/format';
import { CpAuditLog } from './components/CpAuditLog';
import { CpDetailModal } from './components/CpDetailModal';
import { CpFormModal, type CpFormMode } from './components/CpFormModal';
import { CpSummaryDashboard } from './components/CpSummaryDashboard';
import { CpTableSection } from './components/CpTableSection';
import { CpValidationApprovalSection } from './components/CpValidationApprovalSection';
import { CpVersionHistorySection } from './components/CpVersionHistorySection';

type CpTab = 'validation' | 'active' | 'versions' | 'archived' | 'audit';

export interface CpModuleProps {
  currentProfile: MockUserProfile;
  onNavigate: (moduleId: ModuleId, options?: PipelineNavigationOptions) => void;
  navIntent?: {
    tab?: string;
    documentId?: string;
    cpId?: string;
    nonce: number;
  } | null;
}

export function CpModule({
  currentProfile,
  onNavigate,
  navIntent,
}: CpModuleProps) {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  useInstitutionState();
  const curriculumState = useCurriculumState();
  const cpState = useCpState();
  const docState = useDocumentImportState();

  const institutionSummary = institutionService.getShellSummary();
  const lockedLevel = curriculumService.getLockedEducationLevel();
  const activeCurriculum = curriculumService.getActiveCurriculum();
  const phases = getPhasesForInstitutionLevel(lockedLevel);

  const [activeTab, setActiveTab] = useState<CpTab>(() =>
    navIntent?.tab === 'validation' ? 'validation' : 'active'
  );

  useEffect(() => {
    if (
      navIntent?.tab === 'validation' ||
      navIntent?.tab === 'active' ||
      navIntent?.tab === 'versions' ||
      navIntent?.tab === 'archived' ||
      navIntent?.tab === 'audit'
    ) {
      setActiveTab(navIntent.tab);
    }
  }, [navIntent]);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<CpFormMode>('create');
  const [editingCpId, setEditingCpId] = useState<string | null>(null);
  const [detailCpId, setDetailCpId] = useState<string | null>(null);
  const [pendingArchiveTarget, setPendingArchiveTarget] =
    useState<ResolvedCpEntity | null>(null);
  const [pendingDeleteTarget, setPendingDeleteTarget] =
    useState<ResolvedCpEntity | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const actor = {
    name: currentProfile.name,
    roleLabel: currentProfile.roleLabel,
  };

  const resolvedCps = cpService.getResolvedCps();
  const nonArchivedCps = resolvedCps.filter((cp) => !cp.archived);
  const archivedCps = resolvedCps.filter((cp) => cp.archived);
  const stats = cpService.getSummaryStats();

  const editingCp = editingCpId
    ? resolvedCps.find((cp) => cp.id === editingCpId) ?? null
    : null;
  const detailCp = detailCpId
    ? resolvedCps.find((cp) => cp.id === detailCpId) ?? null
    : null;

  const defaultCurriculumId =
    activeCurriculum?.id ??
    curriculumState.curriculums.find((c) => !c.archived)?.id ??
    '';

  const handleOpenCreate = () => {
    setEditingCpId(null);
    setFormMode('create');
    setFormOpen(true);
  };

  const handleOpenEdit = (cp: ResolvedCpEntity) => {
    setDetailCpId(null);
    setEditingCpId(cp.id);
    setFormMode('edit');
    setFormOpen(true);
  };

  const handleOpenNewVersion = (cp: ResolvedCpEntity) => {
    setDetailCpId(null);
    setEditingCpId(cp.id);
    setFormMode('new-version');
    setFormOpen(true);
  };

  const handleConfirmArchiveAction = () => {
    if (!pendingArchiveTarget) return;
    const result = pendingArchiveTarget.archived
      ? cpService.restoreCp(pendingArchiveTarget.id, actor)
      : cpService.archiveCp(pendingArchiveTarget.id, actor);

    if (result.ok) {
      addToast({
        variant: 'success',
        title: pendingArchiveTarget.archived
          ? 'CP berhasil dipulihkan'
          : 'CP berhasil diarsipkan',
        description: result.message,
      });
      if (
        !pendingArchiveTarget.archived &&
        detailCpId === pendingArchiveTarget.id
      ) {
        setDetailCpId(null);
      }
    } else {
      addToast({
        variant: 'warning',
        title: 'Operasi arsip CP gagal',
        description: result.message,
      });
    }
    setPendingArchiveTarget(null);
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteTarget) return;
    const result = cpService.deleteCp(pendingDeleteTarget.id, actor);
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'CP berhasil dihapus',
        description: result.message,
      });
      if (detailCpId === pendingDeleteTarget.id) {
        setDetailCpId(null);
      }
    } else {
      addToast({
        variant: 'danger',
        title: 'Penghapusan CP ditolak',
        description: result.message,
      });
    }
    setPendingDeleteTarget(null);
  };

  const handleReset = () => {
    cpService.resetToSeed();
    setResetModalOpen(false);
    setDetailCpId(null);
    setEditingCpId(null);
    addToast({
      variant: 'info',
      title: 'Data CP simulasi dikembalikan',
      description:
        'Daftar CP, riwayat versi, arsip, dan audit perubahan kembali ke data awal Sprint 6.',
    });
  };

  const multiVersionAndHistoricalCount = resolvedCps.filter(
    (cp) =>
      cp.versionHistory.length > 0 ||
      cp.archived ||
      cp.curriculumArchived ||
      cp.curriculumStatus !== 'AKTIF'
  ).length;

  const pendingValidationCount = docState.candidates.filter(
    (c) =>
      c.extractionStatus === 'NEEDS_MAPPING' ||
      c.extractionStatus === 'PENDING_REVIEW' ||
      c.extractionStatus === 'VALIDATED' ||
      c.extractionStatus === 'APPROVED'
  ).length;

  const tabs: Array<{ id: CpTab; label: string }> = [
    {
      id: 'validation',
      label: `Validasi & Persetujuan (${formatNumberID(pendingValidationCount)})`,
    },
    {
      id: 'active',
      label: `Master CP (${formatNumberID(nonArchivedCps.length)})`,
    },
    {
      id: 'versions',
      label: `Riwayat Versi & Historis (${formatNumberID(multiVersionAndHistoricalCount)})`,
    },
    {
      id: 'archived',
      label: `Arsip CP (${formatNumberID(archivedCps.length)})`,
    },
    {
      id: 'audit',
      label: `Audit Perubahan (${formatNumberID(cpState.auditLogs.length)})`,
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText={`Kurikulum & Pembelajaran · ${institutionSummary.name} · Jenjang ${lockedLevel} · Sprint 6 · Persistensi Mock Lokal`}
        title="Capaian Pembelajaran (CP)"
        description="Validasi & Persetujuan kandidat CP hasil ekstraksi dokumen resmi menuju Master CP berbasis relasi Kurikulum & Mata Pelajaran, manajemen multi-versi, perlindungan referensi TP, dan audit perubahan."
        viewMode={mode}
        onViewModeChange={setMode}
        secondaryAction={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveTab('validation')}
              leftIcon={<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Validasi & Persetujuan ({formatNumberID(pendingValidationCount)})
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate('tp', { tab: 'generator' })}
              rightIcon={<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Lanjut ke Modul TP
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setResetModalOpen(true)}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Reset Simulasi
            </Button>
          </div>
        }
        primaryAction={
          <Button
            size="sm"
            onClick={handleOpenCreate}
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Tambah Master CP
          </Button>
        }
      />

      <CurriculumPipelineBar activeStage="cp" onNavigate={onNavigate} />

      {/* Bar Integrasi CurriculumService & Kontrak Referensi TP */}
      <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5">
          <BookOpenCheck
            className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5 sm:mt-0"
            aria-hidden="true"
          />
          <div className="text-xs">
            <p className="font-semibold text-slate-900">
              Terintegrasi dengan Modul Kurikulum & Modul TP (Automatic TP
              Generator)
            </p>
            <p className="text-slate-500">
              Kandidat CP dari ekstraksi dokumen resmi divalidasi dan disetujui
              di sini untuk masuk ke Master CP, lalu digunakan langsung oleh
              Modul TP sebagai sumber penyusunan Tujuan Pembelajaran.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <Badge variant="info">Jenjang: {lockedLevel}</Badge>
          {activeCurriculum && (
            <Badge variant="success">
              Kurikulum Aktif: {activeCurriculum.code}
            </Badge>
          )}
        </div>
      </div>

      <CpSummaryDashboard
        stats={stats}
        institutionName={institutionSummary.name}
      />

      <div
        role="tablist"
        aria-label="Bagian modul Capaian Pembelajaran"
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

      {activeTab === 'validation' && (
        <CpValidationApprovalSection
          docState={docState}
          curriculums={curriculumState.curriculums}
          subjects={curriculumState.subjects}
          phases={phases}
          lockedLevel={lockedLevel}
          actor={actor}
          initialDocumentId={navIntent?.documentId}
          onOpenMasterCp={() => setActiveTab('active')}
          onBackToCurriculumDocs={(documentId) =>
            onNavigate('curriculum', { tab: 'documents', documentId })
          }
          onProceedToTpGenerator={(cpId) =>
            onNavigate('tp', { tab: 'generator', cpId })
          }
        />
      )}

      {activeTab === 'active' && (
        <CpTableSection
          cps={nonArchivedCps}
          curriculums={curriculumState.curriculums}
          subjects={curriculumState.subjects}
          phases={phases}
          viewMode={mode}
          onRetry={simulateReload}
          onOpenDetail={(cp) => setDetailCpId(cp.id)}
          onEdit={handleOpenEdit}
          onNewVersion={handleOpenNewVersion}
          onArchiveOrRestore={(cp) => setPendingArchiveTarget(cp)}
          onDelete={(cp) => setPendingDeleteTarget(cp)}
        />
      )}

      {activeTab === 'versions' && (
        <CpVersionHistorySection
          cps={resolvedCps}
          curriculums={curriculumState.curriculums}
          viewMode={mode}
          onRetry={simulateReload}
          onOpenDetail={(cp) => setDetailCpId(cp.id)}
          onNewVersion={handleOpenNewVersion}
        />
      )}

      {activeTab === 'archived' && (
        <CpTableSection
          cps={archivedCps}
          curriculums={curriculumState.curriculums}
          subjects={curriculumState.subjects}
          phases={phases}
          archivedView
          viewMode={mode}
          onRetry={simulateReload}
          onOpenDetail={(cp) => setDetailCpId(cp.id)}
          onEdit={handleOpenEdit}
          onNewVersion={handleOpenNewVersion}
          onArchiveOrRestore={(cp) => setPendingArchiveTarget(cp)}
          onDelete={(cp) => setPendingDeleteTarget(cp)}
        />
      )}

      {activeTab === 'audit' && (
        <CpAuditLog
          logs={cpState.auditLogs}
          viewMode={mode}
          onRetry={simulateReload}
        />
      )}

      {/* Detail Modal */}
      <CpDetailModal
        cp={detailCp}
        onClose={() => setDetailCpId(null)}
        onEdit={handleOpenEdit}
        onNewVersion={handleOpenNewVersion}
        onArchiveOrRestore={(cp) => {
          setDetailCpId(null);
          setPendingArchiveTarget(cp);
        }}
        onDelete={(cp) => {
          setDetailCpId(null);
          setPendingDeleteTarget(cp);
        }}
      />

      {/* Add / Edit / New Version Modal */}
      <CpFormModal
        open={formOpen}
        mode={formMode}
        targetCp={editingCp}
        curriculums={curriculumState.curriculums}
        subjects={curriculumState.subjects}
        phases={phases}
        defaultCurriculumId={defaultCurriculumId}
        actor={actor}
        onClose={() => {
          setFormOpen(false);
          setEditingCpId(null);
        }}
      />

      {/* Confirm Archive / Restore Modal */}
      <Modal
        open={Boolean(pendingArchiveTarget)}
        onClose={() => setPendingArchiveTarget(null)}
        title={
          pendingArchiveTarget?.archived
            ? 'Konfirmasi Pemulihan CP'
            : 'Konfirmasi Pengarsipan CP'
        }
        description={
          pendingArchiveTarget?.archived
            ? 'CP akan dipulihkan ke daftar CP dengan status Revisi.'
            : 'CP dipindahkan ke Arsip CP tanpa menghapus riwayat versi maupun referensi historisnya.'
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
                ? 'Ya, Pulihkan CP'
                : 'Ya, Arsipkan CP'}
            </Button>
          </>
        }
      >
        {pendingArchiveTarget && (
          <p className="text-sm text-slate-700 leading-relaxed">
            {pendingArchiveTarget.archived ? (
              <>
                Pulihkan Capaian Pembelajaran{' '}
                <strong>
                  {pendingArchiveTarget.code} ({pendingArchiveTarget.version})
                </strong>{' '}
                kembali ke daftar CP aktif/revisi?
              </>
            ) : (
              <>
                Arsipkan Capaian Pembelajaran{' '}
                <strong>
                  {pendingArchiveTarget.code} ({pendingArchiveTarget.version})
                </strong>{' '}
                pada mata pelajaran{' '}
                <strong>{pendingArchiveTarget.subjectName}</strong>?
              </>
            )}
          </p>
        )}
      </Modal>

      {/* Confirm Delete Modal (with TP Reference Protection) */}
      <Modal
        open={Boolean(pendingDeleteTarget)}
        onClose={() => setPendingDeleteTarget(null)}
        title="Konfirmasi Penghapusan CP"
        description="Penghapusan CP hanya diizinkan jika belum digunakan oleh modul Tujuan Pembelajaran (TP)."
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
              onClick={handleConfirmDelete}
              disabled={Boolean(
                pendingDeleteTarget && pendingDeleteTarget.linkedTpCount > 0
              )}
            >
              Ya, Hapus CP
            </Button>
          </>
        }
      >
        {pendingDeleteTarget && (
          <div className="space-y-3">
            {pendingDeleteTarget.linkedTpCount > 0 ? (
              <Alert
                variant="danger"
                title="Penghapusan Ditolak — CP Sedang Digunakan Modul TP"
              >
                CP <strong>{pendingDeleteTarget.code}</strong> telah digunakan
                oleh{' '}
                <strong>
                  {pendingDeleteTarget.linkedTpCount} Tujuan Pembelajaran
                </strong>{' '}
                ({pendingDeleteTarget.linkedTpCodes.join(', ')}). Gunakan fitur{' '}
                <strong>Arsipkan</strong> agar referensi TP tetap utuh.
              </Alert>
            ) : (
              <p className="text-sm text-slate-700 leading-relaxed">
                Hapus permanen Capaian Pembelajaran{' '}
                <strong>
                  {pendingDeleteTarget.code} ({pendingDeleteTarget.version})
                </strong>{' '}
                pada <strong>{pendingDeleteTarget.subjectName}</strong> (
                {pendingDeleteTarget.phase})? Tindakan ini akan dicatat pada
                Audit Perubahan.
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Confirm Reset Simulation */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Data Capaian Pembelajaran Simulasi?"
        description="Seluruh perubahan CP, versi baru, arsip, dan audit lokal akan dikembalikan ke data awal Sprint 6."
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
          Gunakan fitur ini untuk mengulang pengujian modul Capaian Pembelajaran
          dari data awal Sprint 6.
        </p>
      </Modal>
    </div>
  );
}
