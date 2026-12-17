import { useState } from 'react';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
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
  formatCurriculumStatusLabel,
  formatSubjectGroupLabel,
  formatSubjectRequirementLabel,
  getDefaultPhaseForGradeLevel,
  getPhasesForInstitutionLevel,
  hasValidationErrors,
} from '../../../services/curriculum/curriculumValidation';
import type { AuditActor } from '../../../services/institution/institutionService';
import { getGradeLevelsForInstitutionLevel } from '../../../services/learningGroup/learningGroupValidation';
import type {
  CurriculumEntity,
  CurriculumStructureFormInput,
  ResolvedCurriculumStructure,
  StructureValidationErrors,
  SubjectEntity,
  SubjectGroup,
  SubjectRequirement,
} from '../../../types/curriculum';
import type { InstitutionLevel } from '../../../types/domain';
import type { FieldChangeDiff } from '../../../types/institution';
import type { ColumnDef, DataViewMode } from '../../../types/ui';
import { formatNumberID } from '../../../utils/format';

export interface CurriculumStructureSectionProps {
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  structures: ResolvedCurriculumStructure[];
  selectedCurriculumId: string;
  onSelectCurriculumId: (curriculumId: string) => void;
  lockedLevel: InstitutionLevel;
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

export function CurriculumStructureSection({
  curriculums,
  subjects,
  structures,
  selectedCurriculumId,
  onSelectCurriculumId,
  lockedLevel,
  actor,
  viewMode,
  onRetry,
}: CurriculumStructureSectionProps) {
  const { addToast } = useToast();
  const [search, setSearch] = useState('');
  const [phaseFilter, setPhaseFilter] = useState('ALL');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [requirementFilter, setRequirementFilter] = useState('ALL');
  const [mulokFilter, setMulokFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] =
    useState<ResolvedCurriculumStructure | null>(null);
  const [draft, setDraft] = useState<CurriculumStructureFormInput | null>(null);
  const [errors, setErrors] = useState<StructureValidationErrors>({});
  const [formBannerError, setFormBannerError] = useState<string | null>(null);
  const [confirmDiffs, setConfirmDiffs] = useState<FieldChangeDiff[] | null>(
    null
  );
  const [pendingDelete, setPendingDelete] =
    useState<ResolvedCurriculumStructure | null>(null);

  const selectedCurriculum =
    curriculums.find((c) => c.id === selectedCurriculumId) ??
    curriculums[0] ??
    null;
  const isReadOnly = Boolean(selectedCurriculum?.archived);

  const validPhases = getPhasesForInstitutionLevel(lockedLevel);
  const validGrades = getGradeLevelsForInstitutionLevel(lockedLevel);
  const activeSubjects = subjects.filter((s) => !s.archived);

  const scopedStructures = structures.filter(
    (st) => st.curriculumId === selectedCurriculum?.id
  );

  const query = search.trim().toLowerCase();
  const filtered = scopedStructures.filter((st) => {
    if (phaseFilter !== 'ALL' && st.phase !== phaseFilter) return false;
    if (gradeFilter !== 'ALL' && st.gradeLevel !== gradeFilter) return false;
    if (groupFilter !== 'ALL' && st.subjectGroup !== groupFilter) return false;
    if (requirementFilter !== 'ALL' && st.requirement !== requirementFilter) {
      return false;
    }
    if (mulokFilter === 'YES' && !st.isLocalContent) return false;
    if (mulokFilter === 'NO' && st.isLocalContent) return false;
    if (!query) return true;
    return (
      st.subjectCode.toLowerCase().includes(query) ||
      st.subjectName.toLowerCase().includes(query) ||
      st.gradeLevel.toLowerCase().includes(query) ||
      st.phase.toLowerCase().includes(query) ||
      st.notes.toLowerCase().includes(query)
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    const phaseCmp = a.phase.localeCompare(b.phase, 'id');
    if (phaseCmp !== 0) return phaseCmp;
    const gradeCmp = a.gradeLevel.localeCompare(b.gradeLevel, 'id');
    if (gradeCmp !== 0) return gradeCmp;
    return a.subjectName.localeCompare(b.subjectName, 'id');
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = sorted.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const totalFilteredJp = sorted.reduce((sum, st) => sum + st.jpAllocation, 0);

  const openCreateModal = () => {
    if (!selectedCurriculum || selectedCurriculum.archived) return;
    const defaultGrade = validGrades[0] ?? 'Kelas I';
    const defaultPhase = getDefaultPhaseForGradeLevel(
      lockedLevel,
      defaultGrade
    );
    const firstSubject = activeSubjects[0];
    setEditingEntry(null);
    setDraft({
      curriculumId: selectedCurriculum.id,
      phase: defaultPhase,
      gradeLevel: defaultGrade,
      subjectId: firstSubject?.id ?? '',
      subjectGroup: firstSubject?.subjectGroup ?? 'UMUM',
      jpAllocation: firstSubject?.defaultJpAllocation ?? 2,
      isLocalContent: firstSubject?.subjectGroup === 'MUATAN_LOKAL',
      requirement: firstSubject?.requirement ?? 'WAJIB',
      notes: '',
    });
    setErrors({});
    setFormBannerError(null);
    setConfirmDiffs(null);
    setFormOpen(true);
  };

  const openEditModal = (entry: ResolvedCurriculumStructure) => {
    if (isReadOnly) return;
    setEditingEntry(entry);
    setDraft({
      curriculumId: entry.curriculumId,
      phase: entry.phase,
      gradeLevel: entry.gradeLevel,
      subjectId: entry.subjectId,
      subjectGroup: entry.subjectGroup,
      jpAllocation: entry.jpAllocation,
      isLocalContent: entry.isLocalContent,
      requirement: entry.requirement,
      notes: entry.notes,
    });
    setErrors({});
    setFormBannerError(null);
    setConfirmDiffs(null);
    setFormOpen(true);
  };

  const updateDraftField = <K extends keyof CurriculumStructureFormInput>(
    field: K,
    value: CurriculumStructureFormInput[K]
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [field]: value };
      if (field === 'gradeLevel') {
        next.phase = getDefaultPhaseForGradeLevel(lockedLevel, String(value));
      }
      if (field === 'subjectId' && !editingEntry) {
        const picked = subjects.find((s) => s.id === value);
        if (picked) {
          next.subjectGroup = picked.subjectGroup;
          next.jpAllocation = picked.defaultJpAllocation;
          next.requirement = picked.requirement;
          next.isLocalContent = picked.subjectGroup === 'MUATAN_LOKAL';
        }
      }
      return next;
    });
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      if (field === 'gradeLevel') delete next.phase;
      return next;
    });
    setFormBannerError(null);
  };

  const handleRequestSubmit = () => {
    if (!draft) return;
    const validationErrors = curriculumService.validateStructureDraft(
      draft,
      editingEntry?.id
    );
    if (hasValidationErrors(validationErrors)) {
      setErrors(validationErrors);
      setFormBannerError(
        'Periksa kesesuaian fase, tingkat/kelas, alokasi JP (1–20), dan pastikan tidak ada duplikasi mata pelajaran pada tingkat yang sama.'
      );
      return;
    }

    if (editingEntry) {
      const diffs = curriculumService.previewUpdateStructureDiffs(
        editingEntry.id,
        draft
      );
      if (diffs.length === 0) {
        setFormBannerError(
          'Belum ada perubahan struktur kurikulum dibandingkan data yang tersimpan.'
        );
        return;
      }
      setConfirmDiffs(diffs);
    } else {
      const subjectObj = subjects.find((s) => s.id === draft.subjectId);
      setConfirmDiffs([
        {
          field: 'phase',
          label: 'Fase & Tingkat',
          before: '—',
          after: `${draft.phase} · ${draft.gradeLevel}`,
        },
        {
          field: 'subjectId',
          label: 'Mata Pelajaran',
          before: '—',
          after: subjectObj
            ? `${subjectObj.code} — ${subjectObj.name}`
            : draft.subjectId,
        },
        {
          field: 'subjectGroup',
          label: 'Kelompok & Status',
          before: '—',
          after: `${formatSubjectGroupLabel(draft.subjectGroup)} · ${formatSubjectRequirementLabel(draft.requirement)}${draft.isLocalContent ? ' · Muatan Lokal' : ''}`,
        },
        {
          field: 'jpAllocation',
          label: 'Alokasi Waktu (JP)',
          before: '—',
          after: `${draft.jpAllocation} JP/minggu`,
        },
      ]);
    }
  };

  const handleConfirmSave = () => {
    if (!draft) return;
    const result = editingEntry
      ? curriculumService.updateStructureEntry(editingEntry.id, draft, actor)
      : curriculumService.addStructureEntry(draft, actor);

    if (!result.ok) {
      if (result.errors) setErrors(result.errors);
      setFormBannerError(result.message ?? 'Gagal menyimpan pemetaan struktur.');
      setConfirmDiffs(null);
      return;
    }

    addToast({
      variant: 'success',
      title: editingEntry
        ? 'Struktur kurikulum diperbarui'
        : 'Pemetaan struktur ditambahkan',
      description: result.message,
    });
    setConfirmDiffs(null);
    setFormOpen(false);
    setEditingEntry(null);
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    const result = curriculumService.deleteStructureEntry(
      pendingDelete.id,
      actor
    );
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Pemetaan struktur dihapus',
        description: result.message,
      });
    } else {
      addToast({
        variant: 'warning',
        title: 'Gagal menghapus pemetaan',
        description: result.message,
      });
    }
    setPendingDelete(null);
  };

  const columns: ColumnDef<ResolvedCurriculumStructure>[] = [
    {
      key: 'phaseGrade',
      header: 'Fase & Tingkat',
      render: (row) => (
        <div className="whitespace-nowrap">
          <div className="flex items-center gap-1.5">
            <Badge variant="info">{row.phase}</Badge>
            <span className="font-semibold text-slate-900">
              {row.gradeLevel}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Mata Pelajaran & Kelompok',
      render: (row) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-slate-900">
              {row.subjectName}
            </span>
            <Badge variant="neutral">{row.subjectCode}</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
            {formatSubjectGroupLabel(row.subjectGroup)}
            {row.notes ? ` · ${row.notes}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'requirement',
      header: 'Status & Mulok',
      render: (row) => (
        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Badge variant={row.requirement === 'WAJIB' ? 'info' : 'warning'}>
            {formatSubjectRequirementLabel(row.requirement)}
          </Badge>
          {row.isLocalContent && <Badge variant="success">Muatan Lokal</Badge>}
        </div>
      ),
    },
    {
      key: 'jpAllocation',
      header: 'Alokasi Waktu',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-slate-900 whitespace-nowrap tabular-nums">
          {formatNumberID(row.jpAllocation)} JP/minggu
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (row) =>
        isReadOnly ? (
          <Badge variant="neutral">
            <Lock className="w-3 h-3 mr-1" aria-hidden="true" />
            Historis
          </Badge>
        ) : (
          <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              onClick={() => openEditModal(row)}
              leftIcon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Ubah
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="px-2 text-rose-700 hover:text-rose-800 hover:bg-rose-50"
              onClick={() => setPendingDelete(row)}
              leftIcon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Hapus
            </Button>
          </div>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <Card
        title="Struktur & Pemetaan Kurikulum"
        description="Hubungkan kurikulum dengan fase, tingkat/kelas, mata pelajaran, kelompok mapel, muatan lokal, dan alokasi JP per minggu."
        action={
          !isReadOnly && selectedCurriculum ? (
            <Button
              size="sm"
              onClick={openCreateModal}
              leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
            >
              Tambah Pemetaan
            </Button>
          ) : (
            <Badge variant="neutral">
              <Lock className="w-3 h-3 mr-1" aria-hidden="true" />
              Mode Baca-Saja (Arsip)
            </Badge>
          )
        }
        noPadding
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/50 space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-5">
              <Select
                label="Kurikulum Rujukan (Aktif & Historis)"
                aria-label="Pilih kurikulum untuk struktur dan pemetaan"
                value={selectedCurriculum?.id ?? ''}
                onChange={(e) => {
                  onSelectCurriculumId(e.target.value);
                  setPage(1);
                }}
                options={curriculums.map((c) => ({
                  value: c.id,
                  label: `${c.code} — ${c.name} (${c.archived ? 'Arsip Historis' : formatCurriculumStatusLabel(c.status)})`,
                }))}
              />
            </div>
            <div className="lg:col-span-4">
              <SearchInput
                value={search}
                onChange={(val) => {
                  setSearch(val);
                  setPage(1);
                }}
                placeholder="Cari mapel, tingkat, atau catatan..."
                ariaLabel="Cari struktur kurikulum"
              />
            </div>
            <div className="lg:col-span-3 flex items-center justify-end gap-2 text-xs text-slate-600 tabular-nums pb-2">
              <span>
                <strong>{formatNumberID(sorted.length)}</strong> pemetaan
              </span>
              <span>·</span>
              <span>
                <strong>{formatNumberID(totalFilteredJp)}</strong> JP/minggu
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <Select
              aria-label="Filter fase struktur"
              value={phaseFilter}
              onChange={(e) => {
                setPhaseFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Fase' },
                ...validPhases.map((p) => ({ value: p, label: p })),
              ]}
            />
            <Select
              aria-label="Filter tingkat kelas struktur"
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Tingkat' },
                ...validGrades.map((g) => ({ value: g, label: g })),
              ]}
            />
            <Select
              aria-label="Filter kelompok mapel struktur"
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
            <Select
              aria-label="Filter status wajib pilihan"
              value={requirementFilter}
              onChange={(e) => {
                setRequirementFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Wajib & Pilihan' },
                { value: 'WAJIB', label: 'Wajib' },
                { value: 'PILIHAN', label: 'Pilihan' },
              ]}
            />
            <Select
              aria-label="Filter muatan lokal"
              value={mulokFilter}
              onChange={(e) => {
                setMulokFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Semua Muatan' },
                { value: 'YES', label: 'Muatan Lokal Saja' },
                { value: 'NO', label: 'Non-Muatan Lokal' },
              ]}
            />
          </div>

          {isReadOnly && selectedCurriculum && (
            <Alert variant="warning" title="Struktur Kurikulum Historis">
              Kurikulum <strong>{selectedCurriculum.code}</strong> berstatus
              arsip. Struktur mata pelajaran tetap ditampilkan untuk referensi
              historis, namun penambahan, perubahan, dan penghapusan dikunci.
            </Alert>
          )}
        </div>

        <DataTable
          columns={columns}
          data={paginated}
          rowKey={(row) => row.id}
          viewMode={viewMode}
          onRetry={onRetry}
          emptyTitle="Belum ada pemetaan struktur yang sesuai"
          emptyDescription="Ubah filter pencarian atau tambahkan pemetaan mata pelajaran baru pada kurikulum aktif."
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

      {/* Add / Edit Structure Modal */}
      <Modal
        open={formOpen && !confirmDiffs && Boolean(draft)}
        onClose={() => {
          setFormOpen(false);
          setEditingEntry(null);
        }}
        size="lg"
        title={
          editingEntry
            ? `Ubah Struktur — ${editingEntry.subjectCode} (${editingEntry.gradeLevel})`
            : `Tambah Pemetaan Struktur — ${selectedCurriculum?.code ?? ''}`
        }
        description={`Pemetaan struktur untuk jenjang ${lockedLevel}. Fase diselaraskan otomatis dengan tingkat/kelas.`}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setFormOpen(false);
                setEditingEntry(null);
              }}
            >
              Batal
            </Button>
            <Button onClick={handleRequestSubmit}>
              {editingEntry ? 'Tinjau Perubahan' : 'Tinjau & Simpan'}
            </Button>
          </>
        }
      >
        {draft && (
          <div className="space-y-4">
            {formBannerError && (
              <Alert variant="danger" title="Validasi Pemetaan Struktur">
                {formBannerError}
              </Alert>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Tingkat / Kelas"
                required
                value={draft.gradeLevel}
                onChange={(e) => updateDraftField('gradeLevel', e.target.value)}
                error={errors.gradeLevel}
                options={validGrades.map((g) => ({ value: g, label: g }))}
              />
              <Select
                label="Fase"
                required
                value={draft.phase}
                onChange={(e) => updateDraftField('phase', e.target.value)}
                error={errors.phase}
                options={validPhases.map((p) => ({ value: p, label: p }))}
                helperText="Otomatis mengikuti tingkat/kelas jenjang instalasi."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Mata Pelajaran"
                required
                value={draft.subjectId}
                onChange={(e) => updateDraftField('subjectId', e.target.value)}
                error={errors.subjectId}
                options={activeSubjects.map((s) => ({
                  value: s.id,
                  label: `${s.code} — ${s.name}`,
                }))}
              />
              <Select
                label="Kelompok Mata Pelajaran"
                required
                value={draft.subjectGroup}
                onChange={(e) =>
                  updateDraftField(
                    'subjectGroup',
                    e.target.value as SubjectGroup
                  )
                }
                error={errors.subjectGroup}
                options={SUBJECT_GROUP_OPTIONS}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
              <Input
                label="Alokasi Waktu (JP)"
                type="number"
                required
                min={1}
                max={20}
                value={String(draft.jpAllocation)}
                onChange={(e) =>
                  updateDraftField('jpAllocation', Number(e.target.value))
                }
                error={errors.jpAllocation}
                helperText="Rentang 1–20 JP per minggu."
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
              <div className="pt-6">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={draft.isLocalContent}
                    onChange={(e) =>
                      updateDraftField('isLocalContent', e.target.checked)
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#1E3A8A] focus:ring-[#1E3A8A]"
                  />
                  <span>Tandai sebagai Muatan Lokal</span>
                </label>
              </div>
            </div>

            <Textarea
              label="Catatan Struktur"
              rows={2}
              value={draft.notes}
              onChange={(e) => updateDraftField('notes', e.target.value)}
              placeholder="Opsional. Contoh: Termasuk 1 JP proyek kontekstual."
            />
          </div>
        )}
      </Modal>

      {/* Confirm Diff Modal */}
      <Modal
        open={Boolean(confirmDiffs)}
        onClose={() => setConfirmDiffs(null)}
        size="lg"
        title={
          editingEntry
            ? 'Konfirmasi Perubahan Struktur Kurikulum'
            : 'Konfirmasi Penambahan Pemetaan Struktur'
        }
        description="Perubahan struktur atau alokasi JP akan dicatat otomatis pada Audit Perubahan."
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDiffs(null)}>
              Kembali ke Formulir
            </Button>
            <Button onClick={handleConfirmSave}>Ya, Simpan Struktur</Button>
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

      {/* Delete Structure Confirmation Modal */}
      <Modal
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="Konfirmasi Penghapusan Pemetaan Struktur"
        description="Penghapusan pemetaan mata pelajaran dari struktur kurikulum akan dicatat di Audit Perubahan."
        footer={
          <>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleConfirmDelete}>
              Ya, Hapus Pemetaan
            </Button>
          </>
        }
      >
        {pendingDelete && (
          <p className="text-sm text-slate-700 leading-relaxed">
            Hapus pemetaan{' '}
            <strong>
              {pendingDelete.subjectCode} — {pendingDelete.subjectName}
            </strong>{' '}
            pada <strong>{pendingDelete.gradeLevel}</strong> (
            {pendingDelete.phase}) dari kurikulum{' '}
            <strong>{pendingDelete.curriculumCode}</strong>? Data master mata
            pelajaran tidak ikut terhapus.
          </p>
        )}
      </Modal>
    </div>
  );
}
