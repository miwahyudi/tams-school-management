import type { StudentStatus } from './domain';
import type { FieldChangeDiff } from './institution';

export type { StudentStatus };

export type StudentGender = 'L' | 'P';

export type StudentReligion =
  | 'ISLAM'
  | 'KRISTEN'
  | 'KATOLIK'
  | 'HINDU'
  | 'BUDDHA'
  | 'KONGHUCU'
  | 'LAINNYA';

export interface StudentFormInput {
  // 1. Identitas Peserta Didik
  nis: string;
  nisn: string; // Stored strictly as string (10 digits when provided) to preserve leading zeroes
  fullName: string;
  gender: StudentGender;
  birthPlace: string;
  birthDate: string; // YYYY-MM-DD
  religion: StudentReligion;
  address: string;
  village: string;
  district: string;
  city: string;
  province: string;
  postalCode: string;
  studentPhone: string; // Optional

  // 2. Data Orang Tua / Wali
  fatherName: string;
  fatherOccupation: string;
  fatherPhone: string;
  motherName: string;
  motherOccupation: string;
  motherPhone: string;
  guardianName: string; // Optional
  guardianPhone: string; // Optional

  // 3. Data Administrasi Pendidikan
  entryDate: string; // YYYY-MM-DD
  entryYear: string; // 4-digit year string
  previousSchool: string;
  status: StudentStatus;
  notes: string; // Optional
}

export interface StudentProfileRecord extends StudentFormInput {
  id: string;
  archived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type StudentAuditActionType =
  | 'TAMBAH_SISWA'
  | 'UBAH_DATA_SISWA'
  | 'UBAH_STATUS_SISWA'
  | 'ARSIPKAN_SISWA'
  | 'PULIHKAN_SISWA';

export interface StudentAuditEntry {
  id: string;
  timestampIso: string;
  timestampLabel: string;
  actionType: StudentAuditActionType;
  actionLabel: string;
  targetStudentId: string;
  targetStudentName: string;
  actorName: string;
  actorRole: string;
  summary: string;
  changes: FieldChangeDiff[];
}

export interface StudentModuleState {
  students: StudentProfileRecord[];
  auditLogs: StudentAuditEntry[];
}

export interface StudentEntryYearBreakdown {
  year: string;
  count: number;
}

export interface StudentSummaryStats {
  totalRegistered: number;
  activeCount: number;
  inactiveCount: number;
  archivedCount: number;
  byGender: Record<StudentGender, number>;
  byStatus: Record<StudentStatus, number>;
  byEntryYear: StudentEntryYearBreakdown[];
}

export type StudentValidationErrors = Partial<
  Record<keyof StudentFormInput, string>
>;
