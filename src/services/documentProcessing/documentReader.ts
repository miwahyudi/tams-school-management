import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { createWorker } from 'tesseract.js';
import type {
  DocumentFormat,
  ExtractedPageContent,
  OcrProgressUpdate,
} from '../../types/documentImport';

if (typeof pdfWorkerUrl === 'string' && pdfWorkerUrl.length > 0) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const SUPPORTED_EXTENSIONS = ['.pdf', '.docx'] as const;

export interface FileValidationResult {
  ok: boolean;
  detectedExtension?: '.pdf' | '.docx';
  error?: string;
}

export function validateUploadedFile(file: File | null): FileValidationResult {
  if (!file) {
    return { ok: false, error: 'Pilih file PDF atau DOCX terlebih dahulu.' };
  }
  const lowerName = file.name.toLowerCase();
  const isPdf =
    lowerName.endsWith('.pdf') || file.type === 'application/pdf';
  const isDocx =
    lowerName.endsWith('.docx') ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  if (!isPdf && !isDocx) {
    return {
      ok: false,
      error: `Format file "${file.name}" tidak didukung. Hanya file PDF (.pdf) dan DOCX (.docx) yang diizinkan.`,
    };
  }

  if (file.size === 0) {
    return {
      ok: false,
      error: 'File kosong (0 byte) atau rusak dan tidak dapat dibaca.',
    };
  }

  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return {
      ok: false,
      error: `Ukuran file ${sizeMb} MB melebihi batas maksimal 10 MB untuk pemrosesan lokal.`,
    };
  }

  return {
    ok: true,
    detectedExtension: isPdf ? '.pdf' : '.docx',
  };
}

export interface DocumentReadResult {
  ok: boolean;
  fileFormat: DocumentFormat;
  pageCount: number;
  hasTextLayer: boolean;
  ocrRequired: boolean;
  pages: ExtractedPageContent[];
  errorMessage?: string;
}

interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
}

function detectHeadingsFromLines(lines: string[]): string[] {
  const headingPatterns = [
    /^(BAB|BAGIAN|LAMPIRAN)\s+[A-Z0-9IVX]+/i,
    /^(JENJANG|SATUAN PENDIDIKAN)\s*[:\-–]?/i,
    /^(MATA PELAJARAN|MAPEL)\s*[:\-–]/i,
    /^FASE\s+(FONDASI|[A-F])\b/i,
    /^(CAPAIAN PEMBELAJARAN|TUJUAN PEMBELAJARAN|ELEMEN)\b/i,
  ];

  const headings: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.length > 140) continue;
    const isAllCapsHeading =
      line.length >= 4 &&
      line.length <= 75 &&
      line === line.toUpperCase() &&
      /[A-Z]/.test(line);
    if (
      isAllCapsHeading ||
      headingPatterns.some((pattern) => pattern.test(line))
    ) {
      headings.push(line);
    }
  }
  return Array.from(new Set(headings));
}

function reconstructLinesAndTablesFromPdfItems(
  items: PositionedTextItem[]
): { lines: string[]; tableRows: string[][] } {
  if (items.length === 0) return { lines: [], tableRows: [] };

  // Urutkan dari atas ke bawah (Y menurun di koordinat PDF), lalu kiri ke kanan (X menaik)
  const sorted = [...items].sort((a, b) => {
    const dy = b.y - a.y;
    if (Math.abs(dy) > 3.5) return dy;
    return a.x - b.x;
  });

  const groupedRows: PositionedTextItem[][] = [];
  for (const item of sorted) {
    const lastRow = groupedRows[groupedRows.length - 1];
    if (lastRow && Math.abs(lastRow[0].y - item.y) <= 3.5) {
      lastRow.push(item);
    } else {
      groupedRows.push([item]);
    }
  }

  const lines: string[] = [];
  const tableRows: string[][] = [];

  for (const row of groupedRows) {
    row.sort((a, b) => a.x - b.x);
    const cells: string[] = [];
    let currentCell = '';
    let prevX: number | null = null;

    for (const piece of row) {
      const text = piece.str.trim();
      if (!text) continue;
      if (prevX !== null && piece.x - prevX > 55) {
        if (currentCell.trim()) cells.push(currentCell.trim());
        currentCell = text;
      } else {
        currentCell = currentCell ? `${currentCell} ${text}` : text;
      }
      prevX = piece.x + text.length * 4.2;
    }
    if (currentCell.trim()) cells.push(currentCell.trim());

    if (cells.length >= 2) {
      tableRows.push(cells);
      lines.push(cells.join(' | '));
    } else if (cells.length === 1) {
      lines.push(cells[0]);
    }
  }

  return { lines, tableRows };
}

export async function readDigitalPdfBuffer(
  buffer: ArrayBuffer
): Promise<DocumentReadResult> {
  try {
    const bytes = new Uint8Array(buffer.slice(0));
    const loadingTask = pdfjsLib.getDocument({ data: bytes });
    const pdfDoc = await loadingTask.promise;
    const pageCount = pdfDoc.numPages;

    if (pageCount <= 0) {
      return {
        ok: false,
        fileFormat: 'PDF_DIGITAL',
        pageCount: 0,
        hasTextLayer: false,
        ocrRequired: false,
        pages: [],
        errorMessage: 'Dokumen PDF tidak memiliki halaman yang dapat dibaca.',
      };
    }

    const pages: ExtractedPageContent[] = [];
    let pagesWithText = 0;

    for (let pageNum = 1; pageNum <= pageCount; pageNum += 1) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const positioned: PositionedTextItem[] = [];

      for (const item of textContent.items) {
        if ('str' in item && typeof item.str === 'string') {
          const transform = item.transform as number[];
          positioned.push({
            str: item.str,
            x: transform[4] ?? 0,
            y: transform[5] ?? 0,
          });
        }
      }

      const { lines, tableRows } =
        reconstructLinesAndTablesFromPdfItems(positioned);
      const text = lines.join('\n').trim();
      const hasTextLayer = text.replace(/\s+/g, '').length >= 20;
      if (hasTextLayer) pagesWithText += 1;

      pages.push({
        pageNumber: pageNum,
        text,
        headings: detectHeadingsFromLines(lines),
        tableRows,
        hasTextLayer,
        ocrApplied: false,
        ocrConfidence: null,
      });
    }

    await pdfDoc.cleanup();

    const hasAnyTextLayer = pagesWithText > 0;
    const isScanned = !hasAnyTextLayer;

    return {
      ok: true,
      fileFormat: isScanned ? 'PDF_SCAN' : 'PDF_DIGITAL',
      pageCount,
      hasTextLayer: hasAnyTextLayer,
      ocrRequired: isScanned,
      pages,
    };
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : 'Struktur PDF rusak atau terenkripsi.';
    return {
      ok: false,
      fileFormat: 'PDF_DIGITAL',
      pageCount: 0,
      hasTextLayer: false,
      ocrRequired: false,
      pages: [],
      errorMessage: `Gagal membaca file PDF: ${reason}`,
    };
  }
}

export async function runLocalOcrOnPdfBuffer(
  buffer: ArrayBuffer,
  onProgress?: (update: OcrProgressUpdate) => void
): Promise<{
  ok: boolean;
  pages: ExtractedPageContent[];
  lowConfidencePages: number[];
  errorMessage?: string;
}> {
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  try {
    const bytes = new Uint8Array(buffer.slice(0));
    const pdfDoc = await pdfjsLib.getDocument({ data: bytes }).promise;
    const totalPages = pdfDoc.numPages;

    onProgress?.({
      page: 0,
      totalPages,
      percent: 5,
      stage: 'Menyiapkan mesin OCR lokal (Tesseract.js)...',
    });

    worker = await createWorker('ind+eng', undefined, {
      logger: (msg) => {
        if (msg.status === 'recognizing text' && typeof msg.progress === 'number') {
          onProgress?.({
            page: 1,
            totalPages,
            percent: Math.min(95, Math.max(10, Math.round(msg.progress * 100))),
            stage: 'Mengenali teks dari citra halaman PDF...',
          });
        }
      },
    });

    const pages: ExtractedPageContent[] = [];
    const lowConfidencePages: number[] = [];

    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      onProgress?.({
        page: pageNum,
        totalPages,
        percent: Math.round(((pageNum - 1) / totalPages) * 90) + 5,
        stage: `Memindai halaman ${pageNum} dari ${totalPages}...`,
      });

      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D context tidak tersedia untuk render OCR.');
      }

      await page.render({
        canvasContext: ctx,
        viewport,
        canvas,
      }).promise;

      const recognition = await worker.recognize(canvas);
      const text = (recognition.data.text ?? '').trim();
      const confidence = Math.round(recognition.data.confidence ?? 0);
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (confidence < 75 || lines.length === 0) {
        lowConfidencePages.push(pageNum);
      }

      pages.push({
        pageNumber: pageNum,
        text,
        headings: detectHeadingsFromLines(lines),
        tableRows: [],
        hasTextLayer: false,
        ocrApplied: true,
        ocrConfidence: confidence,
      });
    }

    await pdfDoc.cleanup();
    await worker.terminate();
    worker = null;

    onProgress?.({
      page: totalPages,
      totalPages,
      percent: 100,
      stage: 'OCR lokal selesai. Tinjau dan koreksi teks sebelum ekstraksi CP.',
    });

    return { ok: true, pages, lowConfidencePages };
  } catch (err) {
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // Abaikan error saat menutup worker
      }
    }
    const reason =
      err instanceof Error ? err.message : 'Kesalahan tidak diketahui saat OCR.';
    return {
      ok: false,
      pages: [],
      lowConfidencePages: [],
      errorMessage: `Proses OCR lokal gagal: ${reason}`,
    };
  }
}

export async function readDocxBuffer(
  buffer: ArrayBuffer
): Promise<DocumentReadResult> {
  try {
    const buildMammothInput = () =>
      typeof window === 'undefined'
        ? ({ buffer: buffer.slice(0) } as unknown as {
            arrayBuffer: ArrayBuffer;
          })
        : { arrayBuffer: buffer.slice(0) };

    const [rawResult, htmlResult] = await Promise.all([
      mammoth.extractRawText(buildMammothInput()),
      mammoth.convertToHtml(buildMammothInput()),
    ]);

    const rawText = (rawResult.value ?? '').trim();
    if (!rawText) {
      return {
        ok: false,
        fileFormat: 'DOCX',
        pageCount: 0,
        hasTextLayer: false,
        ocrRequired: false,
        pages: [],
        errorMessage: 'Dokumen DOCX kosong atau tidak mengandung teks.',
      };
    }

    // Parse HTML safely via DOMParser (no raw innerHTML injection) to preserve headings & table structure
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlResult.value || '', 'text/html');

    const lines: string[] = [];
    const headings: string[] = [];
    const tableRows: string[][] = [];

    const walkElement = (el: Element) => {
      const tag = el.tagName.toLowerCase();
      if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
        const txt = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (txt) {
          headings.push(txt);
          lines.push(txt);
        }
        return;
      }
      if (tag === 'table') {
        const rows = Array.from(el.querySelectorAll('tr'));
        rows.forEach((tr) => {
          const cells = Array.from(tr.querySelectorAll('th, td'))
            .map((cell) => (cell.textContent ?? '').replace(/\s+/g, ' ').trim())
            .filter(Boolean);
          if (cells.length >= 2) {
            tableRows.push(cells);
            lines.push(cells.join(' | '));
          } else if (cells.length === 1) {
            lines.push(cells[0]);
          }
        });
        return;
      }
      if (tag === 'p' || tag === 'li') {
        const txt = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (txt) lines.push(txt);
        return;
      }
      Array.from(el.children).forEach(walkElement);
    };

    Array.from(doc.body.children).forEach(walkElement);

    const finalLines =
      lines.length > 0
        ? lines
        : rawText
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);

    // Pisahkan dokumen DOCX panjang menjadi halaman logis (~35 baris per halaman) agar nomor sumber konsisten
    const LINES_PER_PAGE = 35;
    const pages: ExtractedPageContent[] = [];
    for (let i = 0; i < finalLines.length; i += LINES_PER_PAGE) {
      const chunk = finalLines.slice(i, i + LINES_PER_PAGE);
      const pageNum = Math.floor(i / LINES_PER_PAGE) + 1;
      const chunkSet = new Set(chunk);
      const pageTables = tableRows.filter((row) =>
        chunkSet.has(row.join(' | '))
      );
      pages.push({
        pageNumber: pageNum,
        text: chunk.join('\n'),
        headings: Array.from(
          new Set([
            ...headings.filter((h) => chunkSet.has(h)),
            ...detectHeadingsFromLines(chunk),
          ])
        ),
        tableRows: pageTables,
        hasTextLayer: true,
        ocrApplied: false,
        ocrConfidence: null,
      });
    }

    return {
      ok: true,
      fileFormat: 'DOCX',
      pageCount: pages.length,
      hasTextLayer: true,
      ocrRequired: false,
      pages,
    };
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : 'Struktur arsip DOCX rusak.';
    return {
      ok: false,
      fileFormat: 'DOCX',
      pageCount: 0,
      hasTextLayer: false,
      ocrRequired: false,
      pages: [],
      errorMessage: `Gagal membaca file DOCX: ${reason}`,
    };
  }
}

export async function readDocumentFile(
  file: File,
  buffer: ArrayBuffer
): Promise<DocumentReadResult> {
  const check = validateUploadedFile(file);
  if (!check.ok || !check.detectedExtension) {
    return {
      ok: false,
      fileFormat: 'PDF_DIGITAL',
      pageCount: 0,
      hasTextLayer: false,
      ocrRequired: false,
      pages: [],
      errorMessage: check.error ?? 'File tidak valid.',
    };
  }

  if (check.detectedExtension === '.docx') {
    return readDocxBuffer(buffer);
  }
  return readDigitalPdfBuffer(buffer);
}
