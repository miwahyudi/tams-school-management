import type { CpReferenceItem } from '../../types/cp';
import type {
  BloomLevel,
  ComplexityLevel,
  PedagogicalKnowledgeBaseState,
  SoloLevel,
  VerbEntry,
} from '../../types/pedagogicalKb';
import type {
  CpAnalysisResult,
  CpAnalysisSegment,
  GeneratedTpDraft,
  TpGenerationResult,
  TpGeneratorOptions,
} from '../../types/tp';

const COMPLEXITY_ORDER: Record<ComplexityLevel, number> = {
  DASAR: 1,
  MENENGAH: 2,
  LANJUT: 3,
};

function tokenizeNormalized(text: string): Set<string> {
  const stop = new Set([
    'peserta',
    'didik',
    'mampu',
    'dapat',
    'dengan',
    'secara',
    'dalam',
    'pada',
    'yang',
    'dan',
    'atau',
    'serta',
    'untuk',
    'dari',
    'melalui',
    'secara',
    'tepat',
    'benar',
  ]);
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stop.has(w))
  );
}

export function computeJaccardSimilarity(a: string, b: string): number {
  const setA = tokenizeNormalized(a);
  const setB = tokenizeNormalized(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersect = 0;
  setA.forEach((w) => {
    if (setB.has(w)) intersect += 1;
  });
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersect / union;
}

function cleanClause(raw: string): string {
  return raw
    .replace(/^peserta didik\s+(?:mampu|dapat|menunjukkan|memiliki)?\s*/i, '')
    .replace(/^(?:dan|serta|atau)\s+/i, '')
    .replace(/[.;:,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function capitalizeFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function matchVerbInClause(
  clauseLower: string,
  verbDict: VerbEntry[]
): { entry: VerbEntry; matchedWord: string } | null {
  for (const entry of verbDict) {
    const candidates = [entry.verb, ...entry.aliases].sort(
      (a, b) => b.length - a.length
    );
    for (const word of candidates) {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (regex.test(clauseLower)) {
        return { entry, matchedWord: word };
      }
    }
  }
  return null;
}

function extractMaterialAfterVerb(clause: string, matchedWord: string): string {
  const escaped = matchedWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const idx = clause.toLowerCase().search(new RegExp(`\\b${escaped}\\b`, 'i'));
  if (idx < 0) return clause.trim();
  const after = clause
    .slice(idx + matchedWord.length)
    .replace(/^[\s,:-]+/, '')
    .replace(/^(?:bahwa|tentang|mengenai|terhadap)\s+/i, '')
    .trim();
  return after;
}

/**
 * 7-Step Rule-Based CP Analyzer menggunakan Pedagogical Knowledge Base lokal (tanpa AI API).
 */
export function analyzeCpForTpGeneration(
  cp: CpReferenceItem,
  kb: PedagogicalKnowledgeBaseState
): CpAnalysisResult {
  const text = cp.description.trim();
  const lowerText = text.toLowerCase();
  const unidentifiedParts: string[] = [];

  // 1. Identifikasi kata kerja kompetensi dari seluruh teks CP
  const identifiedVerbs: CpAnalysisResult['identifiedVerbs'] = [];
  const seenVerbs = new Set<string>();
  for (const entry of kb.verbDictionary) {
    const allTerms = [entry.verb, ...entry.aliases];
    for (const term of allTerms) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(lowerText)) {
        if (!seenVerbs.has(term.toLowerCase())) {
          seenVerbs.add(term.toLowerCase());
          identifiedVerbs.push({
            verb: term,
            bloomLevel: entry.bloomLevel,
            soloLevel: entry.soloLevel,
            domain: entry.domain,
            complexity: entry.complexity,
          });
        }
      }
    }
  }

  // 2 & 3 & 4. Identifikasi konteks & batasan cakupan materi dari MaterialPatterns
  const identifiedContexts: string[] = [];
  const identifiedScopes: string[] = [];
  const contextPattern = kb.materialPatterns.find((p) =>
    p.id.includes('konteks')
  );
  const scopePattern = kb.materialPatterns.find((p) =>
    p.id.includes('batasan')
  );

  contextPattern?.markerKeywords.forEach((kw) => {
    if (lowerText.includes(kw.toLowerCase())) identifiedContexts.push(kw);
  });
  scopePattern?.markerKeywords.forEach((kw) => {
    if (lowerText.includes(kw.toLowerCase())) identifiedScopes.push(kw);
  });

  // 7. Pemecahan klausa CP menjadi segmen kompetensi + materi yang dapat dirumuskan sebagai TP berbeda
  const rawClauses = text
    .split(/(?:;|(?:\.\s+)|(?:,\s*serta\s+)|(?:\s+serta\s+)|(?:,\s*(?=(?:memahami|menjelaskan|mengidentifikasi|menganalisis|menentukan|melakukan|mengukur|membandingkan|mengurutkan|membaca|menulis|meneladani|menerapkan|menafsirkan|mengestimasi|menyimak|menunjukkan)\b)))/i)
    .map(cleanClause)
    .filter((c) => c.length >= 8);

  const segments: CpAnalysisSegment[] = [];
  const identifiedMaterials: string[] = [];
  const prerequisitesSet = new Set<string>();

  // Temukan objek utama (misal "bilangan cacah sampai 10.000") untuk melengkapi klausa singkat seperti "membandingkan, mengurutkan"
  let anchorMaterial = '';

  rawClauses.forEach((clause, idx) => {
    const matched = matchVerbInClause(clause.toLowerCase(), kb.verbDictionary);
    if (!matched) return;

    let material = extractMaterialAfterVerb(clause, matched.matchedWord);
    // Jika klausa terlalu singkat (misal hanya kata kerja "membandingkan"), warisi objek utama sebelumnya
    if (material.length < 6 && anchorMaterial) {
      material = anchorMaterial;
    } else if (material.length >= 8 && !anchorMaterial) {
      anchorMaterial = material
        .replace(/^(?:pemahaman dan intuisi|hubungan antara)\s+/i, '')
        .trim();
    }

    if (material.length < 4) return;

    // Bersihkan kata sambung di ujung
    material = material.replace(/\s+(?:dan|serta|atau)$/i, '').trim();
    const clauseContext =
      identifiedContexts.find((c) => clause.toLowerCase().includes(c)) ??
      identifiedContexts[0] ??
      '';
    const clauseScope =
      identifiedScopes.find((s) => clause.toLowerCase().includes(s)) ??
      identifiedScopes[0] ??
      '';

    if (!identifiedMaterials.includes(material)) {
      identifiedMaterials.push(material);
    }
    if (matched.entry.prerequisiteHint) {
      prerequisitesSet.add(matched.entry.prerequisiteHint);
    }

    segments.push({
      id: `seg-${idx + 1}`,
      verb: matched.matchedWord,
      bloomLevel: matched.entry.bloomLevel,
      soloLevel: matched.entry.soloLevel,
      domain: matched.entry.domain,
      complexity: matched.entry.complexity,
      material,
      context: clauseContext,
      scope: clauseScope,
      prerequisiteHint: matched.entry.prerequisiteHint,
    });
  });

  // 5. Pemetaan tingkat kompleksitas keseluruhan berdasarkan ComplexityRules
  let mappedComplexity: ComplexityLevel = 'DASAR';
  if (segments.some((s) => s.complexity === 'LANJUT')) {
    mappedComplexity = 'LANJUT';
  } else if (segments.some((s) => s.complexity === 'MENENGAH')) {
    mappedComplexity = 'MENENGAH';
  }

  // 6. Tambahkan prasyarat berdasarkan LearningProgressionRules
  if (mappedComplexity !== 'DASAR' && identifiedMaterials[0]) {
    const progRule = kb.learningProgressionRules.find(
      (r) => r.toComplexity === mappedComplexity
    );
    if (progRule) {
      prerequisitesSet.add(
        progRule.prerequisiteTemplate.replace(
          '{material}',
          identifiedMaterials[0]
        )
      );
    }
  }

  // Deteksi bagian yang belum dapat diidentifikasi secara meyakinkan (Section 7.F)
  if (identifiedVerbs.length === 0) {
    unidentifiedParts.push(
      'Kata kerja operasional kompetensi belum teridentifikasi dari Kamus Pedagogis.'
    );
  }
  if (identifiedMaterials.length === 0) {
    unidentifiedParts.push(
      'Objek atau lingkup materi pembelajaran belum dapat dipisahkan secara meyakinkan.'
    );
  }
  if (!cp.element.trim()) {
    unidentifiedParts.push('Elemen CP kosong.');
  }

  return {
    cpId: cp.cpId,
    cpCode: cp.code,
    identifiedVerbs,
    identifiedMaterials,
    identifiedContexts,
    identifiedScopes,
    mappedComplexity,
    inferredPrerequisites: Array.from(prerequisitesSet),
    segments,
    unidentifiedParts,
    isConfidenceSufficient:
      identifiedVerbs.length > 0 && segments.length > 0,
  };
}

function renderIndicator(
  segment: CpAnalysisSegment,
  kb: PedagogicalKnowledgeBaseState
): string {
  const exact =
    kb.indicatorPatterns.find(
      (p) => p.bloomLevel === segment.bloomLevel && p.domain === segment.domain
    ) ??
    kb.indicatorPatterns.find((p) => p.bloomLevel === segment.bloomLevel) ??
    kb.indicatorPatterns[0];

  const shortMat =
    segment.material.length > 90
      ? `${segment.material.slice(0, 87).trim()}…`
      : segment.material;
  return (
    exact?.template.replace('{material}', shortMat) ??
    `Dapat menunjukkan penguasaan pada materi ${shortMat}.`
  );
}

function renderFormulation(
  segment: CpAnalysisSegment,
  kb: PedagogicalKnowledgeBaseState,
  patternIndex: number
): string {
  const matchingPatterns = kb.competencyPatterns.filter(
    (p) => p.domain === segment.domain || p.complexity === segment.complexity
  );
  const pool =
    matchingPatterns.length > 0 ? matchingPatterns : kb.competencyPatterns;
  const picked = pool[patternIndex % pool.length] ?? kb.competencyPatterns[0];

  const materialHasContext =
    segment.context &&
    segment.material.toLowerCase().includes(segment.context.toLowerCase());
  const contextSuffix =
    segment.context && !materialHasContext ? ` ${segment.context}` : '';

  return picked.template
    .replace('{verb}', segment.verb)
    .replace('{material}', segment.material)
    .replace('{contextSuffix}', contextSuffix)
    .replace(/\s+/g, ' ')
    .trim();
}

export function validateGeneratedTpDraft(
  draft: GeneratedTpDraft,
  kb: PedagogicalKnowledgeBaseState
): string[] {
  const warnings: string[] = [];
  if (!draft.formulation.trim() || draft.formulation.trim().length < 20) {
    warnings.push('Rumusan TP terlalu singkat atau kosong.');
  }
  const hasOperationalVerb = kb.verbDictionary.some((v) =>
    [v.verb, ...v.aliases].some((term) =>
      draft.formulation.toLowerCase().includes(term.toLowerCase())
    )
  );
  if (!hasOperationalVerb) {
    warnings.push(
      'Kata kerja operasional pada rumusan TP perlu diperjelas oleh guru.'
    );
  }
  if (!draft.materialScope.trim() || draft.materialScope.trim().length < 4) {
    warnings.push('Lingkup materi belum terdefinisi jelas.');
  }
  if (!draft.cpId) {
    warnings.push('Referensi CP tidak valid.');
  }
  return warnings;
}

/**
 * Mesin Generasi TP Otomatis Berbasis Aturan + Basis Pengetahuan Pedagogis (Zero AI).
 */
export function generateTpDraftsFromCp(
  cp: CpReferenceItem,
  kb: PedagogicalKnowledgeBaseState,
  options: TpGeneratorOptions
): TpGenerationResult {
  const analysis = analyzeCpForTpGeneration(cp, kb);
  const baseCode = cp.code.replace(/^CP-/i, 'TP-');
  const preferredCount = Math.max(1, Math.min(8, options.preferredCount || 3));
  const variationSeed = options.variationSeed ?? 0;

  // Kasus Ketidakpastian (Section 7.F): jangan mengarang jika kompetensi/materi tidak teridentifikasi
  if (!analysis.isConfidenceSufficient) {
    const manualFallbackDraft: GeneratedTpDraft = {
      draftId: `draft-${Date.now()}-1`,
      code: `${baseCode}.1`,
      title: `Draf Awal ${cp.element || cp.subjectName} (Perlu Tinjauan Manual)`,
      formulation: '',
      targetCompetency: 'Belum teridentifikasi — lengkapi kompetensi target',
      materialScope: cp.element || 'Belum teridentifikasi — lengkapi lingkup materi',
      achievementIndicator:
        'Lengkapi indikator ketercapaian sesuai pertimbangan pedagogis guru.',
      complexity:
        options.targetComplexity === 'AUTO'
          ? 'DASAR'
          : options.targetComplexity,
      bloomLevel: 'C2',
      soloLevel: 'UNISTRUCTURAL',
      suggestedOrder: 1,
      cpId: cp.cpId,
      cpVersion: cp.version,
      curriculumId: cp.curriculumId,
      subjectId: cp.subjectId,
      phase: cp.phase,
      element: cp.element,
      status: 'NEEDS_REVIEW',
      patternIndex: 0,
      unidentifiedParts: analysis.unidentifiedParts,
      validationWarnings: [
        'Sistem tidak dapat mengidentifikasi kata kerja kompetensi atau lingkup materi secara meyakinkan. Gunakan editor manual untuk merumuskan TP.',
      ],
      prerequisiteNote:
        'Tentukan prasyarat kompetensi berdasarkan asesmen awal peserta didik.',
    };

    return {
      analysis,
      drafts: [manualFallbackDraft],
      quantityAdjustmentNote:
        'CP ini tidak dapat dipecah otomatis karena struktur kata kerja/materi belum meyakinkan. Disediakan 1 draf berstatus NEEDS_REVIEW untuk penyuntingan manual guru.',
      redundancyFilteredCount: 0,
    };
  }

  // Urutkan segmen berdasarkan progresivitas kompleksitas (Dasar → Menengah → Lanjut)
  const orderedSegments = [...analysis.segments].sort(
    (a, b) => COMPLEXITY_ORDER[a.complexity] - COMPLEXITY_ORDER[b.complexity]
  );

  // Jika preferensi targetComplexity disetel selain AUTO, prioritaskan segmen yang selaras
  const prioritized =
    options.targetComplexity === 'AUTO'
      ? orderedSegments
      : [
          ...orderedSegments.filter(
            (s) => s.complexity === options.targetComplexity
          ),
          ...orderedSegments.filter(
            (s) => s.complexity !== options.targetComplexity
          ),
        ];

  const drafts: GeneratedTpDraft[] = [];
  let redundancyFilteredCount = 0;

  for (let i = 0; i < prioritized.length; i += 1) {
    if (drafts.length >= preferredCount) break;
    const seg = prioritized[i];
    const patternIdx = (variationSeed + i) % kb.competencyPatterns.length;
    const formulation = renderFormulation(seg, kb, patternIdx);

    // Cek redundansi terhadap draf yang sudah dibuat
    const isRedundant = drafts.some(
      (existing) =>
        computeJaccardSimilarity(existing.formulation, formulation) > 0.72
    );
    if (isRedundant) {
      redundancyFilteredCount += 1;
      continue;
    }

    const orderNum = drafts.length + 1;
    const shortTitleMat =
      seg.material.length > 52
        ? `${seg.material.slice(0, 49).trim()}…`
        : seg.material;

    const draft: GeneratedTpDraft = {
      draftId: `draft-${Date.now()}-${orderNum}-${Math.random().toString(36).slice(2, 5)}`,
      code: `${baseCode}.${orderNum}`,
      title: `${capitalizeFirst(seg.verb)} ${shortTitleMat}`,
      formulation,
      targetCompetency: `${capitalizeFirst(seg.verb)} (${seg.bloomLevel} · ${seg.domain})`,
      materialScope: seg.scope
        ? `${seg.material} (Cakupan: ${seg.scope})`
        : seg.material,
      achievementIndicator: renderIndicator(seg, kb),
      complexity: seg.complexity,
      bloomLevel: seg.bloomLevel,
      soloLevel: seg.soloLevel,
      suggestedOrder: orderNum,
      cpId: cp.cpId,
      cpVersion: cp.version,
      curriculumId: cp.curriculumId,
      subjectId: cp.subjectId,
      phase: cp.phase,
      element: cp.element,
      status: 'DRAFT_GENERATED',
      patternIndex: patternIdx,
      unidentifiedParts: [],
      validationWarnings: [],
      prerequisiteNote: seg.prerequisiteHint,
    };

    const warnings = validateGeneratedTpDraft(draft, kb);
    draft.validationWarnings = warnings;
    if (warnings.length > 0) {
      draft.status = 'NEEDS_REVIEW';
    }

    drafts.push(draft);
  }

  let quantityAdjustmentNote: string | null = null;
  if (drafts.length < preferredCount) {
    quantityAdjustmentNote = `Preferensi ${preferredCount} TP disesuaikan secara otomatis menjadi ${drafts.length} TP karena lingkup materi pada CP ini hanya mendukung ${drafts.length} pemecahan kompetensi yang tidak redundan.`;
  }

  return {
    analysis,
    drafts,
    quantityAdjustmentNote,
    redundancyFilteredCount,
  };
}

/**
 * Menghasilkan variasi rumusan alternatif berbasis pola kompetensi berikutnya pada Knowledge Base.
 */
export function generateAlternativeTpDraftFormulation(
  draft: GeneratedTpDraft,
  kb: PedagogicalKnowledgeBaseState
): GeneratedTpDraft {
  const nextPatternIdx = (draft.patternIndex + 1) % kb.competencyPatterns.length;
  const pattern = kb.competencyPatterns[nextPatternIdx];
  const verbWord =
    draft.targetCompetency.split('(')[0]?.trim().toLowerCase() || 'memahami';
  const cleanMaterial = draft.materialScope
    .replace(/\s*\(Cakupan:.*\)$/i, '')
    .trim();

  const nextFormulation = pattern.template
    .replace('{verb}', verbWord)
    .replace('{material}', cleanMaterial)
    .replace('{contextSuffix}', '')
    .replace(/\s+/g, ' ')
    .trim();

  const updated: GeneratedTpDraft = {
    ...draft,
    formulation: nextFormulation,
    patternIndex: nextPatternIdx,
  };
  updated.validationWarnings = validateGeneratedTpDraft(updated, kb);
  return updated;
}

export function formatSoloLabel(solo: SoloLevel): string {
  switch (solo) {
    case 'PRESTRUCTURAL':
      return 'Prastruktural';
    case 'UNISTRUCTURAL':
      return 'Unistruktural';
    case 'MULTISTRUCTURAL':
      return 'Multistruktural';
    case 'RELATIONAL':
      return 'Relasional';
    case 'EXTENDED_ABSTRACT':
      return 'Abstrak Diperluas';
  }
}

export function formatBloomLabel(bloom: BloomLevel): string {
  switch (bloom) {
    case 'C1':
      return 'C1 (Mengingat)';
    case 'C2':
      return 'C2 (Memahami)';
    case 'C3':
      return 'C3 (Menerapkan)';
    case 'C4':
      return 'C4 (Menganalisis)';
    case 'C5':
      return 'C5 (Mengevaluasi)';
    case 'C6':
      return 'C6 (Mencipta)';
  }
}

export function formatComplexityLabel(level: ComplexityLevel): string {
  switch (level) {
    case 'DASAR':
      return 'Dasar';
    case 'MENENGAH':
      return 'Menengah';
    case 'LANJUT':
      return 'Lanjut';
  }
}
