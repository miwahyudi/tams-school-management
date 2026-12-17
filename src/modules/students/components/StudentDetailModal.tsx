import { Archive, Pencil, Power, RotateCcw } from 'lucide-react';
import { Badge, Button, Modal } from '../../../components/ui';
import {
  formatStudentGenderLabel,
  formatStudentReligionLabel,
} from '../../../services/student/studentValidation';
import type { StudentProfileRecord } from '../../../types/student';
import {
  formatStudentStatusLabel,
  preserveLeadingZeroCode,
} from '../../../utils/format';
import { studentStatusVariant } from './StudentTableSection';

export interface StudentDetailModalProps {
  student: StudentProfileRecord | null;
  onClose: () => void;
  onEdit: (student: StudentProfileRecord) => void;
  onChangeStatus: (student: StudentProfileRecord) => void;
  onArchiveOrRestore: (student: StudentProfileRecord) => void;
}

export function StudentDetailModal({
  student,
  onClose,
  onEdit,
  onChangeStatus,
  onArchiveOrRestore,
}: StudentDetailModalProps) {
  return (
    <Modal
      open={Boolean(student)}
      onClose={onClose}
      title={student?.fullName ?? 'Detail Peserta Didik'}
      description={
        student
          ? `NIS ${preserveLeadingZeroCode(student.nis)} · NISN ${student.nisn ? preserveLeadingZeroCode(student.nisn) : '—'} · Diperbarui ${student.updatedAt}`
          : undefined
      }
      size="xl"
      footer={
        student ? (
          <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              {!student.archived && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onChangeStatus(student)}
                  leftIcon={<Power className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  Ubah Status
                </Button>
              )}
              <Button
                variant={student.archived ? 'primary' : 'danger'}
                size="sm"
                onClick={() => onArchiveOrRestore(student)}
                leftIcon={
                  student.archived ? (
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                  )
                }
              >
                {student.archived ? 'Pulihkan dari Arsip' : 'Arsipkan'}
              </Button>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={onClose}>
                Tutup
              </Button>
              {!student.archived && (
                <Button
                  size="sm"
                  onClick={() => onEdit(student)}
                  leftIcon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  Ubah Data
                </Button>
              )}
            </div>
          </div>
        ) : undefined
      }
    >
      {student && (
        <div className="space-y-6 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            {student.archived ? (
              <Badge variant="neutral">Diarsipkan ({student.archivedAt})</Badge>
            ) : (
              <Badge variant={studentStatusVariant(student.status)}>
                {formatStudentStatusLabel(student.status)}
              </Badge>
            )}
            <Badge variant="info">Angkatan {student.entryYear}</Badge>
            <Badge variant="neutral">
              {formatStudentGenderLabel(student.gender)}
            </Badge>
          </div>

          {/* 1. Identitas Peserta Didik */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-600 pb-1.5 border-b border-slate-200">
              1. Identitas Peserta Didik
            </h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
              <div>
                <dt className="text-xs text-slate-500">NIS (Teks)</dt>
                <dd className="font-mono font-medium text-slate-900 mt-0.5">
                  {preserveLeadingZeroCode(student.nis)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">NISN (10 Digit)</dt>
                <dd className="font-mono font-medium text-slate-900 mt-0.5">
                  {student.nisn ? preserveLeadingZeroCode(student.nisn) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Nama Lengkap</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {student.fullName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Jenis Kelamin</dt>
                <dd className="text-slate-800 mt-0.5">
                  {formatStudentGenderLabel(student.gender)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Tempat, Tanggal Lahir</dt>
                <dd className="text-slate-800 mt-0.5">
                  {student.birthPlace}, {student.birthDate}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Agama</dt>
                <dd className="text-slate-800 mt-0.5">
                  {formatStudentReligionLabel(student.religion)}
                </dd>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <dt className="text-xs text-slate-500">Alamat Lengkap</dt>
                <dd className="text-slate-800 mt-0.5">
                  {student.address}, Kel./Desa {student.village}, Kec.{' '}
                  {student.district}, {student.city}, {student.province}{' '}
                  {student.postalCode}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">
                  Nomor Telepon Peserta Didik
                </dt>
                <dd className="font-mono text-slate-800 mt-0.5">
                  {student.studentPhone || '—'}
                </dd>
              </div>
            </dl>
          </section>

          {/* 2. Data Orang Tua / Wali */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-600 pb-1.5 border-b border-slate-200">
              2. Data Orang Tua / Wali
            </h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
              <div>
                <dt className="text-xs text-slate-500">Nama Ayah</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {student.fatherName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Pekerjaan Ayah</dt>
                <dd className="text-slate-800 mt-0.5">
                  {student.fatherOccupation}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Nomor Telepon Ayah</dt>
                <dd className="font-mono text-slate-800 mt-0.5">
                  {student.fatherPhone}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Nama Ibu</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {student.motherName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Pekerjaan Ibu</dt>
                <dd className="text-slate-800 mt-0.5">
                  {student.motherOccupation}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Nomor Telepon Ibu</dt>
                <dd className="font-mono text-slate-800 mt-0.5">
                  {student.motherPhone}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Nama Wali (Opsional)</dt>
                <dd className="text-slate-800 mt-0.5">
                  {student.guardianName || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">
                  Nomor Telepon Wali (Opsional)
                </dt>
                <dd className="font-mono text-slate-800 mt-0.5">
                  {student.guardianPhone || '—'}
                </dd>
              </div>
            </dl>
          </section>

          {/* 3. Data Administrasi Pendidikan */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-600 pb-1.5 border-b border-slate-200">
              3. Data Administrasi Pendidikan
            </h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
              <div>
                <dt className="text-xs text-slate-500">Tanggal Masuk</dt>
                <dd className="font-mono text-slate-800 mt-0.5">
                  {student.entryDate}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Tahun Masuk</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {student.entryYear}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Asal Sekolah</dt>
                <dd className="text-slate-800 mt-0.5">
                  {student.previousSchool}
                </dd>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <dt className="text-xs text-slate-500">Keterangan Tambahan</dt>
                <dd className="text-slate-800 mt-0.5">
                  {student.notes || '—'}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </Modal>
  );
}
