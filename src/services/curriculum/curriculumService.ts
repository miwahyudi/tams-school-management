import type {
  CurriculumAuditActionType,
  CurriculumAuditEntry,
  CurriculumEntity,
  CurriculumFormInput,
  CurriculumModuleState,
  CurriculumStatus,
  CurriculumStructureEntry,
  CurriculumStructureFormInput,
  CurriculumSummaryStats,
  CurriculumValidationErrors,
  PhaseGradeStructureSummary,
  ResolvedCurriculumStructure,
  StructureValidationErrors,
  SubjectEntity,
  SubjectFormInput,
  SubjectValidationErrors,
} from '../../types/curriculum';
import type { InstitutionLevel } from '../../types/domain';
import type { FieldChangeDiff } from '../../types/institution';
import {
  institutionService,
  type AuditActor,
} from '../institution/institutionService';
import { learningGroupService } from '../learningGroup/learningGroupService';
import {
  LocalStorageCurriculumRepository,
  type CurriculumRepository,
} from './curriculumRepository';
import {
  buildCreateCurriculumDiffs,
  buildCreateSubjectDiffs,
  computeCurriculumDiffs,
  computeStructureDiffs,
  computeSubjectDiffs,
  formatCurriculumStatusLabel,
  formatSubjectGroupLabel,
  formatSubjectRequirementLabel,
  hasValidationErrors,
  normalizeCurriculumInput,
  normalizeStructureInput,
  normalizeSubjectInput,
  validateCurriculumInput,
  validateStructureInput,
  validateSubjectInput,
} from './curriculumValidation';

export interface CurriculumMutationResult<
  TErrors = CurriculumValidationErrors,
> {
  ok: boolean;
  state: CurriculumModuleState;
  errors?: TErrors;
  message?: string;
}

const AUDIT_ACTION_LABELS: Record<CurriculumAuditActionType, string> = {
  TAMBAH_KURIKULUM: 'Penambahan Kurikulum',
  UBAH_IDENTITAS_KURIKULUM: 'Perubahan Identitas Kurikulum',
  UBAH_STATUS_KURIKULUM: 'Perubahan Status Kurikulum',
  ARSIPKAN_KURIKULUM: 'Pengarsipan Kurikulum',
  PULIHKAN_KURIKULUM: 'Pemulihan Kurikulum',
  TAMBAH_MAPEL: 'Penambahan Mata Pelajaran',
  UBAH_MAPEL: 'Perubahan Mata Pelajaran',
  ARSIPKAN_MAPEL: 'Pengarsipan Mata Pelajaran',
  PULIHKAN_MAPEL: 'Pemulihan Mata Pelajaran',
  TAMBAH_STRUKTUR: 'Penambahan Struktur Kurikulum',
  UBAH_STRUKTUR: 'Perubahan Struktur Kurikulum',
  UBAH_ALOKASI_JP: 'Perubahan Alokasi JP',
  HAPUS_STRUKTUR: 'Penghapusan Pemetaan Struktur',
};

function formatNowLabel(now: Date): string {
  const datePart = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);
  const timePart = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return `${datePart} · ${timePart}`;
}

function buildAuditEntry(params: {
  actionType: CurriculumAuditActionType;
  targetId: string;
  targetName: string;
  actor: AuditActor;
  summary: string;
  changes: FieldChangeDiff[];
}): CurriculumAuditEntry {
  const now = new Date();
  return {
    id: `caud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestampIso: now.toISOString(),
    timestampLabel: formatNowLabel(now),
    actionType: params.actionType,
    actionLabel: AUDIT_ACTION_LABELS[params.actionType],
    targetId: params.targetId,
    targetName: params.targetName,
    actorName: params.actor.name,
    actorRole: params.actor.roleLabel,
    summary: params.summary,
    changes: params.changes,
  };
}

type CurriculumListener = (state: CurriculumModuleState) => void;

export class CurriculumService {
  private readonly repository: CurriculumRepository;
  private state: CurriculumModuleState;
  private readonly listeners = new Set<CurriculumListener>();

  constructor(repository: CurriculumRepository) {
    this.repository = repository;
    this.state = this.repository.load();
  }

  getState(): CurriculumModuleState {
    return this.state;
  }

  subscribe(listener: CurriculumListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private commit(nextState: CurriculumModuleState): CurriculumModuleState {
    this.state = nextState;
    this.repository.save(nextState);
    this.listeners.forEach((listener) => listener(nextState));
    return nextState;
  }

  getLockedEducationLevel(): InstitutionLevel {
    return institutionService.getState().profile.level;
  }

  private resolveSubjectLabel = (subjectId: string): string => {
    const found = this.state.subjects.find((s) => s.id === subjectId);
    return found ? `${found.code} — ${found.name}` : subjectId;
  };

  getActiveCurriculum(): CurriculumEntity | null {
    return (
      this.state.curriculums.find((c) => !c.archived && c.status === 'AKTIF') ??
      this.state.curriculums.find((c) => !c.archived) ??
      null
    );
  }

  getResolvedStructures(curriculumId?: string): ResolvedCurriculumStructure[] {
    return this.state.structures
      .filter((st) => !curriculumId || st.curriculumId === curriculumId)
      .map((st) => {
        const cur = this.state.curriculums.find((c) => c.id === st.curriculumId);
        const sub = this.state.subjects.find((s) => s.id === st.subjectId);
        return {
          ...st,
          curriculumCode: cur?.code ?? st.curriculumId,
          curriculumName: cur?.name ?? 'Kurikulum tidak ditemukan',
          subjectCode: sub?.code ?? st.subjectId,
          subjectName: sub?.name ?? 'Mata pelajaran tidak ditemukan',
          subjectArchived: sub?.archived ?? false,
        };
      });
  }

  getSummaryStats(focusCurriculumId?: string): CurriculumSummaryStats {
    const nonArchivedCurriculums = this.state.curriculums.filter(
      (c) => !c.archived
    );
    const archivedCurriculums = this.state.curriculums.filter(
      (c) => c.archived
    );
    const nonArchivedSubjects = this.state.subjects.filter((s) => !s.archived);
    const archivedSubjects = this.state.subjects.filter((s) => s.archived);

    const activeCurriculum = focusCurriculumId
      ? this.state.curriculums.find((c) => c.id === focusCurriculumId) ??
        this.getActiveCurriculum()
      : this.getActiveCurriculum();

    const scopedStructures = activeCurriculum
      ? this.state.structures.filter(
          (st) => st.curriculumId === activeCurriculum.id
        )
      : [];

    // Reference active rombel counts per grade level from LearningGroupService (no data duplication)
    const activeAcademicYearId =
      institutionService.getState().activeAcademicYearId;
    const activeRombels = learningGroupService
      .getResolvedGroups(activeAcademicYearId)
      .filter((g) => !g.archived && g.status === 'AKTIF');

    const groupMap = new Map<string, PhaseGradeStructureSummary>();
    scopedStructures.forEach((entry) => {
      const key = `${entry.phase}::${entry.gradeLevel}`;
      const existing = groupMap.get(key) ?? {
        phase: entry.phase,
        gradeLevel: entry.gradeLevel,
        subjectCount: 0,
        mandatoryCount: 0,
        electiveCount: 0,
        localContentCount: 0,
        totalJp: 0,
        activeRombelCount: activeRombels.filter(
          (g) => g.gradeLevel === entry.gradeLevel
        ).length,
      };
      existing.subjectCount += 1;
      if (entry.requirement === 'WAJIB') existing.mandatoryCount += 1;
      else existing.electiveCount += 1;
      if (entry.isLocalContent) existing.localContentCount += 1;
      existing.totalJp += entry.jpAllocation;
      groupMap.set(key, existing);
    });

    const byPhaseAndGrade = Array.from(groupMap.values()).sort((a, b) => {
      const phaseCmp = a.phase.localeCompare(b.phase, 'id');
      return phaseCmp !== 0
        ? phaseCmp
        : a.gradeLevel.localeCompare(b.gradeLevel, 'id');
    });

    return {
      totalCurriculums: nonArchivedCurriculums.length,
      activeCurriculums: nonArchivedCurriculums.filter(
        (c) => c.status === 'AKTIF'
      ).length,
      inactiveCurriculums: nonArchivedCurriculums.filter(
        (c) => c.status === 'NONAKTIF'
      ).length,
      archivedCurriculums: archivedCurriculums.length,
      totalSubjects: nonArchivedSubjects.length,
      archivedSubjects: archivedSubjects.length,
      activeCurriculumName: activeCurriculum
        ? `${activeCurriculum.code} — ${activeCurriculum.name}`
        : null,
      totalStructureMappings: scopedStructures.length,
      totalWeeklyJp: scopedStructures.reduce(
        (sum, st) => sum + st.jpAllocation,
        0
      ),
      byPhaseAndGrade,
    };
  }

  // ==================== CURRICULUM CRUD ====================

  validateCurriculumDraft(
    input: CurriculumFormInput,
    editingId?: string
  ): CurriculumValidationErrors {
    return validateCurriculumInput(
      input,
      this.state.curriculums,
      this.getLockedEducationLevel(),
      editingId
    );
  }

  previewCreateCurriculumDiffs(input: CurriculumFormInput): FieldChangeDiff[] {
    const normalized = normalizeCurriculumInput(
      input,
      this.getLockedEducationLevel()
    );
    return buildCreateCurriculumDiffs(normalized);
  }

  previewUpdateCurriculumDiffs(
    id: string,
    input: CurriculumFormInput
  ): FieldChangeDiff[] {
    const existing = this.state.curriculums.find((c) => c.id === id);
    if (!existing) return [];
    const normalized = normalizeCurriculumInput(
      input,
      this.getLockedEducationLevel()
    );
    return computeCurriculumDiffs(existing, normalized);
  }

  createCurriculum(
    rawInput: CurriculumFormInput,
    actor: AuditActor
  ): CurriculumMutationResult<CurriculumValidationErrors> {
    const lockedLevel = this.getLockedEducationLevel();
    const errors = this.validateCurriculumDraft(rawInput);
    if (hasValidationErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message:
          'Periksa kembali kode, nama, periode berlaku, dan pastikan tidak ada duplikasi kode kurikulum.',
      };
    }

    const normalized = normalizeCurriculumInput(rawInput, lockedLevel);
    const nowLabel = formatNowLabel(new Date());
    const created: CurriculumEntity = {
      ...normalized,
      id: `cur-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      archived: false,
      archivedAt: null,
      createdAt: nowLabel,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'TAMBAH_KURIKULUM',
      targetId: created.id,
      targetName: created.code,
      actor,
      summary: `Menambahkan kurikulum ${created.name} (${created.code}) untuk jenjang ${created.educationLevel} berlaku mulai ${created.effectiveStartDate}.`,
      changes: buildCreateCurriculumDiffs(normalized),
    });

    const nextState = this.commit({
      ...this.state,
      curriculums: [created, ...this.state.curriculums],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Kurikulum ${created.name} (${created.code}) berhasil ditambahkan.`,
    };
  }

  updateCurriculum(
    id: string,
    rawInput: CurriculumFormInput,
    actor: AuditActor
  ): CurriculumMutationResult<CurriculumValidationErrors> {
    const existing = this.state.curriculums.find((c) => c.id === id);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Data kurikulum tidak ditemukan.',
      };
    }

    const lockedLevel = this.getLockedEducationLevel();
    const errors = this.validateCurriculumDraft(rawInput, id);
    if (hasValidationErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message: 'Periksa kembali kolom kurikulum yang belum valid.',
      };
    }

    const normalized = normalizeCurriculumInput(rawInput, lockedLevel);
    const diffs = computeCurriculumDiffs(existing, normalized);
    if (diffs.length === 0) {
      return {
        ok: false,
        state: this.state,
        message: 'Tidak ada perubahan data kurikulum untuk disimpan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: CurriculumEntity = {
      ...existing,
      ...normalized,
      updatedAt: nowLabel,
    };

    const actionType: CurriculumAuditActionType =
      diffs.length === 1 && diffs[0].field === 'status'
        ? 'UBAH_STATUS_KURIKULUM'
        : 'UBAH_IDENTITAS_KURIKULUM';

    const auditEntry = buildAuditEntry({
      actionType,
      targetId: updated.id,
      targetName: updated.code,
      actor,
      summary: `Memperbarui ${diffs.length} atribut kurikulum ${updated.code} (${diffs
        .map((d) => d.label)
        .slice(0, 3)
        .join(', ')}${diffs.length > 3 ? ', …' : ''}).`,
      changes: diffs,
    });

    const nextState = this.commit({
      ...this.state,
      curriculums: this.state.curriculums.map((c) =>
        c.id === id ? updated : c
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Perubahan kurikulum ${updated.name} berhasil disimpan.`,
    };
  }

  setCurriculumStatus(
    id: string,
    nextStatus: CurriculumStatus,
    actor: AuditActor
  ): CurriculumMutationResult {
    const existing = this.state.curriculums.find((c) => c.id === id);
    if (!existing) {
      return { ok: false, state: this.state, message: 'Kurikulum tidak ditemukan.' };
    }
    if (existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Pulihkan kurikulum dari arsip terlebih dahulu sebelum mengubah status.',
      };
    }
    if (existing.status === nextStatus) {
      return {
        ok: false,
        state: this.state,
        message: `Status kurikulum sudah ${formatCurriculumStatusLabel(nextStatus)}.`,
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: CurriculumEntity = {
      ...existing,
      status: nextStatus,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'UBAH_STATUS_KURIKULUM',
      targetId: updated.id,
      targetName: updated.code,
      actor,
      summary: `Mengubah status kurikulum ${updated.code} dari ${formatCurriculumStatusLabel(existing.status)} menjadi ${formatCurriculumStatusLabel(nextStatus)}.`,
      changes: [
        {
          field: 'status',
          label: 'Status Kurikulum',
          before: formatCurriculumStatusLabel(existing.status),
          after: formatCurriculumStatusLabel(nextStatus),
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      curriculums: this.state.curriculums.map((c) =>
        c.id === id ? updated : c
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Status kurikulum ${updated.code} diubah menjadi ${formatCurriculumStatusLabel(nextStatus)}.`,
    };
  }

  archiveCurriculum(id: string, actor: AuditActor): CurriculumMutationResult {
    const existing = this.state.curriculums.find((c) => c.id === id);
    if (!existing || existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Kurikulum tidak ditemukan atau sudah diarsipkan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: CurriculumEntity = {
      ...existing,
      archived: true,
      archivedAt: nowLabel,
      status: 'NONAKTIF',
      updatedAt: nowLabel,
    };

    const changes: FieldChangeDiff[] = [
      {
        field: 'archived',
        label: 'Status Arsip',
        before: 'Terdaftar',
        after: 'Diarsipkan',
      },
    ];
    if (existing.status !== 'NONAKTIF') {
      changes.push({
        field: 'status',
        label: 'Status Kurikulum',
        before: formatCurriculumStatusLabel(existing.status),
        after: 'Nonaktif',
      });
    }

    const auditEntry = buildAuditEntry({
      actionType: 'ARSIPKAN_KURIKULUM',
      targetId: updated.id,
      targetName: updated.code,
      actor,
      summary: `Mengarsipkan kurikulum ${updated.name} (${updated.code}) dengan mempertahankan seluruh struktur historisnya.`,
      changes,
    });

    const nextState = this.commit({
      ...this.state,
      curriculums: this.state.curriculums.map((c) =>
        c.id === id ? updated : c
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Kurikulum ${updated.code} berhasil diarsipkan.`,
    };
  }

  restoreCurriculum(id: string, actor: AuditActor): CurriculumMutationResult {
    const existing = this.state.curriculums.find((c) => c.id === id);
    if (!existing || !existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Data kurikulum arsip tidak ditemukan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: CurriculumEntity = {
      ...existing,
      archived: false,
      archivedAt: null,
      status: 'NONAKTIF',
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'PULIHKAN_KURIKULUM',
      targetId: updated.id,
      targetName: updated.code,
      actor,
      summary: `Memulihkan kurikulum ${updated.name} (${updated.code}) dari arsip ke daftar kurikulum.`,
      changes: [
        {
          field: 'archived',
          label: 'Status Arsip',
          before: 'Diarsipkan',
          after: 'Terdaftar',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      curriculums: this.state.curriculums.map((c) =>
        c.id === id ? updated : c
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Kurikulum ${updated.code} berhasil dipulihkan dari arsip.`,
    };
  }

  // ==================== SUBJECT CRUD ====================

  validateSubjectDraft(
    input: SubjectFormInput,
    editingId?: string
  ): SubjectValidationErrors {
    return validateSubjectInput(input, this.state.subjects, editingId);
  }

  previewCreateSubjectDiffs(input: SubjectFormInput): FieldChangeDiff[] {
    return buildCreateSubjectDiffs(normalizeSubjectInput(input));
  }

  previewUpdateSubjectDiffs(
    id: string,
    input: SubjectFormInput
  ): FieldChangeDiff[] {
    const existing = this.state.subjects.find((s) => s.id === id);
    if (!existing) return [];
    return computeSubjectDiffs(existing, normalizeSubjectInput(input));
  }

  createSubject(
    rawInput: SubjectFormInput,
    actor: AuditActor
  ): CurriculumMutationResult<SubjectValidationErrors> {
    const errors = this.validateSubjectDraft(rawInput);
    if (hasValidationErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message:
          'Periksa kembali kode, nama, alokasi JP (1–20), dan pastikan mata pelajaran tidak duplikat.',
      };
    }

    const normalized = normalizeSubjectInput(rawInput);
    const nowLabel = formatNowLabel(new Date());
    const created: SubjectEntity = {
      ...normalized,
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      archived: false,
      archivedAt: null,
      createdAt: nowLabel,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'TAMBAH_MAPEL',
      targetId: created.id,
      targetName: created.code,
      actor,
      summary: `Menambahkan mata pelajaran ${created.name} (${created.code}, ${created.defaultJpAllocation} JP/minggu).`,
      changes: buildCreateSubjectDiffs(normalized),
    });

    const nextState = this.commit({
      ...this.state,
      subjects: [created, ...this.state.subjects],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Mata pelajaran ${created.name} (${created.code}) berhasil ditambahkan.`,
    };
  }

  updateSubject(
    id: string,
    rawInput: SubjectFormInput,
    actor: AuditActor
  ): CurriculumMutationResult<SubjectValidationErrors> {
    const existing = this.state.subjects.find((s) => s.id === id);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Mata pelajaran tidak ditemukan.',
      };
    }

    const errors = this.validateSubjectDraft(rawInput, id);
    if (hasValidationErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message: 'Periksa kembali kolom mata pelajaran yang belum valid.',
      };
    }

    const normalized = normalizeSubjectInput(rawInput);
    const diffs = computeSubjectDiffs(existing, normalized);
    if (diffs.length === 0) {
      return {
        ok: false,
        state: this.state,
        message: 'Tidak ada perubahan mata pelajaran untuk disimpan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: SubjectEntity = {
      ...existing,
      ...normalized,
      updatedAt: nowLabel,
    };

    const actionType: CurriculumAuditActionType =
      diffs.length === 1 && diffs[0].field === 'defaultJpAllocation'
        ? 'UBAH_ALOKASI_JP'
        : 'UBAH_MAPEL';

    const auditEntry = buildAuditEntry({
      actionType,
      targetId: updated.id,
      targetName: updated.code,
      actor,
      summary: `Memperbarui mata pelajaran ${updated.name} (${updated.code}).`,
      changes: diffs,
    });

    const nextState = this.commit({
      ...this.state,
      subjects: this.state.subjects.map((s) => (s.id === id ? updated : s)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Mata pelajaran ${updated.name} berhasil diperbarui.`,
    };
  }

  archiveSubject(id: string, actor: AuditActor): CurriculumMutationResult {
    const existing = this.state.subjects.find((s) => s.id === id);
    if (!existing || existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Mata pelajaran tidak ditemukan atau sudah diarsipkan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: SubjectEntity = {
      ...existing,
      archived: true,
      archivedAt: nowLabel,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'ARSIPKAN_MAPEL',
      targetId: updated.id,
      targetName: updated.code,
      actor,
      summary: `Mengarsipkan mata pelajaran ${updated.name} (${updated.code}).`,
      changes: [
        {
          field: 'archived',
          label: 'Status Arsip Mapel',
          before: 'Aktif',
          after: 'Diarsipkan',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      subjects: this.state.subjects.map((s) => (s.id === id ? updated : s)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Mata pelajaran ${updated.name} berhasil diarsipkan.`,
    };
  }

  restoreSubject(id: string, actor: AuditActor): CurriculumMutationResult {
    const existing = this.state.subjects.find((s) => s.id === id);
    if (!existing || !existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Mata pelajaran arsip tidak ditemukan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: SubjectEntity = {
      ...existing,
      archived: false,
      archivedAt: null,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'PULIHKAN_MAPEL',
      targetId: updated.id,
      targetName: updated.code,
      actor,
      summary: `Memulihkan mata pelajaran ${updated.name} (${updated.code}) dari arsip.`,
      changes: [
        {
          field: 'archived',
          label: 'Status Arsip Mapel',
          before: 'Diarsipkan',
          after: 'Aktif',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      subjects: this.state.subjects.map((s) => (s.id === id ? updated : s)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Mata pelajaran ${updated.name} berhasil dipulihkan.`,
    };
  }

  // ==================== STRUCTURE / MAPPING CRUD ====================

  validateStructureDraft(
    input: CurriculumStructureFormInput,
    editingId?: string
  ): StructureValidationErrors {
    return validateStructureInput(input, {
      curriculums: this.state.curriculums,
      subjects: this.state.subjects,
      existingStructures: this.state.structures,
      lockedLevel: this.getLockedEducationLevel(),
      editingId,
    });
  }

  previewUpdateStructureDiffs(
    id: string,
    input: CurriculumStructureFormInput
  ): FieldChangeDiff[] {
    const existing = this.state.structures.find((st) => st.id === id);
    if (!existing) return [];
    return computeStructureDiffs(
      existing,
      normalizeStructureInput(input),
      this.resolveSubjectLabel
    );
  }

  addStructureEntry(
    rawInput: CurriculumStructureFormInput,
    actor: AuditActor
  ): CurriculumMutationResult<StructureValidationErrors> {
    const errors = this.validateStructureDraft(rawInput);
    if (hasValidationErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message:
          'Periksa kesesuaian fase, tingkat/kelas, alokasi JP (1–20), dan pastikan pemetaan mapel tidak duplikat.',
      };
    }

    const normalized = normalizeStructureInput(rawInput);
    const cur = this.state.curriculums.find(
      (c) => c.id === normalized.curriculumId
    );
    const subjectLabel = this.resolveSubjectLabel(normalized.subjectId);
    const nowLabel = formatNowLabel(new Date());

    const created: CurriculumStructureEntry = {
      ...normalized,
      id: `str-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      createdAt: nowLabel,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'TAMBAH_STRUKTUR',
      targetId: created.id,
      targetName: `${cur?.code ?? created.curriculumId} · ${created.gradeLevel}`,
      actor,
      summary: `Memetakan ${subjectLabel} pada ${created.gradeLevel} (${created.phase}) kurikulum ${cur?.code ?? ''} dengan alokasi ${created.jpAllocation} JP/minggu.`,
      changes: [
        {
          field: 'phase',
          label: 'Fase & Tingkat',
          before: '—',
          after: `${created.phase} · ${created.gradeLevel}`,
        },
        {
          field: 'subjectId',
          label: 'Mata Pelajaran',
          before: '—',
          after: subjectLabel,
        },
        {
          field: 'subjectGroup',
          label: 'Kelompok & Status',
          before: '—',
          after: `${formatSubjectGroupLabel(created.subjectGroup)} · ${formatSubjectRequirementLabel(created.requirement)}${created.isLocalContent ? ' · Muatan Lokal' : ''}`,
        },
        {
          field: 'jpAllocation',
          label: 'Alokasi Waktu (JP)',
          before: '—',
          after: `${created.jpAllocation} JP/minggu`,
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      structures: [created, ...this.state.structures],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Pemetaan ${subjectLabel} pada ${created.gradeLevel} berhasil ditambahkan.`,
    };
  }

  updateStructureEntry(
    id: string,
    rawInput: CurriculumStructureFormInput,
    actor: AuditActor
  ): CurriculumMutationResult<StructureValidationErrors> {
    const existing = this.state.structures.find((st) => st.id === id);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Entri struktur kurikulum tidak ditemukan.',
      };
    }

    const errors = this.validateStructureDraft(rawInput, id);
    if (hasValidationErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message: 'Periksa kembali data struktur dan alokasi JP sebelum menyimpan.',
      };
    }

    const normalized = normalizeStructureInput(rawInput);
    const diffs = computeStructureDiffs(
      existing,
      normalized,
      this.resolveSubjectLabel
    );
    if (diffs.length === 0) {
      return {
        ok: false,
        state: this.state,
        message: 'Tidak ada perubahan struktur kurikulum untuk disimpan.',
      };
    }

    const cur = this.state.curriculums.find(
      (c) => c.id === normalized.curriculumId
    );
    const subjectLabel = this.resolveSubjectLabel(normalized.subjectId);
    const nowLabel = formatNowLabel(new Date());
    const updated: CurriculumStructureEntry = {
      ...existing,
      ...normalized,
      updatedAt: nowLabel,
    };

    const jpOnly =
      diffs.length === 1 && diffs[0].field === 'jpAllocation';
    const actionType: CurriculumAuditActionType = jpOnly
      ? 'UBAH_ALOKASI_JP'
      : 'UBAH_STRUKTUR';

    const auditEntry = buildAuditEntry({
      actionType,
      targetId: updated.id,
      targetName: `${cur?.code ?? updated.curriculumId} · ${updated.gradeLevel}`,
      actor,
      summary: jpOnly
        ? `Mengubah alokasi waktu ${subjectLabel} pada ${updated.gradeLevel} dari ${existing.jpAllocation} JP menjadi ${updated.jpAllocation} JP/minggu.`
        : `Memperbarui struktur ${subjectLabel} pada ${updated.gradeLevel} (${updated.phase}).`,
      changes: diffs,
    });

    const nextState = this.commit({
      ...this.state,
      structures: this.state.structures.map((st) =>
        st.id === id ? updated : st
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Struktur ${subjectLabel} pada ${updated.gradeLevel} berhasil diperbarui.`,
    };
  }

  deleteStructureEntry(id: string, actor: AuditActor): CurriculumMutationResult {
    const existing = this.state.structures.find((st) => st.id === id);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Entri struktur kurikulum tidak ditemukan.',
      };
    }

    const cur = this.state.curriculums.find(
      (c) => c.id === existing.curriculumId
    );
    if (cur?.archived) {
      return {
        ok: false,
        state: this.state,
        message:
          'Struktur kurikulum yang diarsipkan bersifat historis dan tidak dapat dihapus.',
      };
    }

    const subjectLabel = this.resolveSubjectLabel(existing.subjectId);

    const auditEntry = buildAuditEntry({
      actionType: 'HAPUS_STRUKTUR',
      targetId: existing.id,
      targetName: `${cur?.code ?? existing.curriculumId} · ${existing.gradeLevel}`,
      actor,
      summary: `Menghapus pemetaan ${subjectLabel} dari ${existing.gradeLevel} (${existing.phase}) kurikulum ${cur?.code ?? ''}.`,
      changes: [
        {
          field: 'structureMapping',
          label: 'Pemetaan Struktur',
          before: `${subjectLabel} · ${existing.gradeLevel} (${existing.jpAllocation} JP)`,
          after: 'Dihapus dari struktur',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      structures: this.state.structures.filter((st) => st.id !== id),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Pemetaan ${subjectLabel} pada ${existing.gradeLevel} berhasil dihapus.`,
    };
  }

  resetToSeed(): CurriculumModuleState {
    const seed = this.repository.reset();
    this.state = seed;
    this.listeners.forEach((listener) => listener(seed));
    return seed;
  }
}

export const curriculumService = new CurriculumService(
  new LocalStorageCurriculumRepository()
);
