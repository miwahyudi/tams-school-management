import type { FieldChangeDiff } from '../../types/institution';
import type {
  StudentAuditActionType,
  StudentAuditEntry,
  StudentFormInput,
  StudentGender,
  StudentModuleState,
  StudentProfileRecord,
  StudentStatus,
  StudentSummaryStats,
  StudentValidationErrors,
} from '../../types/student';
import { formatStudentStatusLabel } from '../../utils/format';
import type { AuditActor } from '../institution/institutionService';
import {
  LocalStorageStudentRepository,
  type StudentRepository,
} from './studentRepository';
import {
  buildCreateStudentPreviewDiffs,
  computeStudentDiffs,
  hasStudentErrors,
  normalizeStudentInput,
  validateStudentInput,
} from './studentValidation';

export interface StudentMutationResult {
  ok: boolean;
  state: StudentModuleState;
  record?: StudentProfileRecord;
  errors?: StudentValidationErrors;
  message?: string;
}

const AUDIT_ACTION_LABELS: Record<StudentAuditActionType, string> = {
  TAMBAH_SISWA: 'Penambahan Data Peserta Didik',
  UBAH_DATA_SISWA: 'Perubahan Data Peserta Didik',
  UBAH_STATUS_SISWA: 'Perubahan Status Peserta Didik',
  ARSIPKAN_SISWA: 'Pengarsipan Data Peserta Didik',
  PULIHKAN_SISWA: 'Pemulihan Data Peserta Didik',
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
  actionType: StudentAuditActionType;
  targetStudentId: string;
  targetStudentName: string;
  actor: AuditActor;
  summary: string;
  changes: FieldChangeDiff[];
}): StudentAuditEntry {
  const now = new Date();
  return {
    id: `saud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestampIso: now.toISOString(),
    timestampLabel: formatNowLabel(now),
    actionType: params.actionType,
    actionLabel: AUDIT_ACTION_LABELS[params.actionType],
    targetStudentId: params.targetStudentId,
    targetStudentName: params.targetStudentName,
    actorName: params.actor.name,
    actorRole: params.actor.roleLabel,
    summary: params.summary,
    changes: params.changes,
  };
}

type StudentListener = (state: StudentModuleState) => void;

export class StudentService {
  private readonly repository: StudentRepository;
  private state: StudentModuleState;
  private readonly listeners = new Set<StudentListener>();

  constructor(repository: StudentRepository) {
    this.repository = repository;
    this.state = this.repository.load();
  }

  getState(): StudentModuleState {
    return this.state;
  }

  subscribe(listener: StudentListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private commit(nextState: StudentModuleState): StudentModuleState {
    this.state = nextState;
    this.repository.save(nextState);
    this.listeners.forEach((listener) => listener(nextState));
    return nextState;
  }

  getSummaryStats(): StudentSummaryStats {
    const activeList = this.state.students.filter((s) => !s.archived);
    const archivedList = this.state.students.filter((s) => s.archived);

    const byGender: Record<StudentGender, number> = { L: 0, P: 0 };
    const byStatus: Record<StudentStatus, number> = {
      AKTIF: 0,
      PINDAH_MASUK: 0,
      PINDAH_KELUAR: 0,
      LULUS: 0,
      TIDAK_AKTIF: 0,
    };
    const yearMap = new Map<string, number>();

    activeList.forEach((student) => {
      byGender[student.gender] += 1;
      byStatus[student.status] += 1;
      yearMap.set(
        student.entryYear,
        (yearMap.get(student.entryYear) ?? 0) + 1
      );
    });

    const byEntryYear = Array.from(yearMap.entries())
      .map(([year, count]) => ({ year, count }))
      .sort((a, b) => b.year.localeCompare(a.year));

    const activeCount = byStatus.AKTIF + byStatus.PINDAH_MASUK;
    const inactiveCount =
      byStatus.TIDAK_AKTIF + byStatus.PINDAH_KELUAR + byStatus.LULUS;

    return {
      totalRegistered: activeList.length,
      activeCount,
      inactiveCount,
      archivedCount: archivedList.length,
      byGender,
      byStatus,
      byEntryYear,
    };
  }

  getEntryYearOptions(includeArchived = false): string[] {
    const source = includeArchived
      ? this.state.students
      : this.state.students.filter((s) => !s.archived);
    const years = Array.from(new Set(source.map((s) => s.entryYear)));
    return years.sort((a, b) => b.localeCompare(a));
  }

  validateDraft(
    input: StudentFormInput,
    editingStudentId?: string
  ): StudentValidationErrors {
    return validateStudentInput(input, this.state.students, editingStudentId);
  }

  previewCreateDiffs(input: StudentFormInput): FieldChangeDiff[] {
    return buildCreateStudentPreviewDiffs(input);
  }

  previewUpdateDiffs(
    studentId: string,
    input: StudentFormInput
  ): FieldChangeDiff[] {
    const existing = this.state.students.find((s) => s.id === studentId);
    if (!existing) return [];
    return computeStudentDiffs(existing, input);
  }

  createStudent(
    rawInput: StudentFormInput,
    actor: AuditActor
  ): StudentMutationResult {
    const errors = this.validateDraft(rawInput);
    if (hasStudentErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message:
          'Periksa kembali kolom wajib, format NISN (10 digit), data orang tua, dan pastikan NIS/NISN tidak duplikat.',
      };
    }

    const normalized = normalizeStudentInput(rawInput);
    const nowLabel = formatNowLabel(new Date());
    const created: StudentProfileRecord = {
      ...normalized,
      id: `std-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      archived: false,
      archivedAt: null,
      createdAt: nowLabel,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'TAMBAH_SISWA',
      targetStudentId: created.id,
      targetStudentName: created.fullName,
      actor,
      summary: `Menambahkan peserta didik baru ${created.fullName} (NIS ${created.nis}${created.nisn ? ` · NISN ${created.nisn}` : ''}).`,
      changes: buildCreateStudentPreviewDiffs(normalized),
    });

    const nextState = this.commit({
      students: [created, ...this.state.students],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      record: created,
      message: `Data peserta didik ${created.fullName} berhasil ditambahkan.`,
    };
  }

  updateStudent(
    studentId: string,
    rawInput: StudentFormInput,
    actor: AuditActor
  ): StudentMutationResult {
    const existing = this.state.students.find((s) => s.id === studentId);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Data peserta didik yang akan diubah tidak ditemukan.',
      };
    }

    const errors = this.validateDraft(rawInput, studentId);
    if (hasStudentErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message:
          'Periksa kembali kolom yang belum valid atau terindikasi duplikasi NIS/NISN.',
      };
    }

    const normalized = normalizeStudentInput(rawInput);
    const diffs = computeStudentDiffs(existing, normalized);
    if (diffs.length === 0) {
      return {
        ok: false,
        state: this.state,
        message: 'Tidak ada perubahan data peserta didik untuk disimpan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: StudentProfileRecord = {
      ...existing,
      ...normalized,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'UBAH_DATA_SISWA',
      targetStudentId: updated.id,
      targetStudentName: updated.fullName,
      actor,
      summary: `Memperbarui ${diffs.length} atribut data ${updated.fullName} (${diffs
        .map((d) => d.label)
        .slice(0, 3)
        .join(', ')}${diffs.length > 3 ? ', …' : ''}).`,
      changes: diffs,
    });

    const nextState = this.commit({
      students: this.state.students.map((item) =>
        item.id === studentId ? updated : item
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      record: updated,
      message: `Perubahan data peserta didik ${updated.fullName} berhasil disimpan.`,
    };
  }

  setStudentStatus(
    studentId: string,
    nextStatus: StudentStatus,
    actor: AuditActor,
    reason?: string
  ): StudentMutationResult {
    const existing = this.state.students.find((s) => s.id === studentId);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Data peserta didik tidak ditemukan.',
      };
    }
    if (existing.archived) {
      return {
        ok: false,
        state: this.state,
        message:
          'Pulihkan data peserta didik dari arsip terlebih dahulu sebelum mengubah status.',
      };
    }
    if (existing.status === nextStatus) {
      return {
        ok: false,
        state: this.state,
        message: `Status peserta didik sudah ${formatStudentStatusLabel(nextStatus)}.`,
      };
    }

    const trimmedReason = reason?.trim() ?? '';
    const nowLabel = formatNowLabel(new Date());
    const nextNotes = trimmedReason
      ? existing.notes
        ? `${existing.notes} | Catatan status (${formatStudentStatusLabel(nextStatus)}): ${trimmedReason}`
        : `Catatan status (${formatStudentStatusLabel(nextStatus)}): ${trimmedReason}`
      : existing.notes;

    const updated: StudentProfileRecord = {
      ...existing,
      status: nextStatus,
      notes: nextNotes,
      updatedAt: nowLabel,
    };

    const changes: FieldChangeDiff[] = [
      {
        field: 'status',
        label: 'Status Peserta Didik',
        before: formatStudentStatusLabel(existing.status),
        after: formatStudentStatusLabel(nextStatus),
      },
    ];
    if (trimmedReason) {
      changes.push({
        field: 'notes',
        label: 'Keterangan Tambahan',
        before: existing.notes || '—',
        after: nextNotes,
      });
    }

    const auditEntry = buildAuditEntry({
      actionType: 'UBAH_STATUS_SISWA',
      targetStudentId: updated.id,
      targetStudentName: updated.fullName,
      actor,
      summary: `Mengubah status ${updated.fullName} dari ${formatStudentStatusLabel(
        existing.status
      )} menjadi ${formatStudentStatusLabel(nextStatus)}.`,
      changes,
    });

    const nextState = this.commit({
      students: this.state.students.map((item) =>
        item.id === studentId ? updated : item
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      record: updated,
      message: `Status ${updated.fullName} diubah menjadi ${formatStudentStatusLabel(nextStatus)}.`,
    };
  }

  archiveStudent(
    studentId: string,
    actor: AuditActor
  ): StudentMutationResult {
    const existing = this.state.students.find((s) => s.id === studentId);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Data peserta didik tidak ditemukan.',
      };
    }
    if (existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Data peserta didik sudah berada di arsip.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const shouldDeactivate =
      existing.status === 'AKTIF' || existing.status === 'PINDAH_MASUK';
    const nextStatus: StudentStatus = shouldDeactivate
      ? 'TIDAK_AKTIF'
      : existing.status;

    const updated: StudentProfileRecord = {
      ...existing,
      archived: true,
      archivedAt: nowLabel,
      status: nextStatus,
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
    if (nextStatus !== existing.status) {
      changes.push({
        field: 'status',
        label: 'Status Peserta Didik',
        before: formatStudentStatusLabel(existing.status),
        after: formatStudentStatusLabel(nextStatus),
      });
    }

    const auditEntry = buildAuditEntry({
      actionType: 'ARSIPKAN_SISWA',
      targetStudentId: updated.id,
      targetStudentName: updated.fullName,
      actor,
      summary: `Mengarsipkan data peserta didik ${updated.fullName} (NIS ${updated.nis}).`,
      changes,
    });

    const nextState = this.commit({
      students: this.state.students.map((item) =>
        item.id === studentId ? updated : item
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      record: updated,
      message: `Data peserta didik ${updated.fullName} berhasil diarsipkan.`,
    };
  }

  restoreStudent(
    studentId: string,
    actor: AuditActor
  ): StudentMutationResult {
    const existing = this.state.students.find((s) => s.id === studentId);
    if (!existing || !existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Data peserta didik arsip tidak ditemukan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const nextStatus: StudentStatus =
      existing.status === 'TIDAK_AKTIF' ? 'AKTIF' : existing.status;

    const updated: StudentProfileRecord = {
      ...existing,
      archived: false,
      archivedAt: null,
      status: nextStatus,
      updatedAt: nowLabel,
    };

    const changes: FieldChangeDiff[] = [
      {
        field: 'archived',
        label: 'Status Arsip',
        before: 'Diarsipkan',
        after: 'Terdaftar',
      },
    ];
    if (nextStatus !== existing.status) {
      changes.push({
        field: 'status',
        label: 'Status Peserta Didik',
        before: formatStudentStatusLabel(existing.status),
        after: formatStudentStatusLabel(nextStatus),
      });
    }

    const auditEntry = buildAuditEntry({
      actionType: 'PULIHKAN_SISWA',
      targetStudentId: updated.id,
      targetStudentName: updated.fullName,
      actor,
      summary: `Memulihkan data peserta didik ${updated.fullName} dari arsip dengan status ${formatStudentStatusLabel(nextStatus)}.`,
      changes,
    });

    const nextState = this.commit({
      students: this.state.students.map((item) =>
        item.id === studentId ? updated : item
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      record: updated,
      message: `Data peserta didik ${updated.fullName} berhasil dipulihkan dari arsip.`,
    };
  }

  resetToSeed(): StudentModuleState {
    const seed = this.repository.reset();
    this.state = seed;
    this.listeners.forEach((listener) => listener(seed));
    return seed;
  }
}

export const studentService = new StudentService(
  new LocalStorageStudentRepository()
);
