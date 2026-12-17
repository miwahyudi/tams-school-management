import type { DocumentImportState } from '../../types/documentImport';

export const DOCUMENT_IMPORT_STORAGE_KEY = 'tams_sprint7_doc_import_v1';

export interface DocumentImportRepository {
  load(): DocumentImportState;
  save(state: DocumentImportState): void;
  reset(): DocumentImportState;
}

export function createSeedDocumentImportState(): DocumentImportState {
  return {
    documents: [
      {
        id: 'doc-bskap-032-2024',
        fileName: 'Keputusan_BSKAP_032_H_KR_2024_CP_Dasmen.pdf',
        fileSizeBytes: 1_482_240,
        fileFormat: 'PDF_DIGITAL',
        documentName:
          'Keputusan Kepala BSKAP No. 032/H/KR/2024 tentang Capaian Pembelajaran',
        regulationNumber: '032/H/KR/2024',
        regulationYear: '2024',
        educationLevelsDeclared: ['SD', 'SMP'],
        detectedLevels: ['SD', 'SMP'],
        processedLevel: 'SD',
        skippedOtherLevelCount: 2,
        documentType: 'KEPUTUSAN_CP',
        curriculumVersion: 'v2.0',
        targetCurriculumId: 'cur-km-2024',
        description:
          'Dokumen regulasi resmi Capaian Pembelajaran multi-jenjang (SD & SMP). Hanya bagian jenjang SD (Fase A–C) yang diproses sesuai konfigurasi instalasi.',
        status: 'IMPORTED',
        uploadedAt: '15 Jul 2026 · 08:15',
        uploadedBy: 'Hendra Wijaya, S.Kom.',
        archived: false,
        archivedAt: null,
        pageCount: 3,
        hasTextLayer: true,
        ocrRequired: false,
        ocrLowConfidencePages: [],
        pages: [
          {
            pageNumber: 1,
            text: 'JENJANG SD/MI\nMata Pelajaran: Matematika\nFase B\nElemen: Bilangan\nCP-MTK-B-01: Peserta didik menunjukkan pemahaman dan intuisi bilangan (number sense) pada bilangan cacah sampai 10.000, membaca, menulis, menentukan nilai tempat, membandingkan, mengurutkan, serta melakukan operasi penjumlahan, pengurangan, perkalian, dan pembagian.',
            headings: ['JENJANG SD/MI', 'Mata Pelajaran: Matematika', 'Fase B'],
            tableRows: [],
            hasTextLayer: true,
            ocrApplied: false,
            ocrConfidence: null,
          },
          {
            pageNumber: 2,
            text: 'JENJANG SD/MI\nMata Pelajaran: Ilmu Pengetahuan Alam dan Sosial (IPAS)\nFase B\nElemen: Pemahaman IPAS\nCP-IPAS-B-01: Peserta didik menganalisis hubungan antara bentuk serta fungsi bagian tubuh pada manusia, memahami siklus hidup makhluk hidup dan upaya pelestariannya, serta mengidentifikasi sumber dan bentuk energi dalam kehidupan sehari-hari.',
            headings: [
              'JENJANG SD/MI',
              'Mata Pelajaran: Ilmu Pengetahuan Alam dan Sosial (IPAS)',
              'Fase B',
            ],
            tableRows: [],
            hasTextLayer: true,
            ocrApplied: false,
            ocrConfidence: null,
          },
          {
            pageNumber: 3,
            text: 'JENJANG SMP/MTs\nMata Pelajaran: Matematika\nFase D\nElemen: Aljabar\nPeserta didik dapat mengenali, memprediksi dan menggeneralisasi pola dalam bentuk susunan benda dan bilangan (diabaikan oleh filter jenjang SD).',
            headings: ['JENJANG SMP/MTs', 'Mata Pelajaran: Matematika', 'Fase D'],
            tableRows: [],
            hasTextLayer: true,
            ocrApplied: false,
            ocrConfidence: null,
          },
        ],
        extractedCpCount: 2,
        extractedTpCount: 0,
        tpHints: [],
        errorMessage: null,
      },
    ],
    candidates: [
      {
        id: 'extcp-seed-001',
        sourceDocumentId: 'doc-bskap-032-2024',
        codeFromSource: 'CP-MTK-B-01',
        codeForImport: 'CP-MTK-B-01',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-mtk',
        detectedSubjectText: 'Matematika',
        detectedLevel: 'SD',
        phase: 'Fase B',
        gradeLevelIfPresent: '',
        element: 'Bilangan',
        description:
          'Peserta didik menunjukkan pemahaman dan intuisi bilangan (number sense) pada bilangan cacah sampai 10.000, membaca, menulis, menentukan nilai tempat, membandingkan, mengurutkan, serta melakukan operasi penjumlahan, pengurangan, perkalian, dan pembagian.',
        version: 'v2.0',
        sourcePage: 1,
        sourceSnippet:
          'CP-MTK-B-01: Peserta didik menunjukkan pemahaman dan intuisi bilangan (number sense) pada bilangan cacah sampai 10.000, membaca, menulis, menentukan nilai tempat, membandingkan, mengurutkan, serta melakukan operasi penjumlahan, pengurangan, perkalian, dan pembagian.',
        extractionMethod: 'PDF_TEXT_LAYER',
        extractionStatus: 'IMPORTED',
        confidenceScore: 94,
        jpAllocationIfPresent: null,
        validationIssues: [],
        isDuplicate: false,
        duplicateCpId: null,
        importedCpId: 'cp-mtk-b-01',
        importedAt: '15 Jul 2026 · 08:30',
        reviewNote: 'Terverifikasi sesuai Lampiran BSKAP halaman 1.',
      },
      {
        id: 'extcp-seed-002',
        sourceDocumentId: 'doc-bskap-032-2024',
        codeFromSource: 'CP-IPAS-B-01',
        codeForImport: 'CP-IPAS-B-01',
        curriculumId: 'cur-km-2024',
        subjectId: 'sub-ipas',
        detectedSubjectText: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
        detectedLevel: 'SD',
        phase: 'Fase B',
        gradeLevelIfPresent: '',
        element: 'Pemahaman IPAS',
        description:
          'Peserta didik menganalisis hubungan antara bentuk serta fungsi bagian tubuh pada manusia, memahami siklus hidup makhluk hidup dan upaya pelestariannya, serta mengidentifikasi sumber dan bentuk energi dalam kehidupan sehari-hari.',
        version: 'v2.0',
        sourcePage: 2,
        sourceSnippet:
          'CP-IPAS-B-01: Peserta didik menganalisis hubungan antara bentuk serta fungsi bagian tubuh pada manusia, memahami siklus hidup makhluk hidup dan upaya pelestariannya, serta mengidentifikasi sumber dan bentuk energi dalam kehidupan sehari-hari.',
        extractionMethod: 'PDF_TEXT_LAYER',
        extractionStatus: 'IMPORTED',
        confidenceScore: 93,
        jpAllocationIfPresent: null,
        validationIssues: [],
        isDuplicate: false,
        duplicateCpId: null,
        importedCpId: 'cp-ipas-b-01',
        importedAt: '15 Jul 2026 · 08:40',
        reviewNote: 'Terverifikasi sesuai Lampiran BSKAP halaman 2.',
      },
    ],
    sourceTrackings: [
      {
        cpId: 'cp-mtk-b-01',
        sourceDocumentId: 'doc-bskap-032-2024',
        documentName:
          'Keputusan Kepala BSKAP No. 032/H/KR/2024 tentang Capaian Pembelajaran',
        regulationNumber: '032/H/KR/2024',
        regulationYear: '2024',
        sourcePage: 1,
        curriculumVersion: 'v2.0',
        extractionMethod: 'PDF_TEXT_LAYER',
        importedAt: '15 Jul 2026 · 08:30',
        importedBy: 'Hendra Wijaya, S.Kom.',
      },
      {
        cpId: 'cp-ipas-b-01',
        sourceDocumentId: 'doc-bskap-032-2024',
        documentName:
          'Keputusan Kepala BSKAP No. 032/H/KR/2024 tentang Capaian Pembelajaran',
        regulationNumber: '032/H/KR/2024',
        regulationYear: '2024',
        sourcePage: 2,
        curriculumVersion: 'v2.0',
        extractionMethod: 'PDF_TEXT_LAYER',
        importedAt: '15 Jul 2026 · 08:40',
        importedBy: 'Hendra Wijaya, S.Kom.',
      },
    ],
    importHistory: [
      {
        id: 'imph-seed-001',
        documentId: 'doc-bskap-032-2024',
        documentName:
          'Keputusan Kepala BSKAP No. 032/H/KR/2024 tentang Capaian Pembelajaran',
        timestampLabel: '15 Jul 2026 · 08:40',
        actorName: 'Hendra Wijaya, S.Kom.',
        importedCount: 2,
        skippedCount: 0,
        summary:
          'Impor 2 CP jenjang SD (CP-MTK-B-01 & CP-IPAS-B-01) dari dokumen multi-jenjang BSKAP 2024 (2 entri jenjang SMP diabaikan otomatis).',
      },
    ],
  };
}

export class LocalStorageDocumentImportRepository
  implements DocumentImportRepository
{
  private readonly storageKey: string;

  constructor(storageKey: string = DOCUMENT_IMPORT_STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  load(): DocumentImportState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createSeedDocumentImportState();
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        const seed = createSeedDocumentImportState();
        this.save(seed);
        return seed;
      }
      const parsed = JSON.parse(raw) as Partial<DocumentImportState>;
      if (
        !Array.isArray(parsed.documents) ||
        !Array.isArray(parsed.candidates) ||
        !Array.isArray(parsed.sourceTrackings) ||
        !Array.isArray(parsed.importHistory)
      ) {
        const seed = createSeedDocumentImportState();
        this.save(seed);
        return seed;
      }
      return {
        documents: parsed.documents,
        candidates: parsed.candidates,
        sourceTrackings: parsed.sourceTrackings,
        importHistory: parsed.importHistory,
      };
    } catch {
      const seed = createSeedDocumentImportState();
      this.save(seed);
      return seed;
    }
  }

  save(state: DocumentImportState): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // Abaikan jika kuota penyimpanan penuh
    }
  }

  reset(): DocumentImportState {
    const seed = createSeedDocumentImportState();
    this.save(seed);
    return seed;
  }
}
