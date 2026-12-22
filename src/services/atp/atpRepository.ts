import type { AtpEntity, AtpModuleState } from '../../types/atp';

export const ATP_STORAGE_KEY = 'tams_sprint8_atp_state_v1';

export interface AtpRepository {
  load(): AtpModuleState;
  save(state: AtpModuleState): void;
  reset(): AtpModuleState;
}

export function createSeedAtpState(): AtpModuleState {
  const seedMtkEntity: AtpEntity = {
    id: 'atp-seed-mtk-b-2026',
    code: 'ATP-MTK-B-2026',
    title: 'Alur Tujuan Pembelajaran Matematika Fase B — Bilangan Cacah',
    curriculumId: 'cur-km-2024',
    subjectId: 'sub-mtk',
    phase: 'Fase B',
    academicYear: '2026/2027',
    description:
      'Alur pembelajaran terstruktur untuk penguasaan intuisi bilangan cacah sampai 10.000 mulai dari pengenalan nilai tempat hingga perbandingan dan pengurutan bilangan.',
    status: 'APPROVED',
    version: 'v1.1',
    selectedCpIds: ['cp-mtk-b-01'],
    cpSnapshots: [
      {
        cpId: 'cp-mtk-b-01',
        code: 'CP-MTK-B-01',
        version: 'v2.0',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-mtk',
        phase: 'Fase B',
        element: 'Bilangan',
        description:
          'Peserta didik menunjukkan pemahaman dan intuisi bilangan (number sense) pada bilangan cacah sampai 10.000, membaca, menulis, menentukan nilai tempat, membandingkan, mengurutkan, serta melakukan operasi penjumlahan, pengurangan, perkalian, dan pembagian.',
        capturedAt: '17 Jul 2026 · 08:30',
      },
    ],
    tpSnapshots: [
      {
        tpId: 'tp-seed-mtk-b-01-1',
        code: 'TP-MTK-B-01.1',
        version: 'v1.0',
        title: 'Membaca dan menentukan nilai tempat bilangan cacah',
        formulation:
          'Peserta didik mampu membaca, menulis, dan menentukan nilai tempat bilangan cacah sampai 10.000 secara tepat.',
        targetCompetency: 'Menentukan (C3 · KOGNITIF)',
        materialScope:
          'Bilangan cacah sampai 10.000 (nilai tempat ribuan hingga satuan)',
        achievementIndicator:
          'Dapat menuliskan lambang bilangan serta menguraikan nilai tempat ribuan, ratusan, puluhan, dan satuan dengan benar.',
        complexity: 'DASAR',
        bloomLevel: 'C3',
        soloLevel: 'MULTISTRUCTURAL',
        cpId: 'cp-mtk-b-01',
        cpCode: 'CP-MTK-B-01',
        cpVersion: 'v2.0',
        element: 'Bilangan',
        statusAtCapture: 'APPROVED',
        capturedAt: '17 Jul 2026 · 08:30',
      },
      {
        tpId: 'tp-seed-mtk-b-01-2',
        code: 'TP-MTK-B-01.2',
        version: 'v1.0',
        title: 'Membandingkan dan mengurutkan bilangan cacah',
        formulation:
          'Peserta didik mampu membandingkan dan mengurutkan bilangan cacah sampai 10.000 berdasarkan nilai tempat secara tepat.',
        targetCompetency: 'Membandingkan (C2 · KOGNITIF)',
        materialScope:
          'Perbandingan dan pengurutan bilangan cacah sampai 10.000',
        achievementIndicator:
          'Dapat menentukan bilangan lebih besar/kecil dan menyusun urutan naik maupun turun minimal 5 bilangan cacah.',
        complexity: 'MENENGAH',
        bloomLevel: 'C2',
        soloLevel: 'RELATIONAL',
        cpId: 'cp-mtk-b-01',
        cpCode: 'CP-MTK-B-01',
        cpVersion: 'v2.0',
        element: 'Bilangan',
        statusAtCapture: 'APPROVED',
        capturedAt: '17 Jul 2026 · 08:30',
      },
    ],
    stages: [
      {
        id: 'stg-mtk-b-1',
        name: 'Tahap 1 · Pengenalan Konsep & Nilai Tempat',
        order: 1,
        semesterHint: 'Ganjil',
        progressionDescription:
          'Peserta didik membangun fondasi representasi bilangan cacah hingga 10.000 dan menguraikan nilai tempat ribuan, ratusan, puluhan, serta satuan.',
      },
      {
        id: 'stg-mtk-b-2',
        name: 'Tahap 2 · Penalaran Perbandingan & Pengurutan',
        order: 2,
        semesterHint: 'Ganjil',
        progressionDescription:
          'Berbekal penguasaan nilai tempat, peserta didik membandingkan besar-kecil dua bilangan dan mengurutkan sekelompok bilangan secara sistematis.',
      },
    ],
    items: [
      {
        id: 'atpi-seed-mtk-1',
        tpId: 'tp-seed-mtk-b-01-1',
        tpCode: 'TP-MTK-B-01.1',
        tpVersion: 'v1.0',
        cpId: 'cp-mtk-b-01',
        cpCode: 'CP-MTK-B-01',
        stageId: 'stg-mtk-b-1',
        order: 1,
        estimatedHours: 8,
        progressionNote:
          'Diajarkan lebih awal menggunakan media blok Dienes dan tabel nilai tempat.',
        sequenceMode: 'SYSTEM_RECOMMENDED',
        recommendationReason:
          'Kompleksitas Dasar · Bloom C3 · SOLO MULTISTRUCTURAL · pondasi pengenalan konsep awal.',
        prerequisiteTpIds: [],
      },
      {
        id: 'atpi-seed-mtk-2',
        tpId: 'tp-seed-mtk-b-01-2',
        tpCode: 'TP-MTK-B-01.2',
        tpVersion: 'v1.0',
        cpId: 'cp-mtk-b-01',
        cpCode: 'CP-MTK-B-01',
        stageId: 'stg-mtk-b-2',
        order: 2,
        estimatedHours: 6,
        progressionNote:
          'Dilanjutkan setelah siswa lancar mengidentifikasi nilai tempat ribuan–satuan.',
        sequenceMode: 'SYSTEM_RECOMMENDED',
        recommendationReason:
          'Kompleksitas Menengah · Bloom C2 · SOLO RELATIONAL · mengikuti prasyarat eksplisit (TP-MTK-B-01.1).',
        prerequisiteTpIds: ['tp-seed-mtk-b-01-1'],
      },
    ],
    archived: false,
    archivedAt: null,
    createdBy: 'Siti Rahmawati, S.Pd.',
    createdAt: '17 Jul 2026 · 08:15',
    updatedBy: 'Hendra Wijaya, S.Kom.',
    updatedAt: '17 Jul 2026 · 08:30',
    approvedBy: 'Hendra Wijaya, S.Kom.',
    approvedAt: '17 Jul 2026 · 08:30',
    versionHistory: [
      {
        id: 'atpv-seed-mtk-10',
        version: 'v1.0',
        recordedAt: '17 Jul 2026 · 08:15',
        actorName: 'Siti Rahmawati, S.Pd.',
        actorRole: 'Guru Kelas IV',
        status: 'DRAFT',
        changeSummary:
          'Draf awal ATP Matematika Fase B dengan 1 tahap pembelajaran sebelum penataan prasyarat.',
        code: 'ATP-MTK-B-2026',
        title: 'Alur Tujuan Pembelajaran Matematika Fase B — Bilangan Cacah',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-mtk',
        phase: 'Fase B',
        academicYear: '2026/2027',
        description:
          'Draf awal ATP penguasaan bilangan cacah sampai 10.000 pada Fase B.',
        selectedCpIds: ['cp-mtk-b-01'],
        cpSnapshots: [
          {
            cpId: 'cp-mtk-b-01',
            code: 'CP-MTK-B-01',
            version: 'v2.0',
            curriculumId: 'cur-km-2024',
            subjectId: 'sub-mtk',
            phase: 'Fase B',
            element: 'Bilangan',
            description:
              'Peserta didik menunjukkan pemahaman dan intuisi bilangan (number sense) pada bilangan cacah sampai 10.000, membaca, menulis, menentukan nilai tempat, membandingkan, mengurutkan, serta melakukan operasi penjumlahan, pengurangan, perkalian, dan pembagian.',
            capturedAt: '17 Jul 2026 · 08:15',
          },
        ],
        tpSnapshots: [
          {
            tpId: 'tp-seed-mtk-b-01-1',
            code: 'TP-MTK-B-01.1',
            version: 'v1.0',
            title: 'Membaca dan menentukan nilai tempat bilangan cacah',
            formulation:
              'Peserta didik mampu membaca, menulis, dan menentukan nilai tempat bilangan cacah sampai 10.000 secara tepat.',
            targetCompetency: 'Menentukan (C3 · KOGNITIF)',
            materialScope:
              'Bilangan cacah sampai 10.000 (nilai tempat ribuan hingga satuan)',
            achievementIndicator:
              'Dapat menuliskan lambang bilangan serta menguraikan nilai tempat ribuan, ratusan, puluhan, dan satuan dengan benar.',
            complexity: 'DASAR',
            bloomLevel: 'C3',
            soloLevel: 'MULTISTRUCTURAL',
            cpId: 'cp-mtk-b-01',
            cpCode: 'CP-MTK-B-01',
            cpVersion: 'v2.0',
            element: 'Bilangan',
            statusAtCapture: 'APPROVED',
            capturedAt: '17 Jul 2026 · 08:15',
          },
        ],
        stages: [
          {
            id: 'stg-mtk-b-1',
            name: 'Tahap 1 · Pengenalan Konsep & Nilai Tempat',
            order: 1,
            semesterHint: 'Ganjil',
            progressionDescription: 'Pengenalan awal bilangan cacah.',
          },
        ],
        items: [
          {
            id: 'atpi-seed-mtk-1',
            tpId: 'tp-seed-mtk-b-01-1',
            tpCode: 'TP-MTK-B-01.1',
            tpVersion: 'v1.0',
            cpId: 'cp-mtk-b-01',
            cpCode: 'CP-MTK-B-01',
            stageId: 'stg-mtk-b-1',
            order: 1,
            estimatedHours: 6,
            progressionNote: 'Fokus pengenalan nilai tempat.',
            sequenceMode: 'TEACHER_CUSTOM',
            recommendationReason: 'Disusun manual pada draf awal.',
            prerequisiteTpIds: [],
          },
        ],
      },
    ],
  };

  const seedIpasDraft: AtpEntity = {
    id: 'atp-seed-ipas-b-2026',
    code: 'ATP-IPAS-B-2026',
    title: 'Draf ATP IPAS Fase B — Struktur Tubuh & Energi',
    curriculumId: 'cur-km-2024',
    subjectId: 'sub-ipas',
    phase: 'Fase B',
    academicYear: '2026/2027',
    description:
      'Kerangka awal ATP IPAS Fase B. Menunggu persetujuan draf TP pada Modul TP sebelum melengkapi alur dan diajukan untuk persetujuan.',
    status: 'DRAFT',
    version: 'v1.0',
    selectedCpIds: ['cp-ipas-b-01'],
    cpSnapshots: [
      {
        cpId: 'cp-ipas-b-01',
        code: 'CP-IPAS-B-01',
        version: 'v2.0',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-ipas',
        phase: 'Fase B',
        element: 'Pemahaman IPAS',
        description:
          'Peserta didik menganalisis hubungan antara bentuk serta fungsi bagian tubuh pada manusia, memahami siklus hidup makhluk hidup dan upaya pelestariannya, serta mengidentifikasi sumber dan bentuk energi dalam kehidupan sehari-hari.',
        capturedAt: '17 Jul 2026 · 09:00',
      },
    ],
    tpSnapshots: [],
    stages: [
      {
        id: 'stg-ipas-b-1',
        name: 'Tahap 1 · Eksplorasi Makhluk Hidup & Organ Tubuh',
        order: 1,
        semesterHint: 'Ganjil',
        progressionDescription:
          'Mengamati dan menganalisis struktur tubuh manusia beserta fungsinya secara kontekstual.',
      },
    ],
    items: [],
    archived: false,
    archivedAt: null,
    createdBy: 'Ahmad Fauzi, S.Pd.',
    createdAt: '17 Jul 2026 · 09:00',
    updatedBy: 'Ahmad Fauzi, S.Pd.',
    updatedAt: '17 Jul 2026 · 09:00',
    approvedBy: null,
    approvedAt: null,
    versionHistory: [],
  };

  return {
    atps: [seedMtkEntity, seedIpasDraft],
    auditLogs: [
      {
        id: 'atpaud-seed-002',
        entityId: seedMtkEntity.id,
        targetId: seedMtkEntity.id,
        targetCode: seedMtkEntity.code,
        actionType: 'SETUJUI_ATP',
        actionLabel: 'Persetujuan ATP',
        timestampIso: '2026-07-17T08:30:00.000Z',
        timestampLabel: '17 Jul 2026 · 08:30',
        actorName: 'Hendra Wijaya, S.Kom.',
        actorRole: 'Administrator Lembaga',
        beforeSummary: 'Status: Draf · 1 TP · Versi v1.0',
        afterSummary: 'Status: Disetujui · 2 TP · Versi v1.1',
        summary:
          'Menyetujui ATP-MTK-B-2026 (v1.1) dengan 2 TP disetujui pada 2 tahapan dan prasyarat TP-MTK-B-01.1 → TP-MTK-B-01.2.',
        changes: [
          {
            field: 'status',
            label: 'Status ATP',
            before: 'Draf',
            after: 'Disetujui',
          },
          {
            field: 'items',
            label: 'Urutan Alur TP',
            before: '#1 TP-MTK-B-01.1',
            after: '#1 TP-MTK-B-01.1 → #2 TP-MTK-B-01.2',
          },
        ],
      },
      {
        id: 'atpaud-seed-001',
        entityId: seedIpasDraft.id,
        targetId: seedIpasDraft.id,
        targetCode: seedIpasDraft.code,
        actionType: 'BUAT_ATP',
        actionLabel: 'Pembuatan ATP',
        timestampIso: '2026-07-17T09:00:00.000Z',
        timestampLabel: '17 Jul 2026 · 09:00',
        actorName: 'Ahmad Fauzi, S.Pd.',
        actorRole: 'Guru Kelas IV',
        beforeSummary: '—',
        afterSummary: 'Draf ATP-IPAS-B-2026 · CP-IPAS-B-01',
        summary:
          'Membuat kerangka draf ATP-IPAS-B-2026 pada Matematika/IPAS Fase B mengacu pada CP-IPAS-B-01 (v2.0).',
        changes: [
          {
            field: 'code',
            label: 'Kode ATP',
            before: '—',
            after: 'ATP-IPAS-B-2026',
          },
          {
            field: 'selectedCpIds',
            label: 'CP Rujukan',
            before: '—',
            after: 'CP-IPAS-B-01',
          },
        ],
      },
    ],
  };
}

export class LocalStorageAtpRepository implements AtpRepository {
  private readonly storageKey: string;

  constructor(storageKey: string = ATP_STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  load(): AtpModuleState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createSeedAtpState();
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        const seed = createSeedAtpState();
        this.save(seed);
        return seed;
      }
      const parsed = JSON.parse(raw) as Partial<AtpModuleState>;
      if (!Array.isArray(parsed.atps) || !Array.isArray(parsed.auditLogs)) {
        const seed = createSeedAtpState();
        this.save(seed);
        return seed;
      }
      return {
        atps: parsed.atps,
        auditLogs: parsed.auditLogs,
      };
    } catch {
      const seed = createSeedAtpState();
      this.save(seed);
      return seed;
    }
  }

  save(state: AtpModuleState): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // Abaikan error kuota penyimpanan
    }
  }

  reset(): AtpModuleState {
    const seed = createSeedAtpState();
    this.save(seed);
    return seed;
  }
}
