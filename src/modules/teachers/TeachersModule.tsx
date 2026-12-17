import { useMemo, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  Pagination,
  SearchInput,
  Select,
} from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useTableState } from '../../hooks/useTableState';
import { useToast } from '../../hooks/useToast';
import { foundationService } from '../../services/foundationService';
import type { TeacherAssignmentType, TeacherRecord } from '../../types/domain';
import type { ColumnDef } from '../../types/ui';
import { formatTeacherAssignmentLabel } from '../../utils/format';

export function TeachersModule() {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const [teachers, setTeachers] = useState<TeacherRecord[]>(() =>
    foundationService.getTeachers()
  );
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newNip, setNewNip] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newAssignment, setNewAssignment] =
    useState<TeacherAssignmentType>('GURU_KELAS');

  const statusFiltered = useMemo(() => {
    if (statusFilter === 'ALL') return teachers;
    return teachers.filter((t) => t.accountStatus === statusFilter);
  }, [teachers, statusFilter]);

  const table = useTableState<TeacherRecord>({
    data: statusFiltered,
    searchFields: (row) => [
      row.name,
      row.nip,
      row.email,
      row.homeroomClass ?? '',
      ...row.subjects,
    ],
    initialPageSize: 5,
  });

  const sortedRows = useMemo(() => {
    const rows = [...table.filteredData];
    if (!table.sortKey) return rows;
    rows.sort((a, b) => {
      const av = table.sortKey === 'name' ? a.name : a.nip;
      const bv = table.sortKey === 'name' ? b.name : b.nip;
      return table.sortDirection === 'asc'
        ? av.localeCompare(bv)
        : bv.localeCompare(av);
    });
    return rows;
  }, [table.filteredData, table.sortKey, table.sortDirection]);

  const pageRows = table.paginate(sortedRows);

  const handleAddTeacher = (event: FormEvent) => {
    event.preventDefault();
    if (!newName.trim() || !newEmail.trim()) return;
    const created: TeacherRecord = {
      id: `tch-sim-${Date.now()}`,
      nip: newNip.trim() || '199501012025011001',
      name: newName.trim(),
      email: newEmail.trim(),
      role: 'GURU',
      assignmentType: newAssignment,
      subjects: ['Matematika'],
      homeroomClass: null,
      accountStatus: 'AKTIF',
    };
    setTeachers((prev) => [created, ...prev]);
    setNewName('');
    setNewNip('');
    setNewEmail('');
    setModalOpen(false);
    addToast({
      variant: 'success',
      title: 'Pendidik simulasi ditambahkan',
      description: `${created.name} ditambahkan ke daftar sementara sesi UI.`,
    });
  };

  const columns: ColumnDef<TeacherRecord>[] = [
    {
      key: 'nip',
      header: 'NIP / Kode',
      sortable: true,
      widthClass: 'w-44',
      render: (row) => (
        <span className="font-mono text-xs text-slate-600">{row.nip}</span>
      ),
    },
    {
      key: 'name',
      header: 'Nama Pendidik',
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'assignment',
      header: 'Penugasan',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-800">
            {formatTeacherAssignmentLabel(row.assignmentType)}
          </p>
          <p className="text-xs text-slate-500">
            {row.homeroomClass ? `Wali Kelas ${row.homeroomClass}` : row.subjects.join(', ')}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status Akun',
      render: (row) => (
        <Badge variant={row.accountStatus === 'AKTIF' ? 'success' : 'danger'}>
          {row.accountStatus === 'AKTIF' ? 'Aktif' : 'Nonaktif'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Master & Kelembagaan · Direktori Pendidik"
        title="Data Guru"
        description="Pengelolaan daftar guru, jenis penugasan (Guru Kelas, Guru Mapel, Wali Kelas), serta status keaktifan akun pada lembaga."
        viewMode={mode}
        onViewModeChange={setMode}
        primaryAction={
          <Button
            size="sm"
            onClick={() => setModalOpen(true)}
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Tambah Guru (Simulasi)
          </Button>
        }
      />

      <Card noPadding>
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari nama, NIP, atau mata pelajaran..."
          />
          <div className="w-full sm:w-52">
            <Select
              aria-label="Filter status akun guru"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                table.setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Status Akun' },
                { value: 'AKTIF', label: 'Aktif' },
                { value: 'NONAKTIF', label: 'Nonaktif' },
              ]}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={pageRows}
          rowKey={(row) => row.id}
          viewMode={mode}
          sortKey={table.sortKey}
          sortDirection={table.sortDirection}
          onSort={table.handleSort}
          onRetry={simulateReload}
          emptyTitle="Tidak ada data guru yang cocok"
          emptyDescription="Ubah kata kunci pencarian atau filter status untuk melihat daftar pendidik simulasi."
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tambah Data Guru (Simulasi UI)"
        description="Entri baru hanya disimpan di memori sesi browser untuk pengujian antarmuka."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" form="add-teacher-form">
              Tambahkan
            </Button>
          </>
        }
      >
        <form id="add-teacher-form" onSubmit={handleAddTeacher} className="space-y-4">
          <Input
            label="Nama Lengkap & Gelar"
            required
            placeholder="Contoh: Rahmat Hidayat, S.Pd."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <Input
            label="NIP / Kode Pendidik"
            placeholder="18 digit NIP atau kode internal"
            value={newNip}
            onChange={(e) => setNewNip(e.target.value)}
          />
          <Input
            label="Email Lembaga"
            type="email"
            required
            placeholder="nama.guru@sdn-percontohan01.sch.id"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
          />
          <Select
            label="Jenis Penugasan"
            value={newAssignment}
            onChange={(e) =>
              setNewAssignment(e.target.value as TeacherAssignmentType)
            }
            options={[
              { value: 'GURU_KELAS', label: 'Guru Kelas' },
              { value: 'GURU_MAPEL', label: 'Guru Mata Pelajaran' },
              { value: 'WALI_KELAS', label: 'Wali Kelas' },
            ]}
          />
        </form>
      </Modal>
    </div>
  );
}
