export function formatNumberID(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

export function formatPercent(numerator: number, denominator: number): string {
  if (denominator <= 0) return '0%';
  return `${Math.round((numerator / denominator) * 100)}%`;
}

/**
 * Ensures NISN / NIP values always retain leading zeroes as string tokens.
 */
export function preserveLeadingZeroCode(code: string): string {
  return String(code ?? '').trim();
}

export function formatStudentStatusLabel(
  status: 'AKTIF' | 'PINDAH_MASUK' | 'PINDAH_KELUAR' | 'LULUS' | 'TIDAK_AKTIF'
): string {
  switch (status) {
    case 'AKTIF':
      return 'Aktif';
    case 'PINDAH_MASUK':
      return 'Pindah Masuk';
    case 'PINDAH_KELUAR':
      return 'Pindah Keluar';
    case 'LULUS':
      return 'Lulus';
    case 'TIDAK_AKTIF':
      return 'Tidak Aktif';
  }
}

export function formatTeacherAssignmentLabel(
  type: 'GURU_KELAS' | 'GURU_MAPEL' | 'WALI_KELAS'
): string {
  switch (type) {
    case 'GURU_KELAS':
      return 'Guru Kelas';
    case 'GURU_MAPEL':
      return 'Guru Mata Pelajaran';
    case 'WALI_KELAS':
      return 'Wali Kelas';
  }
}
