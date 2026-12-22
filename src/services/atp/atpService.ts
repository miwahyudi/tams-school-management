import type {
  AtpAuditActionType,
  AtpAuditEntry,
  AtpBuilderDraftInput,
  AtpCpSnapshot,
  AtpDimensionCount,
  AtpEntity,
  AtpLifecycleStatus,
  AtpModuleState,
  AtpReferenceItem,
  AtpRpmUsageInfo,
  AtpRpmUsageProvider,
  AtpSummaryStats,
  AtpTpItem,
  AtpTpSnapshot,
  AtpValidationIssue,
  AtpValidationReport,
  AtpVersionComparisonResult,
  AtpVersionSnapshot,
  ResolvedAtpEntity,
  ResolvedAtpItem,
} from '../../types/atp';
import type { CpReferenceItem } from '../../types/cp';
import type { FieldChangeDiff } from '../../types/institution';
import type { TpReferenceItem } from '../../types/tp';
import { cpService } from '../cp/cpService';
import { curriculumService } from '../curriculum/curriculumService';
import type { AuditActor } from '../institution/institutionService';
import { knowledgeBaseService } from '../knowledgeBase/knowledgeBaseService';
import { tpService } from '../tp/tpService';
import {
  analyzeDependencyGraph,
  computeDeterministicProgression,
  evaluateItemSequenceStatuses,
  type ProgressionCandidateMeta,
  type ProgressionRecommendationResult,
} from './atpProgressionEngine';
import { LocalStorageAtpRepository, type AtpRepository } from './atpRepository';
import {
  compareTwoAtpSnapshots,
  computeAtpDraftDiffs,
  formatAtpStatusLabel,
  normalizeAtpDraft,
  validateAtpDocument,
} from './atpValidation';

export interface AtpMutationResult {
  ok: boolean;
  state: AtpModuleState;
  atp?: AtpEntity;
  validation?: AtpValidationReport;
  message?: string;
}

const ATP_AUDIT_LABELS: Record<AtpAuditActionType, string> = {
  BUAT_ATP: 'Pembuatan ATP',
  UBAH_IDENTITAS_ATP: 'Perubahan Identitas ATP',
  UBAH_CP_ATP: 'Perubahan CP Rujukan ATP',
  TAMBAH_TP_ATP: 'Penambahan TP ke ATP',
  HAPUS_TP_ATP: 'Pengeluaran TP dari ATP',
  SUSUN_ALUR_ATP: 'Penyusunan Alur & Tahapan ATP',
  TERAPKAN_REKOMENDASI_ALUR: 'Penerapan Rekomendasi Progresi Lokal',
  UBAH_PRASYARAT_ATP: 'Perubahan Relasi Prasyarat TP',
  AJUKAN_TINJAUAN_ATP: 'Pengajuan Tinjauan ATP',
  SETUJUI_ATP: 'Persetujuan ATP',
  REVISI_ATP: 'Penetapan Revisi ATP',
  DUPLIKASI_ATP: 'Duplikasi ATP sebagai Draf',
  ARSIPKAN_ATP: 'Pengarsipan ATP',
  PULIHKAN_ATP: 'Pemulihan ATP dari Arsip',
  HAPUS_ATP: 'Penghapusan ATP',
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

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function buildAuditEntry(params: {
  entityId: string;
  targetCode: string;
  actionType: AtpAuditActionType;
  actor: AuditActor;
  beforeSummary: string;
  afterSummary: string;
  summary: string;
  changes: FieldChangeDiff[];
}): AtpAuditEntry {
  const now = new Date();
  return {
    id: `atpaud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    entityId: params.entityId,
    targetId: params.entityId,
    targetCode: params.targetCode,
    actionType: params.actionType,
    actionLabel: ATP_AUDIT_LABELS[params.actionType],
    timestampIso: now.toISOString(),
    timestampLabel: formatNowLabel(now),
    actorName: params.actor.name,
    actorRole: params.actor.roleLabel,
    beforeSummary: params.beforeSummary,
    afterSummary: params.afterSummary,
    summary: params.summary,
    changes: params.changes,
  };
}

function buildCpSnapshots(
  cpIds: string[],
  cpCatalogById: Map<string, CpReferenceItem>,
  existingSnapshots: AtpCpSnapshot[] = [],
  capturedAt: string
): AtpCpSnapshot[] {
  return cpIds.map((cpId) => {
    const live = cpCatalogById.get(cpId);
    const prev = existingSnapshots.find((s) => s.cpId === cpId);
    if (live) {
      return {
        cpId: live.cpId,
        code: live.code,
        version: live.version,
        curriculumId: live.curriculumId,
        subjectId: live.subjectId,
        phase: live.phase,
        element: live.element,
        description: live.description,
        capturedAt,
      };
    }
    if (prev) return cloneJson(prev);
    return {
      cpId,
      code: cpId,
      version: 'v1.0',
      curriculumId: '',
      subjectId: '',
      phase: '',
      element: '—',
      description: 'Referensi CP historis',
      capturedAt,
    };
  });
}

function buildTpSnapshots(
  items: AtpTpItem[],
  tpCatalogById: Map<string, TpReferenceItem>,
  existingSnapshots: AtpTpSnapshot[] = [],
  capturedAt: string
): AtpTpSnapshot[] {
  const tpRawById = new Map(tpService.getState().tps.map((t) => [t.id, t]));

  return items.map((item) => {
    const liveRef = tpCatalogById.get(item.tpId);
    const liveRaw = tpRawById.get(item.tpId);
    const prev = existingSnapshots.find((s) => s.tpId === item.tpId);
    if (liveRef && liveRaw) {
      return {
        tpId: liveRef.tpId,
        code: liveRef.code,
        version: liveRaw.version,
        title: liveRef.title,
        formulation: liveRef.formulation,
        targetCompetency: liveRef.targetCompetency,
        materialScope: liveRef.materialScope,
        achievementIndicator: liveRef.achievementIndicator,
        complexity: liveRef.complexity,
        bloomLevel: liveRaw.bloomLevel,
        soloLevel: liveRaw.soloLevel,
        cpId: liveRef.cpId,
        cpCode: liveRef.cpCode,
        cpVersion: liveRef.cpVersion,
        element: liveRef.element,
        statusAtCapture: liveRef.status,
        capturedAt,
      };
    }
    if (prev) return cloneJson(prev);
    return {
      tpId: item.tpId,
      code: item.tpCode,
      version: item.tpVersion,
      title: item.tpCode,
      formulation: '',
      targetCompetency: '',
      materialScope: '',
      achievementIndicator: '',
      complexity: 'MENENGAH',
      bloomLevel: 'C2',
      soloLevel: 'MULTISTRUCTURAL',
      cpId: item.cpId,
      cpCode: item.cpCode,
      cpVersion: 'v1.0',
      element: '',
      statusAtCapture: 'APPROVED',
      capturedAt,
    };
  });
}

function toVersionSnapshot(
  atp: AtpEntity,
  actor: AuditActor,
  changeSummary: string
): AtpVersionSnapshot {
  return {
    id: `atpv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    version: atp.version,
    recordedAt: atp.updatedAt,
    actorName: actor.name,
    actorRole: actor.roleLabel,
    status: atp.status,
    changeSummary,
    code: atp.code,
    title: atp.title,
    curriculumId: atp.curriculumId,
    subjectId: atp.subjectId,
    phase: atp.phase,
    academicYear: atp.academicYear,
    description: atp.description,
    selectedCpIds: cloneJson(atp.selectedCpIds),
    cpSnapshots: cloneJson(atp.cpSnapshots),
    tpSnapshots: cloneJson(atp.tpSnapshots),
    stages: cloneJson(atp.stages),
    items: cloneJson(atp.items),
  };
}

/**
 * Provider default pengecekan pemakaian ATP oleh Modul RPM (Sprint 9).
 * Saat Sprint 9 aktif, modul RPM dapat mendaftarkan provider live via `registerRpmUsageProvider`.
 */
const defaultNoopRpmUsageProvider: AtpRpmUsageProvider = (atp) => ({
  atpId: atp.id,
  rpmCount: 0,
  rpmCodes: [],
});

type AtpListener = (state: AtpModuleState) => void;

export class AtpService {
  private readonly repository: AtpRepository;
  private state: AtpModuleState;
  private readonly listeners = new Set<AtpListener>();
  private readonly rpmUsageProviders = new Set<AtpRpmUsageProvider>([
    defaultNoopRpmUsageProvider,
  ]);

  constructor(repository: AtpRepository) {
    this.repository = repository;
    this.state = this.repository.load();

    // Daftarkan provider pemakaian TP secara live ke TpService (Sprint 7 -> Sprint 8)
    // Mencegah penghapusan permanen TP yang sedang digunakan dalam dokumen ATP aktif.
    tpService.registerAtpUsageProvider(
      (tp) => {
        const matched = this.state.atps.filter(
          (atp) =>
            !atp.archived &&
            atp.items.some(
              (item) => item.tpId === tp.id || item.tpCode === tp.code
            )
        );
        return {
          tpId: tp.id,
          atpCount: matched.length,
          atpCodes: matched.map((a) => a.code),
        };
      },
      { replaceDefault: true }
    );
  }

  getState(): AtpModuleState {
    return this.state;
  }

  subscribe(listener: AtpListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private commit(nextState: AtpModuleState): AtpModuleState {
    this.state = nextState;
    this.repository.save(nextState);
    this.listeners.forEach((l) => l(nextState));
    return nextState;
  }

  // ==================== KONTRAK INTEGRASI MODUL RPM (SPRINT 9) ====================

  registerRpmUsageProvider(
    provider: AtpRpmUsageProvider,
    options?: { replaceDefault?: boolean }
  ): () => void {
    if (options?.replaceDefault) {
      this.rpmUsageProviders.delete(defaultNoopRpmUsageProvider);
    }
    this.rpmUsageProviders.add(provider);
    return () => {
      this.rpmUsageProviders.delete(provider);
    };
  }

  private resolveRpmUsage(atp: Pick<AtpEntity, 'id' | 'code'>): AtpRpmUsageInfo {
    const codeSet = new Set<string>();
    this.rpmUsageProviders.forEach((provider) => {
      const info = provider(atp);
      info.rpmCodes.forEach((c) => codeSet.add(c));
    });
    const list = Array.from(codeSet);
    return {
      atpId: atp.id,
      rpmCount: list.length,
      rpmCodes: list,
    };
  }

  getAtpReferenceCatalog(options?: {
    curriculumId?: string;
    subjectId?: string;
    phase?: string;
    onlyApproved?: boolean;
    includeArchived?: boolean;
  }): AtpReferenceItem[] {
    return this.getResolvedAtps()
      .filter((atp) => {
        if (!options?.includeArchived && atp.archived) return false;
        if (options?.onlyApproved && atp.status !== 'APPROVED') return false;
        if (options?.curriculumId && atp.curriculumId !== options.curriculumId) {
          return false;
        }
        if (options?.subjectId && atp.subjectId !== options.subjectId) {
          return false;
        }
        if (options?.phase && atp.phase !== options.phase) return false;
        return true;
      })
      .map((atp) => this.toAtpReferenceItem(atp));
  }

  getAtpReferenceById(atpId: string): AtpReferenceItem | null {
    const found = this.getResolvedAtps().find((a) => a.id === atpId);
    if (!found) return null;
    return this.toAtpReferenceItem(found);
  }

  private toAtpReferenceItem(atp: ResolvedAtpEntity): AtpReferenceItem {
    return {
      atpId: atp.id,
      code: atp.code,
      title: atp.title,
      version: atp.version,
      status: atp.status,
      archived: atp.archived,
      curriculumId: atp.curriculumId,
      curriculumCode: atp.curriculumCode,
      curriculumName: atp.curriculumName,
      subjectId: atp.subjectId,
      subjectCode: atp.subjectCode,
      subjectName: atp.subjectName,
      phase: atp.phase,
      academicYear: atp.academicYear,
      description: atp.description,
      selectedCpIds: cloneJson(atp.selectedCpIds),
      stages: cloneJson(atp.stages),
      items: atp.resolvedItems.map((it) => ({
        itemId: it.id,
        tpId: it.tpId,
        tpCode: it.tpCode,
        tpVersion: it.tpVersion,
        cpId: it.cpId,
        cpCode: it.cpCode,
        stageId: it.stageId,
        stageName: it.stageName,
        order: it.order,
        estimatedHours: it.estimatedHours,
        progressionNote: it.progressionNote,
        prerequisiteTpIds: cloneJson(it.prerequisiteTpIds),
      })),
    };
  }

  // ==================== KATALOG REFERENSI LINTAS MODUL ====================

  private buildContextCatalogs() {
    const curState = curriculumService.getState();
    const cpCatalog = cpService.getCpReferenceCatalog({ includeArchived: true });
    const tpCatalog = tpService.getTpReferenceCatalog({ includeArchived: true });
    const cpCatalogById = new Map(cpCatalog.map((c) => [c.cpId, c]));
    const tpCatalogById = new Map(tpCatalog.map((t) => [t.tpId, t]));
    return { curState, cpCatalog, tpCatalog, cpCatalogById, tpCatalogById };
  }

  private buildProgressionMetaMap(): Map<string, ProgressionCandidateMeta> {
    const rawTps = tpService.getState().tps;
    const map = new Map<string, ProgressionCandidateMeta>();
    rawTps.forEach((tp) => {
      map.set(tp.id, {
        tpId: tp.id,
        tpCode: tp.code,
        title: tp.title,
        materialScope: tp.materialScope,
        bloomLevel: tp.bloomLevel,
        soloLevel: tp.soloLevel,
        complexity: tp.complexity,
        suggestedOrder: tp.suggestedOrder,
      });
    });
    return map;
  }

  // ==================== RESOLUSI & DASHBOARD ====================

  getResolvedAtps(): ResolvedAtpEntity[] {
    const { curState, cpCatalogById, tpCatalogById } = this.buildContextCatalogs();
    const lockedLevel = curriculumService.getLockedEducationLevel();
    const rawTpById = new Map(tpService.getState().tps.map((t) => [t.id, t]));

    return this.state.atps.map((atp) => {
      const cur = curState.curriculums.find((c) => c.id === atp.curriculumId);
      const sub = curState.subjects.find((s) => s.id === atp.subjectId);
      const stageMap = new Map(atp.stages.map((s) => [s.id, s]));

      const sortedItems = [...atp.items].sort((a, b) => a.order - b.order);
      const graph = analyzeDependencyGraph(sortedItems);
      const orderMismatchSet = new Set(graph.orderMismatchItemIds);
      const cycleNodeSet = new Set(graph.cycleNodes);

      let tpDriftCount = 0;
      const resolvedItems: ResolvedAtpItem[] = sortedItems.map((item) => {
        const liveTp = tpCatalogById.get(item.tpId);
        const liveRawTp = rawTpById.get(item.tpId);
        const snap = atp.tpSnapshots.find((s) => s.tpId === item.tpId);
        const stage = stageMap.get(item.stageId);

        const tpChangedSinceSnapshot = Boolean(
          liveTp &&
            snap &&
            (liveRawTp?.version !== snap.version ||
              liveTp.formulation !== snap.formulation ||
              liveTp.status !== 'APPROVED')
        );
        if (tpChangedSinceSnapshot) tpDriftCount += 1;

        const prereqWarnings: string[] = [];
        if (cycleNodeSet.has(item.tpId)) {
          prereqWarnings.push('Terlibat ketergantungan melingkar (cycle).');
        }
        if (orderMismatchSet.has(item.id)) {
          prereqWarnings.push('Prasyarat berada pada urutan lebih akhir.');
        }

        return {
          ...item,
          tpTitle: liveTp?.title ?? snap?.title ?? item.tpCode,
          tpFormulation: liveTp?.formulation ?? snap?.formulation ?? '',
          tpComplexity: liveTp?.complexity ?? snap?.complexity ?? 'MENENGAH',
          tpBloomLevel: liveRawTp?.bloomLevel ?? snap?.bloomLevel ?? 'C2',
          tpSoloLevel:
            liveRawTp?.soloLevel ?? snap?.soloLevel ?? 'MULTISTRUCTURAL',
          tpElement: liveTp?.element ?? snap?.element ?? '—',
          tpCurrentStatus: liveTp?.status ?? 'MISSING',
          tpCurrentVersion: liveRawTp?.version ?? snap?.version ?? null,
          tpChangedSinceSnapshot,
          stageName: stage?.name ?? 'Tanpa Tahapan',
          prerequisiteWarnings: prereqWarnings,
        };
      });

      let cpDriftCount = 0;
      atp.cpSnapshots.forEach((snap) => {
        const liveCp = cpCatalogById.get(snap.cpId);
        if (liveCp && liveCp.version !== snap.version) {
          cpDriftCount += 1;
        }
      });

      const validation = validateAtpDocument({
        atpId: atp.id,
        draft: {
          code: atp.code,
          title: atp.title,
          curriculumId: atp.curriculumId,
          subjectId: atp.subjectId,
          phase: atp.phase,
          academicYear: atp.academicYear,
          description: atp.description,
          selectedCpIds: atp.selectedCpIds,
          stages: atp.stages,
          items: atp.items,
        },
        cpSnapshots: atp.cpSnapshots,
        tpSnapshots: atp.tpSnapshots,
        existingAtps: this.state.atps,
        curriculums: curState.curriculums,
        subjects: curState.subjects,
        structures: curState.structures,
        lockedLevel,
        cpCatalogById,
        tpCatalogById,
      });

      const rpmUsage = atp.archived
        ? { atpId: atp.id, rpmCount: 0, rpmCodes: [] }
        : this.resolveRpmUsage(atp);

      return {
        ...atp,
        curriculumCode: cur?.code ?? atp.curriculumId,
        curriculumName: cur?.name ?? 'Kurikulum tidak ditemukan',
        subjectCode: sub?.code ?? atp.subjectId,
        subjectName: sub?.name ?? 'Mata pelajaran tidak ditemukan',
        resolvedItems,
        totalEstimatedHours: sortedItems.reduce(
          (sum, it) => sum + (it.estimatedHours || 0),
          0
        ),
        cpDriftCount,
        tpDriftCount,
        validation,
        linkedRpmCount: rpmUsage.rpmCount,
        linkedRpmCodes: rpmUsage.rpmCodes,
      };
    });
  }

  getSummaryStats(): AtpSummaryStats {
    const resolved = this.getResolvedAtps();
    const active = resolved.filter((a) => !a.archived);
    const archived = resolved.filter((a) => a.archived);

    const curMap = new Map<string, AtpDimensionCount>();
    const subMap = new Map<string, AtpDimensionCount>();
    const phaseMap = new Map<string, AtpDimensionCount>();

    active.forEach((a) => {
      const cur = curMap.get(a.curriculumId) ?? {
        key: a.curriculumId,
        code: a.curriculumCode,
        label: a.curriculumName,
        total: 0,
        approved: 0,
      };
      cur.total += 1;
      if (a.status === 'APPROVED') cur.approved += 1;
      curMap.set(a.curriculumId, cur);

      const sub = subMap.get(a.subjectId) ?? {
        key: a.subjectId,
        code: a.subjectCode,
        label: a.subjectName,
        total: 0,
        approved: 0,
      };
      sub.total += 1;
      if (a.status === 'APPROVED') sub.approved += 1;
      subMap.set(a.subjectId, sub);

      const ph = phaseMap.get(a.phase) ?? {
        key: a.phase,
        label: a.phase,
        total: 0,
        approved: 0,
      };
      ph.total += 1;
      if (a.status === 'APPROVED') ph.approved += 1;
      phaseMap.set(a.phase, ph);
    });

    const statuses: AtpLifecycleStatus[] = [
      'DRAFT',
      'IN_REVIEW',
      'APPROVED',
      'REVISED',
      'ARCHIVED',
    ];

    return {
      totalAtps: active.length,
      draftCount: active.filter((a) => a.status === 'DRAFT').length,
      inReviewCount: active.filter((a) => a.status === 'IN_REVIEW').length,
      approvedCount: active.filter((a) => a.status === 'APPROVED').length,
      revisedCount: active.filter((a) => a.status === 'REVISED').length,
      archivedCount: archived.length,
      totalItems: active.reduce((sum, a) => sum + a.items.length, 0),
      byCurriculum: Array.from(curMap.values()).sort((a, b) => b.total - a.total),
      bySubject: Array.from(subMap.values()).sort((a, b) => b.total - a.total),
      byPhase: Array.from(phaseMap.values()).sort((a, b) =>
        a.label.localeCompare(b.label, 'id')
      ),
      byStatus: statuses.map((st) => ({
        status: st,
        label: formatAtpStatusLabel(st),
        total:
          st === 'ARCHIVED'
            ? archived.length
            : active.filter((a) => a.status === st).length,
      })),
    };
  }

  // ==================== VALIDASI & DETERMINISTIC PROGRESSION ENGINE ====================

  validateDraft(
    draft: AtpBuilderDraftInput,
    atpId?: string
  ): AtpValidationReport {
    const existing = atpId
      ? this.state.atps.find((a) => a.id === atpId)
      : undefined;
    const { curState, cpCatalogById, tpCatalogById } = this.buildContextCatalogs();
    return validateAtpDocument({
      atpId,
      draft,
      cpSnapshots: existing?.cpSnapshots,
      tpSnapshots: existing?.tpSnapshots,
      existingAtps: this.state.atps,
      curriculums: curState.curriculums,
      subjects: curState.subjects,
      structures: curState.structures,
      lockedLevel: curriculumService.getLockedEducationLevel(),
      cpCatalogById,
      tpCatalogById,
    });
  }

  recommendProgression(params: {
    items: AtpTpItem[];
    stageIds: string[];
    snapshotsByTpId?: Map<string, AtpTpSnapshot>;
  }): ProgressionRecommendationResult {
    return computeDeterministicProgression({
      items: params.items,
      metaByTpId: this.buildProgressionMetaMap(),
      snapshotsByTpId: params.snapshotsByTpId,
      stageIds: params.stageIds,
      kb: knowledgeBaseService.getState(),
    });
  }

  evaluateFlowItems(
    items: AtpTpItem[],
    snapshotsByTpId?: Map<string, AtpTpSnapshot>
  ): AtpTpItem[] {
    return evaluateItemSequenceStatuses({
      items,
      metaByTpId: this.buildProgressionMetaMap(),
      snapshotsByTpId,
    });
  }

  /**
   * Filter error yang masih boleh ditoleransi saat menyimpan DRAF awal (belum punya CP/TP),
   * sambil tetap menolak keras ketidakkonsistenan referensi, TP non-APPROVED, duplikasi, dan siklus prasyarat.
   */
  private getDraftBlockingIssues(
    validation: AtpValidationReport
  ): AtpValidationIssue[] {
    const allowedInDraftCodes = new Set(['CP_EMPTY', 'ATP_ITEMS_EMPTY']);
    return validation.issues.filter(
      (i) => i.severity === 'ERROR' && !allowedInDraftCodes.has(i.code)
    );
  }

  // ==================== MUTASI CRUD & BUILDER ====================

  createAtp(
    rawDraft: AtpBuilderDraftInput,
    actor: AuditActor
  ): AtpMutationResult {
    const normalized = normalizeAtpDraft(rawDraft);
    const validation = this.validateDraft(normalized);
    const blockingErrors = this.getDraftBlockingIssues(validation);

    if (blockingErrors.length > 0) {
      return {
        ok: false,
        state: this.state,
        validation,
        message: blockingErrors[0].message,
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const { cpCatalogById, tpCatalogById } = this.buildContextCatalogs();
    const evaluatedItems = this.evaluateFlowItems(normalized.items);

    const created: AtpEntity = {
      id: `atp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      code: normalized.code,
      title: normalized.title,
      curriculumId: normalized.curriculumId,
      subjectId: normalized.subjectId,
      phase: normalized.phase,
      academicYear: normalized.academicYear,
      description: normalized.description,
      status: 'DRAFT',
      version: 'v1.0',
      selectedCpIds: normalized.selectedCpIds,
      cpSnapshots: buildCpSnapshots(
        normalized.selectedCpIds,
        cpCatalogById,
        [],
        nowLabel
      ),
      tpSnapshots: buildTpSnapshots(
        evaluatedItems,
        tpCatalogById,
        [],
        nowLabel
      ),
      stages: normalized.stages,
      items: evaluatedItems,
      archived: false,
      archivedAt: null,
      createdBy: actor.name,
      createdAt: nowLabel,
      updatedBy: actor.name,
      updatedAt: nowLabel,
      approvedBy: null,
      approvedAt: null,
      versionHistory: [],
    };

    const auditEntry = buildAuditEntry({
      entityId: created.id,
      targetCode: created.code,
      actionType: 'BUAT_ATP',
      actor,
      beforeSummary: '—',
      afterSummary: `Draf ${created.code} (${created.version}) · ${created.selectedCpIds.length} CP · ${created.items.length} TP`,
      summary: `Membuat dokumen ATP ${created.code} (${created.title}) pada ${created.phase} TA ${created.academicYear}.`,
      changes: [
        { field: 'code', label: 'Kode ATP', before: '—', after: created.code },
        { field: 'title', label: 'Judul ATP', before: '—', after: created.title },
        {
          field: 'selectedCpIds',
          label: 'CP Rujukan',
          before: '—',
          after: created.selectedCpIds.join(', ') || 'Belum dipilih',
        },
        {
          field: 'items',
          label: 'Jumlah TP',
          before: '0 TP',
          after: `${created.items.length} TP tersusun`,
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      atps: [created, ...this.state.atps],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      atp: created,
      validation,
      message: `Dokumen ATP ${created.code} berhasil disimpan sebagai Draf (${created.version}).`,
    };
  }

  updateAtp(
    id: string,
    rawDraft: AtpBuilderDraftInput,
    actor: AuditActor,
    options?: {
      actionType?: AtpAuditActionType;
      changeNote?: string;
    }
  ): AtpMutationResult {
    const existing = this.state.atps.find((a) => a.id === id);
    if (!existing) {
      return { ok: false, state: this.state, message: 'Dokumen ATP tidak ditemukan.' };
    }
    if (existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Pulihkan ATP dari arsip terlebih dahulu sebelum mengubah.',
      };
    }

    const normalized = normalizeAtpDraft(rawDraft);
    const validation = this.validateDraft(normalized, id);
    const blockingErrors = this.getDraftBlockingIssues(validation);
    if (blockingErrors.length > 0) {
      return {
        ok: false,
        state: this.state,
        validation,
        message: blockingErrors[0].message,
      };
    }

    const diffs = computeAtpDraftDiffs(existing, normalized);
    if (diffs.length === 0) {
      return {
        ok: false,
        state: this.state,
        validation,
        message: 'Tidak ada perubahan dokumen ATP untuk disimpan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const { cpCatalogById, tpCatalogById } = this.buildContextCatalogs();
    const existingSnapMap = new Map(
      existing.tpSnapshots.map((s) => [s.tpId, s])
    );
    const evaluatedItems = this.evaluateFlowItems(
      normalized.items,
      existingSnapMap
    );

    const nextCpSnapshots = buildCpSnapshots(
      normalized.selectedCpIds,
      cpCatalogById,
      existing.cpSnapshots,
      nowLabel
    );
    const nextTpSnapshots = buildTpSnapshots(
      evaluatedItems,
      tpCatalogById,
      existing.tpSnapshots,
      nowLabel
    );

    // Perubahan signifikan menciptakan versi historis baru yang immutable
    const significantFields = new Set([
      'title',
      'code',
      'curriculumId',
      'subjectId',
      'phase',
      'selectedCpIds',
      'stages',
      'items',
      'prerequisites',
    ]);
    const isSignificant = diffs.some((d) => significantFields.has(d.field));

    let nextVersion = existing.version;
    let nextHistory = existing.versionHistory;
    if (isSignificant) {
      const snapshot = toVersionSnapshot(
        existing,
        actor,
        options?.changeNote?.trim() ||
          `Perubahan ${diffs.map((d) => d.label).join(', ')}.`
      );
      nextHistory = [snapshot, ...existing.versionHistory];
      nextVersion = bumpMinorVersion(existing.version);
    }

    // Jika ATP sebelumnya APPROVED dan ada perubahan signifikan, status turun menjadi REVISED agar ditinjau ulang
    const nextStatus: AtpLifecycleStatus =
      existing.status === 'APPROVED' && isSignificant
        ? 'REVISED'
        : existing.status;

    const updated: AtpEntity = {
      ...existing,
      code: normalized.code,
      title: normalized.title,
      curriculumId: normalized.curriculumId,
      subjectId: normalized.subjectId,
      phase: normalized.phase,
      academicYear: normalized.academicYear,
      description: normalized.description,
      status: nextStatus,
      version: nextVersion,
      selectedCpIds: normalized.selectedCpIds,
      cpSnapshots: nextCpSnapshots,
      tpSnapshots: nextTpSnapshots,
      stages: normalized.stages,
      items: evaluatedItems,
      updatedBy: actor.name,
      updatedAt: nowLabel,
      versionHistory: nextHistory,
    };

    const inferredAction: AtpAuditActionType =
      options?.actionType ??
      (diffs.some((d) => d.field === 'prerequisites')
        ? 'UBAH_PRASYARAT_ATP'
        : diffs.some((d) => d.field === 'selectedCpIds')
          ? 'UBAH_CP_ATP'
          : diffs.some((d) => d.field === 'items' || d.field === 'stages')
            ? 'SUSUN_ALUR_ATP'
            : 'UBAH_IDENTITAS_ATP');

    const auditEntry = buildAuditEntry({
      entityId: updated.id,
      targetCode: updated.code,
      actionType: inferredAction,
      actor,
      beforeSummary: `${existing.version} · ${formatAtpStatusLabel(existing.status)} · ${existing.items.length} TP`,
      afterSummary: `${updated.version} · ${formatAtpStatusLabel(updated.status)} · ${updated.items.length} TP`,
      summary:
        options?.changeNote?.trim() ||
        `Memperbarui ATP ${updated.code} ke ${updated.version} (${diffs.map((d) => d.label).slice(0, 3).join(', ')}).`,
      changes: diffs,
    });

    const nextState = this.commit({
      ...this.state,
      atps: this.state.atps.map((a) => (a.id === id ? updated : a)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      atp: updated,
      validation,
      message: `Dokumen ATP ${updated.code} berhasil diperbarui (${updated.version}).`,
    };
  }

  submitForReview(id: string, actor: AuditActor): AtpMutationResult {
    const existing = this.state.atps.find((a) => a.id === id);
    if (!existing || existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Dokumen ATP tidak ditemukan atau sedang diarsipkan.',
      };
    }

    const validation = this.validateDraft(
      {
        code: existing.code,
        title: existing.title,
        curriculumId: existing.curriculumId,
        subjectId: existing.subjectId,
        phase: existing.phase,
        academicYear: existing.academicYear,
        description: existing.description,
        selectedCpIds: existing.selectedCpIds,
        stages: existing.stages,
        items: existing.items,
      },
      id
    );

    if (!validation.canApprove) {
      const firstErr = validation.issues.find((i) => i.severity === 'ERROR');
      return {
        ok: false,
        state: this.state,
        validation,
        message:
          firstErr?.message ??
          'Masih terdapat error validasi. Perbaiki sebelum mengajukan tinjauan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: AtpEntity = {
      ...existing,
      status: 'IN_REVIEW',
      updatedBy: actor.name,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      entityId: updated.id,
      targetCode: updated.code,
      actionType: 'AJUKAN_TINJAUAN_ATP',
      actor,
      beforeSummary: formatAtpStatusLabel(existing.status),
      afterSummary: 'Dalam Tinjauan',
      summary: `Mengajukan ATP ${updated.code} (${updated.version}) untuk peninjauan dan persetujuan.`,
      changes: [
        {
          field: 'status',
          label: 'Status ATP',
          before: formatAtpStatusLabel(existing.status),
          after: 'Dalam Tinjauan',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      atps: this.state.atps.map((a) => (a.id === id ? updated : a)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      atp: updated,
      validation,
      message: `ATP ${updated.code} berhasil diajukan ke status Dalam Tinjauan.`,
    };
  }

  approveAtp(id: string, actor: AuditActor): AtpMutationResult {
    const existing = this.state.atps.find((a) => a.id === id);
    if (!existing || existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Dokumen ATP tidak ditemukan atau berstatus arsip.',
      };
    }

    const validation = this.validateDraft(
      {
        code: existing.code,
        title: existing.title,
        curriculumId: existing.curriculumId,
        subjectId: existing.subjectId,
        phase: existing.phase,
        academicYear: existing.academicYear,
        description: existing.description,
        selectedCpIds: existing.selectedCpIds,
        stages: existing.stages,
        items: existing.items,
      },
      id
    );

    if (!validation.canApprove) {
      const firstErr = validation.issues.find((i) => i.severity === 'ERROR');
      return {
        ok: false,
        state: this.state,
        validation,
        message: `Persetujuan ATP ditolak: ${firstErr?.message ?? 'terdapat error validasi.'}`,
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const { cpCatalogById, tpCatalogById } = this.buildContextCatalogs();
    const snapshot = toVersionSnapshot(
      existing,
      actor,
      `Snapshot sebelum persetujuan resmi (${existing.version}).`
    );

    const updated: AtpEntity = {
      ...existing,
      status: 'APPROVED',
      cpSnapshots: buildCpSnapshots(
        existing.selectedCpIds,
        cpCatalogById,
        existing.cpSnapshots,
        nowLabel
      ),
      tpSnapshots: buildTpSnapshots(
        existing.items,
        tpCatalogById,
        existing.tpSnapshots,
        nowLabel
      ),
      approvedBy: actor.name,
      approvedAt: nowLabel,
      updatedBy: actor.name,
      updatedAt: nowLabel,
      versionHistory:
        existing.status === 'APPROVED'
          ? existing.versionHistory
          : [snapshot, ...existing.versionHistory],
    };

    const auditEntry = buildAuditEntry({
      entityId: updated.id,
      targetCode: updated.code,
      actionType: 'SETUJUI_ATP',
      actor,
      beforeSummary: formatAtpStatusLabel(existing.status),
      afterSummary: `Disetujui (${updated.version})`,
      summary: `Menyetujui ATP ${updated.code} (${updated.version}) dengan ${updated.items.length} TP tersusun dan ${updated.stages.length} tahapan.`,
      changes: [
        {
          field: 'status',
          label: 'Status ATP',
          before: formatAtpStatusLabel(existing.status),
          after: 'Disetujui',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      atps: this.state.atps.map((a) => (a.id === id ? updated : a)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      atp: updated,
      validation,
      message: `ATP ${updated.code} disetujui dan siap dirujuk modul berikutnya.`,
    };
  }

  markRevised(id: string, actor: AuditActor, note?: string): AtpMutationResult {
    const existing = this.state.atps.find((a) => a.id === id);
    if (!existing || existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Dokumen ATP tidak ditemukan atau sedang diarsipkan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: AtpEntity = {
      ...existing,
      status: 'REVISED',
      updatedBy: actor.name,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      entityId: updated.id,
      targetCode: updated.code,
      actionType: 'REVISI_ATP',
      actor,
      beforeSummary: formatAtpStatusLabel(existing.status),
      afterSummary: 'Perlu Revisi',
      summary:
        note?.trim() ||
        `Menandai ATP ${updated.code} (${updated.version}) sebagai Perlu Revisi.`,
      changes: [
        {
          field: 'status',
          label: 'Status ATP',
          before: formatAtpStatusLabel(existing.status),
          after: 'Perlu Revisi',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      atps: this.state.atps.map((a) => (a.id === id ? updated : a)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      atp: updated,
      message: `ATP ${updated.code} ditandai sebagai Perlu Revisi.`,
    };
  }

  duplicateAtpAsDraft(id: string, actor: AuditActor): AtpMutationResult {
    const existing = this.state.atps.find((a) => a.id === id);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Dokumen ATP tidak ditemukan.',
      };
    }

    const existingCodes = new Set(
      this.state.atps.map((a) => a.code.trim().toUpperCase())
    );
    let idx = 1;
    let nextCode = `${existing.code}-COPY${idx}`;
    while (existingCodes.has(nextCode.toUpperCase())) {
      idx += 1;
      nextCode = `${existing.code}-COPY${idx}`;
    }

    const nowLabel = formatNowLabel(new Date());
    const duplicated: AtpEntity = {
      ...cloneJson(existing),
      id: `atp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      code: nextCode,
      title: `${existing.title} (Salinan Draf)`,
      status: 'DRAFT',
      version: 'v1.0',
      archived: false,
      archivedAt: null,
      createdBy: actor.name,
      createdAt: nowLabel,
      updatedBy: actor.name,
      updatedAt: nowLabel,
      approvedBy: null,
      approvedAt: null,
      versionHistory: [],
    };

    const auditEntry = buildAuditEntry({
      entityId: duplicated.id,
      targetCode: duplicated.code,
      actionType: 'DUPLIKASI_ATP',
      actor,
      beforeSummary: `${existing.code} (${existing.version})`,
      afterSummary: `${duplicated.code} (Draf v1.0)`,
      summary: `Menggandakan ATP ${existing.code} menjadi draf baru ${duplicated.code} tanpa menggandakan Master TP.`,
      changes: [
        {
          field: 'code',
          label: 'Kode ATP',
          before: existing.code,
          after: duplicated.code,
        },
        {
          field: 'status',
          label: 'Status ATP',
          before: formatAtpStatusLabel(existing.status),
          after: 'Draf',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      atps: [duplicated, ...this.state.atps],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      atp: duplicated,
      message: `ATP ${existing.code} digandakan sebagai draf baru ${duplicated.code}.`,
    };
  }

  archiveAtp(id: string, actor: AuditActor): AtpMutationResult {
    const existing = this.state.atps.find((a) => a.id === id);
    if (!existing || existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Dokumen ATP tidak ditemukan atau sudah diarsipkan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: AtpEntity = {
      ...existing,
      archived: true,
      archivedAt: nowLabel,
      status: 'ARCHIVED',
      updatedBy: actor.name,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      entityId: updated.id,
      targetCode: updated.code,
      actionType: 'ARSIPKAN_ATP',
      actor,
      beforeSummary: formatAtpStatusLabel(existing.status),
      afterSummary: 'Diarsipkan',
      summary: `Mengarsipkan ATP ${updated.code} dengan mempertahankan riwayat versi dan snapshot CP/TP historis.`,
      changes: [
        {
          field: 'status',
          label: 'Status ATP',
          before: formatAtpStatusLabel(existing.status),
          after: 'Diarsipkan',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      atps: this.state.atps.map((a) => (a.id === id ? updated : a)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      atp: updated,
      message: `ATP ${updated.code} berhasil diarsipkan.`,
    };
  }

  restoreAtp(id: string, actor: AuditActor): AtpMutationResult {
    const existing = this.state.atps.find((a) => a.id === id);
    if (!existing || !existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Dokumen ATP arsip tidak ditemukan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: AtpEntity = {
      ...existing,
      archived: false,
      archivedAt: null,
      status: 'REVISED',
      updatedBy: actor.name,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      entityId: updated.id,
      targetCode: updated.code,
      actionType: 'PULIHKAN_ATP',
      actor,
      beforeSummary: 'Diarsipkan',
      afterSummary: 'Perlu Revisi',
      summary: `Memulihkan ATP ${updated.code} dari arsip dengan status Perlu Revisi.`,
      changes: [
        {
          field: 'status',
          label: 'Status ATP',
          before: 'Diarsipkan',
          after: 'Perlu Revisi',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      atps: this.state.atps.map((a) => (a.id === id ? updated : a)),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      atp: updated,
      message: `ATP ${updated.code} berhasil dipulihkan dari arsip.`,
    };
  }

  deleteAtp(id: string, actor: AuditActor): AtpMutationResult {
    const existing = this.state.atps.find((a) => a.id === id);
    if (!existing) {
      return { ok: false, state: this.state, message: 'Dokumen ATP tidak ditemukan.' };
    }

    const rpmUsage = this.resolveRpmUsage(existing);
    if (rpmUsage.rpmCount > 0) {
      return {
        ok: false,
        state: this.state,
        message: `ATP ${existing.code} tidak dapat dihapus permanen karena telah dirujuk oleh ${rpmUsage.rpmCount} modul RPM (${rpmUsage.rpmCodes.join(', ')}). Gunakan fitur Arsipkan.`,
      };
    }

    const auditEntry = buildAuditEntry({
      entityId: existing.id,
      targetCode: existing.code,
      actionType: 'HAPUS_ATP',
      actor,
      beforeSummary: `${existing.code} (${existing.version})`,
      afterSummary: 'Dihapus',
      summary: `Menghapus dokumen ATP ${existing.code} (${existing.title}) tanpa mengubah Master CP atau Master TP.`,
      changes: [
        {
          field: 'code',
          label: 'Dokumen ATP',
          before: `${existing.code} — ${existing.title}`,
          after: 'Dihapus',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      atps: this.state.atps.filter((a) => a.id !== id),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Dokumen ATP ${existing.code} berhasil dihapus.`,
    };
  }

  // ==================== RIWAYAT VERSI & PERBANDINGAN ====================

  getAllVersionSnapshots(atpId: string): AtpVersionSnapshot[] {
    const atp = this.state.atps.find((a) => a.id === atpId);
    if (!atp) return [];
    const currentSnapshot: AtpVersionSnapshot = {
      id: `current-${atp.id}-${atp.version}`,
      version: atp.version,
      recordedAt: atp.updatedAt,
      actorName: atp.updatedBy,
      actorRole: 'Versi Aktif Saat Ini',
      status: atp.status,
      changeSummary: 'Versi aktif terakhir dokumen ATP.',
      code: atp.code,
      title: atp.title,
      curriculumId: atp.curriculumId,
      subjectId: atp.subjectId,
      phase: atp.phase,
      academicYear: atp.academicYear,
      description: atp.description,
      selectedCpIds: cloneJson(atp.selectedCpIds),
      cpSnapshots: cloneJson(atp.cpSnapshots),
      tpSnapshots: cloneJson(atp.tpSnapshots),
      stages: cloneJson(atp.stages),
      items: cloneJson(atp.items),
    };
    return [currentSnapshot, ...atp.versionHistory];
  }

  compareAtpVersions(
    atpId: string,
    versionA: string,
    versionB: string
  ): AtpVersionComparisonResult | null {
    const atp = this.state.atps.find((a) => a.id === atpId);
    if (!atp) return null;
    const allSnaps = this.getAllVersionSnapshots(atpId);
    const snapA = allSnaps.find((s) => s.version === versionA);
    const snapB = allSnaps.find((s) => s.version === versionB);
    if (!snapA || !snapB) return null;
    return {
      atpId: atp.id,
      atpCode: atp.code,
      versionA,
      versionB,
      diffs: compareTwoAtpSnapshots(snapA, snapB),
    };
  }

  resetToSeed(): AtpModuleState {
    const seed = this.repository.reset();
    this.state = seed;
    this.listeners.forEach((l) => l(seed));
    return seed;
  }
}

export const atpService = new AtpService(new LocalStorageAtpRepository());
