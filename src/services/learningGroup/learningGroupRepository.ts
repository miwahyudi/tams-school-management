import type { LearningGroupModuleState } from '../../types/learningGroup';

export const LEARNING_GROUP_STORAGE_KEY =
  'tams_sprint4_learning_group_state_v1';

export interface LearningGroupRepository {
  load(): LearningGroupModuleState;
  save(state: LearningGroupModuleState): void;
  reset(): LearningGroupModuleState;
}

export function createSeedLearningGroupState(): LearningGroupModuleState {
  return {
    groups: [
      {
        id: 'lg-2026-1a',
        name: 'Kelas I-A',
        gradeLevel: 'Kelas I',
        academicYearId: 'ay-2026-2027',
        homeroomTeacherId: 'tch-005',
        maxCapacity: 28,
        status: 'AKTIF',
        notes: 'Rombongan belajar peserta didik baru TA 2026/2027.',
        archived: false,
        archivedAt: null,
        createdAt: '13 Jul 2026 · 08:00',
        updatedAt: '13 Jul 2026 · 08:00',
      },
      {
        id: 'lg-2026-3a',
        name: 'Kelas III-A',
        gradeLevel: 'Kelas III',
        academicYearId: 'ay-2026-2027',
        homeroomTeacherId: 'tch-002',
        maxCapacity: 28,
        status: 'AKTIF',
        notes: 'Rombel paralel A tingkat III TA 2026/2027.',
        archived: false,
        archivedAt: null,
        createdAt: '13 Jul 2026 · 08:05',
        updatedAt: '13 Jul 2026 · 08:05',
      },
      {
        id: 'lg-2026-3b',
        name: 'Kelas III-B',
        gradeLevel: 'Kelas III',
        academicYearId: 'ay-2026-2027',
        homeroomTeacherId: 'tch-003',
        maxCapacity: 28,
        status: 'AKTIF',
        notes: 'Rombel paralel B tingkat III TA 2026/2027.',
        archived: false,
        archivedAt: null,
        createdAt: '13 Jul 2026 · 08:10',
        updatedAt: '13 Jul 2026 · 08:10',
      },
      {
        id: 'lg-2026-4a',
        name: 'Kelas IV-A',
        gradeLevel: 'Kelas IV',
        academicYearId: 'ay-2026-2027',
        homeroomTeacherId: 'tch-004',
        maxCapacity: 28,
        status: 'AKTIF',
        notes: 'Rombel tingkat IV Fase B TA 2026/2027.',
        archived: false,
        archivedAt: null,
        createdAt: '13 Jul 2026 · 08:15',
        updatedAt: '13 Jul 2026 · 08:15',
      },
      {
        id: 'lg-2025-2a',
        name: 'Kelas II-A',
        gradeLevel: 'Kelas II',
        academicYearId: 'ay-2025-2026',
        homeroomTeacherId: 'tch-002',
        maxCapacity: 28,
        status: 'NONAKTIF',
        notes: 'Rombel historis tahun ajaran 2025/2026 (selesai).',
        archived: false,
        archivedAt: null,
        createdAt: '14 Jul 2025 · 08:00',
        updatedAt: '19 Jun 2026 · 14:00',
      },
      {
        id: 'lg-2025-6a',
        name: 'Kelas VI-A',
        gradeLevel: 'Kelas VI',
        academicYearId: 'ay-2025-2026',
        homeroomTeacherId: 'tch-004',
        maxCapacity: 28,
        status: 'NONAKTIF',
        notes: 'Rombel kelulusan angkatan 2025/2026.',
        archived: false,
        archivedAt: null,
        createdAt: '14 Jul 2025 · 08:10',
        updatedAt: '19 Jun 2026 · 14:15',
      },
    ],
    memberships: [
      // TA 2026/2027 active enrollments (referencing StudentService IDs only)
      {
        id: 'mem-2026-001',
        learningGroupId: 'lg-2026-1a',
        academicYearId: 'ay-2026-2027',
        studentId: 'std-008',
        joinedDate: '2026-07-13',
        leftDate: null,
        status: 'AKTIF',
        reason: 'Penempatan awal tahun ajaran 2026/2027',
        transferredFromGroupId: null,
        transferredToGroupId: null,
        recordedAt: '13 Jul 2026 · 08:20',
        recordedBy: 'Hendra Wijaya, S.Kom.',
      },
      {
        id: 'mem-2026-002',
        learningGroupId: 'lg-2026-1a',
        academicYearId: 'ay-2026-2027',
        studentId: 'std-009',
        joinedDate: '2026-07-13',
        leftDate: null,
        status: 'AKTIF',
        reason: 'Penempatan awal tahun ajaran 2026/2027',
        transferredFromGroupId: null,
        transferredToGroupId: null,
        recordedAt: '13 Jul 2026 · 08:22',
        recordedBy: 'Hendra Wijaya, S.Kom.',
      },
      {
        id: 'mem-2026-003',
        learningGroupId: 'lg-2026-3a',
        academicYearId: 'ay-2026-2027',
        studentId: 'std-001',
        joinedDate: '2026-07-13',
        leftDate: null,
        status: 'AKTIF',
        reason: 'Kenaikan kelas dari Kelas II-A TA 2025/2026',
        transferredFromGroupId: null,
        transferredToGroupId: null,
        recordedAt: '13 Jul 2026 · 08:25',
        recordedBy: 'Hendra Wijaya, S.Kom.',
      },
      {
        id: 'mem-2026-004',
        learningGroupId: 'lg-2026-3a',
        academicYearId: 'ay-2026-2027',
        studentId: 'std-002',
        joinedDate: '2026-07-13',
        leftDate: null,
        status: 'AKTIF',
        reason: 'Kenaikan kelas dari Kelas II-A TA 2025/2026',
        transferredFromGroupId: null,
        transferredToGroupId: null,
        recordedAt: '13 Jul 2026 · 08:26',
        recordedBy: 'Hendra Wijaya, S.Kom.',
      },
      {
        id: 'mem-2026-005',
        learningGroupId: 'lg-2026-3b',
        academicYearId: 'ay-2026-2027',
        studentId: 'std-004',
        joinedDate: '2026-07-13',
        leftDate: null,
        status: 'AKTIF',
        reason: 'Penempatan siswa pindahan tahun ajaran 2026/2027',
        transferredFromGroupId: null,
        transferredToGroupId: null,
        recordedAt: '13 Jul 2026 · 08:28',
        recordedBy: 'Hendra Wijaya, S.Kom.',
      },
      {
        id: 'mem-2026-006',
        learningGroupId: 'lg-2026-4a',
        academicYearId: 'ay-2026-2027',
        studentId: 'std-003',
        joinedDate: '2026-07-13',
        leftDate: null,
        status: 'AKTIF',
        reason: 'Penempatan awal tahun ajaran 2026/2027',
        transferredFromGroupId: null,
        transferredToGroupId: null,
        recordedAt: '13 Jul 2026 · 08:30',
        recordedBy: 'Hendra Wijaya, S.Kom.',
      },
      // TA 2025/2026 historical completed memberships
      {
        id: 'mem-2025-001',
        learningGroupId: 'lg-2025-2a',
        academicYearId: 'ay-2025-2026',
        studentId: 'std-001',
        joinedDate: '2025-07-14',
        leftDate: '2026-06-19',
        status: 'KELUAR',
        reason: 'Menyelesaikan tahun ajaran 2025/2026 (naik kelas)',
        transferredFromGroupId: null,
        transferredToGroupId: null,
        recordedAt: '19 Jun 2026 · 14:00',
        recordedBy: 'Hendra Wijaya, S.Kom.',
      },
      {
        id: 'mem-2025-002',
        learningGroupId: 'lg-2025-2a',
        academicYearId: 'ay-2025-2026',
        studentId: 'std-002',
        joinedDate: '2025-07-14',
        leftDate: '2026-06-19',
        status: 'KELUAR',
        reason: 'Menyelesaikan tahun ajaran 2025/2026 (naik kelas)',
        transferredFromGroupId: null,
        transferredToGroupId: null,
        recordedAt: '19 Jun 2026 · 14:00',
        recordedBy: 'Hendra Wijaya, S.Kom.',
      },
      {
        id: 'mem-2025-003',
        learningGroupId: 'lg-2025-6a',
        academicYearId: 'ay-2025-2026',
        studentId: 'std-005',
        joinedDate: '2025-07-14',
        leftDate: '2026-06-19',
        status: 'KELUAR',
        reason: 'Lulus satuan pendidikan tahun ajaran 2025/2026',
        transferredFromGroupId: null,
        transferredToGroupId: null,
        recordedAt: '19 Jun 2026 · 14:15',
        recordedBy: 'Hendra Wijaya, S.Kom.',
      },
    ],
    auditLogs: [
      {
        id: 'lgaud-seed-001',
        timestampIso: '2026-07-13T01:30:00.000Z',
        timestampLabel: '13 Jul 2026 · 08:30',
        actionType: 'TAMBAH_ROMBEL',
        actionLabel: 'Penambahan Rombongan Belajar',
        targetGroupId: 'lg-2026-3a',
        targetGroupName: 'Kelas III-A',
        actorName: 'Hendra Wijaya, S.Kom.',
        actorRole: 'Administrator Lembaga',
        summary:
          'Penetapan struktur awal 4 rombongan belajar aktif untuk TA 2026/2027 beserta pemetaan wali kelas.',
        changes: [
          {
            field: 'name',
            label: 'Nama Rombongan Belajar',
            before: '—',
            after: 'Kelas III-A',
          },
          {
            field: 'academicYearId',
            label: 'Tahun Ajaran',
            before: '—',
            after: '2026/2027',
          },
          {
            field: 'homeroomTeacherId',
            label: 'Wali Kelas',
            before: '—',
            after: 'Siti Rahmawati, S.Pd.',
          },
          {
            field: 'maxCapacity',
            label: 'Kapasitas Maksimal',
            before: '—',
            after: '28 siswa',
          },
        ],
      },
    ],
  };
}

function isValidPersistedState(
  value: unknown
): value is LearningGroupModuleState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<LearningGroupModuleState>;
  return (
    Array.isArray(candidate.groups) &&
    Array.isArray(candidate.memberships) &&
    Array.isArray(candidate.auditLogs)
  );
}

export class LocalStorageLearningGroupRepository
  implements LearningGroupRepository
{
  private readonly storageKey: string;

  constructor(storageKey = LEARNING_GROUP_STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  load(): LearningGroupModuleState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createSeedLearningGroupState();
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        const seed = createSeedLearningGroupState();
        this.save(seed);
        return seed;
      }
      const parsed: unknown = JSON.parse(raw);
      if (isValidPersistedState(parsed)) {
        return parsed;
      }
    } catch {
      // Fallback cleanly to seed if storage is inaccessible or malformed
    }
    const seed = createSeedLearningGroupState();
    this.save(seed);
    return seed;
  }

  save(state: LearningGroupModuleState): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // Ignore quota errors in sandboxed/private preview environments
    }
  }

  reset(): LearningGroupModuleState {
    const seed = createSeedLearningGroupState();
    this.save(seed);
    return seed;
  }
}
