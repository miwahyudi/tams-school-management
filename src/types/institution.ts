import type { InstitutionLevel } from './domain';

export type SchoolStatus = 'NEGERI' | 'SWASTA';

export type SemesterName = 'Ganjil' | 'Genap';

export type AcademicYearStatus = 'AKTIF' | 'TERJADWAL' | 'ARSIP';

export type SemesterStatus = 'AKTIF' | 'SELESAI' | 'TERJADWAL';

export interface InstitutionProfileDetails {
  id: string;
  name: string;
  npsn: string;
  /** Dikunci sesuai instalasi satu lembaga */
  level: InstitutionLevel;
  schoolStatus: SchoolStatus;
  address: string;
  village: string;
  subDistrict: string;
  regencyCity: string;
  province: string;
  postalCode: string;
  email: string;
  phone: string;
  website: string;
  accountCapacityLimit: number;
  registeredAccounts: number;
  activeAccounts: number;
}

export interface PrincipalIdentity {
  name: string;
  nip: string;
  phone: string;
  email: string;
}

export interface AcademicYearRecord {
  id: string;
  year: string;
  startDate: string;
  endDate: string;
  status: AcademicYearStatus;
  activatedAt: string | null;
  rombelCount: number;
  studentCount: number;
  notes?: string;
}

export interface SemesterRecord {
  id: string;
  academicYearId: string;
  academicYear: string;
  name: SemesterName;
  startDate: string;
  endDate: string;
  status: SemesterStatus;
  activatedAt: string | null;
}

export type InstitutionAuditActionType =
  | 'UBAH_PROFIL_LEMBAGA'
  | 'UBAH_KEPALA_SEKOLAH'
  | 'TAMBAH_TAHUN_AJARAN'
  | 'AKTIFKAN_TAHUN_AJARAN'
  | 'GANTI_SEMESTER_AKTIF';

export interface FieldChangeDiff {
  field: string;
  label: string;
  before: string;
  after: string;
}

export interface InstitutionAuditEntry {
  id: string;
  timestampIso: string;
  timestampLabel: string;
  actionType: InstitutionAuditActionType;
  actionLabel: string;
  actorName: string;
  actorRole: string;
  summary: string;
  beforeSnapshot: Record<string, string>;
  afterSnapshot: Record<string, string>;
  changes: FieldChangeDiff[];
}

export interface InstitutionModuleState {
  profile: InstitutionProfileDetails;
  principal: PrincipalIdentity;
  activeAcademicYearId: string;
  activeSemester: SemesterName;
  academicYears: AcademicYearRecord[];
  semesters: SemesterRecord[];
  auditLogs: InstitutionAuditEntry[];
}

export interface CreateAcademicYearInput {
  year: string;
  startDate: string;
  endDate: string;
  notes?: string;
}

export type ValidationErrors<T extends string = string> = Partial<Record<T, string>>;
