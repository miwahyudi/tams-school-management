import type {
  AtpBuilderDraftInput,
  AtpCpSnapshot,
  AtpEntity,
  AtpLearningStage,
  AtpLifecycleStatus,
  AtpSequenceMode,
  AtpTpItem,
  AtpTpSnapshot,
  AtpValidationIssue,
  AtpValidationReport,
  AtpVersionDiffEntry,
  AtpVersionSnapshot,
} from '../../types/atp';
import type { CpReferenceItem } from '../../types/cp';
import type {
  CurriculumEntity,
  CurriculumStructureEntry,
  SubjectEntity,
} from '../../types/curriculum';
import type { InstitutionLevel } from '../../types/domain';
import type { FieldChangeDiff } from '../../types/institution';
import type { TpReferenceItem } from '../../types/tp';
import { getPhasesForInstitutionLevel } from '../curriculum/curriculumValidation';
import { analyzeDependencyGraph } from './atpProgressionEngine';

const ATP_CODE_REGEX = /^[A-Z0-9._-]{3,36}$/;

export function formatAtpStatusLabel(status: AtpLifecycleStatus): string {
  switch (status) {
    case 'DRAFT':
      return 'Draf';
    case 'IN_REVIEW':
      return 'Dalam Tinjauan';
    case 'APPROVED':
      return 'Disetujui';
    case 'REVISED':
      return 'Perlu Revisi';
    case 'ARCHIVED':
      return 'Diarsipkan';
  }
}

export function formatAtpSequenceModeLabel(mode: AtpSequenceMode): string {
  switch (mode) {
    case 'SYSTEM_RECOMMENDED':
      return 'Rekomendasi Sistem';
    case 'TEACHER_CUSTOM':
      return 'Urutan Guru';
    case 'NEEDS_REVIEW':
      return 'Perlu Ditinjau';
  }
}

export function normalizeAtpDraft(
  draft: AtpBuilderDraftInput
): AtpBuilderDraftInput {
  const uniqueCpIds = Array.from(
    new Set(draft.selectedCpIds.map((id) => id.trim()).filter(Boolean))
  );
  const stages: AtpLearningStage[] = draft.stages.map((st, idx) => ({
    ...st,
    name: st.name.trim() || `Tahap ${idx + 1}`,
    order: idx + 1,
    progressionDescription: st.progressionDescription.trim(),
  }));
  const stageIdSet = new Set(stages.map((s) => s.id));
  const fallbackStageId = stages[0]?.id ?? '';

  const items: AtpTpItem[] = [...draft.items]
    .sort((a, b) => a.order - b.order)
    .map((it, idx) => ({
      ...it,
      stageId: stageIdSet.has(it.stageId) ? it.stageId : fallbackStageId,
      order: idx + 1,
      estimatedHours: Math.max(1, Math.min(120, Math.round(Number(it.estimatedHours) || 2))),
      progressionNote: it.progressionNote.trim(),
      recommendationReason: it.recommendationReason.trim(),
      prerequisiteTpIds: Array.from(
        new Set(it.prerequisiteTpIds.filter((pid) => pid && pid !== it.tpId))
      ),
    }));

  return {
    code: draft.code.trim().toUpperCase(),
    title: draft.title.trim(),
    curriculumId: draft.curriculumId.trim(),
    subjectId: draft.subjectId.trim(),
    phase: draft.phase.trim(),
    academicYear: draft.academicYear.trim(),
    description: draft.description.trim(),
    selectedCpIds: uniqueCpIds,
    stages,
    items,
  };
}

export interface AtpValidationContext {
  atpId?: string;
  draft: AtpBuilderDraftInput;
  cpSnapshots?: AtpCpSnapshot[];
  tpSnapshots?: AtpTpSnapshot[];
  existingAtps: AtpEntity[];
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  structures: CurriculumStructureEntry[];
  lockedLevel: InstitutionLevel;
  cpCatalogById: Map<string, CpReferenceItem>;
  tpCatalogById: Map<string, TpReferenceItem>;
}

export function validateAtpDocument(
  ctx: AtpValidationContext
): AtpValidationReport {
  const issues: AtpValidationIssue[] = [];
  const draft = normalizeAtpDraft(ctx.draft);
  const others = ctx.existingAtps.filter((a) => a.id !== ctx.atpId);

  const pushIssue = (issue: Omit<AtpValidationIssue, 'id'>) => {
    issues.push({
      ...issue,
      id: `val-${issues.length + 1}-${issue.code}`,
    });
  };

  // ==================== 1. VALIDASI IDENTITAS ====================
  if (!draft.code) {
    pushIssue({
      severity: 'ERROR',
      section: 'IDENTITY',
      code: 'ATP_CODE_REQUIRED',
      message: 'Kode ATP wajib diisi.',
    });
  } else if (!ATP_CODE_REGEX.test(draft.code)) {
    pushIssue({
      severity: 'ERROR',
      section: 'IDENTITY',
      code: 'ATP_CODE_FORMAT',
      message:
        'Kode ATP harus 3–36 karakter huruf kapital, angka, titik, garis bawah, atau tanda hubung.',
    });
  } else {
    const dupCode = others.find(
      (a) =>
        !a.archived &&
        a.curriculumId === draft.curriculumId &&
        a.code.trim().toUpperCase() === draft.code
    );
    if (dupCode) {
      pushIssue({
        severity: 'ERROR',
        section: 'IDENTITY',
        code: 'ATP_CODE_DUPLICATE',
        message: `Kode ATP ${draft.code} sudah digunakan oleh ATP "${dupCode.title}" pada kurikulum yang sama.`,
      });
    }
  }

  if (!draft.title || draft.title.length < 5) {
    pushIssue({
      severity: 'ERROR',
      section: 'IDENTITY',
      code: 'ATP_TITLE_REQUIRED',
      message: 'Judul ATP wajib diisi minimal 5 karakter.',
    });
  } else {
    const dupTitle = others.find(
      (a) =>
        !a.archived &&
        a.curriculumId === draft.curriculumId &&
        a.subjectId === draft.subjectId &&
        a.phase === draft.phase &&
        a.title.trim().toLowerCase() === draft.title.toLowerCase()
    );
    if (dupTitle) {
      pushIssue({
        severity: 'ERROR',
        section: 'IDENTITY',
        code: 'ATP_TITLE_DUPLICATE',
        message: `Judul ATP "${draft.title}" duplikat pada kombinasi kurikulum, mata pelajaran, dan fase yang sama (${dupTitle.code}).`,
      });
    }
  }

  const curriculum = ctx.curriculums.find((c) => c.id === draft.curriculumId);
  if (!curriculum) {
    pushIssue({
      severity: 'ERROR',
      section: 'IDENTITY',
      code: 'CURRICULUM_NOT_FOUND',
      message: 'Kurikulum rujukan tidak ditemukan pada Modul Kurikulum.',
    });
  } else {
    if (curriculum.educationLevel !== ctx.lockedLevel) {
      pushIssue({
        severity: 'ERROR',
        section: 'IDENTITY',
        code: 'CURRICULUM_LEVEL_MISMATCH',
        message: `Kurikulum ${curriculum.code} berjenjang ${curriculum.educationLevel}, sedangkan jenjang instalasi terkunci pada ${ctx.lockedLevel}.`,
      });
    }
    if (curriculum.archived) {
      pushIssue({
        severity: 'WARNING',
        section: 'IDENTITY',
        code: 'CURRICULUM_ARCHIVED',
        message: `Kurikulum ${curriculum.code} berstatus arsip/historis.`,
      });
    }
  }

  const subject = ctx.subjects.find((s) => s.id === draft.subjectId);
  if (!subject) {
    pushIssue({
      severity: 'ERROR',
      section: 'IDENTITY',
      code: 'SUBJECT_NOT_FOUND',
      message: 'Mata pelajaran wajib dipilih.',
    });
  } else if (subject.archived) {
    pushIssue({
      severity: 'WARNING',
      section: 'IDENTITY',
      code: 'SUBJECT_ARCHIVED',
      message: `Mata pelajaran ${subject.name} sedang diarsipkan.`,
    });
  }

  const allowedPhases = getPhasesForInstitutionLevel(ctx.lockedLevel);
  if (!draft.phase || !allowedPhases.includes(draft.phase)) {
    pushIssue({
      severity: 'ERROR',
      section: 'IDENTITY',
      code: 'PHASE_INVALID',
      message: `Fase pembelajaran harus valid untuk jenjang ${ctx.lockedLevel} (${allowedPhases.join(', ')}).`,
    });
  } else if (curriculum && subject) {
    const hasStructureMatch = ctx.structures.some(
      (st) =>
        st.curriculumId === curriculum.id &&
        st.subjectId === subject.id &&
        st.phase === draft.phase
    );
    if (!hasStructureMatch) {
      pushIssue({
        severity: 'WARNING',
        section: 'IDENTITY',
        code: 'STRUCTURE_MAPPING_UNLISTED',
        message: `Pemetaan struktur ${subject.name} · ${draft.phase} belum terdaftar secara eksplisit pada kurikulum ${curriculum.code}.`,
      });
    }
  }

  if (!draft.academicYear || !/^\d{4}(\/\d{4})?$/.test(draft.academicYear)) {
    pushIssue({
      severity: 'ERROR',
      section: 'IDENTITY',
      code: 'ACADEMIC_YEAR_INVALID',
      message: 'Tahun ajaran wajib diisi dengan format YYYY/YYYY (mis. 2026/2027).',
    });
  }

  if (!draft.description || draft.description.length < 10) {
    pushIssue({
      severity: 'WARNING',
      section: 'IDENTITY',
      code: 'DESCRIPTION_SHORT',
      message: 'Deskripsi ATP disarankan minimal 10 karakter agar konteks pedagogis jelas.',
    });
  }

  // ==================== 2. VALIDASI KONSISTENSI CP ====================
  if (draft.selectedCpIds.length === 0) {
    pushIssue({
      severity: 'ERROR',
      section: 'CP',
      code: 'CP_EMPTY',
      message: 'Minimal 1 Capaian Pembelajaran (CP) harus dipilih sebagai dasar ATP.',
    });
  }

  const selectedCpSet = new Set(draft.selectedCpIds);
  for (const cpId of draft.selectedCpIds) {
    const cpRef = ctx.cpCatalogById.get(cpId);
    if (!cpRef) {
      pushIssue({
        severity: 'ERROR',
        section: 'CP',
        code: 'CP_NOT_FOUND',
        message: `Referensi CP (${cpId}) tidak ditemukan pada CpService.`,
      });
      continue;
    }
    if (
      cpRef.curriculumId !== draft.curriculumId ||
      cpRef.subjectId !== draft.subjectId ||
      cpRef.phase !== draft.phase
    ) {
      pushIssue({
        severity: 'ERROR',
        section: 'CP',
        code: 'CP_CONTEXT_MISMATCH',
        message: `CP ${cpRef.code} (${cpRef.subjectName} · ${cpRef.phase}) tidak cocok dengan identitas ATP (${draft.phase}).`,
      });
    }
    if (cpRef.archived) {
      pushIssue({
        severity: 'WARNING',
        section: 'CP',
        code: 'CP_ARCHIVED',
        message: `CP ${cpRef.code} saat ini berstatus arsip pada Master CP.`,
      });
    }
    const snap = ctx.cpSnapshots?.find((s) => s.cpId === cpId);
    if (snap && snap.version !== cpRef.version) {
      pushIssue({
        severity: 'INFO',
        section: 'CP',
        code: 'CP_VERSION_UPDATED',
        message: `CP ${cpRef.code} telah diperbarui dari ${snap.version} ke ${cpRef.version}. Snapshot historis ATP tetap terjaga.`,
      });
    }
  }

  // ==================== 3. VALIDASI KONSISTENSI TP ====================
  if (draft.items.length === 0) {
    pushIssue({
      severity: 'ERROR',
      section: 'TP',
      code: 'ATP_ITEMS_EMPTY',
      message: 'Minimal 1 Tujuan Pembelajaran (TP) berstatus Disetujui harus disusun dalam alur.',
    });
  }

  const seenTpIds = new Set<string>();
  for (const item of draft.items) {
    if (seenTpIds.has(item.tpId)) {
      pushIssue({
        severity: 'ERROR',
        section: 'TP',
        code: 'TP_DUPLICATE_IN_ATP',
        itemId: item.id,
        message: `TP ${item.tpCode} muncul lebih dari satu kali dalam ATP yang sama.`,
      });
      continue;
    }
    seenTpIds.add(item.tpId);

    const tpRef = ctx.tpCatalogById.get(item.tpId);
    if (!tpRef) {
      pushIssue({
        severity: 'ERROR',
        section: 'TP',
        code: 'TP_NOT_FOUND',
        itemId: item.id,
        message: `TP ${item.tpCode} (${item.tpId}) tidak ditemukan pada TpService.`,
      });
      continue;
    }

    if (tpRef.status !== 'APPROVED') {
      pushIssue({
        severity: 'ERROR',
        section: 'TP',
        code: 'TP_NOT_APPROVED',
        itemId: item.id,
        message: `TP ${tpRef.code} berstatus ${tpRef.status}. Hanya TP berstatus APPROVED yang valid untuk ATP.`,
      });
    }

    if (tpRef.archived) {
      pushIssue({
        severity: 'WARNING',
        section: 'TP',
        code: 'TP_ARCHIVED',
        itemId: item.id,
        message: `TP ${tpRef.code} saat ini berstatus arsip pada Master TP.`,
      });
    }

    if (
      tpRef.curriculumId !== draft.curriculumId ||
      tpRef.subjectId !== draft.subjectId ||
      tpRef.phase !== draft.phase
    ) {
      pushIssue({
        severity: 'ERROR',
        section: 'TP',
        code: 'TP_CONTEXT_MISMATCH',
        itemId: item.id,
        message: `TP ${tpRef.code} (${tpRef.subjectName} · ${tpRef.phase}) tidak sesuai dengan identitas ATP.`,
      });
    }

    if (!selectedCpSet.has(tpRef.cpId)) {
      pushIssue({
        severity: 'ERROR',
        section: 'TP',
        code: 'TP_CP_UNSELECTED',
        itemId: item.id,
        message: `TP ${tpRef.code} merujuk pada CP ${tpRef.cpCode} yang belum dipilih di Tahap 2.`,
      });
    }

    const tpSnap = ctx.tpSnapshots?.find((s) => s.tpId === item.tpId);
    if (tpSnap && tpSnap.cpVersion !== tpRef.cpVersion) {
      pushIssue({
        severity: 'INFO',
        section: 'TP',
        code: 'TP_CP_VERSION_INFO',
        itemId: item.id,
        message: `Referensi versi CP pada TP ${tpRef.code} berubah (${tpSnap.cpVersion} → ${tpRef.cpVersion}).`,
      });
    }
  }

  // ==================== 4. VALIDASI TAHAPAN & ALUR ====================
  if (draft.stages.length === 0) {
    pushIssue({
      severity: 'ERROR',
      section: 'FLOW',
      code: 'STAGE_EMPTY',
      message: 'Minimal 1 Tahapan Pembelajaran harus tersedia.',
    });
  } else {
    const stageIds = new Set(draft.stages.map((s) => s.id));
    draft.stages.forEach((st) => {
      if (!st.name.trim()) {
        pushIssue({
          severity: 'ERROR',
          section: 'FLOW',
          code: 'STAGE_NAME_EMPTY',
          stageId: st.id,
          message: `Nama tahapan pembelajaran ke-${st.order} wajib diisi.`,
        });
      }
      if (!st.progressionDescription.trim()) {
        pushIssue({
          severity: 'WARNING',
          section: 'FLOW',
          code: 'STAGE_PROGRESSION_EMPTY',
          stageId: st.id,
          message: `Tahapan "${st.name}" belum memiliki deskripsi progresi pembelajaran.`,
        });
      }
    });

    draft.items.forEach((it) => {
      if (!stageIds.has(it.stageId)) {
        pushIssue({
          severity: 'ERROR',
          section: 'FLOW',
          code: 'ITEM_STAGE_INVALID',
          itemId: it.id,
          message: `TP ${it.tpCode} tidak terhubung ke tahapan pembelajaran yang valid.`,
        });
      }
    });
  }

  // ==================== 5. VALIDASI DEPENDENSI PRASYARAT ====================
  const graph = analyzeDependencyGraph(draft.items);
  if (graph.hasCycle) {
    const cycleCodes = draft.items
      .filter((it) => graph.cycleNodes.includes(it.tpId))
      .map((it) => it.tpCode);
    pushIssue({
      severity: 'ERROR',
      section: 'DEPENDENCY',
      code: 'CIRCULAR_DEPENDENCY',
      message: `Terdeteksi ketergantungan melingkar (circular dependency) pada TP: ${cycleCodes.join(' ↔ ')}. Hapus salah satu prasyarat agar alur asiklik.`,
    });
  }

  for (const mismatchId of graph.orderMismatchItemIds) {
    const it = draft.items.find((x) => x.id === mismatchId);
    if (!it) continue;
    const laterPrereqs = it.prerequisiteTpIds
      .map((pid) => draft.items.find((x) => x.tpId === pid))
      .filter((p): p is AtpTpItem => Boolean(p && p.order > it.order))
      .map((p) => `${p.tpCode} (#${p.order})`);
    pushIssue({
      severity: 'WARNING',
      section: 'DEPENDENCY',
      code: 'PREREQUISITE_ORDER_MISMATCH',
      itemId: it.id,
      message: `TP ${it.tpCode} (#${it.order}) memiliki prasyarat yang ditempatkan lebih akhir: ${laterPrereqs.join(', ')}.`,
    });
  }

  for (const missing of graph.missingPrerequisiteLinks) {
    pushIssue({
      severity: 'WARNING',
      section: 'DEPENDENCY',
      code: 'PREREQUISITE_MISSING_IN_ATP',
      itemId: missing.itemId,
      message: `TP ${missing.tpCode} mereferensikan prasyarat (${missing.missingTpId}) yang tidak berada dalam ATP ini.`,
    });
  }

  // ==================== 6. INFORMASI KETERLENGKAPAN PEDAGOGIS ====================
  if (draft.items.length > 0 && draft.items.every((it) => it.prerequisiteTpIds.length === 0)) {
    pushIssue({
      severity: 'INFO',
      section: 'DEPENDENCY',
      code: 'NO_EXPLICIT_PREREQUISITE',
      message:
        'Belum ada relasi prasyarat eksplisit antar-TP yang ditetapkan guru. Sistem tidak mengarang prasyarat otomatis.',
    });
  }

  const errorCount = issues.filter((i) => i.severity === 'ERROR').length;
  const warningCount = issues.filter((i) => i.severity === 'WARNING').length;
  const infoCount = issues.filter((i) => i.severity === 'INFO').length;

  return {
    isValid: errorCount === 0,
    canApprove:
      errorCount === 0 &&
      draft.selectedCpIds.length > 0 &&
      draft.items.length > 0,
    errorCount,
    warningCount,
    infoCount,
    issues,
  };
}

export function computeAtpDraftDiffs(
  before: AtpEntity,
  after: AtpBuilderDraftInput
): FieldChangeDiff[] {
  const diffs: FieldChangeDiff[] = [];
  if (before.code !== after.code) {
    diffs.push({
      field: 'code',
      label: 'Kode ATP',
      before: before.code,
      after: after.code,
    });
  }
  if (before.title !== after.title) {
    diffs.push({
      field: 'title',
      label: 'Judul ATP',
      before: before.title,
      after: after.title,
    });
  }
  if (before.curriculumId !== after.curriculumId) {
    diffs.push({
      field: 'curriculumId',
      label: 'Kurikulum',
      before: before.curriculumId,
      after: after.curriculumId,
    });
  }
  if (before.subjectId !== after.subjectId) {
    diffs.push({
      field: 'subjectId',
      label: 'Mata Pelajaran',
      before: before.subjectId,
      after: after.subjectId,
    });
  }
  if (before.phase !== after.phase) {
    diffs.push({
      field: 'phase',
      label: 'Fase',
      before: before.phase,
      after: after.phase,
    });
  }
  if (before.academicYear !== after.academicYear) {
    diffs.push({
      field: 'academicYear',
      label: 'Tahun Ajaran',
      before: before.academicYear,
      after: after.academicYear,
    });
  }
  if (before.description !== after.description) {
    diffs.push({
      field: 'description',
      label: 'Deskripsi ATP',
      before: before.description || '—',
      after: after.description || '—',
    });
  }

  const prevCps = before.selectedCpIds.join(', ') || '—';
  const nextCps = after.selectedCpIds.join(', ') || '—';
  if (prevCps !== nextCps) {
    diffs.push({
      field: 'selectedCpIds',
      label: 'CP Rujukan',
      before: prevCps,
      after: nextCps,
    });
  }

  const prevStages = before.stages
    .map(
      (s) =>
        `${s.order}. ${s.name} [${s.semesterHint ?? 'Ganjil'}]: ${s.progressionDescription}`
    )
    .join(' | ');
  const nextStages = after.stages
    .map(
      (s) =>
        `${s.order}. ${s.name} [${s.semesterHint ?? 'Ganjil'}]: ${s.progressionDescription}`
    )
    .join(' | ');
  if (prevStages !== nextStages) {
    diffs.push({
      field: 'stages',
      label: 'Tahapan & Deskripsi Progresi',
      before: before.stages.map((s) => `${s.name} (${s.progressionDescription || '—'})`).join(' → ') || '—',
      after: after.stages.map((s) => `${s.name} (${s.progressionDescription || '—'})`).join(' → ') || '—',
    });
  }

  const prevFlow =
    [...before.items]
      .sort((a, b) => a.order - b.order)
      .map(
        (i) =>
          `#${i.order} ${i.tpCode} [${i.stageId}|${i.estimatedHours}JP|${i.progressionNote}]`
      )
      .join(' → ') || '—';
  const nextFlow =
    [...after.items]
      .sort((a, b) => a.order - b.order)
      .map(
        (i) =>
          `#${i.order} ${i.tpCode} [${i.stageId}|${i.estimatedHours}JP|${i.progressionNote}]`
      )
      .join(' → ') || '—';
  if (prevFlow !== nextFlow) {
    const beforeStageById = new Map(before.stages.map((s) => [s.id, s.name]));
    const afterStageById = new Map(after.stages.map((s) => [s.id, s.name]));
    diffs.push({
      field: 'items',
      label: 'Alur, JP & Catatan Progresi TP',
      before:
        [...before.items]
          .sort((a, b) => a.order - b.order)
          .map(
            (i) =>
              `#${i.order} ${i.tpCode} (${beforeStageById.get(i.stageId) ?? i.stageId}, ${i.estimatedHours} JP)`
          )
          .join(' → ') || '—',
      after:
        [...after.items]
          .sort((a, b) => a.order - b.order)
          .map(
            (i) =>
              `#${i.order} ${i.tpCode} (${afterStageById.get(i.stageId) ?? i.stageId}, ${i.estimatedHours} JP)`
          )
          .join(' → ') || '—',
    });
  }

  const prevDeps = before.items
    .map((i) => `${i.tpCode}:[${i.prerequisiteTpIds.join(',')}]`)
    .sort()
    .join('; ');
  const nextDeps = after.items
    .map((i) => `${i.tpCode}:[${i.prerequisiteTpIds.join(',')}]`)
    .sort()
    .join('; ');
  if (prevDeps !== nextDeps) {
    diffs.push({
      field: 'prerequisites',
      label: 'Relasi Prasyarat',
      before: prevDeps || '—',
      after: nextDeps || '—',
    });
  }

  return diffs;
}

export function compareTwoAtpSnapshots(
  snapA: AtpVersionSnapshot,
  snapB: AtpVersionSnapshot
): AtpVersionDiffEntry[] {
  const diffs: AtpVersionDiffEntry[] = [];

  const checkField = (
    label: string,
    valA: string,
    valB: string
  ) => {
    if (valA !== valB) {
      diffs.push({
        category: 'IDENTITY',
        label,
        changeKind: 'MODIFIED',
        versionAValue: valA || '—',
        versionBValue: valB || '—',
      });
    }
  };

  checkField('Judul ATP', snapA.title, snapB.title);
  checkField('Tahun Ajaran', snapA.academicYear, snapB.academicYear);
  checkField('Status Siklus', formatAtpStatusLabel(snapA.status), formatAtpStatusLabel(snapB.status));
  checkField('Deskripsi', snapA.description, snapB.description);

  const cpSetA = new Set(snapA.selectedCpIds);
  const cpSetB = new Set(snapB.selectedCpIds);
  snapA.selectedCpIds.forEach((cpId) => {
    if (!cpSetB.has(cpId)) {
      const code =
        snapA.cpSnapshots.find((c) => c.cpId === cpId)?.code ?? cpId;
      diffs.push({
        category: 'CP',
        label: `CP ${code}`,
        changeKind: 'REMOVED',
        versionAValue: code,
        versionBValue: 'Dihapus dari ATP',
      });
    }
  });
  snapB.selectedCpIds.forEach((cpId) => {
    if (!cpSetA.has(cpId)) {
      const code =
        snapB.cpSnapshots.find((c) => c.cpId === cpId)?.code ?? cpId;
      diffs.push({
        category: 'CP',
        label: `CP ${code}`,
        changeKind: 'ADDED',
        versionAValue: '—',
        versionBValue: code,
      });
    }
  });

  const stageSummaryA = snapA.stages
    .map(
      (s) =>
        `${s.order}. ${s.name} (${s.semesterHint ?? 'Ganjil'}): ${s.progressionDescription || '—'}`
    )
    .join(' | ');
  const stageSummaryB = snapB.stages
    .map(
      (s) =>
        `${s.order}. ${s.name} (${s.semesterHint ?? 'Ganjil'}): ${s.progressionDescription || '—'}`
    )
    .join(' | ');
  if (stageSummaryA !== stageSummaryB) {
    diffs.push({
      category: 'STAGE',
      label: 'Tahapan & Deskripsi Progresi',
      changeKind: 'MODIFIED',
      versionAValue: stageSummaryA || '—',
      versionBValue: stageSummaryB || '—',
    });
  }

  const mapA = new Map(snapA.items.map((it) => [it.tpId, it]));
  const mapB = new Map(snapB.items.map((it) => [it.tpId, it]));

  snapA.items.forEach((itA) => {
    const itB = mapB.get(itA.tpId);
    const stageA =
      snapA.stages.find((s) => s.id === itA.stageId)?.name ?? itA.stageId;
    if (!itB) {
      diffs.push({
        category: 'TP_FLOW',
        label: `TP ${itA.tpCode}`,
        changeKind: 'REMOVED',
        versionAValue: `Urutan #${itA.order} (${stageA})`,
        versionBValue: 'Dikeluarkan dari alur',
      });
    } else {
      const stageB =
        snapB.stages.find((s) => s.id === itB.stageId)?.name ?? itB.stageId;
      if (itA.order !== itB.order || stageA !== stageB) {
        diffs.push({
          category: 'TP_FLOW',
          label: `Posisi TP ${itA.tpCode}`,
          changeKind: 'REORDERED',
          versionAValue: `Urutan #${itA.order} · ${stageA}`,
          versionBValue: `Urutan #${itB.order} · ${stageB}`,
        });
      }
      if (
        itA.progressionNote !== itB.progressionNote ||
        itA.estimatedHours !== itB.estimatedHours
      ) {
        diffs.push({
          category: 'TP_FLOW',
          label: `Progresi & JP ${itA.tpCode}`,
          changeKind: 'MODIFIED',
          versionAValue: `${itA.estimatedHours} JP · ${itA.progressionNote || '—'}`,
          versionBValue: `${itB.estimatedHours} JP · ${itB.progressionNote || '—'}`,
        });
      }
      const depsA = itA.prerequisiteTpIds
        .map((id) => mapA.get(id)?.tpCode ?? id)
        .sort()
        .join(', ');
      const depsB = itB.prerequisiteTpIds
        .map((id) => mapB.get(id)?.tpCode ?? id)
        .sort()
        .join(', ');
      if (depsA !== depsB) {
        diffs.push({
          category: 'PREREQUISITE',
          label: `Prasyarat ${itA.tpCode}`,
          changeKind: 'MODIFIED',
          versionAValue: depsA || 'Tanpa prasyarat',
          versionBValue: depsB || 'Tanpa prasyarat',
        });
      }
    }
  });

  snapB.items.forEach((itB) => {
    if (!mapA.has(itB.tpId)) {
      const stageB =
        snapB.stages.find((s) => s.id === itB.stageId)?.name ?? itB.stageId;
      diffs.push({
        category: 'TP_FLOW',
        label: `TP ${itB.tpCode}`,
        changeKind: 'ADDED',
        versionAValue: '—',
        versionBValue: `Urutan #${itB.order} (${stageB})`,
      });
    }
  });

  return diffs;
}
