import type { InstitutionLevel } from './domain';
import type { FieldChangeDiff } from './institution';

export type CurriculumStatus = 'AKTIF' | 'NONAKTIF';

export type SubjectGroup =
  | 'UMUM'
  | 'PILIHAN'
  | 'MUATAN_LOKAL'
  | 'KOKURIKULER_P5';

export type SubjectRequirement = 'WAJIB' | 'PILIHAN';

export interface CurriculumFormInput {
  code: string;
  name: string;
  educationLevel: InstitutionLevel; // Locked to installation level from InstitutionService
  effectiveYear: string;
  effectiveStartDate: string; // YYYY-MM-DD
  effectiveEndDate: string; // YYYY-MM-DD or empty if ongoing
  status: CurriculumStatus;
  description: string;
}

export interface CurriculumEntity extends CurriculumFormInput {
  id: string;
  archived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubjectFormInput {
  code: string;
  name: string;
  subjectGroup: SubjectGroup;
  defaultJpAllocation: number;
  requirement: SubjectRequirement;
  description: string;
}

export interface SubjectEntity extends SubjectFormInput {
  id: string;
  archived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CurriculumStructureFormInput {
  curriculumId: string;
  phase: string;
  gradeLevel: string;
  subjectId: string;
  subjectGroup: SubjectGroup;
  jpAllocation: number;
  isLocalContent: boolean;
  requirement: SubjectRequirement;
  notes: string;
}

export interface CurriculumStructureEntry extends CurriculumStructureFormInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResolvedCurriculumStructure extends CurriculumStructureEntry {
  curriculumCode: string;
  curriculumName: string;
  subjectCode: string;
  subjectName: string;
  subjectArchived: boolean;
}

export type CurriculumAuditActionType =
  | 'TAMBAH_KURIKULUM'
  | 'UBAH_IDENTITAS_KURIKULUM'
  | 'UBAH_STATUS_KURIKULUM'
  | 'ARSIPKAN_KURIKULUM'
  | 'PULIHKAN_KURIKULUM'
  | 'TAMBAH_MAPEL'
  | 'UBAH_MAPEL'
  | 'ARSIPKAN_MAPEL'
  | 'PULIHKAN_MAPEL'
  | 'TAMBAH_STRUKTUR'
  | 'UBAH_STRUKTUR'
  | 'UBAH_ALOKASI_JP'
  | 'HAPUS_STRUKTUR';

export interface CurriculumAuditEntry {
  id: string;
  timestampIso: string;
  timestampLabel: string;
  actionType: CurriculumAuditActionType;
  actionLabel: string;
  targetId: string;
  targetName: string;
  actorName: string;
  actorRole: string;
  summary: string;
  changes: FieldChangeDiff[];
}

export interface CurriculumModuleState {
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  structures: CurriculumStructureEntry[];
  auditLogs: CurriculumAuditEntry[];
}

export interface PhaseGradeStructureSummary {
  phase: string;
  gradeLevel: string;
  subjectCount: number;
  mandatoryCount: number;
  electiveCount: number;
  localContentCount: number;
  totalJp: number;
  activeRombelCount: number;
}

export interface CurriculumSummaryStats {
  totalCurriculums: number;
  activeCurriculums: number;
  inactiveCurriculums: number;
  archivedCurriculums: number;
  totalSubjects: number;
  archivedSubjects: number;
  activeCurriculumName: string | null;
  totalStructureMappings: number;
  totalWeeklyJp: number;
  byPhaseAndGrade: PhaseGradeStructureSummary[];
}

export type CurriculumValidationErrors = Partial<
  Record<keyof CurriculumFormInput, string>
>;

export type SubjectValidationErrors = Partial<
  Record<keyof SubjectFormInput, string>
>;

export type StructureValidationErrors = Partial<
  Record<keyof CurriculumStructureFormInput, string>
>;
