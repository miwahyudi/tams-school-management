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

const DECREE_LEADING_LINE_REGEX =
  /^(?:MENIMBANG|MENGINGAT|MEMPERHATIKAN|MEMUTUSKAN|MENETAPKAN|KESATU|KEDUA|KETIGA|KEEMPAT|KELIMA|KEENAM|KETUJUH|KEDELAPAN|KESEMBILAN|KESEPULUH|DITETAPKAN\s+DI|SALINAN|LAMPIRAN\s+[IVX0-9]+|KEPALA\s+BADAN\s+STANDAR)\b/i;

function isDecreeOrHeaderPage(page: ExtractedPageContent): boolean {
  const cleanText = (page.correctedText ?? page.text)
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const hasDecreeKeywords =
    /\b(?:MENIMBANG|MENGINGAT|MEMUTUSKAN|MENETAPKAN|DITETAPKAN\s+DI)\b/i.test(
      cleanText
    ) ||
    /\b(?:KESATU|KEDUA|KETIGA|KEEMPAT|KELIMA|KEENAM|KETUJUH|KEDELAPAN)\s*:/i.test(
      cleanText
    );
  if (!hasDecreeKeywords) return false;

  const hasActualCpContent =
    /\b(?:Lingkup\s+Capaian\s+Pembelajaran|Deskripsi\s+Lingkup\s+Capaian|Subelemen|Elemen\s*[:\-–]|Rumusan\s+CP|CP-[A-Z0-9]{2,12}-[A-F])\b/i.test(
      cleanText
    ) ||
    /\b(?:pada|di)\s+akhir\s+fase\s+(?:fondasi|[a-f])[\s,:-]+(?:peserta\s+didik|murid|anak|siswa)\b/i.test(
      cleanText
    );

  return !hasActualCpContent;
}

function isRepeatedLampiranBannerLine(line: string): boolean {
  return /^(?:SALINAN|LAMPIRAN\s+[IVX0-9]+|KEPUTUSAN\s+KEPALA\s+BADAN|NOMOR\s+\d+\/|TENTANG\b|CAPAIAN\s+PEMBELAJARAN\s+PADA\s+PENDIDIKAN\s+ANAK\s+USIA\s+DINI)/i.test(
    line.trim()
  );
}

function updateContextFromLine(line: string, ctx: RunningDocumentContext): void {
  const cleanLine = line.replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleanLine || isRepeatedLampiranBannerLine(cleanLine) || DECREE_LEADING_LINE_REGEX.test(cleanLine)) {
    return;
  }

  // Abaikan kalimat transisi PAUD ke SD agar tidak menggeser konteks ke jenjang SD
  const lineWithoutTransition = cleanLine.replace(
    /\b(?:dari|transisi|kesiapan)\s+PAUD\s+ke\s+SD\b/gi,
    ' '
  );

  // Deteksi jenjang eksplisit dari heading/struktur CP
  if (
    /^(?:\d+\.\s*)?(?:JENJANG|SATUAN PENDIDIKAN|CAPAIAN PEMBELAJARAN)\b/i.test(
      lineWithoutTransition
    ) ||
    /\b(SD\/MI|SMP\/MTs|SMA\/MA|SMK\/MAK|SEKOLAH DASAR|SEKOLAH MENENGAH PERTAMA|SEKOLAH MENENGAH ATAS)\b/i.test(
      lineWithoutTransition
    )
  ) {
    for (const lp of LEVEL_PATTERNS) {
      if (lp.regex.test(lineWithoutTransition)) {
        ctx.currentLevel = lp.level;
        ctx.detectedLevels.add(lp.level);
        break;
      }
    }
  }

  // Deteksi Mata Pelajaran
  const subjectMatch = cleanLine.match(
    /^(?:MATA PELAJARAN|MAPEL|BIDANG STUDI)\s*[:\-–]\s*(.+)$/i
  );
  if (subjectMatch?.[1]) {
    ctx.currentSubjectText = subjectMatch[1]
      .replace(/\(.*?\)\s*$/, '')
      .trim();
  } else {
    const cpHeadingSubject = cleanLine.match(
      /^CAPAIAN PEMBELAJARAN\s+(?:MATA PELAJARAN\s+)?([A-Za-zÀ-ÿ\s&(),-]{3,65})$/i
    );
    if (
      cpHeadingSubject?.[1] &&
      !/^(UMUM|PER ELEMEN|BERDASARKAN|JENJANG|FASE|TAHUN|KELAS|PENDIDIKAN|PADA|DI|YANG|TERSEBUT|MERUPAKAN|ADALAH|UNTUK|DALAM|SEBAGAI|DARI)\b/i.test(
        cpHeadingSubject[1].trim()
      ) &&
      !/\b(?:hingga|sampai|adalah|merupakan)\b/i.test(cpHeadingSubject[1])
    ) {
      ctx.currentSubjectText = cpHeadingSubject[1].trim();
    }
  }

  // Deteksi Fase hanya dari penanda struktur/outcome resmi, bukan penyebutan lintas-fase dalam paragraf pengantar
  const hasPhaseCell =
    line.includes('|') &&
    line
      .split('|')
      .some((cell) =>
        /^(?:\d+\.\s*)?FASE\s+(?:FONDASI|[A-F])(?:\s*\([^)]*\))?$/i.test(
          cell.trim()
        )
      );
  const isStructuredPhaseHeading =
    /^(?:\d+\.\s*)?(?:FASE\s+(?:FONDASI|[A-F]))\s*(?:\(|:|–|-|$)/i.test(
      cleanLine
    ) ||
    /^(?:pada|di)\s+akhir\s+fase\s+(?:fondasi|[a-f])[\s,:-]+(?:peserta\s+didik|murid|anak|siswa)\b/i.test(
      cleanLine
    ) ||
    hasPhaseCell;

  if (isStructuredPhaseHeading) {
    const phaseMatch = cleanLine.match(PHASE_REGEX);
    if (phaseMatch?.[1]) {
      const normalizedPhase = normalizePhaseString(phaseMatch[1]);
      ctx.currentPhase = normalizedPhase;
      const inferred = inferLevelFromPhase(normalizedPhase);
      if (inferred) {
        ctx.currentLevel = inferred;
        ctx.detectedLevels.add(inferred);
      }
    }
  }

  // Deteksi Tingkat/Kelas
  const gradeMatch = cleanLine.match(GRADE_REGEX);
  if (gradeMatch?.[1]) {
    ctx.currentGradeLevel = gradeMatch[1].trim();
  }

  // Deteksi Elemen (mendukung "Elemen: Bilangan" maupun heading "Elemen Bilangan")
  const elementMatch =
    cleanLine.match(/^ELEMEN\s*[:\-–]\s*(.+)$/i) ??
    (cleanLine.length <= 65 && !/[.?!]$/.test(cleanLine)
      ? cleanLine.match(/^ELEMEN\s+([A-Za-zÀ-ÿ0-9\s,&()/-]{2,55})$/i)
      : null);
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
    if (isDecreeOrHeaderPage(page)) {
      return { blocks, tpHints };
    }
    const effectiveText = (page.correctedText ?? page.text).trim();
    const lines = effectiveText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      updateContextFromLine(line, ctx);
      if (!line.includes('|')) continue;
      if (DECREE_LEADING_LINE_REGEX.test(line) || isRepeatedLampiranBannerLine(line)) {
        continue;
      }

      const cells = line
        .split('|')
        .map((c) => c.trim())
        .filter(Boolean);
      if (cells.length < 2) continue;

      // Lewati baris header tabel atau baris keputusan
      if (
        /^elemen$/i.test(cells[0]) ||
        /^capaian pembelajaran$/i.test(cells[cells.length - 1]) ||
        /^no\.?$/i.test(cells[0]) ||
        DECREE_LEADING_LINE_REGEX.test(cells[0])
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
        } else if (/^\d+\.?$/.test(cells[0]) || CP_CODE_REGEX.test(cells[0])) {
          element = cells[1];
          description = CP_CODE_REGEX.test(cells[0])
            ? `${cells[0]} ${cells[2]}`
            : cells[2];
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
      // Hindari false-positive pecahan kalimat prosa PDF dua kolom yang terpisah "|"
      if (
        cells.length === 2 &&
        !/^(?:pada|di)\s+akhir\s+fase|\b(?:peserta\s+didik|murid|siswa)\b/i.test(
          description
        ) &&
        !CP_CODE_REGEX.test(line) &&
        (element.length > 70 || /^[a-z]/.test(element))
      ) {
        continue;
      }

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
    if (isDecreeOrHeaderPage(page)) {
      return { blocks, tpHints };
    }
    const effectiveText = (page.correctedText ?? page.text).trim();
    const lines = effectiveText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (DECREE_LEADING_LINE_REGEX.test(line) || isRepeatedLampiranBannerLine(line)) {
        continue;
      }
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
      // Kasus A2: Label `Capaian Pembelajaran:` berdiri sendiri lalu rumusan di baris berikutnya
      const explicitCpHeaderOnly =
        /^(?:CAPAIAN PEMBELAJARAN|RUMUSAN CP|DESKRIPSI CP)\s*[:\-–]?$/i.test(
          line
        ) && i + 1 < lines.length;
      // Kasus B: Paragraf yang diawali kode CP, frasa "Pada akhir fase X, peserta didik/murid...", atau "Peserta didik/Murid..."
      const codePrefix = line.match(CP_CODE_REGEX);
      const isEndOfPhaseOutcomeSentence =
        /^(?:pada|di)\s+akhir\s+fase\s+(?:fondasi|[a-f])[\s,:-]+(?:peserta\s+didik|murid|anak|siswa)\b/i.test(
          line
        ) && line.length >= 35;
      const isStudentOutcomeSentence =
        /^(?:peserta\s+didik|murid|siswa)\b/i.test(line) && line.length >= 30;
      const isElementGuidedOutcome =
        Boolean(ctx.currentElement) &&
        line.length >= 45 &&
        !line.endsWith(':') &&
        !/^(JENJANG|MATA PELAJARAN|MAPEL|FASE|ELEMEN|BAB|LAMPIRAN|KELAS|NO\.?)\b/i.test(
          line
        ) &&
        /\b(?:peserta\s+didik|murid)\b/i.test(line);

      if (
        !explicitCp &&
        !explicitCpHeaderOnly &&
        !codePrefix &&
        !isEndOfPhaseOutcomeSentence &&
        !isStudentOutcomeSentence &&
        !isElementGuidedOutcome
      ) {
        continue;
      }

      let rawDesc = explicitCp
        ? explicitCp[1].trim()
        : explicitCpHeaderOnly
          ? ''
          : line;
      // Gabungkan baris lanjutan paragraf bila bukan heading/label baru
      let j = i + 1;
      while (
        j < lines.length &&
        !lines[j].includes('|') &&
        !/^(JENJANG|MATA PELAJARAN|MAPEL|FASE|ELEMEN|SUB\s*ELEMEN|CAPAIAN PEMBELAJARAN|RUMUSAN CP|DESKRIPSI CP|TUJUAN PEMBELAJARAN|TP|BAB|LAMPIRAN|KELAS|CP-)/i.test(
          lines[j]
        ) &&
        !/^(?:pada|di)\s+akhir\s+fase\b/i.test(lines[j]) &&
        !/^(?:peserta\s+didik|murid)\b/i.test(lines[j])
      ) {
        if (!rawDesc) {
          updateContextFromLine(lines[j], ctx);
        }
        rawDesc = rawDesc ? `${rawDesc} ${lines[j]}`.trim() : lines[j];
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
  /**
   * Jika false (misal NO_CP_CONTENT_FOR_INSTALLATION_LEVEL), ekstraksi kandidat CP
   * untuk jenjang instalasi diblokir ketat sehingga 0 kandidat CP masuk ke staging/impor.
   */
  allowLockedLevelExtraction?: boolean;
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
    let pageEndCtx: RunningDocumentContext = ctx;
    for (const parser of patternRegistry) {
      const parserCtx: RunningDocumentContext = {
        ...ctx,
        detectedLevels: new Set(ctx.detectedLevels),
      };
      const parsed = parser.parsePage(page, parserCtx);
      rawBlocks.push(...parsed.blocks);
      allTpHints.push(...parsed.tpHints);
      pageEndCtx = parserCtx;
    }
    ctx.currentLevel = pageEndCtx.currentLevel;
    ctx.currentPhase = pageEndCtx.currentPhase;
    ctx.currentGradeLevel = pageEndCtx.currentGradeLevel;
    ctx.currentSubjectText = pageEndCtx.currentSubjectText;
    ctx.currentElement = pageEndCtx.currentElement;
    pageEndCtx.detectedLevels.forEach((lvl) => ctx.detectedLevels.add(lvl));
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
  const allowExtractionForLockedLevel =
    params.allowLockedLevelExtraction !== false;

  let skippedOtherLevelCount = 0;
  const candidates: ExtractedCpCandidate[] = [];

  uniqueBlocks.forEach((block, index) => {
    if (!allowExtractionForLockedLevel) {
      if (block.detectedLevel && block.detectedLevel !== params.lockedLevel) {
        skippedOtherLevelCount += 1;
      }
      return;
    }

    const blockLevel = block.detectedLevel;
    const matchesLockedLevel =
      blockLevel === params.lockedLevel ||
      (blockLevel === null &&
        ((Boolean(block.phase) &&
          allowedPhasesForLockedLevel.includes(block.phase)) ||
          (!block.phase &&
            (ctx.detectedLevels.size === 0 ||
              ctx.detectedLevels.has(params.lockedLevel)))));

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
