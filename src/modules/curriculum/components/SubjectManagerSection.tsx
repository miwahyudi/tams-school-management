import { useState } from 'react';
import { Archive, Eye, Pencil, Plus, RotateCcw } from 'lucide-react';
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
import { useToast } from '../../../hooks/useToast';
import { curriculumService } from '../../../services/curriculum/curriculumService';
import {
  formatSubjectGroupLabel,
  formatSubjectRequirementLabel,
  hasValidationErrors,
} from '../../../services/curriculum/curriculumValidation';
import type { AuditActor } from '../../../services/institution/institutionService';
import type {
  ResolvedCurriculumStructure,
  SubjectEntity,
  SubjectFormInput,
  SubjectGroup,
  SubjectRequirement,
  SubjectValidationErrors,
} from '../../../types/curriculum';
import type { FieldChangeDiff } from '../../../types/institution';
import type { ColumnDef, DataViewMode } from '../../../types/ui';
import { cn } from '../../../utils/cn';
import { formatNumberID } from '../../../utils/format';

export interface SubjectManagerSectionProps {
  subjects: SubjectEntity[];
  structures: ResolvedCurriculumStructure[];
  actor: AuditActor;
  viewMode: DataViewMode;
  onRetry: () => void;
}

const PAGE_SIZE = 6;

const SUBJECT_GROUP_OPTIONS: Array<{ value: SubjectGroup; label: string }> = [
  { value: 'UMUM', label: 'Kelompok Umum' },
  { value: 'PILIHAN', label: 'Kelompok Pilihan' },
  { value: 'MUATAN_LOKAL', label: 'Muatan Lokal' },
  { value: 'KOKURIKULER_P5', label: 'Kokurikuler (P5)' },
];

function buildInitialSubjectDraft(editing: SubjectEntity | null): SubjectFormInput {
  if (editing) {
    return {
      code: editing.code,
      name: editing.name,
      subjectGroup: editing.subjectGroup,
      defaultJpAllocation: editing.defaultJpAllocation,
      requirement: editing.requirement,
      description: editing.description,
    };
  }
  return {
    code: '',
    name: '',
    subjectGroup: 'UMUM',
    defaultJpAllocation: 2,
    requirement: 'WAJIB',
    description: '',
  };
}

export function SubjectManagerSection({
  subjects,
  structures,
  actor,
  viewMode,
  onRetry,
}: SubjectManagerSectionProps) {
  const { addToast } = useToast();
  const [archiveTab, setArchiveTab] = useState<'active' | 'archived'>('active');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [requirementFilter, setRequirementFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<string>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const [detailSubject, setDetailSubject] = useState<SubjectEntity | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectEntity | null>(
    null
  );
  const [draft, setDraft] = useState<SubjectFormInput>(() =>
    buildInitialSubjectDraft(null)
  );
  const [errors, setErrors] = useState<SubjectValidationErrors>({});
  const [formBannerError, setFormBannerError] = useState<string | null>(null);
  const [confirmDiffs, setConfirmDiffs] = useState<FieldChangeDiff[] | null>(
    null
  );
  const [pendingArchiveTarget, setPendingArchiveTarget] =
    useState<SubjectEntity | null>(null);

  const activeSubjects = subjects.filter((s) => !s.archived);
  const archivedSubjects = subjects.filter((s) => s.archived);
  const sourceList = archiveTab === 'active' ? activeSubjects : archivedSubjects;

  const query = search.trim().toLowerCase();
  const filtered = sourceList.filter((s) => {
    if (groupFilter !== 'ALL' && s.subjectGroup !== groupFilter) return false;
    if (requirementFilter !== 'ALL' && s.requirement !== requirementFilter) {
      return false;
    }
    if (!query) return true;
    return (
      s.code.toLowerCase().includes(query) ||
      s.name.toLowerCase().includes(query) ||
      s.description.toLowerCase().includes(query)
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    let cmp: number;
    switch (sortKey) {
      case 'code':
        cmp = a.code.localeCompare(b.code, 'id');
        break;
      case 'defaultJpAllocation':
        cmp = a.defaultJpAllocation - b.defaultJpAllocation;
        break;
      case 'name':
      default:
        cmp = a.name.localeCompare(b.name, 'id');
        break;
    }
    return sortDirection === 'asc' ? cmp : -cmp;
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = sorted.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingSubject(null);
    setDraft(buildInitialSubjectDraft(null));
    setErrors({});
    setFormBannerError(null);
    setConfirmDiffs(null);
    setFormOpen(true);
  };

  const openEditModal = (subject: SubjectEntity) => {
    setDetailSubject(null);
    setEditingSubject(subject);
    setDraft(buildInitialSubjectDraft(subject));
    setErrors({});
    setFormBannerError(null);
    setConfirmDiffs(null);
    setFormOpen(true);
  };

  const updateDraftField = <K extends keyof SubjectFormInput>(
    field: K,
    value: SubjectFormInput[K]
  ) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setFormBannerError(null);
  };

  const handleRequestSubmit = () => {
    const validationErrors = curriculumService.validateSubjectDraft(
      draft,
      editingSubject?.id
    );
    if (hasValidationErrors(validationErrors)) {
      setErrors(validationErrors);
      setFormBannerError(
        'Masih terdapat kolom mata pelajaran yang belum valid. Periksa kode, nama, dan alokasi JP (1–20).'
      );
      return;
    }

    const diffs = editingSubject
      ? curriculumService.previewUpdateSubjectDiffs(editingSubject.id, draft)
      : curriculumService.previewCreateSubjectDiffs(draft);

    if (editingSubject && diffs.length === 0) {
      setFormBannerError(
        'Belum ada perubahan mata pelajaran dibandingkan data yang tersimpan.'
      );
      return;
    }

    setConfirmDiffs(diffs);
  };

  const handleConfirmSave = () => {
    const result = editingSubject
      ? curriculumService.updateSubject(editingSubject.id, draft, actor)
      : curriculumService.createSubject(draft, actor);

    if (!result.ok) {
      if (result.errors) setErrors(result.errors);
      setFormBannerError(result.message ?? 'Gagal menyimpan mata pelajaran.');
      setConfirmDiffs(null);
      return;
    }

    addToast({
      variant: 'success',
      title: editingSubject
        ? 'Mata pelajaran diperbarui'
        : 'Mata pelajaran ditambahkan',
      description: result.message,
    });
    setConfirmDiffs(null);
    setFormOpen(false);
    setEditingSubject(null);
  };

  const handleConfirmArchiveAction = () => {
    if (!pendingArchiveTarget) return;
    const result = pendingArchiveTarget.archived
      ? curriculumService.restoreSubject(pendingArchiveTarget.id, actor)
      : curriculumService.archiveSubject(pendingArchiveTarget.id, actor);

    if (result.ok) {
      addToast({
        variant: 'success',
        title: pendingArchiveTarget.archived
          ? 'Mata pelajaran dipulihkan'
          : 'Mata pelajaran diarsipkan',
        description: result.message,
      });
      if (detailSubject?.id === pendingArchiveTarget.id) {
        setDetailSubject(null);
      }
    } else {
      addToast({
        variant: 'warning',
        title: 'Operasi arsip mapel gagal',
        description: result.message,
      });
    }
    setPendingArchiveTarget(null);
  };

  const columns: ColumnDef<SubjectEntity>[] = [
    {
      key: 'name',
      header: 'Mata Pelajaran & Kode',
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-slate-900">{row.name}</span>
            <Badge variant="neutral">{row.code}</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
            {row.description}
          </p>
        </div>
      ),
    },
    {
      key: 'subjectGroup',
      header: 'Kelompok Mapel',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
          {formatSubjectGroupLabel(row.subjectGroup)}
        </span>
      ),
    },
    {
      key: 'requirement',
      header: 'Status',
      render: (row) => (
        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Badge variant={row.requirement === 'WAJIB' ? 'info' : 'warning'}>
            {formatSubjectRequirementLabel(row.requirement)}
          </Badge>
          {row.archived && <Badge variant="neutral">Arsip</Badge>}
        </div>
      ),
    },
    {
      key: 'defaultJpAllocation',
      header: 'Alokasi Default',
      sortable: true,
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-slate-900 whitespace-nowrap tabular-nums">
          {formatNumberID(row.defaultJpAllocation)} JP/minggu
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
          <Button
            size="sm"
            variant="ghost"
            className="px-2"
            onClick={() => setDetailSubject(row)}
            leftIcon={<Eye className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Detail
          </Button>
          {!row.archived && (
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              onClick={() => openEditModal(row)}
              leftIcon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Ubah
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className={
              row.archived
                ? 'px-2 text-[#1E3A8A] hover:text-[#1E3A8A]'
                : 'px-2 text-rose-700 hover:text-rose-800 hover:bg-rose-50'
            }
            onClick={() => setPendingArchiveTarget(row)}
            leftIcon={
              row.archived ? (
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Archive className="w-3.5 h-3.5" aria-hidden="true" />
              )
            }
          >
            {row.archived ? 'Pulihkan' : 'Arsip'}
          </Button>
        </div>
      ),
    },
  ];

  const detailStructures = detailSubject
    ? structures.filter((st) => st.subjectId === detailSubject.id)
    : [];

  return (
    <div className="space-y-4">
      <Card
        title="Manajemen Mata Pelajaran"
        description="Daftar induk mata pelajaran lembaga, kelompok mapel, alokasi JP default, status wajib/pilihan, serta pengarsipan."
        action={
          <Button
            size="sm"
            onClick={openCreateModal}
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Tambah Mapel
          </Button>
        }
        noPadding
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/50 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-md bg-slate-200/70 self-start">
              <button
                type="button"
                onClick={() => {
                  setArchiveTab('active');
                  setPage(1);
                }}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap',
                  archiveTab === 'active'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                Mapel Aktif ({formatNumberID(activeSubjects.length)})
              </button>
              <button
                type="button"
                onClick={() => {
                  setArchiveTab('archived');
                  setPage(1);
                }}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap',
                  archiveTab === 'archived'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                Arsip Mapel ({formatNumberID(archivedSubjects.length)})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <SearchInput
                value={search}
                onChange={(val) => {
                  setSearch(val);
                  setPage(1);
                }}
                placeholder="Cari kode, nama, atau deskripsi mata pelajaran..."
                ariaLabel="Cari mata pelajaran"
              />
            </div>
            <div className="sm:col-span-3">
              <Select
                aria-label="Filter kelompok mata pelajaran"
                value={groupFilter}
                onChange={(e) => {
                  setGroupFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'Semua Kelompok' },
                  ...SUBJECT_GROUP_OPTIONS,
                ]}
              />
            </div>
            <div className="sm:col-span-3">
              <Select
                aria-label="Filter status wajib pilihan mapel"
                value={requirementFilter}
                onChange={(e) => {
                  setRequirementFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'Semua Status' },
                  { value: 'WAJIB', label: 'Wajib' },
                  { value: 'PILIHAN', label: 'Pilihan' },
                ]}
              />
            </div>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={paginated}
          rowKey={(row) => row.id}
          viewMode={viewMode}
          sortKey={sortKey}
          sortDirection={sortDirection}
          onSort={handleSort}
          onRetry={onRetry}
          emptyTitle={
            archiveTab === 'archived'
              ? 'Belum ada mata pelajaran di arsip'
              : 'Mata pelajaran tidak ditemukan'
          }
          emptyDescription={
            archiveTab === 'archived'
              ? 'Mata pelajaran yang diarsipkan akan tampil di sini dan dapat dipulihkan kembali.'
              : 'Ubah kata kunci pencarian atau tambahkan mata pelajaran baru.'
          }
        />

        {sorted.length > 0 && viewMode === 'ready' && (
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/40">
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={sorted.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        )}
      </Card>

      {/* Subject Detail Modal */}
      <Modal
        open={Boolean(detailSubject)}
        onClose={() => setDetailSubject(null)}
        size="lg"
        title={
          detailSubject
            ? `Detail Mata Pelajaran — ${detailSubject.name}`
            : 'Detail Mata Pelajaran'
        }
        description={
          detailSubject
            ? `Kode ${detailSubject.code} · ${formatSubjectGroupLabel(detailSubject.subjectGroup)}`
            : undefined
        }
        footer={
          detailSubject ? (
            <>
              <Button
                variant="outline"
                onClick={() => setDetailSubject(null)}
              >
                Tutup
              </Button>
              {!detailSubject.archived && (
                <Button
                  variant="secondary"
                  onClick={() => openEditModal(detailSubject)}
                  leftIcon={
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  }
                >
                  Ubah Mapel
                </Button>
              )}
              <Button
                variant={detailSubject.archived ? 'primary' : 'danger'}
                onClick={() => {
                  const target = detailSubject;
                  setDetailSubject(null);
                  setPendingArchiveTarget(target);
                }}
              >
                {detailSubject.archived ? 'Pulihkan Mapel' : 'Arsipkan Mapel'}
              </Button>
            </>
          ) : undefined
        }
      >
        {detailSubject && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50/60 p-4 text-xs">
              <div>
                <p className="text-slate-500">Kode Mata Pelajaran</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {detailSubject.code}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Kelompok Mata Pelajaran</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {formatSubjectGroupLabel(detailSubject.subjectGroup)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Alokasi JP Default</p>
                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {formatNumberID(detailSubject.defaultJpAllocation)} JP/minggu
                </p>
              </div>
              <div>
                <p className="text-slate-500">Status</p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <Badge
                    variant={
                      detailSubject.requirement === 'WAJIB' ? 'info' : 'warning'
                    }
                  >
                    {formatSubjectRequirementLabel(detailSubject.requirement)}
                  </Badge>
                  {detailSubject.archived && (
                    <Badge variant="neutral">Diarsipkan</Badge>
                  )}
                </div>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-slate-200/80">
                <p className="text-slate-500">Deskripsi</p>
                <p className="mt-0.5 text-slate-800 leading-relaxed">
                  {detailSubject.description}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">
                Pemetaan pada Struktur Kurikulum (
                {formatNumberID(detailStructures.length)})
              </h3>
              {detailStructures.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Belum dipetakan pada kurikulum mana pun.
                </p>
              ) : (
                <div className="rounded-md border border-slate-200 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs tabular-nums">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                        <th className="px-3 py-2">Kurikulum</th>
                        <th className="px-3 py-2">Fase &amp; Tingkat</th>
                        <th className="px-3 py-2 text-right">Alokasi JP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80">
                      {detailStructures.map((st) => (
                        <tr key={st.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {st.curriculumCode} — {st.curriculumName}
                          </td>
                          <td className="px-3 py-2 text-slate-700">
                            {st.phase} · {st.gradeLevel}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-slate-900">
                            {formatNumberID(st.jpAllocation)} JP
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Subject Modal */}
      <Modal
        open={formOpen && !confirmDiffs}
        onClose={() => {
          setFormOpen(false);
          setEditingSubject(null);
        }}
        size="lg"
        title={
          editingSubject
            ? `Ubah Mata Pelajaran — ${editingSubject.code}`
            : 'Tambah Mata Pelajaran Baru'
        }
        description="Kode dan nama mata pelajaran harus unik di seluruh daftar aktif dan arsip."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setFormOpen(false);
                setEditingSubject(null);
              }}
            >
              Batal
            </Button>
            <Button onClick={handleRequestSubmit}>
              {editingSubject ? 'Tinjau Perubahan' : 'Tinjau & Simpan'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formBannerError && (
            <Alert variant="danger" title="Validasi Mata Pelajaran">
              {formBannerError}
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Kode Mata Pelajaran"
              required
              value={draft.code}
              onChange={(e) => updateDraftField('code', e.target.value)}
              placeholder="Contoh: SBDP"
              error={errors.code}
            />
            <Input
              label="Nama Mata Pelajaran"
              required
              value={draft.name}
              onChange={(e) => updateDraftField('name', e.target.value)}
              placeholder="Contoh: Seni Rupa dan Prakarya"
              error={errors.name}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Kelompok Mata Pelajaran"
              required
              value={draft.subjectGroup}
              onChange={(e) =>
                updateDraftField('subjectGroup', e.target.value as SubjectGroup)
              }
              error={errors.subjectGroup}
              options={SUBJECT_GROUP_OPTIONS}
            />
            <Input
              label="Alokasi JP Default"
              type="number"
              required
              min={1}
              max={20}
              value={String(draft.defaultJpAllocation)}
              onChange={(e) =>
                updateDraftField('defaultJpAllocation', Number(e.target.value))
              }
              error={errors.defaultJpAllocation}
              helperText="Rentang 1–20 JP/minggu."
            />
            <Select
              label="Status Wajib / Pilihan"
              required
              value={draft.requirement}
              onChange={(e) =>
                updateDraftField(
                  'requirement',
                  e.target.value as SubjectRequirement
                )
              }
              error={errors.requirement}
              options={[
                { value: 'WAJIB', label: 'Wajib' },
                { value: 'PILIHAN', label: 'Pilihan' },
              ]}
            />
          </div>

          <Textarea
            label="Deskripsi Mata Pelajaran"
            required
            rows={3}
            value={draft.description}
            onChange={(e) => updateDraftField('description', e.target.value)}
            placeholder="Jelaskan ruang lingkup pembelajaran mata pelajaran..."
            error={errors.description}
          />
        </div>
      </Modal>

      {/* Confirm Diff Modal */}
      <Modal
        open={Boolean(confirmDiffs)}
        onClose={() => setConfirmDiffs(null)}
        size="lg"
        title={
          editingSubject
            ? 'Konfirmasi Perubahan Mata Pelajaran'
            : 'Konfirmasi Penambahan Mata Pelajaran'
        }
        description="Periksa ringkasan perubahan sebelum menyimpan dan mencatat audit."
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDiffs(null)}>
              Kembali ke Formulir
            </Button>
            <Button onClick={handleConfirmSave}>
              Ya, Simpan Mata Pelajaran
            </Button>
          </>
        }
      >
        {confirmDiffs && (
          <div className="rounded-md border border-slate-200 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="px-3 py-2">Atribut</th>
                  <th className="px-3 py-2">Data Sebelum</th>
                  <th className="px-3 py-2">Data Sesudah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {confirmDiffs.map((diff) => (
                  <tr key={diff.field}>
                    <td className="px-3 py-2 font-medium text-slate-800 whitespace-nowrap">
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

      {/* Confirm Archive / Restore Subject */}
      <Modal
        open={Boolean(pendingArchiveTarget)}
        onClose={() => setPendingArchiveTarget(null)}
        title={
          pendingArchiveTarget?.archived
            ? 'Konfirmasi Pemulihan Mata Pelajaran'
            : 'Konfirmasi Pengarsipan Mata Pelajaran'
        }
        description="Perubahan status arsip mata pelajaran akan dicatat pada Audit Perubahan."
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
                ? 'Ya, Pulihkan Mapel'
                : 'Ya, Arsipkan Mapel'}
            </Button>
          </>
        }
      >
        {pendingArchiveTarget && (
          <p className="text-sm text-slate-700 leading-relaxed">
            {pendingArchiveTarget.archived ? (
              <>
                Pulihkan mata pelajaran{' '}
                <strong>
                  {pendingArchiveTarget.code} — {pendingArchiveTarget.name}
                </strong>{' '}
                kembali ke daftar mata pelajaran aktif?
              </>
            ) : (
              <>
                Arsipkan mata pelajaran{' '}
                <strong>
                  {pendingArchiveTarget.code} — {pendingArchiveTarget.name}
                </strong>
                ? Mata pelajaran yang diarsipkan tidak dapat dipilih untuk
                pemetaan baru hingga dipulihkan, namun pemetaan historis tetap
                terjaga.
              </>
            )}
          </p>
        )}
      </Modal>
    </div>
  );
}
