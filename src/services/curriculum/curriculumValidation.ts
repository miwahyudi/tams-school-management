import type { InstitutionLevel } from '../../types/domain';
import type { FieldChangeDiff } from '../../types/institution';
import type {
  CurriculumEntity,
  CurriculumFormInput,
  CurriculumStatus,
  CurriculumStructureEntry,
  CurriculumStructureFormInput,
  CurriculumValidationErrors,
  StructureValidationErrors,
  SubjectEntity,
  SubjectFormInput,
  SubjectGroup,
  SubjectRequirement,
  SubjectValidationErrors,
} from '../../types/curriculum';
import {
  getGradeLevelsForInstitutionLevel,
  isValidIsoDate,
} from '../learningGroup/learningGroupValidation';

const CODE_REGEX = /^[A-Z0-9._-]{2,24}$/;

export const CURRICULUM_FIELD_LABELS: Record<keyof CurriculumFormInput, string> =
  {
    code: 'Kode Kurikulum',
    name: 'Nama Kurikulum',
    educationLevel: 'Jenjang Pendidikan',
    effectiveYear: 'Tahun Berlaku',
    effectiveStartDate: 'Tanggal Mulai Berlaku',
    effectiveEndDate: 'Tanggal Akhir Berlaku',
    status: 'Status Kurikulum',
    description: 'Deskripsi',
  };

export const SUBJECT_FIELD_LABELS: Record<keyof SubjectFormInput, string> = {
  code: 'Kode Mata Pelajaran',
  name: 'Nama Mata Pelajaran',
  subjectGroup: 'Kelompok Mata Pelajaran',
  defaultJpAllocation: 'Alokasi JP Default',
  requirement: 'Status Wajib / Pilihan',
  description: 'Deskripsi',
};

export const STRUCTURE_FIELD_LABELS: Record<
  keyof CurriculumStructureFormInput,
  string
> = {
  curriculumId: 'Kurikulum',
  phase: 'Fase',
  gradeLevel: 'Tingkat / Kelas',
  subjectId: 'Mata Pelajaran',
  subjectGroup: 'Kelompok Mata Pelajaran',
  jpAllocation: 'Alokasi Waktu (JP)',
  isLocalContent: 'Muatan Lokal',
  requirement: 'Status Wajib / Pilihan',
  notes: 'Catatan Struktur',
};

export function formatCurriculumStatusLabel(status: CurriculumStatus): string {
  return status === 'AKTIF' ? 'Aktif' : 'Nonaktif';
}

export function formatSubjectGroupLabel(group: SubjectGroup): string {
  switch (group) {
    case 'UMUM':
      return 'Kelompok Umum';
    case 'PILIHAN':
      return 'Kelompok Pilihan';
    case 'MUATAN_LOKAL':
      return 'Muatan Lokal';
    case 'KOKURIKULER_P5':
      return 'Kokurikuler (P5)';
  }
}

export function formatSubjectRequirementLabel(
  req: SubjectRequirement
): string {
  return req === 'WAJIB' ? 'Wajib' : 'Pilihan';
}

export function getPhasesForInstitutionLevel(
  level: InstitutionLevel
): string[] {
  switch (level) {
    case 'PAUD':
      return ['Fase Fondasi'];
    case 'SD':
      return ['Fase A', 'Fase B', 'Fase C'];
    case 'SMP':
      return ['Fase D'];
    case 'SMA':
      return ['Fase E', 'Fase F'];
  }
}

export function getDefaultPhaseForGradeLevel(
  level: InstitutionLevel,
  gradeLevel: string
): string {
  if (level === 'PAUD') return 'Fase Fondasi';
  if (level === 'SMP') return 'Fase D';
  if (level === 'SMA') {
    return gradeLevel === 'Kelas X' ? 'Fase E' : 'Fase F';
  }
  // SD
  if (gradeLevel === 'Kelas I' || gradeLevel === 'Kelas II') return 'Fase A';
  if (gradeLevel === 'Kelas III' || gradeLevel === 'Kelas IV') return 'Fase B';
  return 'Fase C';
}

export function isPhaseAlignedWithGrade(
  level: InstitutionLevel,
  phase: string,
  gradeLevel: string
): boolean {
  const validGrades = getGradeLevelsForInstitutionLevel(level);
  if (!validGrades.includes(gradeLevel)) return false;
  return getDefaultPhaseForGradeLevel(level, gradeLevel) === phase;
}

export function normalizeCurriculumInput(
  input: CurriculumFormInput,
  lockedLevel: InstitutionLevel
): CurriculumFormInput {
  return {
    code: input.code.trim().toUpperCase(),
    name: input.name.trim(),
    educationLevel: lockedLevel,
    effectiveYear: input.effectiveYear.trim(),
    effectiveStartDate: input.effectiveStartDate.trim(),
    effectiveEndDate: input.effectiveEndDate.trim(),
    status: input.status,
    description: input.description.trim(),
  };
}

export function validateCurriculumInput(
  rawInput: CurriculumFormInput,
  existingCurriculums: CurriculumEntity[],
  lockedLevel: InstitutionLevel,
  editingId?: string
): CurriculumValidationErrors {
  const errors: CurriculumValidationErrors = {};
  const input = normalizeCurriculumInput(rawInput, lockedLevel);
  const others = existingCurriculums.filter((c) => c.id !== editingId);

  if (rawInput.educationLevel && rawInput.educationLevel !== lockedLevel) {
    errors.educationLevel = `Jenjang pendidikan terkunci pada ${lockedLevel} sesuai konfigurasi instalasi.`;
  }

  if (!input.code) {
    errors.code = 'Kode kurikulum wajib diisi.';
  } else if (!CODE_REGEX.test(input.code)) {
    errors.code =
      'Kode kurikulum terdiri dari 2–24 karakter huruf kapital, angka, titik, garis bawah, atau tanda hubung.';
  } else {
    const dupCode = others.find(
      (c) => c.code.trim().toUpperCase() === input.code
    );
    if (dupCode) {
      errors.code = dupCode.archived
        ? `Kode kurikulum ${input.code} sudah digunakan pada arsip (${dupCode.name}).`
        : `Kode kurikulum ${input.code} sudah terdaftar (${dupCode.name}).`;
    }
  }

  if (!input.name) {
    errors.name = 'Nama kurikulum wajib diisi.';
  } else if (input.name.length < 3) {
    errors.name = 'Nama kurikulum minimal 3 karakter.';
  }

  if (!input.effectiveYear) {
    errors.effectiveYear = 'Tahun berlaku wajib diisi.';
  } else if (!/^\d{4}(\/\d{4})?$/.test(input.effectiveYear)) {
    errors.effectiveYear =
      'Format tahun berlaku harus berupa YYYY atau YYYY/YYYY (contoh: 2026/2027).';
  }

  if (!input.effectiveStartDate) {
    errors.effectiveStartDate = 'Tanggal mulai berlaku wajib diisi.';
  } else if (!isValidIsoDate(input.effectiveStartDate)) {
    errors.effectiveStartDate = 'Format tanggal mulai berlaku tidak valid.';
  }

  if (input.effectiveEndDate) {
    if (!isValidIsoDate(input.effectiveEndDate)) {
      errors.effectiveEndDate = 'Format tanggal akhir berlaku tidak valid.';
    } else if (
      input.effectiveStartDate &&
      isValidIsoDate(input.effectiveStartDate) &&
      input.effectiveEndDate < input.effectiveStartDate
    ) {
      errors.effectiveEndDate =
        'Tanggal akhir berlaku tidak boleh lebih awal dari tanggal mulai berlaku.';
    }
  }

  if (input.status !== 'AKTIF' && input.status !== 'NONAKTIF') {
    errors.status = 'Status kurikulum wajib dipilih.';
  }

  if (!input.description) {
    errors.description = 'Deskripsi kurikulum wajib diisi.';
  } else if (input.description.length < 5) {
    errors.description = 'Deskripsi kurikulum minimal 5 karakter.';
  }

  return errors;
}

export function normalizeSubjectInput(
  input: SubjectFormInput
): SubjectFormInput {
  return {
    code: input.code.trim().toUpperCase(),
    name: input.name.trim(),
    subjectGroup: input.subjectGroup,
    defaultJpAllocation: Number(input.defaultJpAllocation),
    requirement: input.requirement,
    description: input.description.trim(),
  };
}

export function validateSubjectInput(
  rawInput: SubjectFormInput,
  existingSubjects: SubjectEntity[],
  editingId?: string
): SubjectValidationErrors {
  const errors: SubjectValidationErrors = {};
  const input = normalizeSubjectInput(rawInput);
  const others = existingSubjects.filter((s) => s.id !== editingId);

  if (!input.code) {
    errors.code = 'Kode mata pelajaran wajib diisi.';
  } else if (!CODE_REGEX.test(input.code)) {
    errors.code =
      'Kode mata pelajaran terdiri dari 2–24 karakter huruf kapital, angka, titik, atau tanda hubung.';
  } else {
    const dupCode = others.find(
      (s) => s.code.trim().toUpperCase() === input.code
    );
    if (dupCode) {
      errors.code = dupCode.archived
        ? `Kode mapel ${input.code} sudah ada di arsip (${dupCode.name}).`
        : `Kode mapel ${input.code} sudah digunakan oleh ${dupCode.name}.`;
    }
  }

  if (!input.name) {
    errors.name = 'Nama mata pelajaran wajib diisi.';
  } else if (input.name.length < 2) {
    errors.name = 'Nama mata pelajaran minimal 2 karakter.';
  } else {
    const dupName = others.find(
      (s) => s.name.trim().toLowerCase() === input.name.toLowerCase()
    );
    if (dupName) {
      errors.name = dupName.archived
        ? `Mata pelajaran "${input.name}" sudah ada di arsip.`
        : `Mata pelajaran "${input.name}" sudah terdaftar.`;
    }
  }

  if (
    !Number.isInteger(input.defaultJpAllocation) ||
    Number.isNaN(input.defaultJpAllocation) ||
    input.defaultJpAllocation < 1 ||
    input.defaultJpAllocation > 20
  ) {
    errors.defaultJpAllocation =
      'Alokasi JP wajib berupa bilangan bulat antara 1 hingga 20 JP per minggu.';
  }

  if (input.requirement !== 'WAJIB' && input.requirement !== 'PILIHAN') {
    errors.requirement = 'Status wajib/pilihan harus dipilih.';
  }

  if (!input.description) {
    errors.description = 'Deskripsi mata pelajaran wajib diisi.';
  }

  return errors;
}

export function normalizeStructureInput(
  input: CurriculumStructureFormInput
): CurriculumStructureFormInput {
  return {
    curriculumId: input.curriculumId.trim(),
    phase: input.phase.trim(),
    gradeLevel: input.gradeLevel.trim(),
    subjectId: input.subjectId.trim(),
    subjectGroup: input.subjectGroup,
    jpAllocation: Number(input.jpAllocation),
    isLocalContent: Boolean(input.isLocalContent),
    requirement: input.requirement,
    notes: input.notes.trim(),
  };
}

export interface StructureValidationContext {
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  existingStructures: CurriculumStructureEntry[];
  lockedLevel: InstitutionLevel;
  editingId?: string;
}

export function validateStructureInput(
  rawInput: CurriculumStructureFormInput,
  context: StructureValidationContext
): StructureValidationErrors {
  const errors: StructureValidationErrors = {};
  const input = normalizeStructureInput(rawInput);

  const curriculum = context.curriculums.find(
    (c) => c.id === input.curriculumId
  );
  if (!curriculum) {
    errors.curriculumId = 'Kurikulum rujukan tidak ditemukan.';
  } else if (curriculum.archived) {
    errors.curriculumId =
      'Struktur kurikulum yang diarsipkan bersifat historis dan tidak dapat diubah.';
  }

  const validGrades = getGradeLevelsForInstitutionLevel(context.lockedLevel);
  if (!input.gradeLevel || !validGrades.includes(input.gradeLevel)) {
    errors.gradeLevel = `Tingkat/kelas tidak sesuai dengan jenjang ${context.lockedLevel}.`;
  }

  const validPhases = getPhasesForInstitutionLevel(context.lockedLevel);
  if (!input.phase || !validPhases.includes(input.phase)) {
    errors.phase = `Fase tidak sesuai dengan jenjang ${context.lockedLevel}.`;
  } else if (
    input.gradeLevel &&
    validGrades.includes(input.gradeLevel) &&
    !isPhaseAlignedWithGrade(context.lockedLevel, input.phase, input.gradeLevel)
  ) {
    const expected = getDefaultPhaseForGradeLevel(
      context.lockedLevel,
      input.gradeLevel
    );
    errors.phase = `${input.gradeLevel} pada jenjang ${context.lockedLevel} berada pada ${expected}.`;
  }

  const subject = context.subjects.find((s) => s.id === input.subjectId);
  if (!subject) {
    errors.subjectId = 'Mata pelajaran wajib dipilih.';
  } else if (subject.archived) {
    errors.subjectId = `Mata pelajaran ${subject.name} sedang diarsipkan. Pulihkan terlebih dahulu sebelum memetakan.`;
  }

  if (input.curriculumId && input.gradeLevel && input.subjectId) {
    const dup = context.existingStructures.find(
      (st) =>
        st.id !== context.editingId &&
        st.curriculumId === input.curriculumId &&
        st.gradeLevel === input.gradeLevel &&
        st.subjectId === input.subjectId
    );
    if (dup) {
      errors.subjectId = `Mata pelajaran ini sudah dipetakan pada ${input.gradeLevel} di kurikulum yang sama.`;
    }
  }

  if (
    !Number.isInteger(input.jpAllocation) ||
    Number.isNaN(input.jpAllocation) ||
    input.jpAllocation < 1 ||
    input.jpAllocation > 20
  ) {
    errors.jpAllocation =
      'Alokasi waktu wajib berupa bilangan bulat antara 1 hingga 20 JP per minggu.';
  }

  if (input.requirement !== 'WAJIB' && input.requirement !== 'PILIHAN') {
    errors.requirement = 'Status wajib/pilihan wajib dipilih.';
  }

  return errors;
}

export function hasValidationErrors<T extends object>(errors: T): boolean {
  return Object.keys(errors).length > 0;
}

export function computeCurriculumDiffs(
  before: CurriculumFormInput,
  after: CurriculumFormInput
): FieldChangeDiff[] {
  const fields = Object.keys(CURRICULUM_FIELD_LABELS) as Array<
    keyof CurriculumFormInput
  >;
  const diffs: FieldChangeDiff[] = [];
  for (const field of fields) {
    const prev = String(before[field] ?? '').trim();
    const next = String(after[field] ?? '').trim();
    if (prev !== next) {
      diffs.push({
        field,
        label: CURRICULUM_FIELD_LABELS[field],
        before:
          field === 'status'
            ? formatCurriculumStatusLabel(prev as CurriculumStatus)
            : prev || '—',
        after:
          field === 'status'
            ? formatCurriculumStatusLabel(next as CurriculumStatus)
            : next || '—',
      });
    }
  }
  return diffs;
}

export function buildCreateCurriculumDiffs(
  input: CurriculumFormInput
): FieldChangeDiff[] {
  return [
    { field: 'code', label: 'Kode Kurikulum', before: '—', after: input.code },
    { field: 'name', label: 'Nama Kurikulum', before: '—', after: input.name },
    {
      field: 'educationLevel',
      label: 'Jenjang Pendidikan',
      before: '—',
      after: input.educationLevel,
    },
    {
      field: 'effectiveYear',
      label: 'Tahun Berlaku',
      before: '—',
      after: input.effectiveYear,
    },
    {
      field: 'effectiveStartDate',
      label: 'Tanggal Mulai Berlaku',
      before: '—',
      after: input.effectiveStartDate,
    },
    {
      field: 'effectiveEndDate',
      label: 'Tanggal Akhir Berlaku',
      before: '—',
      after: input.effectiveEndDate || 'Masih berlaku',
    },
    {
      field: 'status',
      label: 'Status Kurikulum',
      before: '—',
      after: formatCurriculumStatusLabel(input.status),
    },
  ];
}

export function computeSubjectDiffs(
  before: SubjectFormInput,
  after: SubjectFormInput
): FieldChangeDiff[] {
  const fields = Object.keys(SUBJECT_FIELD_LABELS) as Array<
    keyof SubjectFormInput
  >;
  const diffs: FieldChangeDiff[] = [];
  for (const field of fields) {
    if (String(before[field]) !== String(after[field])) {
      const fmt = (val: string | number) => {
        if (field === 'subjectGroup') {
          return formatSubjectGroupLabel(val as SubjectGroup);
        }
        if (field === 'requirement') {
          return formatSubjectRequirementLabel(val as SubjectRequirement);
        }
        if (field === 'defaultJpAllocation') {
          return `${val} JP/minggu`;
        }
        return String(val) || '—';
      };
      diffs.push({
        field,
        label: SUBJECT_FIELD_LABELS[field],
        before: fmt(before[field]),
        after: fmt(after[field]),
      });
    }
  }
  return diffs;
}

export function buildCreateSubjectDiffs(
  input: SubjectFormInput
): FieldChangeDiff[] {
  return [
    {
      field: 'code',
      label: 'Kode Mata Pelajaran',
      before: '—',
      after: input.code,
    },
    {
      field: 'name',
      label: 'Nama Mata Pelajaran',
      before: '—',
      after: input.name,
    },
    {
      field: 'subjectGroup',
      label: 'Kelompok Mata Pelajaran',
      before: '—',
      after: formatSubjectGroupLabel(input.subjectGroup),
    },
    {
      field: 'defaultJpAllocation',
      label: 'Alokasi JP Default',
      before: '—',
      after: `${input.defaultJpAllocation} JP/minggu`,
    },
    {
      field: 'requirement',
      label: 'Status Wajib / Pilihan',
      before: '—',
      after: formatSubjectRequirementLabel(input.requirement),
    },
  ];
}

export function computeStructureDiffs(
  before: CurriculumStructureFormInput,
  after: CurriculumStructureFormInput,
  resolveSubjectLabel: (id: string) => string
): FieldChangeDiff[] {
  const fields: Array<keyof CurriculumStructureFormInput> = [
    'phase',
    'gradeLevel',
    'subjectId',
    'subjectGroup',
    'jpAllocation',
    'isLocalContent',
    'requirement',
    'notes',
  ];
  const diffs: FieldChangeDiff[] = [];
  for (const field of fields) {
    if (String(before[field]) !== String(after[field])) {
      const fmt = (val: string | number | boolean) => {
        if (field === 'subjectId') return resolveSubjectLabel(String(val));
        if (field === 'subjectGroup') {
          return formatSubjectGroupLabel(val as SubjectGroup);
        }
        if (field === 'jpAllocation') return `${val} JP/minggu`;
        if (field === 'isLocalContent') return val ? 'Ya (Muatan Lokal)' : 'Bukan';
        if (field === 'requirement') {
          return formatSubjectRequirementLabel(val as SubjectRequirement);
        }
        return String(val).trim() || '—';
      };
      diffs.push({
        field,
        label: STRUCTURE_FIELD_LABELS[field],
        before: fmt(before[field]),
        after: fmt(after[field]),
      });
    }
  }
  return diffs;
}
