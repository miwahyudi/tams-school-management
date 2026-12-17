import type { FieldChangeDiff } from './institution';
import type {
  BloomLevel,
  CompetencyDomain,
  ComplexityLevel,
  SoloLevel,
} from './pedagogicalKb';

export type TpLifecycleStatus =
  | 'DRAFT_GENERATED'
  | 'NEEDS_REVIEW'
  | 'APPROVED'
  | 'REVISED'
  | 'ARCHIVED';

export type TpGenerationSource = 'RULE_GENERATED' | 'MANUAL' | 'DUPLICATED';

export interface TpFormInput {
  code: string;
  title: string;
  formulation: string;
  targetCompetency: string;
  materialScope: string;
  achievementIndicator: string;
  complexity: ComplexityLevel;
  bloomLevel: BloomLevel;
  soloLevel: SoloLevel;
  suggestedOrder: number;
  cpId: string;
  cpVersion: string;
  curriculumId: string;
  subjectId: string;
  phase: string;
  element: string;
  source: TpGenerationSource;
  status: TpLifecycleStatus;
  notes: string;
  unidentifiedParts?: string[];
}

export interface TpVersionSnapshot {
  id: string;
  version: string;
  title: string;
  formulation: string;
  targetCompetency: string;
  materialScope: string;
  achievementIndicator: string;
  complexity: ComplexityLevel;
  status: TpLifecycleStatus;
  recordedAt: string;
  actorName: string;
  changeSummary: string;
}

export interface TpEntity extends TpFormInput {
  id: string;
  version: string;
  ownerName: string;
  approvedAt: string | null;
  approvedBy: string | null;
  archived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  versionHistory: TpVersionSnapshot[];
}

export interface ResolvedTpEntity extends TpEntity {
  cpCode: string;
  cpCurrentVersion: string;
  cpVersionOutdated: boolean;
  curriculumCode: string;
  curriculumName: string;
  subjectCode: string;
  subjectName: string;
  linkedAtpCount: number;
  linkedAtpCodes: string[];
}

/**
 * Kontrak referensi TP yang stabil untuk integrasi Modul ATP pada Sprint 8.
 */
export interface TpReferenceItem {
  tpId: string;
  code: string;
  title: string;
  formulation: string;
  targetCompetency: string;
  materialScope: string;
  achievementIndicator: string;
  complexity: ComplexityLevel;
  suggestedOrder: number;
  cpId: string;
  cpCode: string;
  cpVersion: string;
  curriculumId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  phase: string;
  element: string;
  status: TpLifecycleStatus;
  archived: boolean;
}

export interface TpAtpUsageInfo {
  tpId: string;
  atpCount: number;
  atpCodes: string[];
}

export type TpAtpUsageProvider = (
  tp: Pick<TpEntity, 'id' | 'code'>
) => TpAtpUsageInfo;

export interface CpAnalysisSegment {
  id: string;
  verb: string;
  bloomLevel: BloomLevel;
  soloLevel: SoloLevel;
  domain: CompetencyDomain;
  complexity: ComplexityLevel;
  material: string;
  context: string;
  scope: string;
  prerequisiteHint: string;
}

export interface CpAnalysisResult {
  cpId: string;
  cpCode: string;
  identifiedVerbs: Array<{
    verb: string;
    bloomLevel: BloomLevel;
    soloLevel: SoloLevel;
    domain: CompetencyDomain;
    complexity: ComplexityLevel;
  }>;
  identifiedMaterials: string[];
  identifiedContexts: string[];
  identifiedScopes: string[];
  mappedComplexity: ComplexityLevel;
  inferredPrerequisites: string[];
  segments: CpAnalysisSegment[];
  unidentifiedParts: string[];
  isConfidenceSufficient: boolean;
}

export interface GeneratedTpDraft {
  draftId: string;
  code: string;
  title: string;
  formulation: string;
  targetCompetency: string;
  materialScope: string;
  achievementIndicator: string;
  complexity: ComplexityLevel;
  bloomLevel: BloomLevel;
  soloLevel: SoloLevel;
  suggestedOrder: number;
  cpId: string;
  cpVersion: string;
  curriculumId: string;
  subjectId: string;
  phase: string;
  element: string;
  status: 'DRAFT_GENERATED' | 'NEEDS_REVIEW';
  patternIndex: number;
  unidentifiedParts: string[];
  validationWarnings: string[];
  prerequisiteNote: string;
}

export interface TpGeneratorOptions {
  preferredCount: number;
  targetComplexity: 'AUTO' | ComplexityLevel;
  variationSeed?: number;
}

export interface TpGenerationResult {
  analysis: CpAnalysisResult;
  drafts: GeneratedTpDraft[];
  quantityAdjustmentNote: string | null;
  redundancyFilteredCount: number;
}

export type TpAuditActionType =
  | 'TAMBAH_TP_MANUAL'
  | 'GENERATE_TP_OTOMATIS'
  | 'UBAH_TP'
  | 'SETUJUI_TP'
  | 'DUPLIKASI_TP'
  | 'ARSIPKAN_TP'
  | 'PULIHKAN_TP'
  | 'HAPUS_TP';

export interface TpAuditEntry {
  id: string;
  timestampIso: string;
  timestampLabel: string;
  actionType: TpAuditActionType;
  actionLabel: string;
  targetId: string;
  targetCode: string;
  actorName: string;
  actorRole: string;
  summary: string;
  changes: FieldChangeDiff[];
}

export interface TpModuleState {
  tps: TpEntity[];
  auditLogs: TpAuditEntry[];
}

export interface TpSummaryStats {
  totalTps: number;
  approvedTps: number;
  draftGeneratedTps: number;
  needsReviewTps: number;
  revisedTps: number;
  archivedTps: number;
  manualCount: number;
  generatedCount: number;
  bySubject: Array<{
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    total: number;
    approved: number;
  }>;
}

export type TpValidationErrors = Partial<Record<keyof TpFormInput, string>>;
