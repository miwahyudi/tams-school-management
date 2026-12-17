import { useMemo, useState, type FormEvent } from 'react';
import { CalendarPlus, CheckCircle2 } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  Pagination,
  SearchInput,
  Select,
  Textarea,
} from '../../../components/ui';
import { useTableState } from '../../../hooks/useTableState';
import { useToast } from '../../../hooks/useToast';
import {
  institutionService,
  type AuditActor,
} from '../../../services/institution/institutionService';
import {
  hasErrors,
  validateNewAcademicYear,
} from '../../../services/institution/institutionValidation';
import type {
  AcademicYearRecord,
  CreateAcademicYearInput,
  SemesterName,
  SemesterRecord,
  ValidationErrors,
} from '../../../types/institution';
import type { ColumnDef, DataViewMode } from '../../../types/ui';
import { cn } from '../../../utils/cn';
import { formatNumberID } from '../../../utils/format';

export interface AcademicPeriodManagerProps {
  academicYears: AcademicYearRecord[];
  semesters: SemesterRecord[];
  activeAcademicYearId: string;
  activeSemester: SemesterName;
  actor: AuditActor;
  viewMode: DataViewMode;
  onRetry: () => void;
}

export function AcademicPeriodManager({
  academicYears,
  semesters,
  activeAcademicYearId,
  activeSemester,
  actor,
  viewMode,
  onRetry,
}: AcademicPeriodManagerProps) {
  const { addToast } = useToast();

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [formInput, setFormInput] = useState<CreateAcademicYearInput>({
    year: '',
    startDate: '',
    endDate: '',
    notes: '',
  });
  const [formErrors, setFormErrors] = useState<
    ValidationErrors<keyof CreateAcademicYearInput>
  >({});

  const [pendingActivateYear, setPendingActivateYear] =
    useState<AcademicYearRecord | null>(null);
  const [pendingSwitchSemester, setPendingSwitchSemester] =
    useState<SemesterName | null>(null);
  const [semesterYearFilter, setSemesterYearFilter] = useState<string>('ALL');

  const activeYear =
    academicYears.find((item) => item.id === activeAcademicYearId) ??
    academicYears[0];

  const yearTable = useTableState<AcademicYearRecord>({
    data: academicYears,
    searchFields: (row) => [row.year, row.status, row.notes ?? ''],
    initialPageSize: 5,
  });

  const filteredSemesters = useMemo(() => {
    if (semesterYearFilter === 'ALL') return semesters;
    return semesters.filter((s) => s.academicYear === semesterYearFilter);
  }, [semesters, semesterYearFilter]);

  const semesterTable = useTableState<SemesterRecord>({
    data: filteredSemesters,
    searchFields: (row) => [row.academicYear, row.name, row.status],
    initialPageSize: 6,
  });

  const handleAddYearSubmit = (event: FormEvent) => {
    event.preventDefault();
    const errors = validateNewAcademicYear(formInput, academicYears);
    setFormErrors(errors);
    if (hasErrors(errors)) return;

    const result = institutionService.addAcademicYear(formInput, actor);
    if (result.ok) {
      setAddModalOpen(false);
      setFormInput({ year: '', startDate: '', endDate: '', notes: '' });
      setFormErrors({});
      addToast({
        variant: 'success',
        title: 'Tahun ajaran ditambahkan',
        description: result.message,
      });
    } else {
      setFormErrors(
        (result.errors as ValidationErrors<keyof CreateAcademicYearInput>) ?? {}
      );
      addToast({
        variant: 'danger',
        title: 'Gagal menambah tahun ajaran',
        description: result.message,
      });
    }
  };

  const handleConfirmActivateYear = () => {
    if (!pendingActivateYear) return;
    const result = institutionService.setActiveAcademicYear(
      pendingActivateYear.id,
      actor
    );
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Tahun ajaran aktif diperbarui',
        description: result.message,
      });
    } else {
      addToast({
        variant: 'warning',
        title: 'Tidak dapat mengaktifkan tahun ajaran',
        description: result.message,
      });
    }
    setPendingActivateYear(null);
  };

  const handleConfirmSwitchSemester = () => {
    if (!pendingSwitchSemester) return;
    const result = institutionService.setActiveSemester(
      pendingSwitchSemester,
      actor
    );
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Semester aktif diperbarui',
        description: result.message,
      });
    } else {
      addToast({
        variant: 'warning',
        title: 'Tidak dapat mengganti semester',
        description: result.message,
      });
    }
    setPendingSwitchSemester(null);
  };

  const yearColumns: ColumnDef<AcademicYearRecord>[] = [
    {
      key: 'year',
      header: 'Tahun Ajaran',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 tabular-nums">{row.year}</p>
          {row.notes && (
            <p className="text-xs text-slate-500 mt-0.5">{row.notes}</p>
          )}
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Rentang Periode',
      widthClass: 'w-48',
      render: (row) => (
        <span className="font-mono text-xs text-slate-600 whitespace-nowrap">
          {row.startDate} – {row.endDate}
        </span>
      ),
    },
    {
      key: 'counts',
      header: 'Rombel / Siswa',
      align: 'right',
      widthClass: 'w-32',
      render: (row) => (
        <span className="tabular-nums text-xs text-slate-700">
          {formatNumberID(row.rombelCount)} / {formatNumberID(row.studentCount)}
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
            row.status === 'AKTIF'
              ? 'success'
              : row.status === 'TERJADWAL'
                ? 'info'
                : 'neutral'
          }
        >
          {row.status === 'AKTIF'
            ? 'Aktif'
            : row.status === 'TERJADWAL'
              ? 'Terjadwal'
              : 'Arsip'}
        </Badge>
      ),
    },
    {
      key: 'activatedAt',
      header: 'Penetapan Aktif',
      widthClass: 'w-40',
      render: (row) => (
        <span className="font-mono text-xs text-slate-500 whitespace-nowrap">
          {row.activatedAt ?? 'Belum diaktifkan'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      widthClass: 'w-36',
      render: (row) =>
        row.id === activeAcademicYearId ? (
          <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
            Periode Aktif
          </span>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPendingActivateYear(row)}
          >
            Tetapkan Aktif
          </Button>
        ),
    },
  ];

  const semesterColumns: ColumnDef<SemesterRecord>[] = [
    {
      key: 'academicYear',
      header: 'Tahun Ajaran',
      widthClass: 'w-32',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-900">
          {row.academicYear}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Semester',
      widthClass: 'w-28',
      render: (row) => <span className="font-medium text-slate-900">{row.name}</span>,
    },
    {
      key: 'range',
      header: 'Rentang Tanggal',
      render: (row) => (
        <span className="font-mono text-xs text-slate-600 whitespace-nowrap">
          {row.startDate} – {row.endDate}
        </span>
      ),
    },
    {
      key: 'activatedAt',
      header: 'Waktu Penetapan',
      widthClass: 'w-40',
      render: (row) => (
        <span className="font-mono text-xs text-slate-500 whitespace-nowrap">
          {row.activatedAt ?? '—'}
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
            row.status === 'AKTIF'
              ? 'success'
              : row.status === 'TERJADWAL'
                ? 'info'
                : 'neutral'
          }
        >
          {row.status === 'AKTIF'
            ? 'Aktif'
            : row.status === 'TERJADWAL'
              ? 'Terjadwal'
              : 'Selesai'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Active Semester Control Card */}
      <Card
        title="Pengaturan Semester Aktif"
        description={`Berlaku pada Tahun Ajaran aktif saat ini: ${activeYear?.year ?? '—'}.`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-900">
              Periode Operasional Berjalan: TA {activeYear?.year} · Semester{' '}
              {activeSemester}
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              Pergantian semester memengaruhi konteks header, jadwal penilaian, serta arsip semester pada periode berjalan.
            </p>
          </div>

          <div
            role="group"
            aria-label="Pilih semester aktif"
            className="inline-flex items-center gap-1 p-1 rounded-md bg-slate-100 border border-slate-200 shrink-0"
          >
            {(['Ganjil', 'Genap'] as SemesterName[]).map((semName) => {
              const isActive = activeSemester === semName;
              return (
                <button
                  key={semName}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    if (!isActive) setPendingSwitchSemester(semName);
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0',
                    isActive
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-slate-700 hover:bg-white hover:text-slate-950'
                  )}
                >
                  {isActive && (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Semester {semName}</span>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Academic Years Table */}
      <Card
        title="Daftar & Riwayat Tahun Ajaran"
        description="Hanya satu tahun ajaran yang dapat berstatus aktif pada satu waktu."
        action={
          <Button
            size="sm"
            onClick={() => setAddModalOpen(true)}
            leftIcon={<CalendarPlus className="w-4 h-4" aria-hidden="true" />}
          >
            Tambah Tahun Ajaran
          </Button>
        }
        noPadding
      >
        <div className="p-4 border-b border-slate-200">
          <SearchInput
            value={yearTable.searchQuery}
            onChange={yearTable.setSearchQuery}
            placeholder="Cari tahun ajaran atau catatan..."
          />
        </div>

        <DataTable
          columns={yearColumns}
          data={yearTable.paginate(yearTable.filteredData)}
          rowKey={(row) => row.id}
          viewMode={viewMode}
          onRetry={onRetry}
          emptyTitle="Tahun ajaran tidak ditemukan"
          emptyDescription="Tambahkan tahun ajaran baru atau sesuaikan kata kunci pencarian."
        />

        {viewMode === 'ready' && (
          <Pagination
            page={yearTable.page}
            totalPages={yearTable.totalPages}
            totalItems={yearTable.totalItems}
            pageSize={yearTable.pageSize}
            onPageChange={yearTable.setPage}
            onPageSizeChange={yearTable.setPageSize}
          />
        )}
      </Card>

      {/* Semester History Table */}
      <Card
        title="Riwayat Semester"
        description="Catatan semester Ganjil dan Genap pada seluruh tahun ajaran lembaga."
        noPadding
      >
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchInput
            value={semesterTable.searchQuery}
            onChange={semesterTable.setSearchQuery}
            placeholder="Cari semester atau status..."
          />
          <div className="w-full sm:w-52">
            <Select
              aria-label="Filter riwayat semester berdasarkan tahun ajaran"
              value={semesterYearFilter}
              onChange={(e) => {
                setSemesterYearFilter(e.target.value);
                semesterTable.setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Tahun Ajaran' },
                ...academicYears.map((ay) => ({
                  value: ay.year,
                  label: `TA ${ay.year}`,
                })),
              ]}
            />
          </div>
        </div>

        <DataTable
          columns={semesterColumns}
          data={semesterTable.paginate(semesterTable.filteredData)}
          rowKey={(row) => row.id}
          viewMode={viewMode}
          onRetry={onRetry}
        />

        {viewMode === 'ready' && (
          <Pagination
            page={semesterTable.page}
            totalPages={semesterTable.totalPages}
            totalItems={semesterTable.totalItems}
            pageSize={semesterTable.pageSize}
            onPageChange={semesterTable.setPage}
            onPageSizeChange={semesterTable.setPageSize}
          />
        )}
      </Card>

      {/* Add Academic Year Modal */}
      <Modal
        open={addModalOpen}
        onClose={() => {
          setAddModalOpen(false);
          setFormErrors({});
        }}
        title="Tambah Tahun Ajaran Baru"
        description="Semester Ganjil dan Genap akan otomatis dibuat berstatus Terjadwal untuk tahun ajaran baru."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setAddModalOpen(false);
                setFormErrors({});
              }}
            >
              Batal
            </Button>
            <Button type="submit" form="add-academic-year-form">
              Simpan Tahun Ajaran
            </Button>
          </>
        }
      >
        <form
          id="add-academic-year-form"
          onSubmit={handleAddYearSubmit}
          noValidate
          className="space-y-4"
        >
          <Input
            label="Tahun Ajaran"
            required
            placeholder="Contoh: 2027/2028"
            value={formInput.year}
            onChange={(e) => {
              setFormInput((prev) => ({ ...prev, year: e.target.value }));
              setFormErrors((prev) => ({ ...prev, year: undefined }));
            }}
            error={formErrors.year}
            helperText="Gunakan format YYYY/YYYY berurutan"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Tanggal Mulai"
              type="date"
              required
              value={formInput.startDate}
              onChange={(e) => {
                setFormInput((prev) => ({ ...prev, startDate: e.target.value }));
                setFormErrors((prev) => ({ ...prev, startDate: undefined }));
              }}
              error={formErrors.startDate}
            />
            <Input
              label="Tanggal Selesai"
              type="date"
              required
              value={formInput.endDate}
              onChange={(e) => {
                setFormInput((prev) => ({ ...prev, endDate: e.target.value }));
                setFormErrors((prev) => ({ ...prev, endDate: undefined }));
              }}
              error={formErrors.endDate}
            />
          </div>
          <Textarea
            label="Catatan Periode (Opsional)"
            rows={2}
            placeholder="Contoh: Tahun ajaran persiapan kurikulum revisi..."
            value={formInput.notes ?? ''}
            onChange={(e) =>
              setFormInput((prev) => ({ ...prev, notes: e.target.value }))
            }
          />
        </form>
      </Modal>

      {/* Confirm Switch Active Academic Year */}
      <Modal
        open={Boolean(pendingActivateYear)}
        onClose={() => setPendingActivateYear(null)}
        title="Konfirmasi Pergantian Tahun Ajaran Aktif"
        description="Tindakan ini akan mengarsipkan tahun ajaran aktif sebelumnya dan menetapkan Semester Ganjil pada tahun ajaran tujuan."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPendingActivateYear(null)}
            >
              Batal
            </Button>
            <Button onClick={handleConfirmActivateYear}>
              Ya, Tetapkan Aktif
            </Button>
          </>
        }
      >
        {pendingActivateYear && (
          <Alert variant="warning" title="Dampak Perubahan Periode Aktif">
            Tahun ajaran aktif akan dialihkan dari{' '}
            <strong>{activeYear?.year}</strong> ke{' '}
            <strong>{pendingActivateYear.year} (Semester Ganjil)</strong>. Perubahan akan dicatat pada Audit Perubahan.
          </Alert>
        )}
      </Modal>

      {/* Confirm Switch Active Semester */}
      <Modal
        open={Boolean(pendingSwitchSemester)}
        onClose={() => setPendingSwitchSemester(null)}
        title="Konfirmasi Pergantian Semester Aktif"
        description={`Mengalihkan semester aktif pada Tahun Ajaran ${activeYear?.year ?? ''}.`}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPendingSwitchSemester(null)}
            >
              Batal
            </Button>
            <Button onClick={handleConfirmSwitchSemester}>
              Ya, Ganti Semester
            </Button>
          </>
        }
      >
        {pendingSwitchSemester && (
          <p className="text-sm text-slate-700 leading-relaxed">
            Semester aktif pada Tahun Ajaran <strong>{activeYear?.year}</strong> akan diubah dari{' '}
            <strong>Semester {activeSemester}</strong> menjadi{' '}
            <strong>Semester {pendingSwitchSemester}</strong>. Riwayat semester sebelumnya tetap tersimpan.
          </p>
        )}
      </Modal>
    </div>
  );
}
