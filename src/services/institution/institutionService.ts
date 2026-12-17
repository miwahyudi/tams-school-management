import type { InstitutionProfile } from '../../types/domain';
import type {
  AcademicYearRecord,
  CreateAcademicYearInput,
  FieldChangeDiff,
  InstitutionAuditActionType,
  InstitutionAuditEntry,
  InstitutionModuleState,
  InstitutionProfileDetails,
  PrincipalIdentity,
  SemesterName,
  SemesterRecord,
  ValidationErrors,
} from '../../types/institution';
import {
  LocalStorageInstitutionRepository,
  type InstitutionRepository,
} from './institutionRepository';
import {
  PRINCIPAL_FIELD_LABELS,
  PROFILE_FIELD_LABELS,
  computeFieldDiffs,
  hasErrors,
  validateInstitutionProfile,
  validateNewAcademicYear,
  validatePrincipalIdentity,
} from './institutionValidation';

export interface AuditActor {
  name: string;
  roleLabel: string;
}

export interface MutationResult<T = InstitutionModuleState> {
  ok: boolean;
  state: T;
  errors?: ValidationErrors;
  message?: string;
}

const ACTION_LABELS: Record<InstitutionAuditActionType, string> = {
  UBAH_PROFIL_LEMBAGA: 'Perubahan Profil Lembaga',
  UBAH_KEPALA_SEKOLAH: 'Perubahan Identitas Kepala Sekolah',
  TAMBAH_TAHUN_AJARAN: 'Penambahan Tahun Ajaran',
  AKTIFKAN_TAHUN_AJARAN: 'Pergantian Tahun Ajaran Aktif',
  GANTI_SEMESTER_AKTIF: 'Pergantian Semester Aktif',
};

function formatNowLabel(now: Date): string {
  const datePart = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);
  const timePart = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return `${datePart} · ${timePart}`;
}

function buildAuditEntry(params: {
  actionType: InstitutionAuditActionType;
  actor: AuditActor;
  summary: string;
  changes: FieldChangeDiff[];
}): InstitutionAuditEntry {
  const now = new Date();
  const beforeSnapshot: Record<string, string> = {};
  const afterSnapshot: Record<string, string> = {};

  params.changes.forEach((diff) => {
    beforeSnapshot[diff.label] = diff.before;
    afterSnapshot[diff.label] = diff.after;
  });

  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestampIso: now.toISOString(),
    timestampLabel: formatNowLabel(now),
    actionType: params.actionType,
    actionLabel: ACTION_LABELS[params.actionType],
    actorName: params.actor.name,
    actorRole: params.actor.roleLabel,
    summary: params.summary,
    beforeSnapshot,
    afterSnapshot,
    changes: params.changes,
  };
}

function toProfileComparable(
  profile: InstitutionProfileDetails
): Record<keyof typeof PROFILE_FIELD_LABELS, string> {
  return {
    name: profile.name,
    npsn: profile.npsn,
    level: profile.level,
    schoolStatus: profile.schoolStatus === 'NEGERI' ? 'Negeri' : 'Swasta',
    address: profile.address,
    village: profile.village,
    subDistrict: profile.subDistrict,
    regencyCity: profile.regencyCity,
    province: profile.province,
    postalCode: profile.postalCode,
    email: profile.email,
    phone: profile.phone,
    website: profile.website,
  };
}

function toPrincipalComparable(
  principal: PrincipalIdentity
): Record<keyof typeof PRINCIPAL_FIELD_LABELS, string> {
  return {
    name: principal.name,
    nip: principal.nip,
    phone: principal.phone,
    email: principal.email,
  };
}

function deriveMidpointDates(startDate: string, endDate: string): {
  ganjilEnd: string;
  genapStart: string;
} {
  const startYear = Number(startDate.slice(0, 4)) || new Date().getFullYear();
  const endYear = Number(endDate.slice(0, 4)) || startYear + 1;
  return {
    ganjilEnd: `${startYear}-12-18`,
    genapStart: `${endYear}-01-04`,
  };
}

type StateListener = (state: InstitutionModuleState) => void;

export class InstitutionService {
  private readonly repository: InstitutionRepository;
  private state: InstitutionModuleState;
  private readonly listeners = new Set<StateListener>();

  constructor(repository: InstitutionRepository) {
    this.repository = repository;
    this.state = this.repository.load();
  }

  getState(): InstitutionModuleState {
    return this.state;
  }

  getActiveAcademicYear(): AcademicYearRecord {
    return (
      this.state.academicYears.find(
        (ay) => ay.id === this.state.activeAcademicYearId
      ) ?? this.state.academicYears[0]
    );
  }

  /**
   * Projects Sprint 1 rich state to the compact InstitutionProfile consumed by AppShell & Dashboard.
   */
  getShellSummary(): InstitutionProfile {
    const { profile, principal, activeSemester } = this.state;
    const activeYear = this.getActiveAcademicYear();
    return {
      id: profile.id,
      name: profile.name,
      npsn: profile.npsn,
      level: profile.level,
      address: `${profile.address}, ${profile.village}`,
      district: `${profile.subDistrict}, ${profile.regencyCity}`,
      province: profile.province,
      principalName: principal.name,
      email: profile.email,
      activeAcademicYear: activeYear?.year ?? '2026/2027',
      activeSemester,
      accountCapacityLimit: profile.accountCapacityLimit,
      registeredAccounts: profile.registeredAccounts,
      activeAccounts: profile.activeAccounts,
    };
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private commit(nextState: InstitutionModuleState): InstitutionModuleState {
    this.state = nextState;
    this.repository.save(nextState);
    this.listeners.forEach((listener) => listener(nextState));
    return nextState;
  }

  previewProfileDiff(draft: InstitutionProfileDetails): FieldChangeDiff[] {
    // Enforce locked installation level even during diff preview
    const sanitized: InstitutionProfileDetails = {
      ...draft,
      level: this.state.profile.level,
    };
    return computeFieldDiffs(
      toProfileComparable(this.state.profile),
      toProfileComparable(sanitized),
      PROFILE_FIELD_LABELS
    );
  }

  previewPrincipalDiff(draft: PrincipalIdentity): FieldChangeDiff[] {
    return computeFieldDiffs(
      toPrincipalComparable(this.state.principal),
      toPrincipalComparable(draft),
      PRINCIPAL_FIELD_LABELS
    );
  }

  updateProfile(
    draft: InstitutionProfileDetails,
    actor: AuditActor
  ): MutationResult {
    // Installation level is strictly locked to the existing installation value
    const normalized: InstitutionProfileDetails = {
      ...this.state.profile,
      name: draft.name.trim(),
      npsn: draft.npsn.trim(),
      level: this.state.profile.level,
      schoolStatus: draft.schoolStatus,
      address: draft.address.trim(),
      village: draft.village.trim(),
      subDistrict: draft.subDistrict.trim(),
      regencyCity: draft.regencyCity.trim(),
      province: draft.province.trim(),
      postalCode: draft.postalCode.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      website: draft.website.trim(),
    };

    const errors = validateInstitutionProfile(normalized);
    if (hasErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message: 'Periksa kembali kolom profil lembaga yang belum valid.',
      };
    }

    const diffs = computeFieldDiffs(
      toProfileComparable(this.state.profile),
      toProfileComparable(normalized),
      PROFILE_FIELD_LABELS
    );

    if (diffs.length === 0) {
      return {
        ok: false,
        state: this.state,
        message: 'Tidak ada perubahan data profil lembaga untuk disimpan.',
      };
    }

    const auditEntry = buildAuditEntry({
      actionType: 'UBAH_PROFIL_LEMBAGA',
      actor,
      summary: `Memperbarui ${diffs.length} atribut profil lembaga (${diffs
        .map((d) => d.label)
        .slice(0, 3)
        .join(', ')}${diffs.length > 3 ? ', …' : ''}).`,
      changes: diffs,
    });

    const nextState = this.commit({
      ...this.state,
      profile: normalized,
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: 'Profil lembaga berhasil diperbarui dan dicatat pada audit perubahan.',
    };
  }

  updatePrincipal(
    draft: PrincipalIdentity,
    actor: AuditActor
  ): MutationResult {
    const normalized: PrincipalIdentity = {
      name: draft.name.trim(),
      nip: draft.nip.trim(),
      phone: draft.phone.trim(),
      email: draft.email.trim(),
    };

    const errors = validatePrincipalIdentity(normalized);
    if (hasErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message: 'Periksa kembali kolom identitas kepala sekolah yang belum valid.',
      };
    }

    const diffs = computeFieldDiffs(
      toPrincipalComparable(this.state.principal),
      toPrincipalComparable(normalized),
      PRINCIPAL_FIELD_LABELS
    );

    if (diffs.length === 0) {
      return {
        ok: false,
        state: this.state,
        message: 'Tidak ada perubahan data kepala sekolah untuk disimpan.',
      };
    }

    const auditEntry = buildAuditEntry({
      actionType: 'UBAH_KEPALA_SEKOLAH',
      actor,
      summary: `Memperbarui identitas kepala sekolah (${diffs
        .map((d) => d.label)
        .join(', ')}).`,
      changes: diffs,
    });

    const nextState = this.commit({
      ...this.state,
      principal: normalized,
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: 'Identitas kepala sekolah berhasil diperbarui.',
    };
  }

  addAcademicYear(
    input: CreateAcademicYearInput,
    actor: AuditActor
  ): MutationResult {
    const errors = validateNewAcademicYear(input, this.state.academicYears);
    if (hasErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message: 'Data tahun ajaran baru belum valid.',
      };
    }

    const year = input.year.trim();
    const id = `ay-${year.replace('/', '-')}`;
    const newYear: AcademicYearRecord = {
      id,
      year,
      startDate: input.startDate,
      endDate: input.endDate,
      status: 'TERJADWAL',
      activatedAt: null,
      rombelCount: 0,
      studentCount: 0,
      notes: input.notes?.trim() || 'Tahun ajaran terjadwal baru.',
    };

    const { ganjilEnd, genapStart } = deriveMidpointDates(
      input.startDate,
      input.endDate
    );

    const newSemesters: SemesterRecord[] = [
      {
        id: `sem-${year.replace('/', '-')}-ganjil`,
        academicYearId: id,
        academicYear: year,
        name: 'Ganjil',
        startDate: input.startDate,
        endDate: ganjilEnd,
        status: 'TERJADWAL',
        activatedAt: null,
      },
      {
        id: `sem-${year.replace('/', '-')}-genap`,
        academicYearId: id,
        academicYear: year,
        name: 'Genap',
        startDate: genapStart,
        endDate: input.endDate,
        status: 'TERJADWAL',
        activatedAt: null,
      },
    ];

    const auditEntry = buildAuditEntry({
      actionType: 'TAMBAH_TAHUN_AJARAN',
      actor,
      summary: `Menambahkan tahun ajaran baru ${year} (Semester Ganjil & Genap terjadwal).`,
      changes: [
        {
          field: 'academicYear',
          label: 'Tahun Ajaran Baru',
          before: '—',
          after: `${year} (${input.startDate} s.d. ${input.endDate})`,
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      academicYears: [newYear, ...this.state.academicYears],
      semesters: [...newSemesters, ...this.state.semesters],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Tahun ajaran ${year} berhasil ditambahkan.`,
    };
  }

  setActiveAcademicYear(
    targetAcademicYearId: string,
    actor: AuditActor
  ): MutationResult {
    const target = this.state.academicYears.find(
      (ay) => ay.id === targetAcademicYearId
    );
    if (!target) {
      return {
        ok: false,
        state: this.state,
        message: 'Tahun ajaran tujuan tidak ditemukan.',
      };
    }

    if (target.id === this.state.activeAcademicYearId) {
      return {
        ok: false,
        state: this.state,
        message: `Tahun ajaran ${target.year} sudah berstatus aktif.`,
      };
    }

    const previousYear = this.getActiveAcademicYear();
    const previousSemester = this.state.activeSemester;
    const nowLabel = formatNowLabel(new Date());

    const updatedYears: AcademicYearRecord[] = this.state.academicYears.map(
      (ay) => {
        if (ay.id === target.id) {
          return { ...ay, status: 'AKTIF', activatedAt: nowLabel };
        }
        if (ay.status === 'AKTIF') {
          return { ...ay, status: 'ARSIP' };
        }
        return ay;
      }
    );

    const updatedSemesters: SemesterRecord[] = this.state.semesters.map(
      (sem) => {
        if (sem.academicYearId === target.id) {
          if (sem.name === 'Ganjil') {
            return { ...sem, status: 'AKTIF', activatedAt: nowLabel };
          }
          return { ...sem, status: 'TERJADWAL' };
        }
        if (sem.status === 'AKTIF') {
          return { ...sem, status: 'SELESAI' };
        }
        return sem;
      }
    );

    const auditEntry = buildAuditEntry({
      actionType: 'AKTIFKAN_TAHUN_AJARAN',
      actor,
      summary: `Mengalihkan tahun ajaran aktif dari ${previousYear?.year ?? '—'} ke ${target.year} (Semester Ganjil).`,
      changes: [
        {
          field: 'activeAcademicYear',
          label: 'Tahun Ajaran Aktif',
          before: previousYear?.year ?? '—',
          after: target.year,
        },
        {
          field: 'activeSemester',
          label: 'Semester Aktif',
          before: previousSemester,
          after: 'Ganjil',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      activeAcademicYearId: target.id,
      activeSemester: 'Ganjil',
      academicYears: updatedYears,
      semesters: updatedSemesters,
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Tahun ajaran ${target.year} (Semester Ganjil) kini ditetapkan aktif.`,
    };
  }

  setActiveSemester(
    targetSemester: SemesterName,
    actor: AuditActor
  ): MutationResult {
    if (targetSemester === this.state.activeSemester) {
      return {
        ok: false,
        state: this.state,
        message: `Semester ${targetSemester} sudah berstatus aktif.`,
      };
    }

    const activeYear = this.getActiveAcademicYear();
    const previousSemester = this.state.activeSemester;
    const nowLabel = formatNowLabel(new Date());

    const updatedSemesters: SemesterRecord[] = this.state.semesters.map(
      (sem) => {
        if (sem.academicYearId !== activeYear.id) return sem;
        if (sem.name === targetSemester) {
          return { ...sem, status: 'AKTIF', activatedAt: nowLabel };
        }
        return {
          ...sem,
          status: targetSemester === 'Genap' ? 'SELESAI' : 'TERJADWAL',
        };
      }
    );

    const auditEntry = buildAuditEntry({
      actionType: 'GANTI_SEMESTER_AKTIF',
      actor,
      summary: `Mengubah semester aktif TA ${activeYear.year} dari ${previousSemester} ke ${targetSemester}.`,
      changes: [
        {
          field: 'activeSemester',
          label: `Semester Aktif (${activeYear.year})`,
          before: previousSemester,
          after: targetSemester,
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      activeSemester: targetSemester,
      semesters: updatedSemesters,
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      message: `Semester aktif TA ${activeYear.year} diubah ke Semester ${targetSemester}.`,
    };
  }

  resetToSeed(): InstitutionModuleState {
    const seed = this.repository.reset();
    this.state = seed;
    this.listeners.forEach((listener) => listener(seed));
    return seed;
  }
}

export const institutionService = new InstitutionService(
  new LocalStorageInstitutionRepository()
);
