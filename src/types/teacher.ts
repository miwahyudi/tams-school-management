import type { FieldChangeDiff, ValidationErrors } from './institution';

export type TeacherGender = 'L' | 'P';

export type EmploymentStatus = 'PNS' | 'PPPK' | 'GTY' | 'GTT_HONORER';

export type PtkType =
  | 'GURU_KELAS'
  | 'GURU_MAPEL'
  | 'GURU_BK'
  | 'KEPALA_SEKOLAH'
  | 'TENAGA_KEPENDIDIKAN';

export type TeacherEducationLevel =
  | 'SMA_SEDERAJAT'
  | 'D3'
  | 'D4_S1'
  | 'S2'
  | 'S3';

export type TeacherAccountStatus = 'AKTIF' | 'NONAKTIF';

export interface TeacherFormInput {
  fullName: string;
  nip: string;
  nuptk: string;
  gender: TeacherGender;
  birthPlace: string;
  birthDate: string;
  address: string;
  phone: string;
  email: string;
  employmentStatus: EmploymentStatus;
  ptkType: PtkType;
  positionTitle: string;
  lastEducation: TeacherEducationLevel;
  studyField: string;
  startDate: string;
  status: TeacherAccountStatus;
}

export interface TeacherProfileRecord extends TeacherFormInput {
  id: string;
  archived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type TeacherAuditActionType =
  | 'TAMBAH_GURU'
  | 'UBAH_DATA_GURU'
  | 'UBAH_STATUS_GURU'
  | 'ARSIPKAN_GURU'
  | 'PULIHKAN_GURU';

export interface TeacherAuditEntry {
  id: string;
  timestampIso: string;
  timestampLabel: string;
  actionType: TeacherAuditActionType;
  actionLabel: string;
  targetTeacherId: string;
  targetTeacherName: string;
  actorName: string;
  actorRole: string;
  summary: string;
  changes: FieldChangeDiff[];
}

export interface TeacherModuleState {
  teachers: TeacherProfileRecord[];
  auditLogs: TeacherAuditEntry[];
}

export interface TeacherSummaryStats {
  totalRegistered: number;
  activeCount: number;
  inactiveCount: number;
  archivedCount: number;
  byEmploymentStatus: Record<EmploymentStatus, number>;
  institutionCapacityLimit: number;
}

export type TeacherValidationErrors = ValidationErrors<keyof TeacherFormInput>;
