import type { InstitutionLevel } from '../../types/domain';
import type {
  AcademicYearRecord,
  FieldChangeDiff,
} from '../../types/institution';
import type {
  LearningGroupEntity,
  LearningGroupFormInput,
  LearningGroupMembership,
  LearningGroupStatus,
  LearningGroupValidationErrors,
  MembershipStatus,
} from '../../types/learningGroup';
import type { StudentProfileRecord } from '../../types/student';
import type { TeacherProfileRecord } from '../../types/teacher';
import { formatStudentStatusLabel } from '../../utils/format';

export const LEARNING_GROUP_FIELD_LABELS: Record<
  keyof LearningGroupFormInput,
  string
> = {
  name: 'Nama Rombongan Belajar',
  gradeLevel: 'Tingkat / Kelas',
  academicYearId: 'Tahun Ajaran',
  homeroomTeacherId: 'Wali Kelas',
  maxCapacity: 'Kapasitas Maksimal',
  status: 'Status Rombongan Belajar',
  notes: 'Keterangan',
};

export function getGradeLevelsForInstitutionLevel(
  level: InstitutionLevel
): string[] {
  switch (level) {
    case 'PAUD':
      return ['Kelompok Bermain', 'TK A', 'TK B'];
    case 'SD':
      return [
        'Kelas I',
        'Kelas II',
        'Kelas III',
        'Kelas IV',
        'Kelas V',
        'Kelas VI',
      ];
    case 'SMP':
      return ['Kelas VII', 'Kelas VIII', 'Kelas IX'];
    case 'SMA':
      return ['Kelas X', 'Kelas XI', 'Kelas XII'];
  }
}

export function formatLearningGroupStatusLabel(
  status: LearningGroupStatus
): string {
  return status === 'AKTIF' ? 'Aktif' : 'Nonaktif';
}

export function formatMembershipStatusLabel(status: MembershipStatus): string {
  switch (status) {
    case 'AKTIF':
      return 'Aktif';
    case 'PINDAH':
      return 'Pindah Kelas';
    case 'KELUAR':
      return 'Keluar';
  }
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function normalizeLearningGroupInput(
  input: LearningGroupFormInput
): LearningGroupFormInput {
  return {
    name: input.name.trim(),
    gradeLevel: input.gradeLevel.trim(),
    academicYearId: input.academicYearId.trim(),
    homeroomTeacherId: input.homeroomTeacherId.trim(),
    maxCapacity: Number(input.maxCapacity),
    status: input.status,
    notes: input.notes.trim(),
  };
}

export interface LearningGroupValidationContext {
  existingGroups: LearningGroupEntity[];
  memberships: LearningGroupMembership[];
  academicYears: AcademicYearRecord[];
  teachers: TeacherProfileRecord[];
  editingGroupId?: string;
}

export function validateLearningGroupInput(
  rawInput: LearningGroupFormInput,
  context: LearningGroupValidationContext
): LearningGroupValidationErrors {
  const input = normalizeLearningGroupInput(rawInput);
  const errors: LearningGroupValidationErrors = {};
  const otherGroups = context.existingGroups.filter(
    (g) => g.id !== context.editingGroupId
  );

  // 1. Nama rombel
  if (!input.name) {
    errors.name = 'Nama rombongan belajar wajib diisi.';
  } else if (input.name.length < 2) {
    errors.name = 'Nama rombongan belajar minimal 2 karakter.';
  } else if (input.academicYearId) {
    const duplicateName = otherGroups.find(
      (g) =>
        g.academicYearId === input.academicYearId &&
        g.name.trim().toLowerCase() === input.name.toLowerCase()
    );
    if (duplicateName) {
      errors.name = duplicateName.archived
        ? `Nama rombel "${input.name}" sudah ada pada arsip tahun ajaran yang sama.`
        : `Nama rombel "${input.name}" sudah digunakan pada tahun ajaran yang sama.`;
    }
  }

  // 2. Tingkat / kelas
  if (!input.gradeLevel) {
    errors.gradeLevel = 'Tingkat / kelas wajib dipilih.';
  }

  // 3. Tahun ajaran
  if (!input.academicYearId) {
    errors.academicYearId = 'Tahun ajaran wajib dipilih.';
  } else {
    const foundYear = context.academicYears.find(
      (ay) => ay.id === input.academicYearId
    );
    if (!foundYear) {
      errors.academicYearId =
        'Tahun ajaran tidak ditemukan pada Manajemen Lembaga.';
    }
  }

  // 4. Wali kelas (harus berasal dari Data Guru yang tersedia & berstatus AKTIF)
  if (!input.homeroomTeacherId) {
    errors.homeroomTeacherId = 'Wali kelas wajib dipilih dari Data Guru.';
  } else {
    const teacher = context.teachers.find(
      (t) => t.id === input.homeroomTeacherId
    );
    if (!teacher) {
      errors.homeroomTeacherId =
        'Wali kelas yang dipilih tidak ditemukan pada Data Guru.';
    } else if (teacher.archived) {
      errors.homeroomTeacherId = `Guru ${teacher.fullName} sudah diarsipkan dan tidak dapat ditetapkan sebagai wali kelas.`;
    } else if (teacher.status !== 'AKTIF') {
      errors.homeroomTeacherId = `Guru ${teacher.fullName} berstatus Nonaktif. Wali kelas harus berstatus Aktif.`;
    }
  }

  // 5. Kapasitas maksimal
  if (!Number.isInteger(input.maxCapacity) || Number.isNaN(input.maxCapacity)) {
    errors.maxCapacity = 'Kapasitas maksimal harus berupa bilangan bulat.';
  } else if (input.maxCapacity < 1 || input.maxCapacity > 60) {
    errors.maxCapacity = 'Kapasitas maksimal harus antara 1 hingga 60 siswa.';
  } else if (context.editingGroupId) {
    const activeMembers = context.memberships.filter(
      (m) => m.learningGroupId === context.editingGroupId && m.status === 'AKTIF'
    ).length;
    if (input.maxCapacity < activeMembers) {
      errors.maxCapacity = `Kapasitas maksimal (${input.maxCapacity}) tidak boleh lebih kecil dari jumlah anggota aktif saat ini (${activeMembers} siswa).`;
    }
  }

  // 6. Status
  if (input.status !== 'AKTIF' && input.status !== 'NONAKTIF') {
    errors.status = 'Status rombongan belajar wajib dipilih.';
  }

  return errors;
}

export function hasLearningGroupErrors(
  errors: LearningGroupValidationErrors
): boolean {
  return Object.keys(errors).length > 0;
}

export function isStudentEligibleForActiveEnrollment(
  student: StudentProfileRecord
): { eligible: boolean; reason: string | null } {
  if (student.archived) {
    return {
      eligible: false,
      reason: `Peserta didik ${student.fullName} berada di Arsip Peserta Didik dan tidak dapat ditambahkan sebagai anggota aktif.`,
    };
  }
  if (student.status === 'AKTIF' || student.status === 'PINDAH_MASUK') {
    return { eligible: true, reason: null };
  }
  return {
    eligible: false,
    reason: `Peserta didik ${student.fullName} berstatus ${formatStudentStatusLabel(student.status)} sehingga tidak dapat ditambahkan ke rombongan belajar aktif.`,
  };
}

export function findActiveMembershipInAcademicYear(
  studentId: string,
  academicYearId: string,
  memberships: LearningGroupMembership[],
  groups: LearningGroupEntity[]
): { membership: LearningGroupMembership; group: LearningGroupEntity } | null {
  const activeGroupIds = new Set(
    groups
      .filter(
        (g) =>
          g.academicYearId === academicYearId &&
          !g.archived &&
          g.status === 'AKTIF'
      )
      .map((g) => g.id)
  );

  const match = memberships.find(
    (m) =>
      m.studentId === studentId &&
      m.academicYearId === academicYearId &&
      m.status === 'AKTIF' &&
      activeGroupIds.has(m.learningGroupId)
  );
  if (!match) return null;

  const group = groups.find((g) => g.id === match.learningGroupId);
  if (!group) return null;

  return { membership: match, group };
}

export interface DiffLabelResolvers {
  resolveAcademicYearLabel: (id: string) => string;
  resolveTeacherName: (id: string) => string;
}

function formatGroupFieldValue(
  field: keyof LearningGroupFormInput,
  value: string | number,
  resolvers: DiffLabelResolvers
): string {
  switch (field) {
    case 'academicYearId':
      return resolvers.resolveAcademicYearLabel(String(value));
    case 'homeroomTeacherId':
      return resolvers.resolveTeacherName(String(value));
    case 'maxCapacity':
      return `${value} siswa`;
    case 'status':
      return formatLearningGroupStatusLabel(value as LearningGroupStatus);
    default: {
      const text = String(value ?? '').trim();
      return text || '—';
    }
  }
}

export function computeLearningGroupDiffs(
  before: LearningGroupFormInput,
  afterRaw: LearningGroupFormInput,
  resolvers: DiffLabelResolvers
): FieldChangeDiff[] {
  const after = normalizeLearningGroupInput(afterRaw);
  const fields = Object.keys(LEARNING_GROUP_FIELD_LABELS) as Array<
    keyof LearningGroupFormInput
  >;
  const diffs: FieldChangeDiff[] = [];

  for (const field of fields) {
    const prevVal = before[field];
    const nextVal = after[field];
    if (String(prevVal) !== String(nextVal)) {
      diffs.push({
        field,
        label: LEARNING_GROUP_FIELD_LABELS[field],
        before: formatGroupFieldValue(field, prevVal, resolvers),
        after: formatGroupFieldValue(field, nextVal, resolvers),
      });
    }
  }

  return diffs;
}

export function buildCreateLearningGroupPreviewDiffs(
  rawInput: LearningGroupFormInput,
  resolvers: DiffLabelResolvers
): FieldChangeDiff[] {
  const input = normalizeLearningGroupInput(rawInput);
  const fields: Array<keyof LearningGroupFormInput> = [
    'name',
    'gradeLevel',
    'academicYearId',
    'homeroomTeacherId',
    'maxCapacity',
    'status',
    'notes',
  ];

  return fields
    .filter((f) => f !== 'notes' || Boolean(input.notes))
    .map((field) => ({
      field,
      label: LEARNING_GROUP_FIELD_LABELS[field],
      before: '—',
      after: formatGroupFieldValue(field, input[field], resolvers),
    }));
}
