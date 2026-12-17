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
import { studentService } from '../../../services/student/studentService';
import { hasStudentErrors } from '../../../services/student/studentValidation';
import type { FieldChangeDiff } from '../../../types/institution';
import type {
  StudentFormInput,
  StudentGender,
  StudentProfileRecord,
  StudentReligion,
  StudentStatus,
  StudentValidationErrors,
} from '../../../types/student';

export interface StudentFormModalProps {
  open: boolean;
  editingStudent: StudentProfileRecord | null;
  defaultEntryYear: string;
  actor: AuditActor;
  onClose: () => void;
}

function createEmptyForm(defaultEntryYear: string): StudentFormInput {
  return {
    nis: '',
    nisn: '',
    fullName: '',
    gender: 'L',
    birthPlace: '',
    birthDate: '',
    religion: 'ISLAM',
    address: '',
    village: '',
    district: '',
    city: '',
    province: '',
    postalCode: '',
    studentPhone: '',
    fatherName: '',
    fatherOccupation: '',
    fatherPhone: '',
    motherName: '',
    motherOccupation: '',
    motherPhone: '',
    guardianName: '',
    guardianPhone: '',
    entryDate: '',
    entryYear: defaultEntryYear,
    previousSchool: '',
    status: 'AKTIF',
    notes: '',
  };
}

function recordToForm(record: StudentProfileRecord): StudentFormInput {
  return {
    nis: record.nis,
    nisn: record.nisn,
    fullName: record.fullName,
    gender: record.gender,
    birthPlace: record.birthPlace,
    birthDate: record.birthDate,
    religion: record.religion,
    address: record.address,
    village: record.village,
    district: record.district,
    city: record.city,
    province: record.province,
    postalCode: record.postalCode,
    studentPhone: record.studentPhone,
    fatherName: record.fatherName,
    fatherOccupation: record.fatherOccupation,
    fatherPhone: record.fatherPhone,
    motherName: record.motherName,
    motherOccupation: record.motherOccupation,
    motherPhone: record.motherPhone,
    guardianName: record.guardianName,
    guardianPhone: record.guardianPhone,
    entryDate: record.entryDate,
    entryYear: record.entryYear,
    previousSchool: record.previousSchool,
    status: record.status,
    notes: record.notes,
  };
}

export function StudentFormModal({
  open,
  editingStudent,
  defaultEntryYear,
  actor,
  onClose,
}: StudentFormModalProps) {
  const { addToast } = useToast();
  const [draft, setDraft] = useState<StudentFormInput>(() =>
    createEmptyForm(defaultEntryYear)
  );
  const [errors, setErrors] = useState<StudentValidationErrors>({});
  const [confirmDiffs, setConfirmDiffs] = useState<FieldChangeDiff[] | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    setDraft(
      editingStudent
        ? recordToForm(editingStudent)
        : createEmptyForm(defaultEntryYear)
    );
    setErrors({});
    setConfirmDiffs(null);
  }, [open, editingStudent, defaultEntryYear]);

  const updateField = <K extends keyof StudentFormInput>(
    field: K,
    value: StudentFormInput[K]
  ) => {
    setDraft((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'entryDate' && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        next.entryYear = value.slice(0, 4);
      }
      return next;
    });
    setErrors((prev) => {
      if (!prev[field] && !(field === 'entryDate' && prev.entryYear)) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      if (field === 'entryDate') {
        delete next.entryYear;
      }
      return next;
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const validationErrors = studentService.validateDraft(
      draft,
      editingStudent?.id
    );
    setErrors(validationErrors);
    if (hasStudentErrors(validationErrors)) {
      addToast({
        variant: 'danger',
        title: 'Validasi data peserta didik gagal',
        description:
          'Periksa kembali kolom wajib, format NISN 10 digit, data orang tua, serta duplikasi NIS/NISN.',
      });
      return;
    }

    const diffs = editingStudent
      ? studentService.previewUpdateDiffs(editingStudent.id, draft)
      : studentService.previewCreateDiffs(draft);

    if (diffs.length === 0) {
      addToast({
        variant: 'info',
        title: 'Tidak ada perubahan',
        description: 'Data peserta didik masih sama dengan data tersimpan.',
      });
      return;
    }

    setConfirmDiffs(diffs);
  };

  const handleConfirmSave = () => {
    const result = editingStudent
      ? studentService.updateStudent(editingStudent.id, draft, actor)
      : studentService.createStudent(draft, actor);

    if (result.ok) {
      addToast({
        variant: 'success',
        title: editingStudent
          ? 'Data peserta didik diperbarui'
          : 'Data peserta didik ditambahkan',
        description: result.message,
      });
      setConfirmDiffs(null);
      onClose();
    } else {
      setErrors(result.errors ?? {});
      setConfirmDiffs(null);
      addToast({
        variant: 'danger',
        title: 'Gagal menyimpan data peserta didik',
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
          editingStudent
            ? `Ubah Data Peserta Didik — ${editingStudent.fullName}`
            : 'Tambah Data Peserta Didik'
        }
        description="Lengkapi identitas peserta didik, data orang tua/wali, dan administrasi pendidikan. NIS dan NISN disimpan sebagai teks agar nol di depan tetap utuh."
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" form="student-profile-form">
              {editingStudent ? 'Tinjau Perubahan' : 'Tinjau & Simpan Siswa'}
            </Button>
          </>
        }
      >
        <form
          id="student-profile-form"
          onSubmit={handleSubmit}
          noValidate
          className="space-y-6"
        >
          {/* 1. Identitas Peserta Didik */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-600 pb-1.5 border-b border-slate-200">
              1. Identitas Peserta Didik
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Input
                label="NIS"
                required
                value={draft.nis}
                onChange={(e) => updateField('nis', e.target.value)}
                error={errors.nis}
                helperText="Disimpan sebagai teks (nol di depan dipertahankan)"
                placeholder="Contoh: 026010"
                className="font-mono"
              />

              <Input
                label="NISN (Opsional, 10 Digit)"
                inputMode="numeric"
                maxLength={10}
                value={draft.nisn}
                onChange={(e) => updateField('nisn', e.target.value)}
                error={errors.nisn}
                helperText="Tepat 10 digit jika diisi; nol di depan tetap utuh"
                placeholder="Contoh: 0091234568"
                className="font-mono"
              />

              <Select
                label="Jenis Kelamin"
                required
                value={draft.gender}
                onChange={(e) =>
                  updateField('gender', e.target.value as StudentGender)
                }
                error={errors.gender}
                options={[
                  { value: 'L', label: 'Laki-laki' },
                  { value: 'P', label: 'Perempuan' },
                ]}
              />

              <div className="md:col-span-2 lg:col-span-2">
                <Input
                  label="Nama Lengkap"
                  required
                  value={draft.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  error={errors.fullName}
                  placeholder="Nama lengkap sesuai akta kelahiran"
                />
              </div>

              <Select
                label="Agama"
                required
                value={draft.religion}
                onChange={(e) =>
                  updateField('religion', e.target.value as StudentReligion)
                }
                error={errors.religion}
                options={[
                  { value: 'ISLAM', label: 'Islam' },
                  { value: 'KRISTEN', label: 'Kristen' },
                  { value: 'KATOLIK', label: 'Katolik' },
                  { value: 'HINDU', label: 'Hindu' },
                  { value: 'BUDDHA', label: 'Buddha' },
                  { value: 'KONGHUCU', label: 'Konghucu' },
                  { value: 'LAINNYA', label: 'Kepercayaan / Lainnya' },
                ]}
              />

              <Input
                label="Tempat Lahir"
                required
                value={draft.birthPlace}
                onChange={(e) => updateField('birthPlace', e.target.value)}
                error={errors.birthPlace}
                placeholder="Contoh: Jakarta"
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
                label="Nomor Telepon Peserta Didik (Opsional)"
                type="tel"
                value={draft.studentPhone}
                onChange={(e) => updateField('studentPhone', e.target.value)}
                error={errors.studentPhone}
                placeholder="Kosongkan jika tidak tersedia"
              />
            </div>

            <Textarea
              label="Alamat Lengkap"
              required
              rows={2}
              value={draft.address}
              onChange={(e) => updateField('address', e.target.value)}
              error={errors.address}
              placeholder="Nama jalan, nomor rumah, RT/RW"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Input
                label="Desa / Kelurahan"
                required
                value={draft.village}
                onChange={(e) => updateField('village', e.target.value)}
                error={errors.village}
                placeholder="Contoh: Cempaka Putih Barat"
              />

              <Input
                label="Kecamatan"
                required
                value={draft.district}
                onChange={(e) => updateField('district', e.target.value)}
                error={errors.district}
                placeholder="Contoh: Cempaka Putih"
              />

              <Input
                label="Kabupaten / Kota"
                required
                value={draft.city}
                onChange={(e) => updateField('city', e.target.value)}
                error={errors.city}
                placeholder="Contoh: Jakarta Pusat"
              />

              <Input
                label="Provinsi"
                required
                value={draft.province}
                onChange={(e) => updateField('province', e.target.value)}
                error={errors.province}
                placeholder="Contoh: DKI Jakarta"
              />

              <Input
                label="Kode Pos"
                required
                inputMode="numeric"
                maxLength={5}
                value={draft.postalCode}
                onChange={(e) => updateField('postalCode', e.target.value)}
                error={errors.postalCode}
                placeholder="5 digit angka"
                className="font-mono"
              />
            </div>
          </div>

          {/* 2. Data Orang Tua / Wali */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-600 pb-1.5 border-b border-slate-200">
              2. Data Orang Tua / Wali
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Input
                label="Nama Ayah"
                required
                value={draft.fatherName}
                onChange={(e) => updateField('fatherName', e.target.value)}
                error={errors.fatherName}
                placeholder="Nama lengkap ayah"
              />

              <Input
                label="Pekerjaan Ayah"
                required
                value={draft.fatherOccupation}
                onChange={(e) =>
                  updateField('fatherOccupation', e.target.value)
                }
                error={errors.fatherOccupation}
                placeholder="Contoh: Pegawai Swasta"
              />

              <Input
                label="Nomor Telepon Ayah"
                type="tel"
                required
                value={draft.fatherPhone}
                onChange={(e) => updateField('fatherPhone', e.target.value)}
                error={errors.fatherPhone}
                placeholder="0812-xxxx-xxxx"
              />

              <Input
                label="Nama Ibu"
                required
                value={draft.motherName}
                onChange={(e) => updateField('motherName', e.target.value)}
                error={errors.motherName}
                placeholder="Nama lengkap ibu"
              />

              <Input
                label="Pekerjaan Ibu"
                required
                value={draft.motherOccupation}
                onChange={(e) =>
                  updateField('motherOccupation', e.target.value)
                }
                error={errors.motherOccupation}
                placeholder="Contoh: Ibu Rumah Tangga"
              />

              <Input
                label="Nomor Telepon Ibu"
                type="tel"
                required
                value={draft.motherPhone}
                onChange={(e) => updateField('motherPhone', e.target.value)}
                error={errors.motherPhone}
                placeholder="0813-xxxx-xxxx"
              />

              <Input
                label="Nama Wali (Opsional)"
                value={draft.guardianName}
                onChange={(e) => updateField('guardianName', e.target.value)}
                error={errors.guardianName}
                placeholder="Kosongkan jika tidak ada wali"
              />

              <Input
                label="Nomor Telepon Wali (Opsional)"
                type="tel"
                value={draft.guardianPhone}
                onChange={(e) => updateField('guardianPhone', e.target.value)}
                error={errors.guardianPhone}
                placeholder="08xx-xxxx-xxxx"
              />
            </div>
          </div>

          {/* 3. Data Administrasi Pendidikan */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-600 pb-1.5 border-b border-slate-200">
              3. Data Administrasi Pendidikan
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Input
                label="Tanggal Masuk"
                type="date"
                required
                value={draft.entryDate}
                onChange={(e) => updateField('entryDate', e.target.value)}
                error={errors.entryDate}
              />

              <Input
                label="Tahun Masuk"
                required
                inputMode="numeric"
                maxLength={4}
                value={draft.entryYear}
                onChange={(e) => updateField('entryYear', e.target.value)}
                error={errors.entryYear}
                placeholder="Contoh: 2026"
                className="font-mono"
              />

              <Input
                label="Asal Sekolah"
                required
                value={draft.previousSchool}
                onChange={(e) => updateField('previousSchool', e.target.value)}
                error={errors.previousSchool}
                placeholder="Contoh: TK Tunas Bangsa"
              />

              <Select
                label="Status Peserta Didik"
                required
                value={draft.status}
                onChange={(e) =>
                  updateField('status', e.target.value as StudentStatus)
                }
                error={errors.status}
                options={[
                  { value: 'AKTIF', label: 'Aktif' },
                  { value: 'PINDAH_MASUK', label: 'Pindah Masuk' },
                  { value: 'PINDAH_KELUAR', label: 'Pindah Keluar' },
                  { value: 'LULUS', label: 'Lulus' },
                  { value: 'TIDAK_AKTIF', label: 'Tidak Aktif' },
                ]}
              />
            </div>

            <Textarea
              label="Keterangan Tambahan (Opsional)"
              rows={2}
              value={draft.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              error={errors.notes}
              placeholder="Catatan administrasi, riwayat mutasi, atau informasi penting lainnya"
            />
          </div>
        </form>
      </Modal>

      {/* Confirmation Diff Modal */}
      <Modal
        open={Boolean(confirmDiffs)}
        onClose={() => setConfirmDiffs(null)}
        title={
          editingStudent
            ? 'Konfirmasi Perubahan Data Peserta Didik'
            : 'Konfirmasi Penambahan Data Peserta Didik'
        }
        description="Periksa ringkasan perubahan data di bawah ini sebelum menyimpan. Semua perubahan dicatat pada Audit Perubahan."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDiffs(null)}>
              Kembali ke Formulir
            </Button>
            <Button onClick={handleConfirmSave}>
              Ya, Simpan Peserta Didik
            </Button>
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
                    <td className="px-3 py-2 text-slate-500 font-mono">
                      {diff.before}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-900 font-mono">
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
