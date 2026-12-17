import { useMemo, useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { Alert, Button, Modal } from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useInstitutionState } from '../../hooks/useInstitutionState';
import { useTeacherState } from '../../hooks/useTeacherState';
import { useToast } from '../../hooks/useToast';
import { teacherService } from '../../services/teacher/teacherService';
import type { MockUserProfile } from '../../types/domain';
import type { TeacherProfileRecord } from '../../types/teacher';
import { cn } from '../../utils/cn';
import { formatNumberID } from '../../utils/format';
import { TeacherAuditLog } from './components/TeacherAuditLog';
import { TeacherDetailModal } from './components/TeacherDetailModal';
import { TeacherFormModal } from './components/TeacherFormModal';
import { TeacherSummaryDashboard } from './components/TeacherSummaryDashboard';
import { TeacherTableSection } from './components/TeacherTableSection';

type TeachersTab = 'active' | 'archived' | 'audit';

export interface TeachersModuleProps {
  currentProfile: MockUserProfile;
}

export function TeachersModule({ currentProfile }: TeachersModuleProps) {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const institutionState = useInstitutionState();
  const teacherState = useTeacherState();

  const [activeTab, setActiveTab] = useState<TeachersTab>('active');
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] =
    useState<TeacherProfileRecord | null>(null);
  const [detailTeacherId, setDetailTeacherId] = useState<string | null>(null);

  const [pendingStatusChange, setPendingStatusChange] =
    useState<TeacherProfileRecord | null>(null);
  const [pendingArchiveAction, setPendingArchiveAction] =
    useState<TeacherProfileRecord | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const actor = {
    name: currentProfile.name,
    roleLabel: currentProfile.roleLabel,
  };

  const activeTeachers = useMemo(
    () => teacherState.teachers.filter((t) => !t.archived),
    [teacherState.teachers]
  );
  const archivedTeachers = useMemo(
    () => teacherState.teachers.filter((t) => t.archived),
    [teacherState.teachers]
  );

  const stats = teacherService.getSummaryStats();

  const detailTeacher = useMemo(
    () =>
      detailTeacherId
        ? teacherState.teachers.find((t) => t.id === detailTeacherId) ?? null
        : null,
    [detailTeacherId, teacherState.teachers]
  );

  const handleOpenCreate = () => {
    setEditingTeacher(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (teacher: TeacherProfileRecord) => {
    setDetailTeacherId(null);
    setEditingTeacher(teacher);
    setFormModalOpen(true);
  };

  const handleConfirmStatusChange = () => {
    if (!pendingStatusChange) return;
    const nextStatus =
      pendingStatusChange.status === 'AKTIF' ? 'NONAKTIF' : 'AKTIF';
    const result = teacherService.setTeacherStatus(
      pendingStatusChange.id,
      nextStatus,
      actor
    );
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Status guru diperbarui',
        description: result.message,
      });
    } else {
      addToast({
        variant: 'warning',
        title: 'Gagal mengubah status guru',
        description: result.message,
      });
    }
    setPendingStatusChange(null);
  };

  const handleConfirmArchiveAction = () => {
    if (!pendingArchiveAction) return;
    const result = pendingArchiveAction.archived
      ? teacherService.restoreTeacher(pendingArchiveAction.id, actor)
      : teacherService.archiveTeacher(pendingArchiveAction.id, actor);

    if (result.ok) {
      addToast({
        variant: 'success',
        title: pendingArchiveAction.archived
          ? 'Data guru dipulihkan'
          : 'Data guru diarsipkan',
        description: result.message,
      });
      if (!pendingArchiveAction.archived && detailTeacherId === pendingArchiveAction.id) {
        setDetailTeacherId(null);
      }
    } else {
      addToast({
        variant: 'warning',
        title: 'Operasi arsip gagal',
        description: result.message,
      });
    }
    setPendingArchiveAction(null);
  };

  const handleReset = () => {
    teacherService.resetToSeed();
    setResetModalOpen(false);
    setDetailTeacherId(null);
    addToast({
      variant: 'info',
      title: 'Data guru simulasi dikembalikan',
      description: 'Daftar guru dan audit perubahan kembali ke data awal Sprint 2.',
    });
  };

  const tabs: Array<{ id: TeachersTab; label: string }> = [
    {
      id: 'active',
      label: `Daftar Data Guru (${formatNumberID(activeTeachers.length)})`,
    },
    {
      id: 'archived',
      label: `Arsip Guru (${formatNumberID(archivedTeachers.length)})`,
    },
    {
      id: 'audit',
      label: `Audit Perubahan (${formatNumberID(teacherState.auditLogs.length)})`,
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText={`Master & Kelembagaan · ${institutionState.profile.name} · Sprint 2 · Persistensi Mock Lokal`}
        title="Data Guru"
        description="Pengelolaan identitas pendidik, informasi kepegawaian, validasi anti-duplikasi NIP/NUPTK, pengarsipan, dan audit perubahan."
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
            Tambah Guru
          </Button>
        }
      />

      <TeacherSummaryDashboard
        stats={stats}
        institutionName={institutionState.profile.name}
      />

      <div
        role="tablist"
        aria-label="Bagian modul Data Guru"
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
        <TeacherTableSection
          teachers={activeTeachers}
          viewMode={mode}
          onRetry={simulateReload}
          onViewDetail={(t) => setDetailTeacherId(t.id)}
          onEdit={handleOpenEdit}
          onToggleStatus={(t) => setPendingStatusChange(t)}
          onArchiveOrRestore={(t) => setPendingArchiveAction(t)}
        />
      )}

      {activeTab === 'archived' && (
        <TeacherTableSection
          teachers={archivedTeachers}
          archivedView
          viewMode={mode}
          onRetry={simulateReload}
          onViewDetail={(t) => setDetailTeacherId(t.id)}
          onEdit={handleOpenEdit}
          onToggleStatus={(t) => setPendingStatusChange(t)}
          onArchiveOrRestore={(t) => setPendingArchiveAction(t)}
        />
      )}

      {activeTab === 'audit' && (
        <TeacherAuditLog
          logs={teacherState.auditLogs}
          viewMode={mode}
          onRetry={simulateReload}
        />
      )}

      {/* Detail Profile Modal */}
      <TeacherDetailModal
        teacher={detailTeacher}
        onClose={() => setDetailTeacherId(null)}
        onEdit={handleOpenEdit}
        onToggleStatus={(t) => {
          setDetailTeacherId(null);
          setPendingStatusChange(t);
        }}
        onArchiveOrRestore={(t) => {
          setDetailTeacherId(null);
          setPendingArchiveAction(t);
        }}
      />

      {/* Add / Edit Form Modal + Confirmation Dialog */}
      <TeacherFormModal
        open={formModalOpen}
        editingTeacher={editingTeacher}
        actor={actor}
        onClose={() => {
          setFormModalOpen(false);
          setEditingTeacher(null);
        }}
      />

      {/* Confirm Status Toggle */}
      <Modal
        open={Boolean(pendingStatusChange)}
        onClose={() => setPendingStatusChange(null)}
        title="Konfirmasi Perubahan Status Guru"
        description="Perubahan status keaktifan akan dicatat pada Audit Perubahan."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPendingStatusChange(null)}
            >
              Batal
            </Button>
            <Button onClick={handleConfirmStatusChange}>
              Ya, Ubah Status
            </Button>
          </>
        }
      >
        {pendingStatusChange && (
          <Alert
            variant={
              pendingStatusChange.status === 'AKTIF' ? 'warning' : 'info'
            }
            title={pendingStatusChange.fullName}
          >
            Status keaktifan akan diubah dari{' '}
            <strong>
              {pendingStatusChange.status === 'AKTIF' ? 'Aktif' : 'Nonaktif'}
            </strong>{' '}
            menjadi{' '}
            <strong>
              {pendingStatusChange.status === 'AKTIF' ? 'Nonaktif' : 'Aktif'}
            </strong>
            .
          </Alert>
        )}
      </Modal>

      {/* Confirm Archive / Restore */}
      <Modal
        open={Boolean(pendingArchiveAction)}
        onClose={() => setPendingArchiveAction(null)}
        title={
          pendingArchiveAction?.archived
            ? 'Konfirmasi Pemulihan Data Guru'
            : 'Konfirmasi Pengarsipan Data Guru'
        }
        description={
          pendingArchiveAction?.archived
            ? 'Data guru akan dikembalikan ke daftar aktif lembaga.'
            : 'Data guru dipindahkan ke tab Arsip Guru dan statusnya dinonaktifkan tanpa menghapus riwayat audit.'
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPendingArchiveAction(null)}
            >
              Batal
            </Button>
            <Button
              variant={pendingArchiveAction?.archived ? 'primary' : 'danger'}
              onClick={handleConfirmArchiveAction}
            >
              {pendingArchiveAction?.archived
                ? 'Ya, Pulihkan Data'
                : 'Ya, Arsipkan Data'}
            </Button>
          </>
        }
      >
        {pendingArchiveAction && (
          <p className="text-sm text-slate-700 leading-relaxed">
            {pendingArchiveAction.archived ? (
              <>
                Pulihkan data guru{' '}
                <strong>{pendingArchiveAction.fullName}</strong> kembali ke
                daftar guru terdaftar dengan status <strong>Aktif</strong>?
              </>
            ) : (
              <>
                Arsipkan data guru{' '}
                <strong>{pendingArchiveAction.fullName}</strong> (
                {pendingArchiveAction.positionTitle})? Data tetap tersimpan pada
                tab Arsip Guru dan dapat dipulihkan kapan saja.
              </>
            )}
          </p>
        )}
      </Modal>

      {/* Confirm Reset Simulation */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Data Guru Simulasi?"
        description="Seluruh perubahan data guru dan audit perubahan di penyimpanan lokal akan dikembalikan ke data awal."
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
          Gunakan fitur ini untuk mengulang pengujian modul Data Guru dari data awal Sprint 2.
        </p>
      </Modal>
    </div>
  );
}
