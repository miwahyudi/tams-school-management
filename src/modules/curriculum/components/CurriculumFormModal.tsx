import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import {
  Alert,
  Button,
  Input,
  Modal,
  Select,
  Textarea,
} from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import { curriculumService } from '../../../services/curriculum/curriculumService';
import { hasValidationErrors } from '../../../services/curriculum/curriculumValidation';
import type { AuditActor } from '../../../services/institution/institutionService';
import type {
  CurriculumEntity,
  CurriculumFormInput,
  CurriculumStatus,
  CurriculumValidationErrors,
} from '../../../types/curriculum';
import type { InstitutionLevel } from '../../../types/domain';
import type {
  AcademicYearRecord,
  FieldChangeDiff,
} from '../../../types/institution';

export interface CurriculumFormModalProps {
  open: boolean;
  editingCurriculum: CurriculumEntity | null;
  lockedLevel: InstitutionLevel;
  academicYears: AcademicYearRecord[];
  activeAcademicYear: string;
  actor: AuditActor;
  onClose: () => void;
}

function buildInitialDraft(
  editing: CurriculumEntity | null,
  lockedLevel: InstitutionLevel,
  activeAcademicYear: string
): CurriculumFormInput {
  if (editing) {
    return {
      code: editing.code,
      name: editing.name,
      educationLevel: lockedLevel,
      effectiveYear: editing.effectiveYear,
      effectiveStartDate: editing.effectiveStartDate,
      effectiveEndDate: editing.effectiveEndDate,
      status: editing.status,
      description: editing.description,
    };
  }
  return {
    code: '',
    name: '',
    educationLevel: lockedLevel,
    effectiveYear: activeAcademicYear || '2026/2027',
    effectiveStartDate: '2026-07-13',
    effectiveEndDate: '',
    status: 'AKTIF',
    description: '',
  };
}

export function CurriculumFormModal({
  open,
  editingCurriculum,
  lockedLevel,
  academicYears,
  activeAcademicYear,
  actor,
  onClose,
}: CurriculumFormModalProps) {
  const { addToast } = useToast();
  const [draft, setDraft] = useState<CurriculumFormInput>(() =>
    buildInitialDraft(editingCurriculum, lockedLevel, activeAcademicYear)
  );
  const [errors, setErrors] = useState<CurriculumValidationErrors>({});
  const [formBannerError, setFormBannerError] = useState<string | null>(null);
  const [confirmDiffs, setConfirmDiffs] = useState<FieldChangeDiff[] | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    setDraft(
      buildInitialDraft(editingCurriculum, lockedLevel, activeAcademicYear)
    );
    setErrors({});
    setFormBannerError(null);
    setConfirmDiffs(null);
  }, [open, editingCurriculum, lockedLevel, activeAcademicYear]);

  const updateField = <K extends keyof CurriculumFormInput>(
    field: K,
    value: CurriculumFormInput[K]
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
    const draftWithLockedLevel: CurriculumFormInput = {
      ...draft,
      educationLevel: lockedLevel,
    };
    const validationErrors = curriculumService.validateCurriculumDraft(
      draftWithLockedLevel,
      editingCurriculum?.id
    );
    if (hasValidationErrors(validationErrors)) {
      setErrors(validationErrors);
      setFormBannerError(
        'Masih terdapat kolom identitas kurikulum yang belum valid. Periksa tanda peringatan di bawah ini.'
      );
      return;
    }

    const diffs = editingCurriculum
      ? curriculumService.previewUpdateCurriculumDiffs(
          editingCurriculum.id,
          draftWithLockedLevel
        )
      : curriculumService.previewCreateCurriculumDiffs(draftWithLockedLevel);

    if (editingCurriculum && diffs.length === 0) {
      setFormBannerError(
        'Belum ada perubahan data kurikulum dibandingkan data yang tersimpan.'
      );
      return;
    }

    setConfirmDiffs(diffs);
  };

  const handleConfirmSave = () => {
    const payload: CurriculumFormInput = {
      ...draft,
      educationLevel: lockedLevel,
    };
    const result = editingCurriculum
      ? curriculumService.updateCurriculum(
          editingCurriculum.id,
          payload,
          actor
        )
      : curriculumService.createCurriculum(payload, actor);

    if (!result.ok) {
      if (result.errors) setErrors(result.errors);
      setFormBannerError(result.message ?? 'Gagal menyimpan data kurikulum.');
      setConfirmDiffs(null);
      return;
    }

    addToast({
      variant: 'success',
      title: editingCurriculum
        ? 'Kurikulum diperbarui'
        : 'Kurikulum baru ditambahkan',
      description: result.message,
    });
    setConfirmDiffs(null);
    onClose();
  };

  const effectiveYearSuggestions = Array.from(
    new Set([
      ...academicYears.map((ay) => ay.year),
      activeAcademicYear,
      draft.effectiveYear,
    ])
  ).filter(Boolean);

  return (
    <>
      <Modal
        open={open && !confirmDiffs}
        onClose={onClose}
        size="lg"
        title={
          editingCurriculum
            ? `Ubah Kurikulum — ${editingCurriculum.code}`
            : 'Tambah Kurikulum Baru'
        }
        description="Jenjang pendidikan terkunci otomatis mengikuti konfigurasi instalasi lembaga."
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button onClick={handleRequestSubmit}>
              {editingCurriculum ? 'Tinjau Perubahan' : 'Tinjau & Simpan'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formBannerError && (
            <Alert variant="danger" title="Validasi Formulir">
              {formBannerError}
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Kode Kurikulum"
              required
              value={draft.code}
              onChange={(e) => updateField('code', e.target.value)}
              placeholder="Contoh: KM-2026-SD"
              error={errors.code}
              helperText="Unik di seluruh kurikulum aktif dan arsip (huruf kapital, angka, tanda hubung)."
            />
            <Input
              label="Nama Kurikulum"
              required
              value={draft.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Contoh: Kurikulum Merdeka Revisi 2026"
              error={errors.name}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Input
                label="Jenjang Pendidikan"
                value={lockedLevel}
                disabled
                readOnly
                error={errors.educationLevel}
                helperText="Terkunci sesuai konfigurasi instalasi Manajemen Lembaga dan tidak dapat diubah."
              />
              <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A8A]">
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>Dikunci oleh konfigurasi instalasi ({lockedLevel})</span>
              </div>
            </div>

            <Select
              label="Tahun Berlaku"
              required
              value={draft.effectiveYear}
              onChange={(e) => updateField('effectiveYear', e.target.value)}
              error={errors.effectiveYear}
              options={effectiveYearSuggestions.map((yr) => ({
                value: yr,
                label: `TA ${yr}`,
              }))}
              helperText="Mengacu pada daftar tahun ajaran pada Manajemen Lembaga."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Tanggal Mulai Berlaku"
              type="date"
              required
              value={draft.effectiveStartDate}
              onChange={(e) =>
                updateField('effectiveStartDate', e.target.value)
              }
              error={errors.effectiveStartDate}
            />
            <Input
              label="Tanggal Akhir Berlaku"
              type="date"
              value={draft.effectiveEndDate}
              onChange={(e) => updateField('effectiveEndDate', e.target.value)}
              error={errors.effectiveEndDate}
              helperText="Opsional. Kosongkan jika masih berlaku."
            />
            <Select
              label="Status Kurikulum"
              required
              value={draft.status}
              onChange={(e) =>
                updateField('status', e.target.value as CurriculumStatus)
              }
              error={errors.status}
              options={[
                { value: 'AKTIF', label: 'Aktif' },
                { value: 'NONAKTIF', label: 'Nonaktif' },
              ]}
            />
          </div>

          <Textarea
            label="Deskripsi Kurikulum"
            required
            rows={3}
            value={draft.description}
            onChange={(e) => updateField('description', e.target.value)}
            placeholder="Jelaskan dasar penetapan, ruang lingkup penerapan, dan catatan penting kurikulum..."
            error={errors.description}
          />
        </div>
      </Modal>

      <Modal
        open={Boolean(confirmDiffs)}
        onClose={() => setConfirmDiffs(null)}
        size="lg"
        title={
          editingCurriculum
            ? 'Konfirmasi Perubahan Kurikulum'
            : 'Konfirmasi Penambahan Kurikulum'
        }
        description="Periksa ringkasan data sebelum dan sesudah sebelum menyimpan ke repositori kurikulum dan mencatat audit."
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDiffs(null)}>
              Kembali ke Formulir
            </Button>
            <Button onClick={handleConfirmSave}>Ya, Simpan Kurikulum</Button>
          </>
        }
      >
        {confirmDiffs && (
          <div className="space-y-3">
            <Alert variant="info" title="Pencatatan Audit Otomatis">
              Perubahan akan dicatat atas nama <strong>{actor.name}</strong> (
              {actor.roleLabel}) lengkap dengan data sebelum dan sesudah.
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
