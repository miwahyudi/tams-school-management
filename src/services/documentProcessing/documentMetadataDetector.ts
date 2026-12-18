import type {
  CurriculumEntity,
  CurriculumStructureEntry,
  SubjectEntity,
} from '../../types/curriculum';
import type {
  CpContentAvailabilityStatus,
  CurriculumDocumentType,
  CurriculumMatchCandidate,
  DocumentMetadataDetectionResult,
  ExtractedPageContent,
  ExtractionMethod,
  MetadataDetectionSourceItem,
  MetadataFieldStatus,
  MetadataReviewStatus,
} from '../../types/documentImport';
import type { InstitutionLevel } from '../../types/domain';
import { getPhasesForInstitutionLevel } from '../curriculum/curriculumValidation';

export interface DetectMetadataParams {
  originalFilename: string;
  pages: ExtractedPageContent[];
  extractionMethod: ExtractionMethod;
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  structures: CurriculumStructureEntry[];
  installationLevel: InstitutionLevel;
}

const PRESERVE_ACRONYMS = new Set([
  'PAUD',
  'TK',
  'RA',
  'SD',
  'MI',
  'SMP',
  'MTs',
  'SMA',
  'MA',
  'SMK',
  'SLB',
  'CP',
  'TP',
  'ATP',
  'SKL',
  'SK',
  'BSKAP',
  'KEMENDIKBUDRISTEK',
  'KEMENDIKDASMEN',
  'IPAS',
  'PJOK',
  'PPKN',
  'P5',
  'K13',
  'KMR',
  'TAMS',
  'RI',
  'NO',
]);

function formatPageRangeLabel(pages: number[]): string {
  const uniq = Array.from(new Set(pages.filter((p) => p > 0))).sort(
    (a, b) => a - b
  );
  if (uniq.length === 0) return 'Tidak ditemukan di dokumen';
  if (uniq.length === 1) return `Halaman ${uniq[0]}`;

  const ranges: string[] = [];
  let start = uniq[0];
  let prev = uniq[0];
  for (let i = 1; i < uniq.length; i += 1) {
    if (uniq[i] === prev + 1) {
      prev = uniq[i];
    } else {
      ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
      start = uniq[i];
      prev = uniq[i];
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
  return `Halaman ${ranges.join(', ')}`;
}

function getRawPageLines(page: ExtractedPageContent): string[] {
  const text = (page.correctedText ?? page.text).trim();
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function getEffectivePageLines(page: ExtractedPageContent): string[] {
  const text = (page.correctedText ?? page.text).trim();
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/\|/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function getCleanPageText(page: ExtractedPageContent): string {
  return (page.correctedText ?? page.text)
    .replace(/\|/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function smartTitleCaseIfAllCaps(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const letters = cleaned.replace(/[^A-Za-zÀ-ÿ]/g, '');
  const upperCount = (cleaned.match(/[A-Z]/g) ?? []).length;
  const isMostlyUpper = letters.length > 8 && upperCount / letters.length > 0.78;
  if (!isMostlyUpper) return cleaned;

  const minorWords = new Set([
    'dan',
    'atau',
    'pada',
    'di',
    'ke',
    'dari',
    'untuk',
    'yang',
    'tentang',
    'dalam',
  ]);

  return cleaned
    .split(' ')
    .map((word, idx) => {
      const bare = word.replace(/^[,(."']+|[,).:"']+$/g, '');
      const upperBare = bare.toUpperCase();
      if (PRESERVE_ACRONYMS.has(upperBare) || /^[A-Z0-9./-]{3,}$/.test(bare) && /\d/.test(bare) && bare.includes('/')) {
        return word.toUpperCase();
      }
      if (/^[IVXLCDM]+$/i.test(bare) && bare.length <= 4 && idx > 0) {
        return word.toUpperCase();
      }
      const lower = word.toLowerCase();
      if (idx > 0 && minorWords.has(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function detectDocumentTitle(pages: ExtractedPageContent[]): {
  title: string;
  pages: number[];
  snippet: string;
  ambiguous: boolean;
} {
  if (pages.length === 0) {
    return { title: '', pages: [], snippet: '', ambiguous: false };
  }

  const p1Lines = getEffectivePageLines(pages[0]);
  const p2Lines = pages[1] ? getEffectivePageLines(pages[1]) : [];
  const combinedHeadLines = [...p1Lines.slice(0, 35), ...p2Lines.slice(0, 10)];
  const joinedP1 = p1Lines.slice(0, 28).join(' ');

  const truncateCleanly = (text: string, max = 320): string => {
    if (text.length <= max) return text;
    const cut = text.slice(0, max);
    const lastSpace = cut.lastIndexOf(' ');
    return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim();
  };

  // 1. Pola judul resmi Keputusan / Peraturan / Surat Keputusan ... TENTANG ...
  const decreeMatch = joinedP1.match(
    /((?:KEPUTUSAN|PERATURAN|SURAT\s+KEPUTUSAN)\s+(?:KEPALA|MENTERI)[\s\S]{10,240}?(?:TENTANG\s+[^.;:\n]{10,240}))/i
  );
  if (decreeMatch?.[1]) {
    const rawMatched = decreeMatch[1]
      .replace(/\s+DENGAN\s+RAHMAT\s+TUHAN[\s\S]*$/i, '')
      .replace(/\s+MENIMBANG[\s\S]*$/i, '')
      .replace(/\s+MENGINGAT[\s\S]*$/i, '');
    const tentangIdx = rawMatched.search(/\bTENTANG\b/i);
    let clean = rawMatched;
    if (tentangIdx >= 0) {
      const prefix = rawMatched.slice(0, tentangIdx);
      const aboutPart = rawMatched
        .slice(tentangIdx)
        .replace(
          /\s+(?:KEPALA\s+BADAN\s+STANDAR|KEPALA\s+BADAN|MENTERI\s+PENDIDIKAN|MENTERI\s+AGAMA|SALINAN\s+SESUAI)[\s\S]*$/i,
          ''
        );
      clean = `${prefix}${aboutPart}`;
    }
    clean = clean.replace(/\s+/g, ' ').trim();
    if (clean.length >= 15) {
      return {
        title: truncateCleanly(smartTitleCaseIfAllCaps(clean), 320),
        pages: [1],
        snippet: truncateCleanly(clean, 320),
        ambiguous: false,
      };
    }
  }

  // 2. Pola gabungan baris KEPUTUSAN / PERATURAN + NOMOR + TENTANG
  const headerStartIdx = p1Lines.findIndex((l) =>
    /^(?:KEPUTUSAN|PERATURAN|SURAT\s+KEPUTUSAN|PEDOMAN|PANDUAN|STANDAR|CAPAIAN\s+PEMBELAJARAN)\b/i.test(
      l
    )
  );
  if (headerStartIdx >= 0) {
    const collected: string[] = [];
    for (
      let i = headerStartIdx;
      i < Math.min(p1Lines.length, headerStartIdx + 8);
      i += 1
    ) {
      const l = p1Lines[i];
      if (
        /^(?:DENGAN\s+RAHMAT|MENIMBANG|MENGINGAT|MEMUTUSKAN|BAB\s+I|DAFTAR\s+ISI)/i.test(
          l
        )
      ) {
        break;
      }
      collected.push(l);
      if (/TENTANG\s+/i.test(collected.join(' ')) && l.length > 18) {
        const nextLine = p1Lines[i + 1];
        if (
          nextLine &&
          !/^(?:DENGAN\s+RAHMAT|MENIMBANG|MENGINGAT|MEMUTUSKAN|NOMOR|TAHUN|KEPALA\s+BADAN|MENTERI\s+PENDIDIKAN)/i.test(
            nextLine
          ) &&
          nextLine.length <= 90
        ) {
          collected.push(nextLine);
        }
        break;
      }
    }
    const merged = collected.join(' ').replace(/\s+/g, ' ').trim();
    if (merged.length >= 12) {
      return {
        title: truncateCleanly(smartTitleCaseIfAllCaps(merged), 320),
        pages: [1],
        snippet: truncateCleanly(merged, 320),
        ambiguous: false,
      };
    }
  }

  // 3. Heading lampiran atau heading bermakna pada halaman 1
  const rawP1Lines = getRawPageLines(pages[0]);
  const meaningfulHeading =
    pages[0].headings.find(
      (h) =>
        h.length >= 12 &&
        !/^(?:LAMPIRAN\s*[IVX0-9]*|BAB\s*[IVX0-9]+|HALAMAN\s*\d+)$/i.test(
          h.trim()
        )
    ) ??
    combinedHeadLines.find(
      (l, idx) =>
        l.length >= 14 &&
        l.length <= 160 &&
        !/^(?:LAMPIRAN\s*[IVX0-9]*|BAB\s*[IVX0-9]+|HALAMAN\s*\d+|NO\.?|MATA PELAJARAN|FASE\s+[A-F])$/i.test(
          l
        ) &&
        !(rawP1Lines[idx] ?? '').includes('|') &&
        !/^(?:peserta didik|pada akhir fase)\b/i.test(l)
    );

  if (meaningfulHeading) {
    return {
      title: smartTitleCaseIfAllCaps(meaningfulHeading).slice(0, 200),
      pages: [1],
      snippet: meaningfulHeading,
      ambiguous: true,
    };
  }

  return { title: '', pages: [], snippet: '', ambiguous: false };
}

function detectRegulationNumbers(pages: ExtractedPageContent[]): {
  primary: string;
  candidates: Array<{ value: string; pages: number[]; isHeaderContext: boolean }>;
} {
  const map = new Map<
    string,
    {
      value: string;
      pages: Set<number>;
      isHeaderContext: boolean;
      hasNonCitationHit: boolean;
    }
  >();

  const addCandidate = (
    raw: string,
    pageNum: number,
    isHeaderContext: boolean,
    isCitation: boolean
  ) => {
    const cleaned = raw.replace(/\s+/g, ' ').replace(/[.,;:]+$/, '').trim();
    if (cleaned.length < 4) return;
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(cleaned)) return;
    if (!/\d/.test(cleaned)) return;

    const key = cleaned.toUpperCase();
    const existing = map.get(key) ?? {
      value: cleaned,
      pages: new Set<number>(),
      isHeaderContext: false,
      hasNonCitationHit: false,
    };
    existing.pages.add(pageNum);
    if (isHeaderContext) existing.isHeaderContext = true;
    if (!isCitation) existing.hasNonCitationHit = true;
    map.set(key, existing);
  };

  let inCitationBlock = false;
  for (const page of pages) {
    const lines = getEffectivePageLines(page);
    lines.forEach((line, idx) => {
      if (/^(?:MENIMBANG|MENGINGAT)\b/i.test(line)) {
        inCitationBlock = true;
      } else if (/^(?:MEMUTUSKAN|MENETAPKAN|KESATU|LAMPIRAN)\b/i.test(line)) {
        inCitationBlock = false;
      }

      const isReferenceLine =
        inCitationBlock ||
        /\b(?:mencabut|mengingat|sebagaimana\s+(?:telah\s+)?diubah|diubah\s+dengan|dicabut|lembaran\s+negara|tambahan\s+lembaran\s+negara)\b/i.test(
          line
        );
      const isHeader =
        (page.pageNumber === 1 && idx < 22 && !isReferenceLine) ||
        (!isReferenceLine && /\bSALINAN\b|\bLAMPIRAN\s+[IVX0-9]+/i.test(line));

      // Pola slash resmi e.g. 046/H/KR/2025, 032/H/KR/2024, 12/M/2024
      const slashRegex =
        /\b(\d{1,4}\/[A-Z]{1,6}(?:\/[A-Z0-9.-]{1,8}){0,4}\/\d{4})\b/gi;
      let m: RegExpExecArray | null;
      while ((m = slashRegex.exec(line)) !== null) {
        addCandidate(m[1].toUpperCase(), page.pageNumber, isHeader, isReferenceLine);
      }

      // Pola NOMOR: ...
      const labeledRegex =
        /(?:NOMOR|NO\.?)\s*[:-]?\s*([A-Z0-9]{1,8}(?:\/[A-Z0-9.-]{1,10}){1,5}|\d{1,4}\s+TAHUN\s+\d{4})/gi;
      while ((m = labeledRegex.exec(line)) !== null) {
        addCandidate(m[1], page.pageNumber, isHeader, isReferenceLine);
      }
    });
  }

  const allEntries = Array.from(map.values());
  const nonCitationEntries = allEntries.filter((e) => e.hasNonCitationHit);
  const chosenPool =
    nonCitationEntries.length > 0 ? nonCitationEntries : allEntries;

  const list = chosenPool
    .map((item) => ({
      value: item.value,
      pages: Array.from(item.pages).sort((a, b) => a - b),
      isHeaderContext: item.isHeaderContext,
    }))
    .sort((a, b) => {
      if (a.isHeaderContext !== b.isHeaderContext) {
        return a.isHeaderContext ? -1 : 1;
      }
      const pDiff = (a.pages[0] ?? 999) - (b.pages[0] ?? 999);
      return pDiff !== 0 ? pDiff : a.value.localeCompare(b.value);
    });

  return {
    primary: list[0]?.value ?? '',
    candidates: list,
  };
}

function detectRegulationYears(
  pages: ExtractedPageContent[],
  primaryRegNumber: string,
  allRegNumbers: Array<{ value: string; pages: number[] }>
): {
  primaryYear: string;
  candidates: Array<{
    value: string;
    origin: 'NOMOR_REGULASI' | 'TANGGAL_PENETAPAN' | 'TEKS_DOKUMEN';
    pages: number[];
  }>;
  hasConflict: boolean;
  conflictNotes: string[];
} {
  const candidates: Array<{
    value: string;
    origin: 'NOMOR_REGULASI' | 'TANGGAL_PENETAPAN' | 'TEKS_DOKUMEN';
    pages: Set<number>;
  }> = [];

  const pushYear = (
    year: string,
    origin: 'NOMOR_REGULASI' | 'TANGGAL_PENETAPAN' | 'TEKS_DOKUMEN',
    pageNum: number
  ) => {
    if (!/^(?:19\d{2}|20\d{2})$/.test(year)) return;
    const found = candidates.find((c) => c.value === year && c.origin === origin);
    if (found) {
      found.pages.add(pageNum);
    } else {
      candidates.push({ value: year, origin, pages: new Set([pageNum]) });
    }
  };

  // 1. Dari nomor regulasi utama
  if (primaryRegNumber) {
    const match = primaryRegNumber.match(/\b(20\d{2}|19\d{2})\b/);
    if (match?.[1]) {
      const regPages =
        allRegNumbers.find((r) => r.value === primaryRegNumber)?.pages ?? [1];
      regPages.forEach((p) => pushYear(match[1], 'NOMOR_REGULASI', p));
    }
  }

  // 2. Dari tanggal penetapan / penerbitan & header dokumen (di luar blok Mengingat/Menimbang)
  let inCitationBlock = false;
  for (const page of pages) {
    const lines = getEffectivePageLines(page);
    for (const line of lines) {
      if (/^(?:MENIMBANG|MENGINGAT)\b/i.test(line)) {
        inCitationBlock = true;
      } else if (/^(?:MEMUTUSKAN|MENETAPKAN|KESATU|LAMPIRAN)\b/i.test(line)) {
        inCitationBlock = false;
      }

      if (inCitationBlock) continue;

      const enactmentMatch = line.match(
        /(?:ditetapkan|disahkan|diterbitkan)\s+(?:di\s+[A-Za-zÀ-ÿ\s]+)?(?:pada\s+tanggal\s+)?(?:\d{1,2}\s+[A-Za-z]+\s+)?(20\d{2})/i
      );
      if (enactmentMatch?.[1]) {
        pushYear(enactmentMatch[1], 'TANGGAL_PENETAPAN', page.pageNumber);
      }
      const cityDateMatch = line.match(
        /(?:Jakarta|Bandung|Yogyakarta|Surabaya|Semarang),\s*(?:pada\s+tanggal\s+)?\d{1,2}\s+(?:Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\s+(20\d{2})/i
      );
      if (cityDateMatch?.[1]) {
        pushYear(cityDateMatch[1], 'TANGGAL_PENETAPAN', page.pageNumber);
      }
      if (page.pageNumber <= 2) {
        const headerYearMatch = line.match(/\bNOMOR\s+\d+\s+TAHUN\s+(20\d{2})\b/i);
        if (headerYearMatch?.[1]) {
          pushYear(headerYearMatch[1], 'TEKS_DOKUMEN', page.pageNumber);
        }
      }
    }
  }

  const normalized = candidates.map((c) => ({
    value: c.value,
    origin: c.origin,
    pages: Array.from(c.pages).sort((a, b) => a - b),
  }));

  const regYears = new Set(
    normalized.filter((c) => c.origin === 'NOMOR_REGULASI').map((c) => c.value)
  );
  const enactmentYears = new Set(
    normalized
      .filter((c) => c.origin === 'TANGGAL_PENETAPAN')
      .map((c) => c.value)
  );
  const allUniqueYears = Array.from(new Set(normalized.map((c) => c.value)));

  const conflictNotes: string[] = [];
  let hasConflict = false;

  if (
    regYears.size > 0 &&
    enactmentYears.size > 0 &&
    !Array.from(regYears).some((y) => enactmentYears.has(y))
  ) {
    hasConflict = true;
    conflictNotes.push(
      `Tahun pada nomor regulasi (${Array.from(regYears).join(', ')}) berbeda dengan tanggal penetapan (${Array.from(enactmentYears).join(', ')}). Mohon konfirmasi tahun yang berlaku.`
    );
  } else if (allUniqueYears.length > 1) {
    hasConflict = true;
    conflictNotes.push(
      `Ditemukan lebih dari satu tahun regulasi (${allUniqueYears.join(', ')}) pada dokumen. Konfirmasikan tahun yang tepat.`
    );
  }

  const primaryYear =
    normalized.find((c) => c.origin === 'NOMOR_REGULASI')?.value ??
    normalized.find((c) => c.origin === 'TANGGAL_PENETAPAN')?.value ??
    normalized[0]?.value ??
    '';

  return {
    primaryYear,
    candidates: normalized,
    hasConflict,
    conflictNotes,
  };
}

function detectDocumentType(pages: ExtractedPageContent[]): {
  docType: CurriculumDocumentType | '';
  pages: number[];
  status: MetadataFieldStatus;
  evidence: string;
} {
  if (pages.length === 0) {
    return {
      docType: '',
      pages: [],
      status: 'BELUM_DITEMUKAN',
      evidence: '',
    };
  }

  const scores: Record<CurriculumDocumentType, { score: number; pages: Set<number>; cues: string[] }> = {
    KEPUTUSAN_CP: { score: 0, pages: new Set(), cues: [] },
    KEPUTUSAN_KURIKULUM: { score: 0, pages: new Set(), cues: [] },
    STRUKTUR_KURIKULUM: { score: 0, pages: new Set(), cues: [] },
    PANDUAN_PEMBELAJARAN: { score: 0, pages: new Set(), cues: [] },
    PANDUAN_ASESMEN: { score: 0, pages: new Set(), cues: [] },
    STANDAR_ISI: { score: 0, pages: new Set(), cues: [] },
    STANDAR_KOMPETENSI: { score: 0, pages: new Set(), cues: [] },
    SILABUS_INSTANSI: { score: 0, pages: new Set(), cues: [] },
    LAINNYA: { score: 0, pages: new Set(), cues: [] },
  };

  const addScore = (
    type: CurriculumDocumentType,
    pts: number,
    pageNum: number,
    cue: string
  ) => {
    scores[type].score += pts;
    scores[type].pages.add(pageNum);
    if (!scores[type].cues.includes(cue)) scores[type].cues.push(cue);
  };

  for (const page of pages) {
    const raw = (page.correctedText ?? page.text).toLowerCase();
    const weight = page.pageNumber <= 2 ? 2 : 1;

    if (raw.includes('capaian pembelajaran')) {
      addScore('KEPUTUSAN_CP', 3 * weight, page.pageNumber, 'Capaian Pembelajaran');
    }
    if (
      (raw.includes('keputusan') || raw.includes('bskap') || raw.includes('kepala badan')) &&
      raw.includes('capaian pembelajaran')
    ) {
      addScore('KEPUTUSAN_CP', 3 * weight, page.pageNumber, 'Keputusan/BSKAP CP');
    }
    if (/\bfase\s+(?:fondasi|[a-f])\b/i.test(raw) && raw.includes('elemen')) {
      addScore('KEPUTUSAN_CP', 2, page.pageNumber, 'Struktur Fase & Elemen');
    }

    if (
      (raw.includes('keputusan') || raw.includes('peraturan') || raw.includes('permendikbud')) &&
      raw.includes('kurikulum') &&
      !raw.includes('capaian pembelajaran')
    ) {
      addScore('KEPUTUSAN_KURIKULUM', 4 * weight, page.pageNumber, 'Keputusan/Peraturan Kurikulum');
    }

    if (raw.includes('struktur kurikulum')) {
      addScore('STRUKTUR_KURIKULUM', 4 * weight, page.pageNumber, 'Struktur Kurikulum');
    }
    if (raw.includes('alokasi waktu') && raw.includes('intrakurikuler')) {
      addScore('STRUKTUR_KURIKULUM', 2, page.pageNumber, 'Alokasi Intrakurikuler');
    }

    if (/\bpanduan(?:\s+pembelajaran\s+dan)?\s+asesmen\b/i.test(raw)) {
      addScore('PANDUAN_ASESMEN', 6 * weight, page.pageNumber, 'Panduan Asesmen');
    } else if (raw.includes('panduan pembelajaran')) {
      addScore('PANDUAN_PEMBELAJARAN', 5 * weight, page.pageNumber, 'Panduan Pembelajaran');
    }
    if (raw.includes('modul ajar') || raw.includes('alur tujuan pembelajaran')) {
      addScore('PANDUAN_PEMBELAJARAN', 2, page.pageNumber, 'Modul Ajar / ATP');
    }
    if (raw.includes('asesmen formatif') && raw.includes('asesmen sumatif')) {
      addScore('PANDUAN_ASESMEN', 2, page.pageNumber, 'Asesmen Formatif & Sumatif');
    }

    if (raw.includes('standar isi')) {
      addScore('STANDAR_ISI', 5 * weight, page.pageNumber, 'Standar Isi');
    }
    if (raw.includes('standar kompetensi lulusan') || /\bskl\b/i.test(raw)) {
      addScore('STANDAR_KOMPETENSI', 5 * weight, page.pageNumber, 'Standar Kompetensi Lulusan');
    }
    if (raw.includes('silabus') || raw.includes('rencana pelaksanaan pembelajaran')) {
      addScore('SILABUS_INSTANSI', 4 * weight, page.pageNumber, 'Silabus / RPP');
    }
    if (raw.includes('keputusan') || raw.includes('peraturan') || raw.includes('surat keputusan')) {
      addScore('LAINNYA', 1, page.pageNumber, 'Dokumen Regulasi');
    }
  }

  const ranked = (
    Object.entries(scores) as Array<
      [CurriculumDocumentType, { score: number; pages: Set<number>; cues: string[] }]
    >
  )
    .filter(([, v]) => v.score > 0)
    .sort((a, b) => b[1].score - a[1].score);

  if (ranked.length === 0) {
    return {
      docType: '',
      pages: [],
      status: 'BELUM_DITEMUKAN',
      evidence: '',
    };
  }

  const [topType, topData] = ranked[0];
  const second = ranked[1];
  const isCloseTie =
    second && topType !== 'KEPUTUSAN_CP' && second[1].score >= topData.score - 1;

  return {
    docType: topType,
    pages: Array.from(topData.pages).sort((a, b) => a - b),
    status:
      topData.score >= 4 && !isCloseTie ? 'TERDETEKSI' : 'PERLU_KONFIRMASI',
    evidence: topData.cues.slice(0, 3).join(', '),
  };
}

function detectExplicitCurriculumVersion(pages: ExtractedPageContent[]): {
  version: string;
  pages: number[];
  status: MetadataFieldStatus;
  snippet: string;
} {
  for (const page of pages) {
    const lines = getEffectivePageLines(page);
    for (const line of lines) {
      const labeledVer = line.match(
        /\bVersi\s*(?:Kurikulum|CP|Dokumen)?\s*[:\-–]?\s*(v?\d+(?:\.\d+){0,2}|[A-Za-z0-9.-]{2,15})\b/i
      );
      if (labeledVer?.[1]) {
        const val = /^\d/.test(labeledVer[1])
          ? `v${labeledVer[1]}`
          : labeledVer[1];
        return {
          version: val,
          pages: [page.pageNumber],
          status: 'TERDETEKSI',
          snippet: line.slice(0, 140),
        };
      }

      const semVer = line.match(/\b(v\d+\.\d+(?:\.\d+)?)\b/i);
      if (semVer?.[1]) {
        return {
          version: semVer[1].toLowerCase(),
          pages: [page.pageNumber],
          status: 'TERDETEKSI',
          snippet: line.slice(0, 140),
        };
      }

      const editionMatch = line.match(
        /\b(?:Edisi|Revisi)\s*(?:Ke-?)?\s*(\d{4}|\d+(?:\.\d+)?)\b/i
      );
      if (editionMatch?.[1]) {
        return {
          version: `Revisi ${editionMatch[1]}`,
          pages: [page.pageNumber],
          status: 'TERDETEKSI',
          snippet: line.slice(0, 140),
        };
      }
    }
  }

  return {
    version: '',
    pages: [],
    status: 'BELUM_DITEMUKAN',
    snippet: '',
  };
}

function isDecreeOrPreamblePage(cleanText: string): boolean {
  const hasDecreeKeywords =
    /\b(?:MENIMBANG|MENGINGAT|MEMUTUSKAN|MENETAPKAN|DITETAPKAN\s+DI)\b/i.test(
      cleanText
    ) ||
    /\b(?:KESATU|KEDUA|KETIGA|KEEMPAT|KELIMA|KEENAM|KETUJUH|KEDELAPAN)\s*:/i.test(
      cleanText
    ) ||
    (/\b(?:untuk\s+kelas\s+[IVX]+\s+sampai\s+dengan\s+kelas\s+[IVX]+)\b/i.test(
      cleanText
    ) &&
      /\b(?:program\s+paket|bentuk\s+lain\s+yang\s+sederajat)\b/i.test(
        cleanText
      ));

  if (!hasDecreeKeywords) return false;

  const hasActualCpTableOrElements =
    /\b(?:Lingkup\s+Capaian\s+Pembelajaran|Deskripsi\s+Lingkup\s+Capaian|Subelemen|Elemen\s*[:\-–]|Rumusan\s+CP|CP-[A-Z0-9]{2,12}-[A-F])\b/i.test(
      cleanText
    ) ||
    /\b(?:pada|di)\s+akhir\s+fase\s+(?:fondasi|[a-f])[\s,:-]+(?:peserta\s+didik|murid|anak|siswa)\b/i.test(
      cleanText
    );

  return !hasActualCpTableOrElements;
}

function stripRepeatedLampiranBanner(cleanText: string): string {
  return cleanText
    .replace(
      /SALINAN\s+LAMPIRAN\s+[IVX0-9]+[\s\S]{0,420}?TENTANG\s+CAPAIAN\s+PEMBELAJARAN\s+PADA\s+PENDIDIKAN\s+ANAK\s+USIA\s+DINI(?:,\s*JENJANG\s+PENDIDIKAN\s+DASAR)?(?:,?\s*DAN\s+JENJANG\s+PENDIDIKAN\s+MENENGAH)?/gi,
      ' '
    )
    .replace(
      /KEPUTUSAN\s+KEPALA\s+BADAN[\s\S]{0,260}?TENTANG\s+CAPAIAN\s+PEMBELAJARAN\s+PADA\s+PENDIDIKAN\s+ANAK\s+USIA\s+DINI(?:,\s*JENJANG\s+PENDIDIKAN\s+DASAR)?(?:,?\s*DAN\s+JENJANG\s+PENDIDIKAN\s+MENENGAH)?/gi,
      ' '
    )
    .trim();
}

function detectEducationLevels(pages: ExtractedPageContent[]): {
  declaredLevels: InstitutionLevel[];
  detectedCpLevels: InstitutionLevel[];
  levelPageRanges: Partial<Record<InstitutionLevel, number[]>>;
  declaredLevelPageRanges: Partial<Record<InstitutionLevel, number[]>>;
  scopePages: number[];
  cpPages: number[];
} {
  const declaredSet = new Set<InstitutionLevel>();
  const cpSet = new Set<InstitutionLevel>();
  const cpLevelPages: Record<InstitutionLevel, Set<number>> = {
    PAUD: new Set(),
    SD: new Set(),
    SMP: new Set(),
    SMA: new Set(),
  };
  const scopeLevelPages: Record<InstitutionLevel, Set<number>> = {
    PAUD: new Set(),
    SD: new Set(),
    SMP: new Set(),
    SMA: new Set(),
  };
  const scopePages = new Set<number>();
  const cpPages = new Set<number>();

  const registerScope = (lvl: InstitutionLevel, p: number) => {
    declaredSet.add(lvl);
    scopeLevelPages[lvl].add(p);
    scopePages.add(p);
  };

  const registerCp = (lvl: InstitutionLevel, p: number) => {
    cpSet.add(lvl);
    cpLevelPages[lvl].add(p);
    cpPages.add(p);
  };

  for (const page of pages) {
    const raw = getCleanPageText(page);
    const lines = getEffectivePageLines(page);

    // 1. CAKUPAN REGULASI (DeclaredEducationLevels): judul, preamble, diktum, header lampiran, daftar jenjang
    if (
      /\b(PAUD|PENDIDIKAN\s+ANAK\s+USIA\s+DINI|TAMAN\s+KANAK-KANAK|TK\/RA|RAUDHATUL\s+ATHFAL|FASE\s+FONDASI)\b/i.test(
        raw
      )
    ) {
      registerScope('PAUD', page.pageNumber);
    }

    const rawWithoutPaudTransition = raw.replace(
      /\b(?:dari|transisi)\s+PAUD\s+ke\s+SD\b/gi,
      ' '
    );
    if (
      /\b(PENDIDIKAN\s+DASAR|SD\/MI|SEKOLAH\s+DASAR|PAKET\s+A|\bSD\b|FASE\s+[ABC]\b)\b/i.test(
        rawWithoutPaudTransition
      )
    ) {
      registerScope('SD', page.pageNumber);
    }

    if (
      /\b(PENDIDIKAN\s+DASAR|SMP\/MTs|SEKOLAH\s+MENENGAH\s+PERTAMA|PAKET\s+B|\bSMP\b|FASE\s+D\b)\b/i.test(
        raw
      )
    ) {
      registerScope('SMP', page.pageNumber);
    }

    if (
      /\b(PENDIDIKAN\s+MENENGAH|SMA\/MA|SMK\/MAK|\bSMK\b|SEKOLAH\s+MENENGAH\s+ATAS|PAKET\s+C|\bSMA\b|FASE\s+[EF]\b)\b/i.test(
        raw
      )
    ) {
      registerScope('SMA', page.pageNumber);
    }

    // 2. KETERSEDIAAN KONTEN CP AKTUAL (DetectedCpEducationLevels)
    // Halaman batang tubuh keputusan / diktum tidak dihitung sebagai konten CP aktual.
    if (isDecreeOrPreamblePage(raw)) {
      continue;
    }

    const cpText = stripRepeatedLampiranBanner(raw);
    const cpLines = cpText
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    const effectiveCpLines = lines.filter(
      (l) =>
        !/^(?:SALINAN|LAMPIRAN\s+[IVX0-9]+|KEPUTUSAN\s+KEPALA\s+BADAN|NOMOR\s+\d+\/|TENTANG\b|CAPAIAN\s+PEMBELAJARAN\s+PADA\s+PENDIDIKAN)/i.test(
          l
        )
    );
    const rawLines = getRawPageLines(page);

    const hasOutcomeSentence = cpLines.some(
      (l) =>
        l.length >= 35 &&
        /\b(?:peserta\s+didik|anak|murid|siswa)\b/i.test(l)
    );
    const hasCpStructure =
      /\b(?:elemen|subelemen|lingkup\s+capaian\s+pembelajaran|capaian\s+pembelajaran|rumusan\s+cp)\b/i.test(
        cpText
      ) || rawLines.some((rl) => rl.includes('|'));

    // 2a. PAUD CP Aktual
    const hasPaudCpHeading =
      /\bCAPAIAN\s+PEMBELAJARAN\s+(?:FASE\s+FONDASI|PAUD|PENDIDIKAN\s+ANAK\s+USIA\s+DINI)\b/i.test(
        cpText
      );
    const hasPaudElements =
      /\b(?:NILAI\s+AGAMA\s+DAN\s+BUDI\s+PEKERTI|JATI\s+DIRI|DASAR-DASAR\s+LITERASI)\b/i.test(
        cpText
      ) &&
      (/\b(?:LINGKUP\s+CAPAIAN\s+PEMBELAJARAN|SUBELEMEN|ELEMEN)\b/i.test(
        cpText
      ) ||
        hasOutcomeSentence);
    const hasFaseFondasiSection =
      /\bFASE\s+FONDASI\b/i.test(cpText) &&
      (hasPaudElements ||
        hasOutcomeSentence ||
        /\b(?:PAUD|TAMAN\s+KANAK-KANAK|RAUDHATUL\s+ATHFAL)\b/i.test(cpText));

    if (hasPaudCpHeading || hasPaudElements || hasFaseFondasiSection) {
      registerCp('PAUD', page.pageNumber);
    }

    const hasPhaseTableCell = (phaseRegexBody: string): boolean => {
      const cellRegex = new RegExp(
        `^(?:\\d+\\.\\s*)?FASE\\s+${phaseRegexBody}(?:\\s*\\([^)]*\\))?$`,
        'i'
      );
      return rawLines.some(
        (rl) =>
          rl.includes('|') &&
          rl.split('|').some((cell) => cellRegex.test(cell.trim()))
      );
    };

    // 2b. SD CP Aktual (Fase A, B, C atau CP SD eksplisit — bukan penyebutan transisi/diktum/prosa berkolom)
    const hasSdStructuredPhase =
      effectiveCpLines.some((l) =>
        /^(?:\d+\.\s*)?FASE\s+[ABC]\s*(?:\(|:|–|-|$)/i.test(l)
      ) || hasPhaseTableCell('[ABC]');
    const hasSdEndOfPhaseOutcome =
      /\b(?:pada|di)\s+akhir\s+fase\s+[abc][\s,:-]+(?:peserta\s+didik|murid|anak|siswa)\b/i.test(
        cpText
      );
    const hasSdCpCode = /\bCP-[A-Z0-9]{2,12}-[ABC](?:-\d{1,3})?\b/i.test(cpText);
    const hasSdExplicitCpSection =
      /\b(?:JENJANG\s+SD(?:\/MI)?|CAPAIAN\s+PEMBELAJARAN\s+(?:SD|SD\/MI|SEKOLAH\s+DASAR))\b/i.test(
        cpText
      ) &&
      hasCpStructure &&
      hasOutcomeSentence;

    if (
      hasSdStructuredPhase ||
      hasSdEndOfPhaseOutcome ||
      hasSdCpCode ||
      hasSdExplicitCpSection
    ) {
      registerCp('SD', page.pageNumber);
    }

    // 2c. SMP CP Aktual (Fase D atau CP SMP eksplisit)
    const hasSmpStructuredPhase =
      effectiveCpLines.some((l) =>
        /^(?:\d+\.\s*)?FASE\s+D\s*(?:\(|:|–|-|$)/i.test(l)
      ) || hasPhaseTableCell('D');
    const hasSmpEndOfPhaseOutcome =
      /\b(?:pada|di)\s+akhir\s+fase\s+D[\s,:-]+(?:peserta\s+didik|murid|anak|siswa)\b/i.test(
        cpText
      );
    const hasSmpCpCode = /\bCP-[A-Z0-9]{2,12}-D(?:-\d{1,3})?\b/i.test(cpText);
    const hasSmpExplicitCpSection =
      /\b(?:JENJANG\s+SMP(?:\/MTs)?|CAPAIAN\s+PEMBELAJARAN\s+(?:SMP|SMP\/MTs|SEKOLAH\s+MENENGAH\s+PERTAMA))\b/i.test(
        cpText
      ) &&
      hasCpStructure &&
      hasOutcomeSentence;

    if (
      hasSmpStructuredPhase ||
      hasSmpEndOfPhaseOutcome ||
      hasSmpCpCode ||
      hasSmpExplicitCpSection
    ) {
      registerCp('SMP', page.pageNumber);
    }

    // 2d. SMA CP Aktual (Fase E, F atau CP SMA/SMK eksplisit)
    const hasSmaStructuredPhase =
      effectiveCpLines.some((l) =>
        /^(?:\d+\.\s*)?FASE\s+[EF]\s*(?:\(|:|–|-|$)/i.test(l)
      ) || hasPhaseTableCell('[EF]');
    const hasSmaEndOfPhaseOutcome =
      /\b(?:pada|di)\s+akhir\s+fase\s+[ef][\s,:-]+(?:peserta\s+didik|murid|anak|siswa)\b/i.test(
        cpText
      );
    const hasSmaCpCode = /\bCP-[A-Z0-9]{2,12}-[EF](?:-\d{1,3})?\b/i.test(cpText);
    const hasSmaExplicitCpSection =
      /\b(?:JENJANG\s+SMA(?:\/MA)?|JENJANG\s+SMK(?:\/MAK)?|CAPAIAN\s+PEMBELAJARAN\s+(?:SMA|SMK|SMA\/MA|SEKOLAH\s+MENENGAH\s+ATAS))\b/i.test(
        cpText
      ) &&
      hasCpStructure &&
      hasOutcomeSentence;

    if (
      hasSmaStructuredPhase ||
      hasSmaEndOfPhaseOutcome ||
      hasSmaCpCode ||
      hasSmaExplicitCpSection
    ) {
      registerCp('SMA', page.pageNumber);
    }
  }

  const order: InstitutionLevel[] = ['PAUD', 'SD', 'SMP', 'SMA'];
  const levelPageRanges: Partial<Record<InstitutionLevel, number[]>> = {};
  const declaredLevelPageRanges: Partial<Record<InstitutionLevel, number[]>> = {};
  order.forEach((lvl) => {
    const cpArr = Array.from(cpLevelPages[lvl]).sort((a, b) => a - b);
    if (cpArr.length > 0) levelPageRanges[lvl] = cpArr;
    const scopeArr = Array.from(scopeLevelPages[lvl]).sort((a, b) => a - b);
    if (scopeArr.length > 0) declaredLevelPageRanges[lvl] = scopeArr;
  });

  return {
    declaredLevels: order.filter((l) => declaredSet.has(l)),
    detectedCpLevels: order.filter((l) => cpSet.has(l)),
    levelPageRanges,
    declaredLevelPageRanges,
    scopePages: Array.from(scopePages).sort((a, b) => a - b),
    cpPages: Array.from(cpPages).sort((a, b) => a - b),
  };
}

/**
 * Validasi 1 (Terpisah dari ketersediaan konten CP):
 * Mencocokkan regulasi/dokumen dengan kurikulum terdaftar di CurriculumService
 * berdasarkan cakupan regulasi (DeclaredEducationLevels) & metadata kurikulum.
 */
function matchCurriculumsFromService(params: {
  pages: ExtractedPageContent[];
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  structures: CurriculumStructureEntry[];
  declaredLevels: InstitutionLevel[];
  detectedCpLevels: InstitutionLevel[];
  installationLevel: InstitutionLevel;
  regulationYear: string;
}): {
  matchedCurriculumId: string;
  candidates: CurriculumMatchCandidate[];
  status: MetadataFieldStatus;
  note: string;
} {
  const fullText = params.pages
    .map((p) => getCleanPageText(p).toLowerCase())
    .join('\n');

  const nonArchived = params.curriculums.filter((c) => !c.archived);
  const scopeLevels =
    params.declaredLevels.length > 0
      ? params.declaredLevels
      : params.detectedCpLevels;

  const scored = nonArchived
    .map((cur): CurriculumMatchCandidate | null => {
      // Jika dokumen mendeklarasikan jenjang secara eksplisit dan TIDAK mencakup jenjang kurikulum ini,
      // kurikulum tidak cocok otomatis (cegah false-match kurikulum SD untuk dokumen khusus PAUD).
      if (
        scopeLevels.length > 0 &&
        !scopeLevels.includes(cur.educationLevel) &&
        !params.detectedCpLevels.includes(cur.educationLevel)
      ) {
        return null;
      }

      let score = 0;
      const reasons: string[] = [];

      // 1. Kesesuaian cakupan regulasi / jenjang kurikulum
      if (params.declaredLevels.includes(cur.educationLevel)) {
        score += 40;
        reasons.push(
          `Cakupan regulasi mencakup jenjang ${cur.educationLevel}`
        );
      } else if (params.detectedCpLevels.includes(cur.educationLevel)) {
        score += 40;
        reasons.push(`Konten dokumen mencakup jenjang ${cur.educationLevel}`);
      } else if (
        scopeLevels.length === 0 &&
        cur.educationLevel === params.installationLevel
      ) {
        score += 20;
        reasons.push(
          `Selaras dengan jenjang instalasi (${params.installationLevel})`
        );
      }

      // 2. Nama / kode kurikulum dalam teks
      const nameTokens = cur.name
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 4);
      const matchedTokens = nameTokens.filter((w) => fullText.includes(w));
      if (fullText.includes(cur.name.toLowerCase())) {
        score += 30;
        reasons.push(`Nama "${cur.name}" tercantum di dokumen`);
      } else if (
        fullText.includes(cur.code.toLowerCase()) ||
        matchedTokens.length >= 2
      ) {
        score += 20;
        reasons.push(`Kecocokan istilah kurikulum (${cur.code})`);
      } else if (
        cur.name.toLowerCase().includes('merdeka') &&
        (fullText.includes('bskap') ||
          fullText.includes('fase') ||
          fullText.includes('capaian pembelajaran'))
      ) {
        score += 18;
        reasons.push('Selaras dengan kerangka Fase & CP Kurikulum Merdeka');
      }

      // 3. Tahun berlaku
      if (params.regulationYear) {
        const effStartYear = Number(cur.effectiveYear.slice(0, 4));
        const regYearNum = Number(params.regulationYear);
        if (cur.effectiveYear === params.regulationYear) {
          score += 20;
          reasons.push(`Tahun berlaku sama (${cur.effectiveYear})`);
        } else if (
          !Number.isNaN(effStartYear) &&
          !Number.isNaN(regYearNum) &&
          effStartYear <= regYearNum
        ) {
          score += 10;
          reasons.push(`Tahun berlaku aktif (${cur.effectiveYear})`);
        } else if (
          !Number.isNaN(effStartYear) &&
          !Number.isNaN(regYearNum) &&
          effStartYear >= regYearNum
        ) {
          score += 8;
          reasons.push(`Periode kurikulum (${cur.effectiveYear})`);
        }
      }

      // 4. Status aktif
      if (cur.status === 'AKTIF') {
        score += 10;
        reasons.push('Berstatus AKTIF di TAMS');
      }

      // 5. Kesesuaian struktur (fase & mata pelajaran)
      const curStructures = params.structures.filter(
        (st) => st.curriculumId === cur.id
      );
      const phasesForLevel = getPhasesForInstitutionLevel(cur.educationLevel);
      const phaseHit = phasesForLevel.some((ph) =>
        fullText.includes(ph.toLowerCase())
      );
      const subjectHits = curStructures.filter((st) => {
        const sub = params.subjects.find((s) => s.id === st.subjectId);
        return sub ? fullText.includes(sub.name.toLowerCase()) : false;
      }).length;
      if (phaseHit || subjectHits > 0) {
        score += 12;
        reasons.push(
          `Struktur cocok (${subjectHits > 0 ? `${subjectHits} mapel` : 'fase sesuai'})`
        );
      }

      return {
        curriculumId: cur.id,
        code: cur.code,
        name: cur.name,
        educationLevel: cur.educationLevel,
        effectiveYear: cur.effectiveYear,
        status: cur.status,
        score,
        reasons,
      };
    })
    .filter((item): item is CurriculumMatchCandidate => item !== null);

  const sorted = scored
    .filter((item) => item.score >= 30)
    .sort((a, b) => b.score - a.score);

  if (sorted.length === 0) {
    const scopeLabel =
      scopeLevels.length > 0 ? scopeLevels.join(', ') : 'tidak terdeteksi';
    return {
      matchedCurriculumId: '',
      candidates: [],
      status: 'BELUM_DITEMUKAN',
      note: `Tidak ada kurikulum pada instalasi ${params.installationLevel} yang cocok dengan cakupan regulasi (${scopeLabel}). Dokumen tetap dapat disimpan sebagai referensi regulasi.`,
    };
  }

  const top = sorted[0];
  const second = sorted[1];
  const isSingleStrongWinner =
    top.score >= 55 && (!second || top.score - second.score >= 15);

  if (isSingleStrongWinner) {
    return {
      matchedCurriculumId: top.curriculumId,
      candidates: sorted,
      status: 'HASIL_PENCOCOKAN',
      note: `Kurikulum cocok berdasarkan cakupan regulasi & metadata: ${top.code} — ${top.name} (${top.reasons.slice(0, 2).join('; ')}).`,
    };
  }

  return {
    matchedCurriculumId: top.curriculumId,
    candidates: sorted,
    status: 'PERLU_KONFIRMASI',
    note: `Ditemukan ${sorted.length} kandidat kurikulum yang relevan (${sorted
      .slice(0, 3)
      .map((c) => c.code)
      .join(', ')}). Konfirmasikan pilihan target.`,
  };
}

/**
 * Validasi 2 (Terpisah dari Curriculum Matching):
 * Memeriksa apakah file yang diunggah benar-benar memuat konten CP aktual
 * untuk jenjang instalasi TAMS yang terkunci.
 */
function evaluateCpContentAvailability(params: {
  installationLevel: InstitutionLevel;
  detectedCpLevels: InstitutionLevel[];
  declaredLevels: InstitutionLevel[];
  levelPageRanges: Partial<Record<InstitutionLevel, number[]>>;
}): {
  status: CpContentAvailabilityStatus;
  note: string;
} {
  if (params.detectedCpLevels.includes(params.installationLevel)) {
    const pages = params.levelPageRanges[params.installationLevel] ?? [];
    const multiNote =
      params.detectedCpLevels.length > 1
        ? ` (dokumen multi-jenjang: ${params.detectedCpLevels.join(', ')}; hanya CP ${params.installationLevel} yang diproses)`
        : '';
    return {
      status: 'CP_CONTENT_AVAILABLE',
      note: `Konten CP aktual untuk jenjang instalasi ${params.installationLevel} ditemukan (${formatPageRangeLabel(pages)})${multiNote}.`,
    };
  }

  const foundCpSummary =
    params.detectedCpLevels.length > 0
      ? `Konten CP aktual yang ditemukan hanya untuk jenjang: ${params.detectedCpLevels.join(', ')}.`
      : 'Tidak ditemukan bagian rumusan konten CP aktual pada file ini.';
  const scopeNote =
    params.declaredLevels.includes(params.installationLevel)
      ? ` Meskipun cakupan regulasi menyebut ${params.declaredLevels.join(', ')}, konten CP ${params.installationLevel} tidak tersedia pada file ini.`
      : '';

  return {
    status: 'NO_CP_CONTENT_FOR_INSTALLATION_LEVEL',
    note: `NO_CP_CONTENT_FOR_INSTALLATION_LEVEL: ${foundCpSummary}${scopeNote} Dokumen tetap dapat disimpan sebagai referensi regulasi, tetapi CP ${params.installationLevel} tidak boleh diekstrak atau diimpor.`,
  };
}

export function detectDocumentMetadata(
  params: DetectMetadataParams
): DocumentMetadataDetectionResult {
  const { pages, originalFilename, extractionMethod, installationLevel } = params;

  const lowOcrConfidencePages = pages
    .filter((p) => p.ocrApplied && (p.ocrConfidence ?? 0) < 75)
    .map((p) => p.pageNumber);

  const ocrConfidenceValues = pages
    .filter((p) => p.ocrApplied && p.ocrConfidence !== null)
    .map((p) => p.ocrConfidence as number);
  const avgOcrConfidence =
    ocrConfidenceValues.length > 0
      ? Math.round(
          ocrConfidenceValues.reduce((sum, v) => sum + v, 0) /
            ocrConfidenceValues.length
        )
      : null;

  const titleRes = detectDocumentTitle(pages);
  const regNumRes = detectRegulationNumbers(pages);
  const regYearRes = detectRegulationYears(
    pages,
    regNumRes.primary,
    regNumRes.candidates
  );
  const docTypeRes = detectDocumentType(pages);
  const versionRes = detectExplicitCurriculumVersion(pages);
  const levelRes = detectEducationLevels(pages);

  // Validasi 1 (Terpisah): Curriculum Matching berdasarkan cakupan regulasi & metadata
  const curriculumMatchRes = matchCurriculumsFromService({
    pages,
    curriculums: params.curriculums,
    subjects: params.subjects,
    structures: params.structures,
    declaredLevels: levelRes.declaredLevels,
    detectedCpLevels: levelRes.detectedCpLevels,
    installationLevel,
    regulationYear: regYearRes.primaryYear,
  });

  // Validasi 2 (Terpisah): CP Content Availability untuk jenjang instalasi TAMS
  const cpAvailabilityRes = evaluateCpContentAvailability({
    installationLevel,
    detectedCpLevels: levelRes.detectedCpLevels,
    declaredLevels: levelRes.declaredLevels,
    levelPageRanges: levelRes.levelPageRanges,
  });

  const conflicts: string[] = [...regYearRes.conflictNotes];

  if (regNumRes.candidates.length > 1) {
    conflicts.push(
      `Ditemukan ${regNumRes.candidates.length} nomor regulasi berbeda (${regNumRes.candidates
        .slice(0, 4)
        .map((r) => `${r.value} [Hal. ${r.pages.join(',')}]`)
        .join('; ')}). Pastikan nomor utama sudah tepat.`
    );
  }

  // Cek jika nama file mencantumkan tahun yang berbeda dengan tahun regulasi di dalam isi dokumen
  const filenameYearMatch = originalFilename.match(/(?:^|[^\d])(20\d{2})(?:[^\d]|$)/);
  if (
    filenameYearMatch?.[1] &&
    regYearRes.primaryYear &&
    filenameYearMatch[1] !== regYearRes.primaryYear
  ) {
    conflicts.push(
      `Nama file mencantumkan tahun ${filenameYearMatch[1]}, sedangkan isi regulasi tertulis tahun ${regYearRes.primaryYear}.`
    );
  }

  // Cek perbedaan cakupan regulasi vs konten CP aktual vs instalasi
  if (
    levelRes.declaredLevels.length > levelRes.detectedCpLevels.length &&
    levelRes.detectedCpLevels.length > 0
  ) {
    conflicts.push(
      `Cakupan regulasi menyebut jenjang ${levelRes.declaredLevels.join(', ')}, namun bagian CP aktual yang ditemukan pada file ini hanya ${levelRes.detectedCpLevels.join(', ')}.`
    );
  }

  if (cpAvailabilityRes.status === 'NO_CP_CONTENT_FOR_INSTALLATION_LEVEL') {
    conflicts.push(cpAvailabilityRes.note);
  }

  if (lowOcrConfidencePages.length > 0) {
    conflicts.push(
      `Hasil OCR lokal memiliki tingkat keyakinan rendah (< 75%) pada halaman ${lowOcrConfidencePages.join(', ')}. Periksa kembali metadata hasil deteksi.`
    );
  }

  const hasLowOcrOn = (pageList: number[]) =>
    pageList.some((p) => lowOcrConfidencePages.includes(p));

  const titleStatus: MetadataFieldStatus = !titleRes.title
    ? 'BELUM_DITEMUKAN'
    : titleRes.ambiguous || hasLowOcrOn(titleRes.pages)
      ? 'PERLU_KONFIRMASI'
      : 'TERDETEKSI';

  const regNumStatus: MetadataFieldStatus = !regNumRes.primary
    ? 'BELUM_DITEMUKAN'
    : regNumRes.candidates.length > 1 ||
        hasLowOcrOn(regNumRes.candidates[0]?.pages ?? [])
      ? 'PERLU_KONFIRMASI'
      : 'TERDETEKSI';

  const regYearStatus: MetadataFieldStatus = !regYearRes.primaryYear
    ? 'BELUM_DITEMUKAN'
    : regYearRes.hasConflict ||
        hasLowOcrOn(regYearRes.candidates[0]?.pages ?? [])
      ? 'PERLU_KONFIRMASI'
      : 'TERDETEKSI';

  const docTypeStatus: MetadataFieldStatus =
    docTypeRes.status === 'TERDETEKSI' && hasLowOcrOn(docTypeRes.pages)
      ? 'PERLU_KONFIRMASI'
      : docTypeRes.status;

  const versionStatus: MetadataFieldStatus = !versionRes.version
    ? 'BELUM_DITEMUKAN'
    : hasLowOcrOn(versionRes.pages)
      ? 'PERLU_KONFIRMASI'
      : 'TERDETEKSI';

  const levelStatus: MetadataFieldStatus =
    levelRes.declaredLevels.length === 0 &&
    levelRes.detectedCpLevels.length === 0
      ? 'BELUM_DITEMUKAN'
      : cpAvailabilityRes.status === 'NO_CP_CONTENT_FOR_INSTALLATION_LEVEL' ||
          (levelRes.declaredLevels.length > levelRes.detectedCpLevels.length &&
            levelRes.detectedCpLevels.length > 0) ||
          hasLowOcrOn(levelRes.cpPages)
        ? 'PERLU_KONFIRMASI'
        : 'TERDETEKSI';

  const cpAvailabilitySourceStatus: MetadataFieldStatus =
    cpAvailabilityRes.status === 'CP_CONTENT_AVAILABLE'
      ? hasLowOcrOn(levelRes.levelPageRanges[installationLevel] ?? [])
        ? 'PERLU_KONFIRMASI'
        : 'TERDETEKSI'
      : 'PERLU_KONFIRMASI';

  const sources: MetadataDetectionSourceItem[] = [
    {
      fieldKey: 'documentName',
      fieldLabel: 'Nama Dokumen',
      detectedValue: titleRes.title || 'Belum ditemukan pada isi dokumen',
      status: titleStatus,
      sourceLabel: formatPageRangeLabel(titleRes.pages),
      sourcePages: titleRes.pages,
      evidenceSnippet: titleRes.snippet || undefined,
    },
    {
      fieldKey: 'regulationNumber',
      fieldLabel: 'Nomor Regulasi / SK',
      detectedValue:
        regNumRes.primary || 'Tidak tercantum nomor regulasi pada dokumen',
      status: regNumStatus,
      sourceLabel: formatPageRangeLabel(regNumRes.candidates[0]?.pages ?? []),
      sourcePages: regNumRes.candidates[0]?.pages ?? [],
      note:
        regNumRes.candidates.length > 1
          ? `Kandidat lain: ${regNumRes.candidates
              .slice(1)
              .map((c) => c.value)
              .join(', ')}`
          : undefined,
    },
    {
      fieldKey: 'regulationYear',
      fieldLabel: 'Tahun Regulasi',
      detectedValue:
        regYearRes.primaryYear || 'Belum ditemukan tahun regulasi',
      status: regYearStatus,
      sourceLabel: formatPageRangeLabel(regYearRes.candidates[0]?.pages ?? []),
      sourcePages: regYearRes.candidates[0]?.pages ?? [],
      note: regYearRes.conflictNotes[0],
    },
    {
      fieldKey: 'documentType',
      fieldLabel: 'Jenis Dokumen',
      detectedValue: docTypeRes.docType || 'Belum teridentifikasi otomatis',
      status: docTypeStatus,
      sourceLabel: formatPageRangeLabel(docTypeRes.pages),
      sourcePages: docTypeRes.pages,
      evidenceSnippet: docTypeRes.evidence || undefined,
    },
    {
      fieldKey: 'curriculumVersion',
      fieldLabel: 'Versi Kurikulum / CP',
      detectedValue: versionRes.version || 'BELUM TERIDENTIFIKASI',
      status: versionStatus,
      sourceLabel: formatPageRangeLabel(versionRes.pages),
      sourcePages: versionRes.pages,
      evidenceSnippet: versionRes.snippet || undefined,
      note: !versionRes.version
        ? 'Tidak tercantum eksplisit di dokumen — isi atau pilih versi secara manual.'
        : undefined,
    },
    {
      fieldKey: 'targetCurriculumId',
      fieldLabel: 'Kurikulum Target TAMS (Matching)',
      detectedValue:
        curriculumMatchRes.candidates.find(
          (c) => c.curriculumId === curriculumMatchRes.matchedCurriculumId
        )?.code ?? 'Belum ada kecocokan pasti',
      status: curriculumMatchRes.status,
      sourceLabel:
        curriculumMatchRes.candidates.length > 0
          ? 'CurriculumService + Cakupan Regulasi'
          : 'CurriculumService',
      sourcePages:
        levelRes.scopePages.length > 0
          ? levelRes.scopePages
          : levelRes.cpPages.length > 0
            ? levelRes.cpPages
            : [1],
      note: curriculumMatchRes.note,
    },
    {
      fieldKey: 'educationLevels',
      fieldLabel: 'Jenjang Pendidikan',
      detectedValue:
        levelRes.detectedCpLevels.length > 0
          ? `Bagian CP Aktual: ${levelRes.detectedCpLevels.join(', ')}${levelRes.declaredLevels.length > 0 ? ` · Cakupan Regulasi: ${levelRes.declaredLevels.join(', ')}` : ''}`
          : levelRes.declaredLevels.length > 0
            ? `Cakupan Regulasi: ${levelRes.declaredLevels.join(', ')}`
            : 'Belum terdeteksi pada teks',
      status: levelStatus,
      sourceLabel: formatPageRangeLabel(
        levelRes.cpPages.length > 0 ? levelRes.cpPages : levelRes.scopePages
      ),
      sourcePages:
        levelRes.cpPages.length > 0 ? levelRes.cpPages : levelRes.scopePages,
      note: `Konfigurasi instalasi TAMS: ${installationLevel}`,
    },
    {
      fieldKey: 'cpContentAvailability',
      fieldLabel: `Ketersediaan Konten CP (${installationLevel})`,
      detectedValue: cpAvailabilityRes.status,
      status: cpAvailabilitySourceStatus,
      sourceLabel:
        cpAvailabilityRes.status === 'CP_CONTENT_AVAILABLE'
          ? formatPageRangeLabel(
              levelRes.levelPageRanges[installationLevel] ?? []
            )
          : levelRes.cpPages.length > 0
            ? formatPageRangeLabel(levelRes.cpPages)
            : 'Tidak ditemukan di dokumen',
      sourcePages:
        cpAvailabilityRes.status === 'CP_CONTENT_AVAILABLE'
          ? levelRes.levelPageRanges[installationLevel] ?? []
          : levelRes.cpPages,
      note: cpAvailabilityRes.note,
    },
  ];

  const allSourcePages = Array.from(
    new Set(sources.flatMap((s) => s.sourcePages))
  ).sort((a, b) => a - b);

  const detectedOrMatchedCount = [
    titleStatus,
    regNumStatus,
    regYearStatus,
    docTypeStatus,
    versionStatus,
    curriculumMatchRes.status,
    levelStatus,
  ].filter(
    (st) => st === 'TERDETEKSI' || st === 'HASIL_PENCOCOKAN'
  ).length;

  const baseConfidence = Math.round((detectedOrMatchedCount / 7) * 100);
  const detectionConfidence =
    avgOcrConfidence !== null
      ? Math.round((baseConfidence + avgOcrConfidence) / 2)
      : baseConfidence;

  const needsReview =
    conflicts.length > 0 ||
    [
      titleStatus,
      regNumStatus,
      regYearStatus,
      docTypeStatus,
      versionStatus,
      curriculumMatchRes.status,
      levelStatus,
    ].some((st) => st === 'PERLU_KONFIRMASI' || st === 'BELUM_DITEMUKAN');

  const metadataReviewStatus: MetadataReviewStatus = needsReview
    ? 'PERLU_TINJAUAN'
    : 'OTOMATIS_LENGKAP';

  const summaryParts: string[] = [];
  if (regNumRes.primary) summaryParts.push(`Regulasi ${regNumRes.primary}`);
  if (levelRes.detectedCpLevels.length > 0) {
    summaryParts.push(
      `Konten CP aktual: ${levelRes.detectedCpLevels.join(', ')}`
    );
  }
  if (levelRes.declaredLevels.length > 0) {
    summaryParts.push(
      `Cakupan regulasi: ${levelRes.declaredLevels.join(', ')}`
    );
  }
  if (cpAvailabilityRes.status === 'NO_CP_CONTENT_FOR_INSTALLATION_LEVEL') {
    summaryParts.push('Referensi regulasi (tanpa CP instalasi)');
  }
  if (pages.length > 0) summaryParts.push(`${pages.length} halaman`);

  return {
    documentTitle: titleRes.title,
    originalFilename,
    regulationNumber: regNumRes.primary,
    regulationNumberCandidates: regNumRes.candidates.map(({ value, pages: p }) => ({
      value,
      pages: p,
    })),
    regulationYear: regYearRes.primaryYear,
    regulationYearCandidates: regYearRes.candidates,
    documentType: docTypeRes.docType,
    curriculumVersion: versionRes.version,
    declaredEducationLevels: levelRes.declaredLevels,
    detectedCpEducationLevels: levelRes.detectedCpLevels,
    levelPageRanges: levelRes.levelPageRanges,
    declaredLevelPageRanges: levelRes.declaredLevelPageRanges,
    installationEducationLevel: installationLevel,
    cpContentAvailabilityStatus: cpAvailabilityRes.status,
    cpContentAvailabilityNote: cpAvailabilityRes.note,
    matchedCurriculumId: curriculumMatchRes.matchedCurriculumId,
    curriculumCandidates: curriculumMatchRes.candidates,
    curriculumMatchNote: curriculumMatchRes.note,
    sourcePages: allSourcePages.length > 0 ? allSourcePages : [1],
    extractionMethod,
    detectionConfidence,
    metadataReviewStatus,
    fieldStatuses: {
      documentName: titleStatus,
      regulationNumber: regNumStatus,
      regulationYear: regYearStatus,
      documentType: docTypeStatus,
      curriculumVersion: versionStatus,
      targetCurriculumId: curriculumMatchRes.status,
      educationLevels: levelStatus,
    },
    sources,
    conflicts,
    lowOcrConfidencePages,
    summaryDescription: summaryParts.join(' · '),
  };
}
