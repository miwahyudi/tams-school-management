import type { TpModuleState } from '../../types/tp';

export const TP_STORAGE_KEY = 'tams_sprint7_tp_state_v1';

export interface TpRepository {
  load(): TpModuleState;
  save(state: TpModuleState): void;
  reset(): TpModuleState;
}

export function createSeedTpState(): TpModuleState {
  return {
    tps: [
      {
        id: 'tp-seed-mtk-b-01-1',
        code: 'TP-MTK-B-01.1',
        title: 'Membaca dan menentukan nilai tempat bilangan cacah',
        formulation:
          'Peserta didik mampu membaca, menulis, dan menentukan nilai tempat bilangan cacah sampai 10.000 secara tepat.',
        targetCompetency: 'Menentukan (C3 · KOGNITIF)',
        materialScope: 'Bilangan cacah sampai 10.000 (nilai tempat ribuan hingga satuan)',
        achievementIndicator:
          'Dapat menuliskan lambang bilangan serta menguraikan nilai tempat ribuan, ratusan, puluhan, dan satuan dengan benar.',
        complexity: 'DASAR',
        bloomLevel: 'C3',
        soloLevel: 'MULTISTRUCTURAL',
        suggestedOrder: 1,
        cpId: 'cp-mtk-b-01',
        cpVersion: 'v2.0',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-mtk',
        phase: 'Fase B',
        element: 'Bilangan',
        source: 'RULE_GENERATED',
        status: 'APPROVED',
        notes: 'Disetujui KKG Matematika dan digunakan sebagai referensi ATP Semester Ganjil.',
        unidentifiedParts: [],
        version: 'v1.0',
        ownerName: 'Siti Rahmawati, S.Pd.',
        approvedAt: '16 Jul 2026 · 09:30',
        approvedBy: 'Hendra Wijaya, S.Kom.',
        archived: false,
        archivedAt: null,
        createdAt: '16 Jul 2026 · 09:00',
        updatedAt: '16 Jul 2026 · 09:30',
        versionHistory: [],
      },
      {
        id: 'tp-seed-mtk-b-01-2',
        code: 'TP-MTK-B-01.2',
        title: 'Membandingkan dan mengurutkan bilangan cacah',
        formulation:
          'Peserta didik mampu membandingkan dan mengurutkan bilangan cacah sampai 10.000 berdasarkan nilai tempat secara tepat.',
        targetCompetency: 'Membandingkan (C2 · KOGNITIF)',
        materialScope: 'Perbandingan dan pengurutan bilangan cacah sampai 10.000',
        achievementIndicator:
          'Dapat menentukan bilangan lebih besar/kecil dan menyusun urutan naik maupun turun minimal 5 bilangan cacah.',
        complexity: 'MENENGAH',
        bloomLevel: 'C2',
        soloLevel: 'RELATIONAL',
        suggestedOrder: 2,
        cpId: 'cp-mtk-b-01',
        cpVersion: 'v2.0',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-mtk',
        phase: 'Fase B',
        element: 'Bilangan',
        source: 'RULE_GENERATED',
        status: 'APPROVED',
        notes: 'Siap diurutkan pada ATP setelah penguasaan nilai tempat.',
        unidentifiedParts: [],
        version: 'v1.0',
        ownerName: 'Siti Rahmawati, S.Pd.',
        approvedAt: '16 Jul 2026 · 09:35',
        approvedBy: 'Hendra Wijaya, S.Kom.',
        archived: false,
        archivedAt: null,
        createdAt: '16 Jul 2026 · 09:05',
        updatedAt: '16 Jul 2026 · 09:35',
        versionHistory: [],
      },
      {
        id: 'tp-seed-ipas-b-01-1',
        code: 'TP-IPAS-B-01.1',
        title: 'Menganalisis bentuk dan fungsi bagian tubuh manusia',
        formulation:
          'Peserta didik mampu menganalisis hubungan antara bentuk serta fungsi bagian tubuh pada manusia serta menjelaskan keterkaitannya secara runtut.',
        targetCompetency: 'Menganalisis (C4 · KOGNITIF)',
        materialScope: 'Bentuk dan fungsi bagian tubuh manusia',
        achievementIndicator:
          'Dapat menguraikan keterkaitan struktur organ gerak/pancaindra dengan fungsinya dalam aktivitas sehari-hari.',
        complexity: 'LANJUT',
        bloomLevel: 'C4',
        soloLevel: 'RELATIONAL',
        suggestedOrder: 1,
        cpId: 'cp-ipas-b-01',
        cpVersion: 'v2.0',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-ipas',
        phase: 'Fase B',
        element: 'Pemahaman IPAS',
        source: 'MANUAL',
        status: 'DRAFT_GENERATED',
        notes: 'Menunggu peninjauan koordinator rumpun IPAS.',
        unidentifiedParts: [],
        version: 'v1.0',
        ownerName: 'Ahmad Fauzi, S.Pd.',
        approvedAt: null,
        approvedBy: null,
        archived: false,
        archivedAt: null,
        createdAt: '16 Jul 2026 · 10:00',
        updatedAt: '16 Jul 2026 · 10:00',
        versionHistory: [],
      },
    ],
    auditLogs: [
      {
        id: 'tpaud-seed-001',
        timestampIso: '2026-07-16T09:30:00.000Z',
        timestampLabel: '16 Jul 2026 · 09:30',
        actionType: 'SETUJUI_TP',
        actionLabel: 'Persetujuan TP',
        targetId: 'tp-seed-mtk-b-01-1',
        targetCode: 'TP-MTK-B-01.1',
        actorName: 'Hendra Wijaya, S.Kom.',
        actorRole: 'Administrator Lembaga',
        summary:
          'Menyetujui TP-MTK-B-01.1 (rujukan CP-MTK-B-01 v2.0) untuk siap digunakan pada penyusunan ATP.',
        changes: [
          {
            field: 'status',
            label: 'Status TP',
            before: 'Draf Otomatis',
            after: 'Disetujui',
          },
        ],
      },
    ],
  };
}

export class LocalStorageTpRepository implements TpRepository {
  private readonly storageKey: string;

  constructor(storageKey: string = TP_STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  load(): TpModuleState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createSeedTpState();
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        const seed = createSeedTpState();
        this.save(seed);
        return seed;
      }
      const parsed = JSON.parse(raw) as Partial<TpModuleState>;
      if (!Array.isArray(parsed.tps) || !Array.isArray(parsed.auditLogs)) {
        const seed = createSeedTpState();
        this.save(seed);
        return seed;
      }
      return {
        tps: parsed.tps,
        auditLogs: parsed.auditLogs,
      };
    } catch {
      const seed = createSeedTpState();
      this.save(seed);
      return seed;
    }
  }

  save(state: TpModuleState): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // Abaikan error kuota
    }
  }

  reset(): TpModuleState {
    const seed = createSeedTpState();
    this.save(seed);
    return seed;
  }
}
