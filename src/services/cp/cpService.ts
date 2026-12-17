import type {
  CpAuditActionType,
  CpAuditEntry,
  CpCurriculumCount,
  CpEntity,
  CpFormInput,
  CpModuleState,
  CpPhaseCount,
  CpReferenceItem,
  CpSubjectCount,
  CpSummaryStats,
  CpTpUsageInfo,
  CpTpUsageProvider,
  CpValidationErrors,
  CpVersionSnapshot,
  ResolvedCpEntity,
} from '../../types/cp';
import type { FieldChangeDiff } from '../../types/institution';
import { curriculumService } from '../curriculum/curriculumService';
import { foundationService } from '../foundationService';
import type { AuditActor } from '../institution/institutionService';
import { LocalStorageCpRepository, type CpRepository } from './cpRepository';
import {
  buildCreateCpDiffs,
  computeCpDiffs,
  formatCpStatusLabel,
  getAllowedPhasesForCurriculumSubject,
  hasCpValidationErrors,
  normalizeCpInput,
  validateCpInput,
} from './cpValidation';

export interface CpMutationResult {
  ok: boolean;
  state: CpModuleState;
  errors?: CpValidationErrors;
  message?: string;
}

const CP_AUDIT_ACTION_LABELS: Record<CpAuditActionType, string> = {
  TAMBAH_CP: 'Penambahan CP',
  UBAH_IDENTITAS_CP: 'Perubahan Identitas CP',
  UBAH_DESKRIPSI_CP: 'Perubahan Deskripsi CP',
  UBAH_ELEMEN_CP: 'Perubahan Elemen CP',
  UBAH_VERSI_CP: 'Perubahan Versi CP',
  UBAH_STATUS_CP: 'Perubahan Status CP',
  ARSIPKAN_CP: 'Pengarsipan CP',
  PULIHKAN_CP: 'Pemulihan CP',
  HAPUS_CP: 'Penghapusan CP',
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
  actionType: CpAuditActionType;
  targetId: string;
  targetCode: string;
  actor: AuditActor;
  summary: string;
  changes: FieldChangeDiff[];
}): CpAuditEntry {
  const now = new Date();
  return {
    id: `cpaud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestampIso: now.toISOString(),
    timestampLabel: formatNowLabel(now),
    actionType: params.actionType,
    actionLabel: CP_AUDIT_ACTION_LABELS[params.actionType],
    targetId: params.targetId,
    targetCode: params.targetCode,
    actorName: params.actor.name,
    actorRole: params.actor.roleLabel,
    summary: params.summary,
    changes: params.changes,
  };
}

/**
 * Provider default pengecekan pemakaian CP oleh modul TP (data fondasi).
 * Pada Sprint 7, modul TP dapat mendaftarkan provider live melalui `registerTpUsageProvider`.
 */
const defaultFoundationTpUsageProvider: CpTpUsageProvider = (cp) => {
  const matched = foundationService
    .getTps()
    .filter(
      (tp) => tp.cpCode.trim().toUpperCase() === cp.code.trim().toUpperCase()
    );
  return {
    cpId: cp.id,
    tpCount: matched.length,
    tpCodes: matched.map((tp) => tp.code),
  };
};

type CpListener = (state: CpModuleState) => void;

export class CpService {
  private readonly repository: CpRepository;
  private state: CpModuleState;
  private readonly listeners = new Set<CpListener>();
  private readonly tpUsageProviders = new Set<CpTpUsageProvider>([
    defaultFoundationTpUsageProvider,
  ]);

  constructor(repository: CpRepository) {
    this.repository = repository;
    this.state = this.repository.load();
  }

  getState(): CpModuleState {
    return this.state;
  }

  subscribe(listener: CpListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private commit(nextState: CpModuleState): CpModuleState {
    this.state = nextState;
    this.repository.save(nextState);
    this.listeners.forEach((listener) => listener(nextState));
    return nextState;
  }

  // ==================== KONTRAK REFERENSI UNTUK MODUL TP (SPRINT 7) ====================

  registerTpUsageProvider(provider: CpTpUsageProvider): () => void {
    this.tpUsageProviders.add(provider);
    return () => {
      this.tpUsageProviders.delete(provider);
    };
  }

  getTpUsage(cpId: string): CpTpUsageInfo {
    const cp = this.state.cps.find((item) => item.id === cpId);
    if (!cp) return { cpId, tpCount: 0, tpCodes: [] };
    return this.resolveTpUsageForEntity(cp);
  }

  private resolveTpUsageForEntity(cp: CpEntity): CpTpUsageInfo {
    const codeSet = new Set<string>();
    this.tpUsageProviders.forEach((provider) => {
      const info = provider({ id: cp.id, code: cp.code });
      info.tpCodes.forEach((c) => codeSet.add(c));
    });
    const tpCodes = Array.from(codeSet);
    return {
      cpId: cp.id,
      tpCount: tpCodes.length,
      tpCodes,
    };
  }

  getCpReferenceCatalog(options?: {
    curriculumId?: string;
    subjectId?: string;
    phase?: string;
    includeArchived?: boolean;
  }): CpReferenceItem[] {
    return this.getResolvedCps()
      .filter((cp) => {
        if (!options?.includeArchived && cp.archived) return false;
        if (options?.curriculumId && cp.curriculumId !== options.curriculumId) {
          return false;
        }
        if (options?.subjectId && cp.subjectId !== options.subjectId) {
          return false;
        }
        if (options?.phase && cp.phase !== options.phase) return false;
        return true;
      })
      .map((cp) => ({
        cpId: cp.id,
        code: cp.code,
        curriculumId: cp.curriculumId,
        curriculumCode: cp.curriculumCode,
        curriculumName: cp.curriculumName,
        subjectId: cp.subjectId,
        subjectCode: cp.subjectCode,
        subjectName: cp.subjectName,
        phase: cp.phase,
        element: cp.element,
        description: cp.description,
        version: cp.version,
        status: cp.status,
        archived: cp.archived,
      }));
  }

  getCpReferenceById(cpId: string): CpReferenceItem | null {
    const found = this.getResolvedCps().find((cp) => cp.id === cpId);
    if (!found) return null;
    return {
      cpId: found.id,
      code: found.code,
      curriculumId: found.curriculumId,
      curriculumCode: found.curriculumCode,
      curriculumName: found.curriculumName,
      subjectId: found.subjectId,
      subjectCode: found.subjectCode,
      subjectName: found.subjectName,
      phase: found.phase,
      element: found.element,
      description: found.description,
      version: found.version,
      status: found.status,
      archived: found.archived,
    };
  }

  // ==================== RESOLUSI & STATISTIK ====================

  private getResolvers() {
    const curState = curriculumService.getState();
    return {
      resolveCurriculum: (curriculumId: string) => {
        const found = curState.curriculums.find((c) => c.id === curriculumId);
        return found ? `${found.code} — ${found.name}` : curriculumId;
      },
      resolveSubject: (subjectId: string) => {
        const found = curState.subjects.find((s) => s.id === subjectId);
        return found ? `${found.code} — ${found.name}` : subjectId;
      },
    };
  }

  getAllowedPhases(curriculumId: string, subjectId: string) {
    const curState = curriculumService.getState();
    return getAllowedPhasesForCurriculumSubject({
      curriculumId,
      subjectId,
      structures: curState.structures,
      lockedLevel: curriculumService.getLockedEducationLevel(),
    });
  }

  getResolvedCps(): ResolvedCpEntity[] {
    const curState = curriculumService.getState();
    return this.state.cps.map((cp) => {
      const cur = curState.curriculums.find((c) => c.id === cp.curriculumId);
      const sub = curState.subjects.find((s) => s.id === cp.subjectId);
      // Hanya CP non-arsip dari kurikulum aktif/utama yang cocok kode TP fondasi atau jika provider mencocokkan ID langsung
      const tpUsage =
        cur?.archived || cp.archived
          ? { cpId: cp.id, tpCount: 0, tpCodes: [] }
          : this.resolveTpUsageForEntity(cp);
      return {
        ...cp,
        curriculumCode: cur?.code ?? cp.curriculumId,
        curriculumName: cur?.name ?? 'Kurikulum tidak ditemukan',
        curriculumStatus: cur?.status ?? 'UNKNOWN',
        curriculumArchived: cur?.archived ?? false,
        subjectCode: sub?.code ?? cp.subjectId,
        subjectName: sub?.name ?? 'Mata pelajaran tidak ditemukan',
        subjectGroup: sub?.subjectGroup ?? 'UNKNOWN',
        subjectArchived: sub?.archived ?? false,
        linkedTpCount: tpUsage.tpCount,
        linkedTpCodes: tpUsage.tpCodes,
      };
    });
  }

  getSummaryStats(): CpSummaryStats {
    const resolved = this.getResolvedCps();
    const nonArchived = resolved.filter((cp) => !cp.archived);
    const archived = resolved.filter((cp) => cp.archived);

    const phaseMap = new Map<string, CpPhaseCount>();
    const subjectMap = new Map<string, CpSubjectCount>();
    const curriculumMap = new Map<string, CpCurriculumCount>();

    nonArchived.forEach((cp) => {
      const ph = phaseMap.get(cp.phase) ?? {
        phase: cp.phase,
        total: 0,
        active: 0,
      };
      ph.total += 1;
      if (cp.status === 'AKTIF') ph.active += 1;
      phaseMap.set(cp.phase, ph);

      const sb = subjectMap.get(cp.subjectId) ?? {
        subjectId: cp.subjectId,
        subjectCode: cp.subjectCode,
        subjectName: cp.subjectName,
        total: 0,
        active: 0,
      };
      sb.total += 1;
      if (cp.status === 'AKTIF') sb.active += 1;
      subjectMap.set(cp.subjectId, sb);
    });

    // Distribusi kurikulum menyertakan CP aktif maupun arsip agar ketertelusuran kurikulum historis terlihat jelas
    resolved.forEach((cp) => {
      const cr = curriculumMap.get(cp.curriculumId) ?? {
        curriculumId: cp.curriculumId,
        curriculumCode: cp.curriculumCode,
        curriculumName: cp.curriculumName,
        archived: cp.curriculumArchived,
        total: 0,
        active: 0,
      };
      cr.total += 1;
      if (!cp.archived && cp.status === 'AKTIF') cr.active += 1;
      curriculumMap.set(cp.curriculumId, cr);
    });

    return {
      totalCps: nonArchived.length,
      activeCps: nonArchived.filter((cp) => cp.status === 'AKTIF').length,
      revisionCps: nonArchived.filter((cp) => cp.status === 'REVISI').length,
      inactiveCps: nonArchived.filter((cp) => cp.status === 'NONAKTIF').length,
      archivedCps: archived.length,
      byPhase: Array.from(phaseMap.values()).sort((a, b) =>
        a.phase.localeCompare(b.phase, 'id')
      ),
      bySubject: Array.from(subjectMap.values()).sort(
        (a, b) => b.total - a.total || a.subjectName.localeCompare(b.subjectName, 'id')
      ),
      byCurriculum: Array.from(curriculumMap.values()).sort(
        (a, b) => Number(a.archived) - Number(b.archived) || b.total - a.total
      ),
    };
  }

  // ==================== VALIDASI & PREVIEW DIFF ====================

  validateCpDraft(
    input: CpFormInput,
    editingId?: string
  ): CpValidationErrors {
    const curState = curriculumService.getState();
    return validateCpInput(input, {
      curriculums: curState.curriculums,
      subjects: curState.subjects,
      structures: curState.structures,
      existingCps: this.state.cps,
      lockedLevel: curriculumService.getLockedEducationLevel(),
      editingId,
    });
  }

  previewCreateCpDiffs(input: CpFormInput): FieldChangeDiff[] {
    return buildCreateCpDiffs(normalizeCpInput(input), this.getResolvers());
  }

  previewUpdateCpDiffs(id: string, input: CpFormInput): FieldChangeDiff[] {
    const existing = this.state.cps.find((cp) => cp.id === id);
    if (!existing) return [];
    return computeCpDiffs(existing, normalizeCpInput(input), this.getResolvers());
  }

  // ==================== MUTASI CP ====================

  createCp(rawInput: CpFormInput, actor: AuditActor): CpMutationResult {
    const errors = this.validateCpDraft(rawInput);
    if (hasCpValidationErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message:
          'Periksa kembali kode CP, relasi kurikulum/mapel, kesesuaian fase struktur, elemen, dan deskripsi CP.',
      };
    }

    const normalized = normalizeCpInput(rawInput);
    const resolvers = this.getResolvers();
    const nowLabel = formatNowLabel(new Date());

    const created: CpEntity = {
      ...normalized,
      id: `cp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      archived: false,
      archivedAt: null,
      createdAt: nowLabel,
      updatedAt: nowLabel,
      versionHistory: [],
    };

    const auditEntry = buildAuditEntry({
      actionType: 'TAMBAH_CP',
      targetId: created.id,
      targetCode: created.code,
      actor,
      summary: `Menambahkan CP ${created.code} (${created.version}) untuk ${resolvers.resolveSubject(created.subjectId)} · ${created.phase} (${created.element}).`,
      changes: buildCreateCpDiffs(normalized, resolvers),
    });

    const nextState = this.commit({
      ...this.state,
      cps: [created, ...this.state.cps],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Capaian Pembelajaran ${created.code} (${created.version}) berhasil ditambahkan.`,
    };
  }

  updateCp(
    id: string,
    rawInput: CpFormInput,
    actor: AuditActor,
    versionChangeNote?: string
  ): CpMutationResult {
    const existing = this.state.cps.find((cp) => cp.id === id);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Data Capaian Pembelajaran tidak ditemukan.',
      };
    }

    const errors = this.validateCpDraft(rawInput, id);
    if (hasCpValidationErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message: 'Periksa kembali kolom Capaian Pembelajaran yang belum valid.',
      };
    }

    const normalized = normalizeCpInput(rawInput);
    const resolvers = this.getResolvers();
    const diffs = computeCpDiffs(existing, normalized, resolvers);
    if (diffs.length === 0) {
      return {
        ok: false,
        state: this.state,
        message: 'Tidak ada perubahan data CP untuk disimpan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const versionChanged = existing.version !== normalized.version;
    const descriptionChanged = existing.description !== normalized.description;
    const elementChanged = existing.element !== normalized.element;

    let nextHistory: CpVersionSnapshot[] = existing.versionHistory;
    if (versionChanged || descriptionChanged || elementChanged) {
      const snapshot: CpVersionSnapshot = {
        id: `cpv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        version: existing.version,
        curriculumId: existing.curriculumId,
        phase: existing.phase,
        element: existing.element,
        description: existing.description,
        status: existing.status,
        notes: existing.notes,
        recordedAt: existing.updatedAt,
        actorName: actor.name,
        changeSummary:
          versionChangeNote?.trim() ||
          (versionChanged
            ? `Pembaruan versi dari ${existing.version} menjadi ${normalized.version}.`
            : `Pembaruan atribut (${diffs.map((d) => d.label).join(', ')}).`),
      };
      nextHistory = [snapshot, ...existing.versionHistory];
    }

    let actionType: CpAuditActionType;
    if (versionChanged) {
      actionType = 'UBAH_VERSI_CP';
    } else if (diffs.length === 1 && diffs[0].field === 'description') {
      actionType = 'UBAH_DESKRIPSI_CP';
    } else if (diffs.length === 1 && diffs[0].field === 'element') {
      actionType = 'UBAH_ELEMEN_CP';
    } else if (diffs.length === 1 && diffs[0].field === 'status') {
      actionType = 'UBAH_STATUS_CP';
    } else {
      actionType = 'UBAH_IDENTITAS_CP';
    }

    const updated: CpEntity = {
      ...existing,
      ...normalized,
      updatedAt: nowLabel,
      versionHistory: nextHistory,
    };

    const auditEntry = buildAuditEntry({
      actionType,
      targetId: updated.id,
      targetCode: updated.code,
      actor,
      summary: versionChanged
        ? `Memperbarui CP ${updated.code} dari versi ${existing.version} ke ${updated.version} (riwayat versi sebelumnya disimpan).`
        : `Memperbarui ${diffs.length} atribut CP ${updated.code} (${diffs
            .map((d) => d.label)
            .slice(0, 3)
            .join(', ')}${diffs.length > 3 ? ', …' : ''}).`,
      changes: diffs,
    });

    const nextState = this.commit({
      ...this.state,
      cps: this.state.cps.map((cp) => (cp.id === id ? updated : cp)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: versionChanged
        ? `Versi baru ${updated.version} untuk CP ${updated.code} berhasil diterbitkan.`
        : `Perubahan CP ${updated.code} berhasil disimpan.`,
    };
  }

  archiveCp(id: string, actor: AuditActor): CpMutationResult {
    const existing = this.state.cps.find((cp) => cp.id === id);
    if (!existing || existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Data CP tidak ditemukan atau sudah diarsipkan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: CpEntity = {
      ...existing,
      archived: true,
      archivedAt: nowLabel,
      status: 'NONAKTIF',
      updatedAt: nowLabel,
    };

    const changes: FieldChangeDiff[] = [
      {
        field: 'archived',
        label: 'Status Arsip CP',
        before: 'Terdaftar',
        after: 'Diarsipkan',
      },
    ];
    if (existing.status !== 'NONAKTIF') {
      changes.push({
        field: 'status',
        label: 'Status CP',
        before: formatCpStatusLabel(existing.status),
        after: 'Nonaktif',
      });
    }

    const auditEntry = buildAuditEntry({
      actionType: 'ARSIPKAN_CP',
      targetId: updated.id,
      targetCode: updated.code,
      actor,
      summary: `Mengarsipkan CP ${updated.code} (${updated.version}) dengan mempertahankan seluruh riwayat versi dan relasi historis.`,
      changes,
    });

    const nextState = this.commit({
      ...this.state,
      cps: this.state.cps.map((cp) => (cp.id === id ? updated : cp)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Capaian Pembelajaran ${updated.code} berhasil diarsipkan.`,
    };
  }

  restoreCp(id: string, actor: AuditActor): CpMutationResult {
    const existing = this.state.cps.find((cp) => cp.id === id);
    if (!existing || !existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Data CP arsip tidak ditemukan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: CpEntity = {
      ...existing,
      archived: false,
      archivedAt: null,
      status: 'REVISI',
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'PULIHKAN_CP',
      targetId: updated.id,
      targetCode: updated.code,
      actor,
      summary: `Memulihkan CP ${updated.code} (${updated.version}) dari arsip ke daftar CP dengan status Revisi.`,
      changes: [
        {
          field: 'archived',
          label: 'Status Arsip CP',
          before: 'Diarsipkan',
          after: 'Terdaftar',
        },
        {
          field: 'status',
          label: 'Status CP',
          before: formatCpStatusLabel(existing.status),
          after: 'Revisi',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      cps: this.state.cps.map((cp) => (cp.id === id ? updated : cp)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Capaian Pembelajaran ${updated.code} berhasil dipulihkan dari arsip.`,
    };
  }

  deleteCp(id: string, actor: AuditActor): CpMutationResult {
    const existing = this.state.cps.find((cp) => cp.id === id);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Data CP tidak ditemukan.',
      };
    }

    const cur = curriculumService
      .getState()
      .curriculums.find((c) => c.id === existing.curriculumId);
    if (cur?.archived) {
      return {
        ok: false,
        state: this.state,
        message: `CP ${existing.code} merupakan bagian dari kurikulum historis (${cur.code}) dan tidak dapat dihapus.`,
      };
    }

    const tpUsage = this.resolveTpUsageForEntity(existing);
    if (tpUsage.tpCount > 0) {
      return {
        ok: false,
        state: this.state,
        message: `CP ${existing.code} tidak dapat dihapus karena telah direferensikan oleh ${tpUsage.tpCount} Tujuan Pembelajaran (${tpUsage.tpCodes.join(', ')}). Gunakan fitur Arsipkan jika sudah tidak berlaku.`,
      };
    }

    const resolvers = this.getResolvers();
    const auditEntry = buildAuditEntry({
      actionType: 'HAPUS_CP',
      targetId: existing.id,
      targetCode: existing.code,
      actor,
      summary: `Menghapus CP ${existing.code} (${existing.version}) pada ${resolvers.resolveSubject(existing.subjectId)} · ${existing.phase}.`,
      changes: [
        {
          field: 'code',
          label: 'Capaian Pembelajaran',
          before: `${existing.code} (${existing.version}) · ${existing.element}`,
          after: 'Dihapus',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      cps: this.state.cps.filter((cp) => cp.id !== id),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Capaian Pembelajaran ${existing.code} berhasil dihapus.`,
    };
  }

  resetToSeed(): CpModuleState {
    const seed = this.repository.reset();
    this.state = seed;
    this.listeners.forEach((listener) => listener(seed));
    return seed;
  }
}

export const cpService = new CpService(new LocalStorageCpRepository());
