import { useEffect, useState } from 'react';
import { FileUp, Lock, Plus, RotateCcw } from 'lucide-react';
import {
  CurriculumPipelineBar,
  type PipelineNavigationOptions,
} from '../../components/shared/CurriculumPipelineBar';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { Alert, Badge, Button, Modal } from '../../components/ui';
import { useCurriculumState } from '../../hooks/useCurriculumState';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useDocumentImportState } from '../../hooks/useDocumentImportState';
import { useInstitutionState } from '../../hooks/useInstitutionState';
import { useLearningGroupState } from '../../hooks/useLearningGroupState';
import { useToast } from '../../hooks/useToast';
import { curriculumService } from '../../services/curriculum/curriculumService';
import {
  formatCurriculumStatusLabel,
  getPhasesForInstitutionLevel,
} from '../../services/curriculum/curriculumValidation';
import { documentImportService } from '../../services/documentProcessing/documentImportService';
import { institutionService } from '../../services/institution/institutionService';
import type { CurriculumEntity } from '../../types/curriculum';
import type { MockUserProfile } from '../../types/domain';
import type { ModuleId } from '../../types/navigation';
import { cn } from '../../utils/cn';
import { formatNumberID } from '../../utils/format';
import { CurriculumAuditLog } from './components/CurriculumAuditLog';
import { CurriculumDetailModal } from './components/CurriculumDetailModal';
import { CurriculumDocumentsSection } from './components/CurriculumDocumentsSection';
import { CurriculumFormModal } from './components/CurriculumFormModal';
import { CurriculumStructureSection } from './components/CurriculumStructureSection';
import { CurriculumSummaryDashboard } from './components/CurriculumSummaryDashboard';
import { CurriculumTableSection } from './components/CurriculumTableSection';
import { SubjectManagerSection } from './components/SubjectManagerSection';

type CurriculumTab =
  | 'curriculums'
  | 'documents'
  | 'structure'
  | 'subjects'
  | 'archived'
  | 'audit';

export interface CurriculumModuleProps {
  currentProfile: MockUserProfile;
  onNavigate: (moduleId: ModuleId, options?: PipelineNavigationOptions) => void;
  navIntent?: {
    tab?: string;
    documentId?: string;
    nonce: number;
  } | null;
}

export function CurriculumModule({
  currentProfile,
  onNavigate,
  navIntent,
}: CurriculumModuleProps) {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const institutionState = useInstitutionState();
  useLearningGroupState();
  const curriculumState = useCurriculumState();
  const docState = useDocumentImportState();

  const institutionSummary = institutionService.getShellSummary();
  const lockedLevel = curriculumService.getLockedEducationLevel();
  const activeCurriculum = curriculumService.getActiveCurriculum();
  const phases = getPhasesForInstitutionLevel(lockedLevel);

  const [activeTab, setActiveTab] = useState<CurriculumTab>(() =>
    navIntent?.tab === 'documents' ? 'documents' : 'curriculums'
  );
  const [uploadTrigger, setUploadTrigger] = useState(0);
  const [selectedStructureCurriculumId, setSelectedStructureCurriculumId] =
    useState<string>(() => activeCurriculum?.id ?? '');

  useEffect(() => {
    if (
      navIntent?.tab === 'documents' ||
      navIntent?.tab === 'curriculums' ||
      navIntent?.tab === 'structure' ||
      navIntent?.tab === 'subjects' ||
      navIntent?.tab === 'archived' ||
      navIntent?.tab === 'audit'
    ) {
      setActiveTab(navIntent.tab);
    }
  }, [navIntent]);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingCurriculumId, setEditingCurriculumId] = useState<string | null>(
    null
  );
  const [detailCurriculumId, setDetailCurriculumId] = useState<string | null>(
    null
  );
  const [pendingStatusTarget, setPendingStatusTarget] =
    useState<CurriculumEntity | null>(null);
  const [pendingArchiveTarget, setPendingArchiveTarget] =
    useState<CurriculumEntity | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const actor = {
    name: currentProfile.name,
    roleLabel: currentProfile.roleLabel,
  };

  const activeCurriculums = curriculumState.curriculums.filter(
    (c) => !c.archived
  );
  const archivedCurriculums = curriculumState.curriculums.filter(
    (c) => c.archived
  );
  const resolvedStructures = curriculumService.getResolvedStructures();

  const structureCounts: Record<
    string,
    { mappingCount: number; totalJp: number }
  > = {};
  curriculumState.structures.forEach((st) => {
    const existing = structureCounts[st.curriculumId] ?? {
      mappingCount: 0,
      totalJp: 0,
    };
    existing.mappingCount += 1;
    existing.totalJp += st.jpAllocation;
    structureCounts[st.curriculumId] = existing;
  });

  const effectiveStructureCurriculumId =
    curriculumState.curriculums.some(
      (c) => c.id === selectedStructureCurriculumId
    )
      ? selectedStructureCurriculumId
      : activeCurriculum?.id ?? curriculumState.curriculums[0]?.id ?? '';

  const stats = curriculumService.getSummaryStats();

  const editingCurriculum = editingCurriculumId
    ? curriculumState.curriculums.find((c) => c.id === editingCurriculumId) ??
      null
    : null;
  const detailCurriculum = detailCurriculumId
    ? curriculumState.curriculums.find((c) => c.id === detailCurriculumId) ??
      null
    : null;
  const detailStructures = detailCurriculum
    ? resolvedStructures.filter((st) => st.curriculumId === detailCurriculum.id)
    : [];

  const handleOpenCreate = () => {
    setEditingCurriculumId(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (curriculum: CurriculumEntity) => {
    setDetailCurriculumId(null);
    setEditingCurriculumId(curriculum.id);
    setFormModalOpen(true);
  };

  const handleConfirmStatusToggle = () => {
    if (!pendingStatusTarget) return;
    const nextStatus =
      pendingStatusTarget.status === 'AKTIF' ? 'NONAKTIF' : 'AKTIF';
    const result = curriculumService.setCurriculumStatus(
      pendingStatusTarget.id,
      nextStatus,
      actor
    );
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Status kurikulum diperbarui',
        description: result.message,
      });
    } else {
      addToast({
        variant: 'warning',
        title: 'Gagal mengubah status kurikulum',
        description: result.message,
      });
    }
    setPendingStatusTarget(null);
  };

  const handleConfirmArchiveAction = () => {
    if (!pendingArchiveTarget) return;
    const result = pendingArchiveTarget.archived
      ? curriculumService.restoreCurriculum(pendingArchiveTarget.id, actor)
      : curriculumService.archiveCurriculum(pendingArchiveTarget.id, actor);

    if (result.ok) {
      addToast({
        variant: 'success',
        title: pendingArchiveTarget.archived
          ? 'Kurikulum dipulihkan'
          : 'Kurikulum diarsipkan',
        description: result.message,
      });
      if (
        !pendingArchiveTarget.archived &&
        detailCurriculumId === pendingArchiveTarget.id
      ) {
        setDetailCurriculumId(null);
      }
    } else {
      addToast({
        variant: 'warning',
        title: 'Operasi arsip kurikulum gagal',
        description: result.message,
      });
    }
    setPendingArchiveTarget(null);
  };

  const handleReset = () => {
    const seed = curriculumService.resetToSeed();
    documentImportService.resetToSeed();
    const seedActive =
      seed.curriculums.find((c) => !c.archived && c.status === 'AKTIF') ??
      seed.curriculums[0];
    setSelectedStructureCurriculumId(seedActive?.id ?? '');
    setDetailCurriculumId(null);
    setEditingCurriculumId(null);
    setResetModalOpen(false);
    addToast({
      variant: 'info',
      title: 'Data kurikulum simulasi dikembalikan',
      description:
        'Kurikulum, pustaka dokumen resmi, daftar mata pelajaran, struktur fase/tingkat, dan audit kembali ke data awal.',
    });
  };

  const tabs: Array<{ id: CurriculumTab; label: string }> = [
    {
      id: 'curriculums',
      label: `Daftar Kurikulum (${formatNumberID(activeCurriculums.length)})`,
    },
    {
      id: 'documents',
      label: `Dokumen Resmi & Ekstraksi CP (${formatNumberID(docState.documents.length)})`,
    },
    {
      id: 'structure',
      label: `Struktur & Pemetaan (${formatNumberID(curriculumState.structures.length)})`,
    },
    {
      id: 'subjects',
      label: `Mata Pelajaran (${formatNumberID(curriculumState.subjects.filter((s) => !s.archived).length)})`,
    },
    {
      id: 'archived',
      label: `Arsip Kurikulum (${formatNumberID(archivedCurriculums.length)})`,
    },
    {
      id: 'audit',
      label: `Audit Perubahan (${formatNumberID(curriculumState.auditLogs.length)})`,
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText={`Kurikulum & Perencanaan · ${institutionSummary.name} · Jenjang ${lockedLevel} · Sprint 5 & Alur Dokumen Resmi · Persistensi Mock Lokal`}
        title="Kurikulum"
        description="Induk struktur pembelajaran lembaga: identitas kurikulum, Upload Dokumen Resmi, Pustaka Dokumen, Document Reader, Ekstraksi & Pemetaan CP, struktur fase/tingkat, dan mata pelajaran."
        viewMode={mode}
        onViewModeChange={setMode}
        secondaryAction={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveTab('documents');
                setUploadTrigger((n) => n + 1);
              }}
              leftIcon={<FileUp className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Upload Dokumen Resmi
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
            Tambah Kurikulum
          </Button>
        }
      />

      <CurriculumPipelineBar
        activeStage="curriculum"
        onNavigate={onNavigate}
      />

      {/* Bar Konteks Instalasi (Jenjang Terkunci dari InstitutionService) */}
      <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5">
          <Lock
            className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5 sm:mt-0"
            aria-hidden="true"
          />
          <div className="text-xs">
            <p className="font-semibold text-slate-900">
              Konfigurasi Jenjang Instalasi: {lockedLevel} ({institutionSummary.name})
            </p>
            <p className="text-slate-500">
              Jenjang pendidikan terkunci otomatis sesuai Manajemen Lembaga dan
              menjadi acuan induk untuk modul CP, TP, ATP, dan Penilaian.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <Badge variant="info">
            TA Aktif: {institutionSummary.activeAcademicYear}
          </Badge>
          {activeCurriculum && (
            <Badge variant="success">
              Kurikulum Aktif: {activeCurriculum.code}
            </Badge>
          )}
        </div>
      </div>

      <CurriculumSummaryDashboard
        stats={stats}
        lockedLevel={lockedLevel}
        institutionName={institutionSummary.name}
      />

      <div
        role="tablist"
        aria-label="Bagian modul Kurikulum"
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

      {activeTab === 'curriculums' && (
        <CurriculumTableSection
          curriculums={activeCurriculums}
          structureCounts={structureCounts}
          viewMode={mode}
          onRetry={simulateReload}
          onOpenDetail={(c) => setDetailCurriculumId(c.id)}
          onEdit={handleOpenEdit}
          onToggleStatus={(c) => setPendingStatusTarget(c)}
          onArchiveOrRestore={(c) => setPendingArchiveTarget(c)}
        />
      )}

      {activeTab === 'documents' && (
        <CurriculumDocumentsSection
          docState={docState}
          curriculums={curriculumState.curriculums}
          subjects={curriculumState.subjects}
          phases={phases}
          lockedLevel={lockedLevel}
          actor={actor}
          initialDocumentId={navIntent?.documentId}
          openUploadTrigger={uploadTrigger}
          onProceedToCpValidation={(documentId) =>
            onNavigate('cp', { tab: 'validation', documentId })
          }
        />
      )}

      {activeTab === 'structure' && (
        <CurriculumStructureSection
          curriculums={curriculumState.curriculums}
          subjects={curriculumState.subjects}
          structures={resolvedStructures}
          selectedCurriculumId={effectiveStructureCurriculumId}
          onSelectCurriculumId={setSelectedStructureCurriculumId}
          lockedLevel={lockedLevel}
          actor={actor}
          viewMode={mode}
          onRetry={simulateReload}
        />
      )}

      {activeTab === 'subjects' && (
        <SubjectManagerSection
          subjects={curriculumState.subjects}
          structures={resolvedStructures}
          actor={actor}
          viewMode={mode}
          onRetry={simulateReload}
        />
      )}

      {activeTab === 'archived' && (
        <CurriculumTableSection
          curriculums={archivedCurriculums}
          structureCounts={structureCounts}
          archivedView
          viewMode={mode}
          onRetry={simulateReload}
          onOpenDetail={(c) => setDetailCurriculumId(c.id)}
          onEdit={handleOpenEdit}
          onToggleStatus={(c) => setPendingStatusTarget(c)}
          onArchiveOrRestore={(c) => setPendingArchiveTarget(c)}
        />
      )}

      {activeTab === 'audit' && (
        <CurriculumAuditLog
          logs={curriculumState.auditLogs}
          viewMode={mode}
          onRetry={simulateReload}
        />
      )}

      {/* Detail Modal */}
      <CurriculumDetailModal
        curriculum={detailCurriculum}
        structures={detailStructures}
        onClose={() => setDetailCurriculumId(null)}
        onEdit={handleOpenEdit}
        onArchiveOrRestore={(c) => {
          setDetailCurriculumId(null);
          setPendingArchiveTarget(c);
        }}
      />

      {/* Add / Edit Curriculum Modal */}
      <CurriculumFormModal
        open={formModalOpen}
        editingCurriculum={editingCurriculum}
        lockedLevel={lockedLevel}
        academicYears={institutionState.academicYears}
        activeAcademicYear={institutionSummary.activeAcademicYear}
        actor={actor}
        onClose={() => {
          setFormModalOpen(false);
          setEditingCurriculumId(null);
        }}
      />

      {/* Confirm Status Toggle Modal */}
      <Modal
        open={Boolean(pendingStatusTarget)}
        onClose={() => setPendingStatusTarget(null)}
        title="Konfirmasi Perubahan Status Kurikulum"
        description="Perubahan status operasional kurikulum akan dicatat otomatis pada Audit Perubahan."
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
            title={`${pendingStatusTarget.code} — ${pendingStatusTarget.name}`}
          >
            Status kurikulum akan diubah dari{' '}
            <strong>
              {formatCurriculumStatusLabel(pendingStatusTarget.status)}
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
            ? 'Konfirmasi Pemulihan Kurikulum'
            : 'Konfirmasi Pengarsipan Kurikulum'
        }
        description={
          pendingArchiveTarget?.archived
            ? 'Kurikulum akan dipulihkan ke daftar kurikulum (status awal Nonaktif).'
            : 'Kurikulum dipindahkan ke Arsip Kurikulum dengan seluruh pemetaan struktur historis tetap tersimpan utuh.'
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
                ? 'Ya, Pulihkan Kurikulum'
                : 'Ya, Arsipkan Kurikulum'}
            </Button>
          </>
        }
      >
        {pendingArchiveTarget && (
          <p className="text-sm text-slate-700 leading-relaxed">
            {pendingArchiveTarget.archived ? (
              <>
                Pulihkan kurikulum{' '}
                <strong>
                  {pendingArchiveTarget.code} — {pendingArchiveTarget.name}
                </strong>{' '}
                dari arsip ke daftar kurikulum aktif/nonaktif?
              </>
            ) : (
              <>
                Arsipkan kurikulum{' '}
                <strong>
                  {pendingArchiveTarget.code} — {pendingArchiveTarget.name}
                </strong>
                ? Struktur mata pelajaran historis tetap dapat ditinjau dalam
                mode baca-saja dan dicatat pada Audit Perubahan.
              </>
            )}
          </p>
        )}
      </Modal>

      {/* Confirm Reset Simulation */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Data Kurikulum Simulasi?"
        description="Seluruh perubahan kurikulum, mata pelajaran, struktur fase/tingkat, dan audit lokal akan dikembalikan ke data awal."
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
          Gunakan fitur ini untuk mengulang pengujian modul Kurikulum dari data
          awal Sprint 5.
        </p>
      </Modal>
    </div>
  );
}
