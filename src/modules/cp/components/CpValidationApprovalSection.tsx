import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Textarea,
} from '../../../components/ui';
import { useToast } from '../../../hooks/useToast';
import {
  CANDIDATE_STATUS_LABELS,
  documentImportService,
} from '../../../services/documentProcessing/documentImportService';
import type { AuditActor } from '../../../services/institution/institutionService';
import type { CurriculumEntity, SubjectEntity } from '../../../types/curriculum';
import type {
  DocumentImportState,
  ExtractedCpCandidate,
  ExtractedCpStatus,
} from '../../../types/documentImport';
import type { InstitutionLevel } from '../../../types/domain';
import { formatNumberID } from '../../../utils/format';

export interface CpValidationApprovalSectionProps {
  docState: DocumentImportState;
  curriculums: CurriculumEntity[];
  subjects: SubjectEntity[];
  phases: string[];
  lockedLevel: InstitutionLevel;
  actor: AuditActor;
  initialDocumentId?: string;
  onOpenMasterCp: () => void;
  onBackToCurriculumDocs: (documentId?: string) => void;
  onProceedToTpGenerator: (cpId?: string) => void;
}

type StatusFilter =
  | 'ALL'
  | 'ACTIONABLE'
  | 'APPROVED'
  | 'IMPORTED'
  | 'REJECTED_OR_IGNORED';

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

export function CpValidationApprovalSection({
  docState,
  curriculums,
  subjects,
  phases,
  lockedLevel,
  actor,
  initialDocumentId,
  onOpenMasterCp,
  onBackToCurriculumDocs,
  onProceedToTpGenerator,
}: CpValidationApprovalSectionProps) {
  const { addToast } = useToast();
  const [selectedDocFilter, setSelectedDocFilter] = useState<string>(
    () => initialDocumentId || 'ALL'
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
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

  useEffect(() => {
    if (initialDocumentId) {
      setSelectedDocFilter(initialDocumentId);
    }
  }, [initialDocumentId]);

  const docNameById = useMemo(() => {
    const map = new Map<string, string>();
    docState.documents.forEach((d) => map.set(d.id, d.documentName));
    return map;
  }, [docState.documents]);

  const candidatesForDoc = useMemo(() => {
    if (selectedDocFilter === 'ALL') return docState.candidates;
    return docState.candidates.filter(
      (c) => c.sourceDocumentId === selectedDocFilter
    );
  }, [docState.candidates, selectedDocFilter]);

  const filteredCandidates = useMemo(() => {
    return candidatesForDoc.filter((c) => {
      switch (statusFilter) {
        case 'ACTIONABLE':
          return (
            c.extractionStatus === 'NEEDS_MAPPING' ||
            c.extractionStatus === 'PENDING_REVIEW' ||
            c.extractionStatus === 'VALIDATED'
          );
        case 'APPROVED':
          return c.extractionStatus === 'APPROVED';
        case 'IMPORTED':
          return c.extractionStatus === 'IMPORTED';
        case 'REJECTED_OR_IGNORED':
          return (
            c.extractionStatus === 'REJECTED' ||
            c.extractionStatus === 'IGNORED'
          );
        default:
          return true;
      }
    });
  }, [candidatesForDoc, statusFilter]);

  const counts = useMemo(() => {
    let needsAction = 0;
    let validated = 0;
    let approved = 0;
    let imported = 0;
    candidatesForDoc.forEach((c) => {
      if (
        c.extractionStatus === 'NEEDS_MAPPING' ||
        c.extractionStatus === 'PENDING_REVIEW'
      ) {
        needsAction += 1;
      } else if (c.extractionStatus === 'VALIDATED') {
        validated += 1;
      } else if (c.extractionStatus === 'APPROVED') {
        approved += 1;
      } else if (c.extractionStatus === 'IMPORTED') {
        imported += 1;
      }
    });
    return { needsAction, validated, approved, imported };
  }, [candidatesForDoc]);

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
      title: res.ok
        ? 'Koreksi kandidat CP tersimpan'
        : 'Gagal menyimpan koreksi',
      description: res.message,
    });
  };

  const handleCandidateDecision = (
    cand: ExtractedCpCandidate,
    decision: 'APPROVED' | 'REJECTED' | 'IGNORED' | 'PENDING_REVIEW'
  ) => {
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

  const handleCommitApprovedToMasterCp = () => {
    const docIdsWithApproved = Array.from(
      new Set(
        candidatesForDoc
          .filter((c) => c.extractionStatus === 'APPROVED')
          .map((c) => c.sourceDocumentId)
      )
    );

    if (docIdsWithApproved.length === 0) {
      addToast({
        variant: 'warning',
        title: 'Belum ada kandidat berstatus Disetujui',
        description:
          'Setujui minimal satu kandidat CP yang valid sebelum menyimpannya ke Master CP.',
      });
      return;
    }

    let totalImported = 0;
    let totalSkipped = 0;
    docIdsWithApproved.forEach((docId) => {
      const res = documentImportService.importApprovedCandidates(docId, actor);
      totalImported += res.importedCount;
      totalSkipped += res.skippedCount;
    });

    addToast({
      variant: totalImported > 0 ? 'success' : 'warning',
      title:
        totalImported > 0
          ? `${totalImported} CP berhasil disimpan ke Master CP`
          : 'Tidak ada CP yang disimpan ke Master CP',
      description:
        totalImported > 0
          ? `Tersimpan di CpService lengkap dengan Source Tracking${totalSkipped > 0 ? ` (${totalSkipped} kandidat dilewati karena validasi)` : ''}.`
          : 'Periksa kembali catatan validasi 8-aturan pada setiap kandidat.',
    });
  };

  const handleApproveAllValidated = () => {
    const targets = candidatesForDoc.filter(
      (c) => c.extractionStatus === 'VALIDATED'
    );
    if (targets.length === 0) return;
    let approvedCount = 0;
    targets.forEach((cand) => {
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
      const res = documentImportService.setCandidateDecision(cand.id, 'APPROVED');
      if (res.ok) approvedCount += 1;
    });
    addToast({
      variant: approvedCount > 0 ? 'success' : 'warning',
      title: `${approvedCount} kandidat disetujui`,
      description:
        'Klik "Simpan CP Disetujui ke Master CP" untuk memasukkannya ke Master CP.',
    });
  };

  return (
    <div className="space-y-4">
      <Alert
        variant="info"
        title="Gerbang Validasi & Persetujuan Menuju Master CP"
      >
        Kandidat CP hasil <strong>Ekstraksi & Pemetaan CP</strong> dari Modul
        Kurikulum wajib diverifikasi terhadap teks sumber dokumen dan lolos{' '}
        <strong>8-Aturan Validasi</strong>. Hanya kandidat berstatus{' '}
        <strong>Disetujui</strong> yang dapat disimpan ke{' '}
        <strong>Master CP</strong> lalu diturunkan ke{' '}
        <strong>Modul TP (Automatic TP Generator)</strong>.
      </Alert>

      {/* Ringkasan Antrean Validasi */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">
            Perlu Pemetaan / Tinjauan
          </p>
          <p className="text-xl font-semibold text-amber-700 mt-0.5 tabular-nums">
            {formatNumberID(counts.needsAction)}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">
            Tervalidasi (Siap Disetujui)
          </p>
          <p className="text-xl font-semibold text-[#1E3A8A] mt-0.5 tabular-nums">
            {formatNumberID(counts.validated)}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">
            Disetujui (Siap Masuk Master CP)
          </p>
          <p className="text-xl font-semibold text-emerald-700 mt-0.5 tabular-nums">
            {formatNumberID(counts.approved)}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">
            Tersimpan di Master CP
          </p>
          <p className="text-xl font-semibold text-slate-900 mt-0.5 tabular-nums">
            {formatNumberID(counts.imported)}
          </p>
        </div>
      </div>

      <Card
        title={`Antrean Validasi & Persetujuan CP (${formatNumberID(filteredCandidates.length)})`}
        description="Bandingkan teks sumber dokumen di sisi kiri dengan hasil ekstraksi di sisi kanan sebelum menyetujui dan menyimpan ke Master CP."
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                onBackToCurriculumDocs(
                  selectedDocFilter === 'ALL' ? undefined : selectedDocFilter
                )
              }
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
            >
              Dokumen Resmi (Kurikulum)
            </Button>
            {counts.validated > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleApproveAllValidated}
                leftIcon={<Check className="w-3.5 h-3.5" />}
              >
                Setujui Semua Valid ({counts.validated})
              </Button>
            )}
            {counts.approved > 0 && (
              <Button
                size="sm"
                onClick={handleCommitApprovedToMasterCp}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                Simpan {counts.approved} CP Disetujui ke Master CP
              </Button>
            )}
            {counts.imported > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onProceedToTpGenerator()}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Generate TP
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={onOpenMasterCp}
              leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
            >
              Lihat Master CP
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Bar Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-slate-200">
            <Select
              label="Filter Dokumen Sumber"
              value={selectedDocFilter}
              onChange={(e) => setSelectedDocFilter(e.target.value)}
              options={[
                {
                  value: 'ALL',
                  label: `Semua Dokumen (${docState.documents.length} dokumen)`,
                },
                ...docState.documents.map((d) => ({
                  value: d.id,
                  label: `${d.documentName} (${d.regulationYear})`,
                })),
              ]}
            />
            <Select
              label="Filter Status Validasi"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              options={[
                { value: 'ALL', label: 'Semua Status Kandidat' },
                {
                  value: 'ACTIONABLE',
                  label: 'Perlu Tinjauan / Pemetaan / Tervalidasi',
                },
                {
                  value: 'APPROVED',
                  label: 'Disetujui (Siap Masuk Master CP)',
                },
                { value: 'IMPORTED', label: 'Sudah Tersimpan di Master CP' },
                {
                  value: 'REJECTED_OR_IGNORED',
                  label: 'Ditolak / Diabaikan',
                },
              ]}
            />
          </div>

          {filteredCandidates.length === 0 ? (
            <EmptyState
              title="Tidak ada kandidat CP pada filter ini"
              description="Unggah dan ekstrak dokumen resmi di Modul Kurikulum untuk menghasilkan kandidat CP yang siap divalidasi di sini."
              action={
                <Button
                  size="sm"
                  onClick={() => onBackToCurriculumDocs()}
                  leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
                >
                  Buka Dokumen Resmi di Modul Kurikulum
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {filteredCandidates.map((cand) => {
                const form = getCandidateForm(cand);
                const isImported = cand.extractionStatus === 'IMPORTED';
                const sourceDocTitle =
                  docNameById.get(cand.sourceDocumentId) ?? 'Dokumen Kurikulum';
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
                        <Badge variant="neutral">{sourceDocTitle}</Badge>
                        <Badge variant="neutral">Hal. {cand.sourcePage}</Badge>
                        <Badge variant="neutral">{cand.extractionMethod}</Badge>
                        {cand.codeFromSource ? (
                          <Badge variant="info">
                            Kode Sumber: {cand.codeFromSource}
                          </Badge>
                        ) : (
                          <Badge variant="neutral">Kode internal sistem</Badge>
                        )}
                      </div>

                      {!isImported ? (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleSaveCandidateCorrection(cand)}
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
                                handleCandidateDecision(cand, 'PENDING_REVIEW')
                              }
                              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                            >
                              Tinjau Ulang
                            </Button>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Masuk Master CP
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              onProceedToTpGenerator(
                                cand.importedCpId ?? undefined
                              )
                            }
                            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                          >
                            Generate TP
                          </Button>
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

                        {cand.validationIssues.length > 0 ? (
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
                        ) : (
                          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Lolos seluruh 8-Aturan Validasi CP.
                          </div>
                        )}
                      </div>

                      {/* Sisi Kanan: Verifikasi & Koreksi CP */}
                      <div className="lg:col-span-7 space-y-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Data Final Kandidat CP Menuju Master CP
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
                          <div className="flex items-center justify-between gap-2 flex-wrap rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800">
                            <span className="flex items-center gap-1.5 font-medium">
                              <CheckCircle2 className="w-4 h-4" />
                              Tersimpan di Master CP (ID:{' '}
                              <span className="font-mono">
                                {cand.importedCpId}
                              </span>
                              ) pada {cand.importedAt}
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={onOpenMasterCp}
                            >
                              Buka Master CP
                            </Button>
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
      </Card>
    </div>
  );
}
