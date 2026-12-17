import { useState } from 'react';
import { Alert, Badge, Button, Input, Modal, Select, Textarea } from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import { cpService } from '../../../services/cp/cpService';
import type { AuditActor } from '../../../services/institution/institutionService';
import { tpService } from '../../../services/tp/tpService';
import type { CpReferenceItem } from '../../../types/cp';
import type { FieldChangeDiff } from '../../../types/institution';
import type {
  BloomLevel,
  ComplexityLevel,
  SoloLevel,
} from '../../../types/pedagogicalKb';
import type {
  ResolvedTpEntity,
  TpFormInput,
  TpLifecycleStatus,
  TpValidationErrors,
} from '../../../types/tp';

export interface TpFormModalProps {
  open: boolean;
  editingTp: ResolvedTpEntity | null;
  actor: AuditActor;
  onClose: () => void;
}

function buildInitialInput(
  editingTp: ResolvedTpEntity | null,
  cpCatalog: CpReferenceItem[]
): TpFormInput {
  if (editingTp) {
    return {
      code: editingTp.code,
      title: editingTp.title,
      formulation: editingTp.formulation,
      targetCompetency: editingTp.targetCompetency,
      materialScope: editingTp.materialScope,
      achievementIndicator: editingTp.achievementIndicator,
      complexity: editingTp.complexity,
      bloomLevel: editingTp.bloomLevel,
      soloLevel: editingTp.soloLevel,
      suggestedOrder: editingTp.suggestedOrder,
      cpId: editingTp.cpId,
      cpVersion: editingTp.cpVersion,
      curriculumId: editingTp.curriculumId,
      subjectId: editingTp.subjectId,
      phase: editingTp.phase,
      element: editingTp.element,
      source: editingTp.source,
      status: editingTp.status,
      notes: editingTp.notes,
      unidentifiedParts: editingTp.unidentifiedParts,
    };
  }

  const firstCp = cpCatalog[0];
  return {
    code: firstCp ? `${firstCp.code.replace(/^CP-/i, 'TP-')}.1` : 'TP-BARU-01.1',
    title: '',
    formulation: '',
    targetCompetency: '',
    materialScope: '',
    achievementIndicator: '',
    complexity: 'DASAR',
    bloomLevel: 'C2',
    soloLevel: 'UNISTRUCTURAL',
    suggestedOrder: 1,
    cpId: firstCp?.cpId ?? '',
    cpVersion: firstCp?.version ?? 'v1.0',
    curriculumId: firstCp?.curriculumId ?? '',
    subjectId: firstCp?.subjectId ?? '',
    phase: firstCp?.phase ?? 'Fase B',
    element: firstCp?.element ?? '',
    source: 'MANUAL',
    status: 'REVISED',
    notes: '',
  };
}

export function TpFormModal({
  open,
  editingTp,
  actor,
  onClose,
}: TpFormModalProps) {
  const { addToast } = useToast();
  const cpCatalog = cpService
    .getCpReferenceCatalog({ includeArchived: false })
    .filter((c) => c.status === 'AKTIF');

  const [formKey, setFormKey] = useState<string>('');
  const [form, setForm] = useState<TpFormInput>(() =>
    buildInitialInput(editingTp, cpCatalog)
  );
  const [errors, setErrors] = useState<TpValidationErrors>({});
  const [pendingDiffs, setPendingDiffs] = useState<FieldChangeDiff[] | null>(
    null
  );

  const expectedKey = `${open ? '1' : '0'}:${editingTp?.id ?? 'new'}:${cpCatalog.length}`;
  if (open && formKey !== expectedKey) {
    setFormKey(expectedKey);
    setForm(buildInitialInput(editingTp, cpCatalog));
    setErrors({});
    setPendingDiffs(null);
  }

  const selectedCp = cpCatalog.find((c) => c.cpId === form.cpId) ?? null;

  const handleSelectCp = (cpId: string) => {
    const picked = cpCatalog.find((c) => c.cpId === cpId);
    if (!picked) {
      setForm((prev) => ({ ...prev, cpId }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      cpId: picked.cpId,
      cpVersion: picked.version,
      curriculumId: picked.curriculumId,
      subjectId: picked.subjectId,
      phase: picked.phase,
      element: picked.element,
      code: editingTp
        ? prev.code
        : `${picked.code.replace(/^CP-/i, 'TP-')}.${prev.suggestedOrder}`,
    }));
  };

  const handlePrepareSave = () => {
    const nextErrors = tpService.validateTpDraft(form, editingTp?.id);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      addToast({
        variant: 'warning',
        title: 'Validasi formulir TP gagal',
        description:
          'Lengkapi kode TP, rumusan, indikator ketercapaian, dan referensi CP yang valid.',
      });
      return;
    }

    const diffs = editingTp
      ? tpService.previewUpdateTpDiffs(editingTp.id, form)
      : tpService.previewCreateTpDiffs(form);

    if (editingTp && diffs.length === 0) {
      addToast({
        variant: 'info',
        title: 'Tidak ada perubahan',
        description: 'Belum ada kolom TP yang berubah untuk disimpan.',
      });
      return;
    }

    setPendingDiffs(diffs);
  };

  const handleConfirmSave = () => {
    const result = editingTp
      ? tpService.updateTp(editingTp.id, form, actor)
      : tpService.createTp(form, actor);

    if (!result.ok) {
      if (result.errors) setErrors(result.errors);
      addToast({
        variant: 'danger',
        title: 'Gagal menyimpan TP',
        description: result.message,
      });
      setPendingDiffs(null);
      return;
    }

    addToast({
      variant: 'success',
      title: editingTp ? 'TP berhasil diperbarui' : 'TP baru berhasil disimpan',
      description: result.message,
    });
    setPendingDiffs(null);
    onClose();
  };

  return (
    <>
      <Modal
        open={open && !pendingDiffs}
        onClose={onClose}
        size="xl"
        title={
          editingTp
            ? `Ubah Tujuan Pembelajaran · ${editingTp.code}`
            : 'Tambah Tujuan Pembelajaran (Manual)'
        }
        description="Rumuskan Tujuan Pembelajaran yang merujuk pada ID CP stabil dari Modul Capaian Pembelajaran."
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button onClick={handlePrepareSave}>
              Tinjau & Simpan Perubahan
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <Select
                label="Referensi Capaian Pembelajaran (CP)"
                required
                value={form.cpId}
                error={errors.cpId}
                onChange={(e) => handleSelectCp(e.target.value)}
                options={
                  cpCatalog.length > 0
                    ? cpCatalog.map((c) => ({
                        value: c.cpId,
                        label: `${c.code} · ${c.subjectName} (${c.phase} · ${c.element}) [${c.version}]`,
                      }))
                    : [{ value: '', label: 'Belum ada CP aktif tersedia' }]
                }
              />
            </div>
            <Input
              label="Kode TP"
              required
              value={form.code}
              error={errors.code}
              placeholder="TP-MTK-B-01.1"
              onChange={(e) =>
                setForm((prev) => ({ ...prev, code: e.target.value }))
              }
            />
          </div>

          {selectedCp && (
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="info">{selectedCp.curriculumCode}</Badge>
                <Badge variant="neutral">{selectedCp.subjectName}</Badge>
                <Badge variant="neutral">{selectedCp.phase}</Badge>
                <Badge variant="success">Kunci Versi CP: {form.cpVersion}</Badge>
              </div>
              <p className="text-slate-600 leading-relaxed line-clamp-2">
                {selectedCp.description}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-3">
              <Input
                label="Judul Singkat TP"
                required
                value={form.title}
                error={errors.title}
                placeholder="Misal: Membaca dan menulis bilangan cacah sampai 10.000"
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, title: e.target.value }))
                }
              />
            </div>
            <Input
              label="Urutan Disarankan"
              type="number"
              min={1}
              max={99}
              required
              value={String(form.suggestedOrder)}
              error={errors.suggestedOrder}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  suggestedOrder: Math.max(1, Number(e.target.value) || 1),
                }))
              }
            />
          </div>

          <Textarea
            label="Rumusan Tujuan Pembelajaran"
            required
            rows={3}
            value={form.formulation}
            error={errors.formulation}
            placeholder="Peserta didik mampu ..."
            onChange={(e) =>
              setForm((prev) => ({ ...prev, formulation: e.target.value }))
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              label="Kompetensi Target"
              required
              value={form.targetCompetency}
              error={errors.targetCompetency}
              placeholder="Misal: Memahami & Menjelaskan (C2 · KOGNITIF)"
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  targetCompetency: e.target.value,
                }))
              }
            />
            <Input
              label="Lingkup Materi"
              required
              value={form.materialScope}
              error={errors.materialScope}
              placeholder="Misal: Bilangan cacah sampai 10.000 dan nilai tempat"
              onChange={(e) =>
                setForm((prev) => ({ ...prev, materialScope: e.target.value }))
              }
            />
          </div>

          <Textarea
            label="Indikator Ketercapaian"
            required
            rows={2}
            value={form.achievementIndicator}
            error={errors.achievementIndicator}
            placeholder="Dapat menjelaskan kembali dan menyelesaikan contoh soal terkait..."
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                achievementIndicator: e.target.value,
              }))
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <Select
              label="Tingkat Kompleksitas"
              value={form.complexity}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  complexity: e.target.value as ComplexityLevel,
                }))
              }
              options={[
                { value: 'DASAR', label: 'Dasar' },
                { value: 'MENENGAH', label: 'Menengah' },
                { value: 'LANJUT', label: 'Lanjut' },
              ]}
            />
            <Select
              label="Referensi Bloom Revisi"
              value={form.bloomLevel}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  bloomLevel: e.target.value as BloomLevel,
                }))
              }
              options={[
                { value: 'C1', label: 'C1 (Mengingat)' },
                { value: 'C2', label: 'C2 (Memahami)' },
                { value: 'C3', label: 'C3 (Menerapkan)' },
                { value: 'C4', label: 'C4 (Menganalisis)' },
                { value: 'C5', label: 'C5 (Mengevaluasi)' },
                { value: 'C6', label: 'C6 (Mencipta)' },
              ]}
            />
            <Select
              label="Referensi SOLO"
              value={form.soloLevel}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  soloLevel: e.target.value as SoloLevel,
                }))
              }
              options={[
                { value: 'UNISTRUCTURAL', label: 'Unistruktural' },
                { value: 'MULTISTRUCTURAL', label: 'Multistruktural' },
                { value: 'RELATIONAL', label: 'Relasional' },
                { value: 'EXTENDED_ABSTRACT', label: 'Abstrak Diperluas' },
              ]}
            />
            <Select
              label="Status TP"
              value={form.status}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  status: e.target.value as TpLifecycleStatus,
                }))
              }
              options={[
                { value: 'REVISED', label: 'Revisi (Draf)' },
                { value: 'NEEDS_REVIEW', label: 'Perlu Tinjauan' },
                { value: 'APPROVED', label: 'Disetujui (Siap ATP)' },
              ]}
            />
          </div>

          <Input
            label="Catatan Pedagogis / Prasyarat (Opsional)"
            value={form.notes}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, notes: e.target.value }))
            }
            placeholder="Catatan prasyarat belajar atau diferensiasi kelas..."
          />
        </div>
      </Modal>

      {/* Modal Konfirmasi Perubahan dengan Diff Sebelum & Sesudah */}
      <Modal
        open={Boolean(pendingDiffs)}
        onClose={() => setPendingDiffs(null)}
        size="lg"
        title="Konfirmasi Penyimpanan Tujuan Pembelajaran"
        description="Periksa ringkasan perubahan sebelum menyimpan ke repositori TP dan mencatat log audit."
        footer={
          <>
            <Button variant="outline" onClick={() => setPendingDiffs(null)}>
              Kembali ke Formulir
            </Button>
            <Button onClick={handleConfirmSave}>Ya, Simpan TP</Button>
          </>
        }
      >
        <div className="space-y-3">
          {editingTp && editingTp.status === 'APPROVED' && (
            <Alert variant="warning" title="Revisi TP yang Sudah Disetujui">
              Perubahan rumusan atau indikator akan membuat snapshot versi{' '}
              <strong>{editingTp.version}</strong> pada riwayat versi TP dan
              mengubah status menjadi <strong>Revisi</strong> hingga disetujui
              kembali.
            </Alert>
          )}
          <div className="rounded-md border border-slate-200 overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Kolom</th>
                  <th className="px-3 py-2 font-semibold">Sebelum</th>
                  <th className="px-3 py-2 font-semibold">Sesudah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(pendingDiffs ?? []).map((diff) => (
                  <tr key={diff.field}>
                    <td className="px-3 py-2 font-medium text-slate-800">
                      {diff.label}
                    </td>
                    <td className="px-3 py-2 text-slate-500 break-words">
                      {diff.before}
                    </td>
                    <td className="px-3 py-2 text-slate-900 font-medium break-words">
                      {diff.after}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>
    </>
  );
}
