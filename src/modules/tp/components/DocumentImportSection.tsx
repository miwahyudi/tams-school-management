import { useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Download,
  FileSearch,
  FileText,
  FileUp,
  RotateCcw,
  ScanText,
  X,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Input,
  Modal,
  Select,
  Textarea,
} from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import {
  CANDIDATE_STATUS_LABELS,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  documentImportService,
  validateUploadMetadata,
} from '../../../services/documentProcessing/documentImportService';
import type { AuditActor } from '../../../services/institution/institutionService';
import type { CurriculumEntity, SubjectEntity } from '../../../types/curriculum';
import type {
  CurriculumDocumentRecord,
  CurriculumDocumentType,
  DocumentImportState,
  DocumentProcessingStatus,
  DocumentUploadMetadataInput,
  DocumentUploadValidationErrors,
  ExtractedCpCandidate,
  ExtractedCpStatus,
  OcrProgressUpdate,
} from '../../../types/documentImport';
import type { InstitutionLevel } from '../../../types/domain';
import type { ColumnDef } from '../../../types/ui';
import { formatNumberID } from '../../../utils/format';

export interface DocumentImportSectionProps {
  docState: DocumentImportState;
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  phases: string[];
  lockedLevel: InstitutionLevel;
  actor: AuditActor;
}

const ALL_LEVELS: InstitutionLevel[] = ['PAUD', 'SD', 'SMP', 'SMA'];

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

export function DocumentImportSection({
  docState,
  curriculums,
  subjects,
  phases,
  lockedLevel,
  actor,
}: DocumentImportSectionProps) {
  const { addToast } = useToast();
  const activeCurriculum =
    curriculums.find((c) => c.status === 'AKTIF' && !c.archived) ??
    curriculums[0];

  const [selectedDocId, setSelectedDocId] = useState<string>(
    () => docState.documents[0]?.id ?? ''
  );
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadErrors, setUploadErrors] =
    useState<DocumentUploadValidationErrors>({});
  const [uploadMeta, setUploadMeta] = useState<DocumentUploadMetadataInput>({
    documentName: '',
    regulationNumber: '',
    regulationYear: '2024',
    educationLevelsDeclared: [lockedLevel],
    documentType: 'KEPUTUSAN_CP',
    curriculumVersion: 'v2.0',
    targetCurriculumId: activeCurriculum?.id ?? '',
    description: '',
  });

  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<OcrProgressUpdate | null>(
    null
  );
  const [pageDrafts, setPageDrafts] = useState<Record<string, string>>({});
  const [candidateEdits, setCandidateEdits] = useState<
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
        reviewNote: string;
      }
    >
  >({});

  const selectedDoc =
    docState.documents.find((d) => d.id === selectedDocId) ??
    docState.documents[0] ??
    null;

  const selectedDocCandidates = selectedDoc
    ? docState.candidates.filter((c) => c.sourceDocumentId === selectedDoc.id)
    : [];

  const approvedReadyCount = selectedDocCandidates.filter(
    (c) => c.extractionStatus === 'APPROVED'
  ).length;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (file && !uploadMeta.documentName.trim()) {
      setUploadMeta((prev) => ({
        ...prev,
        documentName: file.name.replace(/\.(pdf|docx)$/i, ''),
      }));
    }
    setUploadErrors((prev) => ({ ...prev, file: undefined }));
  };

  const toggleDeclaredLevel = (lvl: InstitutionLevel) => {
    setUploadMeta((prev) => {
      const exists = prev.educationLevelsDeclared.includes(lvl);
      const next = exists
        ? prev.educationLevelsDeclared.filter((x) => x !== lvl)
        : [...prev.educationLevelsDeclared, lvl];
      return { ...prev, educationLevelsDeclared: next };
    });
  };

  const handleUploadSubmit = async () => {
    const errs = validateUploadMetadata(uploadMeta, selectedFile);
    setUploadErrors(errs);
    if (Object.keys(errs).length > 0 || !selectedFile) {
      addToast({
        variant: 'warning',
        title: 'Validasi unggah dokumen gagal',
        description:
          errs.file ?? 'Lengkapi metadata dokumen kurikulum terlebih dahulu.',
      });
      return;
    }

    setIsUploading(true);
    const res = await documentImportService.uploadAndProcessDocument(
      selectedFile,
      uploadMeta,
      actor
    );
    setIsUploading(false);

    if (res.document) {
      setSelectedDocId(res.document.id);
    }

    addToast({
      variant: res.ok ? 'success' : 'danger',
      title: res.ok ? 'Dokumen berhasil diproses' : 'Pemrosesan dokumen gagal',
      description: res.message,
    });

    if (res.ok || res.document) {
      setUploadModalOpen(false);
      setSelectedFile(null);
      setUploadMeta({
        documentName: '',
        regulationNumber: '',
        regulationYear: '2024',
        educationLevelsDeclared: [lockedLevel],
        documentType: 'KEPUTUSAN_CP',
        curriculumVersion: 'v2.0',
        targetCurriculumId: activeCurriculum?.id ?? '',
        description: '',
      });
      setUploadErrors({});
    }
  };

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

  const handleReExtract = () => {
    if (!selectedDoc) return;
    const res = documentImportService.extractCandidatesFromDocument(
      selectedDoc.id
    );
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: 'Ekstraksi CP diperbarui',
      description: res.message,
    });
  };

  const getCandidateForm = (cand: ExtractedCpCandidate) => {
    return (
      candidateEdits[cand.id] ?? {
        codeForImport: cand.codeForImport,
        curriculumId: cand.curriculumId,
        subjectId: cand.subjectId ?? '',
        phase: cand.phase,
        element: cand.element,
        version: cand.version,
        description: cand.description,
        reviewNote: cand.reviewNote,
      }
    );
  };

  const patchCandidateForm = (
    cand: ExtractedCpCandidate,
    patch: Partial<{
      codeForImport: string;
      curriculumId: string;
      subjectId: string;
      phase: string;
      element: string;
      version: string;
      description: string;
      reviewNote: string;
    }>
  ) => {
    const current = getCandidateForm(cand);
    setCandidateEdits((prev) => ({
      ...prev,
      [cand.id]: { ...current, ...patch },
    }));
  };

  const handleSaveCandidateCorrection = (cand: ExtractedCpCandidate) => {
    const form = getCandidateForm(cand);
    const res = documentImportService.updateCandidate(cand.id, {
      codeForImport: form.codeForImport,
      curriculumId: form.curriculumId,
      subjectId: form.subjectId ? form.subjectId : null,
      phase: form.phase,
      element: form.element,
      version: form.version,
      description: form.description,
      reviewNote: form.reviewNote,
    });
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok ? 'Koreksi kandidat CP tersimpan' : 'Gagal menyimpan koreksi',
      description: res.message,
    });
  };

  const handleCandidateDecision = (
    cand: ExtractedCpCandidate,
    decision: 'APPROVED' | 'REJECTED' | 'IGNORED' | 'PENDING_REVIEW'
  ) => {
    // Jika user sempat mengubah kolom di form lokal, simpan dulu koreksinya sebelum approve
    if (candidateEdits[cand.id]) {
      const form = candidateEdits[cand.id];
      documentImportService.updateCandidate(cand.id, {
        codeForImport: form.codeForImport,
        curriculumId: form.curriculumId,
        subjectId: form.subjectId ? form.subjectId : null,
        phase: form.phase,
        element: form.element,
        version: form.version,
        description: form.description,
        reviewNote: form.reviewNote,
      });
    }
    const res = documentImportService.setCandidateDecision(cand.id, decision);
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok
        ? `Kandidat ${CANDIDATE_STATUS_LABELS[decision]}`
        : 'Keputusan kandidat ditolak',
      description: res.message,
    });
  };

  const handleImportApproved = () => {
    if (!selectedDoc) return;
    const res = documentImportService.importApprovedCandidates(
      selectedDoc.id,
      actor
    );
    addToast({
      variant: res.ok ? 'success' : 'warning',
      title: res.ok
        ? `${res.importedCount} CP diimpor ke CpService`
        : 'Impor CP belum dapat dijalankan',
      description: res.message,
    });
  };

  const docColumns: ColumnDef<CurriculumDocumentRecord>[] = [
    {
      key: 'doc',
      header: 'Dokumen Kurikulum',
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
            <Badge variant="info">Diproses: {row.processedLevel}</Badge>
          </div>
          {row.detectedLevels.length > 0 && (
            <p className="text-[11px] text-slate-500">
              Terdeteksi: {row.detectedLevels.join(', ')}
              {row.skippedOtherLevelCount > 0 &&
                ` (${row.skippedOtherLevelCount} dilewati)`}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'counts',
      header: 'Hasil Ekstraksi',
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
          <Badge variant={docStatusVariant(row.status)}>
            {DOCUMENT_STATUS_LABELS[row.status]}
          </Badge>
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
            Tinjau
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="px-2"
            onClick={() => {
              const res = documentImportService.toggleArchiveDocument(row.id);
              addToast({
                variant: 'info',
                title: row.archived ? 'Dokumen dipulihkan' : 'Dokumen diarsipkan',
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
    <div className="space-y-4">
      <Alert
        variant="info"
        title={`Pipeline Impor Dokumen & Ekstraksi CP Lokal (Jenjang Terkunci: ${lockedLevel})`}
      >
        Unggah dokumen PDF digital, PDF hasil scan (OCR lokal Tesseract.js),
        atau DOCX (maksimal 10 MB). Dokumen multi-jenjang difilter otomatis
        untuk jenjang <strong>{lockedLevel}</strong>. Setiap kandidat CP wajib
        ditinjau dan disetujui secara eksplisit sebelum masuk ke{' '}
        <strong>CpService</strong>.
      </Alert>

      {/* Document Library */}
      <Card
        title={`Pustaka Dokumen Kurikulum (${formatNumberID(docState.documents.length)})`}
        description="Daftar dokumen resmi yang diunggah beserta status pemrosesan, filter jenjang, dan jumlah kandidat CP."
        action={
          <Button
            size="sm"
            onClick={() => setUploadModalOpen(true)}
            leftIcon={<FileUp className="w-3.5 h-3.5" />}
          >
            Unggah Dokumen (PDF / DOCX)
          </Button>
        }
      >
        {docState.documents.length === 0 ? (
          <EmptyState
            title="Belum ada dokumen kurikulum diunggah"
            description="Unggah file PDF atau DOCX dokumen CP/Kurikulum untuk mulai mengekstrak CP secara lokal."
            action={
              <Button size="sm" onClick={() => setUploadModalOpen(true)}>
                Unggah Dokumen Pertama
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

      {/* Workspace Inspeksi, OCR & Review Approval Dokumen Terpilih */}
      {selectedDoc && (
        <div className="space-y-4">
          <Card
            title={`Ruang Tinjauan Dokumen · ${selectedDoc.documentName}`}
            description={`${selectedDoc.fileName} · ${DOCUMENT_TYPE_LABELS[selectedDoc.documentType]} · Diunggah ${selectedDoc.uploadedAt} oleh ${selectedDoc.uploadedBy}`}
            action={
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant={docStatusVariant(selectedDoc.status)}>
                  {DOCUMENT_STATUS_LABELS[selectedDoc.status]}
                </Badge>
                {approvedReadyCount > 0 && (
                  <Button
                    size="sm"
                    onClick={handleImportApproved}
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                  >
                    Impor {approvedReadyCount} CP Disetujui ke CpService
                  </Button>
                )}
              </div>
            }
          >
            <div className="space-y-4">
              {/* Ringkasan Detail Metadata Dokumen */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
                  <p className="text-[11px] text-slate-500">Nomor & Tahun Regulasi</p>
                  <p className="font-semibold text-slate-900 mt-0.5 truncate">
                    {selectedDoc.regulationNumber || 'Tidak tercantum'} ({selectedDoc.regulationYear})
                  </p>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
                  <p className="text-[11px] text-slate-500">Jenjang Dideklarasikan</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selectedDoc.educationLevelsDeclared.join(', ')}
                  </p>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
                  <p className="text-[11px] text-slate-500">Versi & Format</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selectedDoc.curriculumVersion} · {selectedDoc.fileFormat} ({formatFileSize(selectedDoc.fileSizeBytes)})
                  </p>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
                  <p className="text-[11px] text-slate-500">Deskripsi Dokumen</p>
                  <p className="text-slate-700 mt-0.5 line-clamp-2">
                    {selectedDoc.description || '—'}
                  </p>
                </div>
              </div>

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
                  Dokumen ini memuat jenjang{' '}
                  <strong>{selectedDoc.detectedLevels.join(', ')}</strong>.
                  Sebanyak{' '}
                  <strong>
                    {selectedDoc.skippedOtherLevelCount} bagian/entri jenjang
                    lain
                  </strong>{' '}
                  dilewati otomatis agar hanya CP jenjang{' '}
                  <strong>{selectedDoc.processedLevel}</strong> yang masuk ke
                  tinjauan.
                </Alert>
              )}

              {/* Panel OCR & Koreksi Teks Halaman */}
              {selectedDoc.pages.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-[#1E3A8A]" />
                        Inspeksi Teks Halaman & Koreksi OCR (
                        {selectedDoc.pages.length} Halaman)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {selectedDoc.ocrRequired
                          ? 'PDF terdeteksi tanpa lapisan teks (hasil scan). Jalankan OCR lokal Tesseract.js atau ketik/koreksi teks halaman lalu jalankan Ekstrak CP.'
                          : 'Periksa teks asli yang terbaca per halaman. Anda dapat mengoreksi teks dan menjalankan Ekstrak Ulang CP jika diperlukan.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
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
                        onClick={handleReExtract}
                      >
                        Ekstrak / Impor Ulang CP
                      </Button>
                    </div>
                  </div>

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
                      <strong>
                        {selectedDoc.ocrLowConfidencePages.join(', ')}
                      </strong>{' '}
                      memiliki skor keyakinan OCR rendah. Periksa dan koreksi
                      teks di bawah sebelum mengekstrak CP.
                    </Alert>
                  )}

                  <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                    {selectedDoc.pages.map((pg) => {
                      const pageKey = `${selectedDoc.id}:${pg.pageNumber}`;
                      const currentText =
                        pageDrafts[pageKey] ?? pg.correctedText ?? pg.text;
                      return (
                        <div
                          key={pg.pageNumber}
                          className="rounded-md border border-slate-200 bg-white p-3 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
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
              )}

              {/* Panel Perbandingan Teks Sumber vs Hasil Ekstraksi & Pemetaan CP */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900">
                      Review & Persetujuan Kandidat CP (
                      {selectedDocCandidates.length})
                    </h4>
                    <p className="text-xs text-slate-500">
                      Bandingkan teks sumber dokumen di sisi kiri dengan hasil
                      pemetaan di sisi kanan. CP hanya masuk ke{' '}
                      <strong>CpService</strong> setelah berstatus{' '}
                      <strong>Disetujui</strong> dan tombol Impor ditekan.
                    </p>
                  </div>
                </div>

                {selectedDocCandidates.length === 0 ? (
                  <EmptyState
                    title="Belum ada kandidat CP terekstrak untuk dokumen ini"
                    description="Jika dokumen merupakan hasil scan, jalankan OCR lokal atau simpan koreksi teks halaman lalu klik Ekstrak / Ekstrak Ulang CP."
                  />
                ) : (
                  <div className="space-y-4">
                    {selectedDocCandidates.map((cand) => {
                      const form = getCandidateForm(cand);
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
                              {cand.codeFromSource ? (
                                <Badge variant="info">
                                  Kode Sumber: {cand.codeFromSource}
                                </Badge>
                              ) : (
                                <Badge variant="neutral">
                                  Kode internal sistem (tidak ada di sumber)
                                </Badge>
                              )}
                            </div>

                            {!isImported && (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    handleSaveCandidateCorrection(cand)
                                  }
                                >
                                  Simpan Koreksi
                                </Button>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={() =>
                                    handleCandidateDecision(cand, 'APPROVED')
                                  }
                                  leftIcon={<Check className="w-3.5 h-3.5" />}
                                >
                                  Setujui
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-rose-700 hover:bg-rose-50"
                                  onClick={() =>
                                    handleCandidateDecision(cand, 'REJECTED')
                                  }
                                  leftIcon={<X className="w-3.5 h-3.5" />}
                                >
                                  Tolak
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    handleCandidateDecision(cand, 'IGNORED')
                                  }
                                >
                                  Abaikan
                                </Button>
                                {(cand.extractionStatus === 'REJECTED' ||
                                  cand.extractionStatus === 'IGNORED') && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      handleCandidateDecision(
                                        cand,
                                        'PENDING_REVIEW'
                                      )
                                    }
                                    leftIcon={
                                      <RotateCcw className="w-3.5 h-3.5" />
                                    }
                                  >
                                    Tinjau Ulang
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
                            {/* Sisi Kiri: Teks Sumber Dokumen */}
                            <div className="lg:col-span-5 space-y-2.5">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Teks Sumber Dokumen (Hal. {cand.sourcePage})
                              </p>
                              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                                {cand.sourceSnippet}
                              </div>
                              <div className="text-[11px] text-slate-500 space-y-0.5">
                                <p>
                                  Mapel terdeteksi di dokumen:{' '}
                                  <strong className="text-slate-800">
                                    {cand.detectedSubjectText}
                                  </strong>
                                </p>
                                <p>
                                  Jenjang terdeteksi:{' '}
                                  <strong className="text-slate-800">
                                    {cand.detectedLevel ?? lockedLevel}
                                  </strong>
                                  {cand.gradeLevelIfPresent &&
                                    ` · ${cand.gradeLevelIfPresent}`}
                                  {cand.jpAllocationIfPresent !== null &&
                                    ` · ${cand.jpAllocationIfPresent} JP`}
                                </p>
                              </div>

                              {cand.validationIssues.length > 0 && (
                                <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 space-y-1">
                                  <p className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    Catatan Validasi 8-Aturan (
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

                            {/* Sisi Kanan: Hasil Ekstraksi & Pemetaan Kurikulum */}
                            <div className="lg:col-span-7 space-y-3">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Hasil Ekstraksi & Pemetaan ke Master Kurikulum
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <Input
                                  label="Kode CP Impor"
                                  disabled={isImported}
                                  value={form.codeForImport}
                                  onChange={(e) =>
                                    patchCandidateForm(cand, {
                                      codeForImport: e.target.value,
                                    })
                                  }
                                />
                                <Select
                                  label="Mata Pelajaran"
                                  disabled={isImported}
                                  value={form.subjectId}
                                  onChange={(e) =>
                                    patchCandidateForm(cand, {
                                      subjectId: e.target.value,
                                    })
                                  }
                                  options={[
                                    {
                                      value: '',
                                      label:
                                        '— Belum Terpetakan (NEEDS_MAPPING) —',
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
                                    patchCandidateForm(cand, {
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
                                    patchCandidateForm(cand, {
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
                                    patchCandidateForm(cand, {
                                      element: e.target.value,
                                    })
                                  }
                                />
                                <Input
                                  label="Versi CP"
                                  disabled={isImported}
                                  value={form.version}
                                  onChange={(e) =>
                                    patchCandidateForm(cand, {
                                      version: e.target.value,
                                    })
                                  }
                                />
                              </div>

                              <Textarea
                                label="Deskripsi Capaian Pembelajaran"
                                disabled={isImported}
                                rows={3}
                                value={form.description}
                                onChange={(e) =>
                                  patchCandidateForm(cand, {
                                    description: e.target.value,
                                  })
                                }
                              />

                              {isImported && (
                                <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                                  <CheckCircle2 className="w-4 h-4" />
                                  Terimpor ke CpService (ID:{' '}
                                  <span className="font-mono">
                                    {cand.importedCpId}
                                  </span>
                                  ) pada {cand.importedAt}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Petunjuk TP yang terdeteksi dari dokumen (opsional) */}
              {selectedDoc.tpHints.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-slate-800">
                    Contoh / Petunjuk TP yang Terdeteksi pada Dokumen (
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
        </div>
      )}

      {/* Modal Unggah Dokumen Kurikulum */}
      <Modal
        open={uploadModalOpen}
        onClose={() => !isUploading && setUploadModalOpen(false)}
        size="xl"
        title="Unggah Dokumen Kurikulum (PDF / DOCX)"
        description="Dokumen diproses 100% secara lokal di browser menggunakan pdfjs-dist, mammoth, dan tesseract.js (maksimal 10 MB)."
        footer={
          <>
            <Button
              variant="outline"
              disabled={isUploading}
              onClick={() => setUploadModalOpen(false)}
            >
              Batal
            </Button>
            <Button disabled={isUploading} onClick={handleUploadSubmit}>
              {isUploading
                ? 'Membaca & Mengekstrak Dokumen...'
                : 'Unggah & Proses Dokumen'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="curriculum-doc-file-input"
              className="block text-xs font-semibold text-slate-700"
            >
              File Dokumen (.pdf atau .docx, maks. 10 MB){' '}
              <span className="text-rose-600">*</span>
            </label>
            <input
              id="curriculum-doc-file-input"
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileChange}
              className="block w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3.5 file:rounded-md file:border file:border-slate-300 file:text-xs file:font-medium file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100 border border-slate-300 rounded-md p-1.5 bg-white"
            />
            {selectedFile && (
              <p className="text-[11px] text-slate-600">
                Terpilih: <strong>{selectedFile.name}</strong> (
                {formatFileSize(selectedFile.size)})
              </p>
            )}
            {uploadErrors.file && (
              <p className="text-xs text-rose-600">{uploadErrors.file}</p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              label="Nama Dokumen"
              required
              value={uploadMeta.documentName}
              error={uploadErrors.documentName}
              placeholder="Misal: Kepka BSKAP 032/H/KR/2024 CP SD"
              onChange={(e) =>
                setUploadMeta((prev) => ({
                  ...prev,
                  documentName: e.target.value,
                }))
              }
            />
            <Input
              label="Nomor Regulasi / SK (Opsional)"
              value={uploadMeta.regulationNumber}
              placeholder="Misal: 032/H/KR/2024"
              onChange={(e) =>
                setUploadMeta((prev) => ({
                  ...prev,
                  regulationNumber: e.target.value,
                }))
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Tahun Regulasi"
              required
              value={uploadMeta.regulationYear}
              error={uploadErrors.regulationYear}
              placeholder="2024"
              onChange={(e) =>
                setUploadMeta((prev) => ({
                  ...prev,
                  regulationYear: e.target.value,
                }))
              }
            />
            <Select
              label="Jenis Dokumen"
              value={uploadMeta.documentType}
              onChange={(e) =>
                setUploadMeta((prev) => ({
                  ...prev,
                  documentType: e.target.value as CurriculumDocumentType,
                }))
              }
              options={Object.entries(DOCUMENT_TYPE_LABELS).map(
                ([val, label]) => ({ value: val, label })
              )}
            />
            <Input
              label="Versi Kurikulum / CP"
              required
              value={uploadMeta.curriculumVersion}
              error={uploadErrors.curriculumVersion}
              placeholder="v2.0"
              onChange={(e) =>
                setUploadMeta((prev) => ({
                  ...prev,
                  curriculumVersion: e.target.value,
                }))
              }
            />
          </div>

          <Select
            label="Kurikulum Target di TAMS"
            required
            value={uploadMeta.targetCurriculumId}
            error={uploadErrors.targetCurriculumId}
            onChange={(e) =>
              setUploadMeta((prev) => ({
                ...prev,
                targetCurriculumId: e.target.value,
              }))
            }
            options={curriculums.map((c) => ({
              value: c.id,
              label: `${c.code} · ${c.name} (${c.effectiveYear})`,
            }))}
          />

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-700">
              Jenjang Pendidikan yang Tercantum di Dokumen (Multi-Jenjang){' '}
              <span className="text-rose-600">*</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {ALL_LEVELS.map((lvl) => {
                const checked =
                  uploadMeta.educationLevelsDeclared.includes(lvl);
                return (
                  <label
                    key={lvl}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDeclaredLevel(lvl)}
                    />
                    <span>
                      {lvl}
                      {lvl === lockedLevel ? ' (Jenjang Instalasi)' : ''}
                    </span>
                  </label>
                );
              })}
            </div>
            {uploadErrors.educationLevelsDeclared && (
              <p className="text-xs text-rose-600">
                {uploadErrors.educationLevelsDeclared}
              </p>
            )}
          </div>

          <Textarea
            label="Deskripsi Singkat Dokumen (Opsional)"
            rows={2}
            value={uploadMeta.description}
            placeholder="Catatan sumber atau ruang lingkup dokumen kurikulum..."
            onChange={(e) =>
              setUploadMeta((prev) => ({
                ...prev,
                description: e.target.value,
              }))
            }
          />
        </div>
      </Modal>
    </div>
  );
}
