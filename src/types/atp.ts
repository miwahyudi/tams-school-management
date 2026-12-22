import type { FieldChangeDiff } from './institution';
import type { BloomLevel, ComplexityLevel, SoloLevel } from './pedagogicalKb';
import type { TpLifecycleStatus } from './tp';

export type AtpLifecycleStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'APPROVED'
  | 'REVISED'
  | 'ARCHIVED';

export type AtpSequenceMode =
  | 'SYSTEM_RECOMMENDED'
  | 'TEACHER_CUSTOM'
  | 'NEEDS_REVIEW';

export type AtpValidationSeverity = 'ERROR' | 'WARNING' | 'INFO';

export type AtpValidationSection =
  | 'IDENTITY'
  | 'CP'
  | 'TP'
  | 'FLOW'
  | 'DEPENDENCY'
  | 'APPROVAL';

export interface AtpValidationIssue {
  id: string;
  severity: AtpValidationSeverity;
  section: AtpValidationSection;
  code: string;
  message: string;
  itemId?: string;
  stageId?: string;
}

export interface AtpValidationReport {
  isValid: boolean; // True jika tidak ada ERROR
  canApprove: boolean; // True jika tidak ada ERROR dan minimal punya 1 CP & 1 TP
  errorCount: number;
  warningCount: number;
  infoCount: number;
  issues: AtpValidationIssue[];
}

/**
 * Snapshot CP historis pada saat ATP disusun/diversi agar mutasi CP di masa depan
 * tidak merusak versi historis ATP.
 */
export interface AtpCpSnapshot {
  cpId: string;
  code: string;
  version: string;
  curriculumId: string;
  subjectId: string;
  phase: string;
  element: string;
  description: string;
  capturedAt: string;
}

/**
 * Snapshot TP historis pada saat ATP disusun/diversi agar mutasi TP di masa depan
 * tidak merusak versi historis ATP.
 */
export interface AtpTpSnapshot {
  tpId: string;
  code: string;
  version: string;
  title: string;
  formulation: string;
  targetCompetency: string;
  materialScope: string;
  achievementIndicator: string;
  complexity: ComplexityLevel;
  bloomLevel: BloomLevel;
  soloLevel: SoloLevel;
  cpId: string;
  cpCode: string;
  cpVersion: string;
  element: string;
  statusAtCapture: TpLifecycleStatus;
  capturedAt: string;
}

export interface AtpLearningStage {
  id: string;
  name: string;
  order: number;
  progressionDescription: string;
  semesterHint?: 'Ganjil' | 'Genap' | 'Lintas Semester';
}

export interface AtpTpItem {
  id: string; // ID unik item di dalam dokumen ATP
  tpId: string; // Referensi stabil ke Master TP (tpService)
  tpCode: string;
  tpVersion: string;
  cpId: string;
  cpCode: string;
  stageId: string;
  order: number; // Urutan global 1..N dalam ATP
  estimatedHours: number;
  progressionNote: string;
  sequenceMode: AtpSequenceMode;
  recommendationReason: string;
  prerequisiteTpIds: string[]; // TP prasyarat (mengacu pada tpId lain dalam ATP yang sama)
}

export interface AtpVersionSnapshot {
  id: string;
  version: string;
  recordedAt: string;
  actorName: string;
  actorRole: string;
  status: AtpLifecycleStatus;
  changeSummary: string;
  title: string;
  code: string;
  curriculumId: string;
  subjectId: string;
  phase: string;
  academicYear: string;
  description: string;
  selectedCpIds: string[];
  cpSnapshots: AtpCpSnapshot[];
  tpSnapshots: AtpTpSnapshot[];
  stages: AtpLearningStage[];
  items: AtpTpItem[];
}

export interface AtpEntity {
  id: string;
  code: string;
  title: string;
  curriculumId: string;
  subjectId: string;
  phase: string;
  academicYear: string;
  description: string;
  status: AtpLifecycleStatus;
  version: string;
  selectedCpIds: string[];
  cpSnapshots: AtpCpSnapshot[];
  tpSnapshots: AtpTpSnapshot[];
  stages: AtpLearningStage[];
  items: AtpTpItem[];
  archived: boolean;
  archivedAt: string | null;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
  versionHistory: AtpVersionSnapshot[];
}

export interface ResolvedAtpItem extends AtpTpItem {
  tpTitle: string;
  tpFormulation: string;
  tpComplexity: ComplexityLevel;
  tpBloomLevel: BloomLevel;
  tpSoloLevel: SoloLevel;
  tpElement: string;
  tpCurrentStatus: TpLifecycleStatus | 'MISSING';
  tpCurrentVersion: string | null;
  tpChangedSinceSnapshot: boolean;
  stageName: string;
  prerequisiteWarnings: string[];
}

export interface ResolvedAtpEntity extends AtpEntity {
  curriculumCode: string;
  curriculumName: string;
  subjectCode: string;
  subjectName: string;
  resolvedItems: ResolvedAtpItem[];
  totalEstimatedHours: number;
  cpDriftCount: number;
  tpDriftCount: number;
  validation: AtpValidationReport;
  linkedRpmCount: number;
  linkedRpmCodes: string[];
}

export interface AtpBuilderDraftInput {
  code: string;
  title: string;
  curriculumId: string;
  subjectId: string;
  phase: string;
  academicYear: string;
  description: string;
  selectedCpIds: string[];
  stages: AtpLearningStage[];
  items: AtpTpItem[];
}

export type AtpAuditActionType =
  | 'BUAT_ATP'
  | 'UBAH_IDENTITAS_ATP'
  | 'UBAH_CP_ATP'
  | 'TAMBAH_TP_ATP'
  | 'HAPUS_TP_ATP'
  | 'SUSUN_ALUR_ATP'
  | 'TERAPKAN_REKOMENDASI_ALUR'
  | 'UBAH_PRASYARAT_ATP'
  | 'AJUKAN_TINJAUAN_ATP'
  | 'SETUJUI_ATP'
  | 'REVISI_ATP'
  | 'DUPLIKASI_ATP'
  | 'ARSIPKAN_ATP'
  | 'PULIHKAN_ATP'
  | 'HAPUS_ATP';

export interface AtpAuditEntry {
  id: string;
  entityId: string; // ID dokumen ATP
  targetId: string; // Alias konsisten dengan modul TAMS lain
  targetCode: string;
  actionType: AtpAuditActionType;
  actionLabel: string;
  timestampIso: string;
  timestampLabel: string;
  actorName: string;
  actorRole: string;
  beforeSummary: string;
  afterSummary: string;
  summary: string;
  changes: FieldChangeDiff[];
}

export interface AtpModuleState {
  atps: AtpEntity[];
  auditLogs: AtpAuditEntry[];
}

export interface AtpDimensionCount {
  key: string;
  label: string;
  code?: string;
  total: number;
  approved: number;
}

export interface AtpSummaryStats {
  totalAtps: number;
  draftCount: number;
  inReviewCount: number;
  approvedCount: number;
  revisedCount: number;
  archivedCount: number;
  totalItems: number;
  byCurriculum: AtpDimensionCount[];
  bySubject: AtpDimensionCount[];
  byPhase: AtpDimensionCount[];
  byStatus: Array<{
    status: AtpLifecycleStatus;
    label: string;
    total: number;
  }>;
}

export interface AtpVersionDiffEntry {
  category: 'IDENTITY' | 'CP' | 'STAGE' | 'TP_FLOW' | 'PREREQUISITE';
  label: string;
  changeKind: 'ADDED' | 'REMOVED' | 'MODIFIED' | 'REORDERED';
  versionAValue: string;
  versionBValue: string;
}

export interface AtpVersionComparisonResult {
  atpId: string;
  atpCode: string;
  versionA: string;
  versionB: string;
  diffs: AtpVersionDiffEntry[];
}

// ==================== KONTRAK REFERENSI UNTUK MODUL RPM (SPRINT 9) ====================

export interface AtpRpmUsageInfo {
  atpId: string;
  rpmCount: number;
  rpmCodes: string[];
}

export type AtpRpmUsageProvider = (
  atp: Pick<AtpEntity, 'id' | 'code'>
) => AtpRpmUsageInfo;

export interface AtpReferenceItem {
  atpId: string;
  code: string;
  title: string;
  version: string;
  status: AtpLifecycleStatus;
  archived: boolean;
  curriculumId: string;
  curriculumCode: string;
  curriculumName: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  phase: string;
  academicYear: string;
  description: string;
  selectedCpIds: string[];
  stages: AtpLearningStage[];
  items: Array<{
    itemId: string;
    tpId: string;
    tpCode: string;
    tpVersion: string;
    cpId: string;
    cpCode: string;
    stageId: string;
    stageName: string;
    order: number;
    estimatedHours: number;
    progressionNote: string;
    prerequisiteTpIds: string[];
  }>;
}
