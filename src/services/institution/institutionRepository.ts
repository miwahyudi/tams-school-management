import type { InstitutionModuleState } from '../../types/institution';

export const INSTITUTION_STORAGE_KEY = 'tams_sprint1_institution_state_v1';

export interface InstitutionRepository {
  load(): InstitutionModuleState;
  save(state: InstitutionModuleState): void;
  reset(): InstitutionModuleState;
}

export function createSeedInstitutionState(): InstitutionModuleState {
  return {
    profile: {
      id: 'inst-dummy-sdn01',
      name: 'SDN Dummy Percontohan 01',
      npsn: '20109901',
      level: 'SD',
      schoolStatus: 'NEGERI',
      address: 'Jl. Pendidikan Simulasi No. 14',
      village: 'Kel. Merdeka',
      subDistrict: 'Kec. Gambir',
      regencyCity: 'Kota Jakarta Pusat',
      province: 'DKI Jakarta',
      postalCode: '10110',
      email: 'tatausaha.simulasi@sdn-percontohan01.sch.id',
      phone: '021-5550192',
      website: 'https://sdn-percontohan01.sch.id',
      accountCapacityLimit: 100,
      registeredAccounts: 38,
      activeAccounts: 34,
    },
    principal: {
      name: 'Dra. Ratna Kusuma Dewi, M.Pd.',
      nip: '197405121999032004',
      phone: '0812-8800-1974',
      email: 'kepsek.simulasi@sdn-percontohan01.sch.id',
    },
    activeAcademicYearId: 'ay-2026-2027',
    activeSemester: 'Ganjil',
    academicYears: [
      {
        id: 'ay-2026-2027',
        year: '2026/2027',
        startDate: '2026-07-13',
        endDate: '2027-06-18',
        status: 'AKTIF',
        activatedAt: '13 Jul 2026 · 07:30',
        rombelCount: 12,
        studentCount: 336,
        notes: 'Tahun ajaran operasional aktif (simulasi Sprint 1).',
      },
      {
        id: 'ay-2025-2026',
        year: '2025/2026',
        startDate: '2025-07-14',
        endDate: '2026-06-19',
        status: 'ARSIP',
        activatedAt: '14 Jul 2025 · 07:30',
        rombelCount: 12,
        studentCount: 332,
        notes: 'Periode akademik selesai dan terarsip.',
      },
      {
        id: 'ay-2024-2025',
        year: '2024/2025',
        startDate: '2024-07-15',
        endDate: '2025-06-20',
        status: 'ARSIP',
        activatedAt: '15 Jul 2024 · 07:30',
        rombelCount: 12,
        studentCount: 328,
        notes: 'Periode akademik selesai dan terarsip.',
      },
    ],
    semesters: [
      {
        id: 'sem-2026-ganjil',
        academicYearId: 'ay-2026-2027',
        academicYear: '2026/2027',
        name: 'Ganjil',
        startDate: '2026-07-13',
        endDate: '2026-12-18',
        status: 'AKTIF',
        activatedAt: '13 Jul 2026 · 07:30',
      },
      {
        id: 'sem-2026-genap',
        academicYearId: 'ay-2026-2027',
        academicYear: '2026/2027',
        name: 'Genap',
        startDate: '2027-01-04',
        endDate: '2027-06-18',
        status: 'TERJADWAL',
        activatedAt: null,
      },
      {
        id: 'sem-2025-genap',
        academicYearId: 'ay-2025-2026',
        academicYear: '2025/2026',
        name: 'Genap',
        startDate: '2026-01-05',
        endDate: '2026-06-19',
        status: 'SELESAI',
        activatedAt: '05 Jan 2026 · 07:30',
      },
      {
        id: 'sem-2025-ganjil',
        academicYearId: 'ay-2025-2026',
        academicYear: '2025/2026',
        name: 'Ganjil',
        startDate: '2025-07-14',
        endDate: '2025-12-19',
        status: 'SELESAI',
        activatedAt: '14 Jul 2025 · 07:30',
      },
    ],
    auditLogs: [
      {
        id: 'aud-seed-001',
        timestampIso: '2026-07-13T00:30:00.000Z',
        timestampLabel: '13 Jul 2026 · 07:30',
        actionType: 'AKTIFKAN_TAHUN_AJARAN',
        actionLabel: 'Aktivasi Tahun Ajaran',
        actorName: 'Hendra Wijaya, S.Kom.',
        actorRole: 'Administrator Lembaga',
        summary: 'Tahun ajaran 2026/2027 Semester Ganjil ditetapkan sebagai periode aktif awal.',
        beforeSnapshot: {
          'Tahun Ajaran Aktif': '2025/2026',
          'Semester Aktif': 'Genap',
        },
        afterSnapshot: {
          'Tahun Ajaran Aktif': '2026/2027',
          'Semester Aktif': 'Ganjil',
        },
        changes: [
          {
            field: 'activeAcademicYear',
            label: 'Tahun Ajaran Aktif',
            before: '2025/2026',
            after: '2026/2027',
          },
          {
            field: 'activeSemester',
            label: 'Semester Aktif',
            before: 'Genap',
            after: 'Ganjil',
          },
        ],
      },
    ],
  };
}

function isValidPersistedState(value: unknown): value is InstitutionModuleState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<InstitutionModuleState>;
  return Boolean(
    candidate.profile &&
      typeof candidate.profile.name === 'string' &&
      typeof candidate.profile.npsn === 'string' &&
      candidate.principal &&
      Array.isArray(candidate.academicYears) &&
      Array.isArray(candidate.semesters) &&
      Array.isArray(candidate.auditLogs)
  );
}

export class LocalStorageInstitutionRepository implements InstitutionRepository {
  private readonly storageKey: string;

  constructor(storageKey = INSTITUTION_STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  load(): InstitutionModuleState {
    if (typeof window === 'undefined') {
      return createSeedInstitutionState();
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        const seed = createSeedInstitutionState();
        this.save(seed);
        return seed;
      }
      const parsed: unknown = JSON.parse(raw);
      if (isValidPersistedState(parsed)) {
        return parsed;
      }
    } catch {
      // Fallback safely to seed when storage is inaccessible or malformed
    }
    const seed = createSeedInstitutionState();
    this.save(seed);
    return seed;
  }

  save(state: InstitutionModuleState): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted sandboxes
    }
  }

  reset(): InstitutionModuleState {
    const seed = createSeedInstitutionState();
    this.save(seed);
    return seed;
  }
}
