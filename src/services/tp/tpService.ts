import type { FieldChangeDiff } from '../../types/institution';
import type {
  GeneratedTpDraft,
  ResolvedTpEntity,
  TpAtpUsageInfo,
  TpAtpUsageProvider,
  TpAuditActionType,
  TpAuditEntry,
  TpEntity,
  TpFormInput,
  TpModuleState,
  TpReferenceItem,
  TpSummaryStats,
  TpValidationErrors,
  TpVersionSnapshot,
} from '../../types/tp';
import { cpService } from '../cp/cpService';
import { curriculumService } from '../curriculum/curriculumService';
import { foundationService } from '../foundationService';
import type { AuditActor } from '../institution/institutionService';
import { LocalStorageTpRepository, type TpRepository } from './tpRepository';
import {
  buildCreateTpDiffs,
  computeTpDiffs,
  formatTpStatusLabel,
  hasTpValidationErrors,
  normalizeTpInput,
  validateTpInput,
} from './tpValidation';

export interface TpMutationResult {
  ok: boolean;
  state: TpModuleState;
  errors?: TpValidationErrors;
  message?: string;
}

const TP_AUDIT_LABELS: Record<TpAuditActionType, string> = {
  TAMBAH_TP_MANUAL: 'Penambahan TP Manual',
  GENERATE_TP_OTOMATIS: 'Simpan Hasil Generator TP',
  UBAH_TP: 'Perubahan TP',
  SETUJUI_TP: 'Persetujuan TP',
  DUPLIKASI_TP: 'Duplikasi TP sebagai Draf',
  ARSIPKAN_TP: 'Pengarsipan TP',
  PULIHKAN_TP: 'Pemulihan TP',
  HAPUS_TP: 'Penghapusan TP',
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

function bumpMinorVersion(ver: string): string {
  const m = ver.match(/^v?(\d+)\.(\d+)$/i);
  if (!m) return `${ver}.1`;
  return `v${m[1]}.${Number(m[2]) + 1}`;
}

function buildAuditEntry(params: {
  actionType: TpAuditActionType;
  targetId: string;
  targetCode: string;
  actor: AuditActor;
  summary: string;
  changes: FieldChangeDiff[];
}): TpAuditEntry {
  const now = new Date();
  return {
    id: `tpaud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestampIso: now.toISOString(),
    timestampLabel: formatNowLabel(now),
    actionType: params.actionType,
    actionLabel: TP_AUDIT_LABELS[params.actionType],
    targetId: params.targetId,
    targetCode: params.targetCode,
    actorName: params.actor.name,
    actorRole: params.actor.roleLabel,
    summary: params.summary,
    changes: params.changes,
  };
}

/**
 * Provider default pengecekan pemakaian TP pada modul ATP (data fondasi).
 * Pada Sprint 8, AtpService dapat mendaftarkan provider live via `registerAtpUsageProvider`.
 */
const defaultFoundationAtpUsageProvider: TpAtpUsageProvider = (tp) => {
  const atps = foundationService.getAtps();
  const matchedCodes: string[] = [];
  const matched = atps.filter(
    (a) =>
      a.tpCode === tp.code ||
      (tp.code === 'TP-MTK-B-01.1' && a.subject === 'Matematika')
  );
  matched.forEach((a) => matchedCodes.push(a.id.toUpperCase()));
  return {
    tpId: tp.id,
    atpCount: matchedCodes.length,
    atpCodes: matchedCodes,
  };
};

type TpListener = (state: TpModuleState) => void;

export class TpService {
  private readonly repository: TpRepository;
  private state: TpModuleState;
  private readonly listeners = new Set<TpListener>();
  private readonly atpUsageProviders = new Set<TpAtpUsageProvider>([
    defaultFoundationAtpUsageProvider,
  ]);

  constructor(repository: TpRepository) {
    this.repository = repository;
    this.state = this.repository.load();

    // Daftarkan provider live ke CpService sehingga CP yang digunakan TP di Sprint 7 terlindungi dari penghapusan
    cpService.registerTpUsageProvider((cp) => {
      const matched = this.state.tps.filter(
        (tp) => !tp.archived && tp.cpId === cp.id
      );
      return {
        cpId: cp.id,
        tpCount: matched.length,
        tpCodes: matched.map((t) => t.code),
      };
    });
  }

  getState(): TpModuleState {
    return this.state;
  }

  subscribe(listener: TpListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private commit(nextState: TpModuleState): TpModuleState {
    this.state = nextState;
    this.repository.save(nextState);
    this.listeners.forEach((l) => l(nextState));
    return nextState;
  }

  // ==================== KONTRAK INTEGRASI ATP (SPRINT 8) ====================

  registerAtpUsageProvider(
    provider: TpAtpUsageProvider,
    options?: { replaceDefault?: boolean }
  ): () => void {
    if (options?.replaceDefault) {
      this.atpUsageProviders.delete(defaultFoundationAtpUsageProvider);
    }
    this.atpUsageProviders.add(provider);
    return () => {
      this.atpUsageProviders.delete(provider);
    };
  }

  private resolveAtpUsage(tp: Pick<TpEntity, 'id' | 'code'>): TpAtpUsageInfo {
    const codes = new Set<string>();
    this.atpUsageProviders.forEach((provider) => {
      const info = provider(tp);
      info.atpCodes.forEach((c) => codes.add(c));
    });
    const list = Array.from(codes);
    return {
      tpId: tp.id,
      atpCount: list.length,
      atpCodes: list,
    };
  }

  getTpReferenceCatalog(options?: {
    curriculumId?: string;
    subjectId?: string;
    phase?: string;
    cpId?: string;
    onlyApproved?: boolean;
    includeArchived?: boolean;
  }): TpReferenceItem[] {
    return this.getResolvedTps()
      .filter((tp) => {
        if (!options?.includeArchived && tp.archived) return false;
        if (options?.onlyApproved && tp.status !== 'APPROVED') return false;
        if (options?.curriculumId && tp.curriculumId !== options.curriculumId) {
          return false;
        }
        if (options?.subjectId && tp.subjectId !== options.subjectId) {
          return false;
        }
        if (options?.phase && tp.phase !== options.phase) return false;
        if (options?.cpId && tp.cpId !== options.cpId) return false;
        return true;
      })
      .map((tp) => ({
        tpId: tp.id,
        code: tp.code,
        title: tp.title,
        formulation: tp.formulation,
        targetCompetency: tp.targetCompetency,
        materialScope: tp.materialScope,
        achievementIndicator: tp.achievementIndicator,
        complexity: tp.complexity,
        suggestedOrder: tp.suggestedOrder,
        cpId: tp.cpId,
        cpCode: tp.cpCode,
        cpVersion: tp.cpVersion,
        curriculumId: tp.curriculumId,
        subjectId: tp.subjectId,
        subjectCode: tp.subjectCode,
        subjectName: tp.subjectName,
        phase: tp.phase,
        element: tp.element,
        status: tp.status,
        archived: tp.archived,
      }));
  }

  getTpReferenceById(tpId: string): TpReferenceItem | null {
    const found = this.getResolvedTps().find((tp) => tp.id === tpId);
    if (!found) return null;
    return {
      tpId: found.id,
      code: found.code,
      title: found.title,
      formulation: found.formulation,
      targetCompetency: found.targetCompetency,
      materialScope: found.materialScope,
      achievementIndicator: found.achievementIndicator,
      complexity: found.complexity,
      suggestedOrder: found.suggestedOrder,
      cpId: found.cpId,
      cpCode: found.cpCode,
      cpVersion: found.cpVersion,
      curriculumId: found.curriculumId,
      subjectId: found.subjectId,
      subjectCode: found.subjectCode,
      subjectName: found.subjectName,
      phase: found.phase,
      element: found.element,
      status: found.status,
      archived: found.archived,
    };
  }

  // ==================== RESOLUSI & DASHBOARD ====================

  getResolvedTps(): ResolvedTpEntity[] {
    const curState = curriculumService.getState();
    const cpState = cpService.getState();

    return this.state.tps.map((tp) => {
      const cp = cpState.cps.find((c) => c.id === tp.cpId);
      const cur = curState.curriculums.find((c) => c.id === tp.curriculumId);
      const sub = curState.subjects.find((s) => s.id === tp.subjectId);
      const atpUsage = tp.archived
        ? { tpId: tp.id, atpCount: 0, atpCodes: [] }
        : this.resolveAtpUsage(tp);
      const cpCurrentVersion = cp?.version ?? tp.cpVersion;

      // Perubahan versi CP tidak pernah otomatis mengubah TP yang sudah disetujui;
      // hanya memberi penanda informatif `cpVersionOutdated` untuk pertimbangan guru.
      return {
        ...tp,
        cpCode: cp?.code ?? tp.cpId,
        cpCurrentVersion,
        cpVersionOutdated: Boolean(cp && cp.version !== tp.cpVersion),
        curriculumCode: cur?.code ?? tp.curriculumId,
        curriculumName: cur?.name ?? 'Kurikulum tidak ditemukan',
        subjectCode: sub?.code ?? tp.subjectId,
        subjectName: sub?.name ?? 'Mata pelajaran tidak ditemukan',
        linkedAtpCount: atpUsage.atpCount,
        linkedAtpCodes: atpUsage.atpCodes,
      };
    });
  }

  getSummaryStats(): TpSummaryStats {
    const resolved = this.getResolvedTps();
    const active = resolved.filter((t) => !t.archived);
    const archived = resolved.filter((t) => t.archived);

    const subjectMap = new Map<
      string,
      {
        subjectId: string;
        subjectCode: string;
        subjectName: string;
        total: number;
        approved: number;
      }
    >();

    active.forEach((t) => {
      const cur = subjectMap.get(t.subjectId) ?? {
        subjectId: t.subjectId,
        subjectCode: t.subjectCode,
        subjectName: t.subjectName,
        total: 0,
        approved: 0,
      };
      cur.total += 1;
      if (t.status === 'APPROVED') cur.approved += 1;
      subjectMap.set(t.subjectId, cur);
    });

    return {
      totalTps: active.length,
      approvedTps: active.filter((t) => t.status === 'APPROVED').length,
      draftGeneratedTps: active.filter((t) => t.status === 'DRAFT_GENERATED')
        .length,
      needsReviewTps: active.filter((t) => t.status === 'NEEDS_REVIEW').length,
      revisedTps: active.filter((t) => t.status === 'REVISED').length,
      archivedTps: archived.length,
      manualCount: active.filter((t) => t.source === 'MANUAL').length,
      generatedCount: active.filter((t) => t.source === 'RULE_GENERATED').length,
      bySubject: Array.from(subjectMap.values()).sort(
        (a, b) => b.total - a.total
      ),
    };
  }

  // ==================== MUTASI TP ====================

  validateTpDraft(
    input: TpFormInput,
    editingId?: string
  ): TpValidationErrors {
    return validateTpInput(input, this.state.tps, editingId);
  }

  previewCreateTpDiffs(input: TpFormInput): FieldChangeDiff[] {
    return buildCreateTpDiffs(normalizeTpInput(input));
  }

  previewUpdateTpDiffs(id: string, input: TpFormInput): FieldChangeDiff[] {
    const existing = this.state.tps.find((t) => t.id === id);
    if (!existing) return [];
    return computeTpDiffs(existing, normalizeTpInput(input));
  }

  createTp(rawInput: TpFormInput, actor: AuditActor): TpMutationResult {
    const errors = this.validateTpDraft(rawInput);
    if (hasTpValidationErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message: 'Periksa kembali kode TP, rumusan, indikator, dan referensi CP.',
      };
    }

    const normalized = normalizeTpInput(rawInput);
    const nowLabel = formatNowLabel(new Date());
    const created: TpEntity = {
      ...normalized,
      id: `tp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      version: 'v1.0',
      ownerName: actor.name,
      approvedAt: normalized.status === 'APPROVED' ? nowLabel : null,
      approvedBy: normalized.status === 'APPROVED' ? actor.name : null,
      archived: false,
      archivedAt: null,
      createdAt: nowLabel,
      updatedAt: nowLabel,
      versionHistory: [],
    };

    const auditEntry = buildAuditEntry({
      actionType:
        normalized.source === 'RULE_GENERATED'
          ? 'GENERATE_TP_OTOMATIS'
          : 'TAMBAH_TP_MANUAL',
      targetId: created.id,
      targetCode: created.code,
      actor,
      summary: `Menyimpan TP ${created.code} (${created.title}) dengan status ${formatTpStatusLabel(created.status)}.`,
      changes: buildCreateTpDiffs(normalized),
    });

    const nextState = this.commit({
      ...this.state,
      tps: [created, ...this.state.tps],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Tujuan Pembelajaran ${created.code} berhasil disimpan.`,
    };
  }

  saveGeneratedDrafts(
    drafts: GeneratedTpDraft[],
    actor: AuditActor
  ): { ok: boolean; savedCount: number; skippedCount: number; message: string } {
    let savedCount = 0;
    let skippedCount = 0;
    const nowLabel = formatNowLabel(new Date());
    const createdList: TpEntity[] = [];
    const auditEntries: TpAuditEntry[] = [];

    for (const draft of drafts) {
      // Pastikan kode unik jika user meng-generate ulang untuk CP yang sama
      let candidateCode = draft.code.trim().toUpperCase();
      let suffix = 1;
      const existingCodes = new Set([
        ...this.state.tps.map((t) => t.code.toUpperCase()),
        ...createdList.map((t) => t.code.toUpperCase()),
      ]);
      while (existingCodes.has(candidateCode)) {
        suffix += 1;
        candidateCode = `${draft.code.trim().toUpperCase()}-R${suffix}`;
      }

      const formInput: TpFormInput = {
        code: candidateCode,
        title: draft.title,
        formulation: draft.formulation,
        targetCompetency: draft.targetCompetency,
        materialScope: draft.materialScope,
        achievementIndicator: draft.achievementIndicator,
        complexity: draft.complexity,
        bloomLevel: draft.bloomLevel,
        soloLevel: draft.soloLevel,
        suggestedOrder: draft.suggestedOrder,
        cpId: draft.cpId,
        cpVersion: draft.cpVersion,
        curriculumId: draft.curriculumId,
        subjectId: draft.subjectId,
        phase: draft.phase,
        element: draft.element,
        source: 'RULE_GENERATED',
        status: draft.status,
        notes: draft.prerequisiteNote
          ? `Prasyarat disarankan: ${draft.prerequisiteNote}`
          : '',
        unidentifiedParts: draft.unidentifiedParts,
      };

      const errors = validateTpInput(
        formInput,
        [...createdList, ...this.state.tps]
      );
      if (hasTpValidationErrors(errors)) {
        skippedCount += 1;
        continue;
      }

      const entity: TpEntity = {
        ...normalizeTpInput(formInput),
        id: `tp-${Date.now()}-${savedCount}-${Math.random().toString(36).slice(2, 5)}`,
        version: 'v1.0',
        ownerName: actor.name,
        approvedAt: null,
        approvedBy: null,
        archived: false,
        archivedAt: null,
        createdAt: nowLabel,
        updatedAt: nowLabel,
        versionHistory: [],
      };
      createdList.push(entity);
      savedCount += 1;

      auditEntries.push(
        buildAuditEntry({
          actionType: 'GENERATE_TP_OTOMATIS',
          targetId: entity.id,
          targetCode: entity.code,
          actor,
          summary: `Menyimpan hasil generator berbasis aturan ${entity.code} (${formatTpStatusLabel(entity.status)}) dari CP ${entity.cpId} (${entity.cpVersion}).`,
          changes: buildCreateTpDiffs(formInput),
        })
      );
    }

    if (createdList.length === 0) {
      return {
        ok: false,
        savedCount: 0,
        skippedCount,
        message:
          'Tidak ada draf TP yang dapat disimpan (periksa kelengkapan rumusan/duplikasi pada draf).',
      };
    }

    this.commit({
      ...this.state,
      tps: [...createdList, ...this.state.tps],
      auditLogs: [...auditEntries, ...this.state.auditLogs],
    });

    return {
      ok: true,
      savedCount,
      skippedCount,
      message: `${savedCount} draf TP hasil generator berhasil disimpan ke Daftar TP (menunggu peninjauan & persetujuan guru sebelum dipakai di ATP).`,
    };
  }

  updateTp(
    id: string,
    rawInput: TpFormInput,
    actor: AuditActor
  ): TpMutationResult {
    const existing = this.state.tps.find((t) => t.id === id);
    if (!existing) {
      return { ok: false, state: this.state, message: 'Data TP tidak ditemukan.' };
    }

    const errors = this.validateTpDraft(rawInput, id);
    if (hasTpValidationErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message: 'Periksa kembali kolom Tujuan Pembelajaran yang belum valid.',
      };
    }

    const normalized = normalizeTpInput(rawInput);
    const diffs = computeTpDiffs(existing, normalized);
    if (diffs.length === 0) {
      return {
        ok: false,
        state: this.state,
        message: 'Tidak ada perubahan data TP untuk disimpan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const snapshot: TpVersionSnapshot = {
      id: `tpv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      version: existing.version,
      title: existing.title,
      formulation: existing.formulation,
      targetCompetency: existing.targetCompetency,
      materialScope: existing.materialScope,
      achievementIndicator: existing.achievementIndicator,
      complexity: existing.complexity,
      status: existing.status,
      recordedAt: existing.updatedAt,
      actorName: actor.name,
      changeSummary: `Perubahan ${diffs.map((d) => d.label).join(', ')}.`,
    };

    const nextStatus =
      existing.status === 'APPROVED' &&
      (normalized.formulation !== existing.formulation ||
        normalized.achievementIndicator !== existing.achievementIndicator)
        ? 'REVISED'
        : normalized.status;

    const updated: TpEntity = {
      ...existing,
      ...normalized,
      status: nextStatus,
      version: bumpMinorVersion(existing.version),
      updatedAt: nowLabel,
      versionHistory: [snapshot, ...existing.versionHistory],
    };

    const auditEntry = buildAuditEntry({
      actionType: 'UBAH_TP',
      targetId: updated.id,
      targetCode: updated.code,
      actor,
      summary: `Memperbarui TP ${updated.code} ke ${updated.version} (${diffs.map((d) => d.label).slice(0, 3).join(', ')}).`,
      changes: diffs,
    });

    const nextState = this.commit({
      ...this.state,
      tps: this.state.tps.map((t) => (t.id === id ? updated : t)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `TP ${updated.code} berhasil diperbarui (${updated.version}).`,
    };
  }

  approveTp(id: string, actor: AuditActor): TpMutationResult {
    const existing = this.state.tps.find((t) => t.id === id);
    if (!existing || existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'TP tidak ditemukan atau berstatus arsip.',
      };
    }
    if (existing.status === 'APPROVED') {
      return {
        ok: false,
        state: this.state,
        message: `TP ${existing.code} sudah berstatus Disetujui.`,
      };
    }
    if (existing.formulation.trim().length < 15) {
      return {
        ok: false,
        state: this.state,
        message: 'Lengkapi rumusan TP terlebih dahulu sebelum menyetujui.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: TpEntity = {
      ...existing,
      status: 'APPROVED',
      approvedAt: nowLabel,
      approvedBy: actor.name,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'SETUJUI_TP',
      targetId: updated.id,
      targetCode: updated.code,
      actor,
      summary: `Menyetujui TP ${updated.code} sehingga siap menjadi referensi modul ATP.`,
      changes: [
        {
          field: 'status',
          label: 'Status TP',
          before: formatTpStatusLabel(existing.status),
          after: 'Disetujui',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      tps: this.state.tps.map((t) => (t.id === id ? updated : t)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `TP ${updated.code} disetujui dan siap digunakan pada modul ATP.`,
    };
  }

  approveMultipleTps(
    ids: string[],
    actor: AuditActor
  ): { ok: boolean; approvedCount: number; message: string } {
    const idSet = new Set(ids);
    const nowLabel = formatNowLabel(new Date());
    const auditEntries: TpAuditEntry[] = [];
    let approvedCount = 0;

    const nextTps = this.state.tps.map((tp) => {
      if (
        !idSet.has(tp.id) ||
        tp.archived ||
        tp.status === 'APPROVED' ||
        tp.formulation.trim().length < 15
      ) {
        return tp;
      }
      approvedCount += 1;
      auditEntries.push(
        buildAuditEntry({
          actionType: 'SETUJUI_TP',
          targetId: tp.id,
          targetCode: tp.code,
          actor,
          summary: `Menyetujui TP ${tp.code} secara kolektif sehingga siap menjadi referensi modul ATP.`,
          changes: [
            {
              field: 'status',
              label: 'Status TP',
              before: formatTpStatusLabel(tp.status),
              after: 'Disetujui',
            },
          ],
        })
      );
      return {
        ...tp,
        status: 'APPROVED' as const,
        approvedAt: nowLabel,
        approvedBy: actor.name,
        updatedAt: nowLabel,
      };
    });

    if (approvedCount === 0) {
      return {
        ok: false,
        approvedCount: 0,
        message: 'Tidak ada draf TP yang memenuhi syarat untuk disetujui.',
      };
    }

    this.commit({
      ...this.state,
      tps: nextTps,
      auditLogs: [...auditEntries, ...this.state.auditLogs],
    });

    return {
      ok: true,
      approvedCount,
      message: `${approvedCount} TP berhasil disetujui dan siap disusun pada modul ATP.`,
    };
  }

  duplicateTpAsDraft(id: string, actor: AuditActor): TpMutationResult {
    const existing = this.state.tps.find((t) => t.id === id);
    if (!existing) {
      return { ok: false, state: this.state, message: 'Data TP tidak ditemukan.' };
    }

    const existingCodes = new Set(this.state.tps.map((t) => t.code.toUpperCase()));
    let copyNum = 1;
    let nextCode = `${existing.code}-COPY${copyNum}`;
    while (existingCodes.has(nextCode.toUpperCase())) {
      copyNum += 1;
      nextCode = `${existing.code}-COPY${copyNum}`;
    }

    const nowLabel = formatNowLabel(new Date());
    const duplicated: TpEntity = {
      ...existing,
      id: `tp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      code: nextCode,
      title: `${existing.title} (Salinan Draf)`,
      source: 'DUPLICATED',
      status: 'REVISED',
      version: 'v1.0',
      ownerName: actor.name,
      approvedAt: null,
      approvedBy: null,
      archived: false,
      archivedAt: null,
      createdAt: nowLabel,
      updatedAt: nowLabel,
      versionHistory: [],
    };

    const auditEntry = buildAuditEntry({
      actionType: 'DUPLIKASI_TP',
      targetId: duplicated.id,
      targetCode: duplicated.code,
      actor,
      summary: `Menduplikasi ${existing.code} menjadi draf baru ${duplicated.code}.`,
      changes: [
        {
          field: 'code',
          label: 'Kode TP',
          before: existing.code,
          after: duplicated.code,
        },
        {
          field: 'status',
          label: 'Status TP',
          before: formatTpStatusLabel(existing.status),
          after: 'Revisi (Draf)',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      tps: [duplicated, ...this.state.tps],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `TP ${existing.code} diduplikasi sebagai draf ${duplicated.code}.`,
    };
  }

  archiveTp(id: string, actor: AuditActor): TpMutationResult {
    const existing = this.state.tps.find((t) => t.id === id);
    if (!existing || existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'TP tidak ditemukan atau sudah diarsipkan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: TpEntity = {
      ...existing,
      archived: true,
      archivedAt: nowLabel,
      status: 'ARCHIVED',
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'ARSIPKAN_TP',
      targetId: updated.id,
      targetCode: updated.code,
      actor,
      summary: `Mengarsipkan TP ${updated.code} dengan mempertahankan riwayat versi dan referensi CP.`,
      changes: [
        {
          field: 'status',
          label: 'Status TP',
          before: formatTpStatusLabel(existing.status),
          after: 'Arsip',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      tps: this.state.tps.map((t) => (t.id === id ? updated : t)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `TP ${updated.code} berhasil diarsipkan.`,
    };
  }

  restoreTp(id: string, actor: AuditActor): TpMutationResult {
    const existing = this.state.tps.find((t) => t.id === id);
    if (!existing || !existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'TP arsip tidak ditemukan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: TpEntity = {
      ...existing,
      archived: false,
      archivedAt: null,
      status: 'REVISED',
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'PULIHKAN_TP',
      targetId: updated.id,
      targetCode: updated.code,
      actor,
      summary: `Memulihkan TP ${updated.code} dari arsip dengan status Revisi.`,
      changes: [
        {
          field: 'status',
          label: 'Status TP',
          before: 'Arsip',
          after: 'Revisi',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      tps: this.state.tps.map((t) => (t.id === id ? updated : t)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `TP ${updated.code} berhasil dipulihkan dari arsip.`,
    };
  }

  deleteTp(id: string, actor: AuditActor): TpMutationResult {
    const existing = this.state.tps.find((t) => t.id === id);
    if (!existing) {
      return { ok: false, state: this.state, message: 'TP tidak ditemukan.' };
    }

    const atpUsage = this.resolveAtpUsage(existing);
    if (atpUsage.atpCount > 0) {
      return {
        ok: false,
        state: this.state,
        message: `TP ${existing.code} tidak dapat dihapus permanen karena telah digunakan pada modul ATP (${atpUsage.atpCodes.join(', ')}). Gunakan fitur Arsipkan.`,
      };
    }

    const auditEntry = buildAuditEntry({
      actionType: 'HAPUS_TP',
      targetId: existing.id,
      targetCode: existing.code,
      actor,
      summary: `Menghapus TP ${existing.code} (${existing.title}).`,
      changes: [
        {
          field: 'code',
          label: 'Tujuan Pembelajaran',
          before: `${existing.code} — ${existing.title}`,
          after: 'Dihapus',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      tps: this.state.tps.filter((t) => t.id !== id),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `TP ${existing.code} berhasil dihapus.`,
    };
  }

  resetToSeed(): TpModuleState {
    const seed = this.repository.reset();
    this.state = seed;
    this.listeners.forEach((l) => l(seed));
    return seed;
  }
}

export const tpService = new TpService(new LocalStorageTpRepository());
