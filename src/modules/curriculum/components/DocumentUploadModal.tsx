import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Loader2,
  PencilLine,
  RefreshCw,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Input,
  Modal,
  Select,
  Textarea,
} from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import {
  DOCUMENT_TYPE_LABELS,
  documentImportService,
  isNonFinalDocumentType,
  validateUploadMetadata,
} from '../../../services/documentProcessing/documentImportService';
import type { AuditActor } from '../../../services/institution/institutionService';
import type { CurriculumEntity } from '../../../types/curriculum';
import type {
  CurriculumDocumentRecord,
  CurriculumDocumentType,
  DocumentFormat,
  DocumentMetadataDetectionResult,
  DocumentUploadMetadataInput,
  DocumentUploadValidationErrors,
  ExtractedPageContent,
  MetadataFieldStatus,
  MetadataReviewStatus,
  OcrProgressUpdate,
} from '../../../types/documentImport';
import type { InstitutionLevel } from '../../../types/domain';
import type { SemanticVariant } from '../../../types/ui';

export interface DocumentUploadModalProps {
  open: boolean;
  onClose: () => void;
  curriculums: CurriculumEntity[];
  lockedLevel: InstitutionLevel;
  actor: AuditActor;
  onUploaded: (doc: CurriculumDocumentRecord) => void;
}

const ALL_LEVELS: InstitutionLevel[] = ['PAUD', 'SD', 'SMP', 'SMA'];
const VERSION_PRESETS = ['v1.0', 'v2.0', 'Revisi 2025', '2025'];

function createEmptyMetadata(): DocumentUploadMetadataInput {
  return {
    documentName: '',
    regulationNumber: '',
    regulationYear: '',
    educationLevelsDeclared: [],
    documentType: '',
    curriculumVersion: '',
    targetCurriculumId: '',
    description: '',
  };
}

function fieldStatusBadgeProps(status: MetadataFieldStatus): {
  label: string;
  variant: SemanticVariant;
} {
  switch (status) {
    case 'TERDETEKSI':
      return { label: 'TERDETEKSI', variant: 'success' };
    case 'PERLU_KONFIRMASI':
      return { label: 'PERLU KONFIRMASI', variant: 'warning' };
    case 'HASIL_PENCOCOKAN':
      return { label: 'HASIL PENCOCOKAN', variant: 'info' };
    case 'BELUM_DITEMUKAN':
      return { label: 'BELUM DITEMUKAN', variant: 'neutral' };
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatPageRangeShort(pages?: number[]): string {
  if (!pages || pages.length === 0) return '—';
  const sorted = Array.from(new Set(pages)).sort((a, b) => a - b);
  if (sorted.length === 1) return `Hal. ${sorted[0]}`;
  return `Hal. ${sorted[0]}–${sorted[sorted.length - 1]}`;
}

export function DocumentUploadModal({
  open,
  onClose,
  curriculums,
  lockedLevel,
  actor,
  onUploaded,
}: DocumentUploadModalProps) {
  const { addToast } = useToast();
  const documentNameInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inspectAbortRef = useRef<AbortController | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadMeta, setUploadMeta] = useState<DocumentUploadMetadataInput>(
    createEmptyMetadata
  );
  const [uploadErrors, setUploadErrors] =
    useState<DocumentUploadValidationErrors>({});
  const [isDetecting, setIsDetecting] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<OcrProgressUpdate | null>(
    null
  );
  const [isUploading, setIsUploading] = useState(false);
  const [detection, setDetection] =
    useState<DocumentMetadataDetectionResult | null>(null);
  const [inspectionError, setInspectionError] = useState<string | null>(null);
  const [cachedRead, setCachedRead] = useState<{
    buffer?: ArrayBuffer;
    fileFormat?: DocumentFormat;
    pageCount: number;
    hasTextLayer: boolean;
    ocrRequired: boolean;
    ocrLowConfidencePages: number[];
    pages: ExtractedPageContent[];
  } | null>(null);
  const [userEditedFields, setUserEditedFields] = useState<
    Set<keyof DocumentUploadMetadataInput>
  >(new Set());
  const [correctionModeNote, setCorrectionModeNote] = useState(false);
  const [duplicateConfirmed, setDuplicateConfirmed] = useState(false);

  const resetAllState = () => {
    if (inspectAbortRef.current) {
      inspectAbortRef.current.abort();
      inspectAbortRef.current = null;
    }
    setSelectedFile(null);
    setUploadMeta(createEmptyMetadata());
    setUploadErrors({});
    setIsDetecting(false);
    setOcrProgress(null);
    setDetection(null);
    setInspectionError(null);
    setCachedRead(null);
    setUserEditedFields(new Set());
    setCorrectionModeNote(false);
    setDuplicateConfirmed(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    if (!open) {
      resetAllState();
    }
  }, [open]);

  const applyDetectionToForm = (
    det: DocumentMetadataDetectionResult,
    editedFields: Set<keyof DocumentUploadMetadataInput>
  ) => {
    const autoLevels =
      det.declaredEducationLevels.length > 0
        ? det.declaredEducationLevels
        : det.detectedCpEducationLevels;

    setUploadMeta((prev) => ({
      documentName: editedFields.has('documentName')
        ? prev.documentName
        : det.documentTitle,
      regulationNumber: editedFields.has('regulationNumber')
        ? prev.regulationNumber
        : det.regulationNumber,
      regulationYear: editedFields.has('regulationYear')
        ? prev.regulationYear
        : det.regulationYear,
      documentType: editedFields.has('documentType')
        ? prev.documentType
        : det.documentType,
      curriculumVersion: editedFields.has('curriculumVersion')
        ? prev.curriculumVersion
        : det.curriculumVersion,
      targetCurriculumId: editedFields.has('targetCurriculumId')
        ? prev.targetCurriculumId
        : det.matchedCurriculumId,
      educationLevelsDeclared: editedFields.has('educationLevelsDeclared')
        ? prev.educationLevelsDeclared
        : autoLevels,
      description: editedFields.has('description')
        ? prev.description
        : det.summaryDescription,
    }));
  };

  const runInspectAndDetect = async (
    file: File,
    options: { preserveUserEdits: boolean }
  ) => {
    if (inspectAbortRef.current) {
      inspectAbortRef.current.abort();
    }
    const abortController = new AbortController();
    inspectAbortRef.current = abortController;

    const preserved = options.preserveUserEdits
      ? userEditedFields
      : new Set<keyof DocumentUploadMetadataInput>();

    if (!options.preserveUserEdits) {
      setUserEditedFields(new Set());
      setDuplicateConfirmed(false);
      setCorrectionModeNote(false);
    }

    setIsDetecting(true);
    setOcrProgress(null);
    setInspectionError(null);
    setUploadErrors({});

    const res = await documentImportService.inspectFileAndDetectMetadata(
      file,
      {
        onProgress: (upd) => setOcrProgress(upd),
        signal: abortController.signal,
      }
    );

    if (inspectAbortRef.current === abortController) {
      inspectAbortRef.current = null;
    }

    setIsDetecting(false);
    setOcrProgress(null);

    if (res.aborted) {
      setInspectionError(null);
      addToast({
        variant: 'info',
        title: 'Pembacaan dokumen dibatalkan',
        description:
          'Pembacaan bertahap dihentikan atas permintaan Anda. Anda dapat memilih file lain atau klik Baca Ulang Dokumen.',
      });
      return;
    }

    if (!res.ok || !res.detection) {
      setInspectionError(
        res.errorMessage ?? 'Dokumen tidak dapat dibaca atau dideteksi otomatis.'
      );
      setDetection(null);
      setCachedRead(null);
      addToast({
        variant: 'danger',
        title: 'Gagal membaca dokumen',
        description:
          res.errorMessage ?? 'Periksa format/isi file PDF atau DOCX Anda.',
      });
      return;
    }

    setCachedRead({
      buffer: res.buffer,
      fileFormat: res.fileFormat,
      pageCount: res.pageCount,
      hasTextLayer: res.hasTextLayer,
      ocrRequired: res.ocrRequired,
      ocrLowConfidencePages: res.ocrLowConfidencePages,
      pages: res.pages,
    });
    setDetection(res.detection);
    applyDetectionToForm(res.detection, preserved);

    addToast({
      variant:
        res.detection.isDraftOrNonFinal ||
        res.detection.conflicts.length > 0 ||
        !res.detection.curriculumVersion
          ? 'info'
          : 'success',
      title: res.detection.isDraftOrNonFinal
        ? `Terdeteksi ${res.detection.documentLifecycleStatus} (Non-Final)`
        : 'Metadata dokumen terdeteksi otomatis',
      description: `Terbaca ${res.pageCount} halaman (${res.fileFormat}). Periksa status dan sumber deteksi sebelum menyimpan.`,
    });
  };

  const handleCancelInspection = () => {
    if (inspectAbortRef.current) {
      inspectAbortRef.current.abort();
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (!file) {
      resetAllState();
      return;
    }
    void runInspectAndDetect(file, { preserveUserEdits: false });
  };

  const markFieldEdited = (field: keyof DocumentUploadMetadataInput) => {
    setUserEditedFields((prev) => {
      const next = new Set(prev);
      next.add(field);
      return next;
    });
    setUploadErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const toggleDeclaredLevel = (lvl: InstitutionLevel) => {
    markFieldEdited('educationLevelsDeclared');
    setUploadMeta((prev) => {
      const exists = prev.educationLevelsDeclared.includes(lvl);
      const next = exists
        ? prev.educationLevelsDeclared.filter((x) => x !== lvl)
        : [...prev.educationLevelsDeclared, lvl];
      return { ...prev, educationLevelsDeclared: next };
    });
  };

  const handleRereadDocument = () => {
    if (!selectedFile || isDetecting) return;
    void runInspectAndDetect(selectedFile, { preserveUserEdits: true });
  };

  const handleFocusCorrection = () => {
    setCorrectionModeNote(true);
    documentNameInputRef.current?.focus();
    addToast({
      variant: 'info',
      title: 'Mode Koreksi Metadata aktif',
      description:
        'Seluruh kolom dapat diubah langsung. Perubahan Anda tidak akan ditimpa saat Baca Ulang Dokumen.',
    });
  };

  const handleResetDetection = () => {
    if (!detection) {
      setUploadMeta(createEmptyMetadata());
      setUserEditedFields(new Set());
      setUploadErrors({});
      return;
    }
    const emptySet = new Set<keyof DocumentUploadMetadataInput>();
    setUserEditedFields(emptySet);
    setCorrectionModeNote(false);
    setUploadErrors({});
    applyDetectionToForm(detection, emptySet);
    addToast({
      variant: 'info',
      title: 'Hasil deteksi otomatis dipulihkan',
      description:
        'Seluruh kolom dikembalikan ke hasil deteksi awal dokumen.',
    });
  };

  const duplicateDoc = documentImportService.findDuplicateDocument(
    selectedFile,
    uploadMeta.regulationNumber
  );

  const isDraftOrNonFinal =
    detection?.isDraftOrNonFinal === true ||
    isNonFinalDocumentType(uploadMeta.documentType);

  const isRegulationReferenceOnly =
    isDraftOrNonFinal ||
    detection?.cpContentAvailabilityStatus ===
      'NO_CP_CONTENT_FOR_INSTALLATION_LEVEL';

  const handleUploadSubmit = async () => {
    const errs = validateUploadMetadata(uploadMeta, selectedFile, {
      hasDuplicate: Boolean(duplicateDoc),
      duplicateConfirmed,
      allowEmptyTargetCurriculum: isRegulationReferenceOnly,
    });
    setUploadErrors(errs);
    if (Object.keys(errs).length > 0 || !selectedFile) {
      addToast({
        variant: 'warning',
        title: 'Periksa kembali metadata & konfirmasi dokumen',
        description:
          errs.duplicateConfirmation ??
          errs.file ??
          errs.curriculumVersion ??
          'Lengkapi kolom yang bertanda wajib atau belum teridentifikasi.',
      });
      return;
    }

    const reviewStatus: MetadataReviewStatus =
      userEditedFields.size > 0
        ? 'DIKOREKSI_PENGGUNA'
        : detection?.metadataReviewStatus ?? 'BELUM_DITINJAU';

    setIsUploading(true);
    const res = await documentImportService.uploadAndProcessDocument(
      selectedFile,
      uploadMeta,
      actor,
      cachedRead
        ? {
            ...cachedRead,
            detection: detection ?? undefined,
            metadataReviewStatus: reviewStatus,
          }
        : undefined
    );
    setIsUploading(false);

    addToast({
      variant: res.ok ? 'success' : 'danger',
      title: res.ok
        ? 'Dokumen resmi berhasil diproses ke Pustaka'
        : 'Pemrosesan dokumen gagal',
      description: res.message,
    });

    if (res.document) {
      onUploaded(res.document);
      onClose();
    }
  };

  const renderFieldStatusBadge = (
    key: keyof DocumentMetadataDetectionResult['fieldStatuses'],
    editedKey?: keyof DocumentUploadMetadataInput
  ) => {
    if (editedKey && userEditedFields.has(editedKey)) {
      return <Badge variant="info">DIKOREKSI PENGGUNA</Badge>;
    }
    if (!detection) return null;
    const st = detection.fieldStatuses[key];
    const props = fieldStatusBadgeProps(st);
    return <Badge variant={props.variant}>{props.label}</Badge>;
  };

  return (
    <Modal
      open={open}
      onClose={() => !isUploading && !isDetecting && onClose()}
      size="xl"
      title="Upload Dokumen Resmi Kurikulum (PDF / DOCX)"
      description="Pilih file PDF atau DOCX — TAMS langsung membaca dokumen secara lokal (0 token AI), mendeteksi metadata beserta halaman sumber, dan mencocokkan kurikulum target."
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!selectedFile || isDetecting || isUploading}
              onClick={handleRereadDocument}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Baca Ulang Dokumen
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!selectedFile || isDetecting || isUploading}
              onClick={handleFocusCorrection}
              leftIcon={<PencilLine className="w-3.5 h-3.5" />}
            >
              Koreksi Metadata
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!selectedFile || isDetecting || isUploading}
              onClick={handleResetDetection}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              Reset Hasil Deteksi
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isUploading || isDetecting}
              onClick={onClose}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isUploading || isDetecting || !selectedFile}
              onClick={handleUploadSubmit}
            >
              {isUploading
                ? 'Menyimpan Dokumen...'
                : isDraftOrNonFinal
                  ? 'Simpan sebagai Arsip Draf / Audit'
                  : isRegulationReferenceOnly
                    ? 'Simpan sebagai Referensi Regulasi'
                    : 'Unggah & Proses ke Pustaka'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* 1. Pemilihan File */}
        <div className="space-y-1.5">
          <label
            htmlFor="curriculum-doc-file-input"
            className="block text-xs font-semibold text-slate-700"
          >
            File Dokumen Resmi (.pdf atau .docx, maks. 20 MiB){' '}
            <span className="text-rose-600">*</span>
          </label>
          <input
            ref={fileInputRef}
            id="curriculum-doc-file-input"
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={handleFileChange}
            disabled={isDetecting || isUploading}
            className="block w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3.5 file:rounded-md file:border file:border-slate-300 file:text-xs file:font-medium file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100 border border-slate-300 rounded-md p-1.5 bg-white"
          />
          {selectedFile && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 pt-0.5">
              <span>
                File terpilih: <strong>{selectedFile.name}</strong> (
                {formatFileSize(selectedFile.size)})
              </span>
              {cachedRead?.fileFormat && (
                <Badge variant="neutral">{cachedRead.fileFormat}</Badge>
              )}
              {cachedRead && (
                <Badge variant="neutral">{cachedRead.pageCount} halaman</Badge>
              )}
              {detection && (
                <Badge variant="info">
                  Keyakinan Deteksi: {detection.detectionConfidence}%
                </Badge>
              )}
              {detection?.documentLifecycleStatus && (
                <Badge
                  variant={detection.isDraftOrNonFinal ? 'warning' : 'success'}
                >
                  {detection.documentLifecycleStatus}
                </Badge>
              )}
            </div>
          )}
          {uploadErrors.file && (
            <p className="text-xs text-rose-600">{uploadErrors.file}</p>
          )}
        </div>

        {/* 2. Indikator Pembacaan Bertahap & OCR Lokal */}
        {isDetecting && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-900">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Membaca dokumen secara bertahap dan mendeteksi metadata...</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCancelInspection}
                leftIcon={<XCircle className="w-3.5 h-3.5" />}
              >
                Batalkan Pembacaan
              </Button>
            </div>
            {ocrProgress && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-blue-800">
                  <span>{ocrProgress.stage}</span>
                  <span>
                    Hal. {ocrProgress.page}/{ocrProgress.totalPages} ·{' '}
                    {ocrProgress.percent}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-blue-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1E3A8A] transition-all"
                    style={{ width: `${ocrProgress.percent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {detection && detection.isDraftOrNonFinal && (
          <Alert
            variant="warning"
            title={`Klasifikasi Dokumen Non-Final (${detection.documentLifecycleStatus}) · Diblokir dari Master CP`}
          >
            {detection.nonFinalReason ??
              'Dokumen terdeteksi sebagai draf/rancangan/matriks/audit perubahan dan tidak boleh otomatis menjadi regulasi final atau sumber Master CP.'}
          </Alert>
        )}

        {inspectionError && (
          <Alert variant="danger" title="Pembacaan Dokumen Gagal">
            {inspectionError}
          </Alert>
        )}

        {correctionModeNote && (
          <Alert variant="info" title="Mode Koreksi Metadata">
            Periksa dan sesuaikan kolom di bawah sesuai dokumen resmi. Data
            hasil koreksi tetap dapat diedit sebelum disimpan dan terlindungi
            saat Baca Ulang Dokumen.
          </Alert>
        )}

        {/* 3. Peringatan Duplikasi File */}
        {duplicateDoc && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2">
            <div className="flex items-start gap-2 text-xs text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  File yang sama sudah terdaftar di Pustaka Dokumen
                </p>
                <p className="mt-0.5 text-amber-900">
                  Dokumen <strong>{duplicateDoc.documentName}</strong> (
                  {duplicateDoc.fileName}, diunggah {duplicateDoc.uploadedAt})
                  memiliki nama dan ukuran yang sama.
                </p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={duplicateConfirmed}
                onChange={(e) => {
                  setDuplicateConfirmed(e.target.checked);
                  setUploadErrors((prev) => ({
                    ...prev,
                    duplicateConfirmation: undefined,
                  }));
                }}
              />
              <span>
                Saya mengonfirmasi ingin tetap mengunggah ulang file yang sama
              </span>
            </label>
            {uploadErrors.duplicateConfirmation && (
              <p className="text-xs text-rose-700 font-medium">
                {uploadErrors.duplicateConfirmation}
              </p>
            )}
          </div>
        )}

        {/* 4. Peringatan Konflik / Ambiguitas Metadata */}
        {detection && detection.conflicts.length > 0 && (
          <Alert
            variant="warning"
            title={`Perlu Konfirmasi Metadata (${detection.conflicts.length} Catatan)`}
          >
            <ul className="list-disc pl-4 space-y-0.5 text-xs">
              {detection.conflicts.map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
            </ul>
          </Alert>
        )}

        {/* 5. Formulir Metadata (Tetap Editable Sepenuhnya) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Nama Dokumen <span className="text-rose-600">*</span>
              </span>
              {renderFieldStatusBadge('documentName', 'documentName')}
            </div>
            <Input
              ref={documentNameInputRef}
              aria-label="Nama Dokumen"
              value={uploadMeta.documentName}
              error={uploadErrors.documentName}
              placeholder="Akan terisi otomatis dari judul resmi dokumen..."
              onChange={(e) => {
                markFieldEdited('documentName');
                setUploadMeta((prev) => ({
                  ...prev,
                  documentName: e.target.value,
                }));
              }}
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Nomor Regulasi / SK
              </span>
              {renderFieldStatusBadge('regulationNumber', 'regulationNumber')}
            </div>
            <Input
              aria-label="Nomor Regulasi / SK"
              value={uploadMeta.regulationNumber}
              placeholder="Misal: 046/H/KR/2025"
              onChange={(e) => {
                markFieldEdited('regulationNumber');
                setUploadMeta((prev) => ({
                  ...prev,
                  regulationNumber: e.target.value,
                }));
              }}
            />
            {detection &&
              (detection.regulationNumberCandidates.length > 1 ||
                (detection.isDraftOrNonFinal &&
                  detection.regulationNumberCandidates.length > 0)) && (
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  <span className="text-[11px] text-slate-500">
                    {detection.isDraftOrNonFinal
                      ? 'Referensi SK terpisah:'
                      : 'Kandidat:'}
                  </span>
                  {detection.regulationNumberCandidates.map((cand) => (
                    <button
                      key={cand.value}
                      type="button"
                      onClick={() => {
                        markFieldEdited('regulationNumber');
                        setUploadMeta((prev) => ({
                          ...prev,
                          regulationNumber: cand.value,
                        }));
                      }}
                      className="text-[11px] font-mono px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      {cand.value} (Hal. {cand.pages.slice(0, 4).join(',')}
                      {cand.pages.length > 4 ? ',…' : ''})
                    </button>
                  ))}
                </div>
              )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Tahun Regulasi <span className="text-rose-600">*</span>
              </span>
              {renderFieldStatusBadge('regulationYear', 'regulationYear')}
            </div>
            <Input
              aria-label="Tahun Regulasi"
              value={uploadMeta.regulationYear}
              error={uploadErrors.regulationYear}
              placeholder="Misal: 2025"
              onChange={(e) => {
                markFieldEdited('regulationYear');
                setUploadMeta((prev) => ({
                  ...prev,
                  regulationYear: e.target.value,
                }));
              }}
            />
            {detection && detection.regulationYearCandidates.length > 1 && (
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                <span className="text-[11px] text-slate-500">Pilihan:</span>
                {Array.from(
                  new Set(
                    detection.regulationYearCandidates.map((y) => y.value)
                  )
                ).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      markFieldEdited('regulationYear');
                      setUploadMeta((prev) => ({
                        ...prev,
                        regulationYear: yr,
                      }));
                    }}
                    className="text-[11px] font-mono px-1.5 py-0.5 rounded border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 cursor-pointer"
                  >
                    {yr}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Jenis Dokumen <span className="text-rose-600">*</span>
              </span>
              {renderFieldStatusBadge('documentType', 'documentType')}
            </div>
            <Select
              aria-label="Jenis Dokumen"
              value={uploadMeta.documentType}
              error={uploadErrors.documentType}
              onChange={(e) => {
                markFieldEdited('documentType');
                setUploadMeta((prev) => ({
                  ...prev,
                  documentType: e.target.value as CurriculumDocumentType | '',
                }));
              }}
              options={[
                { value: '', label: '— Pilih Jenis Dokumen —' },
                ...Object.entries(DOCUMENT_TYPE_LABELS).map(([val, label]) => ({
                  value: val,
                  label,
                })),
              ]}
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Versi Kurikulum / CP <span className="text-rose-600">*</span>
              </span>
              {renderFieldStatusBadge('curriculumVersion', 'curriculumVersion')}
            </div>
            <Input
              aria-label="Versi Kurikulum / CP"
              value={uploadMeta.curriculumVersion}
              error={uploadErrors.curriculumVersion}
              placeholder={
                detection && !detection.curriculumVersion
                  ? 'BELUM TERIDENTIFIKASI — isi/pilih versi'
                  : 'Misal: v2.0'
              }
              onChange={(e) => {
                markFieldEdited('curriculumVersion');
                setUploadMeta((prev) => ({
                  ...prev,
                  curriculumVersion: e.target.value,
                }));
              }}
            />
            {detection &&
              detection.fieldStatuses.curriculumVersion === 'BELUM_DITEMUKAN' &&
              !uploadMeta.curriculumVersion.trim() && (
                <div className="space-y-1 pt-0.5">
                  <p className="text-[11px] font-medium text-amber-800">
                    Status: BELUM TERIDENTIFIKASI (sistem tidak mengarang versi)
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {VERSION_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          markFieldEdited('curriculumVersion');
                          setUploadMeta((prev) => ({
                            ...prev,
                            curriculumVersion: preset,
                          }));
                        }}
                        className="text-[11px] px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                      >
                        Pilih {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}
          </div>
        </div>

        {/* 6. Validasi 1 (Terpisah): Pencocokan Kurikulum Target TAMS */}
        <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              Validasi 1 · Kurikulum Target di TAMS{' '}
              {isRegulationReferenceOnly ? (
                <span className="text-[11px] font-normal text-slate-500">
                  (Opsional · Referensi Regulasi)
                </span>
              ) : (
                <span className="text-rose-600">*</span>
              )}
            </span>
            {renderFieldStatusBadge('targetCurriculumId', 'targetCurriculumId')}
          </div>
          <Select
            aria-label="Kurikulum Target di TAMS"
            value={uploadMeta.targetCurriculumId}
            error={uploadErrors.targetCurriculumId}
            onChange={(e) => {
              markFieldEdited('targetCurriculumId');
              setUploadMeta((prev) => ({
                ...prev,
                targetCurriculumId: e.target.value,
              }));
            }}
            options={[
              {
                value: '',
                label: isRegulationReferenceOnly
                  ? '— Tidak Dipetakan ke Kurikulum (Referensi Regulasi) —'
                  : '— Pilih Kurikulum Target dari CurriculumService —',
              },
              ...curriculums
                .filter((c) => !c.archived)
                .map((c) => ({
                  value: c.id,
                  label: `${c.code} · ${c.name} (${c.educationLevel} · ${c.effectiveYear} · ${c.status})`,
                })),
            ]}
          />
          {detection?.curriculumMatchNote && (
            <p className="text-[11px] text-slate-600">
              {detection.curriculumMatchNote}
            </p>
          )}
          {detection && detection.curriculumCandidates.length > 0 && (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#1E3A8A]" />
                Rekomendasi Pencocokan CurriculumService
              </p>
              <div className="flex flex-wrap gap-1.5">
                {detection.curriculumCandidates.slice(0, 4).map((cand) => {
                  const selected =
                    uploadMeta.targetCurriculumId === cand.curriculumId;
                  return (
                    <button
                      key={cand.curriculumId}
                      type="button"
                      onClick={() => {
                        markFieldEdited('targetCurriculumId');
                        setUploadMeta((prev) => ({
                          ...prev,
                          targetCurriculumId: cand.curriculumId,
                        }));
                      }}
                      className={`text-left text-[11px] px-2.5 py-1.5 rounded border transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="font-semibold">
                        {cand.code} ({cand.educationLevel} · {cand.effectiveYear})
                      </span>{' '}
                      · Skor {cand.score}
                      <span className="block text-[10px] text-slate-500">
                        {cand.reasons.slice(0, 2).join(' · ')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 6B. Validasi 2 (Terpisah): Ketersediaan Konten CP Aktual Jenjang Instalasi */}
        {detection && (
          <div
            className={`space-y-2 rounded-lg border p-3 ${
              isRegulationReferenceOnly
                ? 'border-amber-300 bg-amber-50/70'
                : 'border-emerald-200 bg-emerald-50/60'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                Validasi 2 · Ketersediaan Konten CP Aktual (Instalasi:{' '}
                {lockedLevel})
              </span>
              <Badge
                variant={isRegulationReferenceOnly ? 'warning' : 'success'}
              >
                {detection.cpContentAvailabilityStatus}
              </Badge>
            </div>
            <p className="text-xs text-slate-700">
              {detection.cpContentAvailabilityNote}
            </p>
            {isRegulationReferenceOnly && (
              <Alert
                variant="warning"
                title={`Referensi Regulasi · CP ${lockedLevel} Tidak Diimpor`}
              >
                Dokumen tetap dapat disimpan ke Pustaka Dokumen sebagai{' '}
                <strong>referensi regulasi</strong>, namun ekstraksi dan impor
                kandidat CP untuk jenjang <strong>{lockedLevel}</strong>{' '}
                dinonaktifkan karena konten CP {lockedLevel} tidak ditemukan
                pada file ini.
              </Alert>
            )}
          </div>
        )}

        {/* 7. Jenjang Pendidikan (Pembeda 3 Cakupan) */}
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-700">
              Jenjang Pendidikan dalam Dokumen{' '}
              <span className="text-rose-600">*</span>
            </p>
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge variant="info">
                Instalasi TAMS: {lockedLevel} (otomatis, terkunci)
              </Badge>
              {renderFieldStatusBadge(
                'educationLevels',
                'educationLevelsDeclared'
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {ALL_LEVELS.map((lvl) => {
              const checked = uploadMeta.educationLevelsDeclared.includes(lvl);
              const inRegScope =
                detection?.declaredEducationLevels.includes(lvl) ?? false;
              const hasActualCp =
                detection?.detectedCpEducationLevels.includes(lvl) ?? false;
              const pagesForLvl = detection?.levelPageRanges[lvl];
              const scopePagesForLvl = detection?.declaredLevelPageRanges?.[lvl];
              return (
                <label
                  key={lvl}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-slate-200 bg-white text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDeclaredLevel(lvl)}
                  />
                  <span className="font-medium text-slate-900">{lvl}</span>
                  {lvl === lockedLevel && (
                    <Badge variant="info">Instalasi</Badge>
                  )}
                  {hasActualCp && (
                    <Badge variant="success">
                      Konten CP ({formatPageRangeShort(pagesForLvl)})
                    </Badge>
                  )}
                  {!hasActualCp && inRegScope && (
                    <Badge variant="neutral">
                      Cakupan Regulasi
                      {scopePagesForLvl?.length
                        ? ` (${formatPageRangeShort(scopePagesForLvl)})`
                        : ''}
                    </Badge>
                  )}
                </label>
              );
            })}
          </div>

          {detection && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
              <div className="rounded border border-slate-200 bg-white px-2.5 py-1.5">
                <span className="text-slate-500 block">
                  1. Cakupan Regulasi (Declared)
                </span>
                <strong className="text-slate-800">
                  {detection.declaredEducationLevels.length > 0
                    ? detection.declaredEducationLevels.join(', ')
                    : 'Tidak disebut eksplisit'}
                </strong>
              </div>
              <div className="rounded border border-slate-200 bg-white px-2.5 py-1.5">
                <span className="text-slate-500 block">
                  2. Konten CP Aktual (Detected CP)
                </span>
                <strong
                  className={
                    detection.detectedCpEducationLevels.includes(lockedLevel)
                      ? 'text-emerald-800'
                      : 'text-amber-800'
                  }
                >
                  {detection.detectedCpEducationLevels.length > 0
                    ? detection.detectedCpEducationLevels
                        .map(
                          (lvl) =>
                            `${lvl} (${formatPageRangeShort(detection.levelPageRanges[lvl])})`
                        )
                        .join(', ')
                    : 'Belum ditemukan konten CP'}
                </strong>
              </div>
              <div className="rounded border border-slate-200 bg-white px-2.5 py-1.5">
                <span className="text-slate-500 block">
                  3. Konfigurasi Instalasi TAMS
                </span>
                <strong className="text-[#1E3A8A]">
                  {detection.installationEducationLevel} (tidak diubah)
                </strong>
              </div>
            </div>
          )}

          {uploadErrors.educationLevelsDeclared && (
            <p className="text-xs text-rose-600">
              {uploadErrors.educationLevelsDeclared}
            </p>
          )}
        </div>

        {/* 8. Deskripsi */}
        <Textarea
          label="Deskripsi Singkat Dokumen (Opsional)"
          rows={2}
          value={uploadMeta.description}
          placeholder="Ringkasan ruang lingkup dokumen akan terisi otomatis bila tersedia..."
          onChange={(e) => {
            markFieldEdited('description');
            setUploadMeta((prev) => ({
              ...prev,
              description: e.target.value,
            }));
          }}
        />

        {/* 9. Tabel Sumber Deteksi Metadata */}
        {detection && (
          <div className="rounded-lg border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <FileCheck2 className="w-3.5 h-3.5 text-[#1E3A8A]" />
                Tabel Sumber Deteksi Metadata Otomatis
              </span>
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                Metode: {detection.extractionMethod}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/70 text-[11px] text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 font-medium">Metadata</th>
                    <th className="py-2 px-3 font-medium">Nilai Terdeteksi</th>
                    <th className="py-2 px-3 font-medium">Status</th>
                    <th className="py-2 px-3 font-medium">Sumber</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {detection.sources.map((src) => {
                    const badge = fieldStatusBadgeProps(src.status);
                    return (
                      <tr key={src.fieldKey}>
                        <td className="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">
                          {src.fieldLabel}
                        </td>
                        <td className="py-2 px-3 text-slate-700 max-w-[260px]">
                          <p className="line-clamp-2">{src.detectedValue}</p>
                          {src.note && (
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              {src.note}
                            </p>
                          )}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </td>
                        <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                          {src.sourceLabel}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
