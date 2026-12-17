import type { FieldChangeDiff } from '../../types/institution';
import type {
  StudentFormInput,
  StudentGender,
  StudentProfileRecord,
  StudentReligion,
  StudentStatus,
  StudentValidationErrors,
} from '../../types/student';
import {
  formatStudentStatusLabel,
  preserveLeadingZeroCode,
} from '../../utils/format';

const NIS_REGEX = /^[A-Za-z0-9.\-/]{4,20}$/;
const NISN_REGEX = /^\d{10}$/;
const POSTAL_CODE_REGEX = /^\d{5}$/;
const YEAR_REGEX = /^\d{4}$/;
const PHONE_ALLOWED_REGEX = /^[\d+\-\s()]{8,20}$/;

const VALID_GENDERS: StudentGender[] = ['L', 'P'];
const VALID_RELIGIONS: StudentReligion[] = [
  'ISLAM',
  'KRISTEN',
  'KATOLIK',
  'HINDU',
  'BUDDHA',
  'KONGHUCU',
  'LAINNYA',
];
const VALID_STATUSES: StudentStatus[] = [
  'AKTIF',
  'PINDAH_MASUK',
  'PINDAH_KELUAR',
  'LULUS',
  'TIDAK_AKTIF',
];

export const STUDENT_FIELD_LABELS: Record<keyof StudentFormInput, string> = {
  nis: 'NIS',
  nisn: 'NISN',
  fullName: 'Nama Lengkap',
  gender: 'Jenis Kelamin',
  birthPlace: 'Tempat Lahir',
  birthDate: 'Tanggal Lahir',
  religion: 'Agama',
  address: 'Alamat Lengkap',
  village: 'Desa / Kelurahan',
  district: 'Kecamatan',
  city: 'Kabupaten / Kota',
  province: 'Provinsi',
  postalCode: 'Kode Pos',
  studentPhone: 'Nomor Telepon Peserta Didik',
  fatherName: 'Nama Ayah',
  fatherOccupation: 'Pekerjaan Ayah',
  fatherPhone: 'Nomor Telepon Ayah',
  motherName: 'Nama Ibu',
  motherOccupation: 'Pekerjaan Ibu',
  motherPhone: 'Nomor Telepon Ibu',
  guardianName: 'Nama Wali',
  guardianPhone: 'Nomor Telepon Wali',
  entryDate: 'Tanggal Masuk',
  entryYear: 'Tahun Masuk',
  previousSchool: 'Asal Sekolah',
  status: 'Status Peserta Didik',
  notes: 'Keterangan Tambahan',
};

export function formatStudentGenderLabel(gender: StudentGender): string {
  return gender === 'L' ? 'Laki-laki' : 'Perempuan';
}

export function formatStudentReligionLabel(religion: StudentReligion): string {
  switch (religion) {
    case 'ISLAM':
      return 'Islam';
    case 'KRISTEN':
      return 'Kristen';
    case 'KATOLIK':
      return 'Katolik';
    case 'HINDU':
      return 'Hindu';
    case 'BUDDHA':
      return 'Buddha';
    case 'KONGHUCU':
      return 'Konghucu';
    case 'LAINNYA':
      return 'Kepercayaan / Lainnya';
  }
}

export function normalizeStudentInput(input: StudentFormInput): StudentFormInput {
  return {
    nis: preserveLeadingZeroCode(input.nis),
    nisn: preserveLeadingZeroCode(input.nisn),
    fullName: input.fullName.trim(),
    gender: input.gender,
    birthPlace: input.birthPlace.trim(),
    birthDate: input.birthDate.trim(),
    religion: input.religion,
    address: input.address.trim(),
    village: input.village.trim(),
    district: input.district.trim(),
    city: input.city.trim(),
    province: input.province.trim(),
    postalCode: preserveLeadingZeroCode(input.postalCode),
    studentPhone: input.studentPhone.trim(),
    fatherName: input.fatherName.trim(),
    fatherOccupation: input.fatherOccupation.trim(),
    fatherPhone: input.fatherPhone.trim(),
    motherName: input.motherName.trim(),
    motherOccupation: input.motherOccupation.trim(),
    motherPhone: input.motherPhone.trim(),
    guardianName: input.guardianName.trim(),
    guardianPhone: input.guardianPhone.trim(),
    entryDate: input.entryDate.trim(),
    entryYear: preserveLeadingZeroCode(input.entryYear),
    previousSchool: input.previousSchool.trim(),
    status: input.status,
    notes: input.notes.trim(),
  };
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

function isValidPhone(phone: string): boolean {
  if (!PHONE_ALLOWED_REGEX.test(phone)) return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15;
}

export function validateStudentInput(
  rawInput: StudentFormInput,
  existingStudents: StudentProfileRecord[],
  editingStudentId?: string
): StudentValidationErrors {
  const input = normalizeStudentInput(rawInput);
  const errors: StudentValidationErrors = {};
  const otherStudents = existingStudents.filter(
    (item) => item.id !== editingStudentId
  );

  // 1. Identitas Peserta Didik
  if (!input.nis) {
    errors.nis = 'NIS wajib diisi.';
  } else if (!NIS_REGEX.test(input.nis)) {
    errors.nis =
      'NIS harus terdiri dari 4–20 karakter huruf/angka tanpa spasi.';
  } else {
    const duplicateNis = otherStudents.find(
      (item) =>
        preserveLeadingZeroCode(item.nis).toLowerCase() ===
        input.nis.toLowerCase()
    );
    if (duplicateNis) {
      errors.nis = duplicateNis.archived
        ? `NIS ${input.nis} sudah terdaftar pada data arsip (${duplicateNis.fullName}).`
        : `NIS ${input.nis} sudah digunakan oleh ${duplicateNis.fullName}.`;
    }
  }

  if (input.nisn) {
    if (!NISN_REGEX.test(input.nisn)) {
      errors.nisn =
        'NISN wajib terdiri dari tepat 10 digit angka (nol di depan dipertahankan).';
    } else {
      const duplicateNisn = otherStudents.find(
        (item) =>
          item.nisn && preserveLeadingZeroCode(item.nisn) === input.nisn
      );
      if (duplicateNisn) {
        errors.nisn = duplicateNisn.archived
          ? `NISN ${input.nisn} sudah terdaftar pada data arsip (${duplicateNisn.fullName}).`
          : `NISN ${input.nisn} sudah digunakan oleh ${duplicateNisn.fullName}.`;
      }
    }
  }

  if (!input.fullName) {
    errors.fullName = 'Nama lengkap peserta didik wajib diisi.';
  } else if (input.fullName.length < 3) {
    errors.fullName = 'Nama lengkap minimal 3 karakter.';
  }

  if (!VALID_GENDERS.includes(input.gender)) {
    errors.gender = 'Jenis kelamin wajib dipilih.';
  }

  if (!input.birthPlace) {
    errors.birthPlace = 'Tempat lahir wajib diisi.';
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  if (!input.birthDate) {
    errors.birthDate = 'Tanggal lahir wajib diisi.';
  } else if (!isValidIsoDate(input.birthDate)) {
    errors.birthDate = 'Format tanggal lahir tidak valid.';
  } else if (input.birthDate > todayIso) {
    errors.birthDate = 'Tanggal lahir tidak boleh melebihi tanggal hari ini.';
  }

  if (!VALID_RELIGIONS.includes(input.religion)) {
    errors.religion = 'Agama wajib dipilih.';
  }

  if (!input.address) {
    errors.address = 'Alamat lengkap wajib diisi.';
  }
  if (!input.village) {
    errors.village = 'Desa / Kelurahan wajib diisi.';
  }
  if (!input.district) {
    errors.district = 'Kecamatan wajib diisi.';
  }
  if (!input.city) {
    errors.city = 'Kabupaten / Kota wajib diisi.';
  }
  if (!input.province) {
    errors.province = 'Provinsi wajib diisi.';
  }

  if (!input.postalCode) {
    errors.postalCode = 'Kode pos wajib diisi.';
  } else if (!POSTAL_CODE_REGEX.test(input.postalCode)) {
    errors.postalCode = 'Kode pos harus terdiri dari tepat 5 digit angka.';
  }

  if (input.studentPhone && !isValidPhone(input.studentPhone)) {
    errors.studentPhone =
      'Nomor telepon peserta didik harus berisi 9–15 digit angka yang valid.';
  }

  // 2. Data Orang Tua / Wali
  if (!input.fatherName) {
    errors.fatherName = 'Nama ayah wajib diisi.';
  } else if (input.fatherName.length < 2) {
    errors.fatherName = 'Nama ayah minimal 2 karakter.';
  }

  if (!input.fatherOccupation) {
    errors.fatherOccupation = 'Pekerjaan ayah wajib diisi.';
  }

  if (!input.fatherPhone) {
    errors.fatherPhone = 'Nomor telepon ayah wajib diisi.';
  } else if (!isValidPhone(input.fatherPhone)) {
    errors.fatherPhone =
      'Nomor telepon ayah harus berisi 9–15 digit angka yang valid.';
  }

  if (!input.motherName) {
    errors.motherName = 'Nama ibu wajib diisi.';
  } else if (input.motherName.length < 2) {
    errors.motherName = 'Nama ibu minimal 2 karakter.';
  }

  if (!input.motherOccupation) {
    errors.motherOccupation = 'Pekerjaan ibu wajib diisi.';
  }

  if (!input.motherPhone) {
    errors.motherPhone = 'Nomor telepon ibu wajib diisi.';
  } else if (!isValidPhone(input.motherPhone)) {
    errors.motherPhone =
      'Nomor telepon ibu harus berisi 9–15 digit angka yang valid.';
  }

  if (input.guardianPhone) {
    if (!isValidPhone(input.guardianPhone)) {
      errors.guardianPhone =
        'Nomor telepon wali harus berisi 9–15 digit angka yang valid.';
    }
    if (!input.guardianName) {
      errors.guardianName =
        'Nama wali wajib diisi jika nomor telepon wali dicantumkan.';
    }
  }

  if (input.guardianName && input.guardianName.length < 2) {
    errors.guardianName = 'Nama wali minimal 2 karakter.';
  }

  // 3. Data Administrasi Pendidikan
  const maxAllowedYear = new Date().getFullYear() + 1;
  if (!input.entryDate) {
    errors.entryDate = 'Tanggal masuk wajib diisi.';
  } else if (!isValidIsoDate(input.entryDate)) {
    errors.entryDate = 'Format tanggal masuk tidak valid.';
  } else {
    const entryYearFromDate = Number(input.entryDate.slice(0, 4));
    if (entryYearFromDate > maxAllowedYear) {
      errors.entryDate = `Tanggal masuk tidak boleh melebihi tahun ${maxAllowedYear}.`;
    } else if (
      input.birthDate &&
      isValidIsoDate(input.birthDate) &&
      input.entryDate <= input.birthDate
    ) {
      errors.entryDate = 'Tanggal masuk harus lebih baru dari tanggal lahir.';
    } else if (input.birthDate && isValidIsoDate(input.birthDate)) {
      const birthMs = Date.parse(`${input.birthDate}T00:00:00Z`);
      const entryMs = Date.parse(`${input.entryDate}T00:00:00Z`);
      const approxAgeYears = (entryMs - birthMs) / (1000 * 60 * 60 * 24 * 365.25);
      if (approxAgeYears < 3) {
        errors.entryDate =
          'Usia peserta didik pada tanggal masuk minimal 3 tahun.';
      }
    }
  }

  if (!input.entryYear) {
    errors.entryYear = 'Tahun masuk wajib diisi.';
  } else if (!YEAR_REGEX.test(input.entryYear)) {
    errors.entryYear = 'Tahun masuk wajib berupa 4 digit tahun (contoh: 2026).';
  } else {
    const yearNum = Number(input.entryYear);
    if (yearNum < 2000 || yearNum > maxAllowedYear) {
      errors.entryYear = `Tahun masuk harus berada di rentang 2000–${maxAllowedYear}.`;
    } else if (
      input.entryDate &&
      isValidIsoDate(input.entryDate) &&
      input.entryDate.slice(0, 4) !== input.entryYear
    ) {
      errors.entryYear = `Tahun masuk (${input.entryYear}) harus sesuai dengan tahun pada tanggal masuk (${input.entryDate.slice(0, 4)}).`;
    }
  }

  if (!input.previousSchool) {
    errors.previousSchool = 'Asal sekolah wajib diisi.';
  } else if (input.previousSchool.length < 2) {
    errors.previousSchool = 'Asal sekolah minimal 2 karakter.';
  }

  if (!VALID_STATUSES.includes(input.status)) {
    errors.status = 'Status peserta didik wajib dipilih.';
  }

  return errors;
}

export function hasStudentErrors(errors: StudentValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}

function formatFieldDisplayValue(
  field: keyof StudentFormInput,
  value: string
): string {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return '—';
  switch (field) {
    case 'gender':
      return formatStudentGenderLabel(trimmed as StudentGender);
    case 'religion':
      return formatStudentReligionLabel(trimmed as StudentReligion);
    case 'status':
      return formatStudentStatusLabel(trimmed as StudentStatus);
    default:
      return trimmed;
  }
}

export function computeStudentDiffs(
  before: StudentFormInput,
  afterRaw: StudentFormInput
): FieldChangeDiff[] {
  const after = normalizeStudentInput(afterRaw);
  const fields = Object.keys(STUDENT_FIELD_LABELS) as Array<
    keyof StudentFormInput
  >;
  const diffs: FieldChangeDiff[] = [];

  for (const field of fields) {
    const prevVal = preserveLeadingZeroCode(before[field]);
    const nextVal = preserveLeadingZeroCode(after[field]);
    if (prevVal !== nextVal) {
      diffs.push({
        field,
        label: STUDENT_FIELD_LABELS[field],
        before: formatFieldDisplayValue(field, prevVal),
        after: formatFieldDisplayValue(field, nextVal),
      });
    }
  }

  return diffs;
}

export function buildCreateStudentPreviewDiffs(
  rawInput: StudentFormInput
): FieldChangeDiff[] {
  const input = normalizeStudentInput(rawInput);
  const keyFields: Array<keyof StudentFormInput> = [
    'nis',
    'nisn',
    'fullName',
    'gender',
    'birthPlace',
    'birthDate',
    'religion',
    'address',
    'fatherName',
    'motherName',
    'entryDate',
    'entryYear',
    'previousSchool',
    'status',
  ];

  const diffs = keyFields.map((field) => ({
    field,
    label: STUDENT_FIELD_LABELS[field],
    before: '—',
    after: formatFieldDisplayValue(field, input[field]),
  }));

  if (input.guardianName) {
    diffs.push({
      field: 'guardianName',
      label: STUDENT_FIELD_LABELS.guardianName,
      before: '—',
      after: `${input.guardianName}${input.guardianPhone ? ` (${input.guardianPhone})` : ''}`,
    });
  }

  return diffs;
}
