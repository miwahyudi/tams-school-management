import { Archive, Pencil, RotateCcw } from 'lucide-react';
import { Badge, Button, Modal } from '../../../components/ui';
import {
  formatEducationLevelLabel,
  formatEmploymentStatusLabel,
  formatGenderLabel,
  formatPtkTypeLabel,
  formatTeacherStatusLabel,
} from '../../../services/teacher/teacherValidation';
import type { TeacherProfileRecord } from '../../../types/teacher';

export interface TeacherDetailModalProps {
  teacher: TeacherProfileRecord | null;
  onClose: () => void;
  onEdit: (teacher: TeacherProfileRecord) => void;
  onToggleStatus: (teacher: TeacherProfileRecord) => void;
  onArchiveOrRestore: (teacher: TeacherProfileRecord) => void;
}

export function TeacherDetailModal({
  teacher,
  onClose,
  onEdit,
  onToggleStatus,
  onArchiveOrRestore,
}: TeacherDetailModalProps) {
  return (
    <Modal
      open={Boolean(teacher)}
      onClose={onClose}
      title={teacher?.fullName ?? 'Detail Profil Guru'}
      description={
        teacher
          ? `${teacher.positionTitle} · ${formatPtkTypeLabel(teacher.ptkType)} · Diperbarui ${teacher.updatedAt}`
          : undefined
      }
      size="lg"
      footer={
        teacher ? (
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <div className="flex items-center gap-2">
              {!teacher.archived && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onToggleStatus(teacher)}
                >
                  {teacher.status === 'AKTIF' ? 'Nonaktifkan' : 'Aktifkan'}
                </Button>
              )}
              <Button
                variant={teacher.archived ? 'outline' : 'danger'}
                size="sm"
                onClick={() => onArchiveOrRestore(teacher)}
                leftIcon={
                  teacher.archived ? (
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                  )
                }
              >
                {teacher.archived ? 'Pulihkan dari Arsip' : 'Arsipkan'}
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={onClose}>
                Tutup
              </Button>
              {!teacher.archived && (
                <Button
                  size="sm"
                  onClick={() => onEdit(teacher)}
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
      {teacher && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={teacher.status === 'AKTIF' ? 'success' : 'danger'}>
              {formatTeacherStatusLabel(teacher.status)}
            </Badge>
            <Badge variant="info">
              {formatEmploymentStatusLabel(teacher.employmentStatus)}
            </Badge>
            {teacher.archived && (
              <Badge variant="warning">Diarsipkan · {teacher.archivedAt}</Badge>
            )}
          </div>

          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 pb-1.5 border-b border-slate-200">
              Identitas Guru
            </h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Nama Lengkap</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {teacher.fullName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Jenis Kelamin</dt>
                <dd className="text-slate-800 mt-0.5">
                  {formatGenderLabel(teacher.gender)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">NIP (Opsional)</dt>
                <dd className="font-mono text-slate-800 mt-0.5">
                  {teacher.nip || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">NUPTK (Opsional)</dt>
                <dd className="font-mono text-slate-800 mt-0.5">
                  {teacher.nuptk || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Tempat, Tanggal Lahir</dt>
                <dd className="text-slate-800 mt-0.5 tabular-nums">
                  {teacher.birthPlace}, {teacher.birthDate}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Nomor Telepon</dt>
                <dd className="font-mono text-slate-800 mt-0.5">
                  {teacher.phone}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Email</dt>
                <dd className="text-slate-800 mt-0.5">{teacher.email}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Alamat Domisili</dt>
                <dd className="text-slate-800 mt-0.5 leading-relaxed">
                  {teacher.address}
                </dd>
              </div>
            </dl>
          </section>

          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 pb-1.5 border-b border-slate-200">
              Informasi Kepegawaian
            </h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Status Kepegawaian</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {formatEmploymentStatusLabel(teacher.employmentStatus)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Jenis PTK</dt>
                <dd className="text-slate-800 mt-0.5">
                  {formatPtkTypeLabel(teacher.ptkType)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Jabatan</dt>
                <dd className="text-slate-800 mt-0.5">{teacher.positionTitle}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Pendidikan Terakhir</dt>
                <dd className="text-slate-800 mt-0.5">
                  {formatEducationLevelLabel(teacher.lastEducation)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Bidang Studi</dt>
                <dd className="text-slate-800 mt-0.5">{teacher.studyField}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Tanggal Mulai Bertugas</dt>
                <dd className="font-mono text-slate-800 mt-0.5">
                  {teacher.startDate}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </Modal>
  );
}
