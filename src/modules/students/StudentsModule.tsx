import { useMemo, useState } from 'react';
import { FileSpreadsheet, Plus } from 'lucide-react';
import { ModuleHeader } from '../../components/shared/ModuleHeader';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  Modal,
  Pagination,
  SearchInput,
  Select,
} from '../../components/ui';
import { useDataViewState } from '../../hooks/useDataViewState';
import { useTableState } from '../../hooks/useTableState';
import { useToast } from '../../hooks/useToast';
import { foundationService } from '../../services/foundationService';
import type { StudentRecord, StudentStatus } from '../../types/domain';
import type { ColumnDef, SemanticVariant } from '../../types/ui';
import {
  formatStudentStatusLabel,
  preserveLeadingZeroCode,
} from '../../utils/format';

function studentStatusVariant(status: StudentStatus): SemanticVariant {
  switch (status) {
    case 'AKTIF':
      return 'success';
    case 'PINDAH_MASUK':
      return 'info';
    case 'LULUS':
      return 'neutral';
    case 'PINDAH_KELUAR':
      return 'warning';
    case 'TIDAK_AKTIF':
      return 'danger';
  }
}

export function StudentsModule() {
  const { addToast } = useToast();
  const { mode, setMode, simulateReload } = useDataViewState('ready');
  const students = foundationService.getStudents();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(
    null
  );

  const filteredByStatus = useMemo(() => {
    if (statusFilter === 'ALL') return students;
    return students.filter((s) => s.status === statusFilter);
  }, [students, statusFilter]);

  const table = useTableState<StudentRecord>({
    data: filteredByStatus,
    searchFields: (row) => [row.nisn, row.nis, row.name, row.className, row.phase],
    initialPageSize: 5,
  });

  const sortedRows = useMemo(() => {
    const rows = [...table.filteredData];
    if (!table.sortKey) return rows;
    rows.sort((a, b) => {
      const av = table.sortKey === 'nisn' ? a.nisn : a.name;
      const bv = table.sortKey === 'nisn' ? b.nisn : b.name;
      return table.sortDirection === 'asc'
        ? av.localeCompare(bv)
        : bv.localeCompare(av);
    });
    return rows;
  }, [table.filteredData, table.sortKey, table.sortDirection]);

  const pageRows = table.paginate(sortedRows);

  const columns: ColumnDef<StudentRecord>[] = [
    {
      key: 'nisn',
      header: 'NISN',
      sortable: true,
      widthClass: 'w-36',
      render: (row) => (
        <span className="font-mono text-xs text-slate-700">
          {preserveLeadingZeroCode(row.nisn)}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Nama Peserta Didik',
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">
            NIS {row.nis} · {row.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
          </p>
        </div>
      ),
    },
    {
      key: 'className',
      header: 'Rombel & Fase',
      render: (row) => (
        <span className="text-sm text-slate-700">
          {row.className} · {row.phase}
        </span>
      ),
    },
    {
      key: 'entryYear',
      header: 'Angkatan',
      align: 'right',
      widthClass: 'w-24',
      render: (row) => row.entryYear,
    },
    {
      key: 'status',
      header: 'Status (A-50)',
      render: (row) => (
        <Badge variant={studentStatusVariant(row.status)}>
          {formatStudentStatusLabel(row.status)}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Master & Kelembagaan · Buku Induk Simulasi"
        title="Data Peserta Didik"
        description="Direktori peserta didik dengan pelestarian nol di depan pada NISN, 5 status keaktifan (A-50), serta kesiapan alur impor/ekspor XLSX."
        viewMode={mode}
        onViewModeChange={setMode}
        secondaryAction={
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              addToast({
                variant: 'info',
                title: 'Alur Impor XLSX (Placeholder)',
                description:
                  'Template TAMS_STUDENT_IMPORT_V1 telah tervalidasi pada Phase 0 PoC dan siap dihubungkan di fase operasional.',
              })
            }
            leftIcon={<FileSpreadsheet className="w-4 h-4" aria-hidden="true" />}
          >
            Impor XLSX
          </Button>
        }
        primaryAction={
          <Button
            size="sm"
            onClick={() =>
              addToast({
                variant: 'info',
                title: 'Formulir peserta didik siap dikembangkan',
                description:
                  'Klik salah satu baris tabel untuk meninjau detail profil peserta didik simulasi.',
              })
            }
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Tambah Peserta Didik
          </Button>
        }
      />

      <Alert variant="info" title="Data Dummy & Integritas NISN">
        Seluruh nama dan NISN pada tabel ini adalah data dummy sintetik (nol di depan dipertahankan sebagai teks). Tidak ada data peserta didik nyata yang digunakan.
      </Alert>

      <Card noPadding>
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchInput
            value={table.searchQuery}
            onChange={table.setSearchQuery}
            placeholder="Cari NISN, NIS, nama, atau kelas..."
          />
          <div className="w-full sm:w-56">
            <Select
              aria-label="Filter status peserta didik"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                table.setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Status (A-50)' },
                { value: 'AKTIF', label: 'Aktif' },
                { value: 'PINDAH_MASUK', label: 'Pindah Masuk' },
                { value: 'PINDAH_KELUAR', label: 'Pindah Keluar' },
                { value: 'LULUS', label: 'Lulus' },
                { value: 'TIDAK_AKTIF', label: 'Tidak Aktif' },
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
          onRowClick={(row) => setSelectedStudent(row)}
          onRetry={simulateReload}
          emptyTitle="Peserta didik tidak ditemukan"
          emptyDescription="Tidak ada entri simulasi yang sesuai dengan filter saat ini."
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
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title={selectedStudent?.name ?? 'Detail Peserta Didik'}
        description="Ringkasan biodata peserta didik (simulasi fondasi UI)."
        footer={
          <Button variant="outline" onClick={() => setSelectedStudent(null)}>
            Tutup
          </Button>
        }
      >
        {selectedStudent && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">NISN</dt>
              <dd className="font-mono font-medium text-slate-900 mt-0.5">
                {preserveLeadingZeroCode(selectedStudent.nisn)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">NIS Lembaga</dt>
              <dd className="font-mono font-medium text-slate-900 mt-0.5">
                {selectedStudent.nis}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Rombongan Belajar</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {selectedStudent.className} ({selectedStudent.phase})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Status Keaktifan</dt>
              <dd className="mt-1">
                <Badge variant={studentStatusVariant(selectedStudent.status)}>
                  {formatStudentStatusLabel(selectedStudent.status)}
                </Badge>
              </dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
