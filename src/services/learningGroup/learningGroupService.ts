import type { FieldChangeDiff } from '../../types/institution';
import type {
  GradeDistributionItem,
  GroupCapacityItem,
  LearningGroupAuditActionType,
  LearningGroupAuditEntry,
  LearningGroupEntity,
  LearningGroupFormInput,
  LearningGroupMembership,
  LearningGroupModuleState,
  LearningGroupStatus,
  LearningGroupSummaryStats,
  LearningGroupValidationErrors,
  ResolvedLearningGroup,
  ResolvedMembership,
  StudentEnrollmentCandidate,
} from '../../types/learningGroup';
import type { TeacherProfileRecord } from '../../types/teacher';
import { preserveLeadingZeroCode } from '../../utils/format';
import {
  institutionService,
  type AuditActor,
} from '../institution/institutionService';
import { studentService } from '../student/studentService';
import { teacherService } from '../teacher/teacherService';
import {
  LocalStorageLearningGroupRepository,
  type LearningGroupRepository,
} from './learningGroupRepository';
import {
  buildCreateLearningGroupPreviewDiffs,
  computeLearningGroupDiffs,
  findActiveMembershipInAcademicYear,
  formatLearningGroupStatusLabel,
  hasLearningGroupErrors,
  isStudentEligibleForActiveEnrollment,
  isValidIsoDate,
  normalizeLearningGroupInput,
  validateLearningGroupInput,
} from './learningGroupValidation';

export interface LearningGroupMutationResult {
  ok: boolean;
  state: LearningGroupModuleState;
  group?: LearningGroupEntity;
  membership?: LearningGroupMembership;
  errors?: LearningGroupValidationErrors;
  message?: string;
}

const AUDIT_ACTION_LABELS: Record<LearningGroupAuditActionType, string> = {
  TAMBAH_ROMBEL: 'Penambahan Rombongan Belajar',
  UBAH_IDENTITAS_ROMBEL: 'Perubahan Identitas Rombel',
  UBAH_WALI_KELAS: 'Perubahan Wali Kelas',
  UBAH_KAPASITAS: 'Perubahan Kapasitas Rombel',
  UBAH_STATUS_ROMBEL: 'Perubahan Status Rombel',
  TAMBAH_ANGGOTA: 'Penambahan Anggota Kelas',
  KELUARKAN_ANGGOTA: 'Pengeluaran Anggota Kelas',
  PINDAH_ANGGOTA: 'Perpindahan Anggota Kelas',
  ARSIPKAN_ROMBEL: 'Pengarsipan Rombongan Belajar',
  PULIHKAN_ROMBEL: 'Pemulihan Rombongan Belajar',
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
  actionType: LearningGroupAuditActionType;
  targetGroupId: string;
  targetGroupName: string;
  actor: AuditActor;
  summary: string;
  changes: FieldChangeDiff[];
}): LearningGroupAuditEntry {
  const now = new Date();
  return {
    id: `lgaud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestampIso: now.toISOString(),
    timestampLabel: formatNowLabel(now),
    actionType: params.actionType,
    actionLabel: AUDIT_ACTION_LABELS[params.actionType],
    targetGroupId: params.targetGroupId,
    targetGroupName: params.targetGroupName,
    actorName: params.actor.name,
    actorRole: params.actor.roleLabel,
    summary: params.summary,
    changes: params.changes,
  };
}

type LearningGroupListener = (state: LearningGroupModuleState) => void;

export class LearningGroupService {
  private readonly repository: LearningGroupRepository;
  private state: LearningGroupModuleState;
  private readonly listeners = new Set<LearningGroupListener>();

  constructor(repository: LearningGroupRepository) {
    this.repository = repository;
    this.state = this.repository.load();
  }

  getState(): LearningGroupModuleState {
    return this.state;
  }

  subscribe(listener: LearningGroupListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private commit(nextState: LearningGroupModuleState): LearningGroupModuleState {
    this.state = nextState;
    this.repository.save(nextState);
    this.listeners.forEach((listener) => listener(nextState));
    return nextState;
  }

  private resolveAcademicYearLabel = (academicYearId: string): string => {
    const found = institutionService
      .getState()
      .academicYears.find((ay) => ay.id === academicYearId);
    return found ? found.year : academicYearId;
  };

  private resolveTeacherName = (teacherId: string): string => {
    const found = teacherService
      .getState()
      .teachers.find((t) => t.id === teacherId);
    return found ? found.fullName : 'Guru tidak ditemukan';
  };

  private getDiffResolvers() {
    return {
      resolveAcademicYearLabel: this.resolveAcademicYearLabel,
      resolveTeacherName: this.resolveTeacherName,
    };
  }

  getEligibleHomeroomTeachers(): TeacherProfileRecord[] {
    return teacherService
      .getState()
      .teachers.filter((t) => !t.archived && t.status === 'AKTIF');
  }

  resolveGroup(entity: LearningGroupEntity): ResolvedLearningGroup {
    const academicYear = institutionService
      .getState()
      .academicYears.find((ay) => ay.id === entity.academicYearId);
    const teacher = teacherService
      .getState()
      .teachers.find((t) => t.id === entity.homeroomTeacherId);

    const activeMemberCount = this.state.memberships.filter(
      (m) => m.learningGroupId === entity.id && m.status === 'AKTIF'
    ).length;

    const occupancyPercent =
      entity.maxCapacity > 0
        ? Math.round((activeMemberCount / entity.maxCapacity) * 100)
        : 0;

    return {
      ...entity,
      academicYearLabel: academicYear?.year ?? entity.academicYearId,
      academicYearStatus: academicYear?.status ?? 'TIDAK_DIKETAHUI',
      homeroomTeacherName: teacher?.fullName ?? 'Guru tidak ditemukan',
      homeroomTeacherStatus: !teacher
        ? 'TIDAK_DITEMUKAN'
        : teacher.archived
          ? 'ARSIP'
          : teacher.status,
      activeMemberCount,
      occupancyPercent,
      remainingSeats: Math.max(0, entity.maxCapacity - activeMemberCount),
    };
  }

  getResolvedGroups(academicYearFilterId?: string): ResolvedLearningGroup[] {
    return this.state.groups
      .filter(
        (g) =>
          !academicYearFilterId ||
          academicYearFilterId === 'ALL' ||
          g.academicYearId === academicYearFilterId
      )
      .map((g) => this.resolveGroup(g));
  }

  getResolvedGroupById(groupId: string): ResolvedLearningGroup | null {
    const entity = this.state.groups.find((g) => g.id === groupId);
    return entity ? this.resolveGroup(entity) : null;
  }

  getSummaryStats(academicYearFilterId?: string): LearningGroupSummaryStats {
    const scopedGroups = this.getResolvedGroups(academicYearFilterId);
    const nonArchived = scopedGroups.filter((g) => !g.archived);
    const archivedGroups = scopedGroups.filter((g) => g.archived).length;

    const activeGroups = nonArchived.filter((g) => g.status === 'AKTIF').length;
    const inactiveGroups = nonArchived.filter(
      (g) => g.status === 'NONAKTIF'
    ).length;

    const totalEnrolledStudents = nonArchived.reduce(
      (sum, g) => sum + g.activeMemberCount,
      0
    );
    const totalCapacity = nonArchived.reduce((sum, g) => sum + g.maxCapacity, 0);
    const occupancyPercent =
      totalCapacity > 0
        ? Math.round((totalEnrolledStudents / totalCapacity) * 100)
        : 0;

    const gradeMap = new Map<string, GradeDistributionItem>();
    nonArchived.forEach((group) => {
      const existing = gradeMap.get(group.gradeLevel) ?? {
        gradeLevel: group.gradeLevel,
        groupCount: 0,
        studentCount: 0,
        capacity: 0,
      };
      existing.groupCount += 1;
      existing.studentCount += group.activeMemberCount;
      existing.capacity += group.maxCapacity;
      gradeMap.set(group.gradeLevel, existing);
    });

    const byGradeLevel = Array.from(gradeMap.values()).sort((a, b) =>
      a.gradeLevel.localeCompare(b.gradeLevel, 'id')
    );

    const groupCapacitySummary: GroupCapacityItem[] = nonArchived.map((g) => ({
      id: g.id,
      name: g.name,
      gradeLevel: g.gradeLevel,
      academicYearLabel: g.academicYearLabel,
      memberCount: g.activeMemberCount,
      maxCapacity: g.maxCapacity,
      occupancyPercent: g.occupancyPercent,
      status: g.status,
    }));

    return {
      totalGroups: nonArchived.length,
      activeGroups,
      inactiveGroups,
      archivedGroups,
      totalEnrolledStudents,
      totalCapacity,
      occupancyPercent,
      byGradeLevel,
      groupCapacitySummary,
    };
  }

  private resolveMembership(
    membership: LearningGroupMembership
  ): ResolvedMembership {
    const students = studentService.getState().students;
    const student = students.find((s) => s.id === membership.studentId) ?? null;
    const group = this.state.groups.find(
      (g) => g.id === membership.learningGroupId
    );
    const fromGroup = membership.transferredFromGroupId
      ? this.state.groups.find(
          (g) => g.id === membership.transferredFromGroupId
        ) ?? null
      : null;
    const toGroup = membership.transferredToGroupId
      ? this.state.groups.find(
          (g) => g.id === membership.transferredToGroupId
        ) ?? null
      : null;

    return {
      ...membership,
      student,
      studentName: student?.fullName ?? 'Peserta didik tidak ditemukan',
      studentNis: student ? preserveLeadingZeroCode(student.nis) : '—',
      studentNisn: student?.nisn ? preserveLeadingZeroCode(student.nisn) : '—',
      studentGender: student?.gender ?? null,
      learningGroupName: group?.name ?? membership.learningGroupId,
      gradeLevel: group?.gradeLevel ?? '—',
      academicYearLabel: this.resolveAcademicYearLabel(
        membership.academicYearId
      ),
      transferredFromGroupName: fromGroup?.name ?? null,
      transferredToGroupName: toGroup?.name ?? null,
    };
  }

  getActiveMembersForGroup(groupId: string): ResolvedMembership[] {
    return this.state.memberships
      .filter((m) => m.learningGroupId === groupId && m.status === 'AKTIF')
      .map((m) => this.resolveMembership(m))
      .sort((a, b) => a.studentName.localeCompare(b.studentName, 'id'));
  }

  getMembershipHistory(filters?: {
    academicYearId?: string;
    learningGroupId?: string;
    studentId?: string;
  }): ResolvedMembership[] {
    return this.state.memberships
      .filter((m) => {
        if (
          filters?.academicYearId &&
          filters.academicYearId !== 'ALL' &&
          m.academicYearId !== filters.academicYearId
        ) {
          return false;
        }
        if (
          filters?.learningGroupId &&
          m.learningGroupId !== filters.learningGroupId
        ) {
          return false;
        }
        if (filters?.studentId && m.studentId !== filters.studentId) {
          return false;
        }
        return true;
      })
      .map((m) => this.resolveMembership(m));
  }

  getStudentEnrollmentCandidates(
    groupId: string
  ): StudentEnrollmentCandidate[] {
    const group = this.state.groups.find((g) => g.id === groupId);
    if (!group) return [];

    const allStudents = studentService
      .getState()
      .students.filter((s) => !s.archived);

    return allStudents
      .map((student) => {
        const statusCheck = isStudentEligibleForActiveEnrollment(student);
        if (!statusCheck.eligible) {
          return {
            student,
            eligible: false,
            ineligibleReason: statusCheck.reason,
            existingGroupId: null,
            existingGroupName: null,
          };
        }

        const existingActive = findActiveMembershipInAcademicYear(
          student.id,
          group.academicYearId,
          this.state.memberships,
          this.state.groups
        );
        if (existingActive) {
          const sameGroup = existingActive.group.id === group.id;
          return {
            student,
            eligible: false,
            ineligibleReason: sameGroup
              ? `Sudah menjadi anggota aktif di ${group.name}.`
              : `Sudah terdaftar aktif di ${existingActive.group.name} pada TA ${this.resolveAcademicYearLabel(group.academicYearId)}. Gunakan fitur Pindahkan Kelas.`,
            existingGroupId: existingActive.group.id,
            existingGroupName: existingActive.group.name,
          };
        }

        return {
          student,
          eligible: true,
          ineligibleReason: null,
          existingGroupId: null,
          existingGroupName: null,
        };
      })
      .sort((a, b) => {
        if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
        return a.student.fullName.localeCompare(b.student.fullName, 'id');
      });
  }

  getTransferTargetGroups(sourceGroupId: string): ResolvedLearningGroup[] {
    const source = this.state.groups.find((g) => g.id === sourceGroupId);
    if (!source) return [];

    return this.state.groups
      .filter(
        (g) =>
          g.id !== source.id &&
          g.academicYearId === source.academicYearId &&
          !g.archived &&
          g.status === 'AKTIF'
      )
      .map((g) => this.resolveGroup(g))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }

  hasAnyMemberships(groupId: string): boolean {
    return this.state.memberships.some((m) => m.learningGroupId === groupId);
  }

  validateGroupDraft(
    input: LearningGroupFormInput,
    editingGroupId?: string
  ): LearningGroupValidationErrors {
    return validateLearningGroupInput(input, {
      existingGroups: this.state.groups,
      memberships: this.state.memberships,
      academicYears: institutionService.getState().academicYears,
      teachers: teacherService.getState().teachers,
      editingGroupId,
    });
  }

  previewCreateGroupDiffs(input: LearningGroupFormInput): FieldChangeDiff[] {
    return buildCreateLearningGroupPreviewDiffs(input, this.getDiffResolvers());
  }

  previewUpdateGroupDiffs(
    groupId: string,
    input: LearningGroupFormInput
  ): FieldChangeDiff[] {
    const existing = this.state.groups.find((g) => g.id === groupId);
    if (!existing) return [];
    return computeLearningGroupDiffs(existing, input, this.getDiffResolvers());
  }

  createLearningGroup(
    rawInput: LearningGroupFormInput,
    actor: AuditActor
  ): LearningGroupMutationResult {
    const errors = this.validateGroupDraft(rawInput);
    if (hasLearningGroupErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message:
          'Periksa kembali identitas rombongan belajar, wali kelas aktif, dan kapasitas maksimal.',
      };
    }

    const normalized = normalizeLearningGroupInput(rawInput);
    const nowLabel = formatNowLabel(new Date());
    const created: LearningGroupEntity = {
      ...normalized,
      id: `lg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      archived: false,
      archivedAt: null,
      createdAt: nowLabel,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'TAMBAH_ROMBEL',
      targetGroupId: created.id,
      targetGroupName: created.name,
      actor,
      summary: `Menambahkan rombongan belajar ${created.name} (${created.gradeLevel}) TA ${this.resolveAcademicYearLabel(created.academicYearId)} dengan wali kelas ${this.resolveTeacherName(created.homeroomTeacherId)}.`,
      changes: buildCreateLearningGroupPreviewDiffs(
        normalized,
        this.getDiffResolvers()
      ),
    });

    const nextState = this.commit({
      ...this.state,
      groups: [created, ...this.state.groups],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      group: created,
      message: `Rombongan belajar ${created.name} berhasil ditambahkan.`,
    };
  }

  updateLearningGroup(
    groupId: string,
    rawInput: LearningGroupFormInput,
    actor: AuditActor
  ): LearningGroupMutationResult {
    const existing = this.state.groups.find((g) => g.id === groupId);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Rombongan belajar yang akan diubah tidak ditemukan.',
      };
    }

    const normalized = normalizeLearningGroupInput(rawInput);

    // Protect academic year integrity if group already has membership history
    if (
      normalized.academicYearId !== existing.academicYearId &&
      this.hasAnyMemberships(groupId)
    ) {
      return {
        ok: false,
        state: this.state,
        errors: {
          academicYearId:
            'Tahun ajaran tidak dapat diubah karena rombongan belajar sudah memiliki riwayat keanggotaan.',
        },
        message:
          'Tahun ajaran terkunci untuk rombongan belajar yang sudah memiliki anggota/riwayat.',
      };
    }

    const errors = this.validateGroupDraft(normalized, groupId);
    if (hasLearningGroupErrors(errors)) {
      return {
        ok: false,
        state: this.state,
        errors,
        message:
          'Periksa kembali kolom yang belum valid sebelum menyimpan perubahan.',
      };
    }

    const diffs = computeLearningGroupDiffs(
      existing,
      normalized,
      this.getDiffResolvers()
    );
    if (diffs.length === 0) {
      return {
        ok: false,
        state: this.state,
        message: 'Tidak ada perubahan data rombongan belajar untuk disimpan.',
      };
    }

    // Determine specific audit action type when only homeroom teacher or capacity changed
    let actionType: LearningGroupAuditActionType = 'UBAH_IDENTITAS_ROMBEL';
    if (diffs.length === 1 && diffs[0].field === 'homeroomTeacherId') {
      actionType = 'UBAH_WALI_KELAS';
    } else if (diffs.length === 1 && diffs[0].field === 'maxCapacity') {
      actionType = 'UBAH_KAPASITAS';
    } else if (diffs.length === 1 && diffs[0].field === 'status') {
      actionType = 'UBAH_STATUS_ROMBEL';
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: LearningGroupEntity = {
      ...existing,
      ...normalized,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType,
      targetGroupId: updated.id,
      targetGroupName: updated.name,
      actor,
      summary: `Memperbarui ${diffs.length} atribut pada ${updated.name} (${diffs
        .map((d) => d.label)
        .slice(0, 3)
        .join(', ')}${diffs.length > 3 ? ', …' : ''}).`,
      changes: diffs,
    });

    // Business Rule C.8: Changing homeroom teacher or identity NEVER alters memberships
    const nextState = this.commit({
      groups: this.state.groups.map((item) =>
        item.id === groupId ? updated : item
      ),
      memberships: this.state.memberships,
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      group: updated,
      message: `Perubahan rombongan belajar ${updated.name} berhasil disimpan.`,
    };
  }

  changeHomeroomTeacher(
    groupId: string,
    nextTeacherId: string,
    actor: AuditActor
  ): LearningGroupMutationResult {
    const existing = this.state.groups.find((g) => g.id === groupId);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Rombongan belajar tidak ditemukan.',
      };
    }
    if (existing.archived) {
      return {
        ok: false,
        state: this.state,
        message:
          'Pulihkan rombongan belajar dari arsip sebelum mengubah wali kelas.',
      };
    }

    const teacher = teacherService
      .getState()
      .teachers.find((t) => t.id === nextTeacherId);
    if (!teacher || teacher.archived || teacher.status !== 'AKTIF') {
      return {
        ok: false,
        state: this.state,
        message:
          'Wali kelas harus berasal dari Data Guru yang tersedia dan berstatus Aktif.',
      };
    }
    if (existing.homeroomTeacherId === nextTeacherId) {
      return {
        ok: false,
        state: this.state,
        message: `${teacher.fullName} sudah menjadi wali kelas ${existing.name}.`,
      };
    }

    const previousTeacherName = this.resolveTeacherName(
      existing.homeroomTeacherId
    );
    const nowLabel = formatNowLabel(new Date());
    const updated: LearningGroupEntity = {
      ...existing,
      homeroomTeacherId: nextTeacherId,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'UBAH_WALI_KELAS',
      targetGroupId: updated.id,
      targetGroupName: updated.name,
      actor,
      summary: `Mengubah wali kelas ${updated.name} dari ${previousTeacherName} menjadi ${teacher.fullName} tanpa mengubah riwayat keanggotaan peserta didik.`,
      changes: [
        {
          field: 'homeroomTeacherId',
          label: 'Wali Kelas',
          before: previousTeacherName,
          after: teacher.fullName,
        },
      ],
    });

    // Business Rule C.8: memberships remain completely untouched
    const nextState = this.commit({
      groups: this.state.groups.map((item) =>
        item.id === groupId ? updated : item
      ),
      memberships: this.state.memberships,
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      group: updated,
      message: `Wali kelas ${updated.name} berhasil diubah menjadi ${teacher.fullName}.`,
    };
  }

  setLearningGroupStatus(
    groupId: string,
    nextStatus: LearningGroupStatus,
    actor: AuditActor
  ): LearningGroupMutationResult {
    const existing = this.state.groups.find((g) => g.id === groupId);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Rombongan belajar tidak ditemukan.',
      };
    }
    if (existing.archived) {
      return {
        ok: false,
        state: this.state,
        message:
          'Pulihkan rombongan belajar dari arsip terlebih dahulu sebelum mengubah status.',
      };
    }
    if (existing.status === nextStatus) {
      return {
        ok: false,
        state: this.state,
        message: `Status ${existing.name} sudah ${formatLearningGroupStatusLabel(nextStatus)}.`,
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: LearningGroupEntity = {
      ...existing,
      status: nextStatus,
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'UBAH_STATUS_ROMBEL',
      targetGroupId: updated.id,
      targetGroupName: updated.name,
      actor,
      summary: `Mengubah status rombongan belajar ${updated.name} dari ${formatLearningGroupStatusLabel(existing.status)} menjadi ${formatLearningGroupStatusLabel(nextStatus)}.`,
      changes: [
        {
          field: 'status',
          label: 'Status Rombongan Belajar',
          before: formatLearningGroupStatusLabel(existing.status),
          after: formatLearningGroupStatusLabel(nextStatus),
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      groups: this.state.groups.map((item) =>
        item.id === groupId ? updated : item
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      group: updated,
      message: `Status ${updated.name} diubah menjadi ${formatLearningGroupStatusLabel(nextStatus)}.`,
    };
  }

  archiveLearningGroup(
    groupId: string,
    actor: AuditActor
  ): LearningGroupMutationResult {
    const existing = this.state.groups.find((g) => g.id === groupId);
    if (!existing) {
      return {
        ok: false,
        state: this.state,
        message: 'Rombongan belajar tidak ditemukan.',
      };
    }
    if (existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Rombongan belajar sudah berada di arsip.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: LearningGroupEntity = {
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
        label: 'Status Rombongan Belajar',
        before: formatLearningGroupStatusLabel(existing.status),
        after: 'Nonaktif',
      });
    }

    const auditEntry = buildAuditEntry({
      actionType: 'ARSIPKAN_ROMBEL',
      targetGroupId: updated.id,
      targetGroupName: updated.name,
      actor,
      summary: `Mengarsipkan rombongan belajar ${updated.name} (TA ${this.resolveAcademicYearLabel(updated.academicYearId)}) tanpa menghapus riwayat keanggotaan.`,
      changes,
    });

    const nextState = this.commit({
      ...this.state,
      groups: this.state.groups.map((item) =>
        item.id === groupId ? updated : item
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      group: updated,
      message: `Rombongan belajar ${updated.name} berhasil diarsipkan.`,
    };
  }

  restoreLearningGroup(
    groupId: string,
    actor: AuditActor
  ): LearningGroupMutationResult {
    const existing = this.state.groups.find((g) => g.id === groupId);
    if (!existing || !existing.archived) {
      return {
        ok: false,
        state: this.state,
        message: 'Data rombongan belajar arsip tidak ditemukan.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const updated: LearningGroupEntity = {
      ...existing,
      archived: false,
      archivedAt: null,
      status: 'AKTIF',
      updatedAt: nowLabel,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'PULIHKAN_ROMBEL',
      targetGroupId: updated.id,
      targetGroupName: updated.name,
      actor,
      summary: `Memulihkan rombongan belajar ${updated.name} dari arsip menjadi Aktif.`,
      changes: [
        {
          field: 'archived',
          label: 'Status Arsip',
          before: 'Diarsipkan',
          after: 'Terdaftar',
        },
        {
          field: 'status',
          label: 'Status Rombongan Belajar',
          before: 'Nonaktif',
          after: 'Aktif',
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      groups: this.state.groups.map((item) =>
        item.id === groupId ? updated : item
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      group: updated,
      message: `Rombongan belajar ${updated.name} berhasil dipulihkan dari arsip.`,
    };
  }

  addStudentToGroup(
    params: {
      learningGroupId: string;
      studentId: string;
      joinedDate: string;
      reason?: string;
    },
    actor: AuditActor
  ): LearningGroupMutationResult {
    const group = this.state.groups.find(
      (g) => g.id === params.learningGroupId
    );
    if (!group) {
      return {
        ok: false,
        state: this.state,
        message: 'Rombongan belajar tidak ditemukan.',
      };
    }
    if (group.archived || group.status !== 'AKTIF') {
      return {
        ok: false,
        state: this.state,
        message: `Rombongan belajar ${group.name} tidak aktif atau sudah diarsipkan sehingga tidak dapat menerima anggota baru.`,
      };
    }
    if (!isValidIsoDate(params.joinedDate)) {
      return {
        ok: false,
        state: this.state,
        message: 'Tanggal masuk ke rombongan belajar tidak valid.',
      };
    }

    const student = studentService
      .getState()
      .students.find((s) => s.id === params.studentId);
    if (!student) {
      return {
        ok: false,
        state: this.state,
        message: 'Peserta didik tidak ditemukan pada Data Peserta Didik.',
      };
    }

    // Business Rule C.3: Block LULUS, PINDAH_KELUAR, TIDAK_AKTIF, archived
    const eligibility = isStudentEligibleForActiveEnrollment(student);
    if (!eligibility.eligible) {
      return {
        ok: false,
        state: this.state,
        message: eligibility.reason ?? 'Peserta didik tidak memenuhi syarat.',
      };
    }

    // Business Rule C.2: Block duplicate active membership in same academic year
    const existingActive = findActiveMembershipInAcademicYear(
      student.id,
      group.academicYearId,
      this.state.memberships,
      this.state.groups
    );
    if (existingActive) {
      return {
        ok: false,
        state: this.state,
        message: `${student.fullName} sudah menjadi anggota aktif di ${existingActive.group.name} pada TA ${this.resolveAcademicYearLabel(group.academicYearId)}. Satu peserta didik hanya boleh terdaftar pada satu rombongan belajar aktif di tahun ajaran yang sama.`,
      };
    }

    // Business Rule C.5: Enforce max capacity
    const currentActiveCount = this.state.memberships.filter(
      (m) => m.learningGroupId === group.id && m.status === 'AKTIF'
    ).length;
    if (currentActiveCount >= group.maxCapacity) {
      return {
        ok: false,
        state: this.state,
        message: `Kapasitas ${group.name} sudah penuh (${currentActiveCount}/${group.maxCapacity} siswa). Kapasitas kelas tidak boleh dilampaui.`,
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const createdMembership: LearningGroupMembership = {
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      learningGroupId: group.id,
      academicYearId: group.academicYearId,
      studentId: student.id,
      joinedDate: params.joinedDate,
      leftDate: null,
      status: 'AKTIF',
      reason:
        params.reason?.trim() ||
        `Penambahan anggota ke ${group.name} TA ${this.resolveAcademicYearLabel(group.academicYearId)}`,
      transferredFromGroupId: null,
      transferredToGroupId: null,
      recordedAt: nowLabel,
      recordedBy: actor.name,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'TAMBAH_ANGGOTA',
      targetGroupId: group.id,
      targetGroupName: group.name,
      actor,
      summary: `Menambahkan ${student.fullName} (NIS ${preserveLeadingZeroCode(student.nis)}) ke ${group.name}.`,
      changes: [
        {
          field: 'member',
          label: 'Anggota Ditambahkan',
          before: 'Belum terdaftar di rombel aktif',
          after: `${student.fullName} (${group.name})`,
        },
        {
          field: 'memberCount',
          label: 'Jumlah Anggota Aktif',
          before: `${currentActiveCount} / ${group.maxCapacity} siswa`,
          after: `${currentActiveCount + 1} / ${group.maxCapacity} siswa`,
        },
        {
          field: 'joinedDate',
          label: 'Tanggal Masuk',
          before: '—',
          after: params.joinedDate,
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      memberships: [createdMembership, ...this.state.memberships],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      membership: createdMembership,
      message: `${student.fullName} berhasil ditambahkan ke ${group.name}.`,
    };
  }

  removeStudentFromGroup(
    params: {
      membershipId: string;
      leftDate: string;
      reason?: string;
    },
    actor: AuditActor
  ): LearningGroupMutationResult {
    const existing = this.state.memberships.find(
      (m) => m.id === params.membershipId
    );
    if (!existing || existing.status !== 'AKTIF') {
      return {
        ok: false,
        state: this.state,
        message: 'Keanggotaan aktif peserta didik tidak ditemukan.',
      };
    }
    if (!isValidIsoDate(params.leftDate)) {
      return {
        ok: false,
        state: this.state,
        message: 'Tanggal keluar dari rombongan belajar tidak valid.',
      };
    }
    if (params.leftDate < existing.joinedDate) {
      return {
        ok: false,
        state: this.state,
        message: `Tanggal keluar (${params.leftDate}) tidak boleh lebih awal dari tanggal masuk (${existing.joinedDate}).`,
      };
    }

    const group = this.state.groups.find(
      (g) => g.id === existing.learningGroupId
    );
    const student = studentService
      .getState()
      .students.find((s) => s.id === existing.studentId);
    const studentName = student?.fullName ?? existing.studentId;
    const groupName = group?.name ?? existing.learningGroupId;

    const currentActiveCount = this.state.memberships.filter(
      (m) => m.learningGroupId === existing.learningGroupId && m.status === 'AKTIF'
    ).length;

    const nowLabel = formatNowLabel(new Date());
    const reasonText =
      params.reason?.trim() || `Dikeluarkan dari ${groupName}`;

    // Preserve historical record (status -> KELUAR, leftDate recorded, never deleted)
    const updatedMembership: LearningGroupMembership = {
      ...existing,
      status: 'KELUAR',
      leftDate: params.leftDate,
      reason: reasonText,
      recordedAt: nowLabel,
      recordedBy: actor.name,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'KELUARKAN_ANGGOTA',
      targetGroupId: existing.learningGroupId,
      targetGroupName: groupName,
      actor,
      summary: `Mengeluarkan ${studentName} dari ${groupName} per tanggal ${params.leftDate}.`,
      changes: [
        {
          field: 'membershipStatus',
          label: `Keanggotaan ${studentName}`,
          before: `Aktif di ${groupName}`,
          after: `Keluar (${params.leftDate})`,
        },
        {
          field: 'memberCount',
          label: 'Jumlah Anggota Aktif',
          before: `${currentActiveCount} siswa`,
          after: `${Math.max(0, currentActiveCount - 1)} siswa`,
        },
        {
          field: 'reason',
          label: 'Alasan Pengeluaran',
          before: existing.reason || '—',
          after: reasonText,
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      memberships: this.state.memberships.map((m) =>
        m.id === existing.id ? updatedMembership : m
      ),
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      membership: updatedMembership,
      message: `${studentName} berhasil dikeluarkan dari ${groupName} dan dicatat dalam riwayat keanggotaan.`,
    };
  }

  transferStudent(
    params: {
      membershipId: string;
      targetGroupId: string;
      transferDate: string;
      reason?: string;
    },
    actor: AuditActor
  ): LearningGroupMutationResult {
    const sourceMembership = this.state.memberships.find(
      (m) => m.id === params.membershipId
    );
    if (!sourceMembership || sourceMembership.status !== 'AKTIF') {
      return {
        ok: false,
        state: this.state,
        message: 'Keanggotaan aktif yang akan dipindahkan tidak ditemukan.',
      };
    }

    const sourceGroup = this.state.groups.find(
      (g) => g.id === sourceMembership.learningGroupId
    );
    const targetGroup = this.state.groups.find(
      (g) => g.id === params.targetGroupId
    );

    if (!sourceGroup || !targetGroup) {
      return {
        ok: false,
        state: this.state,
        message: 'Rombongan belajar asal atau tujuan tidak ditemukan.',
      };
    }
    if (sourceGroup.id === targetGroup.id) {
      return {
        ok: false,
        state: this.state,
        message: 'Rombongan belajar tujuan harus berbeda dari rombel asal.',
      };
    }
    if (sourceGroup.academicYearId !== targetGroup.academicYearId) {
      return {
        ok: false,
        state: this.state,
        message:
          'Perpindahan kelas hanya dapat dilakukan antar rombongan belajar pada tahun ajaran yang sama.',
      };
    }
    if (targetGroup.archived || targetGroup.status !== 'AKTIF') {
      return {
        ok: false,
        state: this.state,
        message: `Rombongan belajar tujuan (${targetGroup.name}) tidak aktif atau diarsipkan.`,
      };
    }
    if (!isValidIsoDate(params.transferDate)) {
      return {
        ok: false,
        state: this.state,
        message: 'Tanggal perpindahan tidak valid.',
      };
    }
    if (params.transferDate < sourceMembership.joinedDate) {
      return {
        ok: false,
        state: this.state,
        message: `Tanggal perpindahan (${params.transferDate}) tidak boleh lebih awal dari tanggal masuk di kelas asal (${sourceMembership.joinedDate}).`,
      };
    }

    const student = studentService
      .getState()
      .students.find((s) => s.id === sourceMembership.studentId);
    if (!student) {
      return {
        ok: false,
        state: this.state,
        message: 'Data peserta didik tidak ditemukan.',
      };
    }

    const eligibility = isStudentEligibleForActiveEnrollment(student);
    if (!eligibility.eligible) {
      return {
        ok: false,
        state: this.state,
        message:
          eligibility.reason ??
          'Status peserta didik tidak memungkinkan perpindahan kelas aktif.',
      };
    }

    // Business Rule C.5: Validate target group capacity
    const targetActiveCount = this.state.memberships.filter(
      (m) => m.learningGroupId === targetGroup.id && m.status === 'AKTIF'
    ).length;
    if (targetActiveCount >= targetGroup.maxCapacity) {
      return {
        ok: false,
        state: this.state,
        message: `Kapasitas ${targetGroup.name} sudah penuh (${targetActiveCount}/${targetGroup.maxCapacity} siswa). Perpindahan dibatalkan.`,
      };
    }

    const nowLabel = formatNowLabel(new Date());
    const reasonText =
      params.reason?.trim() ||
      `Perpindahan kelas dari ${sourceGroup.name} ke ${targetGroup.name}`;

    // Business Rule C.6: Close previous record with status PINDAH (NEVER delete!)
    const closedOldMembership: LearningGroupMembership = {
      ...sourceMembership,
      status: 'PINDAH',
      leftDate: params.transferDate,
      transferredToGroupId: targetGroup.id,
      reason: reasonText,
      recordedAt: nowLabel,
      recordedBy: actor.name,
    };

    // Create new AKTIF membership in target group linked back to source group
    const newMembership: LearningGroupMembership = {
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      learningGroupId: targetGroup.id,
      academicYearId: targetGroup.academicYearId,
      studentId: student.id,
      joinedDate: params.transferDate,
      leftDate: null,
      status: 'AKTIF',
      reason: reasonText,
      transferredFromGroupId: sourceGroup.id,
      transferredToGroupId: null,
      recordedAt: nowLabel,
      recordedBy: actor.name,
    };

    const auditEntry = buildAuditEntry({
      actionType: 'PINDAH_ANGGOTA',
      targetGroupId: targetGroup.id,
      targetGroupName: `${sourceGroup.name} → ${targetGroup.name}`,
      actor,
      summary: `Memindahkan ${student.fullName} dari ${sourceGroup.name} ke ${targetGroup.name} per ${params.transferDate}.`,
      changes: [
        {
          field: 'learningGroupId',
          label: `Rombel ${student.fullName}`,
          before: sourceGroup.name,
          after: targetGroup.name,
        },
        {
          field: 'transferDate',
          label: 'Tanggal Perpindahan',
          before: `Masuk ${sourceMembership.joinedDate}`,
          after: `Pindah ${params.transferDate}`,
        },
        {
          field: 'reason',
          label: 'Keterangan Perpindahan',
          before: sourceMembership.reason || '—',
          after: reasonText,
        },
      ],
    });

    const nextState = this.commit({
      ...this.state,
      memberships: [
        newMembership,
        ...this.state.memberships.map((m) =>
          m.id === sourceMembership.id ? closedOldMembership : m
        ),
      ],
      auditLogs: [auditEntry, ...this.state.auditLogs],
    });

    return {
      ok: true,
      state: nextState,
      membership: newMembership,
      message: `${student.fullName} berhasil dipindahkan dari ${sourceGroup.name} ke ${targetGroup.name}.`,
    };
  }

  resetToSeed(): LearningGroupModuleState {
    const seed = this.repository.reset();
    this.state = seed;
    this.listeners.forEach((listener) => listener(seed));
    return seed;
  }
}

export const learningGroupService = new LearningGroupService(
  new LocalStorageLearningGroupRepository()
);
