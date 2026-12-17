import type { FieldChangeDiff } from '../../types/institution';
import type {
  TpEntity,
  TpFormInput,
  TpGenerationSource,
  TpLifecycleStatus,
  TpValidationErrors,
} from '../../types/tp';
import { cpService } from '../cp/cpService';
import {
  computeJaccardSimilarity,
  formatComplexityLabel,
} from './tpGeneratorEngine';

const TP_CODE_REGEX = /^[A-Z0-9._-]{3,36}$/;

export const TP_FIELD_LABELS: Record<keyof TpFormInput, string> = {
  code: 'Kode TP',
  title: 'Judul TP',
  formulation: 'Rumusan TP',
  targetCompetency: 'Kompetensi Target',
  materialScope: 'Lingkup Materi',
  achievementIndicator: 'Indikator Ketercapaian',
  complexity: 'Tingkat Kompleksitas',
  bloomLevel: 'Referensi Bloom',
  soloLevel: 'Referensi SOLO',
  suggestedOrder: 'Urutan Disarankan',
  cpId: 'CP Induk',
  cpVersion: 'Versi CP Rujukan',
  curriculumId: 'Kurikulum',
  subjectId: 'Mata Pelajaran',
  phase: 'Fase',
  element: 'Elemen',
  source: 'Sumber TP',
  status: 'Status TP',
  notes: 'Catatan',
  unidentifiedParts: 'Bagian Belum Teridentifikasi',
};

export function formatTpStatusLabel(status: TpLifecycleStatus): string {
  switch (status) {
    case 'DRAFT_GENERATED':
      return 'Draf Otomatis';
    case 'NEEDS_REVIEW':
      return 'Perlu Tinjauan';
    case 'APPROVED':
      return 'Disetujui';
    case 'REVISED':
      return 'Revisi';
    case 'ARCHIVED':
      return 'Arsip';
  }
}

export function formatTpSourceLabel(source: TpGenerationSource): string {
  switch (source) {
    case 'RULE_GENERATED':
      return 'Rule-Based KB';
    case 'MANUAL':
      return 'Manual Guru';
    case 'DUPLICATED':
      return 'Duplikasi Draf';
  }
}

export function normalizeTpInput(input: TpFormInput): TpFormInput {
  return {
    ...input,
    code: input.code.trim().toUpperCase(),
    title: input.title.trim(),
    formulation: input.formulation.trim(),
    targetCompetency: input.targetCompetency.trim(),
    materialScope: input.materialScope.trim(),
    achievementIndicator: input.achievementIndicator.trim(),
    suggestedOrder: Number(input.suggestedOrder) || 1,
    notes: input.notes.trim(),
  };
}

export function validateTpInput(
  rawInput: TpFormInput,
  existingTps: TpEntity[],
  editingId?: string
): TpValidationErrors {
  const errors: TpValidationErrors = {};
  const input = normalizeTpInput(rawInput);
  const others = existingTps.filter((t) => t.id !== editingId);

  if (!input.code) {
    errors.code = 'Kode TP wajib diisi.';
  } else if (!TP_CODE_REGEX.test(input.code)) {
    errors.code =
      'Kode TP terdiri dari 3–36 karakter huruf kapital, angka, titik, atau tanda hubung.';
  } else {
    const dupCode = others.find(
      (t) =>
        t.curriculumId === input.curriculumId &&
        t.code.trim().toUpperCase() === input.code
    );
    if (dupCode) {
      errors.code = `Kode TP ${input.code} sudah terdaftar pada kurikulum ini.`;
    }
  }

  const cpRef = cpService.getCpReferenceById(input.cpId);
  if (!input.cpId || !cpRef) {
    errors.cpId = 'CP Induk wajib dipilih dari CpService.';
  }

  if (!input.title || input.title.length < 3) {
    errors.title = 'Judul TP wajib diisi minimal 3 karakter.';
  }

  if (!input.formulation || input.formulation.length < 15) {
    errors.formulation =
      'Rumusan Tujuan Pembelajaran wajib diisi minimal 15 karakter.';
  } else {
    const redundant = others.find(
      (t) =>
        !t.archived &&
        t.cpId === input.cpId &&
        computeJaccardSimilarity(t.formulation, input.formulation) > 0.85
    );
    if (redundant) {
      errors.formulation = `Rumusan TP terdeteksi duplikat/sangat mirip dengan ${redundant.code} pada CP yang sama.`;
    }
  }

  if (!input.targetCompetency || input.targetCompetency.length < 3) {
    errors.targetCompetency = 'Kompetensi target wajib diisi.';
  }

  if (!input.materialScope || input.materialScope.length < 3) {
    errors.materialScope = 'Lingkup materi wajib diisi.';
  }

  if (!input.achievementIndicator || input.achievementIndicator.length < 10) {
    errors.achievementIndicator =
      'Indikator ketercapaian wajib diisi minimal 10 karakter.';
  }

  if (
    !Number.isInteger(input.suggestedOrder) ||
    input.suggestedOrder < 1 ||
    input.suggestedOrder > 99
  ) {
    errors.suggestedOrder = 'Urutan disarankan harus berupa bilangan bulat 1–99.';
  }

  return errors;
}

export function hasTpValidationErrors(errors: TpValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function computeTpDiffs(
  before: TpFormInput,
  after: TpFormInput
): FieldChangeDiff[] {
  const trackedFields: Array<keyof TpFormInput> = [
    'code',
    'title',
    'formulation',
    'targetCompetency',
    'materialScope',
    'achievementIndicator',
    'complexity',
    'suggestedOrder',
    'status',
    'notes',
  ];
  const diffs: FieldChangeDiff[] = [];

  for (const field of trackedFields) {
    const prev = String(before[field] ?? '').trim();
    const next = String(after[field] ?? '').trim();
    if (prev !== next) {
      const fmt = (val: string) => {
        if (!val) return '—';
        if (field === 'status') {
          return formatTpStatusLabel(val as TpLifecycleStatus);
        }
        if (field === 'complexity') {
          return formatComplexityLabel(
            val as TpFormInput['complexity']
          );
        }
        return val;
      };
      diffs.push({
        field,
        label: TP_FIELD_LABELS[field],
        before: fmt(prev),
        after: fmt(next),
      });
    }
  }

  return diffs;
}

export function buildCreateTpDiffs(input: TpFormInput): FieldChangeDiff[] {
  return [
    { field: 'code', label: 'Kode TP', before: '—', after: input.code },
    { field: 'title', label: 'Judul TP', before: '—', after: input.title },
    {
      field: 'formulation',
      label: 'Rumusan TP',
      before: '—',
      after: input.formulation,
    },
    {
      field: 'materialScope',
      label: 'Lingkup Materi',
      before: '—',
      after: input.materialScope,
    },
    {
      field: 'status',
      label: 'Status TP',
      before: '—',
      after: formatTpStatusLabel(input.status),
    },
  ];
}
