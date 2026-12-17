import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Input,
  Modal,
  Select,
  Textarea,
} from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import { cpService } from '../../../services/cp/cpService';
import {
  hasCpValidationErrors,
  suggestNextCpVersion,
} from '../../../services/cp/cpValidation';
import type { AuditActor } from '../../../services/institution/institutionService';
import type {
  CpFormInput,
  CpStatus,
  CpValidationErrors,
  ResolvedCpEntity,
} from '../../../types/cp';
import type { CurriculumEntity, SubjectEntity } from '../../../types/curriculum';
import type { FieldChangeDiff } from '../../../types/institution';

export type CpFormMode = 'create' | 'edit' | 'new-version';

export interface CpFormModalProps {
  open: boolean;
  mode: CpFormMode;
  targetCp: ResolvedCpEntity | null;
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  phases: string[];
  defaultCurriculumId: string;
  actor: AuditActor;
  onClose: () => void;
}

function buildInitialDraft(
  mode: CpFormMode,
  targetCp: ResolvedCpEntity | null,
  defaultCurriculumId: string,
  subjects: SubjectEntity[],
  phases: string[]
): CpFormInput {
  if (targetCp && (mode === 'edit' || mode === 'new-version')) {
    return {
      code: targetCp.code,
      curriculumId: targetCp.curriculumId,
      subjectId: targetCp.subjectId,
      phase: targetCp.phase,
      element: targetCp.element,
      description: targetCp.description,
      version:
        mode === 'new-version'
          ? suggestNextCpVersion(targetCp.version)
          : targetCp.version,
      status: mode === 'new-version' ? 'AKTIF' : targetCp.status,
      notes: targetCp.notes,
    };
  }

  const firstActiveSubject = subjects.find((s) => !s.archived) ?? subjects[0];
  const allowed = cpService.getAllowedPhases(
    defaultCurriculumId,
    firstActiveSubject?.id ?? ''
  );

  return {
    code: '',
    curriculumId: defaultCurriculumId,
    subjectId: firstActiveSubject?.id ?? '',
    phase: allowed.phases[0] ?? phases[0] ?? 'Fase A',
    element: '',
    description: '',
    version: 'v1.0',
    status: 'AKTIF',
    notes: '',
  };
}

export function CpFormModal({
  open,
  mode,
  targetCp,
  curriculums,
  subjects,
  phases,
  defaultCurriculumId,
  actor,
  onClose,
}: CpFormModalProps) {
  const { addToast } = useToast();
  const [draft, setDraft] = useState<CpFormInput>(() =>
    buildInitialDraft(mode, targetCp, defaultCurriculumId, subjects, phases)
  );
  const [versionChangeNote, setVersionChangeNote] = useState('');
  const [errors, setErrors] = useState<CpValidationErrors>({});
  const [formBannerError, setFormBannerError] = useState<string | null>(null);
  const [confirmDiffs, setConfirmDiffs] = useState<FieldChangeDiff[] | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    setDraft(
      buildInitialDraft(mode, targetCp, defaultCurriculumId, subjects, phases)
    );
    setVersionChangeNote('');
    setErrors({});
    setFormBannerError(null);
    setConfirmDiffs(null);
  }, [open, mode, targetCp, defaultCurriculumId, subjects, phases]);

  const selectableCurriculums = curriculums.filter((c) => !c.archived);
  const selectableSubjects = subjects.filter(
    (s) => !s.archived || (targetCp && s.id === targetCp.subjectId)
  );
  const allowedPhasesInfo = cpService.getAllowedPhases(
    draft.curriculumId,
    draft.subjectId
  );

  const updateField = <K extends keyof CpFormInput>(
    field: K,
    value: CpFormInput[K]
  ) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      if (field === 'curriculumId' || field === 'subjectId') {
        delete next.phase;
      }
      return next;
    });
    setFormBannerError(null);
  };

  const handleRequestSubmit = () => {
    const editingId =
      mode === 'edit' || mode === 'new-version' ? targetCp?.id : undefined;

    if (mode === 'new-version' && targetCp) {
      if (
        draft.version.trim().toLowerCase() ===
        targetCp.version.trim().toLowerCase()
      ) {
        setErrors({
          version: `Versi baru harus berbeda dari versi saat ini (${targetCp.version}).`,
        });
        setFormBannerError(
          'Masukkan nomor versi baru (misalnya v2.0 atau v3.0) untuk menerbitkan revisi versi CP.'
        );
        return;
      }
    }

    const validationErrors = cpService.validateCpDraft(draft, editingId);
    if (hasCpValidationErrors(validationErrors)) {
      setErrors(validationErrors);
      setFormBannerError(
        'Masih terdapat kolom Capaian Pembelajaran yang belum valid. Periksa tanda peringatan di bawah ini.'
      );
      return;
    }

    const diffs =
      editingId && targetCp
        ? cpService.previewUpdateCpDiffs(targetCp.id, draft)
        : cpService.previewCreateCpDiffs(draft);

    if (editingId && diffs.length === 0) {
      setFormBannerError(
        'Belum ada perubahan data CP dibandingkan data yang tersimpan.'
      );
      return;
    }

    setConfirmDiffs(diffs);
  };

  const handleConfirmSave = () => {
    const result =
      (mode === 'edit' || mode === 'new-version') && targetCp
        ? cpService.updateCp(targetCp.id, draft, actor, versionChangeNote)
        : cpService.createCp(draft, actor);

    if (!result.ok) {
      if (result.errors) setErrors(result.errors);
      setFormBannerError(result.message ?? 'Gagal menyimpan data CP.');
      setConfirmDiffs(null);
      return;
    }

    addToast({
      variant: 'success',
      title:
        mode === 'new-version'
          ? 'Versi baru CP diterbitkan'
          : mode === 'edit'
            ? 'CP berhasil diperbarui'
            : 'CP baru ditambahkan',
      description: result.message,
    });
    setConfirmDiffs(null);
    onClose();
  };

  const modalTitle =
    mode === 'new-version' && targetCp
      ? `Terbitkan Versi Baru CP — ${targetCp.code}`
      : mode === 'edit' && targetCp
        ? `Ubah Capaian Pembelajaran — ${targetCp.code}`
        : 'Tambah Capaian Pembelajaran (CP)';

  const modalDescription =
    mode === 'new-version' && targetCp
      ? `Versi sebelumnya (${targetCp.version}) akan disimpan otomatis ke Riwayat Versi tanpa memutus ID relasi TP.`
      : 'Relasi kurikulum dan mata pelajaran disimpan berdasarkan ID stabil dari CurriculumService.';

  return (
    <>
      <Modal
        open={open && !confirmDiffs}
        onClose={onClose}
        size="lg"
        title={modalTitle}
        description={modalDescription}
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button onClick={handleRequestSubmit}>
              {mode === 'create' ? 'Tinjau & Simpan' : 'Tinjau Perubahan'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formBannerError && (
            <Alert variant="danger" title="Validasi Capaian Pembelajaran">
              {formBannerError}
            </Alert>
          )}

          {mode === 'new-version' && targetCp && (
            <Alert variant="info" title={`Penerbitan Versi Baru dari ${targetCp.version}`}>
              Snapshot versi <strong>{targetCp.version}</strong> akan diarsipkan
              di <strong>Riwayat Versi</strong> secara otomatis agar perubahan
              rumusan CP tetap tertelusur.
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Kode CP"
              required
              value={draft.code}
              onChange={(e) => updateField('code', e.target.value)}
              placeholder="Contoh: CP-MTK-B-03"
              error={errors.code}
              helperText="Unik per kurikulum & versi."
            />
            <Input
              label="Versi CP"
              required
              value={draft.version}
              onChange={(e) => updateField('version', e.target.value)}
              placeholder="Contoh: v1.0 atau v2.0"
              error={errors.version}
              helperText="Format: v1.0, v2.0, dst."
            />
            <Select
              label="Status CP"
              required
              value={draft.status}
              onChange={(e) => updateField('status', e.target.value as CpStatus)}
              error={errors.status}
              options={[
                { value: 'AKTIF', label: 'Aktif' },
                { value: 'REVISI', label: 'Revisi' },
                { value: 'NONAKTIF', label: 'Nonaktif' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Kurikulum"
              required
              value={draft.curriculumId}
              onChange={(e) => updateField('curriculumId', e.target.value)}
              error={errors.curriculumId}
              options={selectableCurriculums.map((c) => ({
                value: c.id,
                label: `${c.code} — ${c.name}`,
              }))}
              helperText="Bersumber langsung dari CurriculumService."
            />
            <Select
              label="Mata Pelajaran"
              required
              value={draft.subjectId}
              onChange={(e) => updateField('subjectId', e.target.value)}
              error={errors.subjectId}
              options={selectableSubjects.map((s) => ({
                value: s.id,
                label: `${s.code} — ${s.name}`,
              }))}
              helperText="Disimpan berdasarkan ID stabil mata pelajaran."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Fase"
              required
              value={draft.phase}
              onChange={(e) => updateField('phase', e.target.value)}
              error={errors.phase}
              options={phases.map((p) => ({ value: p, label: p }))}
              helperText={`Fase struktur tersedia: ${allowedPhasesInfo.phases.join(', ')}.`}
            />
            <Input
              label="Elemen"
              required
              value={draft.element}
              onChange={(e) => updateField('element', e.target.value)}
              placeholder="Contoh: Bilangan, Menyimak, Pemahaman IPAS"
              error={errors.element}
            />
          </div>

          <Textarea
            label="Deskripsi Capaian Pembelajaran"
            required
            rows={4}
            value={draft.description}
            onChange={(e) => updateField('description', e.target.value)}
            placeholder="Tuliskan rumusan kompetensi Capaian Pembelajaran secara utuh dan operasional..."
            error={errors.description}
          />

          <Textarea
            label="Keterangan"
            rows={2}
            value={draft.notes}
            onChange={(e) => updateField('notes', e.target.value)}
            placeholder="Opsional. Contoh: Rujukan keputusan BSKAP atau catatan penerapan kelas."
          />

          {mode === 'new-version' && (
            <Input
              label="Ringkasan Alasan Perubahan Versi"
              value={versionChangeNote}
              onChange={(e) => setVersionChangeNote(e.target.value)}
              placeholder="Contoh: Penyesuaian kompetensi numerasi sesuai revisi BSKAP 2026"
            />
          )}
        </div>
      </Modal>

      <Modal
        open={Boolean(confirmDiffs)}
        onClose={() => setConfirmDiffs(null)}
        size="lg"
        title={
          mode === 'create'
            ? 'Konfirmasi Penambahan CP'
            : mode === 'new-version'
              ? 'Konfirmasi Penerbitan Versi Baru CP'
              : 'Konfirmasi Perubahan CP'
        }
        description="Periksa ringkasan Data Sebelum dan Data Sesudah sebelum menyimpan dan mencatat audit."
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDiffs(null)}>
              Kembali ke Formulir
            </Button>
            <Button onClick={handleConfirmSave}>Ya, Simpan CP</Button>
          </>
        }
      >
        {confirmDiffs && (
          <div className="space-y-3">
            <Alert variant="info" title="Pencatatan Audit Otomatis">
              Perubahan akan dicatat atas nama <strong>{actor.name}</strong> (
              {actor.roleLabel}) lengkap dengan perbandingan sebelum dan
              sesudah.
            </Alert>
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
                      <td className="px-3 py-2 text-slate-500">
                        {diff.before}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {diff.after}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
