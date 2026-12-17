import type { CpModuleState } from '../../types/cp';

export const CP_STORAGE_KEY = 'tams_sprint6_cp_state_v1';

export interface CpRepository {
  load(): CpModuleState;
  save(state: CpModuleState): void;
  reset(): CpModuleState;
}

export function createSeedCpState(): CpModuleState {
  return {
    cps: [
      {
        id: 'cp-mtk-b-01',
        code: 'CP-MTK-B-01',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-mtk',
        phase: 'Fase B',
        element: 'Bilangan',
        description:
          'Peserta didik menunjukkan pemahaman dan intuisi bilangan (number sense) pada bilangan cacah sampai 10.000, membaca, menulis, menentukan nilai tempat, membandingkan, mengurutkan, serta melakukan operasi penjumlahan, pengurangan, perkalian, dan pembagian.',
        version: 'v2.0',
        status: 'AKTIF',
        notes: 'Selaras dengan Keputusan Kepala BSKAP No. 032/H/KR/2024.',
        archived: false,
        archivedAt: null,
        createdAt: '18 Jul 2024 · 09:00',
        updatedAt: '15 Jul 2026 · 08:30',
        versionHistory: [
          {
            id: 'cpv-mtk-b-01-v1',
            version: 'v1.0',
            curriculumId: 'cur-km-2024',
            phase: 'Fase B',
            element: 'Bilangan',
            description:
              'Peserta didik menunjukkan pemahaman dan intuisi bilangan pada bilangan cacah sampai 10.000 serta melakukan operasi hitung dasar.',
            status: 'NONAKTIF',
            notes: 'Versi awal BSKAP 033/2022 sebelum penyelarasan 2024.',
            recordedAt: '18 Jul 2024 · 09:00',
            actorName: 'Hendra Wijaya, S.Kom.',
            changeSummary:
              'Diperbarui ke v2.0 dengan penegasan nilai tempat, perbandingan, dan pengurutan bilangan.',
          },
        ],
      },
      {
        id: 'cp-mtk-b-02',
        code: 'CP-MTK-B-02',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-mtk',
        phase: 'Fase B',
        element: 'Pengukuran',
        description:
          'Peserta didik dapat mengukur panjang dan berat benda menggunakan satuan baku, menentukan hubungan antar-satuan baku panjang (cm, m), serta mengukur dan mengestimasi luas dan volume menggunakan satuan tidak baku dan satuan baku.',
        version: 'v1.0',
        status: 'AKTIF',
        notes: 'Digunakan untuk penyusunan TP Kelas III dan IV.',
        archived: false,
        archivedAt: null,
        createdAt: '18 Jul 2024 · 09:10',
        updatedAt: '18 Jul 2024 · 09:10',
        versionHistory: [],
      },
      {
        id: 'cp-ipas-b-01',
        code: 'CP-IPAS-B-01',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-ipas',
        phase: 'Fase B',
        element: 'Pemahaman IPAS',
        description:
          'Peserta didik menganalisis hubungan antara bentuk serta fungsi bagian tubuh pada manusia, memahami siklus hidup makhluk hidup dan upaya pelestariannya, serta mengidentifikasi sumber dan bentuk energi dalam kehidupan sehari-hari.',
        version: 'v2.0',
        status: 'AKTIF',
        notes: 'Fokus eksperimen kontekstual lingkungan sekitar sekolah.',
        archived: false,
        archivedAt: null,
        createdAt: '18 Jul 2024 · 09:15',
        updatedAt: '15 Jul 2026 · 08:40',
        versionHistory: [
          {
            id: 'cpv-ipas-b-01-v1',
            version: 'v1.0',
            curriculumId: 'cur-km-2024',
            phase: 'Fase B',
            element: 'Pemahaman IPAS (Sains dan Sosial)',
            description:
              'Peserta didik memahami bentuk dan fungsi bagian tubuh manusia serta mengenali sumber energi di lingkungan sekitar.',
            status: 'NONAKTIF',
            notes: 'Versi awal sebelum penguatan topik pelestarian lingkungan.',
            recordedAt: '18 Jul 2024 · 09:15',
            actorName: 'Hendra Wijaya, S.Kom.',
            changeSummary:
              'Penyelarasan nama elemen menjadi Pemahaman IPAS dan penambahan siklus hidup makhluk hidup.',
          },
        ],
      },
      {
        id: 'cp-bind-a-01',
        code: 'CP-BIND-A-01',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-bind',
        phase: 'Fase A',
        element: 'Menyimak',
        description:
          'Peserta didik mampu bersikap menjadi pendengar yang penuh perhatian, menunjukkan minat pada tuturan yang didengar, serta memahami pesan lisan dan informasi dari media audio, teks aural, dan instruksi lisan sederhana.',
        version: 'v1.0',
        status: 'AKTIF',
        notes: 'Acuan utama literasi awal Kelas I dan II.',
        archived: false,
        archivedAt: null,
        createdAt: '18 Jul 2024 · 09:20',
        updatedAt: '18 Jul 2024 · 09:20',
        versionHistory: [],
      },
      {
        id: 'cp-mtk-a-01',
        code: 'CP-MTK-A-01',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-mtk',
        phase: 'Fase A',
        element: 'Bilangan',
        description:
          'Peserta didik menunjukkan pemahaman dan memiliki intuisi bilangan pada bilangan cacah sampai 100, membaca, menulis, menentukan nilai tempat, membandingkan, mengurutkan, serta melakukan komposisi dan dekomposisi bilangan.',
        version: 'v1.0',
        status: 'AKTIF',
        notes: 'Rujukan numerasi dasar Fase A.',
        archived: false,
        archivedAt: null,
        createdAt: '18 Jul 2024 · 09:25',
        updatedAt: '18 Jul 2024 · 09:25',
        versionHistory: [],
      },
      {
        id: 'cp-pp-c-01',
        code: 'CP-PP-C-01',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-pp',
        phase: 'Fase C',
        element: 'Pancasila',
        description:
          'Peserta didik memahami kronologi sejarah kelahiran Pancasila, meneladani sikap para perumus Pancasila, serta menerapkan nilai-nilai Pancasila di lingkungan keluarga, sekolah, dan masyarakat.',
        version: 'v1.0',
        status: 'REVISI',
        notes: 'Sedang ditinjau untuk penyelarasan indikator proyek penguatan karakter.',
        archived: false,
        archivedAt: null,
        createdAt: '18 Jul 2024 · 09:30',
        updatedAt: '16 Jul 2026 · 10:15',
        versionHistory: [],
      },
      {
        id: 'cp-mulok-b-01',
        code: 'CP-MLK-B-01',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-mulok',
        phase: 'Fase B',
        element: 'Bahasa dan Aksara Daerah',
        description:
          'Peserta didik memahami ungkapan santun, kosakata sehari-hari, serta membaca dan menulis kata sederhana dalam aksara daerah sesuai kearifan lokal wilayah satuan pendidikan.',
        version: 'v1.0',
        status: 'AKTIF',
        notes: 'Muatan lokal wajib berdasarkan peraturan daerah.',
        archived: false,
        archivedAt: null,
        createdAt: '18 Jul 2024 · 09:35',
        updatedAt: '18 Jul 2024 · 09:35',
        versionHistory: [],
      },
      {
        id: 'cp-km22-mtk-b-01',
        code: 'CP-MTK-B-01',
        curriculumId: 'cur-km-2022',
        subjectId: 'sub-mtk',
        phase: 'Fase B',
        element: 'Bilangan',
        description:
          'Peserta didik menunjukkan pemahaman bilangan cacah sampai 10.000 serta menyelesaikan operasi hitung dasar sesuai implementasi awal Kurikulum Merdeka 2022.',
        version: 'v1.0',
        status: 'NONAKTIF',
        notes: 'Dipertahankan sebagai referensi CP kurikulum sebelumnya (KM-2022-SD).',
        archived: false,
        archivedAt: null,
        createdAt: '20 Jul 2022 · 08:30',
        updatedAt: '21 Jun 2024 · 14:15',
        versionHistory: [],
      },
      {
        id: 'cp-k13-mtk-c-01',
        code: 'CP-K13-MTK-C-01',
        curriculumId: 'cur-k13-2018',
        subjectId: 'sub-mtk',
        phase: 'Fase C',
        element: 'Kompetensi Dasar Bilangan',
        description:
          'Peserta didik menjelaskan dan melakukan operasi hitung campuran yang melibatkan bilangan cacah, pecahan, dan desimal dalam berbagai bentuk sesuai urutan operasi (arsip K13).',
        version: 'v1.0',
        status: 'NONAKTIF',
        notes: 'Arsip historis Kurikulum 2013 Revisi 2018.',
        archived: true,
        archivedAt: '23 Jun 2023 · 15:10',
        createdAt: '20 Jul 2018 · 08:30',
        updatedAt: '23 Jun 2023 · 15:10',
        versionHistory: [],
      },
    ],
    auditLogs: [
      {
        id: 'cpaud-seed-002',
        timestampIso: '2026-07-15T08:40:00.000Z',
        timestampLabel: '15 Jul 2026 · 08:40',
        actionType: 'UBAH_VERSI_CP',
        actionLabel: 'Perubahan Versi CP',
        targetId: 'cp-ipas-b-01',
        targetCode: 'CP-IPAS-B-01',
        actorName: 'Hendra Wijaya, S.Kom.',
        actorRole: 'Administrator Lembaga',
        summary:
          'Menerbitkan versi v2.0 untuk CP-IPAS-B-01 (IPAS · Fase B) dengan mempertahankan riwayat versi v1.0.',
        changes: [
          {
            field: 'version',
            label: 'Versi CP',
            before: 'v1.0',
            after: 'v2.0',
          },
          {
            field: 'element',
            label: 'Elemen',
            before: 'Pemahaman IPAS (Sains dan Sosial)',
            after: 'Pemahaman IPAS',
          },
        ],
      },
      {
        id: 'cpaud-seed-001',
        timestampIso: '2026-07-15T08:30:00.000Z',
        timestampLabel: '15 Jul 2026 · 08:30',
        actionType: 'UBAH_VERSI_CP',
        actionLabel: 'Perubahan Versi CP',
        targetId: 'cp-mtk-b-01',
        targetCode: 'CP-MTK-B-01',
        actorName: 'Hendra Wijaya, S.Kom.',
        actorRole: 'Administrator Lembaga',
        summary:
          'Menerbitkan versi v2.0 untuk CP-MTK-B-01 (Matematika · Fase B) sesuai Keputusan Kepala BSKAP 2024.',
        changes: [
          {
            field: 'version',
            label: 'Versi CP',
            before: 'v1.0',
            after: 'v2.0',
          },
        ],
      },
    ],
  };
}

export class LocalStorageCpRepository implements CpRepository {
  private readonly storageKey: string;

  constructor(storageKey: string = CP_STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  load(): CpModuleState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createSeedCpState();
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        const seed = createSeedCpState();
        this.save(seed);
        return seed;
      }
      const parsed = JSON.parse(raw) as Partial<CpModuleState>;
      if (!Array.isArray(parsed.cps) || !Array.isArray(parsed.auditLogs)) {
        const seed = createSeedCpState();
        this.save(seed);
        return seed;
      }
      return {
        cps: parsed.cps,
        auditLogs: parsed.auditLogs,
      };
    } catch {
      const seed = createSeedCpState();
      this.save(seed);
      return seed;
    }
  }

  save(state: CpModuleState): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // Abaikan kegagalan kuota penyimpanan pada lingkungan terbatas
    }
  }

  reset(): CpModuleState {
    const seed = createSeedCpState();
    this.save(seed);
    return seed;
  }
}
