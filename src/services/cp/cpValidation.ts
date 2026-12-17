import type {
  CpEntity,
  CpFormInput,
  CpStatus,
  CpValidationErrors,
} from '../../types/cp';
import type {
  CurriculumEntity,
  CurriculumStructureEntry,
  SubjectEntity,
} from '../../types/curriculum';
import type { InstitutionLevel } from '../../types/domain';
import type { FieldChangeDiff } from '../../types/institution';
import { getPhasesForInstitutionLevel } from '../curriculum/curriculumValidation';

const CP_CODE_REGEX = /^[A-Z0-9._-]{3,32}$/;
const CP_VERSION_REGEX = /^v?\d+(\.\d+){0,2}(-[A-Za-z0-9]+)?$/;

export const CP_FIELD_LABELS: Record<keyof CpFormInput, string> = {
  code: 'Kode CP',
  curriculumId: 'Kurikulum',
  subjectId: 'Mata Pelajaran',
  phase: 'Fase',
  element: 'Elemen',
  description: 'Deskripsi Capaian Pembelajaran',
  version: 'Versi CP',
  status: 'Status CP',
  notes: 'Keterangan',
};

export function formatCpStatusLabel(status: CpStatus): string {
  switch (status) {
    case 'AKTIF':
      return 'Aktif';
    case 'REVISI':
      return 'Revisi';
    case 'NONAKTIF':
      return 'Nonaktif';
  }
}

export function normalizeCpInput(input: CpFormInput): CpFormInput {
  return {
    code: input.code.trim().toUpperCase(),
    curriculumId: input.curriculumId.trim(),
    subjectId: input.subjectId.trim(),
    phase: input.phase.trim(),
    element: input.element.trim(),
    description: input.description.trim(),
    version: input.version.trim(),
    status: input.status,
    notes: input.notes.trim(),
  };
}

export function getAllowedPhasesForCurriculumSubject(params: {
  curriculumId: string;
  subjectId: string;
  structures: CurriculumStructureEntry[];
  lockedLevel: InstitutionLevel;
}): {
  phases: string[];
  source: 'SUBJECT_STRUCTURE' | 'CURRICULUM_STRUCTURE' | 'LEVEL_DEFAULT';
} {
  const levelPhases = getPhasesForInstitutionLevel(params.lockedLevel);
  if (!params.curriculumId) {
    return { phases: levelPhases, source: 'LEVEL_DEFAULT' };
  }

  const curriculumStructures = params.structures.filter(
    (st) => st.curriculumId === params.curriculumId
  );

  if (params.subjectId) {
    const subjectPhases = Array.from(
      new Set(
        curriculumStructures
          .filter((st) => st.subjectId === params.subjectId)
          .map((st) => st.phase)
      )
    ).sort((a, b) => a.localeCompare(b, 'id'));
    if (subjectPhases.length > 0) {
      return { phases: subjectPhases, source: 'SUBJECT_STRUCTURE' };
    }
  }

  const curriculumPhases = Array.from(
    new Set(curriculumStructures.map((st) => st.phase))
  ).sort((a, b) => a.localeCompare(b, 'id'));
  if (curriculumPhases.length > 0) {
    return { phases: curriculumPhases, source: 'CURRICULUM_STRUCTURE' };
  }

  return { phases: levelPhases, source: 'LEVEL_DEFAULT' };
}

export interface CpValidationContext {
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  structures: CurriculumStructureEntry[];
  existingCps: CpEntity[];
  lockedLevel: InstitutionLevel;
  editingId?: string;
}

export function validateCpInput(
  rawInput: CpFormInput,
  context: CpValidationContext
): CpValidationErrors {
  const errors: CpValidationErrors = {};
  const input = normalizeCpInput(rawInput);

  // 1. Kurikulum harus tersedia
  const curriculum = context.curriculums.find(
    (c) => c.id === input.curriculumId
  );
  if (!input.curriculumId || !curriculum) {
    errors.curriculumId = 'Kurikulum wajib dipilih dari daftar CurriculumService.';
  } else if (curriculum.archived) {
    errors.curriculumId = `Kurikulum ${curriculum.code} berstatus arsip historis dan tidak dapat ditambah atau diubah CP-nya.`;
  }

  // 2. Mata pelajaran harus berasal dari CurriculumService (berbasis ID)
  const subject = context.subjects.find((s) => s.id === input.subjectId);
  if (!input.subjectId || !subject) {
    errors.subjectId =
      'Mata pelajaran wajib dipilih dari daftar induk CurriculumService.';
  } else if (subject.archived && !context.editingId) {
    errors.subjectId = `Mata pelajaran ${subject.name} sedang diarsipkan. Pulihkan terlebih dahulu sebelum membuat CP baru.`;
  }

  // 3. Fase harus valid untuk jenjang instalasi dan sesuai struktur kurikulum
  const validLevelPhases = getPhasesForInstitutionLevel(context.lockedLevel);
  if (!input.phase) {
    errors.phase = 'Fase wajib dipilih.';
  } else if (!validLevelPhases.includes(input.phase)) {
    errors.phase = `Fase "${input.phase}" tidak sesuai dengan jenjang instalasi ${context.lockedLevel}.`;
  } else if (curriculum && subject) {
    const allowed = getAllowedPhasesForCurriculumSubject({
      curriculumId: curriculum.id,
      subjectId: subject.id,
      structures: context.structures,
      lockedLevel: context.lockedLevel,
    });
    if (!allowed.phases.includes(input.phase)) {
      if (allowed.source === 'SUBJECT_STRUCTURE') {
        errors.phase = `Mata pelajaran ${subject.name} pada kurikulum ${curriculum.code} hanya dipetakan pada ${allowed.phases.join(', ')} (bukan ${input.phase}).`;
      } else {
        errors.phase = `Fase ${input.phase} belum terdaftar pada struktur kurikulum ${curriculum.code} (${allowed.phases.join(', ')}).`;
      }
    }
  }

  // 4. Versi CP
  if (!input.version) {
    errors.version = 'Versi CP wajib diisi (contoh: v1.0 atau v2.0).';
  } else if (!CP_VERSION_REGEX.test(input.version)) {
    errors.version =
      'Format versi CP tidak valid. Gunakan format seperti v1.0, v2.1, atau 2024.1.';
  }

  // 5. Kode CP & pencegahan duplikasi dalam ruang lingkup (curriculumId + version)
  if (!input.code) {
    errors.code = 'Kode CP wajib diisi.';
  } else if (!CP_CODE_REGEX.test(input.code)) {
    errors.code =
      'Kode CP terdiri dari 3–32 karakter huruf kapital, angka, titik, garis bawah, atau tanda hubung.';
  } else if (input.curriculumId && input.version) {
    const normalizedVersion = input.version.toLowerCase();
    const dup = context.existingCps.find(
      (cp) =>
        cp.id !== context.editingId &&
        cp.curriculumId === input.curriculumId &&
        cp.code.trim().toUpperCase() === input.code &&
        cp.version.trim().toLowerCase() === normalizedVersion
    );
    if (dup) {
      errors.code = dup.archived
        ? `Kode CP ${input.code} (${input.version}) sudah ada pada arsip kurikulum ini.`
        : `Kode CP ${input.code} versi ${input.version} sudah terdaftar pada kurikulum yang sama.`;
    }
  }

  // 6. Elemen wajib diisi
  if (!input.element) {
    errors.element = 'Elemen Capaian Pembelajaran wajib diisi.';
  } else if (input.element.length < 2) {
    errors.element = 'Elemen minimal terdiri dari 2 karakter.';
  }

  // 7. Deskripsi CP wajib diisi
  if (!input.description) {
    errors.description = 'Deskripsi Capaian Pembelajaran wajib diisi.';
  } else if (input.description.length < 15) {
    errors.description =
      'Deskripsi Capaian Pembelajaran minimal 15 karakter agar cukup operasional bagi penyusunan TP.';
  }

  // 8. Status wajib valid
  if (
    input.status !== 'AKTIF' &&
    input.status !== 'REVISI' &&
    input.status !== 'NONAKTIF'
  ) {
    errors.status = 'Status CP wajib dipilih.';
  }

  return errors;
}

export function hasCpValidationErrors(errors: CpValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function suggestNextCpVersion(currentVersion: string): string {
  const trimmed = currentVersion.trim();
  const match = trimmed.match(/^(v?)(\d+)(?:\.(\d+))?(.*)$/i);
  if (!match) return `${trimmed}.1`;
  const prefix = match[1] || 'v';
  const major = Number(match[2]);
  return `${prefix}${major + 1}.0`;
}

export interface CpLabelResolvers {
  resolveCurriculum: (curriculumId: string) => string;
  resolveSubject: (subjectId: string) => string;
}

export function computeCpDiffs(
  before: CpFormInput,
  after: CpFormInput,
  resolvers: CpLabelResolvers
): FieldChangeDiff[] {
  const fields = Object.keys(CP_FIELD_LABELS) as Array<keyof CpFormInput>;
  const diffs: FieldChangeDiff[] = [];

  for (const field of fields) {
    const prev = String(before[field] ?? '').trim();
    const next = String(after[field] ?? '').trim();
    if (prev !== next) {
      const formatValue = (val: string) => {
        if (!val) return '—';
        if (field === 'curriculumId') return resolvers.resolveCurriculum(val);
        if (field === 'subjectId') return resolvers.resolveSubject(val);
        if (field === 'status') return formatCpStatusLabel(val as CpStatus);
        return val;
      };
      diffs.push({
        field,
        label: CP_FIELD_LABELS[field],
        before: formatValue(prev),
        after: formatValue(next),
      });
    }
  }

  return diffs;
}

export function buildCreateCpDiffs(
  input: CpFormInput,
  resolvers: CpLabelResolvers
): FieldChangeDiff[] {
  return [
    { field: 'code', label: 'Kode CP', before: '—', after: input.code },
    {
      field: 'curriculumId',
      label: 'Kurikulum',
      before: '—',
      after: resolvers.resolveCurriculum(input.curriculumId),
    },
    {
      field: 'subjectId',
      label: 'Mata Pelajaran',
      before: '—',
      after: resolvers.resolveSubject(input.subjectId),
    },
    { field: 'phase', label: 'Fase', before: '—', after: input.phase },
    { field: 'element', label: 'Elemen', before: '—', after: input.element },
    { field: 'version', label: 'Versi CP', before: '—', after: input.version },
    {
      field: 'status',
      label: 'Status CP',
      before: '—',
      after: formatCpStatusLabel(input.status),
    },
    {
      field: 'description',
      label: 'Deskripsi Capaian Pembelajaran',
      before: '—',
      after: input.description,
    },
  ];
}
