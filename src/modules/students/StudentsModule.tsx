import { useMemo, useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { Alert, Button, Modal, Select, Textarea } from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useInstitutionState } from '../../hooks/useInstitutionState';
import { useStudentState } from '../../hooks/useStudentState';
import { useToast } from '../../hooks/useToast';
import { institutionService } from '../../services/institution/institutionService';
import { studentService } from '../../services/student/studentService';
import type { MockUserProfile } from '../../types/domain';
import type {
  StudentProfileRecord,
  StudentStatus,
} from '../../types/student';
import { cn } from '../../utils/cn';
import {
  formatNumberID,
  formatStudentStatusLabel,
  preserveLeadingZeroCode,
} from '../../utils/format';
import { StudentAuditLog } from './components/StudentAuditLog';
import { StudentDetailModal } from './components/StudentDetailModal';
import { StudentFormModal } from './components/StudentFormModal';
import { StudentSummaryDashboard } from './components/StudentSummaryDashboard';
import { StudentTableSection } from './components/StudentTableSection';

type StudentsTab = 'active' | 'archived' | 'audit';

export interface StudentsModuleProps {
  currentProfile: MockUserProfile;
}

function extractEntryYearFromAcademicYear(academicYear: string): string {
  const match = academicYear.match(/(\d{4})/);
  return match ? match[1] : String(new Date().getFullYear());
}

export function StudentsModule({ currentProfile }: StudentsModuleProps) {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  useInstitutionState();
  const studentState = useStudentState();

  const institutionSummary = institutionService.getShellSummary();
  const defaultEntryYear = extractEntryYearFromAcademicYear(
    institutionSummary.activeAcademicYear
  );

  const [activeTab, setActiveTab] = useState<StudentsTab>('active');
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] =
    useState<StudentProfileRecord | null>(null);
  const [detailStudentId, setDetailStudentId] = useState<string | null>(null);

  const [pendingStatusTarget, setPendingStatusTarget] =
    useState<StudentProfileRecord | null>(null);
  const [selectedNextStatus, setSelectedNextStatus] =
    useState<StudentStatus>('TIDAK_AKTIF');
  const [statusReason, setStatusReason] = useState('');

  const [pendingArchiveTarget, setPendingArchiveTarget] =
    useState<StudentProfileRecord | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const actor = {
    name: currentProfile.name,
    roleLabel: currentProfile.roleLabel,
  };

  const activeStudents = useMemo(
    () => studentState.students.filter((s) => !s.archived),
    [studentState.students]
  );
  const archivedStudents = useMemo(
    () => studentState.students.filter((s) => s.archived),
    [studentState.students]
  );

  const stats = studentService.getSummaryStats();
  const activeEntryYears = studentService.getEntryYearOptions(false);
  const allEntryYears = studentService.getEntryYearOptions(true);

  const detailStudent = useMemo(
    () =>
      detailStudentId
        ? studentState.students.find((s) => s.id === detailStudentId) ?? null
        : null,
    [detailStudentId, studentState.students]
  );

  const handleOpenCreate = () => {
    setEditingStudent(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (student: StudentProfileRecord) => {
    setDetailStudentId(null);
    setEditingStudent(student);
    setFormModalOpen(true);
  };

  const handleOpenStatusChange = (student: StudentProfileRecord) => {
    setDetailStudentId(null);
    setPendingStatusTarget(student);
    setSelectedNextStatus(
      student.status === 'TIDAK_AKTIF' ? 'AKTIF' : 'TIDAK_AKTIF'
    );
    setStatusReason('');
  };

  const handleConfirmStatusChange = () => {
    if (!pendingStatusTarget) return;
    const result = studentService.setStudentStatus(
      pendingStatusTarget.id,
      selectedNextStatus,
      actor,
      statusReason
    );
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Status peserta didik diperbarui',
        description: result.message,
      });
      setPendingStatusTarget(null);
      setStatusReason('');
    } else {
      addToast({
        variant: 'warning',
        title: 'Gagal mengubah status peserta didik',
        description: result.message,
      });
    }
  };

  const handleConfirmArchiveAction = () => {
    if (!pendingArchiveTarget) return;
    const result = pendingArchiveTarget.archived
      ? studentService.restoreStudent(pendingArchiveTarget.id, actor)
      : studentService.archiveStudent(pendingArchiveTarget.id, actor);

    if (result.ok) {
      addToast({
        variant: 'success',
        title: pendingArchiveTarget.archived
          ? 'Data peserta didik dipulihkan'
          : 'Data peserta didik diarsipkan',
        description: result.message,
      });
      if (
        !pendingArchiveTarget.archived &&
        detailStudentId === pendingArchiveTarget.id
      ) {
        setDetailStudentId(null);
      }
    } else {
      addToast({
        variant: 'warning',
        title: 'Operasi arsip gagal',
        description: result.message,
      });
    }
    setPendingArchiveTarget(null);
  };

  const handleReset = () => {
    studentService.resetToSeed();
    setResetModalOpen(false);
    setDetailStudentId(null);
    addToast({
      variant: 'info',
      title: 'Data peserta didik simulasi dikembalikan',
      description:
        'Daftar peserta didik dan audit perubahan kembali ke data awal Sprint 3.',
    });
  };

  const tabs: Array<{ id: StudentsTab; label: string }> = [
    {
      id: 'active',
      label: `Daftar Peserta Didik (${formatNumberID(activeStudents.length)})`,
    },
    {
      id: 'archived',
      label: `Arsip Peserta Didik (${formatNumberID(archivedStudents.length)})`,
    },
    {
      id: 'audit',
      label: `Audit Perubahan (${formatNumberID(studentState.auditLogs.length)})`,
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText={`Master & Kelembagaan · ${institutionSummary.name} · TA ${institutionSummary.activeAcademicYear} · Sprint 3 · Persistensi Mock Lokal`}
        title="Data Peserta Didik"
        description="Pengelolaan buku induk peserta didik dengan pelestarian nol di depan pada NIS/NISN, data orang tua/wali, validasi anti-duplikasi lintas arsip, pengarsipan, dan audit perubahan."
        viewMode={mode}
        onViewModeChange={setMode}
        secondaryAction={
          <Button
            variant="outline"
            size="sm"
            onClick={() => setResetModalOpen(true)}
            leftIcon={<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Reset Simulasi
          </Button>
        }
        primaryAction={
          <Button
            size="sm"
            onClick={handleOpenCreate}
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Tambah Peserta Didik
          </Button>
        }
      />

      <StudentSummaryDashboard
        stats={stats}
        institutionName={institutionSummary.name}
        activeAcademicYear={institutionSummary.activeAcademicYear}
        activeSemester={institutionSummary.activeSemester}
      />

      <div
        role="tablist"
        aria-label="Bagian modul Data Peserta Didik"
        className="inline-flex items-center gap-1 p-1 rounded-md bg-slate-100 border border-slate-200 max-w-full overflow-x-auto"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'px-3.5 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0',
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'active' && (
        <StudentTableSection
          students={activeStudents}
          entryYears={activeEntryYears}
          viewMode={mode}
          onRetry={simulateReload}
          onViewDetail={(s) => setDetailStudentId(s.id)}
          onEdit={handleOpenEdit}
          onChangeStatus={handleOpenStatusChange}
          onArchiveOrRestore={(s) => setPendingArchiveTarget(s)}
        />
      )}

      {activeTab === 'archived' && (
        <StudentTableSection
          students={archivedStudents}
          entryYears={allEntryYears}
          archivedView
          viewMode={mode}
          onRetry={simulateReload}
          onViewDetail={(s) => setDetailStudentId(s.id)}
          onEdit={handleOpenEdit}
          onChangeStatus={handleOpenStatusChange}
          onArchiveOrRestore={(s) => setPendingArchiveTarget(s)}
        />
      )}

      {activeTab === 'audit' && (
        <StudentAuditLog
          logs={studentState.auditLogs}
          viewMode={mode}
          onRetry={simulateReload}
        />
      )}

      {/* Detail Profile Modal */}
      <StudentDetailModal
        student={detailStudent}
        onClose={() => setDetailStudentId(null)}
        onEdit={handleOpenEdit}
        onChangeStatus={handleOpenStatusChange}
        onArchiveOrRestore={(s) => {
          setDetailStudentId(null);
          setPendingArchiveTarget(s);
        }}
      />

      {/* Add / Edit Form Modal + Confirmation Diff */}
      <StudentFormModal
        open={formModalOpen}
        editingStudent={editingStudent}
        defaultEntryYear={defaultEntryYear}
        actor={actor}
        onClose={() => {
          setFormModalOpen(false);
          setEditingStudent(null);
        }}
      />

      {/* Confirm Status Change Modal */}
      <Modal
        open={Boolean(pendingStatusTarget)}
        onClose={() => setPendingStatusTarget(null)}
        title="Konfirmasi Perubahan Status Peserta Didik"
        description="Perubahan status keaktifan akan dicatat pada Audit Perubahan lengkap dengan data sebelum dan sesudah."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPendingStatusTarget(null)}
            >
              Batal
            </Button>
            <Button
              onClick={handleConfirmStatusChange}
              disabled={
                !pendingStatusTarget ||
                pendingStatusTarget.status === selectedNextStatus
              }
            >
              Ya, Simpan Perubahan Status
            </Button>
          </>
        }
      >
        {pendingStatusTarget && (
          <div className="space-y-4">
            <Alert
              variant={
                selectedNextStatus === 'TIDAK_AKTIF' ||
                selectedNextStatus === 'PINDAH_KELUAR'
                  ? 'warning'
                  : 'info'
              }
              title={`${pendingStatusTarget.fullName} (NIS ${preserveLeadingZeroCode(pendingStatusTarget.nis)})`}
            >
              Status saat ini:{' '}
              <strong>
                {formatStudentStatusLabel(pendingStatusTarget.status)}
              </strong>{' '}
              → akan diubah menjadi{' '}
              <strong>{formatStudentStatusLabel(selectedNextStatus)}</strong>.
            </Alert>

            <Select
              label="Pilih Status Baru"
              required
              value={selectedNextStatus}
              onChange={(e) =>
                setSelectedNextStatus(e.target.value as StudentStatus)
              }
              options={[
                { value: 'AKTIF', label: 'Aktif' },
                { value: 'PINDAH_MASUK', label: 'Pindah Masuk' },
                { value: 'PINDAH_KELUAR', label: 'Pindah Keluar' },
                { value: 'LULUS', label: 'Lulus' },
                { value: 'TIDAK_AKTIF', label: 'Tidak Aktif (Nonaktif)' },
              ]}
            />

            <Textarea
              label="Catatan Alasan Perubahan (Opsional)"
              rows={2}
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              placeholder="Contoh: Cuti sementara, surat mutasi keluar, atau kelulusan tahun ajaran"
            />
          </div>
        )}
      </Modal>

      {/* Confirm Archive / Restore Modal */}
      <Modal
        open={Boolean(pendingArchiveTarget)}
        onClose={() => setPendingArchiveTarget(null)}
        title={
          pendingArchiveTarget?.archived
            ? 'Konfirmasi Pemulihan Data Peserta Didik'
            : 'Konfirmasi Pengarsipan Data Peserta Didik'
        }
        description={
          pendingArchiveTarget?.archived
            ? 'Data peserta didik akan dikembalikan ke daftar peserta didik terdaftar lembaga.'
            : 'Data peserta didik dipindahkan ke tab Arsip Peserta Didik tanpa menghapus riwayat audit maupun pengecekan duplikasi NIS/NISN.'
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPendingArchiveTarget(null)}
            >
              Batal
            </Button>
            <Button
              variant={pendingArchiveTarget?.archived ? 'primary' : 'danger'}
              onClick={handleConfirmArchiveAction}
            >
              {pendingArchiveTarget?.archived
                ? 'Ya, Pulihkan Data'
                : 'Ya, Arsipkan Data'}
            </Button>
          </>
        }
      >
        {pendingArchiveTarget && (
          <p className="text-sm text-slate-700 leading-relaxed">
            {pendingArchiveTarget.archived ? (
              <>
                Pulihkan data peserta didik{' '}
                <strong>{pendingArchiveTarget.fullName}</strong> (NIS{' '}
                <span className="font-mono">
                  {preserveLeadingZeroCode(pendingArchiveTarget.nis)}
                </span>
                ) kembali ke daftar peserta didik terdaftar?
              </>
            ) : (
              <>
                Arsipkan data peserta didik{' '}
                <strong>{pendingArchiveTarget.fullName}</strong> (NIS{' '}
                <span className="font-mono">
                  {preserveLeadingZeroCode(pendingArchiveTarget.nis)}
                </span>
                )? Data tetap tersimpan di tab Arsip Peserta Didik dan dapat
                dipulihkan kapan saja.
              </>
            )}
          </p>
        )}
      </Modal>

      {/* Confirm Reset Simulation Modal */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Data Peserta Didik Simulasi?"
        description="Seluruh perubahan data peserta didik dan audit perubahan di penyimpanan lokal akan dikembalikan ke data awal."
        footer={
          <>
            <Button variant="outline" onClick={() => setResetModalOpen(false)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleReset}>
              Ya, Reset Data
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700 leading-relaxed">
          Gunakan fitur ini untuk mengulang pengujian modul Data Peserta Didik
          dari data awal Sprint 3.
        </p>
      </Modal>
    </div>
  );
}
