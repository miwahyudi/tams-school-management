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
  | 'STRUKTUR_KURIKULUM'
  | 'PANDUAN_PEMBELAJARAN'
  | 'SILABUS_INSTANSI'
  | 'LAINNYA';

export type ExtractionMethod =
  | 'PDF_TEXT_LAYER'
  | 'PDF_OCR_TESSERACT'
  | 'DOCX_MAMMOTH'
  | 'MANUAL_CORRECTION';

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
  documentType: CurriculumDocumentType;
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
  fileSizeBytes: number;
  fileFormat: DocumentFormat;
  documentName: string;
  regulationNumber: string;
  regulationYear: string;
  educationLevelsDeclared: InstitutionLevel[];
  detectedLevels: InstitutionLevel[];
  processedLevel: InstitutionLevel;
  skippedOtherLevelCount: number;
  documentType: CurriculumDocumentType;
  curriculumVersion: string;
  targetCurriculumId: string;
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
}

export type DocumentUploadValidationErrors = Partial<
  Record<keyof DocumentUploadMetadataInput | 'file', string>
>;
