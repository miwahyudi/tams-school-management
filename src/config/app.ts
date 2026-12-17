import type { MockUserProfile } from '../types/domain';

export const APP_CONFIG = {
  shortName: 'TAMS',
  fullName: 'Teacher Administration Management System',
  frameworkBaseline: 'Baseline Arsitektur v2.4',
  modeLabel: 'Fondasi UI · Data Simulasi',
  defaultAccountCapacity: 100,
  concurrentTargetUsers: 50,
} as const;

export const MOCK_PROFILES: MockUserProfile[] = [
  {
    id: 'mock-admin-01',
    name: 'Hendra Wijaya, S.Kom.',
    email: 'admin.simulasi@sdn-percontohan01.sch.id',
    role: 'ADMINISTRATOR',
    roleLabel: 'Administrator Lembaga',
    nipOrCode: 'ADM-001',
    assignmentSummary: 'Pengelolaan konfigurasi lembaga, akun, dan periode akademik',
  },
  {
    id: 'mock-kepsek-01',
    name: 'Dra. Ratna Kusuma Dewi, M.Pd.',
    email: 'kepsek.simulasi@sdn-percontohan01.sch.id',
    role: 'KEPALA_SEKOLAH',
    roleLabel: 'Kepala Sekolah',
    nipOrCode: '197405121999032004',
    assignmentSummary: 'Supervisi kurikulum, validasi nilai, dan persetujuan raport',
  },
  {
    id: 'mock-guru-01',
    name: 'Siti Rahmawati, S.Pd.',
    email: 'siti.rahmawati@sdn-percontohan01.sch.id',
    role: 'GURU',
    roleLabel: 'Guru Kelas IV-A',
    nipOrCode: '198809152015042001',
    assignmentSummary: 'Wali Kelas IV-A · Pengampu Matematika & IPAS',
  },
];
