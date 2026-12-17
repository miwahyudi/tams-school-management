import type { TeacherModuleState } from '../../types/teacher';

export const TEACHER_STORAGE_KEY = 'tams_sprint2_teacher_state_v1';

export interface TeacherRepository {
  load(): TeacherModuleState;
  save(state: TeacherModuleState): void;
  reset(): TeacherModuleState;
}

export function createSeedTeacherState(): TeacherModuleState {
  return {
    teachers: [
      {
        id: 'tch-001',
        fullName: 'Dra. Ratna Kusuma Dewi, M.Pd.',
        nip: '197405121999032004',
        nuptk: '4844752654300012',
        gender: 'P',
        birthPlace: 'Yogyakarta',
        birthDate: '1974-05-12',
        address: 'Jl. Cempaka Putih Tengah No. 22, Jakarta Pusat',
        phone: '0812-8800-1974',
        email: 'kepsek.simulasi@sdn-percontohan01.sch.id',
        employmentStatus: 'PNS',
        ptkType: 'KEPALA_SEKOLAH',
        positionTitle: 'Kepala Sekolah',
        lastEducation: 'S2',
        studyField: 'Manajemen Pendidikan',
        startDate: '1999-03-01',
        status: 'AKTIF',
        archived: false,
        archivedAt: null,
        createdAt: '13 Jul 2026 · 07:30',
        updatedAt: '13 Jul 2026 · 07:30',
      },
      {
        id: 'tch-002',
        fullName: 'Siti Rahmawati, S.Pd.',
        nip: '198809152015042001',
        nuptk: '7247766667210043',
        gender: 'P',
        birthPlace: 'Bandung',
        birthDate: '1988-09-15',
        address: 'Jl. Salemba Raya Gg. IV No. 11, Jakarta Pusat',
        phone: '0813-4421-8890',
        email: 'siti.rahmawati@sdn-percontohan01.sch.id',
        employmentStatus: 'PNS',
        ptkType: 'GURU_KELAS',
        positionTitle: 'Wali Kelas IV-A',
        lastEducation: 'D4_S1',
        studyField: 'Pendidikan Guru Sekolah Dasar (PGSD)',
        startDate: '2015-04-01',
        status: 'AKTIF',
        archived: false,
        archivedAt: null,
        createdAt: '13 Jul 2026 · 07:35',
        updatedAt: '13 Jul 2026 · 07:35',
      },
      {
        id: 'tch-003',
        fullName: 'Budi Santoso, S.Pd.',
        nip: '198503212014021003',
        nuptk: '1653763664110025',
        gender: 'L',
        birthPlace: 'Semarang',
        birthDate: '1985-03-21',
        address: 'Jl. Percetakan Negara II No. 8, Jakarta Pusat',
        phone: '0812-3310-7745',
        email: 'budi.santoso@sdn-percontohan01.sch.id',
        employmentStatus: 'PNS',
        ptkType: 'GURU_KELAS',
        positionTitle: 'Wali Kelas IV-B',
        lastEducation: 'D4_S1',
        studyField: 'Pendidikan Guru Sekolah Dasar (PGSD)',
        startDate: '2014-02-01',
        status: 'AKTIF',
        archived: false,
        archivedAt: null,
        createdAt: '13 Jul 2026 · 07:40',
        updatedAt: '13 Jul 2026 · 07:40',
      },
      {
        id: 'tch-004',
        fullName: 'Dewi Anggraini, S.Pd.',
        nip: '199106082022212009',
        nuptk: '5940769670230081',
        gender: 'P',
        birthPlace: 'Bogor',
        birthDate: '1991-06-08',
        address: 'Jl. Rawasari Barat No. 17, Jakarta Pusat',
        phone: '0856-9012-4411',
        email: 'dewi.anggraini@sdn-percontohan01.sch.id',
        employmentStatus: 'PPPK',
        ptkType: 'GURU_KELAS',
        positionTitle: 'Wali Kelas V-A',
        lastEducation: 'D4_S1',
        studyField: 'Pendidikan Bahasa Indonesia',
        startDate: '2022-03-01',
        status: 'AKTIF',
        archived: false,
        archivedAt: null,
        createdAt: '13 Jul 2026 · 07:45',
        updatedAt: '13 Jul 2026 · 07:45',
      },
      {
        id: 'tch-005',
        fullName: 'Ahmad Fauzan, S.Pd.I.',
        nip: '198711192023211002',
        nuptk: '9451765666120064',
        gender: 'L',
        birthPlace: 'Bekasi',
        birthDate: '1987-11-19',
        address: 'Jl. Kramat Lontar No. 45, Jakarta Pusat',
        phone: '0815-7722-3318',
        email: 'ahmad.fauzan@sdn-percontohan01.sch.id',
        employmentStatus: 'PPPK',
        ptkType: 'GURU_MAPEL',
        positionTitle: 'Guru Pendidikan Agama Islam',
        lastEducation: 'D4_S1',
        studyField: 'Pendidikan Agama Islam',
        startDate: '2023-05-01',
        status: 'AKTIF',
        archived: false,
        archivedAt: null,
        createdAt: '13 Jul 2026 · 07:50',
        updatedAt: '13 Jul 2026 · 07:50',
      },
      {
        id: 'tch-006',
        fullName: 'Rizal Pratama, S.Or.',
        nip: '',
        nuptk: '3734771672130019',
        gender: 'L',
        birthPlace: 'Depok',
        birthDate: '1993-04-02',
        address: 'Jl. Johar Baru Utara I No. 19, Jakarta Pusat',
        phone: '0819-5501-9921',
        email: 'rizal.pratama@sdn-percontohan01.sch.id',
        employmentStatus: 'GTT_HONORER',
        ptkType: 'GURU_MAPEL',
        positionTitle: 'Guru PJOK',
        lastEducation: 'D4_S1',
        studyField: 'Pendidikan Jasmani dan Olahraga',
        startDate: '2021-07-12',
        status: 'AKTIF',
        archived: false,
        archivedAt: null,
        createdAt: '13 Jul 2026 · 07:55',
        updatedAt: '13 Jul 2026 · 07:55',
      },
      {
        id: 'tch-007',
        fullName: 'Nadia Kartika, S.Pd.',
        nip: '',
        nuptk: '',
        gender: 'P',
        birthPlace: 'Tangerang',
        birthDate: '1994-02-14',
        address: 'Jl. Kemayoran Gempol No. 30, Jakarta Pusat',
        phone: '0821-6643-1208',
        email: 'nadia.kartika@sdn-percontohan01.sch.id',
        employmentStatus: 'GTY',
        ptkType: 'GURU_BK',
        positionTitle: 'Guru Bimbingan & Konseling',
        lastEducation: 'D4_S1',
        studyField: 'Bimbingan dan Konseling',
        startDate: '2023-07-17',
        status: 'AKTIF',
        archived: false,
        archivedAt: null,
        createdAt: '13 Jul 2026 · 08:00',
        updatedAt: '13 Jul 2026 · 08:00',
      },
      {
        id: 'tch-008',
        fullName: 'Endang Sulistyowati, S.Pd.',
        nip: '197908172009022002',
        nuptk: '8149757658220037',
        gender: 'P',
        birthPlace: 'Surakarta',
        birthDate: '1979-08-17',
        address: 'Jl. Bendungan Hilir Raya No. 64, Jakarta Pusat',
        phone: '0812-9091-7720',
        email: 'endang.sulistyowati@sdn-percontohan01.sch.id',
        employmentStatus: 'PNS',
        ptkType: 'GURU_MAPEL',
        positionTitle: 'Guru Bahasa Inggris (Cuti Studi)',
        lastEducation: 'D4_S1',
        studyField: 'Pendidikan Bahasa Inggris',
        startDate: '2009-02-01',
        status: 'NONAKTIF',
        archived: false,
        archivedAt: null,
        createdAt: '13 Jul 2026 · 08:05',
        updatedAt: '13 Jul 2026 · 08:05',
      },
    ],
    auditLogs: [
      {
        id: 'taud-seed-001',
        timestampIso: '2026-07-13T01:05:00.000Z',
        timestampLabel: '13 Jul 2026 · 08:05',
        actionType: 'UBAH_STATUS_GURU',
        actionLabel: 'Perubahan Status Guru',
        targetTeacherId: 'tch-008',
        targetTeacherName: 'Endang Sulistyowati, S.Pd.',
        actorName: 'Hendra Wijaya, S.Kom.',
        actorRole: 'Administrator Lembaga',
        summary: 'Status Endang Sulistyowati, S.Pd. ditetapkan Nonaktif sementara karena cuti tugas belajar.',
        changes: [
          {
            field: 'status',
            label: 'Status Keaktifan',
            before: 'Aktif',
            after: 'Nonaktif',
          },
        ],
      },
    ],
  };
}

function isValidTeacherState(value: unknown): value is TeacherModuleState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<TeacherModuleState>;
  return Array.isArray(candidate.teachers) && Array.isArray(candidate.auditLogs);
}

export class LocalStorageTeacherRepository implements TeacherRepository {
  private readonly storageKey: string;

  constructor(storageKey = TEACHER_STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  load(): TeacherModuleState {
    if (typeof window === 'undefined') {
      return createSeedTeacherState();
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        const seed = createSeedTeacherState();
        this.save(seed);
        return seed;
      }
      const parsed: unknown = JSON.parse(raw);
      if (isValidTeacherState(parsed)) {
        return parsed;
      }
    } catch {
      // Fallback cleanly to seed if storage is unavailable or corrupted
    }
    const seed = createSeedTeacherState();
    this.save(seed);
    return seed;
  }

  save(state: TeacherModuleState): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }

  reset(): TeacherModuleState {
    const seed = createSeedTeacherState();
    this.save(seed);
    return seed;
  }
}
