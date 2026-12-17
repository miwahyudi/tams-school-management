import { useEffect, useState, type FormEvent } from 'react';
import {
  Button,
  Input,
  Modal,
  Select,
  Textarea,
} from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import type { AuditActor } from '../../../services/institution/institutionService';
import { learningGroupService } from '../../../services/learningGroup/learningGroupService';
import { hasLearningGroupErrors } from '../../../services/learningGroup/learningGroupValidation';
import type {
  AcademicYearRecord,
  FieldChangeDiff,
} from '../../../types/institution';
import type {
  LearningGroupFormInput,
  LearningGroupStatus,
  LearningGroupValidationErrors,
  ResolvedLearningGroup,
} from '../../../types/learningGroup';
import type { TeacherProfileRecord } from '../../../types/teacher';

export interface LearningGroupFormModalProps {
  open: boolean;
  editingGroup: ResolvedLearningGroup | null;
  defaultAcademicYearId: string;
  academicYears: AcademicYearRecord[];
  eligibleTeachers: TeacherProfileRecord[];
  gradeLevels: string[];
  actor: AuditActor;
  onClose: () => void;
}

function createEmptyForm(
  defaultAcademicYearId: string,
  gradeLevels: string[],
  eligibleTeachers: TeacherProfileRecord[]
): LearningGroupFormInput {
  return {
    name: '',
    gradeLevel: gradeLevels[0] ?? 'Kelas I',
    academicYearId: defaultAcademicYearId,
    homeroomTeacherId: eligibleTeachers[0]?.id ?? '',
    maxCapacity: 28,
    status: 'AKTIF',
    notes: '',
  };
}

function groupToForm(group: ResolvedLearningGroup): LearningGroupFormInput {
  return {
    name: group.name,
    gradeLevel: group.gradeLevel,
    academicYearId: group.academicYearId,
    homeroomTeacherId: group.homeroomTeacherId,
    maxCapacity: group.maxCapacity,
    status: group.status,
    notes: group.notes,
  };
}

export function LearningGroupFormModal({
  open,
  editingGroup,
  defaultAcademicYearId,
  academicYears,
  eligibleTeachers,
  gradeLevels,
  actor,
  onClose,
}: LearningGroupFormModalProps) {
  const { addToast } = useToast();
  const [draft, setDraft] = useState<LearningGroupFormInput>(() =>
    createEmptyForm(defaultAcademicYearId, gradeLevels, eligibleTeachers)
  );
  const [errors, setErrors] = useState<LearningGroupValidationErrors>({});
  const [confirmDiffs, setConfirmDiffs] = useState<FieldChangeDiff[] | null>(
    null
  );

  const lockAcademicYear = Boolean(
    editingGroup && learningGroupService.hasAnyMemberships(editingGroup.id)
  );

  useEffect(() => {
    if (!open) return;
    setDraft(
      editingGroup
        ? groupToForm(editingGroup)
        : createEmptyForm(defaultAcademicYearId, gradeLevels, eligibleTeachers)
    );
    setErrors({});
    setConfirmDiffs(null);
  }, [open, editingGroup, defaultAcademicYearId, gradeLevels, eligibleTeachers]);

  const updateField = <K extends keyof LearningGroupFormInput>(
    field: K,
    value: LearningGroupFormInput[K]
  ) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const validationErrors = learningGroupService.validateGroupDraft(
      draft,
      editingGroup?.id
    );
    setErrors(validationErrors);
    if (hasLearningGroupErrors(validationErrors)) {
      addToast({
        variant: 'danger',
        title: 'Validasi rombongan belajar gagal',
        description:
          'Periksa nama rombel, tahun ajaran, wali kelas aktif, dan kapasitas maksimal.',
      });
      return;
    }

    const diffs = editingGroup
      ? learningGroupService.previewUpdateGroupDiffs(editingGroup.id, draft)
      : learningGroupService.previewCreateGroupDiffs(draft);

    if (diffs.length === 0) {
      addToast({
        variant: 'info',
        title: 'Tidak ada perubahan',
        description: 'Data rombongan belajar masih sama dengan data tersimpan.',
      });
      return;
    }

    setConfirmDiffs(diffs);
  };

  const handleConfirmSave = () => {
    const result = editingGroup
      ? learningGroupService.updateLearningGroup(editingGroup.id, draft, actor)
      : learningGroupService.createLearningGroup(draft, actor);

    if (result.ok) {
      addToast({
        variant: 'success',
        title: editingGroup
          ? 'Rombongan belajar diperbarui'
          : 'Rombongan belajar ditambahkan',
        description: result.message,
      });
      setConfirmDiffs(null);
      onClose();
    } else {
      setErrors(result.errors ?? {});
      setConfirmDiffs(null);
      addToast({
        variant: 'danger',
        title: 'Gagal menyimpan rombongan belajar',
        description: result.message,
      });
    }
  };

  return (
    <>
      <Modal
        open={open && !confirmDiffs}
        onClose={onClose}
        title={
          editingGroup
            ? `Ubah Rombongan Belajar — ${editingGroup.name}`
            : 'Tambah Rombongan Belajar'
        }
        description="Tetapkan identitas kelas, tahun ajaran, wali kelas dari Data Guru aktif, dan kapasitas maksimal."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" form="learning-group-form">
              {editingGroup ? 'Tinjau Perubahan' : 'Tinjau & Simpan Rombel'}
            </Button>
          </>
        }
      >
        <form
          id="learning-group-form"
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Nama Rombongan Belajar"
              required
              value={draft.name}
              onChange={(e) => updateField('name', e.target.value)}
              error={errors.name}
              placeholder="Contoh: Kelas IV-B"
            />

            <Select
              label="Tingkat / Kelas"
              required
              value={draft.gradeLevel}
              onChange={(e) => updateField('gradeLevel', e.target.value)}
              error={errors.gradeLevel}
              options={gradeLevels.map((level) => ({
                value: level,
                label: level,
              }))}
            />

            <Select
              label="Tahun Ajaran"
              required
              disabled={lockAcademicYear}
              value={draft.academicYearId}
              onChange={(e) => updateField('academicYearId', e.target.value)}
              error={errors.academicYearId}
              helperText={
                lockAcademicYear
                  ? 'Tahun ajaran terkunci karena rombel sudah memiliki riwayat keanggotaan.'
                  : 'Satu rombongan belajar hanya berlaku pada satu tahun ajaran.'
              }
              options={academicYears.map((ay) => ({
                value: ay.id,
                label: `TA ${ay.year} (${ay.status === 'AKTIF' ? 'Aktif' : ay.status})`,
              }))}
            />

            <Select
              label="Wali Kelas (Guru Aktif)"
              required
              value={draft.homeroomTeacherId}
              onChange={(e) => updateField('homeroomTeacherId', e.target.value)}
              error={errors.homeroomTeacherId}
              helperText="Diambil langsung dari Data Guru berstatus Aktif."
              options={[
                { value: '', label: '— Pilih wali kelas aktif —' },
                ...eligibleTeachers.map((teacher) => ({
                  value: teacher.id,
                  label: `${teacher.fullName} — ${teacher.positionTitle}`,
                })),
              ]}
            />

            <Input
              label="Kapasitas Maksimal"
              type="number"
              min={1}
              max={60}
              required
              value={String(draft.maxCapacity)}
              onChange={(e) =>
                updateField(
                  'maxCapacity',
                  e.target.value === '' ? 0 : Number(e.target.value)
                )
              }
              error={errors.maxCapacity}
              helperText={
                editingGroup
                  ? `Minimal ${Math.max(1, editingGroup.activeMemberCount)} siswa (anggota aktif saat ini: ${editingGroup.activeMemberCount}).`
                  : 'Rentang 1–60 peserta didik per rombel.'
              }
            />

            <Select
              label="Status Rombongan Belajar"
              required
              value={draft.status}
              onChange={(e) =>
                updateField('status', e.target.value as LearningGroupStatus)
              }
              error={errors.status}
              options={[
                { value: 'AKTIF', label: 'Aktif' },
                { value: 'NONAKTIF', label: 'Nonaktif' },
              ]}
            />
          </div>

          <Textarea
            label="Keterangan (Opsional)"
            rows={2}
            value={draft.notes}
            onChange={(e) => updateField('notes', e.target.value)}
            error={errors.notes}
            placeholder="Catatan ruang kelas, penempatan paralel, atau informasi operasional lainnya"
          />
        </form>
      </Modal>

      {/* Confirmation Diff Modal */}
      <Modal
        open={Boolean(confirmDiffs)}
        onClose={() => setConfirmDiffs(null)}
        title={
          editingGroup
            ? 'Konfirmasi Perubahan Rombongan Belajar'
            : 'Konfirmasi Penambahan Rombongan Belajar'
        }
        description="Periksa ringkasan perubahan di bawah ini sebelum menyimpan. Semua perubahan dicatat pada Audit Perubahan."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDiffs(null)}>
              Kembali ke Formulir
            </Button>
            <Button onClick={handleConfirmSave}>Ya, Simpan Rombel</Button>
          </>
        }
      >
        {confirmDiffs && (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-3 py-2 font-semibold">Atribut</th>
                  <th className="px-3 py-2 font-semibold">Data Sebelum</th>
                  <th className="px-3 py-2 font-semibold">Data Sesudah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {confirmDiffs.map((diff) => (
                  <tr key={diff.field}>
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {diff.label}
                    </td>
                    <td className="px-3 py-2 text-slate-500">{diff.before}</td>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {diff.after}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </>
  );
}
