import type {
  ExtractedCpCandidate,
  ExtractedPageContent,
  ExtractedTpHint,
  ExtractionMethod,
} from '../../types/documentImport';
import type { SubjectEntity } from '../../types/curriculum';
import type { InstitutionLevel } from '../../types/domain';
import { getPhasesForInstitutionLevel } from '../curriculum/curriculumValidation';

export interface AnalyzedCpBlock {
  sourcePage: number;
  detectedLevel: InstitutionLevel | null;
  phase: string;
  gradeLevelIfPresent: string;
  detectedSubjectText: string;
  element: string;
  codeFromSource: string | null;
  description: string;
  sourceSnippet: string;
  jpAllocationIfPresent: number | null;
  patternId: string;
  structuralScore: number;
}

export interface DocumentPatternParser {
  id: string;
  label: string;
  parsePage(
    page: ExtractedPageContent,
    context: RunningDocumentContext
  ): {
    blocks: AnalyzedCpBlock[];
    tpHints: ExtractedTpHint[];
  };
}

export interface RunningDocumentContext {
  currentLevel: InstitutionLevel | null;
  currentPhase: string;
  currentGradeLevel: string;
  currentSubjectText: string;
  currentElement: string;
  detectedLevels: Set<InstitutionLevel>;
}

const LEVEL_PATTERNS: Array<{ level: InstitutionLevel; regex: RegExp }> = [
  { level: 'PAUD', regex: /\b(PAUD|TK|RA|FASE\s+FONDASI)\b/i },
  {
    level: 'SD',
    regex: /\b(JENJANG\s+SD|SD\/MI|SEKOLAH\s+DASAR|\bSD\b|FASE\s+[ABC]\b)/i,
  },
  {
    level: 'SMP',
    regex:
      /\b(JENJANG\s+SMP|SMP\/MTs|SEKOLAH\s+MENENGAH\s+PERTAMA|\bSMP\b|FASE\s+D\b)/i,
  },
  {
    level: 'SMA',
    regex:
      /\b(JENJANG\s+SMA|SMA\/MA|SMK|SEKOLAH\s+MENENGAH\s+ATAS|\bSMA\b|FASE\s+[EF]\b)/i,
  },
];

const PHASE_REGEX = /\b(Fase\s+(?:Fondasi|[A-F]))\b/i;
const GRADE_REGEX =
  /\b(Kelas\s+(?:XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I|1[0-2]|[1-9]))\b/i;
const JP_REGEX = /\b(\d{1,2})\s*JP\b/i;
const CP_CODE_REGEX = /\b(CP-[A-Z0-9]{2,12}-[A-F](?:-\d{1,3})?)\b/i;

function inferLevelFromPhase(phase: string): InstitutionLevel | null {
  const norm = phase.toLowerCase();
  if (norm.includes('fondasi')) return 'PAUD';
  if (norm.endsWith(' a') || norm.endsWith(' b') || norm.endsWith(' c')) {
    return 'SD';
  }
  if (norm.endsWith(' d')) return 'SMP';
  if (norm.endsWith(' e') || norm.endsWith(' f')) return 'SMA';
  return null;
}

function normalizePhaseString(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  const parts = cleaned.split(' ');
  if (parts.length < 2) return cleaned;
  const second = parts[1].toLowerCase() === 'fondasi'
    ? 'Fondasi'
    : parts[1].toUpperCase();
  return `Fase ${second}`;
}

function updateContextFromLine(line: string, ctx: RunningDocumentContext): void {
  // Deteksi jenjang eksplisit
  if (/jenjang|satuan pendidikan|tingkat pendidikan|lampiran/i.test(line)) {
    for (const lp of LEVEL_PATTERNS) {
      if (lp.regex.test(line)) {
        ctx.currentLevel = lp.level;
        ctx.detectedLevels.add(lp.level);
        break;
      }
    }
  } else {
    for (const lp of LEVEL_PATTERNS) {
      if (
        /\b(SD\/MI|SMP\/MTs|SMA\/MA|SEKOLAH DASAR|SEKOLAH MENENGAH)\b/i.test(
          line
        ) &&
        lp.regex.test(line)
      ) {
        ctx.currentLevel = lp.level;
        ctx.detectedLevels.add(lp.level);
        break;
      }
    }
  }

  // Deteksi Mata Pelajaran
  const subjectMatch = line.match(
    /^(?:MATA PELAJARAN|MAPEL|BIDANG STUDI)\s*[:\-–]\s*(.+)$/i
  );
  if (subjectMatch?.[1]) {
    ctx.currentSubjectText = subjectMatch[1]
      .replace(/\(.*?\)\s*$/, '')
      .trim();
  } else {
    const cpHeadingSubject = line.match(
      /^CAPAIAN PEMBELAJARAN\s+(?:MATA PELAJARAN\s+)?([A-Za-zÀ-ÿ\s&(),-]{3,65})$/i
    );
    if (
      cpHeadingSubject?.[1] &&
      !/^(UMUM|PER ELEMEN|BERDASARKAN)/i.test(cpHeadingSubject[1].trim())
    ) {
      ctx.currentSubjectText = cpHeadingSubject[1].trim();
    }
  }

  // Deteksi Fase
  const phaseMatch = line.match(PHASE_REGEX);
  if (phaseMatch?.[1]) {
    const normalizedPhase = normalizePhaseString(phaseMatch[1]);
    ctx.currentPhase = normalizedPhase;
    const inferred = inferLevelFromPhase(normalizedPhase);
    if (inferred) {
      ctx.currentLevel = inferred;
      ctx.detectedLevels.add(inferred);
    }
  }

  // Deteksi Tingkat/Kelas
  const gradeMatch = line.match(GRADE_REGEX);
  if (gradeMatch?.[1]) {
    ctx.currentGradeLevel = gradeMatch[1].trim();
  }

  // Deteksi Elemen
  const elementMatch = line.match(/^ELEMEN\s*[:\-–]\s*(.+)$/i);
  if (elementMatch?.[1]) {
    ctx.currentElement = elementMatch[1].trim();
  }
}

/**
 * Pattern 1: Tabel 2–4 kolom (`Elemen | Capaian Pembelajaran` atau `Fase | Mapel | Elemen | Capaian Pembelajaran`)
 */
const tabularCpPattern: DocumentPatternParser = {
  id: 'PATTERN_TABULAR_CP',
  label: 'Format Tabel Struktur CP',
  parsePage(page, ctx) {
    const blocks: AnalyzedCpBlock[] = [];
    const tpHints: ExtractedTpHint[] = [];
    const effectiveText = (page.correctedText ?? page.text).trim();
    const lines = effectiveText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      updateContextFromLine(line, ctx);
      if (!line.includes('|')) continue;

      const cells = line
        .split('|')
        .map((c) => c.trim())
        .filter(Boolean);
      if (cells.length < 2) continue;

      // Lewati baris header tabel
      if (
        /^elemen$/i.test(cells[0]) ||
        /^capaian pembelajaran$/i.test(cells[cells.length - 1]) ||
        /^no\.?$/i.test(cells[0])
      ) {
        continue;
      }

      let phase = ctx.currentPhase;
      let subjectText = ctx.currentSubjectText;
      let element: string;
      let description: string;

      if (cells.length === 2) {
        element = cells[0];
        description = cells[1];
      } else if (cells.length === 3) {
        const firstPhase = cells[0].match(PHASE_REGEX);
        if (firstPhase) {
          phase = normalizePhaseString(firstPhase[1]);
          element = cells[1];
          description = cells[2];
        } else {
          subjectText = cells[0];
          element = cells[1];
          description = cells[2];
        }
      } else {
        const maybePhase = cells.find((c) => PHASE_REGEX.test(c));
        if (maybePhase) {
          const m = maybePhase.match(PHASE_REGEX);
          if (m) phase = normalizePhaseString(m[1]);
        }
        element = cells[cells.length - 2];
        description = cells[cells.length - 1];
      }

      if (/^tujuan pembelajaran/i.test(element) || /^TP-/i.test(description)) {
        tpHints.push({
          id: `tph-${page.pageNumber}-${tpHints.length + 1}`,
          sourcePage: page.pageNumber,
          detectedSubjectText: subjectText || 'Tidak terdeteksi',
          detectedPhase: phase || 'Tidak terdeteksi',
          text: description,
        });
        continue;
      }

      if (description.length < 25) continue;

      const codeMatch = `${element} ${description}`.match(CP_CODE_REGEX);
      const jpMatch = line.match(JP_REGEX);
      const inferredLevel = inferLevelFromPhase(phase) ?? ctx.currentLevel;
      if (inferredLevel) ctx.detectedLevels.add(inferredLevel);

      blocks.push({
        sourcePage: page.pageNumber,
        detectedLevel: inferredLevel,
        phase,
        gradeLevelIfPresent: ctx.currentGradeLevel,
        detectedSubjectText: subjectText,
        element: element.replace(CP_CODE_REGEX, '').trim(),
        codeFromSource: codeMatch ? codeMatch[1].toUpperCase() : null,
        description: description.replace(CP_CODE_REGEX, '').trim(),
        sourceSnippet: line,
        jpAllocationIfPresent: jpMatch ? Number(jpMatch[1]) : null,
        patternId: 'PATTERN_TABULAR_CP',
        structuralScore: 90,
      });
    }

    return { blocks, tpHints };
  },
};

/**
 * Pattern 2: Heading / Label Terstruktur (`Elemen: ...` diikuti `Capaian Pembelajaran: ...` atau paragraf peserta didik)
 */
const labeledParagraphPattern: DocumentPatternParser = {
  id: 'PATTERN_LABELED_PARAGRAPH',
  label: 'Format Heading & Paragraf Terstruktur',
  parsePage(page, ctx) {
    const blocks: AnalyzedCpBlock[] = [];
    const tpHints: ExtractedTpHint[] = [];
    const effectiveText = (page.correctedText ?? page.text).trim();
    const lines = effectiveText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (line.includes('|')) {
        updateContextFromLine(line, ctx);
        continue;
      }
      updateContextFromLine(line, ctx);

      // Tangkap hint TP eksplisit jika tercantum di dokumen
      const tpMatch = line.match(/^(?:TUJUAN PEMBELAJARAN|TP)\s*[:\-–]\s*(.+)$/i);
      if (tpMatch?.[1] && tpMatch[1].length >= 15) {
        tpHints.push({
          id: `tph-p-${page.pageNumber}-${tpHints.length + 1}`,
          sourcePage: page.pageNumber,
          detectedSubjectText: ctx.currentSubjectText || 'Tidak terdeteksi',
          detectedPhase: ctx.currentPhase || 'Tidak terdeteksi',
          text: tpMatch[1].trim(),
        });
        continue;
      }

      // Kasus A: Baris eksplisit `Capaian Pembelajaran: ...` atau `CP: ...`
      const explicitCp = line.match(
        /^(?:CAPAIAN PEMBELAJARAN|RUMUSAN CP|DESKRIPSI CP|CP)\s*[:\-–]\s*(.+)$/i
      );
      // Kasus B: Paragraf yang diawali kode CP atau frasa baku "Peserta didik ..." setelah konteks Elemen/Fase
      const codePrefix = line.match(CP_CODE_REGEX);
      const isStudentOutcomeSentence =
        /^peserta didik\b/i.test(line) && line.length >= 35;

      if (!explicitCp && !codePrefix && !isStudentOutcomeSentence) {
        continue;
      }

      let rawDesc = explicitCp ? explicitCp[1].trim() : line;
      // Gabungkan baris lanjutan paragraf bila bukan heading/label baru
      let j = i + 1;
      while (
        j < lines.length &&
        !lines[j].includes('|') &&
        !/^(JENJANG|MATA PELAJARAN|MAPEL|FASE|ELEMEN|CAPAIAN PEMBELAJARAN|TUJUAN PEMBELAJARAN|TP|BAB|CP-)/i.test(
          lines[j]
        ) &&
        !/^peserta didik\b/i.test(lines[j])
      ) {
        rawDesc = `${rawDesc} ${lines[j]}`.trim();
        j += 1;
      }
      i = j - 1;

      if (rawDesc.length < 25) continue;

      const foundCode = rawDesc.match(CP_CODE_REGEX) ?? codePrefix;
      const cleanDesc = rawDesc
        .replace(CP_CODE_REGEX, '')
        .replace(/^[:\-–.\s]+/, '')
        .trim();
      const jpMatch = rawDesc.match(JP_REGEX);
      const inferredLevel =
        inferLevelFromPhase(ctx.currentPhase) ?? ctx.currentLevel;
      if (inferredLevel) ctx.detectedLevels.add(inferredLevel);

      blocks.push({
        sourcePage: page.pageNumber,
        detectedLevel: inferredLevel,
        phase: ctx.currentPhase,
        gradeLevelIfPresent: ctx.currentGradeLevel,
        detectedSubjectText: ctx.currentSubjectText,
        element: ctx.currentElement,
        codeFromSource: foundCode ? foundCode[1].toUpperCase() : null,
        description: cleanDesc,
        sourceSnippet: rawDesc,
        jpAllocationIfPresent: jpMatch ? Number(jpMatch[1]) : null,
        patternId: 'PATTERN_LABELED_PARAGRAPH',
        structuralScore: explicitCp || foundCode ? 88 : 80,
      });
    }

    return { blocks, tpHints };
  },
};

const patternRegistry: DocumentPatternParser[] = [
  tabularCpPattern,
  labeledParagraphPattern,
];

/**
 * Ekstensibilitas modular: pola struktur dokumen baru dapat didaftarkan
 * tanpa mengubah mesin inti DocumentStructureAnalyzer.
 */
export function registerDocumentPatternParser(
  parser: DocumentPatternParser
): () => void {
  patternRegistry.push(parser);
  return () => {
    const idx = patternRegistry.findIndex((p) => p.id === parser.id);
    if (idx >= 0) patternRegistry.splice(idx, 1);
  };
}

export function matchSubjectFromCurriculumService(
  detectedSubjectText: string,
  subjects: SubjectEntity[]
): SubjectEntity | null {
  const norm = detectedSubjectText.trim().toLowerCase();
  if (!norm) return null;

  // 1. Cocokkan kode atau nama persis
  const exact = subjects.find(
    (s) =>
      !s.archived &&
      (s.code.trim().toLowerCase() === norm ||
        s.name.trim().toLowerCase() === norm)
  );
  if (exact) return exact;

  // 2. Cocokkan nama dasar (misal "IPAS" cocok dengan "Ilmu Pengetahuan Alam dan Sosial (IPAS)")
  const aliasMatch = subjects.find((s) => {
    if (s.archived) return false;
    const subName = s.name.toLowerCase();
    const subCode = s.code.toLowerCase();
    if (norm.length >= 3 && subName.includes(norm)) return true;
    if (subName.length >= 4 && norm.includes(subName)) return true;
    if (subCode.length >= 3 && new RegExp(`\\b${subCode}\\b`, 'i').test(norm)) {
      return true;
    }
    return false;
  });

  return aliasMatch ?? null;
}

export interface AnalyzeDocumentParams {
  documentId: string;
  targetCurriculumId: string;
  curriculumVersion: string;
  lockedLevel: InstitutionLevel;
  pages: ExtractedPageContent[];
  subjects: SubjectEntity[];
  extractionMethod: ExtractionMethod;
}

export interface AnalyzeDocumentOutput {
  detectedLevels: InstitutionLevel[];
  skippedOtherLevelCount: number;
  candidates: ExtractedCpCandidate[];
  tpHints: ExtractedTpHint[];
}

export function analyzeDocumentStructure(
  params: AnalyzeDocumentParams
): AnalyzeDocumentOutput {
  const ctx: RunningDocumentContext = {
    currentLevel: null,
    currentPhase: '',
    currentGradeLevel: '',
    currentSubjectText: '',
    currentElement: '',
    detectedLevels: new Set<InstitutionLevel>(),
  };

  const rawBlocks: AnalyzedCpBlock[] = [];
  const allTpHints: ExtractedTpHint[] = [];

  for (const page of params.pages) {
    for (const parser of patternRegistry) {
      const parsed = parser.parsePage(page, ctx);
      rawBlocks.push(...parsed.blocks);
      allTpHints.push(...parsed.tpHints);
    }
  }

  // Deduplikasi blok identik pada halaman yang sama
  const seenKey = new Set<string>();
  const uniqueBlocks = rawBlocks.filter((b) => {
    const key = `${b.sourcePage}::${b.description.slice(0, 80).toLowerCase()}`;
    if (seenKey.has(key)) return false;
    seenKey.add(key);
    return true;
  });

  const allowedPhasesForLockedLevel = getPhasesForInstitutionLevel(
    params.lockedLevel
  );

  let skippedOtherLevelCount = 0;
  const candidates: ExtractedCpCandidate[] = [];

  uniqueBlocks.forEach((block, index) => {
    const blockLevel = block.detectedLevel;
    const matchesLockedLevel =
      blockLevel === params.lockedLevel ||
      (blockLevel === null &&
        (!block.phase || allowedPhasesForLockedLevel.includes(block.phase)));

    if (!matchesLockedLevel) {
      skippedOtherLevelCount += 1;
      return;
    }

    const matchedSubject = matchSubjectFromCurriculumService(
      block.detectedSubjectText,
      params.subjects
    );

    const pageObj = params.pages.find(
      (p) => p.pageNumber === block.sourcePage
    );
    const ocrConf = pageObj?.ocrApplied ? pageObj.ocrConfidence : null;
    const confidenceScore =
      ocrConf !== null
        ? Math.round((ocrConf + block.structuralScore) / 2)
        : block.structuralScore;

    const internalId = `extcp-${params.documentId.slice(-6)}-${Date.now().toString(36)}-${index + 1}`;
    const fallbackInternalCode = `CP-IMP-${String(index + 1).padStart(2, '0')}`;

    candidates.push({
      id: internalId,
      sourceDocumentId: params.documentId,
      codeFromSource: block.codeFromSource,
      codeForImport: block.codeFromSource ?? fallbackInternalCode,
      curriculumId: params.targetCurriculumId,
      subjectId: matchedSubject ? matchedSubject.id : null,
      detectedSubjectText: block.detectedSubjectText || 'Tidak terdeteksi',
      detectedLevel: blockLevel ?? params.lockedLevel,
      phase: block.phase || allowedPhasesForLockedLevel[0] || 'Fase A',
      gradeLevelIfPresent: block.gradeLevelIfPresent,
      element: block.element,
      description: block.description,
      version: params.curriculumVersion || 'v1.0',
      sourcePage: block.sourcePage,
      sourceSnippet: block.sourceSnippet,
      extractionMethod: pageObj?.ocrApplied
        ? 'PDF_OCR_TESSERACT'
        : params.extractionMethod,
      extractionStatus: matchedSubject ? 'PENDING_REVIEW' : 'NEEDS_MAPPING',
      confidenceScore,
      jpAllocationIfPresent: block.jpAllocationIfPresent,
      validationIssues: [],
      isDuplicate: false,
      duplicateCpId: null,
      importedCpId: null,
      importedAt: null,
      reviewNote: '',
    });
  });

  return {
    detectedLevels: Array.from(ctx.detectedLevels),
    skippedOtherLevelCount,
    candidates,
    tpHints: allTpHints,
  };
}
