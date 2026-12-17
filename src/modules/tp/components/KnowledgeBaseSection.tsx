import { useState } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Select,
  Textarea,
} from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import { knowledgeBaseService } from '../../../services/knowledgeBase/knowledgeBaseService';
import {
  formatBloomLabel,
  formatComplexityLabel,
  formatSoloLabel,
} from '../../../services/tp/tpGeneratorEngine';
import type {
  BloomLevel,
  CompetencyDomain,
  ComplexityLevel,
  PedagogicalKnowledgeBaseState,
  SoloLevel,
  VerbEntry,
} from '../../../types/pedagogicalKb';
import type { ColumnDef } from '../../../types/ui';

export interface KnowledgeBaseSectionProps {
  kbState: PedagogicalKnowledgeBaseState;
}

export function KnowledgeBaseSection({ kbState }: KnowledgeBaseSectionProps) {
  const { addToast } = useToast();

  const [newVerb, setNewVerb] = useState('');
  const [newAliases, setNewAliases] = useState('');
  const [newBloom, setNewBloom] = useState<BloomLevel>('C3');
  const [newSolo, setNewSolo] = useState<SoloLevel>('MULTISTRUCTURAL');
  const [newDomain, setNewDomain] = useState<CompetencyDomain>('KOGNITIF');
  const [newComplexity, setNewComplexity] =
    useState<ComplexityLevel>('MENENGAH');
  const [newPrereq, setNewPrereq] = useState('');

  const [exSubjectCode, setExSubjectCode] = useState('MTK');
  const [exPhase, setExPhase] = useState('Fase B');
  const [exElement, setExElement] = useState('Bilangan');
  const [exFormulation, setExFormulation] = useState('');
  const [exIndicator, setExIndicator] = useState('');

  const handleAddVerb = () => {
    const res = knowledgeBaseService.addVerbEntry({
      verb: newVerb,
      aliases: newAliases.split(','),
      bloomLevel: newBloom,
      soloLevel: newSolo,
      domain: newDomain,
      complexity: newComplexity,
      prerequisiteHint: newPrereq,
    });

    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok
        ? 'Kata kerja operasional ditambahkan'
        : 'Gagal menambah kata kerja',
      description: res.message,
    });

    if (res.ok) {
      setNewVerb('');
      setNewAliases('');
      setNewPrereq('');
    }
  };

  const handleAddExample = () => {
    const res = knowledgeBaseService.addValidatedExample({
      subjectCode: exSubjectCode,
      phase: exPhase,
      element: exElement,
      complexity: 'MENENGAH',
      bloomLevel: 'C3',
      soloLevel: 'RELATIONAL',
      formulation: exFormulation,
      indicator: exIndicator || 'Dapat menyelesaikan tugas asesmen formatif.',
      validationNote: 'Ditambahkan oleh guru/admin melalui Basis Pengetahuan.',
    });

    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok
        ? 'Contoh TP tervalidasi ditambahkan'
        : 'Gagal menambah contoh TP',
      description: res.message,
    });

    if (res.ok) {
      setExFormulation('');
      setExIndicator('');
    }
  };

  const verbColumns: ColumnDef<VerbEntry>[] = [
    {
      key: 'verb',
      header: 'Kata Kerja & Padanan',
      render: (row) => (
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-slate-900">{row.verb}</p>
          {row.aliases.length > 0 && (
            <p className="text-[11px] text-slate-500">
              Padanan: {row.aliases.join(', ')}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'taxonomy',
      header: 'Referensi Bloom & SOLO',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="info">{formatBloomLabel(row.bloomLevel)}</Badge>
          <Badge variant="neutral">{formatSoloLabel(row.soloLevel)}</Badge>
        </div>
      ),
    },
    {
      key: 'domain',
      header: 'Ranah & Kompleksitas',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="neutral">{row.domain}</Badge>
          <Badge
            variant={
              row.complexity === 'LANJUT'
                ? 'warning'
                : row.complexity === 'MENENGAH'
                  ? 'info'
                  : 'success'
            }
          >
            {formatComplexityLabel(row.complexity)}
          </Badge>
        </div>
      ),
    },
    {
      key: 'prereq',
      header: 'Petunjuk Prasyarat',
      render: (row) => (
        <p className="text-xs text-slate-600 max-w-[260px]">
          {row.prerequisiteHint}
        </p>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Alert
        variant="warning"
        title="Prinsip Pedagogis Basis Pengetahuan TAMS"
      >
        {kbState.pedagogicalDisclaimer}
      </Alert>

      {/* Kamus Kata Kerja + Form Pembaruan Dinamis */}
      <Card
        title={`Kamus Kata Kerja Operasional (${kbState.verbDictionary.length} Entri)`}
        description={`Versi Basis Pengetahuan ${kbState.version} · Diperbarui ${kbState.updatedAt}. Dapat diperbarui langsung tanpa mengubah kode mesin generator.`}
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-[#1E3A8A]" />
              Tambah Kata Kerja Operasional Baru ke Kamus Pedagogis
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <Input
                label="Kata Kerja Utama"
                value={newVerb}
                placeholder="Misal: menyimpulkan"
                onChange={(e) => setNewVerb(e.target.value)}
              />
              <Input
                label="Padanan (pisah koma)"
                value={newAliases}
                placeholder="merangkum, menarik simpulan"
                onChange={(e) => setNewAliases(e.target.value)}
              />
              <Select
                label="Referensi Bloom"
                value={newBloom}
                onChange={(e) => setNewBloom(e.target.value as BloomLevel)}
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
                value={newSolo}
                onChange={(e) => setNewSolo(e.target.value as SoloLevel)}
                options={[
                  { value: 'UNISTRUCTURAL', label: 'Unistruktural' },
                  { value: 'MULTISTRUCTURAL', label: 'Multistruktural' },
                  { value: 'RELATIONAL', label: 'Relasional' },
                  { value: 'EXTENDED_ABSTRACT', label: 'Abstrak Diperluas' },
                ]}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
              <Select
                label="Ranah Kompetensi"
                value={newDomain}
                onChange={(e) =>
                  setNewDomain(e.target.value as CompetencyDomain)
                }
                options={[
                  { value: 'KOGNITIF', label: 'Kognitif' },
                  { value: 'KETERAMPILAN', label: 'Keterampilan' },
                  { value: 'SIKAP', label: 'Sikap' },
                ]}
              />
              <Select
                label="Tingkat Kompleksitas"
                value={newComplexity}
                onChange={(e) =>
                  setNewComplexity(e.target.value as ComplexityLevel)
                }
                options={[
                  { value: 'DASAR', label: 'Dasar' },
                  { value: 'MENENGAH', label: 'Menengah' },
                  { value: 'LANJUT', label: 'Lanjut' },
                ]}
              />
              <Input
                label="Petunjuk Prasyarat"
                value={newPrereq}
                placeholder="Konsep dasar sebelum tahap ini..."
                onChange={(e) => setNewPrereq(e.target.value)}
              />
              <Button
                onClick={handleAddVerb}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                Simpan ke Kamus
              </Button>
            </div>
          </div>

          <DataTable
            columns={verbColumns}
            data={kbState.verbDictionary}
            rowKey={(r) => r.id}
          />
        </div>
      </Card>

      {/* Pola Kompetensi, Aturan Kompleksitas & Progresi */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card
          title={`Pola Rumusan Kompetensi (${kbState.competencyPatterns.length})`}
          description="Template struktur rumusan TP yang digunakan mesin generator untuk menghasilkan variasi alternatif."
        >
          <div className="space-y-2.5">
            {kbState.competencyPatterns.map((pat) => (
              <div
                key={pat.id}
                className="rounded-md border border-slate-200 p-3 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {pat.name}
                  </span>
                  <div className="flex items-center gap-1">
                    <Badge variant="neutral">{pat.domain}</Badge>
                    <Badge variant="info">
                      {formatComplexityLabel(pat.complexity)}
                    </Badge>
                  </div>
                </div>
                <p className="font-mono text-[11px] text-slate-700 bg-slate-50 px-2 py-1 rounded">
                  {pat.template}
                </p>
                <p className="text-slate-500">{pat.description}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="Aturan Kompleksitas & Progresi Belajar"
          description="Acuan pengurutan TP dari tahap dasar menuju tahap relasional dan aplikasi lanjut."
        >
          <div className="space-y-3 text-xs">
            <div className="space-y-2">
              {kbState.complexityRules.map((rule) => (
                <div
                  key={rule.level}
                  className="rounded-md border border-slate-200 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {rule.label}
                    </span>
                    <div className="flex items-center gap-1">
                      <Badge variant="info">
                        Bloom: {rule.bloomLevels.join(', ')}
                      </Badge>
                    </div>
                  </div>
                  <p className="text-slate-600">{rule.guidance}</p>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 pt-1">
              <p className="font-semibold text-slate-800">
                Aturan Progresi Belajar ({kbState.learningProgressionRules.length})
              </p>
              {kbState.learningProgressionRules.map((prog) => (
                <div
                  key={prog.id}
                  className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <p className="font-medium text-slate-800">{prog.ruleLabel}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {prog.prerequisiteTemplate}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Pola Materi & Pola Pengembangan Indikator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card
          title={`Pola Materi & Konteks (${kbState.materialPatterns.length})`}
          description="Penanda teks yang digunakan mesin analisis untuk memisahkan materi inti, konteks, dan batasan cakupan CP."
        >
          <div className="space-y-2.5 text-xs">
            {kbState.materialPatterns.map((mp) => (
              <div
                key={mp.id}
                className="rounded-md border border-slate-200 p-3 space-y-1.5"
              >
                <p className="font-semibold text-slate-900">{mp.label}</p>
                <p className="text-slate-600">{mp.scopeHint}</p>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {mp.markerKeywords.map((kw) => (
                    <Badge key={kw} variant="neutral">
                      {kw}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title={`Pola Pengembangan Indikator (${kbState.indicatorPatterns.length})`}
          description="Template indikator ketercapaian yang diselaraskan dengan level Bloom dan ranah kompetensi."
        >
          <div className="space-y-2 text-xs max-h-72 overflow-y-auto pr-1">
            {kbState.indicatorPatterns.map((ip) => (
              <div
                key={ip.id}
                className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5 space-y-1"
              >
                <div className="flex items-center gap-1.5">
                  <Badge variant="info">{ip.bloomLevel}</Badge>
                  <Badge variant="neutral">{ip.domain}</Badge>
                </div>
                <p className="text-slate-700 font-mono text-[11px]">
                  {ip.template}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Contoh TP Tervalidasi */}
      <Card
        title={`Contoh TP Tervalidasi (${kbState.validatedExamples.length})`}
        description="Referensi contoh rumusan TP berkualitas tinggi sebagai acuan kurasi guru."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {kbState.validatedExamples.map((ex) => (
              <div
                key={ex.id}
                className="rounded-md border border-slate-200 bg-white p-3.5 space-y-2 text-xs"
              >
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Badge variant="info">{ex.subjectCode}</Badge>
                  <Badge variant="neutral">{ex.phase}</Badge>
                  <Badge variant="neutral">{ex.element}</Badge>
                  <Badge variant="success">{ex.bloomLevel}</Badge>
                </div>
                <p className="text-slate-800 font-medium leading-relaxed">
                  {ex.formulation}
                </p>
                <p className="text-[11px] text-slate-500">
                  <strong>Indikator:</strong> {ex.indicator}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
            <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#1E3A8A]" />
              Tambah Contoh TP Tervalidasi
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <Input
                label="Kode Mapel"
                value={exSubjectCode}
                onChange={(e) => setExSubjectCode(e.target.value)}
              />
              <Input
                label="Fase"
                value={exPhase}
                onChange={(e) => setExPhase(e.target.value)}
              />
              <Input
                label="Elemen"
                value={exElement}
                onChange={(e) => setExElement(e.target.value)}
              />
            </div>
            <Textarea
              label="Rumusan TP Tervalidasi"
              rows={2}
              value={exFormulation}
              placeholder="Peserta didik mampu..."
              onChange={(e) => setExFormulation(e.target.value)}
            />
            <div className="flex flex-col sm:flex-row gap-2.5 sm:items-end">
              <div className="flex-1">
                <Input
                  label="Indikator Ketercapaian"
                  value={exIndicator}
                  placeholder="Dapat menunjukkan..."
                  onChange={(e) => setExIndicator(e.target.value)}
                />
              </div>
              <Button onClick={handleAddExample}>Simpan Contoh TP</Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
