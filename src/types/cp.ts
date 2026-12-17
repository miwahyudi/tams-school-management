import type { FieldChangeDiff } from './institution';
import type { CurriculumStatus, SubjectGroup } from './curriculum';

export type CpStatus = 'AKTIF' | 'REVISI' | 'NONAKTIF';

export interface CpFormInput {
  code: string;
  curriculumId: string;
  subjectId: string;
  phase: string;
  element: string;
  description: string;
  version: string;
  status: CpStatus;
  notes: string;
}

export interface CpVersionSnapshot {
  id: string;
  version: string;
  curriculumId: string;
  phase: string;
  element: string;
  description: string;
  status: CpStatus;
  notes: string;
  recordedAt: string;
  actorName: string;
  changeSummary: string;
}

export interface CpEntity extends CpFormInput {
  id: string;
  archived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  versionHistory: CpVersionSnapshot[];
}

export interface ResolvedCpEntity extends CpEntity {
  curriculumCode: string;
  curriculumName: string;
  curriculumStatus: CurriculumStatus | 'UNKNOWN';
  curriculumArchived: boolean;
  subjectCode: string;
  subjectName: string;
  subjectGroup: SubjectGroup | 'UNKNOWN';
  subjectArchived: boolean;
  linkedTpCount: number;
  linkedTpCodes: string[];
}

/**
 * Kontrak referensi CP yang stabil untuk digunakan Modul Tujuan Pembelajaran (TP) pada Sprint 7.
 * Relasi disimpan menggunakan ID stabil (cpId, curriculumId, subjectId), bukan nama mata pelajaran.
 */
export interface CpReferenceItem {
  cpId: string;
  code: string;
  curriculumId: string;
  curriculumCode: string;
  curriculumName: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  phase: string;
  element: string;
  description: string;
  version: string;
  status: CpStatus;
  archived: boolean;
}

export interface CpTpUsageInfo {
  cpId: string;
  tpCount: number;
  tpCodes: string[];
}

export type CpTpUsageProvider = (
  cp: Pick<CpEntity, 'id' | 'code'>
) => CpTpUsageInfo;

export type CpAuditActionType =
  | 'TAMBAH_CP'
  | 'UBAH_IDENTITAS_CP'
  | 'UBAH_DESKRIPSI_CP'
  | 'UBAH_ELEMEN_CP'
  | 'UBAH_VERSI_CP'
  | 'UBAH_STATUS_CP'
  | 'ARSIPKAN_CP'
  | 'PULIHKAN_CP'
  | 'HAPUS_CP';

export interface CpAuditEntry {
  id: string;
  timestampIso: string;
  timestampLabel: string;
  actionType: CpAuditActionType;
  actionLabel: string;
  targetId: string;
  targetCode: string;
  actorName: string;
  actorRole: string;
  summary: string;
  changes: FieldChangeDiff[];
}

export interface CpModuleState {
  cps: CpEntity[];
  auditLogs: CpAuditEntry[];
}

export interface CpPhaseCount {
  phase: string;
  total: number;
  active: number;
}

export interface CpSubjectCount {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  total: number;
  active: number;
}

export interface CpCurriculumCount {
  curriculumId: string;
  curriculumCode: string;
  curriculumName: string;
  archived: boolean;
  total: number;
  active: number;
}

export interface CpSummaryStats {
  totalCps: number;
  activeCps: number;
  revisionCps: number;
  inactiveCps: number;
  archivedCps: number;
  byPhase: CpPhaseCount[];
  bySubject: CpSubjectCount[];
  byCurriculum: CpCurriculumCount[];
}

export type CpValidationErrors = Partial<Record<keyof CpFormInput, string>>;
