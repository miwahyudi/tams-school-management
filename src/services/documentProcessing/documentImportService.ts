import type {
  CpSourceTrackingRecord,
  CurriculumDocumentRecord,
  CurriculumDocumentType,
  DocumentImportHistoryItem,
  DocumentImportState,
  DocumentProcessingStatus,
  DocumentUploadMetadataInput,
  DocumentUploadValidationErrors,
  ExtractedCpCandidate,
  ExtractedCpStatus,
  OcrProgressUpdate,
} from '../../types/documentImport';
import { cpService } from '../cp/cpService';
import { getAllowedPhasesForCurriculumSubject } from '../cp/cpValidation';
import { curriculumService } from '../curriculum/curriculumService';
import type { AuditActor } from '../institution/institutionService';
import { documentBinaryStore } from './documentBinaryStore';
import {
  LocalStorageDocumentImportRepository,
  type DocumentImportRepository,
} from './documentImportRepository';
import {
  readDocumentFile,
  runLocalOcrOnPdfBuffer,
  validateUploadedFile,
} from './documentReader';
import { analyzeDocumentStructure } from './documentStructureAnalyzer';

export const DOCUMENT_TYPE_LABELS: Record<CurriculumDocumentType, string> = {
  KEPUTUSAN_CP: 'Keputusan Capaian Pembelajaran',
  STRUKTUR_KURIKULUM: 'Struktur Kurikulum',
  PANDUAN_PEMBELAJARAN: 'Panduan Pembelajaran & Asesmen',
  SILABUS_INSTANSI: 'Silabus / Dokumen Instansi',
  LAINNYA: 'Dokumen Kurikulum Lainnya',
};

export const DOCUMENT_STATUS_LABELS: Record<DocumentProcessingStatus, string> =
  {
    UPLOADED: 'Diunggah',
    PROCESSING: 'Memproses',
    EXTRACTED: 'Terekstrak',
    REVIEW_REQUIRED: 'Perlu Tinjauan',
    APPROVED: 'Disetujui',
    IMPORTED: 'Terimpor',
    FAILED: 'Gagal',
  };

export const CANDIDATE_STATUS_LABELS: Record<ExtractedCpStatus, string> = {
  PENDING_REVIEW: 'Menunggu Tinjauan',
  NEEDS_MAPPING: 'Perlu Pemetaan Mapel',
  VALIDATED: 'Tervalidasi',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
  IGNORED: 'Diabaikan',
  IMPORTED: 'Terimpor ke CP',
};

function formatNowLabel(now: Date): string {
  const datePart = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);
  const timePart = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return `${datePart} · ${timePart}`;
}

export function validateUploadMetadata(
  meta: DocumentUploadMetadataInput,
  file: File | null
): DocumentUploadValidationErrors {
  const errors: DocumentUploadValidationErrors = {};
  const fileCheck = validateUploadedFile(file);
  if (!fileCheck.ok) {
    errors.file = fileCheck.error;
  }
  if (!meta.documentName.trim()) {
    errors.documentName = 'Nama dokumen wajib diisi.';
  } else if (meta.documentName.trim().length < 3) {
    errors.documentName = 'Nama dokumen minimal 3 karakter.';
  }
  if (!meta.regulationYear.trim()) {
    errors.regulationYear = 'Tahun regulasi wajib diisi.';
  } else if (!/^\d{4}$/.test(meta.regulationYear.trim())) {
    errors.regulationYear = 'Tahun regulasi harus berupa 4 digit angka (misal: 2024).';
  }
  if (!meta.targetCurriculumId.trim()) {
    errors.targetCurriculumId = 'Kurikulum target wajib dipilih.';
  }
  if (!meta.curriculumVersion.trim()) {
    errors.curriculumVersion = 'Versi kurikulum wajib diisi (misal: v1.0 atau v2.0).';
  }
  if (meta.educationLevelsDeclared.length === 0) {
    errors.educationLevelsDeclared = 'Pilih minimal satu jenjang pendidikan dalam dokumen.';
  }
  return errors;
}

type DocumentImportListener = (state: DocumentImportState) => void;

export class DocumentImportService {
  private readonly repository: DocumentImportRepository;
  private state: DocumentImportState;
  private readonly listeners = new Set<DocumentImportListener>();

  constructor(repository: DocumentImportRepository) {
    this.repository = repository;
    this.state = this.repository.load();
  }

  getState(): DocumentImportState {
    return this.state;
  }

  subscribe(listener: DocumentImportListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private commit(nextState: DocumentImportState): DocumentImportState {
    this.state = nextState;
    this.repository.save(nextState);
    this.listeners.forEach((listener) => listener(nextState));
    return nextState;
  }

  getSourceTrackingByCpId(cpId: string): CpSourceTrackingRecord | null {
    return (
      this.state.sourceTrackings.find((item) => item.cpId === cpId) ?? null
    );
  }

  getCandidatesByDocumentId(documentId: string): ExtractedCpCandidate[] {
    return this.state.candidates.filter(
      (c) => c.sourceDocumentId === documentId
    );
  }

  /**
   * 8-Rule Validation Engine untuk setiap kandidat CP hasil ekstraksi sebelum impor.
   */
  validateCandidate(candidate: ExtractedCpCandidate): ExtractedCpCandidate {
    const issues: string[] = [];
    const lockedLevel = curriculumService.getLockedEducationLevel();
    const curState = curriculumService.getState();
    const cpState = cpService.getState();

    // 1. Kesesuaian jenjang dengan instalasi
    if (candidate.detectedLevel && candidate.detectedLevel !== lockedLevel) {
      issues.push(
        `Jenjang terdeteksi (${candidate.detectedLevel}) tidak sesuai konfigurasi instalasi (${lockedLevel}).`
      );
    }

    // 2. Validitas sumber dokumen
    const sourceDoc = this.state.documents.find(
      (d) => d.id === candidate.sourceDocumentId
    );
    if (!sourceDoc) {
      issues.push('Referensi dokumen sumber tidak ditemukan.');
    }

    // 3. Konsistensi kurikulum & versi
    const curriculum = curState.curriculums.find(
      (c) => c.id === candidate.curriculumId
    );
    if (!curriculum) {
      issues.push('Kurikulum target tidak ditemukan di CurriculumService.');
    } else if (curriculum.archived) {
      issues.push(
        `Kurikulum ${curriculum.code} berstatus arsip dan tidak menerima impor CP baru.`
      );
    }
    if (!candidate.version.trim()) {
      issues.push('Versi CP wajib diisi.');
    }

    // 4. Kesesuaian mata pelajaran dengan CurriculumService (NEEDS_MAPPING jika belum dipetakan)
    const subject = candidate.subjectId
      ? curState.subjects.find((s) => s.id === candidate.subjectId)
      : null;
    if (!subject) {
      issues.push(
        `Mata pelajaran "${candidate.detectedSubjectText}" belum terpetakan di CurriculumService. Pilih mata pelajaran secara manual.`
      );
    } else if (subject.archived) {
      issues.push(
        `Mata pelajaran ${subject.name} sedang diarsipkan di CurriculumService.`
      );
    }

    // 5. Kesesuaian fase dengan struktur kurikulum
    if (!candidate.phase.trim()) {
      issues.push('Fase pembelajaran wajib dipilih.');
    } else if (curriculum && subject) {
      const allowed = getAllowedPhasesForCurriculumSubject({
        curriculumId: curriculum.id,
        subjectId: subject.id,
        structures: curState.structures,
        lockedLevel,
      });
      if (!allowed.phases.includes(candidate.phase)) {
        issues.push(
          `Fase ${candidate.phase} tidak sesuai struktur ${curriculum.code} untuk ${subject.name} (tersedia: ${allowed.phases.join(', ')}).`
        );
      }
    }

    // 6. Kelengkapan elemen
    if (!candidate.element.trim() || candidate.element.trim().length < 2) {
      issues.push('Elemen Capaian Pembelajaran wajib diisi.');
    }

    // 7. Kelengkapan deskripsi CP
    if (
      !candidate.description.trim() ||
      candidate.description.trim().length < 15
    ) {
      issues.push('Deskripsi CP wajib diisi minimal 15 karakter.');
    }

    // 8. Duplikasi terhadap CP yang sudah ada di CpService
    const normCode = candidate.codeForImport.trim().toUpperCase();
    const normVer = candidate.version.trim().toLowerCase();
    const normDesc = candidate.description.trim().toLowerCase();

    const dupByCode = cpState.cps.find(
      (cp) =>
        cp.curriculumId === candidate.curriculumId &&
        cp.code.trim().toUpperCase() === normCode &&
        cp.version.trim().toLowerCase() === normVer
    );
    const dupByContent = cpState.cps.find(
      (cp) =>
        cp.curriculumId === candidate.curriculumId &&
        cp.subjectId === candidate.subjectId &&
        cp.phase === candidate.phase &&
        cp.description.trim().toLowerCase() === normDesc
    );

    const dupMatch = dupByCode ?? dupByContent ?? null;
    const isDuplicate = Boolean(dupMatch && candidate.extractionStatus !== 'IMPORTED');
    if (isDuplicate && dupMatch) {
      issues.push(
        `Terdeteksi duplikasi dengan CP yang sudah terdaftar (${dupMatch.code} · ${dupMatch.version}).`
      );
    }

    // Tentukan status kandidat
    let nextStatus = candidate.extractionStatus;
    if (
      nextStatus !== 'IMPORTED' &&
      nextStatus !== 'REJECTED' &&
      nextStatus !== 'IGNORED'
    ) {
      if (!subject) {
        nextStatus = 'NEEDS_MAPPING';
      } else if (issues.length > 0) {
        nextStatus = 'PENDING_REVIEW';
      } else if (nextStatus === 'NEEDS_MAPPING') {
        nextStatus = 'VALIDATED';
      } else if (nextStatus === 'PENDING_REVIEW') {
        nextStatus = 'VALIDATED';
      }
    }

    return {
      ...candidate,
      validationIssues: issues,
      isDuplicate,
      duplicateCpId: dupMatch ? dupMatch.id : null,
      extractionStatus: nextStatus,
    };
  }

  private recomputeDocumentStatus(
    doc: CurriculumDocumentRecord,
    allCandidates: ExtractedCpCandidate[]
  ): CurriculumDocumentRecord {
    if (doc.status === 'FAILED') return doc;
    if (doc.ocrRequired && !doc.pages.some((p) => p.ocrApplied)) {
      return { ...doc, status: 'REVIEW_REQUIRED' };
    }

    const docCands = allCandidates.filter(
      (c) => c.sourceDocumentId === doc.id
    );
    if (docCands.length === 0) {
      return {
        ...doc,
        extractedCpCount: 0,
        status: 'REVIEW_REQUIRED',
      };
    }

    const activeCands = docCands.filter(
      (c) => c.extractionStatus !== 'REJECTED' && c.extractionStatus !== 'IGNORED'
    );
    const allImported =
      activeCands.length > 0 &&
      activeCands.every((c) => c.extractionStatus === 'IMPORTED');
    const allApprovedOrImported =
      activeCands.length > 0 &&
      activeCands.every(
        (c) =>
          c.extractionStatus === 'APPROVED' || c.extractionStatus === 'IMPORTED'
      );
    const hasNeedsReviewOrMapping = activeCands.some(
      (c) =>
        c.extractionStatus === 'NEEDS_MAPPING' ||
        c.extractionStatus === 'PENDING_REVIEW' ||
        c.validationIssues.length > 0
    );

    let nextStatus: DocumentProcessingStatus;
    if (allImported) {
      nextStatus = 'IMPORTED';
    } else if (allApprovedOrImported) {
      nextStatus = 'APPROVED';
    } else if (hasNeedsReviewOrMapping || doc.ocrLowConfidencePages.length > 0) {
      nextStatus = 'REVIEW_REQUIRED';
    } else {
      nextStatus = 'EXTRACTED';
    }

    return {
      ...doc,
      extractedCpCount: docCands.length,
      status: nextStatus,
    };
  }

  /**
   * Unggah dan proses file PDF digital / PDF scan / DOCX secara lokal.
   */
  async uploadAndProcessDocument(
    file: File,
    meta: DocumentUploadMetadataInput,
    actor: AuditActor
  ): Promise<{
    ok: boolean;
    document?: CurriculumDocumentRecord;
    message: string;
  }> {
    const lockedLevel = curriculumService.getLockedEducationLevel();
    const docId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const nowLabel = formatNowLabel(new Date());

    const initialDoc: CurriculumDocumentRecord = {
      id: docId,
      fileName: file.name,
      fileSizeBytes: file.size,
      fileFormat: file.name.toLowerCase().endsWith('.docx')
        ? 'DOCX'
        : 'PDF_DIGITAL',
      documentName: meta.documentName.trim(),
      regulationNumber: meta.regulationNumber.trim(),
      regulationYear: meta.regulationYear.trim(),
      educationLevelsDeclared: meta.educationLevelsDeclared,
      detectedLevels: [],
      processedLevel: lockedLevel,
      skippedOtherLevelCount: 0,
      documentType: meta.documentType,
      curriculumVersion: meta.curriculumVersion.trim(),
      targetCurriculumId: meta.targetCurriculumId,
      description: meta.description.trim(),
      status: 'PROCESSING',
      uploadedAt: nowLabel,
      uploadedBy: actor.name,
      archived: false,
      archivedAt: null,
      pageCount: 0,
      hasTextLayer: false,
      ocrRequired: false,
      ocrLowConfidencePages: [],
      pages: [],
      extractedCpCount: 0,
      extractedTpCount: 0,
      tpHints: [],
      errorMessage: null,
    };

    this.commit({
      ...this.state,
      documents: [initialDoc, ...this.state.documents],
    });

    try {
      const buffer = await file.arrayBuffer();
      documentBinaryStore.put(docId, buffer);

      const readResult = await readDocumentFile(file, buffer);
      if (!readResult.ok) {
        const failedDoc: CurriculumDocumentRecord = {
          ...initialDoc,
          fileFormat: readResult.fileFormat,
          status: 'FAILED',
          errorMessage:
            readResult.errorMessage ?? 'Dokumen gagal dibaca atau rusak.',
        };
        this.commit({
          ...this.state,
          documents: this.state.documents.map((d) =>
            d.id === docId ? failedDoc : d
          ),
        });
        return {
          ok: false,
          document: failedDoc,
          message: failedDoc.errorMessage ?? 'Gagal membaca dokumen.',
        };
      }

      // Jika PDF scan tanpa text layer -> jangan langsung mengekstrak; tawarkan OCR
      if (readResult.ocrRequired) {
        const scanDoc: CurriculumDocumentRecord = {
          ...initialDoc,
          fileFormat: 'PDF_SCAN',
          pageCount: readResult.pageCount,
          hasTextLayer: false,
          ocrRequired: true,
          pages: readResult.pages,
          status: 'REVIEW_REQUIRED',
          errorMessage: null,
        };
        this.commit({
          ...this.state,
          documents: this.state.documents.map((d) =>
            d.id === docId ? scanDoc : d
          ),
        });
        return {
          ok: true,
          document: scanDoc,
          message:
            'PDF terdeteksi tanpa lapisan teks (hasil scan). Jalankan OCR lokal (Tesseract.js) atau koreksi teks sebelum ekstraksi CP.',
        };
      }

      // Analisis struktur dokumen & filter jenjang instalasi
      const subjects = curriculumService.getState().subjects;
      const analyzed = analyzeDocumentStructure({
        documentId: docId,
        targetCurriculumId: meta.targetCurriculumId,
        curriculumVersion: meta.curriculumVersion.trim(),
        lockedLevel,
        pages: readResult.pages,
        subjects,
        extractionMethod:
          readResult.fileFormat === 'DOCX' ? 'DOCX_MAMMOTH' : 'PDF_TEXT_LAYER',
      });

      const validatedCandidates = analyzed.candidates.map((cand) =>
        this.validateCandidate(cand)
      );

      const extractedDocBase: CurriculumDocumentRecord = {
        ...initialDoc,
        fileFormat: readResult.fileFormat,
        pageCount: readResult.pageCount,
        hasTextLayer: true,
        ocrRequired: false,
        pages: readResult.pages,
        detectedLevels:
          analyzed.detectedLevels.length > 0
            ? analyzed.detectedLevels
            : meta.educationLevelsDeclared,
        skippedOtherLevelCount: analyzed.skippedOtherLevelCount,
        extractedCpCount: validatedCandidates.length,
        extractedTpCount: analyzed.tpHints.length,
        tpHints: analyzed.tpHints,
        status: 'EXTRACTED',
      };

      const nextCandidates = [...validatedCandidates, ...this.state.candidates];
      const finalDoc = this.recomputeDocumentStatus(
        extractedDocBase,
        nextCandidates
      );

      this.commit({
        ...this.state,
        documents: this.state.documents.map((d) =>
          d.id === docId ? finalDoc : d
        ),
        candidates: nextCandidates,
      });

      return {
        ok: true,
        document: finalDoc,
        message: `Dokumen diproses: ${validatedCandidates.length} kandidat CP jenjang ${lockedLevel} ditemukan${analyzed.skippedOtherLevelCount > 0 ? ` (${analyzed.skippedOtherLevelCount} entri jenjang lain dilewati otomatis)` : ''}.`,
      };
    } catch (err) {
      const reason =
        err instanceof Error ? err.message : 'Kesalahan pemrosesan dokumen.';
      const failedDoc: CurriculumDocumentRecord = {
        ...initialDoc,
        status: 'FAILED',
        errorMessage: reason,
      };
      this.commit({
        ...this.state,
        documents: this.state.documents.map((d) =>
          d.id === docId ? failedDoc : d
        ),
      });
      return { ok: false, document: failedDoc, message: reason };
    }
  }

  /**
   * Jalankan OCR Tesseract.js lokal untuk dokumen PDF hasil scan.
   */
  async runOcrForDocument(
    documentId: string,
    onProgress?: (update: OcrProgressUpdate) => void
  ): Promise<{ ok: boolean; message: string }> {
    const doc = this.state.documents.find((d) => d.id === documentId);
    if (!doc) {
      return { ok: false, message: 'Dokumen tidak ditemukan.' };
    }
    const buffer = documentBinaryStore.get(documentId);
    if (!buffer) {
      return {
        ok: false,
        message:
          'Biner PDF sementara tidak lagi tersedia di sesi ini. Unggah ulang file PDF scan untuk menjalankan OCR.',
      };
    }

    this.commit({
      ...this.state,
      documents: this.state.documents.map((d) =>
        d.id === documentId ? { ...d, status: 'PROCESSING', errorMessage: null } : d
      ),
    });

    const ocrResult = await runLocalOcrOnPdfBuffer(buffer, onProgress);
    if (!ocrResult.ok) {
      this.commit({
        ...this.state,
        documents: this.state.documents.map((d) =>
          d.id === documentId
            ? {
                ...d,
                status: 'REVIEW_REQUIRED',
                errorMessage: ocrResult.errorMessage ?? 'OCR gagal.',
              }
            : d
        ),
      });
      return {
        ok: false,
        message: ocrResult.errorMessage ?? 'Proses OCR lokal gagal.',
      };
    }

    const updatedDoc: CurriculumDocumentRecord = {
      ...doc,
      pages: ocrResult.pages,
      ocrLowConfidencePages: ocrResult.lowConfidencePages,
      status: 'REVIEW_REQUIRED',
      errorMessage: null,
    };

    this.commit({
      ...this.state,
      documents: this.state.documents.map((d) =>
        d.id === documentId ? updatedDoc : d
      ),
    });

    const lowNote =
      ocrResult.lowConfidencePages.length > 0
        ? ` Peringatan: halaman ${ocrResult.lowConfidencePages.join(', ')} memiliki tingkat keyakinan OCR rendah (<75%) — periksa dan koreksi teks sebelum ekstraksi CP.`
        : ' Tinjau hasil OCR per halaman lalu klik Ekstrak CP dari Teks.';

    return {
      ok: true,
      message: `OCR selesai pada ${ocrResult.pages.length} halaman.${lowNote}`,
    };
  }

  /**
   * Simpan koreksi teks hasil OCR / teks halaman sebelum ekstraksi ulang CP.
   */
  savePageTextCorrection(
    documentId: string,
    pageNumber: number,
    correctedText: string
  ): { ok: boolean; message: string } {
    const doc = this.state.documents.find((d) => d.id === documentId);
    if (!doc) return { ok: false, message: 'Dokumen tidak ditemukan.' };

    const nextPages = doc.pages.map((p) =>
      p.pageNumber === pageNumber ? { ...p, correctedText } : p
    );

    this.commit({
      ...this.state,
      documents: this.state.documents.map((d) =>
        d.id === documentId ? { ...d, pages: nextPages } : d
      ),
    });

    return {
      ok: true,
      message: `Koreksi teks halaman ${pageNumber} tersimpan. Jalankan Ekstrak CP untuk memperbarui kandidat.`,
    };
  }

  /**
   * Ekstrak (atau ekstrak ulang) kandidat CP dari halaman dokumen (termasuk hasil koreksi OCR).
   */
  extractCandidatesFromDocument(documentId: string): {
    ok: boolean;
    count: number;
    message: string;
  } {
    const doc = this.state.documents.find((d) => d.id === documentId);
    if (!doc) return { ok: false, count: 0, message: 'Dokumen tidak ditemukan.' };

    const lockedLevel = curriculumService.getLockedEducationLevel();
    const subjects = curriculumService.getState().subjects;
    const hasCorrection = doc.pages.some(
      (p) => typeof p.correctedText === 'string' && p.correctedText.trim().length > 0
    );

    const analyzed = analyzeDocumentStructure({
      documentId: doc.id,
      targetCurriculumId: doc.targetCurriculumId,
      curriculumVersion: doc.curriculumVersion,
      lockedLevel,
      pages: doc.pages,
      subjects,
      extractionMethod: hasCorrection
        ? 'MANUAL_CORRECTION'
        : doc.fileFormat === 'DOCX'
          ? 'DOCX_MAMMOTH'
          : doc.fileFormat === 'PDF_SCAN'
            ? 'PDF_OCR_TESSERACT'
            : 'PDF_TEXT_LAYER',
    });

    const validated = analyzed.candidates.map((c) => this.validateCandidate(c));
    // Pertahankan kandidat yang sudah terimpor, ganti kandidat non-impor dari dokumen ini
    const preserved = this.state.candidates.filter(
      (c) =>
        c.sourceDocumentId !== documentId || c.extractionStatus === 'IMPORTED'
    );
    const nextCandidates = [...validated, ...preserved];

    const updatedDoc = this.recomputeDocumentStatus(
      {
        ...doc,
        detectedLevels:
          analyzed.detectedLevels.length > 0
            ? analyzed.detectedLevels
            : doc.detectedLevels,
        skippedOtherLevelCount: analyzed.skippedOtherLevelCount,
        extractedCpCount: validated.length,
        extractedTpCount: analyzed.tpHints.length,
        tpHints: analyzed.tpHints,
      },
      nextCandidates
    );

    this.commit({
      ...this.state,
      documents: this.state.documents.map((d) =>
        d.id === documentId ? updatedDoc : d
      ),
      candidates: nextCandidates,
    });

    return {
      ok: true,
      count: validated.length,
      message: `Ekstraksi selesai: ${validated.length} kandidat CP jenjang ${lockedLevel} siap ditinjau.`,
    };
  }

  /**
   * Koreksi pemetaan/isi kandidat CP oleh administrator sebelum persetujuan.
   */
  updateCandidate(
    candidateId: string,
    patch: Partial<
      Pick<
        ExtractedCpCandidate,
        | 'codeForImport'
        | 'curriculumId'
        | 'subjectId'
        | 'phase'
        | 'element'
        | 'description'
        | 'version'
        | 'reviewNote'
      >
    >
  ): { ok: boolean; candidate?: ExtractedCpCandidate; message: string } {
    const existing = this.state.candidates.find((c) => c.id === candidateId);
    if (!existing) {
      return { ok: false, message: 'Kandidat CP tidak ditemukan.' };
    }
    if (existing.extractionStatus === 'IMPORTED') {
      return {
        ok: false,
        message: 'Kandidat yang sudah diimpor tidak dapat diubah di ruang staging.',
      };
    }

    const merged: ExtractedCpCandidate = {
      ...existing,
      ...patch,
      extractionStatus:
        existing.extractionStatus === 'REJECTED' ||
        existing.extractionStatus === 'IGNORED'
          ? 'PENDING_REVIEW'
          : existing.extractionStatus,
    };
    const revalidated = this.validateCandidate(merged);

    const nextCandidates = this.state.candidates.map((c) =>
      c.id === candidateId ? revalidated : c
    );
    const nextDocs = this.state.documents.map((d) =>
      d.id === existing.sourceDocumentId
        ? this.recomputeDocumentStatus(d, nextCandidates)
        : d
    );

    this.commit({
      ...this.state,
      documents: nextDocs,
      candidates: nextCandidates,
    });

    return {
      ok: true,
      candidate: revalidated,
      message:
        revalidated.validationIssues.length === 0
          ? 'Pemetaan dan koreksi kandidat CP valid dan siap disetujui.'
          : 'Koreksi tersimpan, masih terdapat catatan validasi yang perlu diperiksa.',
    };
  }

  setCandidateDecision(
    candidateId: string,
    decision: 'APPROVED' | 'REJECTED' | 'IGNORED' | 'PENDING_REVIEW'
  ): { ok: boolean; message: string } {
    const existing = this.state.candidates.find((c) => c.id === candidateId);
    if (!existing) {
      return { ok: false, message: 'Kandidat CP tidak ditemukan.' };
    }
    if (existing.extractionStatus === 'IMPORTED') {
      return {
        ok: false,
        message: 'Kandidat ini sudah diimpor ke master CP.',
      };
    }

    const checked = this.validateCandidate(existing);
    if (decision === 'APPROVED' && checked.validationIssues.length > 0) {
      return {
        ok: false,
        message: `Kandidat belum dapat disetujui: ${checked.validationIssues[0]}`,
      };
    }

    const updated: ExtractedCpCandidate = {
      ...checked,
      extractionStatus: decision,
    };

    const nextCandidates = this.state.candidates.map((c) =>
      c.id === candidateId ? updated : c
    );
    const nextDocs = this.state.documents.map((d) =>
      d.id === existing.sourceDocumentId
        ? this.recomputeDocumentStatus(d, nextCandidates)
        : d
    );

    this.commit({
      ...this.state,
      documents: nextDocs,
      candidates: nextCandidates,
    });

    return {
      ok: true,
      message: `Status kandidat CP diubah menjadi ${CANDIDATE_STATUS_LABELS[decision]}.`,
    };
  }

  /**
   * Impor seluruh kandidat CP yang telah berstatus APPROVED untuk satu dokumen ke master CpService
   * dan catat Source Tracking secara lengkap.
   */
  importApprovedCandidates(
    documentId: string,
    actor: AuditActor
  ): { ok: boolean; importedCount: number; skippedCount: number; message: string } {
    const doc = this.state.documents.find((d) => d.id === documentId);
    if (!doc) {
      return {
        ok: false,
        importedCount: 0,
        skippedCount: 0,
        message: 'Dokumen tidak ditemukan.',
      };
    }

    const approvedList = this.state.candidates.filter(
      (c) =>
        c.sourceDocumentId === documentId && c.extractionStatus === 'APPROVED'
    );

    if (approvedList.length === 0) {
      return {
        ok: false,
        importedCount: 0,
        skippedCount: 0,
        message:
          'Belum ada kandidat CP yang berstatus Disetujui (APPROVED) untuk diimpor. Tinjau dan setujui kandidat terlebih dahulu.',
      };
    }

    const nowLabel = formatNowLabel(new Date());
    let importedCount = 0;
    let skippedCount = 0;
    const newTrackings: CpSourceTrackingRecord[] = [];
    const updatedMap = new Map<string, ExtractedCpCandidate>();

    for (const cand of approvedList) {
      const checked = this.validateCandidate(cand);
      if (checked.validationIssues.length > 0 || !checked.subjectId) {
        skippedCount += 1;
        updatedMap.set(cand.id, {
          ...checked,
          extractionStatus: checked.subjectId ? 'PENDING_REVIEW' : 'NEEDS_MAPPING',
        });
        continue;
      }

      const cpBeforeIds = new Set(cpService.getState().cps.map((x) => x.id));
      const createRes = cpService.createCp(
        {
          code: checked.codeForImport.trim().toUpperCase(),
          curriculumId: checked.curriculumId,
          subjectId: checked.subjectId,
          phase: checked.phase,
          element: checked.element.trim(),
          description: checked.description.trim(),
          version: checked.version.trim(),
          status: 'AKTIF',
          notes: `Diimpor dari dokumen "${doc.documentName}"${doc.regulationNumber ? ` (No. ${doc.regulationNumber})` : ''}, hal. ${checked.sourcePage}.`,
        },
        actor
      );

      if (!createRes.ok) {
        skippedCount += 1;
        updatedMap.set(cand.id, {
          ...checked,
          extractionStatus: 'PENDING_REVIEW',
          validationIssues: [
            createRes.message ?? 'Gagal menyimpan ke CpService.',
          ],
        });
        continue;
      }

      const createdCp = createRes.state.cps.find((x) => !cpBeforeIds.has(x.id));
      const createdCpId = createdCp?.id ?? `cp-imp-${Date.now()}`;

      importedCount += 1;
      updatedMap.set(cand.id, {
        ...checked,
        extractionStatus: 'IMPORTED',
        importedCpId: createdCpId,
        importedAt: nowLabel,
      });

      newTrackings.push({
        cpId: createdCpId,
        sourceDocumentId: doc.id,
        documentName: doc.documentName,
        regulationNumber: doc.regulationNumber,
        regulationYear: doc.regulationYear,
        sourcePage: checked.sourcePage,
        curriculumVersion: checked.version,
        extractionMethod: checked.extractionMethod,
        importedAt: nowLabel,
        importedBy: actor.name,
      });
    }

    const nextCandidates = this.state.candidates.map(
      (c) => updatedMap.get(c.id) ?? c
    );
    const nextDocs = this.state.documents.map((d) =>
      d.id === documentId ? this.recomputeDocumentStatus(d, nextCandidates) : d
    );

    const historyEntry: DocumentImportHistoryItem = {
      id: `imph-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      documentId: doc.id,
      documentName: doc.documentName,
      timestampLabel: nowLabel,
      actorName: actor.name,
      importedCount,
      skippedCount,
      summary: `Mengimpor ${importedCount} CP disetujui ke master CpService${skippedCount > 0 ? ` (${skippedCount} kandidat dilewati karena validasi)` : ''}.`,
    };

    this.commit({
      ...this.state,
      documents: nextDocs,
      candidates: nextCandidates,
      sourceTrackings: [...newTrackings, ...this.state.sourceTrackings],
      importHistory: [historyEntry, ...this.state.importHistory],
    });

    return {
      ok: importedCount > 0,
      importedCount,
      skippedCount,
      message:
        importedCount > 0
          ? `${importedCount} CP berhasil diimpor ke master CpService lengkap dengan Source Tracking.`
          : 'Tidak ada CP yang berhasil diimpor. Periksa kembali catatan validasi kandidat.',
    };
  }

  toggleArchiveDocument(documentId: string): { ok: boolean; message: string } {
    const doc = this.state.documents.find((d) => d.id === documentId);
    if (!doc) return { ok: false, message: 'Dokumen tidak ditemukan.' };
    const nextArchived = !doc.archived;
    const nowLabel = formatNowLabel(new Date());

    this.commit({
      ...this.state,
      documents: this.state.documents.map((d) =>
        d.id === documentId
          ? {
              ...d,
              archived: nextArchived,
              archivedAt: nextArchived ? nowLabel : null,
            }
          : d
      ),
    });

    return {
      ok: true,
      message: nextArchived
        ? `Dokumen "${doc.documentName}" diarsipkan (jejak sumber CP tetap terjaga).`
        : `Dokumen "${doc.documentName}" dipulihkan dari arsip.`,
    };
  }

  resetToSeed(): DocumentImportState {
    documentBinaryStore.clear();
    const seed = this.repository.reset();
    this.state = seed;
    this.listeners.forEach((listener) => listener(seed));
    return seed;
  }
}

export const documentImportService = new DocumentImportService(
  new LocalStorageDocumentImportRepository()
);
