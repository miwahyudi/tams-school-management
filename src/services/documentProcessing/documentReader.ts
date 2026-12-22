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

export const MAX_DOCUMENT_SIZE_BYTES = 20 * 1024 * 1024; // 20 MiB
export const PDF_PROCESSING_BATCH_SIZE = 25;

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
      error: `Ukuran file ${sizeMb} MiB melebihi batas maksimal 20 MiB untuk pemrosesan lokal.`,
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
  aborted?: boolean;
  errorMessage?: string;
}

export interface ReadDocumentOptions {
  signal?: AbortSignal;
  batchSize?: number;
  onProgress?: (update: OcrProgressUpdate) => void;
}

interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  if (err instanceof Error && err.name === 'AbortError') return true;
  return false;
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
  buffer: ArrayBuffer,
  options?: ReadDocumentOptions
): Promise<DocumentReadResult> {
  const signal = options?.signal;
  const onProgress = options?.onProgress;
  const batchSize = Math.max(
    5,
    Math.min(100, options?.batchSize ?? PDF_PROCESSING_BATCH_SIZE)
  );

  let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;
  let pdfDoc: Awaited<ReturnType<typeof pdfjsLib.getDocument>['promise']> | null =
    null;

  const onAbort = () => {
    if (loadingTask && typeof loadingTask.destroy === 'function') {
      void loadingTask.destroy();
    }
  };

  if (signal?.aborted) {
    return {
      ok: false,
      fileFormat: 'PDF_DIGITAL',
      pageCount: 0,
      hasTextLayer: false,
      ocrRequired: false,
      pages: [],
      aborted: true,
      errorMessage: 'Pembacaan dokumen dibatalkan oleh pengguna.',
    };
  }

  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const bytes = new Uint8Array(buffer.slice(0));
    loadingTask = pdfjsLib.getDocument({
      data: bytes,
      verbosity: 0,
    });
    pdfDoc = await loadingTask.promise;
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

    const totalBatches = Math.ceil(pageCount / batchSize);
    const pages: ExtractedPageContent[] = new Array(pageCount);
    let pagesWithText = 0;

    for (let batchIdx = 0; batchIdx < totalBatches; batchIdx += 1) {
      if (signal?.aborted) {
        throw new DOMException(
          'Pembacaan dokumen dibatalkan oleh pengguna.',
          'AbortError'
        );
      }

      const startPage = batchIdx * batchSize + 1;
      const endPage = Math.min(pageCount, startPage + batchSize - 1);

      onProgress?.({
        phase: 'PDF_PARSE',
        page: startPage,
        totalPages: pageCount,
        batchIndex: batchIdx + 1,
        totalBatches,
        percent: Math.min(
          98,
          Math.max(1, Math.round(((startPage - 1) / pageCount) * 95))
        ),
        stage: `Membaca PDF bertahap · Batch ${batchIdx + 1}/${totalBatches} (Hal. ${startPage}–${endPage} dari ${pageCount})...`,
      });

      for (let pageNum = startPage; pageNum <= endPage; pageNum += 1) {
        if (signal?.aborted) {
          throw new DOMException(
            'Pembacaan dokumen dibatalkan oleh pengguna.',
            'AbortError'
          );
        }

        const page = await pdfDoc.getPage(pageNum);
        try {
          const textContent = await page.getTextContent();
          const positioned: PositionedTextItem[] = [];

          for (const item of textContent.items) {
            if ('str' in item && typeof item.str === 'string' && item.str) {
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

          pages[pageNum - 1] = {
            pageNumber: pageNum,
            text,
            headings: detectHeadingsFromLines(lines),
            tableRows,
            hasTextLayer,
            ocrApplied: false,
            ocrConfidence: null,
          };
        } finally {
          // Bebaskan cache font/stream halaman segera untuk membatasi memori browser
          if (typeof page.cleanup === 'function') {
            page.cleanup();
          }
        }

        if (pageNum === endPage || pageNum % 10 === 0) {
          onProgress?.({
            phase: 'PDF_PARSE',
            page: pageNum,
            totalPages: pageCount,
            batchIndex: batchIdx + 1,
            totalBatches,
            percent: Math.min(99, Math.round((pageNum / pageCount) * 98)),
            stage: `Membaca PDF bertahap · Batch ${batchIdx + 1}/${totalBatches} (Hal. ${pageNum}/${pageCount})...`,
          });
        }
      }

      // Beri jeda ke event loop browser antar-batch agar UI responsif, progres terlihat, & GC dapat berjalan
      if (batchIdx + 1 < totalBatches) {
        await yieldToEventLoop();
      }
    }

    onProgress?.({
      phase: 'PDF_PARSE',
      page: pageCount,
      totalPages: pageCount,
      batchIndex: totalBatches,
      totalBatches,
      percent: 100,
      stage: `Pembacaan ${pageCount} halaman PDF selesai.`,
    });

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
    if (isAbortError(err, signal)) {
      return {
        ok: false,
        fileFormat: 'PDF_DIGITAL',
        pageCount: 0,
        hasTextLayer: false,
        ocrRequired: false,
        pages: [],
        aborted: true,
        errorMessage: 'Pembacaan dokumen dibatalkan oleh pengguna.',
      };
    }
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
  } finally {
    signal?.removeEventListener('abort', onAbort);
    try {
      if (pdfDoc && typeof pdfDoc.cleanup === 'function') {
        await pdfDoc.cleanup();
      }
    } catch {
      // Abaikan error saat cleanup
    }
    try {
      if (loadingTask && typeof loadingTask.destroy === 'function') {
        await loadingTask.destroy();
      }
    } catch {
      // Abaikan error saat destroy loadingTask
    }
  }
}

export async function runLocalOcrOnPdfBuffer(
  buffer: ArrayBuffer,
  progressOrOptions?:
    | ((update: OcrProgressUpdate) => void)
    | {
        onProgress?: (update: OcrProgressUpdate) => void;
        signal?: AbortSignal;
      }
): Promise<{
  ok: boolean;
  pages: ExtractedPageContent[];
  lowConfidencePages: number[];
  aborted?: boolean;
  errorMessage?: string;
}> {
  const onProgress =
    typeof progressOrOptions === 'function'
      ? progressOrOptions
      : progressOrOptions?.onProgress;
  const signal =
    typeof progressOrOptions === 'function'
      ? undefined
      : progressOrOptions?.signal;

  if (signal?.aborted) {
    return {
      ok: false,
      pages: [],
      lowConfidencePages: [],
      aborted: true,
      errorMessage: 'Proses OCR dibatalkan oleh pengguna.',
    };
  }

  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;
  let pdfDoc: Awaited<ReturnType<typeof pdfjsLib.getDocument>['promise']> | null =
    null;

  const onAbort = () => {
    if (loadingTask && typeof loadingTask.destroy === 'function') {
      void loadingTask.destroy();
    }
  };
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const bytes = new Uint8Array(buffer.slice(0));
    loadingTask = pdfjsLib.getDocument({ data: bytes, verbosity: 0 });
    pdfDoc = await loadingTask.promise;
    const totalPages = pdfDoc.numPages;

    onProgress?.({
      phase: 'PDF_OCR',
      page: 0,
      totalPages,
      percent: 5,
      stage: 'Menyiapkan mesin OCR lokal (Tesseract.js)...',
    });

    worker = await createWorker('ind+eng', undefined, {
      logger: (msg) => {
        if (
          !signal?.aborted &&
          msg.status === 'recognizing text' &&
          typeof msg.progress === 'number'
        ) {
          onProgress?.({
            phase: 'PDF_OCR',
            page: 1,
            totalPages,
            percent: Math.min(95, Math.max(10, Math.round(msg.progress * 100))),
            stage: 'Mengenali teks dari citra halaman PDF (OCR)...',
          });
        }
      },
    });

    const pages: ExtractedPageContent[] = [];
    const lowConfidencePages: number[] = [];

    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      if (signal?.aborted) {
        throw new DOMException(
          'Proses OCR dibatalkan oleh pengguna.',
          'AbortError'
        );
      }

      onProgress?.({
        phase: 'PDF_OCR',
        page: pageNum,
        totalPages,
        percent: Math.round(((pageNum - 1) / totalPages) * 90) + 5,
        stage: `Memindai OCR halaman ${pageNum} dari ${totalPages}...`,
      });

      const page = await pdfDoc.getPage(pageNum);
      const canvas = document.createElement('canvas');
      try {
        const viewport = page.getViewport({ scale: 2.0 });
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
      } finally {
        canvas.width = 0;
        canvas.height = 0;
        if (typeof page.cleanup === 'function') {
          page.cleanup();
        }
      }

      await yieldToEventLoop();
    }

    onProgress?.({
      phase: 'PDF_OCR',
      page: totalPages,
      totalPages,
      percent: 100,
      stage: 'OCR lokal selesai. Tinjau dan koreksi teks sebelum ekstraksi CP.',
    });

    return { ok: true, pages, lowConfidencePages };
  } catch (err) {
    if (isAbortError(err, signal)) {
      return {
        ok: false,
        pages: [],
        lowConfidencePages: [],
        aborted: true,
        errorMessage: 'Proses OCR dibatalkan oleh pengguna.',
      };
    }
    const reason =
      err instanceof Error ? err.message : 'Kesalahan tidak diketahui saat OCR.';
    return {
      ok: false,
      pages: [],
      lowConfidencePages: [],
      errorMessage: `Proses OCR lokal gagal: ${reason}`,
    };
  } finally {
    signal?.removeEventListener('abort', onAbort);
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // Abaikan error saat menutup worker
      }
    }
    try {
      if (pdfDoc && typeof pdfDoc.cleanup === 'function') {
        await pdfDoc.cleanup();
      }
    } catch {
      // Abaikan error cleanup
    }
    try {
      if (loadingTask && typeof loadingTask.destroy === 'function') {
        await loadingTask.destroy();
      }
    } catch {
      // Abaikan error destroy
    }
  }
}

export async function readDocxBuffer(
  buffer: ArrayBuffer,
  options?: ReadDocumentOptions
): Promise<DocumentReadResult> {
  if (options?.signal?.aborted) {
    return {
      ok: false,
      fileFormat: 'DOCX',
      pageCount: 0,
      hasTextLayer: false,
      ocrRequired: false,
      pages: [],
      aborted: true,
      errorMessage: 'Pembacaan dokumen dibatalkan oleh pengguna.',
    };
  }

  try {
    options?.onProgress?.({
      phase: 'DOCX_PARSE',
      page: 0,
      totalPages: 1,
      percent: 20,
      stage: 'Membaca isi dokumen DOCX secara lokal...',
    });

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

    if (options?.signal?.aborted) {
      return {
        ok: false,
        fileFormat: 'DOCX',
        pageCount: 0,
        hasTextLayer: false,
        ocrRequired: false,
        pages: [],
        aborted: true,
        errorMessage: 'Pembacaan dokumen dibatalkan oleh pengguna.',
      };
    }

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

    options?.onProgress?.({
      phase: 'DOCX_PARSE',
      page: pages.length,
      totalPages: pages.length,
      percent: 100,
      stage: `Pembacaan ${pages.length} halaman DOCX selesai.`,
    });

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
  buffer: ArrayBuffer,
  options?: ReadDocumentOptions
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
    return readDocxBuffer(buffer, options);
  }
  return readDigitalPdfBuffer(buffer, options);
}
