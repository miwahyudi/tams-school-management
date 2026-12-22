import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  FileSearch,
  FileText,
  FileUp,
  Layers,
  RotateCcw,
  Save,
  ScanText,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Input,
  Select,
  Textarea,
} from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import {
  CANDIDATE_STATUS_LABELS,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  documentImportService,
} from '../../../services/documentProcessing/documentImportService';
import type { AuditActor } from '../../../services/institution/institutionService';
import type { CurriculumEntity, SubjectEntity } from '../../../types/curriculum';
import type {
  CurriculumDocumentRecord,
  DocumentImportState,
  DocumentProcessingStatus,
  ExtractedCpCandidate,
  ExtractedCpStatus,
  OcrProgressUpdate,
} from '../../../types/documentImport';
import type { InstitutionLevel } from '../../../types/domain';
import type { ColumnDef } from '../../../types/ui';
import { formatNumberID } from '../../../utils/format';
import { DocumentUploadModal } from './DocumentUploadModal';

export interface CurriculumDocumentsSectionProps {
  docState: DocumentImportState;
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  phases: string[];
  lockedLevel: InstitutionLevel;
  actor: AuditActor;
  initialDocumentId?: string;
  openUploadTrigger?: number;
  onProceedToCpValidation: (documentId?: string) => void;
}

function docStatusVariant(
  status: DocumentProcessingStatus
): 'success' | 'warning' | 'info' | 'danger' | 'neutral' {
  switch (status) {
    case 'IMPORTED':
    case 'APPROVED':
      return 'success';
    case 'EXTRACTED':
    case 'PROCESSING':
      return 'info';
    case 'REVIEW_REQUIRED':
      return 'warning';
    case 'FAILED':
      return 'danger';
    case 'UPLOADED':
      return 'neutral';
  }
}

function candidateStatusVariant(
  status: ExtractedCpStatus
): 'success' | 'warning' | 'info' | 'danger' | 'neutral' {
  switch (status) {
    case 'IMPORTED':
    case 'APPROVED':
      return 'success';
    case 'VALIDATED':
      return 'info';
    case 'NEEDS_MAPPING':
    case 'PENDING_REVIEW':
      return 'warning';
    case 'REJECTED':
      return 'danger';
    case 'IGNORED':
      return 'neutral';
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CurriculumDocumentsSection({
  docState,
  curriculums,
  subjects,
  phases,
  lockedLevel,
  actor,
  initialDocumentId,
  openUploadTrigger,
  onProceedToCpValidation,
}: CurriculumDocumentsSectionProps) {
  const { addToast } = useToast();

  const [selectedDocId, setSelectedDocId] = useState<string>(
    () => initialDocumentId || docState.documents[0]?.id || ''
  );
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<OcrProgressUpdate | null>(
    null
  );
  const [pageDrafts, setPageDrafts] = useState<Record<string, string>>({});
  const [readerWindowStart, setReaderWindowStart] = useState(0);
  const [mappingEdits, setMappingEdits] = useState<
    Record<
      string,
      {
        codeForImport: string;
        curriculumId: string;
        subjectId: string;
        phase: string;
        element: string;
        version: string;
        description: string;
      }
    >
  >({});

  useEffect(() => {
    if (initialDocumentId) {
      setSelectedDocId(initialDocumentId);
    }
  }, [initialDocumentId]);

  useEffect(() => {
    setReaderWindowStart(0);
  }, [selectedDocId]);

  useEffect(() => {
    if (openUploadTrigger && openUploadTrigger > 0) {
      setUploadModalOpen(true);
    }
  }, [openUploadTrigger]);

  const selectedDoc =
    docState.documents.find((d) => d.id === selectedDocId) ??
    docState.documents[0] ??
    null;

  const READER_PAGE_WINDOW = 20;
  const readerPages = selectedDoc
    ? selectedDoc.pages.slice(
        readerWindowStart,
        readerWindowStart + READER_PAGE_WINDOW
      )
    : [];

  const selectedDocCandidates = selectedDoc
    ? docState.candidates.filter((c) => c.sourceDocumentId === selectedDoc.id)
    : [];

  const pendingForCpModuleCount = selectedDocCandidates.filter(
    (c) =>
      c.extractionStatus !== 'IMPORTED' &&
      c.extractionStatus !== 'REJECTED' &&
      c.extractionStatus !== 'IGNORED'
  ).length;

  const handleRunOcr = async () => {
    if (!selectedDoc) return;
    setOcrRunning(true);
    setOcrProgress({
      page: 1,
      totalPages: Math.max(1, selectedDoc.pageCount),
      percent: 5,
      stage: 'Menyiapkan worker OCR lokal Tesseract.js...',
    });

    const res = await documentImportService.runOcrForDocument(
      selectedDoc.id,
      (upd) => setOcrProgress(upd)
    );
    setOcrRunning(false);
    setOcrProgress(null);

    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok ? 'OCR Lokal Selesai' : 'OCR Lokal Tidak Selesai',
      description: res.message,
    });
  };

  const handleSavePageCorrection = (docId: string, pageNumber: number) => {
    const key = `${docId}:${pageNumber}`;
    const value = pageDrafts[key];
    if (typeof value !== 'string') return;
    const res = documentImportService.savePageTextCorrection(
      docId,
      pageNumber,
      value
    );
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: 'Koreksi teks halaman tersimpan',
      description: res.message,
    });
  };

  const handleExtractCandidates = () => {
    if (!selectedDoc) return;
    const res = documentImportService.extractCandidatesFromDocument(
      selectedDoc.id
    );
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: 'Ekstraksi & Pemetaan CP diperbarui',
      description: res.message,
    });
  };

  const getMappingForm = (cand: ExtractedCpCandidate) => {
    return (
      mappingEdits[cand.id] ?? {
        codeForImport: cand.codeForImport,
        curriculumId: cand.curriculumId,
        subjectId: cand.subjectId ?? '',
        phase: cand.phase,
        element: cand.element,
        version: cand.version,
        description: cand.description,
      }
    );
  };

  const patchMappingForm = (
    cand: ExtractedCpCandidate,
    patch: Partial<{
      codeForImport: string;
      curriculumId: string;
      subjectId: string;
      phase: string;
      element: string;
      version: string;
      description: string;
    }>
  ) => {
    const current = getMappingForm(cand);
    setMappingEdits((prev) => ({
      ...prev,
      [cand.id]: { ...current, ...patch },
    }));
  };

  const handleSaveMapping = (cand: ExtractedCpCandidate) => {
    const form = getMappingForm(cand);
    const res = documentImportService.updateCandidate(cand.id, {
      codeForImport: form.codeForImport,
      curriculumId: form.curriculumId,
      subjectId: form.subjectId ? form.subjectId : null,
      phase: form.phase,
      element: form.element,
      version: form.version,
      description: form.description,
    });
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok ? 'Pemetaan CP tersimpan' : 'Gagal menyimpan pemetaan CP',
      description: res.message,
    });
  };

  const docColumns: ColumnDef<CurriculumDocumentRecord>[] = [
    {
      key: 'doc',
      header: 'Dokumen Resmi',
      render: (row) => (
        <div className="min-w-0 max-w-[270px] space-y-0.5">
          <p className="text-xs font-semibold text-slate-900 truncate">
            {row.documentName}
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            {row.fileName} · {formatFileSize(row.fileSizeBytes)} ·{' '}
            {row.pageCount} hal.
          </p>
          {row.regulationNumber && (
            <p className="text-[11px] font-mono text-slate-400 truncate">
              {row.regulationNumber} ({row.regulationYear})
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'format',
      header: 'Format & Jenjang',
      render: (row) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1 flex-wrap">
            <Badge variant="neutral">{row.fileFormat}</Badge>
            <Badge variant="info">Instalasi: {row.processedLevel}</Badge>
            {row.isDraftOrNonFinal ? (
              <Badge variant="warning">
                {row.documentLifecycleStatus ?? 'DRAF / NON-FINAL'}
              </Badge>
            ) : (
              row.cpContentAvailabilityStatus ===
                'NO_CP_CONTENT_FOR_INSTALLATION_LEVEL' && (
                <Badge variant="warning">Referensi Regulasi</Badge>
              )
            )}
          </div>
          {row.declaredEducationLevels &&
            row.declaredEducationLevels.length > 0 && (
              <p className="text-[11px] text-slate-500">
                Cakupan: {row.declaredEducationLevels.join(', ')}
              </p>
            )}
          {(row.detectedCpEducationLevels?.length ||
            row.detectedLevels.length > 0) && (
            <p className="text-[11px] text-slate-500">
              Konten CP:{' '}
              {(row.detectedCpEducationLevels &&
              row.detectedCpEducationLevels.length > 0
                ? row.detectedCpEducationLevels
                : row.detectedLevels
              ).join(', ')}
              {row.skippedOtherLevelCount > 0 &&
                ` (${row.skippedOtherLevelCount} dilewati)`}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'counts',
      header: 'Ekstraksi CP',
      render: (row) => (
        <div className="text-xs space-y-0.5">
          <p className="font-semibold text-slate-800">
            {formatNumberID(row.extractedCpCount)} kandidat CP
          </p>
          <p className="text-[11px] text-slate-500">
            {formatNumberID(row.extractedTpCount)} petunjuk TP ·{' '}
            {row.curriculumVersion}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1 flex-wrap">
            <Badge variant={docStatusVariant(row.status)}>
              {DOCUMENT_STATUS_LABELS[row.status]}
            </Badge>
            {row.isDraftOrNonFinal && (
              <Badge variant="warning">Diblokir Impor Master CP</Badge>
            )}
            {!row.isDraftOrNonFinal &&
              row.cpContentAvailabilityStatus ===
                'NO_CP_CONTENT_FOR_INSTALLATION_LEVEL' && (
                <Badge variant="warning">
                  NO_CP_CONTENT_FOR_INSTALLATION_LEVEL
                </Badge>
              )}
          </div>
          {row.archived && <Badge variant="neutral">Arsip</Badge>}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1 whitespace-nowrap">
          <Button
            size="sm"
            variant={selectedDoc?.id === row.id ? 'primary' : 'outline'}
            className="px-2.5"
            onClick={() => setSelectedDocId(row.id)}
            leftIcon={<FileSearch className="w-3.5 h-3.5" />}
          >
            Buka Reader
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="px-2"
            onClick={() => {
              const res = documentImportService.toggleArchiveDocument(row.id);
              addToast({
                variant: 'info',
                title: row.archived
                  ? 'Dokumen dipulihkan'
                  : 'Dokumen diarsipkan',
                description: res.message,
              });
            }}
            title={row.archived ? 'Pulihkan dokumen' : 'Arsipkan dokumen'}
            aria-label={
              row.archived
                ? `Pulihkan ${row.documentName}`
                : `Arsipkan ${row.documentName}`
            }
          >
            {row.archived ? (
              <RotateCcw className="w-3.5 h-3.5" />
            ) : (
              <Archive className="w-3.5 h-3.5" />
            )}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Penjelasan 4 Tahap Modul Kurikulum */}
      <Alert
        variant="info"
        title={`Alur Dokumen Resmi Kurikulum (Jenjang Terkunci: ${lockedLevel})`}
      >
        Unggah dokumen kurikulum resmi (PDF digital, PDF scan dengan OCR lokal
        Tesseract.js, atau DOCX maks. 20 MiB) ke <strong>Pustaka Dokumen</strong>
        , periksa teks pada <strong>Document Reader</strong>, lalu jalankan{' '}
        <strong>Ekstraksi & Pemetaan CP</strong>. Setelah dipetakan, kandidat
        CP diteruskan ke <strong>Modul CP</strong> untuk tahap{' '}
        <strong>Validasi & Persetujuan</strong> sebelum masuk ke{' '}
        <strong>Master CP</strong>.
      </Alert>

      {/* TAHAP 1 & 2: UPLOAD DOKUMEN RESMI & PUSTAKA DOKUMEN */}
      <Card
        title={`1–2. Pustaka Dokumen Resmi (${formatNumberID(docState.documents.length)})`}
        description="Unggah dokumen regulasi/CP resmi lalu pilih dokumen untuk dibuka pada Document Reader."
        action={
          <Button
            size="sm"
            onClick={() => setUploadModalOpen(true)}
            leftIcon={<FileUp className="w-3.5 h-3.5" />}
          >
            Upload Dokumen Resmi (PDF / DOCX)
          </Button>
        }
      >
        {docState.documents.length === 0 ? (
          <EmptyState
            title="Pustaka Dokumen masih kosong"
            description="Unggah dokumen resmi PDF atau DOCX kurikulum/CP untuk memulai pembacaan dokumen dan ekstraksi CP lokal."
            action={
              <Button size="sm" onClick={() => setUploadModalOpen(true)}>
                Upload Dokumen Resmi Pertama
              </Button>
            }
          />
        ) : (
          <DataTable
            columns={docColumns}
            data={docState.documents}
            rowKey={(r) => r.id}
          />
        )}
      </Card>

      {/* TAHAP 3: DOCUMENT READER */}
      {selectedDoc && (
        <Card
          title={`3. Document Reader · ${selectedDoc.documentName}`}
          description={`${selectedDoc.fileName} · ${DOCUMENT_TYPE_LABELS[selectedDoc.documentType]} · Diunggah ${selectedDoc.uploadedAt} oleh ${selectedDoc.uploadedBy}`}
          action={
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant={docStatusVariant(selectedDoc.status)}>
                {DOCUMENT_STATUS_LABELS[selectedDoc.status]}
              </Badge>
              {(selectedDoc.ocrRequired ||
                selectedDoc.fileFormat === 'PDF_SCAN') && (
                <Button
                  size="sm"
                  variant="primary"
                  disabled={ocrRunning}
                  onClick={handleRunOcr}
                  leftIcon={<ScanText className="w-3.5 h-3.5" />}
                >
                  {ocrRunning
                    ? 'Menjalankan OCR...'
                    : 'Jalankan OCR Lokal (Tesseract.js)'}
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={handleExtractCandidates}
                leftIcon={<Layers className="w-3.5 h-3.5" />}
              >
                Jalankan Ekstraksi CP
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
                <p className="text-[11px] text-slate-500">
                  Nomor & Tahun Regulasi
                </p>
                <p className="font-semibold text-slate-900 mt-0.5 truncate">
                  {selectedDoc.regulationNumber || 'Tidak tercantum'} (
                  {selectedDoc.regulationYear})
                </p>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
                <p className="text-[11px] text-slate-500">
                  Jenjang Dideklarasikan
                </p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {selectedDoc.educationLevelsDeclared.join(', ')}
                </p>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
                <p className="text-[11px] text-slate-500">Versi & Format</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {selectedDoc.curriculumVersion} · {selectedDoc.fileFormat} (
                  {formatFileSize(selectedDoc.fileSizeBytes)})
                </p>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
                <p className="text-[11px] text-slate-500">Deskripsi Dokumen</p>
                <p className="text-slate-700 mt-0.5 line-clamp-2">
                  {selectedDoc.description || '—'}
                </p>
              </div>
            </div>

            {selectedDoc.metadataSources &&
              selectedDoc.metadataSources.length > 0 && (
                <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-800">
                      Jejak Deteksi Metadata Otomatis
                    </p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {typeof selectedDoc.detectionConfidence === 'number' && (
                        <Badge variant="info">
                          Keyakinan: {selectedDoc.detectionConfidence}%
                        </Badge>
                      )}
                      {selectedDoc.metadataReviewStatus && (
                        <Badge variant="neutral">
                          Status: {selectedDoc.metadataReviewStatus}
                        </Badge>
                      )}
                      {selectedDoc.detectedCpEducationLevels &&
                        selectedDoc.detectedCpEducationLevels.length > 0 && (
                          <Badge variant="success">
                            Bagian CP:{' '}
                            {selectedDoc.detectedCpEducationLevels.join(', ')}
                          </Badge>
                        )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[11px]">
                    {selectedDoc.metadataSources.map((src) => (
                      <div
                        key={src.fieldKey}
                        className="rounded border border-slate-200 bg-white px-2.5 py-1.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-slate-700">
                            {src.fieldLabel}
                          </span>
                          <span className="text-slate-500">
                            {src.sourceLabel}
                          </span>
                        </div>
                        <p className="text-slate-800 truncate mt-0.5">
                          {src.detectedValue}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {selectedDoc.isDraftOrNonFinal && (
              <Alert
                variant="warning"
                title={`Dokumen Non-Final (${selectedDoc.documentLifecycleStatus ?? selectedDoc.documentType}) · Tidak Masuk Master CP`}
              >
                {selectedDoc.nonFinalReason ||
                  'Dokumen ini berstatus draf/rancangan/matriks/audit perubahan sehingga hanya disimpan sebagai arsip rujukan dan diblokir untuk impor otomatis ke Master CP.'}
              </Alert>
            )}

            {!selectedDoc.isDraftOrNonFinal &&
              selectedDoc.cpContentAvailabilityStatus ===
                'NO_CP_CONTENT_FOR_INSTALLATION_LEVEL' && (
                <Alert
                  variant="warning"
                  title="NO_CP_CONTENT_FOR_INSTALLATION_LEVEL · Tersimpan sebagai Referensi Regulasi"
                >
                  {selectedDoc.cpContentAvailabilityNote ||
                    `Konten CP aktual untuk jenjang instalasi ${lockedLevel} tidak ditemukan dalam dokumen ini. Dokumen disimpan sebagai referensi regulasi, dan CP ${lockedLevel} tidak diekstrak maupun diimpor.`}
                </Alert>
              )}

            {selectedDoc.errorMessage && (
              <Alert variant="danger" title="Kesalahan Pembacaan Dokumen">
                {selectedDoc.errorMessage}
              </Alert>
            )}

            {selectedDoc.skippedOtherLevelCount > 0 && (
              <Alert
                variant="info"
                title={`Filter Multi-Jenjang Aktif (Jenjang Instalasi: ${selectedDoc.processedLevel})`}
              >
                Dokumen memuat jenjang{' '}
                <strong>{selectedDoc.detectedLevels.join(', ')}</strong>.
                Sebanyak{' '}
                <strong>
                  {selectedDoc.skippedOtherLevelCount} entri jenjang lain
                </strong>{' '}
                dilewati otomatis agar hanya CP jenjang{' '}
                <strong>{selectedDoc.processedLevel}</strong> yang diekstrak.
              </Alert>
            )}

            {ocrProgress && (
              <div className="rounded-md border border-blue-200 bg-blue-50 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-blue-900 font-medium">
                  <span>{ocrProgress.stage}</span>
                  <span>
                    Hal. {ocrProgress.page}/{ocrProgress.totalPages} ·{' '}
                    {ocrProgress.percent}%
                  </span>
                </div>
                <div className="w-full h-2 bg-blue-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1E3A8A] transition-all"
                    style={{ width: `${ocrProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {selectedDoc.ocrLowConfidencePages.length > 0 && (
              <Alert
                variant="warning"
                title="Peringatan Tingkat Keyakinan OCR Rendah (< 75%)"
              >
                Halaman{' '}
                <strong>{selectedDoc.ocrLowConfidencePages.join(', ')}</strong>{' '}
                memiliki skor keyakinan OCR rendah. Periksa dan koreksi teks di
                bawah sebelum menjalankan Ekstraksi CP.
              </Alert>
            )}

            {selectedDoc.pages.length > 0 ? (
              <div className="space-y-2.5">
                {selectedDoc.pages.length > READER_PAGE_WINDOW && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <span className="text-slate-700">
                      Menampilkan halaman{' '}
                      <strong>
                        {readerWindowStart + 1}–
                        {Math.min(
                          selectedDoc.pages.length,
                          readerWindowStart + READER_PAGE_WINDOW
                        )}
                      </strong>{' '}
                      dari{' '}
                      <strong>{formatNumberID(selectedDoc.pages.length)}</strong>{' '}
                      halaman (paginasi aktif untuk membatasi memori browser)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={readerWindowStart === 0}
                        onClick={() =>
                          setReaderWindowStart((prev) =>
                            Math.max(0, prev - READER_PAGE_WINDOW)
                          )
                        }
                      >
                        Sebelumnya
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={
                          readerWindowStart + READER_PAGE_WINDOW >=
                          selectedDoc.pages.length
                        }
                        onClick={() =>
                          setReaderWindowStart((prev) =>
                            Math.min(
                              Math.max(
                                0,
                                selectedDoc.pages.length - READER_PAGE_WINDOW
                              ),
                              prev + READER_PAGE_WINDOW
                            )
                          )
                        }
                      >
                        Berikutnya
                      </Button>
                    </div>
                  </div>
                )}
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {readerPages.map((pg) => {
                    const pageKey = `${selectedDoc.id}:${pg.pageNumber}`;
                    const currentText =
                      pageDrafts[pageKey] ?? pg.correctedText ?? pg.text;
                    return (
                      <div
                        key={pg.pageNumber}
                        className="rounded-md border border-slate-200 bg-slate-50/50 p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <FileText className="w-3.5 h-3.5 text-[#1E3A8A]" />
                            <Badge variant="neutral">
                              Halaman {pg.pageNumber}
                            </Badge>
                            <Badge
                              variant={pg.hasTextLayer ? 'success' : 'warning'}
                            >
                              {pg.hasTextLayer
                                ? 'Lapisan Teks Digital'
                                : pg.ocrApplied
                                  ? `OCR (${pg.ocrConfidence ?? 0}%)`
                                  : 'Tanpa Lapisan Teks (Scan)'}
                            </Badge>
                            {pg.tableRows.length > 0 && (
                              <Badge variant="info">
                                {pg.tableRows.length} baris tabel
                              </Badge>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleSavePageCorrection(
                                selectedDoc.id,
                                pg.pageNumber
                              )
                            }
                          >
                            Simpan Koreksi Hal. {pg.pageNumber}
                          </Button>
                        </div>
                        <Textarea
                          aria-label={`Teks halaman ${pg.pageNumber}`}
                          rows={3}
                          value={currentText}
                          placeholder="Belum ada teks pada halaman ini. Jalankan OCR lokal atau ketik koreksi teks dokumen di sini..."
                          onChange={(e) =>
                            setPageDrafts((prev) => ({
                              ...prev,
                              [pageKey]: e.target.value,
                            }))
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <EmptyState
                title="Belum ada konten halaman terbaca"
                description="Pastikan dokumen PDF/DOCX valid lalu unggah ulang jika diperlukan."
              />
            )}
          </div>
        </Card>
      )}

      {/* TAHAP 4: EKSTRAKSI & PEMETAAN CP -> HANDOFF KE MODUL CP */}
      {selectedDoc && (
        <Card
          title={`4. Ekstraksi & Pemetaan CP (${formatNumberID(selectedDocCandidates.length)} Kandidat)`}
          description="Petakan kandidat CP hasil ekstraksi terhadap Kurikulum, Mata Pelajaran, Fase, dan Elemen, lalu lanjutkan ke Modul CP untuk Validasi & Persetujuan."
          action={
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                size="sm"
                variant="outline"
                onClick={handleExtractCandidates}
              >
                Ekstrak Ulang CP
              </Button>
              <Button
                size="sm"
                onClick={() => onProceedToCpValidation(selectedDoc.id)}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Lanjut ke Validasi & Persetujuan (Modul CP)
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            {selectedDoc.isDraftOrNonFinal && (
              <Alert
                variant="warning"
                title={`Ekstraksi Master CP Diblokir (${selectedDoc.documentLifecycleStatus ?? selectedDoc.documentType})`}
              >
                {selectedDoc.nonFinalReason ||
                  'Dokumen berstatus Draf / Rancangan / Matriks / Audit Perubahan tidak otomatis masuk ke kandidat Master CP.'}
              </Alert>
            )}

            {!selectedDoc.isDraftOrNonFinal &&
              selectedDoc.cpContentAvailabilityStatus ===
                'NO_CP_CONTENT_FOR_INSTALLATION_LEVEL' && (
                <Alert
                  variant="warning"
                  title={`Status: NO_CP_CONTENT_FOR_INSTALLATION_LEVEL (Jenjang ${lockedLevel})`}
                >
                  Konten CP aktual jenjang <strong>{lockedLevel}</strong> tidak
                  ditemukan pada dokumen ini. Dokumen dipertahankan sebagai
                  referensi regulasi dan impor CP {lockedLevel} dinonaktifkan.
                </Alert>
              )}

            {pendingForCpModuleCount > 0 && (
              <Alert
                variant="info"
                title={`${formatNumberID(pendingForCpModuleCount)} kandidat CP siap dilanjutkan ke tahap Validasi & Persetujuan`}
              >
                Setelah memastikan pemetaan Mata Pelajaran, Fase, dan Elemen
                sesuai, klik{' '}
                <strong>Lanjut ke Validasi & Persetujuan (Modul CP)</strong>{' '}
                untuk meninjau, menyetujui, dan memasukkan CP ke{' '}
                <strong>Master CP</strong>.
              </Alert>
            )}

            {selectedDocCandidates.length === 0 ? (
              <EmptyState
                title={
                  selectedDoc.isDraftOrNonFinal
                    ? `Dokumen Non-Final (${selectedDoc.documentLifecycleStatus ?? selectedDoc.documentType}) tidak diekstrak ke Master CP`
                    : selectedDoc.cpContentAvailabilityStatus ===
                        'NO_CP_CONTENT_FOR_INSTALLATION_LEVEL'
                      ? `Tidak ada konten CP ${lockedLevel} pada dokumen ini`
                      : 'Belum ada kandidat CP terekstrak untuk dokumen ini'
                }
                description={
                  selectedDoc.isDraftOrNonFinal
                    ? 'Dokumen draf/audit/rancangan disimpan terpisah dari regulasi resmi agar tidak otomatis masuk ke Master CP.'
                    : selectedDoc.cpContentAvailabilityStatus ===
                        'NO_CP_CONTENT_FOR_INSTALLATION_LEVEL'
                      ? `Status: NO_CP_CONTENT_FOR_INSTALLATION_LEVEL. Dokumen tersimpan sebagai referensi regulasi (konten CP terdeteksi: ${selectedDoc.detectedCpEducationLevels?.join(', ') || 'tidak ditemukan'}). CP ${lockedLevel} tidak diekstrak atau diimpor.`
                      : 'Jika dokumen merupakan PDF hasil scan, jalankan OCR lokal atau simpan koreksi teks pada Document Reader di atas lalu klik Ekstrak Ulang CP.'
                }
              />
            ) : (
              <div className="space-y-3.5">
                {selectedDocCandidates.map((cand) => {
                  const form = getMappingForm(cand);
                  const isImported = cand.extractionStatus === 'IMPORTED';
                  return (
                    <div
                      key={cand.id}
                      className="rounded-lg border border-slate-200 bg-white overflow-hidden"
                    >
                      <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {cand.codeForImport}
                          </span>
                          <Badge
                            variant={candidateStatusVariant(
                              cand.extractionStatus
                            )}
                          >
                            {CANDIDATE_STATUS_LABELS[cand.extractionStatus]}
                          </Badge>
                          <Badge variant="neutral">
                            Hal. {cand.sourcePage}
                          </Badge>
                          <Badge variant="neutral">
                            {cand.extractionMethod}
                          </Badge>
                        </div>

                        {!isImported ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleSaveMapping(cand)}
                            leftIcon={<Save className="w-3.5 h-3.5" />}
                          >
                            Simpan Pemetaan
                          </Button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Sudah di Master CP
                          </span>
                        )}
                      </div>

                      <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <div className="lg:col-span-5 space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Cuplikan Teks Dokumen (Hal. {cand.sourcePage})
                          </p>
                          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                            {cand.sourceSnippet}
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Mapel terdeteksi:{' '}
                            <strong className="text-slate-800">
                              {cand.detectedSubjectText}
                            </strong>{' '}
                            · Jenjang:{' '}
                            <strong className="text-slate-800">
                              {cand.detectedLevel ?? lockedLevel}
                            </strong>
                          </p>
                          {cand.validationIssues.length > 0 && (
                            <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 space-y-1">
                              <p className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                Catatan Pemetaan / Validasi (
                                {cand.validationIssues.length})
                              </p>
                              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-amber-900">
                                {cand.validationIssues.map((iss, i) => (
                                  <li key={i}>{iss}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>

                        <div className="lg:col-span-7 space-y-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Pemetaan ke Struktur Kurikulum
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <Input
                              label="Kode CP Impor"
                              disabled={isImported}
                              value={form.codeForImport}
                              onChange={(e) =>
                                patchMappingForm(cand, {
                                  codeForImport: e.target.value,
                                })
                              }
                            />
                            <Select
                              label="Mata Pelajaran"
                              disabled={isImported}
                              value={form.subjectId}
                              onChange={(e) =>
                                patchMappingForm(cand, {
                                  subjectId: e.target.value,
                                })
                              }
                              options={[
                                {
                                  value: '',
                                  label: '— Belum Terpetakan (NEEDS_MAPPING) —',
                                },
                                ...subjects.map((s) => ({
                                  value: s.id,
                                  label: `${s.code} · ${s.name}`,
                                })),
                              ]}
                            />
                            <Select
                              label="Fase"
                              disabled={isImported}
                              value={form.phase}
                              onChange={(e) =>
                                patchMappingForm(cand, {
                                  phase: e.target.value,
                                })
                              }
                              options={phases.map((p) => ({
                                value: p,
                                label: p,
                              }))}
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <Select
                              label="Kurikulum Target"
                              disabled={isImported}
                              value={form.curriculumId}
                              onChange={(e) =>
                                patchMappingForm(cand, {
                                  curriculumId: e.target.value,
                                })
                              }
                              options={curriculums.map((c) => ({
                                value: c.id,
                                label: `${c.code} (${c.effectiveYear})`,
                              }))}
                            />
                            <Input
                              label="Elemen CP"
                              disabled={isImported}
                              value={form.element}
                              onChange={(e) =>
                                patchMappingForm(cand, {
                                  element: e.target.value,
                                })
                              }
                            />
                            <Input
                              label="Versi CP"
                              disabled={isImported}
                              value={form.version}
                              onChange={(e) =>
                                patchMappingForm(cand, {
                                  version: e.target.value,
                                })
                              }
                            />
                          </div>

                          <Textarea
                            label="Deskripsi Capaian Pembelajaran"
                            disabled={isImported}
                            rows={2}
                            value={form.description}
                            onChange={(e) =>
                              patchMappingForm(cand, {
                                description: e.target.value,
                              })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {selectedDoc.tpHints.length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-slate-800">
                  Petunjuk / Contoh TP Terdeteksi pada Dokumen (
                  {selectedDoc.tpHints.length})
                </p>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {selectedDoc.tpHints.map((hint) => (
                    <li
                      key={hint.id}
                      className="rounded border border-slate-200 bg-white px-3 py-2"
                    >
                      <span className="font-mono text-[11px] text-slate-500">
                        Hal. {hint.sourcePage} · {hint.detectedSubjectText} ·{' '}
                        {hint.detectedPhase}
                      </span>
                      <p className="mt-0.5">{hint.text}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Modal Upload Dokumen Resmi dengan Deteksi Metadata Otomatis */}
      <DocumentUploadModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        curriculums={curriculums}
        lockedLevel={lockedLevel}
        actor={actor}
        onUploaded={(doc) => setSelectedDocId(doc.id)}
      />
    </div>
  );
}
