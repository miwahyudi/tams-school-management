import type { FieldChangeDiff } from '../../types/institution';
import type {
  EmploymentStatus,
  PtkType,
  TeacherAccountStatus,
  TeacherEducationLevel,
  TeacherFormInput,
  TeacherGender,
  TeacherProfileRecord,
  TeacherValidationErrors,
} from '../../types/teacher';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s()]{8,20}$/;
const NIP_REGEX = /^\d{18}$/;
const NUPTK_REGEX = /^\d{16}$/;

export function formatEmploymentStatusLabel(status: EmploymentStatus): string {
  switch (status) {
    case 'PNS':
      return 'PNS';
    case 'PPPK':
      return 'PPPK';
    case 'GTY':
      return 'GTY (Tetap Yayasan)';
    case 'GTT_HONORER':
      return 'GTT / Honorer';
  }
}

export function formatPtkTypeLabel(type: PtkType): string {
  switch (type) {
    case 'GURU_KELAS':
      return 'Guru Kelas';
    case 'GURU_MAPEL':
      return 'Guru Mata Pelajaran';
    case 'GURU_BK':
      return 'Guru BK';
    case 'KEPALA_SEKOLAH':
      return 'Kepala Sekolah';
    case 'TENAGA_KEPENDIDIKAN':
      return 'Tenaga Kependidikan';
  }
}

export function formatEducationLevelLabel(level: TeacherEducationLevel): string {
  switch (level) {
    case 'SMA_SEDERAJAT':
      return 'SMA / Sederajat';
    case 'D3':
      return 'Diploma III (D3)';
    case 'D4_S1':
      return 'Sarjana (S1 / D4)';
    case 'S2':
      return 'Magister (S2)';
    case 'S3':
      return 'Doktor (S3)';
  }
}

export function formatGenderLabel(gender: TeacherGender): string {
  return gender === 'L' ? 'Laki-laki' : 'Perempuan';
}

export function formatTeacherStatusLabel(status: TeacherAccountStatus): string {
  return status === 'AKTIF' ? 'Aktif' : 'Nonaktif';
}

export const TEACHER_FIELD_LABELS: Record<keyof TeacherFormInput, string> = {
  fullName: 'Nama Lengkap',
  nip: 'NIP',
  nuptk: 'NUPTK',
  gender: 'Jenis Kelamin',
  birthPlace: 'Tempat Lahir',
  birthDate: 'Tanggal Lahir',
  address: 'Alamat',
  phone: 'Nomor Telepon',
  email: 'Email',
  employmentStatus: 'Status Kepegawaian',
  ptkType: 'Jenis PTK',
  positionTitle: 'Jabatan',
  lastEducation: 'Pendidikan Terakhir',
  studyField: 'Bidang Studi',
  startDate: 'Tanggal Mulai Bertugas',
  status: 'Status Keaktifan',
};

export function normalizeTeacherInput(input: TeacherFormInput): TeacherFormInput {
  return {
    fullName: input.fullName.trim(),
    nip: input.nip.trim(),
    nuptk: input.nuptk.trim(),
    gender: input.gender,
    birthPlace: input.birthPlace.trim(),
    birthDate: input.birthDate.trim(),
    address: input.address.trim(),
    phone: input.phone.trim(),
    email: input.email.trim(),
    employmentStatus: input.employmentStatus,
    ptkType: input.ptkType,
    positionTitle: input.positionTitle.trim(),
    lastEducation: input.lastEducation,
    studyField: input.studyField.trim(),
    startDate: input.startDate.trim(),
    status: input.status,
  };
}

export function validateTeacherInput(
  rawInput: TeacherFormInput,
  existingTeachers: TeacherProfileRecord[],
  editingTeacherId?: string
): TeacherValidationErrors {
  const input = normalizeTeacherInput(rawInput);
  const errors: TeacherValidationErrors = {};
  const peers = existingTeachers.filter((item) => item.id !== editingTeacherId);

  if (!input.fullName) {
    errors.fullName = 'Nama lengkap wajib diisi.';
  }

  if (input.nip) {
    if (!NIP_REGEX.test(input.nip)) {
      errors.nip = 'NIP bersifat opsional, namun jika diisi harus tepat 18 digit angka.';
    } else if (peers.some((t) => t.nip && t.nip === input.nip)) {
      errors.nip = `NIP ${input.nip} sudah terdaftar pada data guru lain.`;
    }
  }

  if (input.nuptk) {
    if (!NUPTK_REGEX.test(input.nuptk)) {
      errors.nuptk = 'NUPTK bersifat opsional, namun jika diisi harus tepat 16 digit angka.';
    } else if (peers.some((t) => t.nuptk && t.nuptk === input.nuptk)) {
      errors.nuptk = `NUPTK ${input.nuptk} sudah terdaftar pada data guru lain.`;
    }
  }

  if (!input.gender) {
    errors.gender = 'Jenis kelamin wajib dipilih.';
  }
  if (!input.birthPlace) {
    errors.birthPlace = 'Tempat lahir wajib diisi.';
  }
  if (!input.birthDate) {
    errors.birthDate = 'Tanggal lahir wajib diisi.';
  }
  if (!input.address) {
    errors.address = 'Alamat lengkap wajib diisi.';
  }

  if (!input.phone) {
    errors.phone = 'Nomor telepon wajib diisi.';
  } else {
    const digits = input.phone.replace(/\D/g, '').length;
    if (!PHONE_REGEX.test(input.phone) || digits < 8 || digits > 15) {
      errors.phone = 'Nomor telepon harus berisi 8–15 digit yang valid.';
    }
  }

  if (!input.email) {
    errors.email = 'Email wajib diisi.';
  } else if (!EMAIL_REGEX.test(input.email)) {
    errors.email = 'Format email tidak valid.';
  } else if (
    peers.some((t) => t.email.toLowerCase() === input.email.toLowerCase())
  ) {
    errors.email = `Email ${input.email} sudah digunakan oleh guru lain.`;
  }

  if (!input.employmentStatus) {
    errors.employmentStatus = 'Status kepegawaian wajib dipilih.';
  }
  if (!input.ptkType) {
    errors.ptkType = 'Jenis PTK wajib dipilih.';
  }
  if (!input.positionTitle) {
    errors.positionTitle = 'Jabatan wajib diisi.';
  }
  if (!input.lastEducation) {
    errors.lastEducation = 'Pendidikan terakhir wajib dipilih.';
  }
  if (!input.studyField) {
    errors.studyField = 'Bidang studi wajib diisi.';
  }
  if (!input.startDate) {
    errors.startDate = 'Tanggal mulai bertugas wajib diisi.';
  } else if (input.birthDate && input.startDate <= input.birthDate) {
    errors.startDate = 'Tanggal mulai bertugas harus setelah tanggal lahir.';
  }

  return errors;
}

export function hasTeacherErrors(errors: TeacherValidationErrors): boolean {
  return Object.values(errors).some(Boolean);
}

function toReadableRecord(
  input: TeacherFormInput
): Record<keyof TeacherFormInput, string> {
  const normalized = normalizeTeacherInput(input);
  return {
    fullName: normalized.fullName,
    nip: normalized.nip || '—',
    nuptk: normalized.nuptk || '—',
    gender: formatGenderLabel(normalized.gender),
    birthPlace: normalized.birthPlace,
    birthDate: normalized.birthDate,
    address: normalized.address,
    phone: normalized.phone,
    email: normalized.email,
    employmentStatus: formatEmploymentStatusLabel(normalized.employmentStatus),
    ptkType: formatPtkTypeLabel(normalized.ptkType),
    positionTitle: normalized.positionTitle,
    lastEducation: formatEducationLevelLabel(normalized.lastEducation),
    studyField: normalized.studyField,
    startDate: normalized.startDate,
    status: formatTeacherStatusLabel(normalized.status),
  };
}

export function computeTeacherDiffs(
  before: TeacherFormInput,
  after: TeacherFormInput
): FieldChangeDiff[] {
  const prev = toReadableRecord(before);
  const next = toReadableRecord(after);
  const diffs: FieldChangeDiff[] = [];

  (Object.keys(TEACHER_FIELD_LABELS) as Array<keyof TeacherFormInput>).forEach(
    (key) => {
      if (prev[key] !== next[key]) {
        diffs.push({
          field: key,
          label: TEACHER_FIELD_LABELS[key],
          before: prev[key],
          after: next[key],
        });
      }
    }
  );

  return diffs;
}

export function buildCreateTeacherPreviewDiffs(
  input: TeacherFormInput
): FieldChangeDiff[] {
  const readable = toReadableRecord(input);
  return (
    Object.keys(TEACHER_FIELD_LABELS) as Array<keyof TeacherFormInput>
  ).map((key) => ({
    field: key,
    label: TEACHER_FIELD_LABELS[key],
    before: '—',
    after: readable[key],
  }));
}
