import type { ModuleId, NavGroup, NavItem } from '../types/navigation';

export const OPERATIONAL_NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    path: '/dashboard',
    label: 'Dashboard',
    group: 'utama',
    groupLabel: 'Utama',
    description: 'Ringkasan operasional lembaga, kapasitas akun, dan progres administrasi pembelajaran.',
    iconName: 'LayoutDashboard',
  },
  {
    id: 'institution',
    path: '/manajemen-lembaga',
    label: 'Manajemen Lembaga',
    group: 'kelembagaan',
    groupLabel: 'Master & Kelembagaan',
    description: 'Identitas satuan pendidikan, konfigurasi jenjang, tahun ajaran aktif, dan kuota akun.',
    iconName: 'Building2',
  },
  {
    id: 'teachers',
    path: '/data-guru',
    label: 'Data Guru',
    group: 'kelembagaan',
    groupLabel: 'Master & Kelembagaan',
    description: 'Direktori pendidik, jenis penugasan, wali kelas, dan status keaktifan akun lembaga.',
    iconName: 'Users',
  },
  {
    id: 'students',
    path: '/data-peserta-didik',
    label: 'Data Peserta Didik',
    group: 'kelembagaan',
    groupLabel: 'Master & Kelembagaan',
    description: 'Buku induk peserta didik simulasi, integritas NISN, dan riwayat status keaktifan.',
    iconName: 'GraduationCap',
  },
  {
    id: 'learning-groups',
    path: '/rombongan-belajar',
    label: 'Rombongan Belajar',
    group: 'kelembagaan',
    groupLabel: 'Master & Kelembagaan',
    description: 'Pengelolaan kelas/rombongan belajar, distribusi peserta didik, dan wali kelas.',
    iconName: 'Layers',
  },
  {
    id: 'curriculum',
    path: '/kurikulum',
    label: 'Kurikulum',
    group: 'kurikulum',
    groupLabel: 'Kurikulum & Pembelajaran',
    description: 'Induk struktur kurikulum, Upload Dokumen Resmi, Pustaka Dokumen, Document Reader, dan Ekstraksi & Pemetaan CP.',
    iconName: 'BookOpen',
  },
  {
    id: 'cp',
    path: '/capaian-pembelajaran',
    label: 'Capaian Pembelajaran (CP)',
    shortLabel: 'Capaian Pembelajaran',
    group: 'kurikulum',
    groupLabel: 'Kurikulum & Pembelajaran',
    description: 'Validasi & Persetujuan kandidat CP hasil ekstraksi dokumen serta pengelolaan Master CP multi-versi.',
    iconName: 'Target',
  },
  {
    id: 'tp',
    path: '/tujuan-pembelajaran',
    label: 'Tujuan Pembelajaran (TP)',
    shortLabel: 'Tujuan Pembelajaran',
    group: 'kurikulum',
    groupLabel: 'Kurikulum & Pembelajaran',
    description: 'Automatic TP Generator lokal (0-token AI) dari Master CP dan pengelolaan Master TP siap ATP.',
    iconName: 'ListChecks',
  },
  {
    id: 'atp',
    path: '/alur-tujuan-pembelajaran',
    label: 'Alur Tujuan Pembelajaran (ATP)',
    shortLabel: 'Alur Tujuan (ATP)',
    group: 'kurikulum',
    groupLabel: 'Kurikulum & Pembelajaran',
    description: 'Pengurutan alur Master TP per semester, estimasi jam pelajaran (JP), dan pemetaan fase.',
    iconName: 'GitBranch',
  },
  {
    id: 'assessment',
    path: '/penilaian',
    label: 'Penilaian',
    group: 'asesmen',
    groupLabel: 'Asesmen & Pelaporan',
    description: 'Perencanaan dan pencatatan asesmen diagnostik, formatif, dan sumatif berbasis TP.',
    iconName: 'ClipboardCheck',
  },
  {
    id: 'grade-processing',
    path: '/pengolahan-nilai',
    label: 'Pengolahan Nilai',
    group: 'asesmen',
    groupLabel: 'Asesmen & Pelaporan',
    description: 'Rekapitulasi nilai formatif dan sumatif, predikat capaian, dan penguncian lembar nilai.',
    iconName: 'Calculator',
  },
  {
    id: 'report-cards',
    path: '/raport',
    label: 'Raport',
    group: 'asesmen',
    groupLabel: 'Asesmen & Pelaporan',
    description: 'Pratinjau narasi capaian deterministik 4 bagian, snapshot final, dan ekspor dokumen.',
    iconName: 'FileSpreadsheet',
  },
  {
    id: 'administration',
    path: '/administrasi',
    label: 'Administrasi',
    group: 'sistem',
    groupLabel: 'Administrasi & Sistem',
    description: 'Arsip jurnal mengajar, modul/RPM, kalender akademik, dan dokumen administratif guru.',
    iconName: 'FolderKanban',
  },
  {
    id: 'settings',
    path: '/pengaturan',
    label: 'Pengaturan',
    group: 'sistem',
    groupLabel: 'Administrasi & Sistem',
    description: 'Preferensi fondasi UI, simulasi state komponen Design System, dan informasi arsitektur.',
    iconName: 'Settings',
  },
];

export const PHASE0_REFERENCE_ITEM: NavItem = {
  id: 'phase0-reference',
  path: '/phase-0-referensi',
  label: 'Phase 0 PoC & Governance',
  group: 'sistem',
  groupLabel: 'Referensi Teknis',
  description: 'Akses baca ke workbench Phase 0 PoC, laporan audit kelayakan, analisis O-13, dan dokumen governance.',
  iconName: 'FlaskConical',
};

export const ALL_NAV_ITEMS: NavItem[] = [
  ...OPERATIONAL_NAV_ITEMS,
  PHASE0_REFERENCE_ITEM,
];

const GROUP_ORDER: Array<{ id: NavGroup['id']; label: string }> = [
  { id: 'utama', label: 'Utama' },
  { id: 'kelembagaan', label: 'Master & Kelembagaan' },
  { id: 'kurikulum', label: 'Kurikulum & Pembelajaran' },
  { id: 'asesmen', label: 'Asesmen & Pelaporan' },
  { id: 'sistem', label: 'Administrasi & Sistem' },
];

export const NAV_GROUPS: NavGroup[] = GROUP_ORDER.map((group) => ({
  id: group.id,
  label: group.label,
  items: OPERATIONAL_NAV_ITEMS.filter((item) => item.group === group.id),
}));

export function getNavItemById(id: ModuleId): NavItem {
  return ALL_NAV_ITEMS.find((item) => item.id === id) ?? OPERATIONAL_NAV_ITEMS[0];
}

export function getModuleIdByPath(pathname: string): ModuleId {
  const normalized = pathname.replace(/\/+$/, '') || '/dashboard';
  const found = ALL_NAV_ITEMS.find((item) => item.path === normalized);
  return found ? found.id : 'dashboard';
}
