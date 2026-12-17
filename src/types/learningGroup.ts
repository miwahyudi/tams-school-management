import type { FieldChangeDiff } from './institution';
import type { StudentProfileRecord } from './student';

export type LearningGroupStatus = 'AKTIF' | 'NONAKTIF';

export type MembershipStatus = 'AKTIF' | 'KELUAR' | 'PINDAH';

export interface LearningGroupFormInput {
  name: string;
  gradeLevel: string;
  academicYearId: string;
  homeroomTeacherId: string;
  maxCapacity: number;
  status: LearningGroupStatus;
  notes: string;
}

export interface LearningGroupEntity extends LearningGroupFormInput {
  id: string;
  archived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LearningGroupMembership {
  id: string;
  learningGroupId: string;
  academicYearId: string;
  studentId: string;
  joinedDate: string; // YYYY-MM-DD
  leftDate: string | null; // YYYY-MM-DD
  status: MembershipStatus;
  reason: string;
  transferredFromGroupId: string | null;
  transferredToGroupId: string | null;
  recordedAt: string;
  recordedBy: string;
}

export type LearningGroupAuditActionType =
  | 'TAMBAH_ROMBEL'
  | 'UBAH_IDENTITAS_ROMBEL'
  | 'UBAH_WALI_KELAS'
  | 'UBAH_KAPASITAS'
  | 'UBAH_STATUS_ROMBEL'
  | 'TAMBAH_ANGGOTA'
  | 'KELUARKAN_ANGGOTA'
  | 'PINDAH_ANGGOTA'
  | 'ARSIPKAN_ROMBEL'
  | 'PULIHKAN_ROMBEL';

export interface LearningGroupAuditEntry {
  id: string;
  timestampIso: string;
  timestampLabel: string;
  actionType: LearningGroupAuditActionType;
  actionLabel: string;
  targetGroupId: string;
  targetGroupName: string;
  actorName: string;
  actorRole: string;
  summary: string;
  changes: FieldChangeDiff[];
}

export interface LearningGroupModuleState {
  groups: LearningGroupEntity[];
  memberships: LearningGroupMembership[];
  auditLogs: LearningGroupAuditEntry[];
}

export interface ResolvedLearningGroup extends LearningGroupEntity {
  academicYearLabel: string;
  academicYearStatus: 'AKTIF' | 'ARSIP' | 'TERJADWAL' | 'TIDAK_DIKETAHUI';
  homeroomTeacherName: string;
  homeroomTeacherStatus: 'AKTIF' | 'NONAKTIF' | 'ARSIP' | 'TIDAK_DITEMUKAN';
  activeMemberCount: number;
  occupancyPercent: number;
  remainingSeats: number;
}

export interface ResolvedMembership extends LearningGroupMembership {
  student: StudentProfileRecord | null;
  studentName: string;
  studentNis: string;
  studentNisn: string;
  studentGender: 'L' | 'P' | null;
  learningGroupName: string;
  gradeLevel: string;
  academicYearLabel: string;
  transferredFromGroupName: string | null;
  transferredToGroupName: string | null;
}

export interface StudentEnrollmentCandidate {
  student: StudentProfileRecord;
  eligible: boolean;
  ineligibleReason: string | null;
  existingGroupId: string | null;
  existingGroupName: string | null;
}

export interface GradeDistributionItem {
  gradeLevel: string;
  groupCount: number;
  studentCount: number;
  capacity: number;
}

export interface GroupCapacityItem {
  id: string;
  name: string;
  gradeLevel: string;
  academicYearLabel: string;
  memberCount: number;
  maxCapacity: number;
  occupancyPercent: number;
  status: LearningGroupStatus;
}

export interface LearningGroupSummaryStats {
  totalGroups: number;
  activeGroups: number;
  inactiveGroups: number;
  archivedGroups: number;
  totalEnrolledStudents: number;
  totalCapacity: number;
  occupancyPercent: number;
  byGradeLevel: GradeDistributionItem[];
  groupCapacitySummary: GroupCapacityItem[];
}

export type LearningGroupValidationErrors = Partial<
  Record<keyof LearningGroupFormInput, string>
>;
