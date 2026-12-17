import { useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  Pencil,
  RotateCcw,
  UserCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Input,
  Modal,
  SearchInput,
  Select,
  Textarea,
} from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import type { AuditActor } from '../../../services/institution/institutionService';
import { learningGroupService } from '../../../services/learningGroup/learningGroupService';
import {
  formatLearningGroupStatusLabel,
  formatMembershipStatusLabel,
} from '../../../services/learningGroup/learningGroupValidation';
import { formatStudentGenderLabel } from '../../../services/student/studentValidation';
import type {
  ResolvedLearningGroup,
  ResolvedMembership,
} from '../../../types/learningGroup';
import { cn } from '../../../utils/cn';
import { formatNumberID, formatStudentStatusLabel } from '../../../utils/format';

export interface LearningGroupDetailModalProps {
  group: ResolvedLearningGroup | null;
  actor: AuditActor;
  onClose: () => void;
  onEdit: (group: ResolvedLearningGroup) => void;
  onArchiveOrRestore: (group: ResolvedLearningGroup) => void;
}

type DetailSubTab = 'members' | 'history';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function LearningGroupDetailModal({
  group,
  actor,
  onClose,
  onEdit,
  onArchiveOrRestore,
}: LearningGroupDetailModalProps) {
  const { addToast } = useToast();
  const [subTab, setSubTab] = useState<DetailSubTab>('members');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberGenderFilter, setMemberGenderFilter] = useState('ALL');

  // Add member modal state
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [joinDate, setJoinDate] = useState(todayIso());
  const [joinReason, setJoinReason] = useState('');
  const [addMemberError, setAddMemberError] = useState<string | null>(null);

  // Transfer member modal state
  const [transferTarget, setTransferTarget] =
    useState<ResolvedMembership | null>(null);
  const [targetGroupId, setTargetGroupId] = useState('');
  const [transferDate, setTransferDate] = useState(todayIso());
  const [transferReason, setTransferReason] = useState('');
  const [transferError, setTransferError] = useState<string | null>(null);

  // Remove member modal state
  const [removeTarget, setRemoveTarget] = useState<ResolvedMembership | null>(
    null
  );
  const [leaveDate, setLeaveDate] = useState(todayIso());
  const [leaveReason, setLeaveReason] = useState('');
  const [removeError, setRemoveError] = useState<string | null>(null);

  // Quick Change Homeroom Teacher modal state
  const [changeHomeroomOpen, setChangeHomeroomOpen] = useState(false);
  const [nextTeacherId, setNextTeacherId] = useState('');
  const [homeroomError, setHomeroomError] = useState<string | null>(null);

  const activeMembers = group
    ? learningGroupService.getActiveMembersForGroup(group.id)
    : [];
  const groupHistory = group
    ? learningGroupService.getMembershipHistory({ learningGroupId: group.id })
    : [];
  const enrollmentCandidates = group
    ? learningGroupService.getStudentEnrollmentCandidates(group.id)
    : [];
  const transferTargets = group
    ? learningGroupService.getTransferTargetGroups(group.id)
    : [];
  const eligibleTeachers = learningGroupService.getEligibleHomeroomTeachers();

  const normalizedQuery = memberSearch.trim().toLowerCase();
  const filteredMembers = activeMembers.filter((m) => {
    if (memberGenderFilter !== 'ALL' && m.studentGender !== memberGenderFilter) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      m.studentName.toLowerCase().includes(normalizedQuery) ||
      m.studentNis.toLowerCase().includes(normalizedQuery) ||
      m.studentNisn.toLowerCase().includes(normalizedQuery)
    );
  });

  const selectedCandidate =
    enrollmentCandidates.find((c) => c.student.id === selectedStudentId) ??
    null;

  const handleOpenAddMember = () => {
    if (!group) return;
    const firstEligible = enrollmentCandidates.find((c) => c.eligible);
    setSelectedStudentId(
      firstEligible?.student.id ?? enrollmentCandidates[0]?.student.id ?? ''
    );
    setJoinDate(todayIso());
    setJoinReason('');
    setAddMemberError(null);
    setAddMemberOpen(true);
  };

  const handleConfirmAddMember = () => {
    if (!group) return;
    if (!selectedStudentId) {
      setAddMemberError('Pilih peserta didik terlebih dahulu.');
      return;
    }
    const result = learningGroupService.addStudentToGroup(
      {
        learningGroupId: group.id,
        studentId: selectedStudentId,
        joinedDate: joinDate,
        reason: joinReason,
      },
      actor
    );
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Anggota kelas ditambahkan',
        description: result.message,
      });
      setAddMemberOpen(false);
      setAddMemberError(null);
    } else {
      setAddMemberError(result.message ?? 'Gagal menambahkan anggota kelas.');
      addToast({
        variant: 'danger',
        title: 'Penambahan anggota ditolak',
        description: result.message,
      });
    }
  };

  const handleOpenTransfer = (membership: ResolvedMembership) => {
    setTransferTarget(membership);
    setTargetGroupId(transferTargets[0]?.id ?? '');
    setTransferDate(todayIso());
    setTransferReason('');
    setTransferError(null);
  };

  const handleConfirmTransfer = () => {
    if (!transferTarget) return;
    if (!targetGroupId) {
      setTransferError('Pilih rombongan belajar tujuan.');
      return;
    }
    const result = learningGroupService.transferStudent(
      {
        membershipId: transferTarget.id,
        targetGroupId,
        transferDate,
        reason: transferReason,
      },
      actor
    );
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Perpindahan kelas berhasil',
        description: result.message,
      });
      setTransferTarget(null);
      setTransferError(null);
    } else {
      setTransferError(result.message ?? 'Gagal memindahkan peserta didik.');
      addToast({
        variant: 'danger',
        title: 'Perpindahan kelas ditolak',
        description: result.message,
      });
    }
  };

  const handleOpenRemove = (membership: ResolvedMembership) => {
    setRemoveTarget(membership);
    setLeaveDate(todayIso());
    setLeaveReason('');
    setRemoveError(null);
  };

  const handleConfirmRemove = () => {
    if (!removeTarget) return;
    const result = learningGroupService.removeStudentFromGroup(
      {
        membershipId: removeTarget.id,
        leftDate: leaveDate,
        reason: leaveReason,
      },
      actor
    );
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Anggota dikeluarkan',
        description: result.message,
      });
      setRemoveTarget(null);
      setRemoveError(null);
    } else {
      setRemoveError(result.message ?? 'Gagal mengeluarkan anggota.');
    }
  };

  const handleOpenChangeHomeroom = () => {
    if (!group) return;
    setNextTeacherId(group.homeroomTeacherId);
    setHomeroomError(null);
    setChangeHomeroomOpen(true);
  };

  const handleConfirmChangeHomeroom = () => {
    if (!group) return;
    const result = learningGroupService.changeHomeroomTeacher(
      group.id,
      nextTeacherId,
      actor
    );
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Wali kelas diperbarui',
        description: result.message,
      });
      setChangeHomeroomOpen(false);
      setHomeroomError(null);
    } else {
      setHomeroomError(result.message ?? 'Gagal mengubah wali kelas.');
    }
  };

  const hasSubModalOpen =
    addMemberOpen ||
    Boolean(transferTarget) ||
    Boolean(removeTarget) ||
    changeHomeroomOpen;

  return (
    <>
      <Modal
        open={Boolean(group) && !hasSubModalOpen}
        onClose={onClose}
        title={group ? `${group.name} — ${group.gradeLevel}` : 'Detail Rombel'}
        description={
          group
            ? `Tahun Ajaran ${group.academicYearLabel} · Wali Kelas: ${group.homeroomTeacherName} · Diperbarui ${group.updatedAt}`
            : undefined
        }
        size="xl"
        footer={
          group ? (
            <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                {!group.archived && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleOpenChangeHomeroom}
                    leftIcon={
                      <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    }
                  >
                    Ubah Wali Kelas
                  </Button>
                )}
                <Button
                  variant={group.archived ? 'primary' : 'danger'}
                  size="sm"
                  onClick={() => onArchiveOrRestore(group)}
                  leftIcon={
                    group.archived ? (
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                    )
                  }
                >
                  {group.archived ? 'Pulihkan Rombel' : 'Arsipkan Rombel'}
                </Button>
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button variant="outline" size="sm" onClick={onClose}>
                  Tutup
                </Button>
                {!group.archived && (
                  <Button
                    size="sm"
                    onClick={() => onEdit(group)}
                    leftIcon={
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    }
                  >
                    Ubah Identitas
                  </Button>
                )}
              </div>
            </div>
          ) : undefined
        }
      >
        {group && (
          <div className="space-y-5 text-sm">
            {/* Identity Summary */}
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {group.archived ? (
                    <Badge variant="neutral">
                      Diarsipkan ({group.archivedAt})
                    </Badge>
                  ) : (
                    <Badge
                      variant={group.status === 'AKTIF' ? 'success' : 'warning'}
                    >
                      {formatLearningGroupStatusLabel(group.status)}
                    </Badge>
                  )}
                  <Badge variant="info">TA {group.academicYearLabel}</Badge>
                  <Badge variant="neutral">{group.gradeLevel}</Badge>
                </div>
                <span className="text-xs font-semibold tabular-nums text-slate-900">
                  Okupansi: {formatNumberID(group.activeMemberCount)} /{' '}
                  {formatNumberID(group.maxCapacity)} siswa (
                  {group.occupancyPercent}%)
                </span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                <div>
                  <dt className="text-slate-500">Wali Kelas</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">
                    {group.homeroomTeacherName}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Sisa Kursi</dt>
                  <dd className="font-medium text-slate-900 mt-0.5 tabular-nums">
                    {formatNumberID(group.remainingSeats)} kursi tersedia
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Keterangan</dt>
                  <dd className="text-slate-700 mt-0.5">
                    {group.notes || '—'}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Sub-tabs: Anggota Aktif vs Riwayat Rombel */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Tab detail rombongan belajar"
                className="inline-flex items-center gap-1 p-1 rounded-md bg-slate-100 border border-slate-200"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={subTab === 'members'}
                  onClick={() => setSubTab('members')}
                  className={cn(
                    'px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer',
                    subTab === 'members'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  Anggota Kelas Aktif ({formatNumberID(activeMembers.length)})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={subTab === 'history'}
                  onClick={() => setSubTab('history')}
                  className={cn(
                    'px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer',
                    subTab === 'history'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  Riwayat Keanggotaan ({formatNumberID(groupHistory.length)})
                </button>
              </div>

              {subTab === 'members' && !group.archived && group.status === 'AKTIF' && (
                <Button
                  size="sm"
                  onClick={handleOpenAddMember}
                  leftIcon={
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  }
                >
                  Tambah Anggota
                </Button>
              )}
            </div>

            {subTab === 'members' && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <SearchInput
                    value={memberSearch}
                    onChange={setMemberSearch}
                    placeholder="Cari nama, NIS, atau NISN anggota kelas..."
                  />
                  <div className="w-full sm:w-44">
                    <Select
                      aria-label="Filter jenis kelamin anggota kelas"
                      value={memberGenderFilter}
                      onChange={(e) => setMemberGenderFilter(e.target.value)}
                      options={[
                        { value: 'ALL', label: 'Semua Gender' },
                        { value: 'L', label: 'Laki-laki' },
                        { value: 'P', label: 'Perempuan' },
                      ]}
                    />
                  </div>
                </div>

                {filteredMembers.length === 0 ? (
                  <div className="rounded-md border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                    {activeMembers.length === 0
                      ? 'Belum ada peserta didik aktif di rombongan belajar ini.'
                      : 'Tidak ada anggota kelas yang sesuai dengan filter pencarian.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-md">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="px-3 py-2.5 font-semibold">
                            NIS / NISN
                          </th>
                          <th className="px-3 py-2.5 font-semibold">
                            Nama Peserta Didik
                          </th>
                          <th className="px-3 py-2.5 font-semibold">
                            Tgl Masuk
                          </th>
                          <th className="px-3 py-2.5 font-semibold text-right">
                            Aksi Anggota
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredMembers.map((member) => (
                          <tr key={member.id} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                              <p className="font-semibold text-slate-900">
                                {member.studentNis}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                NISN {member.studentNisn}
                              </p>
                            </td>
                            <td className="px-3 py-2.5">
                              <p className="font-medium text-slate-900">
                                {member.studentName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {member.studentGender
                                  ? formatStudentGenderLabel(
                                      member.studentGender
                                    )
                                  : '—'}
                                {member.transferredFromGroupName
                                  ? ` · Pindahan dari ${member.transferredFromGroupName}`
                                  : ''}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                              {member.joinedDate}
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              {!group.archived && group.status === 'AKTIF' ? (
                                <div className="inline-flex items-center gap-1">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="px-2"
                                    onClick={() => handleOpenTransfer(member)}
                                    leftIcon={
                                      <ArrowRightLeft
                                        className="w-3.5 h-3.5"
                                        aria-hidden="true"
                                      />
                                    }
                                  >
                                    Pindahkan
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="px-2 text-rose-700 hover:bg-rose-50"
                                    onClick={() => handleOpenRemove(member)}
                                    leftIcon={
                                      <UserMinus
                                        className="w-3.5 h-3.5"
                                        aria-hidden="true"
                                      />
                                    }
                                  >
                                    Keluarkan
                                  </Button>
                                </div>
                              ) : (
                                <span className="text-slate-400">
                                  Terkunci
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {subTab === 'history' && (
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                {groupHistory.length === 0 ? (
                  <p className="p-6 text-center text-xs text-slate-500">
                    Belum ada catatan riwayat keanggotaan pada rombel ini.
                  </p>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="px-3 py-2.5 font-semibold">
                          Peserta Didik
                        </th>
                        <th className="px-3 py-2.5 font-semibold">Masuk</th>
                        <th className="px-3 py-2.5 font-semibold">Keluar</th>
                        <th className="px-3 py-2.5 font-semibold">Status</th>
                        <th className="px-3 py-2.5 font-semibold">
                          Keterangan Riwayat
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {groupHistory.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-slate-900">
                              {item.studentName}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500">
                              NIS {item.studentNis}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                            {item.joinedDate}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                            {item.leftDate ?? '—'}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <Badge
                              variant={
                                item.status === 'AKTIF'
                                  ? 'success'
                                  : item.status === 'PINDAH'
                                    ? 'info'
                                    : 'warning'
                              }
                            >
                              {formatMembershipStatusLabel(item.status)}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {item.transferredFromGroupName && (
                              <span className="font-medium text-slate-800">
                                Dari {item.transferredFromGroupName} ·{' '}
                              </span>
                            )}
                            {item.transferredToGroupName && (
                              <span className="font-medium text-slate-800">
                                Pindah ke {item.transferredToGroupName} ·{' '}
                              </span>
                            )}
                            {item.reason}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Sub-modal 1: Tambah Anggota Kelas */}
      <Modal
        open={addMemberOpen && Boolean(group)}
        onClose={() => setAddMemberOpen(false)}
        title={
          group ? `Tambah Anggota ke ${group.name}` : 'Tambah Anggota Kelas'
        }
        description="Pilih peserta didik dari Data Peserta Didik. Sistem otomatis memvalidasi status aktif, keanggotaan ganda di tahun ajaran sama, dan kapasitas kelas."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddMemberOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleConfirmAddMember}>
              Tambahkan ke Rombel
            </Button>
          </>
        }
      >
        {group && (
          <div className="space-y-4">
            {addMemberError && (
              <Alert variant="danger" title="Validasi Aturan Bisnis">
                {addMemberError}
              </Alert>
            )}

            <div className="rounded-md bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700 flex items-center justify-between">
              <span>
                Kapasitas {group.name} (TA {group.academicYearLabel})
              </span>
              <strong className="tabular-nums text-slate-900">
                {group.activeMemberCount} / {group.maxCapacity} siswa (Sisa{' '}
                {group.remainingSeats})
              </strong>
            </div>

            <Select
              label="Pilih Peserta Didik (dari Data Peserta Didik)"
              required
              value={selectedStudentId}
              onChange={(e) => {
                setSelectedStudentId(e.target.value);
                setAddMemberError(null);
              }}
              options={[
                { value: '', label: '— Pilih peserta didik —' },
                ...enrollmentCandidates.map((c) => {
                  const statusTag = c.eligible
                    ? formatStudentStatusLabel(c.student.status)
                    : c.existingGroupName
                      ? `Terdaftar di ${c.existingGroupName}`
                      : formatStudentStatusLabel(c.student.status);
                  return {
                    value: c.student.id,
                    label: `${c.student.fullName} (NIS ${c.student.nis}) — ${statusTag}`,
                  };
                }),
              ]}
            />

            {selectedCandidate && !selectedCandidate.eligible && (
              <Alert variant="warning" title="Tidak Memenuhi Syarat Keanggotaan Aktif">
                {selectedCandidate.ineligibleReason}
              </Alert>
            )}

            <Input
              label="Tanggal Masuk Rombel"
              type="date"
              required
              value={joinDate}
              onChange={(e) => setJoinDate(e.target.value)}
            />

            <Textarea
              label="Keterangan Penempatan (Opsional)"
              rows={2}
              value={joinReason}
              onChange={(e) => setJoinReason(e.target.value)}
              placeholder="Contoh: Penempatan awal semester ganjil atau mutasi masuk"
            />
          </div>
        )}
      </Modal>

      {/* Sub-modal 2: Pindahkan Anggota Kelas */}
      <Modal
        open={Boolean(transferTarget) && Boolean(group)}
        onClose={() => setTransferTarget(null)}
        title="Pindahkan Peserta Didik ke Rombel Lain"
        description="Perpindahan akan mencatat tanggal keluar pada rombel asal (status Pindah Kelas) dan membuat keanggotaan baru di rombel tujuan tanpa menghapus riwayat."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setTransferTarget(null)}>
              Batal
            </Button>
            <Button
              onClick={handleConfirmTransfer}
              disabled={transferTargets.length === 0}
            >
              Ya, Pindahkan Peserta Didik
            </Button>
          </>
        }
      >
        {transferTarget && group && (
          <div className="space-y-4">
            {transferError && (
              <Alert variant="danger" title="Perpindahan Ditolak">
                {transferError}
              </Alert>
            )}

            <Alert
              variant="info"
              title={`${transferTarget.studentName} (NIS ${transferTarget.studentNis})`}
            >
              Rombel asal: <strong>{group.name}</strong> (TA{' '}
              {group.academicYearLabel}). Riwayat keanggotaan sebelumnya tetap
              tersimpan utuh.
            </Alert>

            {transferTargets.length === 0 ? (
              <Alert variant="warning" title="Tidak Ada Rombel Tujuan Aktif">
                Belum tersedia rombongan belajar aktif lainnya pada TA{' '}
                {group.academicYearLabel}. Buat rombongan belajar baru terlebih
                dahulu.
              </Alert>
            ) : (
              <Select
                label="Rombongan Belajar Tujuan"
                required
                value={targetGroupId}
                onChange={(e) => {
                  setTargetGroupId(e.target.value);
                  setTransferError(null);
                }}
                options={transferTargets.map((t) => ({
                  value: t.id,
                  label: `${t.name} (${t.gradeLevel}) — ${t.activeMemberCount}/${t.maxCapacity} siswa (Sisa ${t.remainingSeats})`,
                }))}
              />
            )}

            <Input
              label="Tanggal Perpindahan"
              type="date"
              required
              value={transferDate}
              onChange={(e) => setTransferDate(e.target.value)}
            />

            <Textarea
              label="Alasan Perpindahan"
              rows={2}
              value={transferReason}
              onChange={(e) => setTransferReason(e.target.value)}
              placeholder="Contoh: Penyesuaian distribusi rombel paralel atau rekomendasi wali kelas"
            />
          </div>
        )}
      </Modal>

      {/* Sub-modal 3: Keluarkan Anggota Kelas */}
      <Modal
        open={Boolean(removeTarget) && Boolean(group)}
        onClose={() => setRemoveTarget(null)}
        title="Konfirmasi Pengeluaran Anggota Kelas"
        description="Peserta didik akan dikeluarkan dari daftar anggota aktif rombel ini dengan tanggal keluar tercatat di Riwayat Keanggotaan."
        footer={
          <>
            <Button variant="outline" onClick={() => setRemoveTarget(null)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleConfirmRemove}>
              Ya, Keluarkan Anggota
            </Button>
          </>
        }
      >
        {removeTarget && group && (
          <div className="space-y-4">
            {removeError && (
              <Alert variant="danger" title="Gagal Mengeluarkan Anggota">
                {removeError}
              </Alert>
            )}

            <Alert variant="warning" title={removeTarget.studentName}>
              Akan dikeluarkan dari <strong>{group.name}</strong>. Catatan
              keanggotaan tidak dihapus dan tetap dapat ditelusuri pada tab
              Riwayat Keanggotaan.
            </Alert>

            <Input
              label="Tanggal Keluar Rombel"
              type="date"
              required
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
            />

            <Textarea
              label="Alasan Pengeluaran"
              rows={2}
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              placeholder="Contoh: Mutasi keluar sekolah, cuti belajar, atau peninjauan ulang penempatan"
            />
          </div>
        )}
      </Modal>

      {/* Sub-modal 4: Ubah Wali Kelas Cepat */}
      <Modal
        open={changeHomeroomOpen && Boolean(group)}
        onClose={() => setChangeHomeroomOpen(false)}
        title={group ? `Ubah Wali Kelas — ${group.name}` : 'Ubah Wali Kelas'}
        description="Perubahan wali kelas hanya mengganti pendidik pengampu aktif dan tidak mengubah riwayat keanggotaan peserta didik."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setChangeHomeroomOpen(false)}
            >
              Batal
            </Button>
            <Button onClick={handleConfirmChangeHomeroom}>
              Simpan Wali Kelas
            </Button>
          </>
        }
      >
        {group && (
          <div className="space-y-4">
            {homeroomError && (
              <Alert variant="danger" title="Validasi Wali Kelas">
                {homeroomError}
              </Alert>
            )}

            <Alert variant="info" title="Aturan Keutuhan Riwayat">
              Wali kelas saat ini: <strong>{group.homeroomTeacherName}</strong>.
              Mengganti wali kelas tidak akan mengubah data atau riwayat
              keanggotaan {group.activeMemberCount} peserta didik di kelas ini.
            </Alert>

            <Select
              label="Pilih Wali Kelas Baru (Guru Aktif)"
              required
              value={nextTeacherId}
              onChange={(e) => {
                setNextTeacherId(e.target.value);
                setHomeroomError(null);
              }}
              options={eligibleTeachers.map((t) => ({
                value: t.id,
                label: `${t.fullName} — ${t.positionTitle}`,
              }))}
            />
          </div>
        )}
      </Modal>
    </>
  );
}
