export type UserRole = 'ADMINISTRATOR' | 'KEPALA_SEKOLAH' | 'GURU';

export type InstitutionLevel = 'PAUD' | 'SD' | 'SMP' | 'SMA';

export interface MockUserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  nipOrCode: string;
  assignmentSummary: string;
}

export interface InstitutionProfile {
  id: string;
  name: string;
  npsn: string;
  level: InstitutionLevel;
  address: string;
  district: string;
  province: string;
  principalName: string;
  email: string;
  activeAcademicYear: string;
  activeSemester: 'Ganjil' | 'Genap';
  accountCapacityLimit: number;
  registeredAccounts: number;
  activeAccounts: number;
}

export interface AcademicPeriod {
  id: string;
  year: string;
  semester: 'Ganjil' | 'Genap';
  status: 'AKTIF' | 'ARSIP' | 'TERJADWAL';
  startDate: string;
  endDate: string;
  rombelCount: number;
  studentCount: number;
}

export type TeacherAssignmentType = 'GURU_KELAS' | 'GURU_MAPEL' | 'WALI_KELAS';

export interface TeacherRecord {
  id: string;
  nip: string;
  name: string;
  email: string;
  role: UserRole;
  assignmentType: TeacherAssignmentType;
  subjects: string[];
  homeroomClass: string | null;
  accountStatus: 'AKTIF' | 'NONAKTIF';
}

export type StudentStatus =
  | 'AKTIF'
  | 'PINDAH_MASUK'
  | 'PINDAH_KELUAR'
  | 'LULUS'
  | 'TIDAK_AKTIF';

export interface StudentRecord {
  id: string;
  nisn: string;
  nis: string;
  name: string;
  gender: 'L' | 'P';
  className: string;
  phase: string;
  entryYear: string;
  status: StudentStatus;
}

export interface LearningGroupRecord {
  id: string;
  name: string;
  gradeLevel: string;
  phase: string;
  homeroomTeacher: string;
  studentCount: number;
  capacity: number;
  curriculumVersion: string;
  status: 'AKTIF' | 'ARSIP';
}

export interface CurriculumVersion {
  id: string;
  code: string;
  name: string;
  regulationRef: string;
  effectiveYear: string;
  applicableLevels: InstitutionLevel[];
  status: 'BERLAKU' | 'ARSIP' | 'DRAF';
  cpCount: number;
}

export interface CpRecord {
  id: string;
  code: string;
  subject: string;
  phase: string;
  element: string;
  statement: string;
  curriculumCode: string;
  version: string;
  status: 'AKTIF' | 'REVISI';
}

export type TpSource = 'GENERATED' | 'MANUAL' | 'COMBINED';

export interface TpRecord {
  id: string;
  code: string;
  cpCode: string;
  subject: string;
  phase: string;
  description: string;
  source: TpSource;
  status: 'DRAFT' | 'APPROVED';
  ownerTeacher: string;
}

export interface AtpRecord {
  id: string;
  sequenceOrder: number;
  subject: string;
  phase: string;
  semester: 'Ganjil' | 'Genap';
  tpCode: string;
  tpSummary: string;
  estimatedHours: number;
  status: 'TERJADWAL' | 'SELESAI' | 'DRAF';
}

export type AssessmentCategory = 'DIAGNOSTIK' | 'FORMATIF' | 'SUMMATIF';

export interface AssessmentRecord {
  id: string;
  code: string;
  title: string;
  subject: string;
  className: string;
  category: AssessmentCategory;
  tpCode: string;
  scheduledDate: string;
  gradedStudents: number;
  totalStudents: number;
  status: 'SELESAI' | 'BERJALAN' | 'TERJADWAL';
}

export interface GradeSheetRow {
  id: string;
  nisn: string;
  studentName: string;
  className: string;
  subject: string;
  formativeAvg: number;
  summativeAvg: number;
  finalScore: number;
  predicate: 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Bimbingan';
  lockStatus: 'TERKUNCI' | 'DRAF';
}

export interface ReportCardRecord {
  id: string;
  nisn: string;
  studentName: string;
  className: string;
  period: string;
  snapshotVersion: string;
  lockStatus: 'FINAL_SNAPSHOT' | 'MENUNGGU_VALIDASI' | 'DRAF';
  driveExportStatus: 'TERSIMPAN_DRIVE' | 'BELUM_EKSPOR';
  narrative: {
    capaian: string;
    kekuatan: string;
    areaPeningkatan: string;
    tindakLanjut: string;
  };
}

export interface AdministrationDoc {
  id: string;
  docNumber: string;
  title: string;
  category: 'JURNAL_MENGAJAR' | 'RPM_MODUL' | 'KALENDER_AKADEMIK' | 'SURAT_TUGAS';
  owner: string;
  updatedAt: string;
  format: 'DOCX' | 'PDF' | 'XLSX';
  status: 'TERARSIP' | 'DRAF' | 'VERIFIKASI';
}

export interface ActivityLogItem {
  id: string;
  timestamp: string;
  actor: string;
  module: string;
  action: string;
  reference: string;
}
