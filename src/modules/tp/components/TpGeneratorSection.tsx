import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cpu,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Textarea,
} from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import { cpService } from '../../../services/cp/cpService';
import type { AuditActor } from '../../../services/institution/institutionService';
import {
  formatBloomLabel,
  formatComplexityLabel,
  formatSoloLabel,
  generateAlternativeTpDraftFormulation,
  generateTpDraftsFromCp,
} from '../../../services/tp/tpGeneratorEngine';
import { tpService } from '../../../services/tp/tpService';
import type { CurriculumEntity, SubjectEntity } from '../../../types/curriculum';
import type {
  ComplexityLevel,
  PedagogicalKnowledgeBaseState,
} from '../../../types/pedagogicalKb';
import type { GeneratedTpDraft, TpGenerationResult } from '../../../types/tp';

export interface TpGeneratorSectionProps {
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  kbState: PedagogicalKnowledgeBaseState;
  actor: AuditActor;
  initialCpId?: string;
  onSavedToList: () => void;
}

export function TpGeneratorSection({
  curriculums,
  subjects,
  kbState,
  actor,
  initialCpId,
  onSavedToList,
}: TpGeneratorSectionProps) {
  const { addToast } = useToast();
  const cpCatalog = cpService
    .getCpReferenceCatalog({ includeArchived: false })
    .filter((c) => c.status === 'AKTIF');

  const [selectedCurriculumId, setSelectedCurriculumId] = useState<string>(
    () => curriculums.find((c) => c.status === 'AKTIF' && !c.archived)?.id ?? curriculums[0]?.id ?? 'ALL'
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('ALL');
  const [selectedPhase, setSelectedPhase] = useState<string>('ALL');
  const [selectedElement, setSelectedElement] = useState<string>('ALL');
  const [selectedCpId, setSelectedCpId] = useState<string>(
    () => initialCpId || cpCatalog[0]?.cpId || ''
  );

  useEffect(() => {
    if (!initialCpId) return;
    const match = cpCatalog.find((c) => c.cpId === initialCpId);
    if (match) {
      setSelectedCurriculumId(match.curriculumId);
      setSelectedSubjectId('ALL');
      setSelectedPhase('ALL');
      setSelectedElement('ALL');
      setSelectedCpId(match.cpId);
    }
  }, [initialCpId, cpCatalog]);
  const [preferredCount, setPreferredCount] = useState<number>(3);
  const [targetComplexity, setTargetComplexity] = useState<
    'AUTO' | ComplexityLevel
  >('AUTO');
  const [variationSeed, setVariationSeed] = useState<number>(0);
  const [generationResult, setGenerationResult] =
    useState<TpGenerationResult | null>(null);
  const [editableDrafts, setEditableDrafts] = useState<GeneratedTpDraft[]>([]);

  const filteredCps = useMemo(() => {
    return cpCatalog.filter((cp) => {
      if (
        selectedCurriculumId !== 'ALL' &&
        cp.curriculumId !== selectedCurriculumId
      ) {
        return false;
      }
      if (selectedSubjectId !== 'ALL' && cp.subjectId !== selectedSubjectId) {
        return false;
      }
      if (selectedPhase !== 'ALL' && cp.phase !== selectedPhase) {
        return false;
      }
      if (selectedElement !== 'ALL' && cp.element !== selectedElement) {
        return false;
      }
      return true;
    });
  }, [
    cpCatalog,
    selectedCurriculumId,
    selectedSubjectId,
    selectedPhase,
    selectedElement,
  ]);

  const effectiveCpId =
    filteredCps.some((c) => c.cpId === selectedCpId)
      ? selectedCpId
      : filteredCps[0]?.cpId ?? '';

  const selectedCp =
    filteredCps.find((c) => c.cpId === effectiveCpId) ?? null;

  const availablePhases = useMemo(() => {
    const set = new Set<string>();
    cpCatalog.forEach((c) => set.add(c.phase));
    return Array.from(set).sort();
  }, [cpCatalog]);

  const availableElements = useMemo(() => {
    const set = new Set<string>();
    cpCatalog.forEach((c) => {
      if (
        (selectedSubjectId === 'ALL' || c.subjectId === selectedSubjectId) &&
        (selectedPhase === 'ALL' || c.phase === selectedPhase) &&
        c.element.trim()
      ) {
        set.add(c.element.trim());
      }
    });
    return Array.from(set).sort();
  }, [cpCatalog, selectedSubjectId, selectedPhase]);

  const runGenerator = (nextSeed: number) => {
    if (!selectedCp) {
      addToast({
        variant: 'warning',
        title: 'Pilih CP terlebih dahulu',
        description:
          'Belum ada Capaian Pembelajaran aktif yang cocok dengan filter saat ini.',
      });
      return;
    }

    const res = generateTpDraftsFromCp(selectedCp, kbState, {
      preferredCount,
      targetComplexity,
      variationSeed: nextSeed,
    });
    setVariationSeed(nextSeed);
    setGenerationResult(res);
    setEditableDrafts(res.drafts);

    addToast({
      variant: res.analysis.isConfidenceSufficient ? 'success' : 'warning',
      title: res.analysis.isConfidenceSufficient
        ? `${res.drafts.length} draf TP dihasilkan secara lokal`
        : 'CP memerlukan tinjauan manual guru',
      description: res.analysis.isConfidenceSufficient
        ? 'Berbasis aturan lokal & Basis Pengetahuan Pedagogis (0 token AI). Tinjau dan sesuaikan draf sebelum menyimpan.'
        : 'Beberapa unsur kompetensi/materi CP belum dapat diidentifikasi otomatis — draf ditandai NEEDS_REVIEW.',
    });
  };

  const handleUpdateDraft = (
    draftId: string,
    patch: Partial<GeneratedTpDraft>
  ) => {
    setEditableDrafts((prev) =>
      prev.map((d) => (d.draftId === draftId ? { ...d, ...patch } : d))
    );
  };

  const handleAlternativeFormulation = (draftId: string) => {
    setEditableDrafts((prev) =>
      prev.map((d) =>
        d.draftId === draftId
          ? generateAlternativeTpDraftFormulation(d, kbState)
          : d
      )
    );
  };

  const handleMoveDraft = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= editableDrafts.length) return;
    const next = [...editableDrafts];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    setEditableDrafts(
      next.map((item, idx) => ({
        ...item,
        suggestedOrder: idx + 1,
      }))
    );
  };

  const handleRemoveDraft = (draftId: string) => {
    setEditableDrafts((prev) =>
      prev
        .filter((d) => d.draftId !== draftId)
        .map((item, idx) => ({ ...item, suggestedOrder: idx + 1 }))
    );
  };

  const handleSaveDrafts = (draftsToSave: GeneratedTpDraft[]) => {
    const res = tpService.saveGeneratedDrafts(draftsToSave, actor);
    if (!res.ok) {
      addToast({
        variant: 'warning',
        title: 'Gagal menyimpan draf TP',
        description: res.message,
      });
      return;
    }

    addToast({
      variant: 'success',
      title: `${res.savedCount} draf TP tersimpan`,
      description: res.message,
    });
    const savedIds = new Set(draftsToSave.map((d) => d.draftId));
    setEditableDrafts((prev) => prev.filter((d) => !savedIds.has(d.draftId)));
    if (draftsToSave.length === editableDrafts.length) {
      onSavedToList();
    }
  };

  return (
    <div className="space-y-4">
      <Alert
        variant="info"
        title="Mesin Generator TP Berbasis Aturan Lokal (Tanpa AI API / 0 Token)"
      >
        Seluruh analisis CP dan penyusunan draf TP dijalankan 100% secara lokal
        menggunakan <strong>Pedagogical Knowledge Base</strong> (Taksonomi Bloom
        Revisi, SOLO, Kamus Kata Kerja, Pola Kompetensi, dan Aturan Progresi).
        Hasil generator berstatus <strong>Draf</strong> dan memerlukan
        persetujuan guru sebelum menjadi referensi ATP.
      </Alert>

      {/* Panel Pemilihan CP & Parameter Generasi */}
      <Card
        title="1. Pilih Capaian Pembelajaran (CP) Sumber"
        description="Pilih CP aktif dari Modul Capaian Pembelajaran (Sprint 6) dan atur preferensi penyusunan draf TP."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <Select
              label="Kurikulum"
              value={selectedCurriculumId}
              onChange={(e) => setSelectedCurriculumId(e.target.value)}
              options={[
                { value: 'ALL', label: 'Semua Kurikulum' },
                ...curriculums.map((c) => ({
                  value: c.id,
                  label: `${c.code} · ${c.name}`,
                })),
              ]}
            />
            <Select
              label="Mata Pelajaran"
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value);
                setSelectedElement('ALL');
              }}
              options={[
                { value: 'ALL', label: 'Semua Mata Pelajaran' },
                ...subjects.map((s) => ({
                  value: s.id,
                  label: `${s.code} · ${s.name}`,
                })),
              ]}
            />
            <Select
              label="Fase"
              value={selectedPhase}
              onChange={(e) => {
                setSelectedPhase(e.target.value);
                setSelectedElement('ALL');
              }}
              options={[
                { value: 'ALL', label: 'Semua Fase' },
                ...availablePhases.map((p) => ({ value: p, label: p })),
              ]}
            />
            <Select
              label="Elemen CP"
              value={selectedElement}
              onChange={(e) => setSelectedElement(e.target.value)}
              options={[
                { value: 'ALL', label: 'Semua Elemen' },
                ...availableElements.map((el) => ({ value: el, label: el })),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-6">
              <Select
                label="Capaian Pembelajaran (CP) & Elemen"
                value={effectiveCpId}
                onChange={(e) => setSelectedCpId(e.target.value)}
                options={
                  filteredCps.length > 0
                    ? filteredCps.map((cp) => ({
                        value: cp.cpId,
                        label: `${cp.code} · ${cp.subjectName} · ${cp.phase} · ${cp.element} (${cp.version})`,
                      }))
                    : [
                        {
                          value: '',
                          label: 'Tidak ada CP aktif untuk filter ini',
                        },
                      ]
                }
              />
            </div>
            <div className="lg:col-span-3">
              <Select
                label="Preferensi Jumlah TP"
                value={String(preferredCount)}
                onChange={(e) => setPreferredCount(Number(e.target.value))}
                options={[
                  { value: '2', label: 'Preferensi 2 TP' },
                  { value: '3', label: 'Preferensi 3 TP (Disarankan)' },
                  { value: '4', label: 'Preferensi 4 TP' },
                  { value: '5', label: 'Preferensi 5 TP' },
                  { value: '6', label: 'Preferensi 6 TP (Maks. materi)' },
                ]}
              />
            </div>
            <div className="lg:col-span-3">
              <Select
                label="Prioritas Kompleksitas"
                value={targetComplexity}
                onChange={(e) =>
                  setTargetComplexity(
                    e.target.value as 'AUTO' | ComplexityLevel
                  )
                }
                options={[
                  { value: 'AUTO', label: 'Otomatis (Progresif)' },
                  { value: 'DASAR', label: 'Prioritas Dasar' },
                  { value: 'MENENGAH', label: 'Prioritas Menengah' },
                  { value: 'LANJUT', label: 'Prioritas Lanjut' },
                ]}
              />
            </div>
          </div>

          {selectedCp && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="info">{selectedCp.code}</Badge>
                  <Badge variant="neutral">{selectedCp.subjectName}</Badge>
                  <Badge variant="neutral">{selectedCp.phase}</Badge>
                  <Badge variant="neutral">Elemen: {selectedCp.element}</Badge>
                  <Badge variant="success">Versi {selectedCp.version}</Badge>
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  ID Stabil: {selectedCp.cpId}
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {selectedCp.description}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              onClick={() => runGenerator(0)}
              disabled={!selectedCp}
              leftIcon={<Wand2 className="w-4 h-4" />}
            >
              Generate TP Otomatis
            </Button>
            {generationResult && (
              <Button
                variant="outline"
                onClick={() => runGenerator(variationSeed + 1)}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Generate Ulang Variasi Pola
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Hasil Analisis 7-Langkah CP */}
      {generationResult && (
        <Card
          title="2. Hasil Analisis Struktural CP (7-Langkah Rule Engine)"
          description={`Analisis deterministik atas ${generationResult.analysis.cpCode} menggunakan ${kbState.verbDictionary.length} entri kamus kata kerja pedagogis.`}
          action={
            <Badge
              variant={
                generationResult.analysis.isConfidenceSufficient
                  ? 'success'
                  : 'warning'
              }
            >
              {generationResult.analysis.isConfidenceSufficient
                ? 'Struktur CP Teridentifikasi'
                : 'Ketidakpastian Terdeteksi (NEEDS_REVIEW)'}
            </Badge>
          }
        >
          <div className="space-y-4">
            {generationResult.analysis.unidentifiedParts.length > 0 && (
              <Alert
                variant="warning"
                title="Bagian CP Belum Dapat Diidentifikasi Meyakinkan"
              >
                <ul className="list-disc pl-4 space-y-1 text-xs">
                  {generationResult.analysis.unidentifiedParts.map(
                    (part, idx) => (
                      <li key={idx}>{part}</li>
                    )
                  )}
                </ul>
              </Alert>
            )}

            {generationResult.quantityAdjustmentNote && (
              <Alert
                variant="info"
                title="Penyesuaian Jumlah TP Berbasis Cakupan Materi (Non-Forced)"
              >
                {generationResult.quantityAdjustmentNote}
                {generationResult.redundancyFilteredCount > 0 &&
                  ` (${generationResult.redundancyFilteredCount} draf redundan disaring otomatis).`}
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="rounded-md border border-slate-200 p-3 space-y-1.5">
                <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-[#1E3A8A]" />
                  Kata Kerja Kompetensi (
                  {generationResult.analysis.identifiedVerbs.length})
                </p>
                {generationResult.analysis.identifiedVerbs.length === 0 ? (
                  <p className="text-slate-500">Tidak teridentifikasi</p>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {generationResult.analysis.identifiedVerbs.map((v, i) => (
                      <Badge key={`${v.verb}-${i}`} variant="info">
                        {v.verb} ({v.bloomLevel})
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-md border border-slate-200 p-3 space-y-1.5">
                <p className="font-semibold text-slate-800">
                  Materi & Lingkup (
                  {generationResult.analysis.identifiedMaterials.length})
                </p>
                {generationResult.analysis.identifiedMaterials.length === 0 ? (
                  <p className="text-slate-500">Belum teridentifikasi</p>
                ) : (
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                    {generationResult.analysis.identifiedMaterials
                      .slice(0, 4)
                      .map((m, idx) => (
                        <li key={idx} className="line-clamp-1">
                          {m}
                        </li>
                      ))}
                  </ul>
                )}
              </div>

              <div className="rounded-md border border-slate-200 p-3 space-y-1.5">
                <p className="font-semibold text-slate-800">
                  Konteks, Batasan & Kompleksitas
                </p>
                <p className="text-slate-600">
                  Kompleksitas Dominan:{' '}
                  <strong>
                    {formatComplexityLabel(
                      generationResult.analysis.mappedComplexity
                    )}
                  </strong>
                </p>
                <p className="text-slate-500">
                  Konteks:{' '}
                  {generationResult.analysis.identifiedContexts.length > 0
                    ? generationResult.analysis.identifiedContexts.join(', ')
                    : 'Umum / kontekstual kelas'}
                </p>
                <p className="text-slate-500">
                  Batasan:{' '}
                  {generationResult.analysis.identifiedScopes.length > 0
                    ? generationResult.analysis.identifiedScopes.join(', ')
                    : 'Sesuai fase pembelajaran'}
                </p>
              </div>

              <div className="rounded-md border border-slate-200 p-3 space-y-1.5">
                <p className="font-semibold text-slate-800">
                  Prasyarat & Progresi Belajar
                </p>
                {generationResult.analysis.inferredPrerequisites.length ===
                0 ? (
                  <p className="text-slate-500">
                    Sesuai asesmen diagnostik awal kelas.
                  </p>
                ) : (
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                    {generationResult.analysis.inferredPrerequisites
                      .slice(0, 3)
                      .map((pr, idx) => (
                        <li key={idx}>{pr}</li>
                      ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Daftar Draf TP Hasil Generator yang Dapat Diedit */}
      {generationResult && (
        <Card
          title={`3. Draf TP Hasil Generator (${editableDrafts.length} Draf)`}
          description="Guru memiliki kendali penuh untuk mengubah rumusan, memilih variasi pola, mengatur urutan belajar, atau menghapus draf sebelum menyimpan ke Daftar TP."
          action={
            editableDrafts.length > 0 ? (
              <Button
                size="sm"
                onClick={() => handleSaveDrafts(editableDrafts)}
                leftIcon={<Save className="w-3.5 h-3.5" />}
              >
                Simpan Semua Draf ({editableDrafts.length})
              </Button>
            ) : undefined
          }
        >
          {editableDrafts.length === 0 ? (
            <EmptyState
              title="Semua draf sudah disimpan atau dihapus"
              description="Pilih CP lain atau klik Generate TP Otomatis untuk menyusun draf baru."
            />
          ) : (
            <div className="space-y-4">
              {editableDrafts.map((draft, idx) => (
                <div
                  key={draft.draftId}
                  className="rounded-lg border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral">Urutan #{draft.suggestedOrder}</Badge>
                      <Badge
                        variant={
                          draft.status === 'NEEDS_REVIEW' ? 'warning' : 'info'
                        }
                      >
                        {draft.status === 'NEEDS_REVIEW'
                          ? 'Perlu Tinjauan Manual'
                          : 'Draf Generator'}
                      </Badge>
                      <Badge variant="info">
                        {formatBloomLabel(draft.bloomLevel)}
                      </Badge>
                      <Badge variant="neutral">
                        {formatSoloLabel(draft.soloLevel)}
                      </Badge>
                      <Badge variant="neutral">
                        {formatComplexityLabel(draft.complexity)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleAlternativeFormulation(draft.draftId)}
                        leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                      >
                        Alternatif Rumusan
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="px-2"
                        disabled={idx === 0}
                        onClick={() => handleMoveDraft(idx, -1)}
                        title="Naikkan urutan"
                        aria-label={`Naikkan urutan ${draft.code}`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="px-2"
                        disabled={idx === editableDrafts.length - 1}
                        onClick={() => handleMoveDraft(idx, 1)}
                        title="Turunkan urutan"
                        aria-label={`Turunkan urutan ${draft.code}`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="px-2 text-rose-700 hover:bg-rose-50"
                        onClick={() => handleRemoveDraft(draft.draftId)}
                        title="Hapus draf ini"
                        aria-label={`Hapus draf ${draft.code}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {draft.validationWarnings.length > 0 && (
                    <Alert variant="warning" title="Catatan Validasi Draf">
                      <ul className="list-disc pl-4 space-y-0.5 text-xs">
                        {draft.validationWarnings.map((w, wIdx) => (
                          <li key={wIdx}>{w}</li>
                        ))}
                      </ul>
                    </Alert>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <Input
                      label="Kode TP"
                      value={draft.code}
                      onChange={(e) =>
                        handleUpdateDraft(draft.draftId, {
                          code: e.target.value,
                        })
                      }
                    />
                    <div className="md:col-span-2">
                      <Input
                        label="Judul Singkat TP"
                        value={draft.title}
                        onChange={(e) =>
                          handleUpdateDraft(draft.draftId, {
                            title: e.target.value,
                          })
                        }
                      />
                    </div>
                    <Select
                      label="Kompleksitas"
                      value={draft.complexity}
                      onChange={(e) =>
                        handleUpdateDraft(draft.draftId, {
                          complexity: e.target.value as ComplexityLevel,
                        })
                      }
                      options={[
                        { value: 'DASAR', label: 'Dasar' },
                        { value: 'MENENGAH', label: 'Menengah' },
                        { value: 'LANJUT', label: 'Lanjut' },
                      ]}
                    />
                  </div>

                  <Textarea
                    label="Rumusan Tujuan Pembelajaran"
                    rows={2}
                    value={draft.formulation}
                    placeholder="Lengkapi rumusan TP operasional..."
                    onChange={(e) =>
                      handleUpdateDraft(draft.draftId, {
                        formulation: e.target.value,
                      })
                    }
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <Input
                      label="Kompetensi Target"
                      value={draft.targetCompetency}
                      onChange={(e) =>
                        handleUpdateDraft(draft.draftId, {
                          targetCompetency: e.target.value,
                        })
                      }
                    />
                    <Input
                      label="Lingkup Materi"
                      value={draft.materialScope}
                      onChange={(e) =>
                        handleUpdateDraft(draft.draftId, {
                          materialScope: e.target.value,
                        })
                      }
                    />
                  </div>

                  <Textarea
                    label="Indikator Ketercapaian"
                    rows={2}
                    value={draft.achievementIndicator}
                    onChange={(e) =>
                      handleUpdateDraft(draft.draftId, {
                        achievementIndicator: e.target.value,
                      })
                    }
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
                    <span>
                      Prasyarat disarankan:{' '}
                      <strong className="text-slate-700">
                        {draft.prerequisiteNote}
                      </strong>
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleSaveDrafts([draft])}
                      leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    >
                      Simpan Draf Ini ke Daftar TP
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
