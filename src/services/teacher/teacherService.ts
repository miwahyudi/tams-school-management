import type { FieldChangeDiff } from '../../types/institution';
import type {
  EmploymentStatus,
  TeacherAccountStatus,
  TeacherAuditActionType,
  TeacherAuditEntry,
  TeacherFormInput,
  TeacherModuleState,
  TeacherProfileRecord,
  TeacherSummaryStats,
  TeacherValidationErrors,
} from '../../types/teacher';
import {
  institutionService,
  type AuditActor,
} from '../institution/institutionService';
import {
  LocalStorageTeacherRepository,
  type TeacherRepository,
} from './teacherRepository';
import {
  buildCreateTeacherPreviewDiffs,
  computeTeacherDiffs,
  formatTeacherStatusLabel,
  hasTeacherErrors,
  normalizeTeacherInput,
  validateTeacherInput,
} from './teacherValidation';

export interface TeacherMutationResult {
  ok: boolean;
  state: TeacherModuleState;
  record?: TeacherProfileRecord;
  errors?: TeacherValidationErrors;
  message?: string;
}

const AUDIT_ACTION_LABELS: Record<TeacherAuditActionType, string> = {
  TAMBAH_GURU: 'Penambahan Data Guru',
  UBAH_DATA_GURU: 'Perubahan Data Guru',
  UBAH_STATUS_GURU: 'Perubahan Status Guru',
  ARSIPKAN_GURU: 'Pengarsipan Data Guru',
  PULIHKAN_GURU: 'Pemulihan Data Guru',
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
  actionType: TeacherAuditActionType;
  targetTeacherId: string;
  targetTeacherName: string;
  actor: AuditActor;
  summary: string;
  changes: FieldChangeDiff[];
}): TeacherAuditEntry {
  const now = new Date();
  return {
    id: `taud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestampIso: now.toISOString(),
    timestampLabel: formatNowLabel(now),
    actionType: params.actionType,
    actionLabel: AUDIT_ACTION_LABELS[params.actionType],
    targetTeacherId: params.targetTeacherId,
    targetTeacherName: params.targetTeacherName,
    actorName: params.actor.name,
    actorRole: params.actor.roleLabel,
    summary: params.summary,
    changes: params.changes,
  };
}

type TeacherListener = (state: TeacherModuleState) => void;

export class TeacherService {
  private readonly repository: TeacherRepository;
  private state: TeacherModuleState;
  private readonly listeners = new Set<TeacherListener>();

  constructor(repository: TeacherRepository) {
    this.repository = repository;
    this.state = this.repository.load();
  }

  getState(): TeacherModuleState {
    return this.state;
  }

  subscribe(listener: TeacherListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private commit(nextState: TeacherModuleState): TeacherModuleState {
    this.state = nextState;
    this.repository.save(nextState);
    this.listeners.forEach((listener) => listener(nextState));
    return nextState;
  }

  getSummaryStats(): TeacherSummaryStats {
    const activeList = this.state.teachers.filter((t) => !t.archived);
    const archivedList = this.state.teachers.filter((t) => t.archived);
    const byEmploymentStatus: Record<EmploymentStatus, number> = {
      PNS: 0,
      PPPK: 0,
      GTY: 0,
      GTT_HONORER: 0,
    };

    activeList.forEach((teacher) => {
      byEmploymentStatus[teacher.employmentStatus] += 1;
    });

    const institutionCapacityLimit =
      institutionService.getState().profile.accountCapacityLimit;

    return {
      totalRegistered: activeList.length,
      activeCount: activeList.filter((t) => t.status === 'AKTIF').length,
      inactiveCount: activeList.filter((t) => t.status === 'NONAKTIF').length,
      archivedCount: archivedList.length,
      byEmploymentStatus,
      institutionCapacityLimit,
    };
  }

  validateDraft(
    input: TeacherFormInput,
    editingTeacherId?: string
  ): TeacherValidationErrors {
    return validateTeacherInput(input, this.state.teachers, editingTeacherId);
  }

  previewCreateDiffs(input: TeacherFormInput): FieldChangeDiff[] {
    return buildCreateTeacherPreviewDiffs(input);
  }

  previewUpdateDiffs(
    teacherId: string,
    input: TeacherFormInput
  ): FieldChangeDiff[] {
    const existing = this.state.teachers.find((t) => t.id === teacherId);
    if (!existing) return [];
    return computeTeacherDiffs(existing, input);
  }

  createTeacher(
    rawInput: TeacherFormInput,
    actor: AuditActor
  ): TeacherMutationResult {
    const errors = this.validateDraft(rawInput);
    if (hasTeacherErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message: 'Periksa kembali kolom wajib dan pastikan NIP/NUPTK/Email tidak duplikat.',
      };
    }

    const normalized = normalizeTeacherInput(rawInput);
    const nowLabel = formatNowLabel(new Date());
    const created: TeacherProfileRecord = {
      ...normalized,
      id: `tch-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      archived: false,
      archivedAt: null,
      createdAt: nowLabel,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'TAMBAH_GURU',
      targetTeacherId: created.id,
      targetTeacherName: created.fullName,
      actor,
      summary: `Menambahkan data guru baru ${created.fullName} (${created.positionTitle}).`,
      changes: buildCreateTeacherPreviewDiffs(normalized),
    });

    const nextState = this.commit({
      teachers: [created, ...this.state.teachers],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      record: created,
      message: `Data guru ${created.fullName} berhasil ditambahkan.`,
    };
  }

  updateTeacher(
    teacherId: string,
    rawInput: TeacherFormInput,
    actor: AuditActor
  ): TeacherMutationResult {
    const existing = this.state.teachers.find((t) => t.id === teacherId);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Data guru yang akan diubah tidak ditemukan.',
      };
    }

    const errors = this.validateDraft(rawInput, teacherId);
    if (hasTeacherErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message: 'Periksa kembali kolom yang belum valid atau terindikasi duplikat.',
      };
    }

    const normalized = normalizeTeacherInput(rawInput);
    const diffs = computeTeacherDiffs(existing, normalized);
    if (diffs.length === 0) {
      return {
        ok: false,
        state: this.state,
        message: 'Tidak ada perubahan data guru untuk disimpan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: TeacherProfileRecord = {
      ...existing,
      ...normalized,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'UBAH_DATA_GURU',
      targetTeacherId: updated.id,
      targetTeacherName: updated.fullName,
      actor,
      summary: `Memperbarui ${diffs.length} atribut data guru ${updated.fullName} (${diffs
        .map((d) => d.label)
        .slice(0, 3)
        .join(', ')}${diffs.length > 3 ? ', …' : ''}).`,
      changes: diffs,
    });

    const nextState = this.commit({
      teachers: this.state.teachers.map((item) =>
        item.id === teacherId ? updated : item
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      record: updated,
      message: `Perubahan data guru ${updated.fullName} berhasil disimpan.`,
    };
  }

  setTeacherStatus(
    teacherId: string,
    nextStatus: TeacherAccountStatus,
    actor: AuditActor
  ): TeacherMutationResult {
    const existing = this.state.teachers.find((t) => t.id === teacherId);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Data guru tidak ditemukan.',
      };
    }
    if (existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Pulihkan data guru dari arsip terlebih dahulu sebelum mengubah status.',
      };
    }
    if (existing.status === nextStatus) {
      return {
        ok: false,
        state: this.state,
        message: `Status guru sudah ${formatTeacherStatusLabel(nextStatus)}.`,
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: TeacherProfileRecord = {
      ...existing,
      status: nextStatus,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'UBAH_STATUS_GURU',
      targetTeacherId: updated.id,
      targetTeacherName: updated.fullName,
      actor,
      summary: `Mengubah status keaktifan ${updated.fullName} dari ${formatTeacherStatusLabel(
        existing.status
      )} menjadi ${formatTeacherStatusLabel(nextStatus)}.`,
      changes: [
        {
          field: 'status',
          label: 'Status Keaktifan',
          before: formatTeacherStatusLabel(existing.status),
          after: formatTeacherStatusLabel(nextStatus),
        },
      ],
    });

    const nextState = this.commit({
      teachers: this.state.teachers.map((item) =>
        item.id === teacherId ? updated : item
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      record: updated,
      message: `Status ${updated.fullName} diubah menjadi ${formatTeacherStatusLabel(nextStatus)}.`,
    };
  }

  archiveTeacher(teacherId: string, actor: AuditActor): TeacherMutationResult {
    const existing = this.state.teachers.find((t) => t.id === teacherId);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Data guru tidak ditemukan.',
      };
    }
    if (existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Data guru sudah berada di arsip.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: TeacherProfileRecord = {
      ...existing,
      archived: true,
      archivedAt: nowLabel,
      status: 'NONAKTIF',
      updatedAt: nowLabel,
    };

    const changes: FieldChangeDiff[] = [
      {
        field: 'archived',
        label: 'Status Arsip',
        before: 'Terdaftar',
        after: 'Diarsipkan',
      },
    ];
    if (existing.status !== 'NONAKTIF') {
      changes.push({
        field: 'status',
        label: 'Status Keaktifan',
        before: formatTeacherStatusLabel(existing.status),
        after: 'Nonaktif',
      });
    }

    const auditEntry = buildAuditEntry({
      actionType: 'ARSIPKAN_GURU',
      targetTeacherId: updated.id,
      targetTeacherName: updated.fullName,
      actor,
      summary: `Mengarsipkan data guru ${updated.fullName} dan menonaktifkan status keaktifannya.`,
      changes,
    });

    const nextState = this.commit({
      teachers: this.state.teachers.map((item) =>
        item.id === teacherId ? updated : item
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      record: updated,
      message: `Data guru ${updated.fullName} berhasil diarsipkan.`,
    };
  }

  restoreTeacher(teacherId: string, actor: AuditActor): TeacherMutationResult {
    const existing = this.state.teachers.find((t) => t.id === teacherId);
    if (!existing || !existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Data guru arsip tidak ditemukan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: TeacherProfileRecord = {
      ...existing,
      archived: false,
      archivedAt: null,
      status: 'AKTIF',
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'PULIHKAN_GURU',
      targetTeacherId: updated.id,
      targetTeacherName: updated.fullName,
      actor,
      summary: `Memulihkan data guru ${updated.fullName} dari arsip menjadi Aktif.`,
      changes: [
        {
          field: 'archived',
          label: 'Status Arsip',
          before: 'Diarsipkan',
          after: 'Terdaftar',
        },
        {
          field: 'status',
          label: 'Status Keaktifan',
          before: 'Nonaktif',
          after: 'Aktif',
        },
      ],
    });

    const nextState = this.commit({
      teachers: this.state.teachers.map((item) =>
        item.id === teacherId ? updated : item
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      record: updated,
      message: `Data guru ${updated.fullName} berhasil dipulihkan dari arsip.`,
    };
  }

  resetToSeed(): TeacherModuleState {
    const seed = this.repository.reset();
    this.state = seed;
    this.listeners.forEach((listener) => listener(seed));
    return seed;
  }
}

export const teacherService = new TeacherService(
  new LocalStorageTeacherRepository()
);
