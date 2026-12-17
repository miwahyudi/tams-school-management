import { useState } from 'react';
import {
  BookOpenCheck,
  FileUp,
  Plus,
  RotateCcw,
  Wand2,
} from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { Alert, Badge, Button, Modal } from '../../components/ui';
import { useCpState } from '../../hooks/useCpState';
import { useCurriculumState } from '../../hooks/useCurriculumState';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useDocumentImportState } from '../../hooks/useDocumentImportState';
import { useInstitutionState } from '../../hooks/useInstitutionState';
import { useKnowledgeBaseState } from '../../hooks/useKnowledgeBaseState';
import { useToast } from '../../hooks/useToast';
import { useTpState } from '../../hooks/useTpState';
import { curriculumService } from '../../services/curriculum/curriculumService';
import { getPhasesForInstitutionLevel } from '../../services/curriculum/curriculumValidation';
import { documentImportService } from '../../services/documentProcessing/documentImportService';
import { institutionService } from '../../services/institution/institutionService';
import { knowledgeBaseService } from '../../services/knowledgeBase/knowledgeBaseService';
import { tpService } from '../../services/tp/tpService';
import type { MockUserProfile } from '../../types/domain';
import type { ResolvedTpEntity } from '../../types/tp';
import { cn } from '../../utils/cn';
import { formatNumberID } from '../../utils/format';
import { DocumentImportSection } from './components/DocumentImportSection';
import { KnowledgeBaseSection } from './components/KnowledgeBaseSection';
import { TpAuditAndHistorySection } from './components/TpAuditAndHistorySection';
import { TpDetailModal } from './components/TpDetailModal';
import { TpFormModal } from './components/TpFormModal';
import { TpGeneratorSection } from './components/TpGeneratorSection';
import { TpSummaryDashboard } from './components/TpSummaryDashboard';
import { TpTableSection } from './components/TpTableSection';

type TpWorkspaceTab = 'manage' | 'generator' | 'import' | 'kb' | 'audit';

export interface TpModuleProps {
  currentProfile: MockUserProfile;
}

export function TpModule({ currentProfile }: TpModuleProps) {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  useInstitutionState();
  const curriculumState = useCurriculumState();
  useCpState();
  const tpState = useTpState();
  const docState = useDocumentImportState();
  const kbState = useKnowledgeBaseState();

  const institutionSummary = institutionService.getShellSummary();
  const lockedLevel = curriculumService.getLockedEducationLevel();
  const activeCurriculum = curriculumService.getActiveCurriculum();
  const phases = getPhasesForInstitutionLevel(lockedLevel);

  const [activeTab, setActiveTab] = useState<TpWorkspaceTab>('manage');
  const [formOpen, setFormOpen] = useState(false);
  const [editingTpId, setEditingTpId] = useState<string | null>(null);
  const [detailTpId, setDetailTpId] = useState<string | null>(null);
  const [pendingArchiveTarget, setPendingArchiveTarget] =
    useState<ResolvedTpEntity | null>(null);
  const [pendingDeleteTarget, setPendingDeleteTarget] =
    useState<ResolvedTpEntity | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const actor = {
    name: currentProfile.name,
    roleLabel: currentProfile.roleLabel,
  };

  const resolvedTps = tpService.getResolvedTps();
  const activeTps = resolvedTps.filter((t) => !t.archived);
  const archivedTps = resolvedTps.filter((t) => t.archived);
  const stats = tpService.getSummaryStats();

  const editingTp = editingTpId
    ? resolvedTps.find((t) => t.id === editingTpId) ?? null
    : null;
  const detailTp = detailTpId
    ? resolvedTps.find((t) => t.id === detailTpId) ?? null
    : null;

  const handleOpenCreate = () => {
    setEditingTpId(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (tp: ResolvedTpEntity) => {
    setDetailTpId(null);
    setEditingTpId(tp.id);
    setFormOpen(true);
  };

  const handleApproveTp = (tp: ResolvedTpEntity) => {
    const res = tpService.approveTp(tp.id, actor);
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok ? 'TP berhasil disetujui' : 'Persetujuan TP gagal',
      description: res.message,
    });
  };

  const handleDuplicateTp = (tp: ResolvedTpEntity) => {
    const res = tpService.duplicateTpAsDraft(tp.id, actor);
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok ? 'TP diduplikasi sebagai draf' : 'Duplikasi TP gagal',
      description: res.message,
    });
    if (res.ok) setDetailTpId(null);
  };

  const handleConfirmArchive = () => {
    if (!pendingArchiveTarget) return;
    const res = pendingArchiveTarget.archived
      ? tpService.restoreTp(pendingArchiveTarget.id, actor)
      : tpService.archiveTp(pendingArchiveTarget.id, actor);

    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: pendingArchiveTarget.archived
        ? 'TP berhasil dipulihkan'
        : 'TP berhasil diarsipkan',
      description: res.message,
    });

    if (
      res.ok &&
      !pendingArchiveTarget.archived &&
      detailTpId === pendingArchiveTarget.id
    ) {
      setDetailTpId(null);
    }
    setPendingArchiveTarget(null);
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteTarget) return;
    const res = tpService.deleteTp(pendingDeleteTarget.id, actor);
    addToast({
      variant: res.ok ? 'success' : 'danger',
      title: res.ok ? 'TP berhasil dihapus' : 'Penghapusan TP ditolak',
      description: res.message,
    });
    if (res.ok && detailTpId === pendingDeleteTarget.id) {
      setDetailTpId(null);
    }
    setPendingDeleteTarget(null);
  };

  const handleResetAll = () => {
    tpService.resetToSeed();
    documentImportService.resetToSeed();
    knowledgeBaseService.resetToSeed();
    setResetModalOpen(false);
    setDetailTpId(null);
    setEditingTpId(null);
    addToast({
      variant: 'info',
      title: 'Data Sprint 7 dikembalikan ke awal',
      description:
        'Daftar TP, Pustaka Dokumen, Basis Pengetahuan Pedagogis, dan Audit kembali ke data simulasi awal.',
    });
  };

  const tabs: Array<{ id: TpWorkspaceTab; label: string }> = [
    {
      id: 'manage',
      label: `Manajemen TP (${formatNumberID(activeTps.length)})`,
    },
    {
      id: 'generator',
      label: 'Generator TP Otomatis',
    },
    {
      id: 'import',
      label: `Impor Dokumen & Ekstraksi CP (${formatNumberID(docState.documents.length)})`,
    },
    {
      id: 'kb',
      label: `Basis Pengetahuan (${formatNumberID(kbState.verbDictionary.length)})`,
    },
    {
      id: 'audit',
      label: `Riwayat & Audit (${formatNumberID(tpState.auditLogs.length)})`,
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText={`Kurikulum & Pembelajaran · ${institutionSummary.name} · Jenjang ${lockedLevel} · Sprint 7 · Lokal 0-Token AI`}
        title="Tujuan Pembelajaran (TP), Impor Dokumen & Generator Otomatis"
        description="Impor dokumen kurikulum resmi (PDF digital, PDF scan OCR, DOCX), ekstraksi & persetujuan CP, generator TP otomatis berbasis aturan pedagogis lokal, manajemen TP, dan kontrak referensi stabil untuk modul ATP."
        viewMode={mode}
        onViewModeChange={setMode}
        secondaryAction={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveTab('import')}
              leftIcon={<FileUp className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Impor Dokumen
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveTab('generator')}
              leftIcon={<Wand2 className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Generator TP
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
            Tambah TP Manual
          </Button>
        }
      />

      {/* Bar Integrasi CpService & Kontrak ATP Sprint 8 */}
      <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5">
          <BookOpenCheck
            className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5 sm:mt-0"
            aria-hidden="true"
          />
          <div className="text-xs">
            <p className="font-semibold text-slate-900">
              Terintegrasi dengan CpService (Sprint 6) & Kontrak Referensi ATP
              (Sprint 8)
            </p>
            <p className="text-slate-500">
              Pemrosesan PDF/DOCX/OCR dan Generator TP berjalan 100% secara
              lokal berbasis TypeScript & Basis Pengetahuan Pedagogis tanpa API
              AI berbayar.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <Badge variant="info">Jenjang Terkunci: {lockedLevel}</Badge>
          {activeCurriculum && (
            <Badge variant="success">
              Kurikulum Aktif: {activeCurriculum.code}
            </Badge>
          )}
          <Badge variant="neutral">0 Token AI</Badge>
        </div>
      </div>

      <TpSummaryDashboard
        stats={stats}
        institutionName={institutionSummary.name}
        documentCount={docState.documents.length}
        importedCpTrackingCount={docState.sourceTrackings.length}
      />

      {/* Navigasi Tab 5 Workspace Sprint 7 */}
      <div
        role="tablist"
        aria-label="Bagian modul Tujuan Pembelajaran dan Impor Dokumen"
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

      {activeTab === 'manage' && (
        <TpTableSection
          activeTps={activeTps}
          archivedTps={archivedTps}
          curriculums={curriculumState.curriculums}
          subjects={curriculumState.subjects}
          phases={phases}
          viewMode={mode}
          onRetry={simulateReload}
          onOpenDetail={(tp) => setDetailTpId(tp.id)}
          onEdit={handleOpenEdit}
          onApprove={handleApproveTp}
          onDuplicate={handleDuplicateTp}
          onArchiveOrRestore={(tp) => setPendingArchiveTarget(tp)}
          onDelete={(tp) => setPendingDeleteTarget(tp)}
          onOpenGenerator={() => setActiveTab('generator')}
        />
      )}

      {activeTab === 'generator' && (
        <TpGeneratorSection
          curriculums={curriculumState.curriculums}
          subjects={curriculumState.subjects}
          kbState={kbState}
          actor={actor}
          onSavedToList={() => setActiveTab('manage')}
        />
      )}

      {activeTab === 'import' && (
        <DocumentImportSection
          docState={docState}
          curriculums={curriculumState.curriculums}
          subjects={curriculumState.subjects}
          phases={phases}
          lockedLevel={lockedLevel}
          actor={actor}
        />
      )}

      {activeTab === 'kb' && <KnowledgeBaseSection kbState={kbState} />}

      {activeTab === 'audit' && (
        <TpAuditAndHistorySection
          auditLogs={tpState.auditLogs}
          sourceTrackings={docState.sourceTrackings}
          importHistory={docState.importHistory}
        />
      )}

      {/* Modal Detail TP */}
      <TpDetailModal
        tp={detailTp}
        onClose={() => setDetailTpId(null)}
        onEdit={handleOpenEdit}
        onApprove={handleApproveTp}
        onDuplicate={handleDuplicateTp}
      />

      {/* Modal Tambah / Ubah TP Manual */}
      <TpFormModal
        open={formOpen}
        editingTp={editingTp}
        actor={actor}
        onClose={() => {
          setFormOpen(false);
          setEditingTpId(null);
        }}
      />

      {/* Modal Konfirmasi Arsip / Pulihkan TP */}
      <Modal
        open={Boolean(pendingArchiveTarget)}
        onClose={() => setPendingArchiveTarget(null)}
        title={
          pendingArchiveTarget?.archived
            ? 'Konfirmasi Pemulihan TP'
            : 'Konfirmasi Pengarsipan TP'
        }
        description={
          pendingArchiveTarget?.archived
            ? 'TP akan dipulihkan ke daftar aktif dengan status Revisi.'
            : 'TP akan dipindahkan ke Arsip tanpa menghapus riwayat versi maupun referensi CP.'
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
              onClick={handleConfirmArchive}
            >
              {pendingArchiveTarget?.archived
                ? 'Ya, Pulihkan TP'
                : 'Ya, Arsipkan TP'}
            </Button>
          </>
        }
      >
        {pendingArchiveTarget && (
          <p className="text-sm text-slate-700 leading-relaxed">
            {pendingArchiveTarget.archived ? (
              <>
                Pulihkan Tujuan Pembelajaran{' '}
                <strong>{pendingArchiveTarget.code}</strong> kembali ke daftar
                TP aktif?
              </>
            ) : (
              <>
                Arsipkan Tujuan Pembelajaran{' '}
                <strong>{pendingArchiveTarget.code}</strong> ({pendingArchiveTarget.title}
                )?
              </>
            )}
          </p>
        )}
      </Modal>

      {/* Modal Konfirmasi Hapus TP dengan Proteksi ATP */}
      <Modal
        open={Boolean(pendingDeleteTarget)}
        onClose={() => setPendingDeleteTarget(null)}
        title="Konfirmasi Penghapusan TP"
        description="Penghapusan permanen TP diblokir apabila telah digunakan pada modul Alur Tujuan Pembelajaran (ATP)."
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
                pendingDeleteTarget && pendingDeleteTarget.linkedAtpCount > 0
              )}
            >
              Ya, Hapus TP
            </Button>
          </>
        }
      >
        {pendingDeleteTarget && (
          <div className="space-y-3">
            {pendingDeleteTarget.linkedAtpCount > 0 ? (
              <Alert
                variant="danger"
                title="Penghapusan Ditolak — TP Sedang Digunakan Modul ATP"
              >
                TP <strong>{pendingDeleteTarget.code}</strong> sedang digunakan
                oleh{' '}
                <strong>{pendingDeleteTarget.linkedAtpCount} ATP</strong> (
                {pendingDeleteTarget.linkedAtpCodes.join(', ')}). Gunakan fitur{' '}
                <strong>Arsipkan</strong> agar struktur ATP tetap utuh.
              </Alert>
            ) : (
              <p className="text-sm text-slate-700 leading-relaxed">
                Hapus permanen Tujuan Pembelajaran{' '}
                <strong>{pendingDeleteTarget.code}</strong> (
                {pendingDeleteTarget.title})? Tindakan ini akan dicatat pada
                Audit Perubahan.
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Modal Reset Simulasi Sprint 7 */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Data Simulasi Sprint 7?"
        description="Seluruh data TP, pustaka dokumen impor, basis pengetahuan pedagogis, dan log audit Sprint 7 akan dikembalikan ke data awal."
        footer={
          <>
            <Button variant="outline" onClick={() => setResetModalOpen(false)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleResetAll}>
              Ya, Reset Data Sprint 7
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700 leading-relaxed">
          Data Sprint 1–6 (Lembaga, Guru, Peserta Didik, Rombel, Kurikulum, dan
          CP) tidak diubah oleh aksi reset ini.
        </p>
      </Modal>
    </div>
  );
}
