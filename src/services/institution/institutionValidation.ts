import type {
  AcademicYearRecord,
  CreateAcademicYearInput,
  FieldChangeDiff,
  InstitutionProfileDetails,
  PrincipalIdentity,
  ValidationErrors,
} from '../../types/institution';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s()]{8,20}$/;
const NPSN_REGEX = /^\d{8}$/;
const NIP_REGEX = /^\d{18}$/;
const POSTAL_REGEX = /^\d{5}$/;
const ACADEMIC_YEAR_REGEX = /^(\d{4})\/(\d{4})$/;

export function validateNpsn(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'NPSN wajib diisi.';
  if (!NPSN_REGEX.test(trimmed)) {
    return 'NPSN harus terdiri dari tepat 8 digit angka (nol di depan dipertahankan).';
  }
  return null;
}

export function validateNip(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null; // NIP bersifat opsional
  if (!NIP_REGEX.test(trimmed)) {
    return 'NIP opsional, namun jika diisi harus terdiri dari tepat 18 digit angka.';
  }
  return null;
}

export function validateEmail(value: string, fieldLabel: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return `${fieldLabel} wajib diisi.`;
  if (!EMAIL_REGEX.test(trimmed)) {
    return `Format ${fieldLabel.toLowerCase()} tidak valid.`;
  }
  return null;
}

export function validatePhone(value: string, fieldLabel: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return `${fieldLabel} wajib diisi.`;
  const digitCount = trimmed.replace(/\D/g, '').length;
  if (!PHONE_REGEX.test(trimmed) || digitCount < 8 || digitCount > 15) {
    return `${fieldLabel} harus berisi 8–15 digit angka yang valid.`;
  }
  return null;
}

export function validateWebsite(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'Website harus diawali dengan https:// atau http://.';
    }
    return null;
  } catch {
    return 'Format URL website tidak valid (contoh: https://sekolah.sch.id).';
  }
}

export function validatePostalCode(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!POSTAL_REGEX.test(trimmed)) {
    return 'Kode pos harus terdiri dari 5 digit angka.';
  }
  return null;
}

export function validateInstitutionProfile(
  draft: InstitutionProfileDetails
): ValidationErrors<keyof InstitutionProfileDetails> {
  const errors: ValidationErrors<keyof InstitutionProfileDetails> = {};

  if (!draft.name.trim()) errors.name = 'Nama sekolah wajib diisi.';
  const npsnErr = validateNpsn(draft.npsn);
  if (npsnErr) errors.npsn = npsnErr;

  if (!draft.schoolStatus) errors.schoolStatus = 'Status sekolah wajib dipilih.';
  if (!draft.address.trim()) errors.address = 'Alamat sekolah wajib diisi.';
  if (!draft.village.trim()) errors.village = 'Desa/Kelurahan wajib diisi.';
  if (!draft.subDistrict.trim()) errors.subDistrict = 'Kecamatan wajib diisi.';
  if (!draft.regencyCity.trim()) errors.regencyCity = 'Kabupaten/Kota wajib diisi.';
  if (!draft.province.trim()) errors.province = 'Provinsi wajib diisi.';

  const postalErr = validatePostalCode(draft.postalCode);
  if (postalErr) errors.postalCode = postalErr;

  const emailErr = validateEmail(draft.email, 'Email lembaga');
  if (emailErr) errors.email = emailErr;

  const phoneErr = validatePhone(draft.phone, 'Nomor telepon lembaga');
  if (phoneErr) errors.phone = phoneErr;

  const websiteErr = validateWebsite(draft.website);
  if (websiteErr) errors.website = websiteErr;

  return errors;
}

export function validatePrincipalIdentity(
  draft: PrincipalIdentity
): ValidationErrors<keyof PrincipalIdentity> {
  const errors: ValidationErrors<keyof PrincipalIdentity> = {};

  if (!draft.name.trim()) errors.name = 'Nama kepala sekolah wajib diisi.';
  const nipErr = validateNip(draft.nip);
  if (nipErr) errors.nip = nipErr;

  const phoneErr = validatePhone(draft.phone, 'Nomor telepon kepala sekolah');
  if (phoneErr) errors.phone = phoneErr;

  const emailErr = validateEmail(draft.email, 'Email kepala sekolah');
  if (emailErr) errors.email = emailErr;

  return errors;
}

export function validateNewAcademicYear(
  input: CreateAcademicYearInput,
  existing: AcademicYearRecord[]
): ValidationErrors<keyof CreateAcademicYearInput> {
  const errors: ValidationErrors<keyof CreateAcademicYearInput> = {};
  const trimmedYear = input.year.trim();

  if (!trimmedYear) {
    errors.year = 'Tahun ajaran wajib diisi (contoh: 2027/2028).';
  } else {
    const match = ACADEMIC_YEAR_REGEX.exec(trimmedYear);
    if (!match) {
      errors.year = 'Format tahun ajaran harus YYYY/YYYY (contoh: 2027/2028).';
    } else {
      const startYear = Number(match[1]);
      const endYear = Number(match[2]);
      if (endYear !== startYear + 1) {
        errors.year = 'Tahun akhir harus tepat satu tahun setelah tahun awal.';
      } else if (
        existing.some(
          (item) => item.year.toLowerCase() === trimmedYear.toLowerCase()
        )
      ) {
        errors.year = `Tahun ajaran ${trimmedYear} sudah terdaftar.`;
      }
    }
  }

  if (!input.startDate.trim()) {
    errors.startDate = 'Tanggal mulai wajib diisi.';
  }
  if (!input.endDate.trim()) {
    errors.endDate = 'Tanggal selesai wajib diisi.';
  }
  if (input.startDate && input.endDate && input.endDate <= input.startDate) {
    errors.endDate = 'Tanggal selesai harus lebih besar dari tanggal mulai.';
  }

  return errors;
}

export const PROFILE_FIELD_LABELS: Record<
  Exclude<
    keyof InstitutionProfileDetails,
    'id' | 'accountCapacityLimit' | 'registeredAccounts' | 'activeAccounts'
  >,
  string
> = {
  name: 'Nama Sekolah',
  npsn: 'NPSN',
  level: 'Jenjang Pendidikan',
  schoolStatus: 'Status Sekolah',
  address: 'Alamat',
  village: 'Desa/Kelurahan',
  subDistrict: 'Kecamatan',
  regencyCity: 'Kabupaten/Kota',
  province: 'Provinsi',
  postalCode: 'Kode Pos',
  email: 'Email Lembaga',
  phone: 'Nomor Telepon',
  website: 'Website',
};

export const PRINCIPAL_FIELD_LABELS: Record<keyof PrincipalIdentity, string> = {
  name: 'Nama Kepala Sekolah',
  nip: 'NIP',
  phone: 'Nomor Telepon Kepala Sekolah',
  email: 'Email Kepala Sekolah',
};

export function computeFieldDiffs<T extends Record<string, string>>(
  before: T,
  after: T,
  labels: Record<keyof T, string>
): FieldChangeDiff[] {
  const diffs: FieldChangeDiff[] = [];
  (Object.keys(labels) as Array<keyof T>).forEach((key) => {
    const prevVal = (before[key] ?? '').trim();
    const nextVal = (after[key] ?? '').trim();
    if (prevVal !== nextVal) {
      diffs.push({
        field: String(key),
        label: labels[key],
        before: prevVal || '—',
        after: nextVal || '—',
      });
    }
  });
  return diffs;
}

export function hasErrors(errors: ValidationErrors): boolean {
  return Object.values(errors).some(Boolean);
}
