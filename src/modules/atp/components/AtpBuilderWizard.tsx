import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  GitBranch,
  GripVertical,
  Info,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Textarea,
} from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import { analyzeDependencyGraph } from '../../../services/atp/atpProgressionEngine';
import { atpService } from '../../../services/atp/atpService';
import {
  formatAtpSequenceModeLabel,
  formatAtpStatusLabel,
} from '../../../services/atp/atpValidation';
import { cpService } from '../../../services/cp/cpService';
import type { AuditActor } from '../../../services/institution/institutionService';
import { tpService } from '../../../services/tp/tpService';
import type {
  AtpBuilderDraftInput,
  AtpLearningStage,
  AtpSequenceMode,
  AtpTpItem,
  AtpTpSnapshot,
  ResolvedAtpEntity,
} from '../../../types/atp';
import type {
  CurriculumEntity,
  CurriculumStructureEntry,
  SubjectEntity,
} from '../../../types/curriculum';
import type { InstitutionLevel } from '../../../types/domain';
import { cn } from '../../../utils/cn';
import { formatNumberID } from '../../../utils/format';

export interface AtpBuilderWizardProps {
  editingAtp: ResolvedAtpEntity | null;
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  structures: CurriculumStructureEntry[];
  phases: string[];
  lockedLevel: InstitutionLevel;
  actor: AuditActor;
  onSaved: (atpId: string) => void;
  onCancel: () => void;
  onNavigateToTp: () => void;
}

type BuilderStep = 1 | 2 | 3 | 4 | 5;

const STEPS: Array<{ step: BuilderStep; title: string; subtitle: string }> = [
  { step: 1, title: '1. Identitas ATP', subtitle: 'Kurikulum, Mapel & Fase' },
  { step: 2, title: '2. Pilih CP', subtitle: 'Capaian Pembelajaran' },
  { step: 3, title: '3. Pilih TP', subtitle: 'Hanya TP Disetujui' },
  { step: 4, title: '4. Alur & Prasyarat', subtitle: 'Tahapan & Progresi' },
  { step: 5, title: '5. Review & Setujui', subtitle: 'Validasi Akhir' },
];

function createDefaultStages(): AtpLearningStage[] {
  const baseId = Date.now();
  return [
    {
      id: `stage-${baseId}-1`,
      name: 'Tahap 1 — Pengenalan & Pondasi Konsep',
      order: 1,
      semesterHint: 'Ganjil',
      progressionDescription:
        'Penguasaan konsep inti dan pemahaman awal sebelum melangkah ke penerapan.',
    },
    {
      id: `stage-${baseId}-2`,
      name: 'Tahap 2 — Pendalaman & Aplikasi Terbimbing',
      order: 2,
      semesterHint: 'Ganjil',
      progressionDescription:
        'Penerapan konsep dalam konteks terstruktur dan penguatan keterkaitan antartopik.',
    },
    {
      id: `stage-${baseId}-3`,
      name: 'Tahap 3 — Sintesis & Pemecahan Masalah',
      order: 3,
      semesterHint: 'Genap',
      progressionDescription:
        'Analisis, evaluasi, serta penyelesaian masalah kontekstual tingkat lanjut.',
    },
  ];
}

function getSequenceBadgeVariant(
  mode: AtpSequenceMode
): 'info' | 'neutral' | 'warning' {
  switch (mode) {
    case 'SYSTEM_RECOMMENDED':
      return 'info';
    case 'TEACHER_CUSTOM':
      return 'neutral';
    case 'NEEDS_REVIEW':
      return 'warning';
  }
}

export function AtpBuilderWizard({
  editingAtp,
  curriculums,
  subjects,
  structures,
  phases,
  lockedLevel,
  actor,
  onSaved,
  onCancel,
  onNavigateToTp,
}: AtpBuilderWizardProps) {
  const { addToast } = useToast();

  const initialCurriculum =
    editingAtp?.curriculumId ??
    curriculums.find(
      (c) =>
        !c.archived &&
        c.status === 'AKTIF' &&
        c.educationLevel === lockedLevel
    )?.id ??
    curriculums.find((c) => !c.archived && c.educationLevel === lockedLevel)?.id ??
    curriculums[0]?.id ??
    '';

  const initialSubject =
    editingAtp?.subjectId ??
    subjects.find((s) => !s.archived)?.id ??
    subjects[0]?.id ??
    '';

  const initialPhase = editingAtp?.phase ?? phases[0] ?? 'Fase B';

  const [step, setStep] = useState<BuilderStep>(1);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null);
  const [lastRuleSummary, setLastRuleSummary] = useState<string | null>(null);
  const [changeNote, setChangeNote] = useState('');
  const [stageNewName, setStageNewName] = useState('');
  const [stageNewSemester, setStageNewSemester] = useState<
    'Ganjil' | 'Genap' | 'Lintas Semester'
  >('Genap');

  const [draft, setDraft] = useState<AtpBuilderDraftInput>(() => {
    if (editingAtp) {
      return {
        code: editingAtp.code,
        title: editingAtp.title,
        curriculumId: editingAtp.curriculumId,
        subjectId: editingAtp.subjectId,
        phase: editingAtp.phase,
        academicYear: editingAtp.academicYear,
        description: editingAtp.description,
        selectedCpIds: [...editingAtp.selectedCpIds],
        stages: editingAtp.stages.map((s) => ({ ...s })),
        items: editingAtp.items.map((it) => ({
          ...it,
          prerequisiteTpIds: [...it.prerequisiteTpIds],
        })),
      };
    }

    return {
      code: '',
      title: '',
      curriculumId: initialCurriculum,
      subjectId: initialSubject,
      phase: initialPhase,
      academicYear: '2026/2027',
      description: '',
      selectedCpIds: [],
      stages: createDefaultStages(),
      items: [],
    };
  });

  const unlockedCurriculums = useMemo(
    () =>
      curriculums.filter(
        (c) =>
          (!c.archived && c.educationLevel === lockedLevel) ||
          c.id === draft.curriculumId
      ),
    [curriculums, lockedLevel, draft.curriculumId]
  );

  const activeSubjects = useMemo(
    () =>
      subjects.filter((s) => !s.archived || s.id === draft.subjectId),
    [subjects, draft.subjectId]
  );

  const cpCatalog = useMemo(
    () =>
      cpService.getCpReferenceCatalog({
        curriculumId: draft.curriculumId,
        subjectId: draft.subjectId,
        phase: draft.phase,
        includeArchived: false,
      }),
    [draft.curriculumId, draft.subjectId, draft.phase]
  );

  const resolvedTpsAll = useMemo(() => tpService.getResolvedTps(), []);
  const tpRawById = useMemo(
    () => new Map(resolvedTpsAll.map((t) => [t.id, t])),
    [resolvedTpsAll]
  );

  const tpCatalogForContext = useMemo(
    () =>
      tpService.getTpReferenceCatalog({
        curriculumId: draft.curriculumId,
        subjectId: draft.subjectId,
        phase: draft.phase,
        includeArchived: false,
      }),
    [draft.curriculumId, draft.subjectId, draft.phase]
  );

  const tpCatalogForSelectedCps = useMemo(() => {
    const selectedSet = new Set(draft.selectedCpIds);
    return tpCatalogForContext.filter((tp) => selectedSet.has(tp.cpId));
  }, [tpCatalogForContext, draft.selectedCpIds]);

  const snapshotsByTpId = useMemo(() => {
    const map = new Map<string, AtpTpSnapshot>();
    editingAtp?.tpSnapshots.forEach((s) => map.set(s.tpId, s));
    return map;
  }, [editingAtp]);

  const validation = useMemo(
    () => atpService.validateDraft(draft, editingAtp?.id),
    [draft, editingAtp?.id]
  );

  const dependencyGraph = useMemo(
    () => analyzeDependencyGraph(draft.items),
    [draft.items]
  );

  const mismatchOrderSet = useMemo(
    () => new Set(dependencyGraph.orderMismatchItemIds),
    [dependencyGraph]
  );

  const sortedStages = useMemo(
    () => [...draft.stages].sort((a, b) => a.order - b.order),
    [draft.stages]
  );

  const sortedItems = useMemo(
    () => [...draft.items].sort((a, b) => a.order - b.order),
    [draft.items]
  );

  const selectedTpIdSet = useMemo(
    () => new Set(draft.items.map((it) => it.tpId)),
    [draft.items]
  );

  const handleSuggestCode = () => {
    const cur = curriculums.find((c) => c.id === draft.curriculumId);
    const sub = subjects.find((s) => s.id === draft.subjectId);
    const phaseCode = draft.phase.replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'FASE';
    const subCode = (sub?.code || 'MAPEL').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const curPart = (cur?.code || 'KUMER').split('-')[0].toUpperCase();
    const yearPart = (draft.academicYear.split('/')[0] || '2026').slice(-4);
    const candidate = `ATP-${subCode}-${phaseCode}-${curPart}-${yearPart}`;
    setDraft((prev) => ({
      ...prev,
      code: candidate.slice(0, 34),
      title:
        prev.title.trim() ||
        `ATP ${sub?.name ?? 'Mata Pelajaran'} ${draft.phase} (${draft.academicYear})`,
    }));
  };

  const handleCleanupMismatchedReferences = () => {
    const validCpIds = new Set(cpCatalog.map((c) => c.cpId));
    const filteredCps = draft.selectedCpIds.filter((id) => validCpIds.has(id));
    const filteredCpSet = new Set(filteredCps);
    const validTpIds = new Set(
      tpCatalogForContext
        .filter((tp) => tp.status === 'APPROVED' && filteredCpSet.has(tp.cpId))
        .map((tp) => tp.tpId)
    );
    const cleanedItems = draft.items
      .filter((it) => validTpIds.has(it.tpId))
      .map((it, idx) => ({
        ...it,
        order: idx + 1,
        prerequisiteTpIds: it.prerequisiteTpIds.filter((pid) =>
          validTpIds.has(pid)
        ),
      }));

    setDraft((prev) => ({
      ...prev,
      selectedCpIds: filteredCps,
      items: cleanedItems,
    }));
    addToast({
      variant: 'info',
      title: 'Referensi disesuaikan',
      description:
        'CP dan TP yang tidak cocok dengan kurikulum/mapel/fase baru telah dibersihkan dari draf ATP.',
    });
  };

  const handleToggleCp = (cpId: string) => {
    setDraft((prev) => {
      const exists = prev.selectedCpIds.includes(cpId);
      const nextCps = exists
        ? prev.selectedCpIds.filter((id) => id !== cpId)
        : [...prev.selectedCpIds, cpId];

      // Jika CP dilepas, keluarkan juga TP dalam draf ATP yang bergantung pada CP tersebut (tanpa menghapus Master TP)
      const nextCpSet = new Set(nextCps);
      const retainedItems = prev.items.filter((it) => nextCpSet.has(it.cpId));
      const retainedTpIds = new Set(retainedItems.map((it) => it.tpId));
      const reindexedItems = retainedItems
        .sort((a, b) => a.order - b.order)
        .map((it, idx) => ({
          ...it,
          order: idx + 1,
          prerequisiteTpIds: it.prerequisiteTpIds.filter((pid) =>
            retainedTpIds.has(pid)
          ),
        }));

      return {
        ...prev,
        selectedCpIds: nextCps,
        items: reindexedItems,
      };
    });
  };

  const handleToggleTp = (tpId: string) => {
    const tpRef = tpCatalogForContext.find((t) => t.tpId === tpId);
    if (!tpRef) return;
    if (tpRef.status !== 'APPROVED') {
      addToast({
        variant: 'warning',
        title: 'TP belum disetujui',
        description: `TP ${tpRef.code} berstatus ${tpRef.status}. Hanya TP berstatus APPROVED yang dapat dimasukkan ke ATP.`,
      });
      return;
    }

    setDraft((prev) => {
      const exists = prev.items.some((it) => it.tpId === tpId);
      if (exists) {
        const remaining = prev.items
          .filter((it) => it.tpId !== tpId)
          .sort((a, b) => a.order - b.order);
        const remainingTpIds = new Set(remaining.map((it) => it.tpId));
        const normalized = remaining.map((it, idx) => ({
          ...it,
          order: idx + 1,
          prerequisiteTpIds: it.prerequisiteTpIds.filter((pid) =>
            remainingTpIds.has(pid)
          ),
        }));
        return {
          ...prev,
          items: atpService.evaluateFlowItems(normalized, snapshotsByTpId),
        };
      }

      const rawTp = tpRawById.get(tpId);
      const firstStageId = prev.stages[0]?.id ?? '';
      const newItem: AtpTpItem = {
        id: `atpi-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        tpId: tpRef.tpId,
        tpCode: tpRef.code,
        tpVersion: rawTp?.version ?? 'v1.0',
        cpId: tpRef.cpId,
        cpCode: tpRef.cpCode,
        stageId: firstStageId,
        order: prev.items.length + 1,
        estimatedHours: 6,
        progressionNote: `Penguasaan ${tpRef.title.toLowerCase()} sesuai cakupan ${tpRef.materialScope}.`,
        sequenceMode: 'TEACHER_CUSTOM',
        recommendationReason: 'Ditambahkan oleh guru ke dalam alur ATP.',
        prerequisiteTpIds: [],
      };
      const nextItems = [...prev.items, newItem];
      return {
        ...prev,
        items: atpService.evaluateFlowItems(nextItems, snapshotsByTpId),
      };
    });
  };

  // ==================== MANAJEMEN TAHAPAN ====================

  const handleAddStage = () => {
    const clean = stageNewName.trim();
    if (!clean) {
      addToast({
        variant: 'warning',
        title: 'Nama tahapan kosong',
        description: 'Masukkan nama tahapan pembelajaran sebelum menambahkan.',
      });
      return;
    }
    setDraft((prev) => ({
      ...prev,
      stages: [
        ...prev.stages,
        {
          id: `stage-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
          name: clean,
          order: prev.stages.length + 1,
          semesterHint: stageNewSemester,
          progressionDescription:
            'Tahapan lanjutan penguasaan kompetensi secara bertahap.',
        },
      ],
    }));
    setStageNewName('');
  };

  const handleUpdateStage = (
    stageId: string,
    patch: Partial<AtpLearningStage>
  ) => {
    setDraft((prev) => ({
      ...prev,
      stages: prev.stages.map((st) =>
        st.id === stageId ? { ...st, ...patch } : st
      ),
    }));
  };

  const handleMoveStage = (stageId: string, dir: -1 | 1) => {
    setDraft((prev) => {
      const list = [...prev.stages].sort((a, b) => a.order - b.order);
      const idx = list.findIndex((s) => s.id === stageId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return {
        ...prev,
        stages: list.map((s, i) => ({ ...s, order: i + 1 })),
      };
    });
  };

  const handleDeleteStage = (stageId: string) => {
    if (draft.stages.length <= 1) {
      addToast({
        variant: 'warning',
        title: 'Minimal 1 tahapan',
        description: 'Dokumen ATP harus memiliki minimal 1 tahapan pembelajaran.',
      });
      return;
    }
    setDraft((prev) => {
      const remaining = prev.stages
        .filter((s) => s.id !== stageId)
        .sort((a, b) => a.order - b.order)
        .map((s, i) => ({ ...s, order: i + 1 }));
      const fallbackId = remaining[0].id;
      const updatedItems = prev.items.map((it) =>
        it.stageId === stageId ? { ...it, stageId: fallbackId } : it
      );
      return {
        ...prev,
        stages: remaining,
        items: updatedItems,
      };
    });
  };

  // ==================== MANAJEMEN URUTAN ALUR & PRASYARAT ====================

  const reorderItems = (nextOrdered: AtpTpItem[], touchedItemId?: string) => {
    const mapped = nextOrdered.map((it, idx) => ({
      ...it,
      order: idx + 1,
      sequenceMode:
        it.id === touchedItemId
          ? ('TEACHER_CUSTOM' as const)
          : it.sequenceMode,
      recommendationReason:
        it.id === touchedItemId
          ? 'Posisi disesuaikan manual oleh guru pada penyusun alur.'
          : it.recommendationReason,
    }));
    const evaluated = atpService.evaluateFlowItems(mapped, snapshotsByTpId);
    setDraft((prev) => ({
      ...prev,
      items: evaluated,
    }));
  };

  const handleMoveItem = (itemId: string, dir: -1 | 1) => {
    const list = [...sortedItems];
    const idx = list.findIndex((it) => it.id === itemId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    reorderItems(list, itemId);
  };

  const handleDropItem = (targetItemId: string, transferredId?: string) => {
    const sourceId = draggedItemId || transferredId || null;
    if (!sourceId || sourceId === targetItemId) {
      setDraggedItemId(null);
      setDragOverItemId(null);
      return;
    }
    const list = [...sortedItems];
    const fromIdx = list.findIndex((it) => it.id === sourceId);
    const toIdx = list.findIndex((it) => it.id === targetItemId);
    if (fromIdx < 0 || toIdx < 0) {
      setDraggedItemId(null);
      setDragOverItemId(null);
      return;
    }
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    setDraggedItemId(null);
    setDragOverItemId(null);
    reorderItems(list, moved.id);
  };

  const handleUpdateItem = (itemId: string, patch: Partial<AtpTpItem>) => {
    setDraft((prev) => {
      const next = prev.items.map((it) =>
        it.id === itemId
          ? {
              ...it,
              ...patch,
              sequenceMode:
                patch.stageId && patch.stageId !== it.stageId
                  ? ('TEACHER_CUSTOM' as const)
                  : it.sequenceMode,
            }
          : it
      );
      return {
        ...prev,
        items: atpService.evaluateFlowItems(next, snapshotsByTpId),
      };
    });
  };

  const handleTogglePrerequisite = (itemId: string, prereqTpId: string) => {
    const currentItem = draft.items.find((it) => it.id === itemId);
    if (!currentItem || currentItem.tpId === prereqTpId) return;

    const alreadyLinked = currentItem.prerequisiteTpIds.includes(prereqTpId);
    const nextPrereqs = alreadyLinked
      ? currentItem.prerequisiteTpIds.filter((id) => id !== prereqTpId)
      : [...currentItem.prerequisiteTpIds, prereqTpId];

    const candidateItems = draft.items.map((it) =>
      it.id === itemId ? { ...it, prerequisiteTpIds: nextPrereqs } : it
    );

    if (!alreadyLinked) {
      const graphCheck = analyzeDependencyGraph(candidateItems);
      if (graphCheck.hasCycle) {
        const cycleCodes = candidateItems
          .filter((it) => graphCheck.cycleNodes.includes(it.tpId))
          .map((it) => it.tpCode);
        addToast({
          variant: 'danger',
          title: 'Prasyarat melingkar ditolak',
          description: `Menambahkan prasyarat ini membentuk siklus melingkar (${cycleCodes.join(' ↔ ')}). Pilih prasyarat asiklik.`,
        });
        return;
      }
    }

    setDraft((prev) => ({
      ...prev,
      items: atpService.evaluateFlowItems(candidateItems, snapshotsByTpId),
    }));
  };

  const handleApplyDeterministicProgression = () => {
    const result = atpService.recommendProgression({
      items: draft.items,
      stageIds: sortedStages.map((s) => s.id),
      snapshotsByTpId,
    });
    if (result.hasCycle) {
      addToast({
        variant: 'danger',
        title: 'Tidak dapat merekomendasikan alur',
        description: result.ruleSummary,
      });
      return;
    }
    setLastRuleSummary(result.ruleSummary);
    setDraft((prev) => ({
      ...prev,
      items: result.orderedItems,
    }));
    addToast({
      variant: 'success',
      title: 'Rekomendasi alur lokal diterapkan',
      description: `${result.orderedItems.length} TP diurutkan secara deterministik (0-token AI).`,
    });
  };

  // ==================== SIMPAN, AJUKAN TINJAUAN, SETUJUI ====================

  const persistDraft = (customNote?: string): string | null => {
    const res = editingAtp
      ? atpService.updateAtp(editingAtp.id, draft, actor, {
          changeNote: customNote || changeNote || undefined,
        })
      : atpService.createAtp(draft, actor);

    if (!res.ok) {
      if (
        editingAtp &&
        res.message === 'Tidak ada perubahan dokumen ATP untuk disimpan.'
      ) {
        return editingAtp.id;
      }
      addToast({
        variant: 'warning',
        title: 'Gagal menyimpan ATP',
        description: res.message,
      });
      return null;
    }

    addToast({
      variant: 'success',
      title: editingAtp ? 'Perubahan ATP disimpan' : 'Draf ATP dibuat',
      description: res.message,
    });
    return res.atp?.id ?? editingAtp?.id ?? null;
  };

  const handleSaveDraftClick = () => {
    const savedId = persistDraft();
    if (savedId) onSaved(savedId);
  };

  const handleSubmitReviewClick = () => {
    const savedId = persistDraft('Persiapan pengajuan tinjauan ATP.');
    if (!savedId) return;
    const res = atpService.submitForReview(savedId, actor);
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok ? 'ATP diajukan untuk tinjauan' : 'Pengajuan ditolak',
      description: res.message,
    });
    if (res.ok) onSaved(savedId);
  };

  const handleApproveClick = () => {
    if (!validation.canApprove) {
      addToast({
        variant: 'danger',
        title: 'Persetujuan ATP diblokir',
        description:
          'Selesaikan seluruh error validasi terlebih dahulu sebelum menyetujui ATP.',
      });
      return;
    }
    const savedId = persistDraft('Finalisasi sebelum persetujuan ATP.');
    if (!savedId) return;
    const res = atpService.approveAtp(savedId, actor);
    addToast({
      variant: res.ok ? 'success' : 'danger',
      title: res.ok ? 'ATP resmi disetujui' : 'Persetujuan ATP gagal',
      description: res.message,
    });
    if (res.ok) onSaved(savedId);
  };

  const handleMarkRevisedClick = () => {
    if (!editingAtp) return;
    const res = atpService.markRevised(
      editingAtp.id,
      actor,
      changeNote || 'Ditandai perlu revisi oleh penyusun ATP.'
    );
    addToast({
      variant: res.ok ? 'info' : 'warning',
      title: res.ok ? 'Status ATP diperbarui' : 'Gagal mengubah status',
      description: res.message,
    });
    if (res.ok) onSaved(editingAtp.id);
  };

  const handleArchiveClick = () => {
    if (!editingAtp) return;
    const res = atpService.archiveAtp(editingAtp.id, actor);
    addToast({
      variant: res.ok ? 'info' : 'warning',
      title: res.ok ? 'ATP diarsipkan' : 'Gagal mengarsipkan',
      description: res.message,
    });
    if (res.ok) onSaved(editingAtp.id);
  };

  const contextErrors = validation.issues.filter(
    (i) =>
      i.severity === 'ERROR' &&
      (i.code === 'CP_CONTEXT_MISMATCH' || i.code === 'TP_CONTEXT_MISMATCH')
  );
  const errorIssues = validation.issues.filter((i) => i.severity === 'ERROR');
  const warningIssues = validation.issues.filter((i) => i.severity === 'WARNING');
  const infoIssues = validation.issues.filter((i) => i.severity === 'INFO');

  const mappedSubjectIdsForCurriculum = useMemo(
    () =>
      new Set(
        structures
          .filter(
            (st) =>
              st.curriculumId === draft.curriculumId &&
              st.phase === draft.phase
          )
          .map((st) => st.subjectId)
      ),
    [structures, draft.curriculumId, draft.phase]
  );

  return (
    <div className="space-y-5">
      {/* Header & Navigasi Langkah 1-5 */}
      <Card
        title={
          editingAtp
            ? `Sunting ATP · ${editingAtp.code} (${editingAtp.version})`
            : 'Penyusunan Dokumen ATP Baru (Builder 5-Tahap)'
        }
        description={
          editingAtp
            ? `Status saat ini: ${formatAtpStatusLabel(editingAtp.status)}. Perubahan signifikan akan mencatat versi historis baru secara otomatis.`
            : 'Susun ATP terstruktur dari Kurikulum, CP, dan Master TP berstatus Disetujui tanpa menduplikasi data master.'
        }
        action={
          <Button variant="outline" size="sm" onClick={onCancel}>
            Kembali ke Daftar
          </Button>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          {STEPS.map((st) => {
            const active = step === st.step;
            return (
              <button
                key={st.step}
                type="button"
                onClick={() => setStep(st.step)}
                className={cn(
                  'rounded-md border px-3 py-2.5 text-left transition-colors cursor-pointer',
                  active
                    ? 'border-[#1E3A8A] bg-slate-50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                )}
              >
                <p
                  className={cn(
                    'text-xs font-semibold',
                    active ? 'text-[#1E3A8A]' : 'text-slate-800'
                  )}
                >
                  {st.title}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">{st.subtitle}</p>
              </button>
            );
          })}
        </div>
      </Card>

      {contextErrors.length > 0 && (
        <Alert
          variant="danger"
          title="Ketidakcocokan Konteks Kurikulum / Mapel / Fase"
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={handleCleanupMismatchedReferences}
            >
              Sesuaikan CP & TP ke Konteks Baru
            </Button>
          }
        >
          {contextErrors[0].message} Anda dapat menyesuaikan otomatis daftar CP
          dan TP agar cocok dengan identitas ATP saat ini.
        </Alert>
      )}

      {/* TAHAP 1: IDENTITAS ATP */}
      {step === 1 && (
        <Card
          title="Tahap 1 — Identitas & Konteks Kurikulum ATP"
          description="Pilih kurikulum aktif jenjang sekolah, mata pelajaran, fase pembelajaran, kode unik, judul, dan tahun ajaran."
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Select
                label="Kurikulum Rujukan"
                required
                value={draft.curriculumId}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    curriculumId: e.target.value,
                  }))
                }
                options={unlockedCurriculums.map((c) => ({
                  value: c.id,
                  label: `${c.code} — ${c.name}`,
                }))}
              />
              <Select
                label="Mata Pelajaran"
                required
                value={draft.subjectId}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, subjectId: e.target.value }))
                }
                options={activeSubjects.map((s) => ({
                  value: s.id,
                  label: mappedSubjectIdsForCurriculum.has(s.id)
                    ? `${s.name} (${s.code})`
                    : `${s.name} (${s.code}) · Di luar struktur fase`,
                }))}
              />
              <Select
                label="Fase Pembelajaran"
                required
                value={draft.phase}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, phase: e.target.value }))
                }
                options={phases.map((p) => ({
                  value: p,
                  label: `${p} (Jenjang ${lockedLevel})`,
                }))}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Input
                  label="Kode ATP"
                  required
                  placeholder="Mis. ATP-MTK-B-2026"
                  value={draft.code}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      code: e.target.value.toUpperCase(),
                    }))
                  }
                />
                {!editingAtp && (
                  <button
                    type="button"
                    onClick={handleSuggestCode}
                    className="text-[11px] font-medium text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    Isi kode & judul otomatis dari konteks
                  </button>
                )}
              </div>
              <Input
                label="Tahun Ajaran"
                required
                placeholder="2026/2027"
                value={draft.academicYear}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    academicYear: e.target.value,
                  }))
                }
              />
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <p className="text-[11px] text-slate-500">Jenjang Terkunci</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {lockedLevel} · {cpCatalog.length} CP &{' '}
                  {
                    tpCatalogForContext.filter((t) => t.status === 'APPROVED')
                      .length
                  }{' '}
                  TP Disetujui tersedia
                </p>
              </div>
            </div>

            <Input
              label="Judul Dokumen ATP"
              required
              placeholder="Mis. Alur Tujuan Pembelajaran Matematika Fase B"
              value={draft.title}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, title: e.target.value }))
              }
            />

            <Textarea
              label="Deskripsi & Rasional ATP"
              rows={3}
              placeholder="Jelaskan pendekatan progresi belajar, fokus kompetensi fase, dan konteks kelas..."
              value={draft.description}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, description: e.target.value }))
              }
            />
          </div>
        </Card>
      )}

      {/* TAHAP 2: PEMILIHAN CP */}
      {step === 2 && (
        <Card
          title={`Tahap 2 — Pemilihan Capaian Pembelajaran (${draft.selectedCpIds.length} dipilih)`}
          description={`Menampilkan katalog CP resmi dari CpService untuk ${draft.phase}. Hanya CP yang sesuai kurikulum, mata pelajaran, dan fase dapat dirujuk.`}
        >
          {cpCatalog.length === 0 ? (
            <EmptyState
              title="Belum ada CP untuk kombinasi Kurikulum, Mapel, dan Fase ini"
              description="Periksa identitas di Tahap 1 atau pastikan CP sudah disetujui dan aktif pada Modul Capaian Pembelajaran."
            />
          ) : (
            <div className="space-y-2.5">
              {cpCatalog.map((cp) => {
                const checked = draft.selectedCpIds.includes(cp.cpId);
                return (
                  <label
                    key={cp.cpId}
                    className={cn(
                      'flex items-start gap-3 rounded-md border p-3.5 cursor-pointer transition-colors',
                      checked
                        ? 'border-[#1E3A8A] bg-slate-50'
                        : 'border-slate-200 bg-white hover:bg-slate-50/70'
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleCp(cp.cpId)}
                      className="mt-1 h-4 w-4 accent-[#1E3A8A] cursor-pointer"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-slate-900">
                          {cp.code}
                        </span>
                        <Badge variant="neutral">{cp.version}</Badge>
                        <Badge variant="info">{cp.element}</Badge>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {cp.description}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400">
                        ID Referensi: {cp.cpId}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* TAHAP 3: PEMILIHAN TP BERSTATUS APPROVED */}
      {step === 3 && (
        <Card
          title={`Tahap 3 — Pemilihan Tujuan Pembelajaran Disetujui (${draft.items.length} masuk alur)`}
          description="ATP hanya mengambil referensi dari Master TP berstatus APPROVED (Disetujui) pada CP terpilih. Penambahan atau penghapusan di sini tidak menggandakan atau menghapus Master TP."
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={onNavigateToTp}
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Kelola & Setujui Master TP
            </Button>
          }
        >
          {draft.selectedCpIds.length === 0 ? (
            <EmptyState
              title="Pilih minimal 1 CP di Tahap 2 terlebih dahulu"
              description="Daftar TP yang muncul akan disaring sesuai CP rujukan yang dipilih untuk menjaga konsistensi kurikulum."
              action={
                <Button size="sm" onClick={() => setStep(2)}>
                  Kembali ke Tahap 2
                </Button>
              }
            />
          ) : tpCatalogForSelectedCps.length === 0 ? (
            <EmptyState
              title="Belum ada TP untuk CP terpilih"
              description="Buat atau hasilkan TP melalui Modul Tujuan Pembelajaran terlebih dahulu, lalu setujui statusnya menjadi APPROVED."
              action={
                <Button size="sm" onClick={onNavigateToTp}>
                  Buka Modul TP
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {tpCatalogForSelectedCps.map((tp) => {
                const isApproved = tp.status === 'APPROVED';
                const inAtp = selectedTpIdSet.has(tp.tpId);
                const resolvedRaw = tpRawById.get(tp.tpId);
                return (
                  <label
                    key={tp.tpId}
                    className={cn(
                      'flex items-start gap-3 rounded-md border p-3.5 transition-colors',
                      !isApproved
                        ? 'border-slate-200 bg-slate-50/70 opacity-75 cursor-not-allowed'
                        : inAtp
                          ? 'border-[#1E3A8A] bg-slate-50 cursor-pointer'
                          : 'border-slate-200 bg-white hover:bg-slate-50/70 cursor-pointer'
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={inAtp}
                      disabled={!isApproved}
                      onChange={() => handleToggleTp(tp.tpId)}
                      className="mt-1 h-4 w-4 accent-[#1E3A8A] disabled:cursor-not-allowed"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-slate-900">
                          {tp.code}
                        </span>
                        <Badge variant={isApproved ? 'success' : 'warning'}>
                          {isApproved ? 'Disetujui (APPROVED)' : tp.status}
                        </Badge>
                        <Badge variant="neutral">CP: {tp.cpCode}</Badge>
                        <Badge variant="info">{tp.complexity}</Badge>
                        {resolvedRaw && (
                          <Badge variant="neutral">
                            {resolvedRaw.bloomLevel} · {resolvedRaw.soloLevel}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-slate-900">
                        {tp.title}
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {tp.formulation}
                      </p>
                      <div className="flex items-center gap-3 flex-wrap text-[11px] text-slate-500">
                        <span>Elemen: {tp.element}</span>
                        {resolvedRaw && resolvedRaw.linkedAtpCount > 0 && (
                          <span>
                            Dirujuk pada ATP: {resolvedRaw.linkedAtpCodes.join(', ')}
                          </span>
                        )}
                        {!isApproved && (
                          <span className="text-amber-800 font-medium">
                            Tidak dapat dipilih sebelum disetujui di Modul TP.
                          </span>
                        )}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* TAHAP 4: PENYUSUNAN ALUR, TAHAPAN & PRASYARAT */}
      {step === 4 && (
        <div className="space-y-4">
          {/* Sub-panel A: Tahapan Pembelajaran */}
          <Card
            title={`Tahapan Pembelajaran (${sortedStages.length} Tahap)`}
            description="Kelompokkan alur belajar ke dalam tahapan beserta deskripsi progresinya."
          >
            <div className="space-y-3">
              {sortedStages.map((stage, idx) => (
                <div
                  key={stage.id}
                  className="rounded-md border border-slate-200 bg-slate-50/50 p-3 space-y-2.5"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                    <div className="md:col-span-6">
                      <Input
                        label={`Nama Tahap #${idx + 1}`}
                        value={stage.name}
                        onChange={(e) =>
                          handleUpdateStage(stage.id, { name: e.target.value })
                        }
                      />
                    </div>
                    <div className="md:col-span-3">
                      <Select
                        label="Pemetaan Semester"
                        value={stage.semesterHint ?? 'Ganjil'}
                        onChange={(e) =>
                          handleUpdateStage(stage.id, {
                            semesterHint: e.target.value as
                              | 'Ganjil'
                              | 'Genap'
                              | 'Lintas Semester',
                          })
                        }
                        options={[
                          { value: 'Ganjil', label: 'Semester Ganjil' },
                          { value: 'Genap', label: 'Semester Genap' },
                          {
                            value: 'Lintas Semester',
                            label: 'Lintas Semester',
                          },
                        ]}
                      />
                    </div>
                    <div className="md:col-span-3 flex items-center justify-end gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={idx === 0}
                        onClick={() => handleMoveStage(stage.id, -1)}
                        aria-label={`Naikkan ${stage.name}`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={idx === sortedStages.length - 1}
                        onClick={() => handleMoveStage(stage.id, 1)}
                        aria-label={`Turunkan ${stage.name}`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-700 hover:bg-red-50"
                        disabled={sortedStages.length <= 1}
                        onClick={() => handleDeleteStage(stage.id)}
                        aria-label={`Hapus ${stage.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                  <Input
                    label="Deskripsi Progresi Tahapan"
                    placeholder="Jelaskan perkembangan kompetensi yang dicapai pada tahapan ini..."
                    value={stage.progressionDescription}
                    onChange={(e) =>
                      handleUpdateStage(stage.id, {
                        progressionDescription: e.target.value,
                      })
                    }
                  />
                </div>
              ))}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 pt-1 border-t border-slate-200">
                <div className="flex-1">
                  <Input
                    label="Tambah Tahapan Baru"
                    placeholder="Mis. Tahap 4 — Pengayaan & Proyek Kolaboratif"
                    value={stageNewName}
                    onChange={(e) => setStageNewName(e.target.value)}
                  />
                </div>
                <div className="w-full sm:w-44">
                  <Select
                    label="Semester"
                    value={stageNewSemester}
                    onChange={(e) =>
                      setStageNewSemester(
                        e.target.value as 'Ganjil' | 'Genap' | 'Lintas Semester'
                      )
                    }
                    options={[
                      { value: 'Ganjil', label: 'Semester Ganjil' },
                      { value: 'Genap', label: 'Semester Genap' },
                      { value: 'Lintas Semester', label: 'Lintas Semester' },
                    ]}
                  />
                </div>
                <Button
                  size="md"
                  variant="outline"
                  onClick={handleAddStage}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  Tambah Tahap
                </Button>
              </div>
            </div>
          </Card>

          {/* Sub-panel B: Susun Urutan TP, Drag & Drop, Prasyarat & Mesin Progresi Lokal */}
          <Card
            title={`Susun Alur TP & Prasyarat (${sortedItems.length} TP)`}
            description="Seret baris atau gunakan tombol Atas/Bawah untuk mengurutkan alur pembelajaran. Tetapkan tahapan, estimasi JP, catatan progresi, serta prasyarat antar-TP."
            action={
              <Button
                size="sm"
                variant="outline"
                disabled={sortedItems.length === 0}
                onClick={handleApplyDeterministicProgression}
                leftIcon={<Sparkles className="w-3.5 h-3.5 text-[#1E3A8A]" />}
              >
                Rekomendasikan Urutan Alur (Lokal · 0-Token AI)
              </Button>
            }
          >
            {lastRuleSummary && (
              <Alert variant="info" className="mb-4" title="Hasil Mesin Progresi Lokal">
                {lastRuleSummary}
              </Alert>
            )}

            {dependencyGraph.hasCycle && (
              <Alert variant="danger" className="mb-4" title="Siklus Prasyarat Terdeteksi">
                Terdapat ketergantungan melingkar. Hapus salah satu prasyarat
                sebelum melanjutkan.
              </Alert>
            )}

            {sortedItems.length === 0 ? (
              <EmptyState
                title="Belum ada TP di dalam alur ATP"
                description="Pilih minimal 1 TP berstatus Disetujui (APPROVED) di Tahap 3 terlebih dahulu."
                action={
                  <Button size="sm" onClick={() => setStep(3)}>
                    Pilih TP di Tahap 3
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {sortedItems.map((item, idx) => {
                  const tpMeta = tpRawById.get(item.tpId);
                  const tpSnap = snapshotsByTpId.get(item.tpId);
                  const otherItems = sortedItems.filter(
                    (other) => other.tpId !== item.tpId
                  );
                  const hasOrderMismatch = mismatchOrderSet.has(item.id);

                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedItemId(item.id);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', item.id);
                      }}
                      onDragEnter={() => {
                        if (draggedItemId && draggedItemId !== item.id) {
                          setDragOverItemId(item.id);
                        }
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropItem(
                          item.id,
                          e.dataTransfer.getData('text/plain')
                        );
                      }}
                      onDragEnd={() => {
                        setDraggedItemId(null);
                        setDragOverItemId(null);
                      }}
                      className={cn(
                        'rounded-md border p-3.5 bg-white transition-colors space-y-3',
                        draggedItemId === item.id
                          ? 'border-[#1E3A8A] bg-slate-50 opacity-80'
                          : dragOverItemId === item.id
                            ? 'border-[#1E3A8A] ring-2 ring-[#1E3A8A]/20 bg-blue-50/30'
                            : hasOrderMismatch
                              ? 'border-amber-300 bg-amber-50/30'
                              : 'border-slate-200'
                      )}
                    >
                      {/* Baris Judul Item & Kontrol Urutan */}
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span
                            className="mt-0.5 text-slate-400 cursor-grab shrink-0"
                            title="Seret untuk mengubah urutan"
                          >
                            <GripVertical className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                                #{String(item.order).padStart(2, '0')}
                              </span>
                              <span className="font-mono text-xs font-semibold text-[#1E3A8A]">
                                {item.tpCode}
                              </span>
                              <Badge variant={getSequenceBadgeVariant(item.sequenceMode)}>
                                {formatAtpSequenceModeLabel(item.sequenceMode)}
                              </Badge>
                              <Badge variant="neutral">
                                {tpMeta?.complexity ?? tpSnap?.complexity ?? 'MENENGAH'} ·{' '}
                                {tpMeta?.bloomLevel ?? tpSnap?.bloomLevel ?? 'C2'} ·{' '}
                                {tpMeta?.soloLevel ?? tpSnap?.soloLevel ?? 'MULTISTRUCTURAL'}
                              </Badge>
                              {hasOrderMismatch && (
                                <Badge variant="warning">
                                  Prasyarat berada lebih akhir
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs font-semibold text-slate-900">
                              {tpMeta?.title ?? tpSnap?.title ?? item.tpCode}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Alasan urutan: {item.recommendationReason}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={idx === 0}
                            onClick={() => handleMoveItem(item.id, -1)}
                            aria-label={`Naikkan ${item.tpCode}`}
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={idx === sortedItems.length - 1}
                            onClick={() => handleMoveItem(item.id, 1)}
                            aria-label={`Turunkan ${item.tpCode}`}
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-700 hover:bg-red-50"
                            title="Keluarkan dari ATP (Master TP tetap aman)"
                            onClick={() => handleToggleTp(item.tpId)}
                            aria-label={`Keluarkan ${item.tpCode} dari ATP`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>

                      {/* Pengaturan Tahap, JP & Catatan Progresi */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                        <div className="md:col-span-4">
                          <Select
                            label="Tahapan Pembelajaran"
                            value={item.stageId}
                            onChange={(e) =>
                              handleUpdateItem(item.id, {
                                stageId: e.target.value,
                              })
                            }
                            options={sortedStages.map((s) => ({
                              value: s.id,
                              label: `${s.order}. ${s.name}`,
                            }))}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <Input
                            label="Estimasi JP"
                            type="number"
                            min={1}
                            max={120}
                            value={String(item.estimatedHours)}
                            onChange={(e) =>
                              handleUpdateItem(item.id, {
                                estimatedHours: Math.max(
                                  1,
                                  Number(e.target.value) || 1
                                ),
                              })
                            }
                          />
                        </div>
                        <div className="md:col-span-6">
                          <Input
                            label="Catatan Progresi Item"
                            placeholder="Jelaskan posisi belajar TP ini dalam alur..."
                            value={item.progressionNote}
                            onChange={(e) =>
                              handleUpdateItem(item.id, {
                                progressionNote: e.target.value,
                              })
                            }
                          />
                        </div>
                      </div>

                      {/* Pemetaan Prasyarat Eksplisit */}
                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                        <p className="text-[11px] font-medium text-slate-700 flex items-center gap-1.5">
                          <GitBranch className="w-3.5 h-3.5 text-[#1E3A8A]" />
                          Prasyarat Eksplisit (TP yang harus dikuasai sebelum TP ini):
                        </p>
                        {otherItems.length === 0 ? (
                          <p className="text-[11px] text-slate-500">
                            Tambahkan minimal 2 TP untuk menetapkan relasi prasyarat.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {otherItems.map((candidate) => {
                              const selected =
                                item.prerequisiteTpIds.includes(candidate.tpId);
                              return (
                                <button
                                  key={candidate.tpId}
                                  type="button"
                                  onClick={() =>
                                    handleTogglePrerequisite(
                                      item.id,
                                      candidate.tpId
                                    )
                                  }
                                  className={cn(
                                    'px-2 py-1 rounded border text-[11px] font-mono cursor-pointer transition-colors',
                                    selected
                                      ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                                  )}
                                >
                                  {selected ? '✓ ' : '+ '}#{candidate.order}{' '}
                                  {candidate.tpCode}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAHAP 5: REVIEW, VALIDASI & PERSETUJUAN */}
      {step === 5 && (
        <div className="space-y-4">
          <Alert variant="info" title="Catatan Pedagogis & Kebijakan Lokal">
            Mesin progresi dan validasi bekerja secara deterministik pada aturan
            kurikulum lokal (0-token AI, tanpa API AI eksternal). Keputusan akhir
            urutan, tahapan, dan persetujuan ATP tetap berada pada guru dan
            koordinator kurikulum.
          </Alert>

          <Card
            title="Ringkasan Validasi Konsistensi ATP"
            description="Persetujuan (APPROVE) diblokir apabila masih terdapat ERROR, sementara WARNING tetap dapat disetujui dengan catatan."
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] text-slate-500">Error Penghalang</p>
                  <p
                    className={cn(
                      'text-lg font-semibold mt-0.5',
                      errorIssues.length > 0 ? 'text-red-700' : 'text-emerald-700'
                    )}
                  >
                    {formatNumberID(errorIssues.length)}
                  </p>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] text-slate-500">Peringatan Pedagogis</p>
                  <p className="text-lg font-semibold text-amber-700 mt-0.5">
                    {formatNumberID(warningIssues.length)}
                  </p>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] text-slate-500">Informasi Tambahan</p>
                  <p className="text-lg font-semibold text-slate-800 mt-0.5">
                    {formatNumberID(infoIssues.length)}
                  </p>
                </div>
              </div>

              {errorIssues.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-red-800 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" />
                    Error Validasi (Wajib Diperbaiki Sebelum Disetujui)
                  </p>
                  {errorIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className="rounded-md border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-red-900"
                    >
                      <span className="font-mono font-semibold mr-2">
                        [{issue.section}]
                      </span>
                      {issue.message}
                    </div>
                  ))}
                </div>
              )}

              {warningIssues.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    Peringatan (Dapat Disetujui dengan Tinjauan Guru)
                  </p>
                  {warningIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className="rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900"
                    >
                      <span className="font-mono font-semibold mr-2">
                        [{issue.section}]
                      </span>
                      {issue.message}
                    </div>
                  ))}
                </div>
              )}

              {infoIssues.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-[#1E3A8A]" />
                    Informasi Sinkronisasi
                  </p>
                  {infoIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
                    >
                      <span className="font-mono font-semibold mr-2">
                        [{issue.section}]
                      </span>
                      {issue.message}
                    </div>
                  ))}
                </div>
              )}

              {validation.canApprove && errorIssues.length === 0 && (
                <Alert variant="success" title="Siap untuk Pengajuan & Persetujuan">
                  Seluruh konsistensi kurikulum, CP rujukan, TP berstatus APPROVED,
                  dan graf prasyarat asiklik telah tervalidasi.
                </Alert>
              )}

              {editingAtp && (
                <Input
                  label="Catatan Perubahan Versi (Opsional)"
                  placeholder="Mis. Penyesuaian prasyarat materi operasi hitung ke tahap 2"
                  value={changeNote}
                  onChange={(e) => setChangeNote(e.target.value)}
                />
              )}
            </div>
          </Card>

          <Card
            title="Pratinjau Alur Pembelajaran"
            description={`${draft.code || 'KODE-ATP'} · ${draft.selectedCpIds.length} CP · ${sortedStages.length} Tahapan · ${sortedItems.length} TP (${sortedItems.reduce((s, i) => s + i.estimatedHours, 0)} JP)`}
          >
            <div className="space-y-3">
              {sortedStages.map((stage) => {
                const stageItems = sortedItems.filter(
                  (it) => it.stageId === stage.id
                );
                return (
                  <div
                    key={stage.id}
                    className="rounded-md border border-slate-200 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-xs font-semibold text-slate-900">
                        {stage.order}. {stage.name}
                      </p>
                      <Badge variant="neutral">
                        {stage.semesterHint ?? 'Ganjil'} · {stageItems.length} TP
                      </Badge>
                    </div>
                    {stage.progressionDescription && (
                      <p className="text-xs text-slate-600">
                        {stage.progressionDescription}
                      </p>
                    )}
                    {stageItems.length === 0 ? (
                      <p className="text-[11px] text-slate-400 italic">
                        Belum ada TP pada tahapan ini.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 border-t border-slate-100 pt-1">
                        {stageItems.map((it) => {
                          const tpMeta = tpRawById.get(it.tpId);
                          const prereqLabels = it.prerequisiteTpIds
                            .map(
                              (pid) =>
                                sortedItems.find((x) => x.tpId === pid)?.tpCode
                            )
                            .filter(Boolean);
                          return (
                            <div
                              key={it.id}
                              className="py-1.5 flex items-start justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-slate-900">
                                  <span className="font-mono text-[#1E3A8A] mr-1.5">
                                    #{it.order} {it.tpCode}
                                  </span>
                                  {tpMeta?.title ?? ''}
                                </p>
                                {prereqLabels.length > 0 && (
                                  <p className="text-[11px] text-slate-500">
                                    Prasyarat: {prereqLabels.join(', ')}
                                  </p>
                                )}
                              </div>
                              <span className="font-mono text-xs text-slate-700 shrink-0 tabular-nums">
                                {it.estimatedHours} JP
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* Footer Navigasi & Aksi Simpan/Setujui */}
      <div className="rounded-lg border border-slate-200 bg-white px-5 py-3.5 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1) as BuilderStep)}
            leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
          >
            Sebelumnya
          </Button>
          {step < 5 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setStep((s) => Math.min(5, s + 1) as BuilderStep)}
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Lanjut Tahap {step + 1}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            variant="outline"
            onClick={handleSaveDraftClick}
            leftIcon={<Save className="w-3.5 h-3.5" />}
          >
            Simpan Draf
          </Button>

          {editingAtp && editingAtp.status !== 'DRAFT' && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleMarkRevisedClick}
            >
              Tandai Revisi
            </Button>
          )}

          {editingAtp && !editingAtp.archived && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleArchiveClick}
              leftIcon={<Archive className="w-3.5 h-3.5" />}
            >
              Arsipkan
            </Button>
          )}

          <Button
            size="sm"
            variant="outline"
            disabled={!validation.canApprove}
            onClick={handleSubmitReviewClick}
            leftIcon={<Send className="w-3.5 h-3.5" />}
          >
            Ajukan Tinjauan
          </Button>

          <Button
            size="sm"
            disabled={!validation.canApprove}
            onClick={handleApproveClick}
            leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
          >
            Setujui ATP
          </Button>
        </div>
      </div>
    </div>
  );
}
