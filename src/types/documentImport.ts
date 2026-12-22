import type { InstitutionLevel } from './domain';

export type DocumentFormat = 'PDF_DIGITAL' | 'PDF_SCAN' | 'DOCX';

export type DocumentProcessingStatus =
  | 'UPLOADED'
  | 'PROCESSING'
  | 'EXTRACTED'
  | 'REVIEW_REQUIRED'
  | 'APPROVED'
  | 'IMPORTED'
  | 'FAILED';

export type CurriculumDocumentType =
  | 'KEPUTUSAN_CP'
  | 'KEPUTUSAN_KURIKULUM'
  | 'DRAF_DOKUMEN'
  | 'RANCANGAN_REGULASI'
  | 'MATRIKS_PERUBAHAN'
  | 'AUDIT_PERUBAHAN'
  | 'STRUKTUR_KURIKULUM'
  | 'PANDUAN_PEMBELAJARAN'
  | 'PANDUAN_ASESMEN'
  | 'STANDAR_ISI'
  | 'STANDAR_KOMPETENSI'
  | 'SILABUS_INSTANSI'
  | 'LAINNYA';

export type DocumentLifecycleStatus =
  | 'KEPUTUSAN_RESMI'
  | 'DOKUMEN_DRAF'
  | 'RANCANGAN_REGULASI'
  | 'MATRIKS_PERUBAHAN'
  | 'AUDIT_PERUBAHAN'
  | 'PANDUAN_PENDUKUNG';

export type ExtractionMethod =
  | 'PDF_TEXT_LAYER'
  | 'PDF_OCR_TESSERACT'
  | 'DOCX_MAMMOTH'
  | 'MANUAL_CORRECTION';

export type CpContentAvailabilityStatus =
  | 'CP_CONTENT_AVAILABLE'
  | 'NO_CP_CONTENT_FOR_INSTALLATION_LEVEL';

export type MetadataFieldStatus =
  | 'TERDETEKSI'
  | 'PERLU_KONFIRMASI'
  | 'BELUM_DITEMUKAN'
  | 'HASIL_PENCOCOKAN';

export type MetadataReviewStatus =
  | 'OTOMATIS_LENGKAP'
  | 'PERLU_TINJAUAN'
  | 'DIKOREKSI_PENGGUNA'
  | 'BELUM_DITINJAU';

export interface MetadataDetectionSourceItem {
  fieldKey:
    | 'documentName'
    | 'regulationNumber'
    | 'regulationYear'
    | 'documentType'
    | 'documentLifecycle'
    | 'curriculumVersion'
    | 'targetCurriculumId'
    | 'educationLevels'
    | 'cpContentAvailability';
  fieldLabel: string;
  detectedValue: string;
  status: MetadataFieldStatus;
  sourceLabel: string;
  sourcePages: number[];
  evidenceSnippet?: string;
  note?: string;
}

export interface CurriculumMatchCandidate {
  curriculumId: string;
  code: string;
  name: string;
  educationLevel: InstitutionLevel;
  effectiveYear: string;
  status: string;
  score: number;
  reasons: string[];
}

export interface DocumentMetadataDetectionResult {
  documentTitle: string;
  originalFilename: string;
  regulationNumber: string;
  regulationNumberCandidates: Array<{ value: string; pages: number[] }>;
  regulationYear: string;
  regulationYearCandidates: Array<{
    value: string;
    origin: 'NOMOR_REGULASI' | 'TANGGAL_PENETAPAN' | 'TEKS_DOKUMEN';
    pages: number[];
  }>;
  documentType: CurriculumDocumentType | '';
  documentLifecycleStatus: DocumentLifecycleStatus;
  isDraftOrNonFinal: boolean;
  nonFinalReason?: string;
  curriculumVersion: string;
  declaredEducationLevels: InstitutionLevel[];
  detectedCpEducationLevels: InstitutionLevel[];
  levelPageRanges: Partial<Record<InstitutionLevel, number[]>>;
  declaredLevelPageRanges?: Partial<Record<InstitutionLevel, number[]>>;
  installationEducationLevel: InstitutionLevel;
  cpContentAvailabilityStatus: CpContentAvailabilityStatus;
  cpContentAvailabilityNote: string;
  matchedCurriculumId: string;
  curriculumCandidates: CurriculumMatchCandidate[];
  curriculumMatchNote?: string;
  sourcePages: number[];
  extractionMethod: ExtractionMethod;
  detectionConfidence: number;
  metadataReviewStatus: MetadataReviewStatus;
  fieldStatuses: Record<
    | 'documentName'
    | 'regulationNumber'
    | 'regulationYear'
    | 'documentType'
    | 'curriculumVersion'
    | 'targetCurriculumId'
    | 'educationLevels',
    MetadataFieldStatus
  >;
  sources: MetadataDetectionSourceItem[];
  conflicts: string[];
  lowOcrConfidencePages: number[];
  summaryDescription: string;
}

export type ExtractedCpStatus =
  | 'PENDING_REVIEW'
  | 'NEEDS_MAPPING'
  | 'VALIDATED'
  | 'APPROVED'
  | 'REJECTED'
  | 'IGNORED'
  | 'IMPORTED';

export interface DocumentUploadMetadataInput {
  documentName: string;
  regulationNumber: string;
  regulationYear: string;
  educationLevelsDeclared: InstitutionLevel[];
  documentType: CurriculumDocumentType | '';
  curriculumVersion: string;
  targetCurriculumId: string;
  description: string;
}

export interface ExtractedPageContent {
  pageNumber: number;
  text: string;
  headings: string[];
  tableRows: string[][];
  hasTextLayer: boolean;
  ocrApplied: boolean;
  ocrConfidence: number | null;
  correctedText?: string;
}

export interface ExtractedTpHint {
  id: string;
  sourcePage: number;
  detectedSubjectText: string;
  detectedPhase: string;
  text: string;
}

export interface ExtractedCpCandidate {
  id: string;
  sourceDocumentId: string;
  codeFromSource: string | null;
  codeForImport: string;
  curriculumId: string;
  subjectId: string | null;
  detectedSubjectText: string;
  detectedLevel: InstitutionLevel | null;
  phase: string;
  gradeLevelIfPresent: string;
  element: string;
  description: string;
  version: string;
  sourcePage: number;
  sourceSnippet: string;
  extractionMethod: ExtractionMethod;
  extractionStatus: ExtractedCpStatus;
  confidenceScore: number | null;
  jpAllocationIfPresent: number | null;
  validationIssues: string[];
  isDuplicate: boolean;
  duplicateCpId: string | null;
  importedCpId: string | null;
  importedAt: string | null;
  reviewNote: string;
}

export interface CpSourceTrackingRecord {
  cpId: string;
  sourceDocumentId: string;
  documentName: string;
  regulationNumber: string;
  regulationYear: string;
  sourcePage: number;
  curriculumVersion: string;
  extractionMethod: ExtractionMethod;
  importedAt: string;
  importedBy: string;
}

export interface DocumentImportHistoryItem {
  id: string;
  documentId: string;
  documentName: string;
  timestampLabel: string;
  actorName: string;
  importedCount: number;
  skippedCount: number;
  summary: string;
}

export interface CurriculumDocumentRecord {
  id: string;
  fileName: string;
  originalFilename?: string;
  fileSizeBytes: number;
  fileFormat: DocumentFormat;
  documentName: string;
  documentTitle?: string;
  regulationNumber: string;
  regulationYear: string;
  educationLevelsDeclared: InstitutionLevel[];
  declaredEducationLevels?: InstitutionLevel[];
  detectedLevels: InstitutionLevel[];
  detectedCpEducationLevels?: InstitutionLevel[];
  installationEducationLevel?: InstitutionLevel;
  cpContentAvailabilityStatus?: CpContentAvailabilityStatus;
  cpContentAvailabilityNote?: string;
  isRegulationReferenceOnly?: boolean;
  processedLevel: InstitutionLevel;
  skippedOtherLevelCount: number;
  documentType: CurriculumDocumentType;
  documentLifecycleStatus?: DocumentLifecycleStatus;
  isDraftOrNonFinal?: boolean;
  nonFinalReason?: string;
  curriculumVersion: string;
  targetCurriculumId: string;
  matchedCurriculumId?: string;
  description: string;
  status: DocumentProcessingStatus;
  uploadedAt: string;
  uploadedBy: string;
  archived: boolean;
  archivedAt: string | null;
  pageCount: number;
  hasTextLayer: boolean;
  ocrRequired: boolean;
  ocrLowConfidencePages: number[];
  pages: ExtractedPageContent[];
  extractedCpCount: number;
  extractedTpCount: number;
  tpHints: ExtractedTpHint[];
  sourcePages?: number[];
  metadataExtractionMethod?: ExtractionMethod;
  detectionConfidence?: number | null;
  metadataReviewStatus?: MetadataReviewStatus;
  metadataSources?: MetadataDetectionSourceItem[];
  metadataConflicts?: string[];
  errorMessage: string | null;
}

export interface DocumentImportState {
  documents: CurriculumDocumentRecord[];
  candidates: ExtractedCpCandidate[];
  sourceTrackings: CpSourceTrackingRecord[];
  importHistory: DocumentImportHistoryItem[];
}

export interface OcrProgressUpdate {
  page: number;
  totalPages: number;
  percent: number;
  stage: string;
  phase?: 'PDF_PARSE' | 'PDF_OCR' | 'DOCX_PARSE';
  batchIndex?: number;
  totalBatches?: number;
}

export type DocumentUploadValidationErrors = Partial<
  Record<
    keyof DocumentUploadMetadataInput | 'file' | 'duplicateConfirmation',
    string
  >
>;
