import type { CurriculumModuleState } from '../../types/curriculum';

export const CURRICULUM_STORAGE_KEY = 'tams_sprint5_curriculum_state_v1';

export interface CurriculumRepository {
  load(): CurriculumModuleState;
  save(state: CurriculumModuleState): void;
  reset(): CurriculumModuleState;
}

export function createSeedCurriculumState(): CurriculumModuleState {
  return {
    curriculums: [
      {
        id: 'cur-km-2024',
        code: 'KM-2024-SD',
        name: 'Kurikulum Merdeka SD (Revisi 2024)',
        educationLevel: 'SD',
        effectiveYear: '2026/2027',
        effectiveStartDate: '2024-07-15',
        effectiveEndDate: '',
        status: 'AKTIF',
        description:
          'Kurikulum nasional berpedoman pada Permendikbudristek No. 12 Tahun 2024 untuk jenjang SD dengan pembagian Fase A, Fase B, dan Fase C.',
        archived: false,
        archivedAt: null,
        createdAt: '15 Jul 2024 · 08:00',
        updatedAt: '13 Jul 2026 · 08:00',
      },
      {
        id: 'cur-km-2022',
        code: 'KM-2022-SD',
        name: 'Kurikulum Merdeka SD (Implementasi Awal)',
        educationLevel: 'SD',
        effectiveYear: '2024/2025',
        effectiveStartDate: '2022-07-18',
        effectiveEndDate: '2024-06-21',
        status: 'NONAKTIF',
        description:
          'Versi implementasi awal Kurikulum Merdeka sebelum penyesuaian alokasi JP Bahasa Inggris dan struktur Fase A–C.',
        archived: false,
        archivedAt: null,
        createdAt: '18 Jul 2022 · 08:00',
        updatedAt: '21 Jun 2024 · 14:00',
      },
      {
        id: 'cur-k13-2018',
        code: 'K13-2018-SD',
        name: 'Kurikulum 2013 SD (Revisi 2018 — Historis)',
        educationLevel: 'SD',
        effectiveYear: '2024/2025',
        effectiveStartDate: '2018-07-16',
        effectiveEndDate: '2023-06-23',
        status: 'NONAKTIF',
        description:
          'Arsip struktur Kurikulum 2013 yang dipertahankan untuk ketertelusuran riwayat pembelajaran angkatan terdahulu.',
        archived: true,
        archivedAt: '23 Jun 2023 · 15:00',
        createdAt: '16 Jul 2018 · 08:00',
        updatedAt: '23 Jun 2023 · 15:00',
      },
    ],
    subjects: [
      {
        id: 'sub-pai',
        code: 'PAI',
        name: 'Pendidikan Agama dan Budi Pekerti',
        subjectGroup: 'UMUM',
        defaultJpAllocation: 3,
        requirement: 'WAJIB',
        description:
          'Pembentukan keimanan, akhlak mulia, dan karakter religius peserta didik.',
        archived: false,
        archivedAt: null,
        createdAt: '15 Jul 2024 · 08:05',
        updatedAt: '15 Jul 2024 · 08:05',
      },
      {
        id: 'sub-pp',
        code: 'PP',
        name: 'Pendidikan Pancasila',
        subjectGroup: 'UMUM',
        defaultJpAllocation: 4,
        requirement: 'WAJIB',
        description:
          'Penguatan nilai Pancasila, kewarganegaraan, dan kebhinekaan.',
        archived: false,
        archivedAt: null,
        createdAt: '15 Jul 2024 · 08:06',
        updatedAt: '15 Jul 2024 · 08:06',
      },
      {
        id: 'sub-bind',
        code: 'BIND',
        name: 'Bahasa Indonesia',
        subjectGroup: 'UMUM',
        defaultJpAllocation: 6,
        requirement: 'WAJIB',
        description:
          'Pengembangan literasi membaca, menulis, menyimak, dan berkomunikasi.',
        archived: false,
        archivedAt: null,
        createdAt: '15 Jul 2024 · 08:07',
        updatedAt: '15 Jul 2024 · 08:07',
      },
      {
        id: 'sub-mtk',
        code: 'MTK',
        name: 'Matematika',
        subjectGroup: 'UMUM',
        defaultJpAllocation: 5,
        requirement: 'WAJIB',
        description:
          'Penguasaan numerasi, penalaran logis, dan pemecahan masalah matematis.',
        archived: false,
        archivedAt: null,
        createdAt: '15 Jul 2024 · 08:08',
        updatedAt: '15 Jul 2024 · 08:08',
      },
      {
        id: 'sub-ipas',
        code: 'IPAS',
        name: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
        subjectGroup: 'UMUM',
        defaultJpAllocation: 5,
        requirement: 'WAJIB',
        description:
          'Kajian terpadu fenomena alam, lingkungan, dan kehidupan sosial (mulai Fase B).',
        archived: false,
        archivedAt: null,
        createdAt: '15 Jul 2024 · 08:09',
        updatedAt: '15 Jul 2024 · 08:09',
      },
      {
        id: 'sub-pjok',
        code: 'PJOK',
        name: 'Pendidikan Jasmani, Olahraga, dan Kesehatan',
        subjectGroup: 'UMUM',
        defaultJpAllocation: 3,
        requirement: 'WAJIB',
        description:
          'Pengembangan kebugaran jasmani, keterampilan gerak, dan pola hidup sehat.',
        archived: false,
        archivedAt: null,
        createdAt: '15 Jul 2024 · 08:10',
        updatedAt: '15 Jul 2024 · 08:10',
      },
      {
        id: 'sub-bing',
        code: 'BING',
        name: 'Bahasa Inggris',
        subjectGroup: 'PILIHAN',
        defaultJpAllocation: 2,
        requirement: 'PILIHAN',
        description:
          'Pengenalan komunikasi bahasa Inggris dasar sesuai kesiapan satuan pendidikan.',
        archived: false,
        archivedAt: null,
        createdAt: '15 Jul 2024 · 08:11',
        updatedAt: '15 Jul 2024 · 08:11',
      },
      {
        id: 'sub-mulok',
        code: 'MLK-BD',
        name: 'Bahasa dan Budaya Daerah',
        subjectGroup: 'MUATAN_LOKAL',
        defaultJpAllocation: 2,
        requirement: 'WAJIB',
        description:
          'Pelestarian bahasa daerah, aksara, dan kearifan lokal sesuai ketetapan pemerintah daerah.',
        archived: false,
        archivedAt: null,
        createdAt: '15 Jul 2024 · 08:12',
        updatedAt: '15 Jul 2024 · 08:12',
      },
    ],
    structures: [
      // Active Curriculum KM-2024-SD: Fase A (Kelas I)
      {
        id: 'str-km24-1-bind',
        curriculumId: 'cur-km-2024',
        phase: 'Fase A',
        gradeLevel: 'Kelas I',
        subjectId: 'sub-bind',
        subjectGroup: 'UMUM',
        jpAllocation: 6,
        isLocalContent: false,
        requirement: 'WAJIB',
        notes: 'Fokus literasi dasar membaca dan menulis permulaan.',
        createdAt: '15 Jul 2024 · 08:20',
        updatedAt: '15 Jul 2024 · 08:20',
      },
      {
        id: 'str-km24-1-mtk',
        curriculumId: 'cur-km-2024',
        phase: 'Fase A',
        gradeLevel: 'Kelas I',
        subjectId: 'sub-mtk',
        subjectGroup: 'UMUM',
        jpAllocation: 4,
        isLocalContent: false,
        requirement: 'WAJIB',
        notes: 'Pengenalan bilangan cacah dan geometri sederhana.',
        createdAt: '15 Jul 2024 · 08:21',
        updatedAt: '15 Jul 2024 · 08:21',
      },
      {
        id: 'str-km24-1-pai',
        curriculumId: 'cur-km-2024',
        phase: 'Fase A',
        gradeLevel: 'Kelas I',
        subjectId: 'sub-pai',
        subjectGroup: 'UMUM',
        jpAllocation: 3,
        isLocalContent: false,
        requirement: 'WAJIB',
        notes: '',
        createdAt: '15 Jul 2024 · 08:22',
        updatedAt: '15 Jul 2024 · 08:22',
      },
      // Active Curriculum KM-2024-SD: Fase B (Kelas III & IV)
      {
        id: 'str-km24-3-bind',
        curriculumId: 'cur-km-2024',
        phase: 'Fase B',
        gradeLevel: 'Kelas III',
        subjectId: 'sub-bind',
        subjectGroup: 'UMUM',
        jpAllocation: 6,
        isLocalContent: false,
        requirement: 'WAJIB',
        notes: '',
        createdAt: '15 Jul 2024 · 08:25',
        updatedAt: '15 Jul 2024 · 08:25',
      },
      {
        id: 'str-km24-3-mtk',
        curriculumId: 'cur-km-2024',
        phase: 'Fase B',
        gradeLevel: 'Kelas III',
        subjectId: 'sub-mtk',
        subjectGroup: 'UMUM',
        jpAllocation: 5,
        isLocalContent: false,
        requirement: 'WAJIB',
        notes: '',
        createdAt: '15 Jul 2024 · 08:26',
        updatedAt: '15 Jul 2024 · 08:26',
      },
      {
        id: 'str-km24-3-ipas',
        curriculumId: 'cur-km-2024',
        phase: 'Fase B',
        gradeLevel: 'Kelas III',
        subjectId: 'sub-ipas',
        subjectGroup: 'UMUM',
        jpAllocation: 5,
        isLocalContent: false,
        requirement: 'WAJIB',
        notes: 'Mulai diajarkan pada Kelas III (Fase B).',
        createdAt: '15 Jul 2024 · 08:27',
        updatedAt: '15 Jul 2024 · 08:27',
      },
      {
        id: 'str-km24-3-mulok',
        curriculumId: 'cur-km-2024',
        phase: 'Fase B',
        gradeLevel: 'Kelas III',
        subjectId: 'sub-mulok',
        subjectGroup: 'MUATAN_LOKAL',
        jpAllocation: 2,
        isLocalContent: true,
        requirement: 'WAJIB',
        notes: 'Muatan lokal daerah wajib 2 JP per minggu.',
        createdAt: '15 Jul 2024 · 08:28',
        updatedAt: '15 Jul 2024 · 08:28',
      },
      {
        id: 'str-km24-4-ipas',
        curriculumId: 'cur-km-2024',
        phase: 'Fase B',
        gradeLevel: 'Kelas IV',
        subjectId: 'sub-ipas',
        subjectGroup: 'UMUM',
        jpAllocation: 5,
        isLocalContent: false,
        requirement: 'WAJIB',
        notes: '',
        createdAt: '15 Jul 2024 · 08:30',
        updatedAt: '15 Jul 2024 · 08:30',
      },
      {
        id: 'str-km24-4-bing',
        curriculumId: 'cur-km-2024',
        phase: 'Fase B',
        gradeLevel: 'Kelas IV',
        subjectId: 'sub-bing',
        subjectGroup: 'PILIHAN',
        jpAllocation: 2,
        isLocalContent: false,
        requirement: 'PILIHAN',
        notes: 'Mata pelajaran pilihan sekolah untuk Fase B.',
        createdAt: '15 Jul 2024 · 08:31',
        updatedAt: '15 Jul 2024 · 08:31',
      },
      // Active Curriculum KM-2024-SD: Fase C (Kelas V)
      {
        id: 'str-km24-5-mtk',
        curriculumId: 'cur-km-2024',
        phase: 'Fase C',
        gradeLevel: 'Kelas V',
        subjectId: 'sub-mtk',
        subjectGroup: 'UMUM',
        jpAllocation: 5,
        isLocalContent: false,
        requirement: 'WAJIB',
        notes: '',
        createdAt: '15 Jul 2024 · 08:35',
        updatedAt: '15 Jul 2024 · 08:35',
      },
      {
        id: 'str-km24-5-pp',
        curriculumId: 'cur-km-2024',
        phase: 'Fase C',
        gradeLevel: 'Kelas V',
        subjectId: 'sub-pp',
        subjectGroup: 'UMUM',
        jpAllocation: 4,
        isLocalContent: false,
        requirement: 'WAJIB',
        notes: '',
        createdAt: '15 Jul 2024 · 08:36',
        updatedAt: '15 Jul 2024 · 08:36',
      },
      // Historical Curriculum K13-2018-SD (retained read-only history)
      {
        id: 'str-k13-6-bind',
        curriculumId: 'cur-k13-2018',
        phase: 'Fase C',
        gradeLevel: 'Kelas VI',
        subjectId: 'sub-bind',
        subjectGroup: 'UMUM',
        jpAllocation: 7,
        isLocalContent: false,
        requirement: 'WAJIB',
        notes: 'Struktur historis K13 sebelum pembaruan Kurikulum Merdeka.',
        createdAt: '16 Jul 2018 · 08:30',
        updatedAt: '23 Jun 2023 · 15:00',
      },
      {
        id: 'str-k13-6-mtk',
        curriculumId: 'cur-k13-2018',
        phase: 'Fase C',
        gradeLevel: 'Kelas VI',
        subjectId: 'sub-mtk',
        subjectGroup: 'UMUM',
        jpAllocation: 6,
        isLocalContent: false,
        requirement: 'WAJIB',
        notes: 'Struktur historis K13 sebelum pembaruan Kurikulum Merdeka.',
        createdAt: '16 Jul 2018 · 08:31',
        updatedAt: '23 Jun 2023 · 15:00',
      },
    ],
    auditLogs: [
      {
        id: 'caud-seed-001',
        timestampIso: '2026-07-13T01:00:00.000Z',
        timestampLabel: '13 Jul 2026 · 08:00',
        actionType: 'TAMBAH_KURIKULUM',
        actionLabel: 'Penambahan Kurikulum',
        targetId: 'cur-km-2024',
        targetName: 'KM-2024-SD',
        actorName: 'Hendra Wijaya, S.Kom.',
        actorRole: 'Administrator Lembaga',
        summary:
          'Menetapkan Kurikulum Merdeka SD (Revisi 2024) sebagai kurikulum induk aktif jenjang SD pada TA 2026/2027.',
        changes: [
          {
            field: 'code',
            label: 'Kode Kurikulum',
            before: '—',
            after: 'KM-2024-SD',
          },
          {
            field: 'educationLevel',
            label: 'Jenjang Pendidikan',
            before: '—',
            after: 'SD',
          },
          {
            field: 'status',
            label: 'Status Kurikulum',
            before: '—',
            after: 'Aktif',
          },
        ],
      },
    ],
  };
}

function isValidPersistedState(value: unknown): value is CurriculumModuleState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<CurriculumModuleState>;
  return (
    Array.isArray(candidate.curriculums) &&
    Array.isArray(candidate.subjects) &&
    Array.isArray(candidate.structures) &&
    Array.isArray(candidate.auditLogs)
  );
}

export class LocalStorageCurriculumRepository implements CurriculumRepository {
  private readonly storageKey: string;

  constructor(storageKey = CURRICULUM_STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  load(): CurriculumModuleState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createSeedCurriculumState();
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        const seed = createSeedCurriculumState();
        this.save(seed);
        return seed;
      }
      const parsed: unknown = JSON.parse(raw);
      if (isValidPersistedState(parsed)) {
        return parsed;
      }
    } catch {
      // Fallback cleanly to seed if storage is unavailable or malformed
    }
    const seed = createSeedCurriculumState();
    this.save(seed);
    return seed;
  }

  save(state: CurriculumModuleState): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // Ignore quota errors in sandboxed/private preview environments
    }
  }

  reset(): CurriculumModuleState {
    const seed = createSeedCurriculumState();
    this.save(seed);
    return seed;
  }
}
