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
import { teacherService } from '../../../services/teacher/teacherService';
import { hasTeacherErrors } from '../../../services/teacher/teacherValidation';
import type { FieldChangeDiff } from '../../../types/institution';
import type {
  EmploymentStatus,
  PtkType,
  TeacherAccountStatus,
  TeacherEducationLevel,
  TeacherFormInput,
  TeacherGender,
  TeacherProfileRecord,
  TeacherValidationErrors,
} from '../../../types/teacher';

export interface TeacherFormModalProps {
  open: boolean;
  editingTeacher: TeacherProfileRecord | null;
  actor: AuditActor;
  onClose: () => void;
}

const EMPTY_FORM: TeacherFormInput = {
  fullName: '',
  nip: '',
  nuptk: '',
  gender: 'P',
  birthPlace: '',
  birthDate: '',
  address: '',
  phone: '',
  email: '',
  employmentStatus: 'PNS',
  ptkType: 'GURU_KELAS',
  positionTitle: '',
  lastEducation: 'D4_S1',
  studyField: '',
  startDate: '',
  status: 'AKTIF',
};

function recordToForm(record: TeacherProfileRecord): TeacherFormInput {
  return {
    fullName: record.fullName,
    nip: record.nip,
    nuptk: record.nuptk,
    gender: record.gender,
    birthPlace: record.birthPlace,
    birthDate: record.birthDate,
    address: record.address,
    phone: record.phone,
    email: record.email,
    employmentStatus: record.employmentStatus,
    ptkType: record.ptkType,
    positionTitle: record.positionTitle,
    lastEducation: record.lastEducation,
    studyField: record.studyField,
    startDate: record.startDate,
    status: record.status,
  };
}

export function TeacherFormModal({
  open,
  editingTeacher,
  actor,
  onClose,
}: TeacherFormModalProps) {
  const { addToast } = useToast();
  const [draft, setDraft] = useState<TeacherFormInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<TeacherValidationErrors>({});
  const [confirmDiffs, setConfirmDiffs] = useState<FieldChangeDiff[] | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    setDraft(editingTeacher ? recordToForm(editingTeacher) : EMPTY_FORM);
    setErrors({});
    setConfirmDiffs(null);
  }, [open, editingTeacher]);

  const updateField = <K extends keyof TeacherFormInput>(
    field: K,
    value: TeacherFormInput[K]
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
    const validationErrors = teacherService.validateDraft(
      draft,
      editingTeacher?.id
    );
    setErrors(validationErrors);
    if (hasTeacherErrors(validationErrors)) {
      addToast({
        variant: 'danger',
        title: 'Validasi data guru gagal',
        description:
          'Periksa kolom wajib serta pastikan NIP, NUPTK, dan Email tidak duplikat.',
      });
      return;
    }

    const diffs = editingTeacher
      ? teacherService.previewUpdateDiffs(editingTeacher.id, draft)
      : teacherService.previewCreateDiffs(draft);

    if (diffs.length === 0) {
      addToast({
        variant: 'info',
        title: 'Tidak ada perubahan',
        description: 'Data guru masih sama dengan data tersimpan.',
      });
      return;
    }

    setConfirmDiffs(diffs);
  };

  const handleConfirmSave = () => {
    const result = editingTeacher
      ? teacherService.updateTeacher(editingTeacher.id, draft, actor)
      : teacherService.createTeacher(draft, actor);

    if (result.ok) {
      addToast({
        variant: 'success',
        title: editingTeacher ? 'Data guru diperbarui' : 'Data guru ditambahkan',
        description: result.message,
      });
      setConfirmDiffs(null);
      onClose();
    } else {
      setErrors(result.errors ?? {});
      setConfirmDiffs(null);
      addToast({
        variant: 'danger',
        title: 'Gagal menyimpan data guru',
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
          editingTeacher ? `Ubah Data Guru — ${editingTeacher.fullName}` : 'Tambah Data Guru'
        }
        description="Lengkapi identitas guru dan informasi kepegawaian. Perubahan memerlukan konfirmasi sebelum disimpan."
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" form="teacher-profile-form">
              {editingTeacher ? 'Tinjau Perubahan' : 'Tinjau & Simpan Guru'}
            </Button>
          </>
        }
      >
        <form
          id="teacher-profile-form"
          onSubmit={handleSubmit}
          noValidate
          className="space-y-6"
        >
          {/* Identitas Guru */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-600 pb-1.5 border-b border-slate-200">
              1. Identitas Guru
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="md:col-span-2 lg:col-span-2">
                <Input
                  label="Nama Lengkap"
                  required
                  value={draft.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  error={errors.fullName}
                  placeholder="Nama lengkap beserta gelar"
                />
              </div>

              <Select
                label="Jenis Kelamin"
                required
                value={draft.gender}
                onChange={(e) =>
                  updateField('gender', e.target.value as TeacherGender)
                }
                error={errors.gender}
                options={[
                  { value: 'L', label: 'Laki-laki' },
                  { value: 'P', label: 'Perempuan' },
                ]}
              />

              <Input
                label="NIP (Opsional)"
                inputMode="numeric"
                maxLength={18}
                value={draft.nip}
                onChange={(e) => updateField('nip', e.target.value)}
                error={errors.nip}
                helperText="18 digit angka jika ASN (tidak boleh duplikat)"
                placeholder="Kosongkan jika non-ASN"
                className="font-mono"
              />

              <Input
                label="NUPTK (Opsional)"
                inputMode="numeric"
                maxLength={16}
                value={draft.nuptk}
                onChange={(e) => updateField('nuptk', e.target.value)}
                error={errors.nuptk}
                helperText="16 digit angka jika memiliki NUPTK"
                placeholder="Kosongkan jika belum ada"
                className="font-mono"
              />

              <Input
                label="Tempat Lahir"
                required
                value={draft.birthPlace}
                onChange={(e) => updateField('birthPlace', e.target.value)}
                error={errors.birthPlace}
                placeholder="Contoh: Bandung"
              />

              <Input
                label="Tanggal Lahir"
                type="date"
                required
                value={draft.birthDate}
                onChange={(e) => updateField('birthDate', e.target.value)}
                error={errors.birthDate}
              />

              <Input
                label="Nomor Telepon"
                type="tel"
                required
                value={draft.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                error={errors.phone}
                placeholder="0812-xxxx-xxxx"
              />

              <Input
                label="Email"
                type="email"
                required
                value={draft.email}
                onChange={(e) => updateField('email', e.target.value)}
                error={errors.email}
                placeholder="nama.guru@sekolah.sch.id"
              />
            </div>

            <Textarea
              label="Alamat Domisili"
              required
              rows={2}
              value={draft.address}
              onChange={(e) => updateField('address', e.target.value)}
              error={errors.address}
              placeholder="Alamat lengkap tempat tinggal saat ini"
            />
          </div>

          {/* Informasi Kepegawaian */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-600 pb-1.5 border-b border-slate-200">
              2. Informasi Kepegawaian
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Select
                label="Status Kepegawaian"
                required
                value={draft.employmentStatus}
                onChange={(e) =>
                  updateField(
                    'employmentStatus',
                    e.target.value as EmploymentStatus
                  )
                }
                error={errors.employmentStatus}
                options={[
                  { value: 'PNS', label: 'PNS' },
                  { value: 'PPPK', label: 'PPPK' },
                  { value: 'GTY', label: 'GTY (Tetap Yayasan)' },
                  { value: 'GTT_HONORER', label: 'GTT / Honorer' },
                ]}
              />

              <Select
                label="Jenis PTK"
                required
                value={draft.ptkType}
                onChange={(e) =>
                  updateField('ptkType', e.target.value as PtkType)
                }
                error={errors.ptkType}
                options={[
                  { value: 'GURU_KELAS', label: 'Guru Kelas' },
                  { value: 'GURU_MAPEL', label: 'Guru Mata Pelajaran' },
                  { value: 'GURU_BK', label: 'Guru BK' },
                  { value: 'KEPALA_SEKOLAH', label: 'Kepala Sekolah' },
                  {
                    value: 'TENAGA_KEPENDIDIKAN',
                    label: 'Tenaga Kependidikan',
                  },
                ]}
              />

              <Input
                label="Jabatan"
                required
                value={draft.positionTitle}
                onChange={(e) => updateField('positionTitle', e.target.value)}
                error={errors.positionTitle}
                placeholder="Contoh: Wali Kelas III-A"
              />

              <Select
                label="Pendidikan Terakhir"
                required
                value={draft.lastEducation}
                onChange={(e) =>
                  updateField(
                    'lastEducation',
                    e.target.value as TeacherEducationLevel
                  )
                }
                error={errors.lastEducation}
                options={[
                  { value: 'SMA_SEDERAJAT', label: 'SMA / Sederajat' },
                  { value: 'D3', label: 'Diploma III (D3)' },
                  { value: 'D4_S1', label: 'Sarjana (S1 / D4)' },
                  { value: 'S2', label: 'Magister (S2)' },
                  { value: 'S3', label: 'Doktor (S3)' },
                ]}
              />

              <Input
                label="Bidang Studi"
                required
                value={draft.studyField}
                onChange={(e) => updateField('studyField', e.target.value)}
                error={errors.studyField}
                placeholder="Contoh: Pendidikan Matematika"
              />

              <Input
                label="Tanggal Mulai Bertugas"
                type="date"
                required
                value={draft.startDate}
                onChange={(e) => updateField('startDate', e.target.value)}
                error={errors.startDate}
              />

              <Select
                label="Status Keaktifan"
                required
                value={draft.status}
                onChange={(e) =>
                  updateField('status', e.target.value as TeacherAccountStatus)
                }
                error={errors.status}
                options={[
                  { value: 'AKTIF', label: 'Aktif' },
                  { value: 'NONAKTIF', label: 'Nonaktif' },
                ]}
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Confirmation Dialog Before Committing */}
      <Modal
        open={Boolean(confirmDiffs)}
        onClose={() => setConfirmDiffs(null)}
        title={
          editingTeacher
            ? 'Konfirmasi Perubahan Data Guru'
            : 'Konfirmasi Penambahan Data Guru'
        }
        description="Periksa ringkasan perubahan data di bawah ini sebelum menyimpan. Semua perubahan dicatat pada Audit Perubahan."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDiffs(null)}>
              Kembali ke Formulir
            </Button>
            <Button onClick={handleConfirmSave}>Ya, Simpan Data Guru</Button>
          </>
        }
      >
        {confirmDiffs && (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-3 py-2 font-semibold">Atribut</th>
                  <th className="px-3 py-2 font-semibold">Sebelum</th>
                  <th className="px-3 py-2 font-semibold">Sesudah</th>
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
