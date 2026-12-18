import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  CurriculumPipelineBar,
  type PipelineNavigationOptions,
} from '../../components/shared/CurriculumPipelineBar';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import { StatCard } from '../../components/shared/StatCard';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Input,
  Modal,
  Pagination,
  SearchInput,
  Select,
  Textarea,
} from '../../components/ui';
import { useAtpState } from '../../hooks/useAtpState';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useTableState } from '../../hooks/useTableState';
import { useToast } from '../../hooks/useToast';
import { useTpState } from '../../hooks/useTpState';
import { atpService, type AtpEntity } from '../../services/atp/atpService';
import { tpService } from '../../services/tp/tpService';
import type { AtpRecord } from '../../types/domain';
import type { ModuleId } from '../../types/navigation';
import type { ResolvedTpEntity } from '../../types/tp';
import type { ColumnDef } from '../../types/ui';
import { formatNumberID } from '../../utils/format';

export interface AtpModuleProps {
  onNavigate: (moduleId: ModuleId, options?: PipelineNavigationOptions) => void;
}

export function AtpModule({ onNavigate }: AtpModuleProps) {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  useAtpState();
  useTpState();

  const atps = atpService.getItems();
  const approvedMasterTps = tpService
    .getResolvedTps()
    .filter((tp) => !tp.archived && tp.status === 'APPROVED');

  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [semesterFilter, setSemesterFilter] = useState<'ALL' | 'Ganjil' | 'Genap'>(
    'ALL'
  );

  // Modal tambah dari Master TP ke ATP
  const [scheduleTargetTp, setScheduleTargetTp] =
    useState<ResolvedTpEntity | null>(null);
  const [scheduleForm, setScheduleForm] = useState<{
    semester: 'Ganjil' | 'Genap';
    estimatedHours: number;
    sequenceOrder: number;
    status: AtpRecord['status'];
  }>({
    semester: 'Ganjil',
    estimatedHours: 6,
    sequenceOrder: 1,
    status: 'TERJADWAL',
  });

  // Modal edit entri ATP
  const [editingAtp, setEditingAtp] = useState<AtpEntity | null>(null);
  const [editForm, setEditForm] = useState<{
    semester: 'Ganjil' | 'Genap';
    estimatedHours: number;
    sequenceOrder: number;
    status: AtpRecord['status'];
    tpSummary: string;
  }>({
    semester: 'Ganjil',
    estimatedHours: 6,
    sequenceOrder: 1,
    status: 'TERJADWAL',
    tpSummary: '',
  });

  const [resetModalOpen, setResetModalOpen] = useState(false);

  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    atps.forEach((a) => set.add(a.subject));
    approvedMasterTps.forEach((tp) => set.add(tp.subjectName));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [atps, approvedMasterTps]);

  const filtered = useMemo(() => {
    return atps.filter((item) => {
      if (subjectFilter !== 'ALL' && item.subject !== subjectFilter) {
        return false;
      }
      if (semesterFilter !== 'ALL' && item.semester !== semesterFilter) {
        return false;
      }
      return true;
    });
  }, [atps, subjectFilter, semesterFilter]);

  const filteredMasterTps = useMemo(() => {
    if (subjectFilter === 'ALL') return approvedMasterTps;
    return approvedMasterTps.filter((tp) => tp.subjectName === subjectFilter);
  }, [approvedMasterTps, subjectFilter]);

  const scheduledKeys = useMemo(() => {
    const keys = new Set<string>();
    atps.forEach((a) => {
      if (a.tpId) keys.add(a.tpId);
      if (a.tpCode) keys.add(a.tpCode);
    });
    return keys;
  }, [atps]);

  const unscheduledMasterTps = useMemo(
    () =>
      filteredMasterTps.filter(
        (tp) => !scheduledKeys.has(tp.id) && !scheduledKeys.has(tp.code)
      ),
    [filteredMasterTps, scheduledKeys]
  );

  const table = useTableState<AtpEntity>({
    data: filtered,
    searchFields: (row) => [row.tpCode, row.tpSummary, row.subject, row.phase],
    initialPageSize: 6,
  });

  const totalHours = filtered.reduce((sum, item) => sum + item.estimatedHours, 0);

  const openScheduleModal = (tp: ResolvedTpEntity) => {
    const nextOrder = atpService.getNextSequenceOrder(tp.subjectName, 'Ganjil');
    setScheduleTargetTp(tp);
    setScheduleForm({
      semester: 'Ganjil',
      estimatedHours: 6,
      sequenceOrder: nextOrder,
      status: 'TERJADWAL',
    });
  };

  const handleConfirmScheduleTp = () => {
    if (!scheduleTargetTp) return;
    const res = atpService.addFromMasterTp(scheduleTargetTp, scheduleForm);
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok ? 'Master TP disusun ke ATP' : 'Gagal menyusun ke ATP',
      description: res.message,
    });
    if (res.ok) {
      setScheduleTargetTp(null);
    }
  };

  const handleScheduleAllUnscheduled = () => {
    const targetSem = semesterFilter === 'Genap' ? 'Genap' : 'Ganjil';
    const res = atpService.addAllUnscheduledMasterTps(
      filteredMasterTps,
      targetSem,
      6
    );
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok
        ? `${res.addedCount} Master TP disusun ke ATP`
        : 'Tidak ada Master TP baru untuk disusun',
      description: res.message,
    });
  };

  const openEditAtpModal = (item: AtpEntity) => {
    setEditingAtp(item);
    setEditForm({
      semester: item.semester,
      estimatedHours: item.estimatedHours,
      sequenceOrder: item.sequenceOrder,
      status: item.status,
      tpSummary: item.tpSummary,
    });
  };

  const handleSaveEditAtp = () => {
    if (!editingAtp) return;
    const res = atpService.updateAtpItem(editingAtp.id, editForm);
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok ? 'Entri ATP diperbarui' : 'Gagal memperbarui ATP',
      description: res.message,
    });
    if (res.ok) setEditingAtp(null);
  };

  const handleMoveOrder = (item: AtpEntity, dir: -1 | 1) => {
    const res = atpService.moveSequenceOrder(item.id, dir);
    if (!res.ok) {
      addToast({
        variant: 'info',
        title: 'Urutan ATP',
        description: res.message,
      });
    }
  };

  const handleRemoveAtp = (item: AtpEntity) => {
    const res = atpService.removeAtpItem(item.id);
    addToast({
      variant: res.ok ? 'info' : 'warning',
      title: res.ok ? 'Dikeluarkan dari ATP' : 'Gagal menghapus dari ATP',
      description: res.message,
    });
  };

  const handleResetAtp = () => {
    atpService.resetToSeed();
    setResetModalOpen(false);
    addToast({
      variant: 'info',
      title: 'Data ATP simulasi dikembalikan',
      description: 'Daftar Alur Tujuan Pembelajaran kembali ke data awal.',
    });
  };

  const columns: ColumnDef<AtpEntity>[] = [
    {
      key: 'order',
      header: 'Urutan',
      align: 'center',
      widthClass: 'w-28',
      render: (row) => (
        <div className="flex items-center justify-center gap-1">
          <span className="font-mono font-semibold text-slate-900 w-7 text-center">
            {String(row.sequenceOrder).padStart(2, '0')}
          </span>
          <div className="flex flex-col gap-0.5">
            <button
              type="button"
              onClick={() => handleMoveOrder(row, -1)}
              className="p-0.5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
              title="Naikkan urutan"
              aria-label={`Naikkan urutan ${row.tpCode}`}
            >
              <ArrowUp className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => handleMoveOrder(row, 1)}
              className="p-0.5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
              title="Turunkan urutan"
              aria-label={`Turunkan urutan ${row.tpCode}`}
            >
              <ArrowDown className="w-3 h-3" />
            </button>
          </div>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Mapel & Semester',
      widthClass: 'w-44',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.subject}</p>
          <p className="text-xs text-slate-500">
            {row.phase} · Semester {row.semester}
          </p>
        </div>
      ),
    },
    {
      key: 'tp',
      header: 'Tujuan Pembelajaran Terkait',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-800 line-clamp-2">{row.tpSummary}</p>
          <p className="font-mono text-xs text-slate-500 mt-0.5">
            {row.tpCode}
            {row.cpCode ? ` · CP: ${row.cpCode}` : ''}
            {row.element ? ` · ${row.element}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'hours',
      header: 'Alokasi JP',
      align: 'right',
      widthClass: 'w-24',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-800">
          {row.estimatedHours} JP
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      widthClass: 'w-28',
      render: (row) => (
        <Badge
          variant={
            row.status === 'SELESAI'
              ? 'success'
              : row.status === 'TERJADWAL'
                ? 'info'
                : 'warning'
          }
        >
          {row.status === 'SELESAI'
            ? 'Selesai'
            : row.status === 'TERJADWAL'
              ? 'Terjadwal'
              : 'Draf'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      widthClass: 'w-24',
      render: (row) => (
        <div className="flex items-center justify-end gap-1 whitespace-nowrap">
          <Button
            size="sm"
            variant="outline"
            className="h-7 w-7 !px-0"
            onClick={() => openEditAtpModal(row)}
            title="Ubah jadwal & JP ATP"
            aria-label={`Ubah ATP ${row.tpCode}`}
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 w-7 !px-0 text-rose-700 hover:bg-rose-50"
            onClick={() => handleRemoveAtp(row)}
            title="Keluarkan dari ATP"
            aria-label={`Hapus ATP ${row.tpCode}`}
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  const masterTpColumns: ColumnDef<ResolvedTpEntity>[] = [
    {
      key: 'code',
      header: 'Kode TP & CP Induk',
      widthClass: 'w-44',
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">
            {row.code}
          </p>
          <p className="font-mono text-[11px] text-slate-500 mt-0.5">
            CP: {row.cpCode}
          </p>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Mapel & Fase',
      widthClass: 'w-40',
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-slate-900">{row.subjectName}</p>
          <p className="text-[11px] text-slate-500">
            {row.phase} · {row.element}
          </p>
        </div>
      ),
    },
    {
      key: 'formulation',
      header: 'Rumusan Master TP',
      render: (row) => (
        <div>
          <p className="text-xs font-semibold text-slate-900">{row.title}</p>
          <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
            {row.formulation}
          </p>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Status ATP',
      widthClass: 'w-44',
      render: (row) => {
        const scheduled = atpService.isTpScheduled(row);
        return (
          <div className="flex flex-col items-start gap-1">
            <Badge variant={scheduled ? 'success' : 'warning'}>
              {scheduled ? 'Sudah di ATP' : 'Belum Dijadwalkan'}
            </Badge>
            <span className="text-[11px] text-slate-500">
              {row.source === 'RULE_GENERATED'
                ? 'Automatic TP Generator'
                : row.source === 'DUPLICATED'
                  ? 'Duplikasi'
                  : 'Manual'}{' '}
              · Urutan #{row.suggestedOrder}
            </span>
          </div>
        );
      },
    },
    {
      key: 'schedule',
      header: 'Susun ke ATP',
      align: 'right',
      widthClass: 'w-36',
      render: (row) => {
        const scheduled = atpService.isTpScheduled(row);
        return scheduled ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            Terjadwal
          </span>
        ) : (
          <Button
            size="sm"
            variant="primary"
            onClick={() => openScheduleModal(row)}
            leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Susun ke ATP
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Kurikulum & Pembelajaran · Pengurutan Alur Semester dari Master TP"
        title="Alur Tujuan Pembelajaran (ATP)"
        description="Susun Master TP berstatus Disetujui ke dalam Alur Tujuan Pembelajaran per fase dan semester beserta urutan penyampaian dan estimasi jam pelajaran (JP)."
        viewMode={mode}
        onViewModeChange={setMode}
        secondaryAction={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate('tp', { tab: 'manage' })}
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Lihat Master TP
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate('tp', { tab: 'generator' })}
              leftIcon={<Wand2 className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Generate TP Baru
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setResetModalOpen(true)}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Reset Simulasi
            </Button>
          </div>
        }
      />

      <CurriculumPipelineBar activeStage="atp" onNavigate={onNavigate} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Master TP Siap ATP"
          value={formatNumberID(filteredMasterTps.length)}
          unit="TP disetujui"
          caption={`${formatNumberID(unscheduledMasterTps.length)} belum dijadwalkan ke ATP`}
        />
        <StatCard
          label="Total Langkah Alur"
          value={formatNumberID(filtered.length)}
          unit="entri ATP"
          caption="Terurut berdasarkan semester dan urutan penyampaian"
        />
        <StatCard
          label="Total Estimasi Alokasi"
          value={formatNumberID(totalHours)}
          unit="JP"
          caption="Akumulasi jam pelajaran untuk filter aktif"
        />
      </div>

      {/* Referensi Langsung Master TP Disetujui dari Modul TP */}
      <Card
        title={`Sumber Master TP Disetujui (${formatNumberID(filteredMasterTps.length)} TP)`}
        description="Pilih Master TP berstatus Disetujui dari Modul TP untuk disusun ke dalam Alur Tujuan Pembelajaran (ATP)."
        action={
          <div className="flex items-center gap-2 flex-wrap">
            {unscheduledMasterTps.length > 0 && (
              <Button
                size="sm"
                onClick={handleScheduleAllUnscheduled}
                leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Susun Semua ke ATP ({formatNumberID(unscheduledMasterTps.length)})
              </Button>
            )}
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Tersinkronisasi dengan TpService
            </span>
          </div>
        }
      >
        {filteredMasterTps.length === 0 ? (
          <EmptyState
            title="Belum ada Master TP berstatus Disetujui pada filter ini"
            description="Buat atau hasilkan TP melalui Automatic TP Generator di Modul TP, lalu setujui agar muncul sebagai referensi ATP."
            action={
              <Button
                size="sm"
                onClick={() => onNavigate('tp', { tab: 'generator' })}
              >
                Buka Automatic TP Generator
              </Button>
            }
          />
        ) : (
          <DataTable
            columns={masterTpColumns}
            data={filteredMasterTps}
            rowKey={(row) => row.id}
            viewMode={mode}
            onRetry={simulateReload}
          />
        )}
      </Card>

      {/* Tabel Alur Tujuan Pembelajaran (ATP) Aktif */}
      <Card
        title={`Alur Tujuan Pembelajaran Terjadwal (${formatNumberID(filtered.length)} Langkah)`}
        description="Atur urutan penyampaian, semester (Ganjil/Genap), estimasi JP, dan status pelaksanaan tiap Tujuan Pembelajaran."
        noPadding
      >
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari kode TP atau ringkasan materi..."
          />
          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-full sm:w-52">
              <Select
                aria-label="Filter mata pelajaran ATP"
                value={subjectFilter}
                onChange={(e) => {
                  setSubjectFilter(e.target.value);
                  table.setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'Semua Mata Pelajaran' },
                  ...availableSubjects.map((subj) => ({
                    value: subj,
                    label: subj,
                  })),
                ]}
              />
            </div>
            <div className="w-full sm:w-44">
              <Select
                aria-label="Filter semester ATP"
                value={semesterFilter}
                onChange={(e) => {
                  setSemesterFilter(
                    e.target.value as 'ALL' | 'Ganjil' | 'Genap'
                  );
                  table.setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'Semua Semester' },
                  { value: 'Ganjil', label: 'Semester Ganjil' },
                  { value: 'Genap', label: 'Semester Genap' },
                ]}
              />
            </div>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={table.paginate(table.filteredData)}
          rowKey={(row) => row.id}
          viewMode={mode}
          onRetry={simulateReload}
        />

        {mode === 'ready' && (
          <Pagination
            page={table.page}
            totalPages={table.totalPages}
            totalItems={table.totalItems}
            pageSize={table.pageSize}
            onPageChange={table.setPage}
            onPageSizeChange={table.setPageSize}
          />
        )}
      </Card>

      {/* Modal Susun Master TP ke ATP */}
      <Modal
        open={Boolean(scheduleTargetTp)}
        onClose={() => setScheduleTargetTp(null)}
        title="Susun Master TP ke Alur Tujuan Pembelajaran (ATP)"
        description={
          scheduleTargetTp
            ? `${scheduleTargetTp.code} · ${scheduleTargetTp.subjectName} (${scheduleTargetTp.phase})`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setScheduleTargetTp(null)}
            >
              Batal
            </Button>
            <Button onClick={handleConfirmScheduleTp}>
              Simpan ke Alur ATP
            </Button>
          </>
        }
      >
        {scheduleTargetTp && (
          <div className="space-y-4">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <p className="font-semibold text-slate-900">
                {scheduleTargetTp.title}
              </p>
              <p className="text-slate-600 leading-relaxed">
                {scheduleTargetTp.formulation}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Semester"
                value={scheduleForm.semester}
                onChange={(e) => {
                  const sem = e.target.value as 'Ganjil' | 'Genap';
                  setScheduleForm((prev) => ({
                    ...prev,
                    semester: sem,
                    sequenceOrder: atpService.getNextSequenceOrder(
                      scheduleTargetTp.subjectName,
                      sem
                    ),
                  }));
                }}
                options={[
                  { value: 'Ganjil', label: 'Semester Ganjil' },
                  { value: 'Genap', label: 'Semester Genap' },
                ]}
              />
              <Input
                label="Urutan Penyampaian"
                type="number"
                min={1}
                value={String(scheduleForm.sequenceOrder)}
                onChange={(e) =>
                  setScheduleForm((prev) => ({
                    ...prev,
                    sequenceOrder: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
              />
              <Input
                label="Estimasi Alokasi (JP)"
                type="number"
                min={1}
                max={60}
                value={String(scheduleForm.estimatedHours)}
                onChange={(e) =>
                  setScheduleForm((prev) => ({
                    ...prev,
                    estimatedHours: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
              />
              <Select
                label="Status Penjadwalan"
                value={scheduleForm.status}
                onChange={(e) =>
                  setScheduleForm((prev) => ({
                    ...prev,
                    status: e.target.value as AtpRecord['status'],
                  }))
                }
                options={[
                  { value: 'TERJADWAL', label: 'Terjadwal' },
                  { value: 'DRAF', label: 'Draf' },
                  { value: 'SELESAI', label: 'Selesai' },
                ]}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Ubah Entri ATP */}
      <Modal
        open={Boolean(editingAtp)}
        onClose={() => setEditingAtp(null)}
        title="Ubah Penjadwalan ATP"
        description={
          editingAtp
            ? `${editingAtp.tpCode} · ${editingAtp.subject} (${editingAtp.phase})`
            : undefined
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setEditingAtp(null)}>
              Batal
            </Button>
            <Button onClick={handleSaveEditAtp}>Simpan Perubahan</Button>
          </>
        }
      >
        {editingAtp && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Semester"
                value={editForm.semester}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    semester: e.target.value as 'Ganjil' | 'Genap',
                  }))
                }
                options={[
                  { value: 'Ganjil', label: 'Semester Ganjil' },
                  { value: 'Genap', label: 'Semester Genap' },
                ]}
              />
              <Input
                label="Urutan Penyampaian"
                type="number"
                min={1}
                value={String(editForm.sequenceOrder)}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    sequenceOrder: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
              />
              <Input
                label="Estimasi Alokasi (JP)"
                type="number"
                min={1}
                max={60}
                value={String(editForm.estimatedHours)}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    estimatedHours: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
              />
              <Select
                label="Status"
                value={editForm.status}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    status: e.target.value as AtpRecord['status'],
                  }))
                }
                options={[
                  { value: 'TERJADWAL', label: 'Terjadwal' },
                  { value: 'DRAF', label: 'Draf' },
                  { value: 'SELESAI', label: 'Selesai' },
                ]}
              />
            </div>
            <Textarea
              label="Ringkasan Tujuan Pembelajaran pada ATP"
              rows={3}
              value={editForm.tpSummary}
              onChange={(e) =>
                setEditForm((prev) => ({
                  ...prev,
                  tpSummary: e.target.value,
                }))
              }
            />
          </div>
        )}
      </Modal>

      {/* Modal Reset ATP */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Data Alur Tujuan Pembelajaran?"
        description="Daftar ATP lokal akan dikembalikan ke data simulasi awal."
        footer={
          <>
            <Button variant="outline" onClick={() => setResetModalOpen(false)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleResetAtp}>
              Ya, Reset ATP
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700 leading-relaxed">
          Data Master TP di Modul TP tidak dihapus; hanya daftar penjadwalan
          ATP yang dikembalikan ke data awal.
        </p>
      </Modal>
    </div>
  );
}
