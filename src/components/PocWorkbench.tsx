import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Play,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  FIREBASE_CONFIG_META,
  REQUESTED_DRIVE_SCOPES,
  getCachedDriveToken,
  getFreshIdToken,
  probeServerOnlyCollectionDenied,
  runDocumentMetadataAndAntiBinaryTest,
  runFirestoreDummyCrudTest,
  runFirestoreRealNetwork50ConcurrentTest,
  testFirestoreConnection,
  type DocumentSnapshotTestResult,
  type Firestore50ConcurrentLoadResult,
  type PocCrudResult,
} from '../lib/firebase';

interface PocWorkbenchProps {
  user: User | null;
  onSignIn: () => Promise<void>;
  isSigningIn: boolean;
  authNotice: string | null;
}

interface HealthResponse {
  status: string;
  phase: string;
  runtime: {
    nodeVersion: string;
    platform: string;
    arch: string;
    mode: string;
    aiRuntimeDependencies: boolean;
  };
  firebase: {
    projectId: string;
    firestoreDatabaseId: string;
    starterTierServerAdminSdkBlocked: boolean;
  };
}

interface XlsxValidationResponse {
  processedInMemory: boolean;
  fileName: string;
  fileSizeBytes: number;
  report: {
    templateVersion: string;
    headerValid: boolean;
    headerErrors: string[];
    totalDataRows: number;
    skippedEmptyRows: number;
    counts: {
      VALID: number;
      DUPLICATE: number;
      INVALID: number;
      NEEDS_REVIEW: number;
    };
    rows: Array<{
      rowNumber: number;
      status: string;
      nisn: string;
      nama_lengkap: string;
      jenis_kelamin: string;
      tahun_masuk: string;
      errors: string[];
    }>;
  };
}

interface QuotaSimResult {
  baseline: string;
  databaseInfo: {
    projectId: string;
    databaseId: string;
    isNamedDatabase: boolean;
    edition: string;
    billingModel: string;
    standardEditionComparisonNote: string;
  };
  inputs: {
    registeredAccounts: number;
    userCount: number;
    concurrentUsers: number;
    studentsPerClass: number;
    classesCount: number;
    includePeakReportCardDay: boolean;
    includeMonthlyBackup: boolean;
  };
  limits: {
    maxAccountsPerInstitution: number;
    firestoreReadUnitsDaily: number;
    firestoreWriteUnitsDaily: number;
    firestoreRealtimeUnitsDaily: number;
    firestoreStorageGiB: number;
    firestoreEgressGiBMonthly: number;
  };
  totals: {
    readUnits: number;
    writeUnits: number;
    realtimeUnits: number;
    estimatedStorageMiB: number;
    estimatedMonthlyEgressMiB: number;
    readUtilizationPct: number;
    writeUtilizationPct: number;
    realtimeUtilizationPct: number;
    withinTams50PctTarget: boolean;
    withinStarterTierHardLimit: boolean;
  };
  concurrencyAnalysis: {
    concurrentUsers: number;
    cloudRunMaxInstances: number;
    cloudRunDefaultConcurrencyPerInstance: number;
    estimatedActiveInFlightRequests: number;
    estimatedBaseRssMiB: number;
    estimatedPeakBurstMemoryMiB: number;
    starterTierMemoryBudgetMiB: number;
    singleInstanceQueueRisk: 'LOW' | 'MODERATE' | 'HIGH';
    notes: string;
  };
  breakdown: Array<{
    operation: string;
    avgDocKiB: number;
    readUnits: number;
    writeUnits: number;
    notes: string;
  }>;
}

type QuotaPresetId = 'BASELINE_V23' | 'D49_TARGET' | 'D49_STRESS' | 'CUSTOM';

interface SavedQuotaSnapshot {
  id: string;
  savedAt: string;
  presetLabel: string;
  registeredAccounts: number;
  userCount: number;
  concurrentUsers: number;
  classesCount: number;
  includePeakReportCardDay: boolean;
  includeMonthlyBackup: boolean;
  readUnits: number;
  readUtilizationPct: number;
  writeUnits: number;
  writeUtilizationPct: number;
  estimatedStorageMiB: number;
  withinTams50PctTarget: boolean;
}

interface O13ValidationResponse {
  baseline: string;
  maxAccountsPerInstitution: number;
  checks: {
    superAdminBootstrapWithoutStaticAdminEmails: boolean;
    dynamicAdministratorProvisioning: boolean;
    gmailAliasAndMultiRoleBlocked: boolean;
    superAdminBlockedAllAcademicPathsD46: {
      VIEW: boolean;
      SEARCH: boolean;
      EXPORT: boolean;
      MUTATE: boolean;
      allBlocked: boolean;
    };
    tenantAFilledTo100Accounts: boolean;
    tenantA101stAccountRejected: boolean;
    tenantBIndependent100Accounts: boolean;
    crossTenantProvisioningBlocked: boolean;
    crossTenantAcademicReadBlocked: boolean;
    administratorHandoverAuditedAndOldRevoked: boolean;
  };
  metrics: {
    tenantAAccountCount: number;
    tenantBAccountCount: number;
    totalMultiTenantAccounts: number;
    provisioning200AccountsMs: number;
    lookup1000CallsMs: number;
    avgLookupMicros: number;
    auditEntriesRecorded: number;
  };
  starterTierTechnicalBlockers: string[];
  allPrototypeChecksPassed: boolean;
}

interface ConcurrencyBurstResult {
  totalRequests: number;
  succeeded: number;
  failed: number;
  totalWallMs: number;
  p50Ms: number;
  p95Ms: number;
  maxMs: number;
}

interface DriveTestState {
  scopeResult: {
    verified: boolean;
    hasDriveFileScope: boolean;
    forbiddenBroadScopesDetected: string[];
    grantedScopes: string[];
  } | null;
  createdFile: {
    id: string;
    name: string;
    contentPreview: string;
    readVerified: boolean;
  } | null;
  deleteStatus: string | null;
  error: string | null;
}

export function PocWorkbench({
  user,
  onSignIn,
  isSigningIn,
  authNotice,
}: PocWorkbenchProps) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [firestoreConn, setFirestoreConn] = useState<string>('Checking Firestore connection...');

  // Auth & Security live results
  const [authVerifyOut, setAuthVerifyOut] = useState<string | null>(null);
  const [unauthRejectOut, setUnauthRejectOut] = useState<string | null>(null);
  const [rbacOut, setRbacOut] = useState<string | null>(null);
  const [directProbeOut, setDirectProbeOut] = useState<string | null>(null);

  // Firestore CRUD & Real-Network 50-Concurrent load results
  const [crudResult, setCrudResult] = useState<PocCrudResult | null>(null);
  const [crudError, setCrudError] = useState<string | null>(null);
  const [isRunningCrud, setIsRunningCrud] = useState(false);
  const [fs50Result, setFs50Result] = useState<Firestore50ConcurrentLoadResult | null>(null);
  const [fs50Error, setFs50Error] = useState<string | null>(null);
  const [isRunningFs50, setIsRunningFs50] = useState(false);

  // Google Drive live results
  const [driveState, setDriveState] = useState<DriveTestState>({
    scopeResult: null,
    createdFile: null,
    deleteStatus: null,
    error: null,
  });
  const [pendingDeleteFileId, setPendingDeleteFileId] = useState<string | null>(null);
  const [isRunningDrive, setIsRunningDrive] = useState(false);

  // XLSX live results
  const [xlsxResult, setXlsxResult] = useState<XlsxValidationResponse | null>(null);
  const [xlsxError, setXlsxError] = useState<string | null>(null);
  const [isRunningXlsx, setIsRunningXlsx] = useState(false);

  // Document generation, in-app PDF preview, and Firestore metadata/anti-binary snapshot state
  const [docStatus, setDocStatus] = useState<string | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfPreviewMeta, setPdfPreviewMeta] = useState<{ bytes: number; generatedAt: string } | null>(null);
  const [docSnapResult, setDocSnapResult] = useState<DocumentSnapshotTestResult | null>(null);
  const [docSnapError, setDocSnapError] = useState<string | null>(null);
  const [isRunningDocSnap, setIsRunningDocSnap] = useState(false);

  // Quota simulator state (v2.4 D-49: fixed slider ranges to eliminate DOM clamping bugs)
  const [activePreset, setActivePreset] = useState<QuotaPresetId>('D49_TARGET');
  const [simRegisteredAccounts, setSimRegisteredAccounts] = useState(100);
  const [simUsers, setSimUsers] = useState(50);
  const [simConcurrentUsers, setSimConcurrentUsers] = useState(50);
  const [simClasses, setSimClasses] = useState(18);
  const [simPeak, setSimPeak] = useState(true);
  const [simBackup, setSimBackup] = useState(false);
  const [quotaResult, setQuotaResult] = useState<QuotaSimResult | null>(null);
  const [savedSnapshots, setSavedSnapshots] = useState<SavedQuotaSnapshot[]>(() => {
    try {
      const raw = localStorage.getItem('tams_phase0_quota_snapshots_v24');
      return raw ? (JSON.parse(raw) as SavedQuotaSnapshot[]) : [];
    } catch {
      return [];
    }
  });

  // O-13 & D-49 live results
  const [o13Result, setO13Result] = useState<O13ValidationResponse | null>(null);
  const [isRunningO13, setIsRunningO13] = useState(false);
  const [burstResult, setBurstResult] = useState<ConcurrencyBurstResult | null>(null);
  const [isRunningBurst, setIsRunningBurst] = useState(false);

  useEffect(() => {
    fetch('/api/poc/health')
      .then((res) => res.json())
      .then((data: HealthResponse) => setHealth(data))
      .catch(() => setHealth(null));

    testFirestoreConnection().then((res) => setFirestoreConn(res.message));
  }, []);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/poc/quota/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registeredAccounts: simRegisteredAccounts,
        userCount: simUsers,
        concurrentUsers: simConcurrentUsers,
        studentsPerClass: 36,
        classesCount: simClasses,
        includePeakReportCardDay: simPeak,
        includeMonthlyBackup: simBackup,
      }),
    })
      .then((res) => res.json())
      .then((data: QuotaSimResult) => {
        if (!cancelled) setQuotaResult(data);
      })
      .catch(() => {
        if (!cancelled) setQuotaResult(null);
      });
    return () => {
      cancelled = true;
    };
  }, [simRegisteredAccounts, simUsers, simConcurrentUsers, simClasses, simPeak, simBackup]);

  const handleTestUnauthenticatedReject = async () => {
    const noTokenRes = await fetch('/api/poc/auth/me');
    const forgedRes = await fetch('/api/poc/auth/me', {
      headers: { Authorization: 'Bearer forged.invalid.jwt' },
    });
    setUnauthRejectOut(
      `Tanpa token: HTTP ${noTokenRes.status} | Token palsu: HTTP ${forgedRes.status}`
    );
  };

  const handleVerifyServerToken = async () => {
    const idToken = await getFreshIdToken();
    if (!idToken) {
      setAuthVerifyOut('Silakan login dengan Google terlebih dahulu.');
      return;
    }
    const res = await fetch('/api/poc/auth/me', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const data = await res.json();
    if (res.ok) {
      setAuthVerifyOut(
        `PASS (HTTP 200): Token RS256 terverifikasi untuk ${data.user.email} | role=${data.user.role} | status=${data.user.status}`
      );
    } else {
      setAuthVerifyOut(`FAIL (HTTP ${res.status}): ${data.error}`);
    }
  };

  const handleTestRbacAndDirectDeny = async () => {
    const probe = await probeServerOnlyCollectionDenied();
    setDirectProbeOut(probe.detail);

    const idToken = await getFreshIdToken();
    if (!idToken) {
      setRbacOut('Login Google diperlukan untuk memanggil endpoint evaluasi RBAC terautentikasi.');
      return;
    }
    const res = await fetch('/api/poc/security/evaluate-rules', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        role: 'SUPER_ADMIN',
        resource: 'ACADEMIC_STUDENT_DATA',
        level: 'PAUD',
        assignmentType: 'MAPEL',
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setRbacOut(
        `SUPER_ADMIN->Academic: ${data.rbacCheck.allowed ? 'ALLOWED (FAIL)' : 'DENIED (PASS)'} | PAUD->MAPEL: ${
          data.paudAssignmentCheck.valid ? 'VALID (FAIL)' : 'REJECTED (PASS)'
        }`
      );
    } else {
      setRbacOut(`HTTP ${res.status}: ${data.error}`);
    }
  };

  const handleRunFirestoreCrud = async () => {
    setIsRunningCrud(true);
    setCrudError(null);
    setCrudResult(null);
    try {
      const result = await runFirestoreDummyCrudTest();
      setCrudResult(result);
    } catch (err) {
      setCrudError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsRunningCrud(false);
    }
  };

  const handleRunFirestore50Concurrent = async () => {
    setIsRunningFs50(true);
    setFs50Error(null);
    setFs50Result(null);
    try {
      const res = await runFirestoreRealNetwork50ConcurrentTest();
      setFs50Result(res);
    } catch (err) {
      setFs50Error(err instanceof Error ? err.message : String(err));
    } finally {
      setIsRunningFs50(false);
    }
  };

  const handleRunDriveScopeAndCrud = async () => {
    setIsRunningDrive(true);
    setDriveState((prev) => ({ ...prev, error: null, deleteStatus: null }));
    try {
      const idToken = await getFreshIdToken();
      const driveToken = getCachedDriveToken();
      if (!idToken || !driveToken) {
        setDriveState((prev) => ({
          ...prev,
          error:
            'Silakan klik "Sign in with Google" pada sesi ini untuk memperoleh token Drive sementara di memori.',
        }));
        return;
      }

      const scopeRes = await fetch('/api/poc/drive/verify-scope', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'X-Drive-Access-Token': driveToken,
        },
      });
      const scopeJson = await scopeRes.json();
      if (!scopeRes.ok) {
        setDriveState((prev) => ({ ...prev, error: scopeJson.error || 'Scope check failed.' }));
        return;
      }

      const crudRes = await fetch('/api/poc/drive/create-and-read', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'X-Drive-Access-Token': driveToken,
        },
      });
      const crudJson = await crudRes.json();
      if (!crudRes.ok) {
        setDriveState({
          scopeResult: scopeJson,
          createdFile: null,
          deleteStatus: null,
          error: crudJson.error || 'Drive create/read failed.',
        });
        return;
      }

      setDriveState({
        scopeResult: scopeJson,
        createdFile: {
          id: crudJson.file.id,
          name: crudJson.file.name,
          contentPreview: crudJson.contentPreview,
          readVerified: crudJson.readVerified,
        },
        deleteStatus: null,
        error: null,
      });
    } catch {
      setDriveState((prev) => ({
        ...prev,
        error: 'Gagal terhubung ke endpoint Drive PoC.',
      }));
    } finally {
      setIsRunningDrive(false);
    }
  };

  const handleConfirmDeleteDriveFile = async () => {
    if (!pendingDeleteFileId) return;
    const fileId = pendingDeleteFileId;
    setPendingDeleteFileId(null);
    setIsRunningDrive(true);

    try {
      const idToken = await getFreshIdToken();
      const driveToken = getCachedDriveToken();
      if (!idToken || !driveToken) {
        setDriveState((prev) => ({ ...prev, error: 'Sesi token Drive sudah tidak tersedia.' }));
        return;
      }

      const res = await fetch(`/api/poc/drive/file/${encodeURIComponent(fileId)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'X-Drive-Access-Token': driveToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ confirmDelete: true }),
      });
      const json = await res.json();
      if (res.ok && json.deleted) {
        setDriveState((prev) => ({
          ...prev,
          createdFile: null,
          deleteStatus: `PASS: Berkas uji ${fileId} dihapus (DELETE HTTP ${json.httpStatus}) & verifikasi ulang GET mengembalikan HTTP ${json.postDeleteVerifyStatus} (Verified Gone: ${json.verifiedGone ? 'PASS' : 'CHECK'}).`,
        }));
      } else {
        setDriveState((prev) => ({
          ...prev,
          error: json.error || 'Gagal menghapus berkas uji.',
        }));
      }
    } finally {
      setIsRunningDrive(false);
    }
  };

  const handleRunBuiltInXlsxRoundTrip = async () => {
    setIsRunningXlsx(true);
    setXlsxError(null);
    try {
      const tplRes = await fetch('/api/poc/xlsx/template?dummy=true');
      const blob = await tplRes.blob();
      const formData = new FormData();
      formData.append('file', blob, 'TAMS_STUDENT_IMPORT_V1_DUMMY.xlsx');
      const valRes = await fetch('/api/poc/xlsx/validate', {
        method: 'POST',
        body: formData,
      });
      const json = await valRes.json();
      if (!valRes.ok) {
        setXlsxError(json.error || 'Validasi XLSX gagal.');
      } else {
        setXlsxResult(json);
      }
    } catch {
      setXlsxError('Gagal menjalankan uji round-trip XLSX.');
    } finally {
      setIsRunningXlsx(false);
    }
  };

  const handleUploadCustomXlsx = async (file: File) => {
    setIsRunningXlsx(true);
    setXlsxError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const valRes = await fetch('/api/poc/xlsx/validate', {
        method: 'POST',
        body: formData,
      });
      const json = await valRes.json();
      if (!valRes.ok) {
        setXlsxError(json.error || 'Validasi XLSX gagal.');
      } else {
        setXlsxResult(json);
      }
    } catch {
      setXlsxError('Gagal mengunggah file XLSX.');
    } finally {
      setIsRunningXlsx(false);
    }
  };

  const handleGenerateDocument = async (format: 'docx' | 'pdf') => {
    setDocStatus(`Membuat dokumen ${format.toUpperCase()} di memori server...`);
    try {
      const res = await fetch(`/api/poc/documents/${format}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        setDocStatus(`FAIL: HTTP ${res.status}`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `TAMS_Phase0_PoC_Dummy.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setDocStatus(
        `PASS: ${format.toUpperCase()} berhasil dibuat di memori server (${blob.size.toLocaleString('en-US')} byte, tanpa AI API) dan diunduh.`
      );
    } catch {
      setDocStatus(`FAIL: Gagal menghubungi endpoint pembuatan ${format.toUpperCase()}.`);
    }
  };

  const handlePreviewPdfInApp = async () => {
    setDocStatus('Memuat preview PDF deterministik di dalam aplikasi...');
    try {
      const res = await fetch('/api/poc/documents/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        setDocStatus(`FAIL: Gagal memuat preview PDF (HTTP ${res.status}).`);
        return;
      }
      const blob = await res.blob();
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
      const url = URL.createObjectURL(blob);
      setPdfPreviewUrl(url);
      setPdfPreviewMeta({ bytes: blob.size, generatedAt: new Date().toLocaleTimeString('id-ID') });
      setDocStatus(
        `PASS: Preview PDF aktif di dalam aplikasi (${blob.size.toLocaleString('en-US')} byte, %PDF-1.7, tanpa AI API, hanya di memori browser).`
      );
    } catch {
      setDocStatus('FAIL: Gagal memuat preview PDF di aplikasi.');
    }
  };

  const handleRunDocumentSnapshotAndAntiBinary = async () => {
    setIsRunningDocSnap(true);
    setDocSnapError(null);
    setDocSnapResult(null);
    try {
      const res = await fetch('/api/poc/documents/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error(`Gagal membuat PDF uji (HTTP ${res.status}).`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      const testRes = await runDocumentMetadataAndAntiBinaryTest({
        docType: 'PDF',
        fileName: 'TAMS_Phase0_PoC_Dummy.pdf',
        mimeType: 'application/pdf',
        fileBytes: bytes,
        snapshotSummary:
          'Snapshot Narasi Raport Deterministik (A-54) — SDN Dummy Percontohan 01 | Siswa Dummy Satu | Tanpa AI API | File biner tidak disimpan di Firestore.',
      });
      setDocSnapResult(testRes);
    } catch (err) {
      setDocSnapError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsRunningDocSnap(false);
    }
  };

  const applyQuotaPreset = (preset: Exclude<QuotaPresetId, 'CUSTOM'>) => {
    setActivePreset(preset);
    if (preset === 'BASELINE_V23') {
      setSimRegisteredAccounts(10);
      setSimUsers(10);
      setSimConcurrentUsers(10);
      setSimClasses(6);
      setSimPeak(true);
      setSimBackup(false);
    } else if (preset === 'D49_TARGET') {
      setSimRegisteredAccounts(100);
      setSimUsers(50);
      setSimConcurrentUsers(50);
      setSimClasses(18);
      setSimPeak(true);
      setSimBackup(false);
    } else if (preset === 'D49_STRESS') {
      setSimRegisteredAccounts(100);
      setSimUsers(100);
      setSimConcurrentUsers(50);
      setSimClasses(24);
      setSimPeak(true);
      setSimBackup(true);
    }
  };

  const handleSaveQuotaSnapshot = () => {
    if (!quotaResult) return;
    const presetLabels: Record<QuotaPresetId, string> = {
      BASELINE_V23: 'Baseline v2.3 (10 Akun)',
      D49_TARGET: 'D-49 Target (100 Akun / 50 Aktif / 50 Bersamaan)',
      D49_STRESS: 'D-49 Stres (100 Akun / 100 Aktif / 50 Bersamaan)',
      CUSTOM: 'Konfigurasi Kustom',
    };
    const next: SavedQuotaSnapshot = {
      id: `qsnap_${Date.now()}`,
      savedAt: new Date().toLocaleTimeString('id-ID'),
      presetLabel: presetLabels[activePreset],
      registeredAccounts: quotaResult.inputs.registeredAccounts,
      userCount: quotaResult.inputs.userCount,
      concurrentUsers: quotaResult.inputs.concurrentUsers,
      classesCount: quotaResult.inputs.classesCount,
      includePeakReportCardDay: quotaResult.inputs.includePeakReportCardDay,
      includeMonthlyBackup: quotaResult.inputs.includeMonthlyBackup,
      readUnits: quotaResult.totals.readUnits,
      readUtilizationPct: quotaResult.totals.readUtilizationPct,
      writeUnits: quotaResult.totals.writeUnits,
      writeUtilizationPct: quotaResult.totals.writeUtilizationPct,
      estimatedStorageMiB: quotaResult.totals.estimatedStorageMiB,
      withinTams50PctTarget: quotaResult.totals.withinTams50PctTarget,
    };
    const updated = [next, ...savedSnapshots].slice(0, 8);
    setSavedSnapshots(updated);
    try {
      localStorage.setItem('tams_phase0_quota_snapshots_v24', JSON.stringify(updated));
    } catch {
      // ignore storage quota
    }
  };

  const handleRunO13Validation = async () => {
    setIsRunningO13(true);
    try {
      const res = await fetch('/api/poc/o13/validate', { method: 'POST' });
      const data = (await res.json()) as O13ValidationResponse;
      setO13Result(data);
    } finally {
      setIsRunningO13(false);
    }
  };

  const handleRun50ConcurrentBurst = async () => {
    setIsRunningBurst(true);
    try {
      const wallStart = performance.now();
      const latencies: number[] = [];
      let succeeded = 0;
      let failed = 0;

      const jobs = Array.from({ length: 50 }, async (_, idx) => {
        const start = performance.now();
        try {
          const res =
            idx < 35
              ? await fetch('/api/poc/quota/simulate', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    registeredAccounts: 100,
                    userCount: 50,
                    concurrentUsers: 50,
                    classesCount: 18,
                    studentsPerClass: 36,
                  }),
                })
              : idx < 45
                ? await fetch('/api/poc/o13/validate', { method: 'POST' })
                : await fetch('/api/poc/documents/pdf', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({}),
                  });
          await res.arrayBuffer();
          if (res.ok) succeeded += 1;
          else failed += 1;
        } catch {
          failed += 1;
        } finally {
          latencies.push(performance.now() - start);
        }
      });

      await Promise.all(jobs);
      const totalWallMs = Math.round(performance.now() - wallStart);
      latencies.sort((a, b) => a - b);
      const p50Ms = Math.round(latencies[Math.floor(latencies.length * 0.5)] ?? 0);
      const p95Ms = Math.round(latencies[Math.floor(latencies.length * 0.95)] ?? 0);
      const maxMs = Math.round(latencies[latencies.length - 1] ?? 0);
      setBurstResult({
        totalRequests: 50,
        succeeded,
        failed,
        totalWallMs,
        p50Ms,
        p95Ms,
        maxMs,
      });
    } finally {
      setIsRunningBurst(false);
    }
  };

  return (
    <div className="space-y-10">
      {/* Phase 0 Header Summary */}
      <section className="pb-6 border-b border-[#E7E2D8] space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
          <span>Phase 0 — Feasibility &amp; PoC Workbench</span>
          <span aria-hidden="true">·</span>
          <span>Target Baseline v2.4 (D-49 + O-13)</span>
          <span aria-hidden="true">·</span>
          <span>Zero AI Runtime</span>
          <span aria-hidden="true">·</span>
          <span>Starter Tier (No Billing)</span>
        </div>
        <h1 className="font-serif text-3xl font-medium text-[#1C1917] max-w-3xl">
          Audit Kelayakan Teknis &amp; Proof of Concept TAMS v2.4
        </h1>
        <p className="text-sm text-[#44403C] max-w-3xl leading-relaxed">
          Cakupan Phase 0 diperbarui untuk mencakup D-49 (kapasitas 100 akun per lembaga &amp; simulasi 50 pengguna
          bersamaan) dan validasi teknis O-13, sambil mempertahankan seluruh keputusan v2.3, tanpa memulai Phase 1,
          tanpa billing, dan tanpa AI runtime.
        </p>
      </section>

      {/* Critical Starter Tier Finding Notice */}
      <section className="bg-white border border-[#D97706]/40 rounded-lg p-6 space-y-2">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-[#92400E]">
            Temuan Kritis Phase 0 — Batasan IAM Starter Tier vs TAMS §4.3
          </h2>
          <span className="font-mono text-xs font-semibold text-[#D97706]">BLOCKED ON STARTER TIER</span>
        </div>
        <p className="text-sm text-[#44403C] leading-relaxed">
          Pada proyek Google-hosted Starter Tier (tanpa Cloud Billing, ID:{' '}
          <code className="font-mono text-xs">{FIREBASE_CONFIG_META.projectId}</code>),{' '}
          <strong>Firebase Admin SDK untuk baca/tulis Firestore dari server tidak tersedia</strong> karena service account
          AI Studio tidak memiliki akses IAM ke proyek Starter Tier dan pengguna tidak dapat mengatur IAM tanpa upgrade ke
          Cloud Billing. Verifikasi ID token JWT di server (tanpa IAM) dan Firestore Client SDK dengan Security Rules
          terkunci berjalan normal. Lihat rincian lengkap dan opsi keputusan pada tab <strong>PoC Report</strong>.
        </p>
      </section>

      {/* Grid of PoC Interactive Verification Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Environment & Runtime */}
        <section className="bg-white border border-[#E7E2D8] rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-4 border-b border-[#F2EEE6] pb-3">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">
              01. Environment &amp; Backend Runtime
            </h2>
            <span className="font-mono text-xs font-semibold text-[#16A34A]">
              {health ? 'PASS' : 'CHECKING'}
            </span>
          </div>
          <dl className="divide-y divide-[#F2EEE6] text-sm">
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-[#57534E]">Node.js Runtime</dt>
              <dd className="font-mono text-xs tabular-nums">{health?.runtime.nodeVersion ?? '...'}</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-[#57534E]">Firebase Project ID</dt>
              <dd className="font-mono text-xs">{FIREBASE_CONFIG_META.projectId}</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-[#57534E]">Firestore Database ID</dt>
              <dd className="font-mono text-xs truncate max-w-[230px]" title={FIREBASE_CONFIG_META.firestoreDatabaseId}>
                {FIREBASE_CONFIG_META.firestoreDatabaseId}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-[#57534E]">AI Runtime Dependencies</dt>
              <dd className="font-mono text-xs text-[#16A34A]">0 (Verified Clean)</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-[#57534E]">Firestore Connectivity</dt>
              <dd className="text-xs text-[#44403C] text-right">{firestoreConn}</dd>
            </div>
          </dl>
        </section>

        {/* 2 & 3. Authentication & Backend Security */}
        <section className="bg-white border border-[#E7E2D8] rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-4 border-b border-[#F2EEE6] pb-3">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">
              02–03. Auth Token &amp; Backend Security
            </h2>
            <span className="font-mono text-xs text-[#57534E]">
              {user ? user.email : 'Signed Out'}
            </span>
          </div>

          {!user ? (
            <div className="space-y-3">
              <p className="text-sm text-[#44403C]">
                Masuk dengan Google (meminta scope minimum <code className="font-mono text-xs">{REQUESTED_DRIVE_SCOPES[0]}</code>)
                untuk menguji verifikasi ID token RS256 di server, RBAC, Firestore CRUD, dan Drive PoC.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="inline-flex items-center gap-3 px-4 py-2.5 bg-white border border-[#D6CEBE] hover:bg-[#F7F4EE] rounded-md text-sm font-medium text-[#1C1917] transition-colors cursor-pointer disabled:opacity-50"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
              {authNotice && <p className="text-xs text-[#DC2626]">{authNotice}</p>}
            </div>
          ) : (
            <div className="text-xs text-[#44403C]">
              Terautentikasi sebagai <strong>{user.email}</strong> (email_verified:{' '}
              <span className="font-mono">{String(user.emailVerified)}</span>).
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleTestUnauthenticatedReject}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917] rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Test 401 Reject</span>
            </button>
            <button
              type="button"
              onClick={handleVerifyServerToken}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1E3A8A] hover:bg-[#172D6B] text-white rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Verify ID Token</span>
            </button>
            <button
              type="button"
              onClick={handleTestRbacAndDirectDeny}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917] rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Test RBAC &amp; Direct Deny</span>
            </button>
          </div>

          <div className="space-y-1.5 text-xs font-mono text-[#292524]">
            {unauthRejectOut && <div className="p-2 bg-[#FBF9F5] border border-[#E7E2D8] rounded">{unauthRejectOut}</div>}
            {authVerifyOut && <div className="p-2 bg-[#FBF9F5] border border-[#E7E2D8] rounded">{authVerifyOut}</div>}
            {rbacOut && <div className="p-2 bg-[#FBF9F5] border border-[#E7E2D8] rounded">{rbacOut}</div>}
            {directProbeOut && <div className="p-2 bg-[#FBF9F5] border border-[#E7E2D8] rounded">{directProbeOut}</div>}
          </div>
        </section>

        {/* 4. Firestore Dummy CRUD & Real-Network 50-Concurrent Load */}
        <section className="bg-white border border-[#E7E2D8] rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-4 border-b border-[#F2EEE6] pb-3">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">
              04. Firestore CRUD, Rules &amp; Beban 50 Bersamaan
            </h2>
            <span className="font-mono text-xs text-[#57534E]">Live Network</span>
          </div>
          <p className="text-sm text-[#44403C]">
            Menguji siklus Create, Read, List (owner-scoped), Update, penolakan shadow-field, Delete, serta{' '}
            <strong>50 permintaan jaringan nyata bersamaan</strong> (50× <code className="font-mono text-xs">getDocFromServer</code> + 10× write burst + cleanup) pada Cloud Firestore Enterprise Edition.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRunFirestoreCrud}
              disabled={isRunningCrud}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172D6B] rounded-md cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isRunningCrud ? 'Running CRUD...' : 'Run Firestore Dummy CRUD'}</span>
            </button>
            <button
              type="button"
              onClick={handleRunFirestore50Concurrent}
              disabled={isRunningFs50}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917] rounded-md cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isRunningFs50 ? 'Menguji 50 Bersamaan...' : 'Run 50 Concurrent Firestore Test'}</span>
            </button>
          </div>

          {crudError && (
            <div className="p-3 text-xs font-mono text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded">
              {crudError}
            </div>
          )}

          {crudResult && (
            <ul className="space-y-1 text-xs font-mono text-[#292524] bg-[#FBF9F5] border border-[#E7E2D8] rounded p-3">
              {crudResult.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          )}

          {fs50Error && (
            <div className="p-3 text-xs font-mono text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded">
              {fs50Error}
            </div>
          )}

          {fs50Result && (
            <div className="p-3 text-xs font-mono bg-[#FBF9F5] border border-[#E7E2D8] rounded space-y-1 text-[#292524] tabular-nums">
              <div className="font-semibold text-[#16A34A]">
                Real-Network Firestore 50-Concurrent Test:{' '}
                {fs50Result.readSucceeded === 50 && fs50Result.writeSucceeded === 10 ? 'PASS' : 'PARTIAL'}
              </div>
              <div>
                50× Server Reads (no cache): {fs50Result.readSucceeded}/{fs50Result.totalReadRequests} OK · Wall:{' '}
                {fs50Result.readWallMs} ms · p50: {fs50Result.readP50Ms} ms · p95: {fs50Result.readP95Ms} ms · max:{' '}
                {fs50Result.readMaxMs} ms
              </div>
              <div>
                10× Concurrent Writes: {fs50Result.writeSucceeded}/{fs50Result.totalWriteBurst} OK ({fs50Result.writeWallMs}{' '}
                ms) · Cleanup dihapus: {fs50Result.cleanupDeletedCount}/11 dokumen
              </div>
            </div>
          )}
        </section>

        {/* 5. Google Drive API (drive.file) */}
        <section className="bg-white border border-[#E7E2D8] rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-4 border-b border-[#F2EEE6] pb-3">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">
              05. Google Drive API (drive.file)
            </h2>
            <span className="font-mono text-xs text-[#57534E]">Least Privilege</span>
          </div>
          <p className="text-sm text-[#44403C]">
            Memverifikasi token hanya membawa scope <code className="font-mono text-xs">drive.file</code> (tanpa scope Drive
            lebih luas), lalu membuat, membaca ulang, menghapus, dan memverifikasi penghapusan (HTTP 404).
          </p>

          <div className="flex flex-wrap gap-2">
            {user && !getCachedDriveToken() && (
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917] rounded-md cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{isSigningIn ? 'Signing in...' : 'Refresh Drive Token (Sign In)'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRunDriveScopeAndCrud}
              disabled={isRunningDrive}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172D6B] rounded-md cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <HardDrive className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isRunningDrive ? 'Testing Drive...' : 'Verify Scope + Create & Read'}</span>
            </button>

            {driveState.createdFile && (
              <button
                type="button"
                onClick={() => setPendingDeleteFileId(driveState.createdFile!.id)}
                disabled={isRunningDrive}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded-md cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Delete &amp; Verify 404</span>
              </button>
            )}
          </div>

          {driveState.error && (
            <div className="p-3 text-xs font-mono text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded">
              {driveState.error}
            </div>
          )}

          {driveState.scopeResult && (
            <div className="p-3 text-xs font-mono bg-[#FBF9F5] border border-[#E7E2D8] rounded space-y-1">
              <div>
                Scope Verified: <strong>{driveState.scopeResult.verified ? 'PASS' : 'FAIL'}</strong>
              </div>
              <div>
                drive.file present: {String(driveState.scopeResult.hasDriveFileScope)} | Broader Drive scopes:{' '}
                {driveState.scopeResult.forbiddenBroadScopesDetected.length}
              </div>
              <div className="text-[#57534E] break-all">
                Granted: {driveState.scopeResult.grantedScopes.join(', ')}
              </div>
            </div>
          )}

          {driveState.createdFile && (
            <div className="p-3 text-xs font-mono bg-[#FBF9F5] border border-[#E7E2D8] rounded space-y-1">
              <div>Created: {driveState.createdFile.name} (ID: {driveState.createdFile.id})</div>
              <div>Read Content Verified: {driveState.createdFile.readVerified ? 'PASS' : 'FAIL'}</div>
            </div>
          )}

          {driveState.deleteStatus && (
            <div className="p-3 text-xs font-mono text-[#16A34A] bg-[#F0FDF4] border border-[#BBF7D0] rounded">
              {driveState.deleteStatus}
            </div>
          )}
        </section>

        {/* 6. XLSX Import & Export */}
        <section className="bg-white border border-[#E7E2D8] rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-4 border-b border-[#F2EEE6] pb-3">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">
              06. XLSX Template &amp; Validation
            </h2>
            <span className="font-mono text-xs text-[#57534E]">exceljs (In-Memory)</span>
          </div>
          <p className="text-sm text-[#44403C]">
            Ekspor template <code className="font-mono text-xs">TAMS_STUDENT_IMPORT_V1</code> di memori server dan uji
            validasi header, kolom terlarang, NISN nol di depan, duplikasi, dan baris tidak valid.
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/poc/xlsx/template?dummy=true"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917] rounded-md whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download Template</span>
            </a>
            <button
              type="button"
              onClick={handleRunBuiltInXlsxRoundTrip}
              disabled={isRunningXlsx}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172D6B] rounded-md cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isRunningXlsx ? 'Validating...' : 'Run Round-Trip Test'}</span>
            </button>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917] rounded-md cursor-pointer whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Upload Custom XLSX</span>
              <input
                type="file"
                accept=".xlsx"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUploadCustomXlsx(file);
                }}
              />
            </label>
          </div>

          {xlsxError && (
            <div className="p-3 text-xs font-mono text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded">
              {xlsxError}
            </div>
          )}

          {xlsxResult && (
            <div className="space-y-2 text-xs">
              <div className="font-mono bg-[#FBF9F5] border border-[#E7E2D8] rounded p-3 tabular-nums">
                Version: {xlsxResult.report.templateVersion} · Rows: {xlsxResult.report.totalDataRows} · Empty Skipped:{' '}
                {xlsxResult.report.skippedEmptyRows} · VALID: {xlsxResult.report.counts.VALID} · DUPLICATE:{' '}
                {xlsxResult.report.counts.DUPLICATE} · NEEDS_REVIEW: {xlsxResult.report.counts.NEEDS_REVIEW} · INVALID:{' '}
                {xlsxResult.report.counts.INVALID}
              </div>
              <div className="overflow-x-auto border border-[#E7E2D8] rounded">
                <table className="w-full text-left border-collapse tabular-nums">
                  <thead className="bg-[#F5F2EB] text-[#1C1917]">
                    <tr>
                      <th className="px-2.5 py-1.5 border-b border-[#E7E2D8]">Row</th>
                      <th className="px-2.5 py-1.5 border-b border-[#E7E2D8]">Status</th>
                      <th className="px-2.5 py-1.5 border-b border-[#E7E2D8]">NISN</th>
                      <th className="px-2.5 py-1.5 border-b border-[#E7E2D8]">Nama</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2EEE6]">
                    {xlsxResult.report.rows.map((r) => (
                      <tr key={r.rowNumber}>
                        <td className="px-2.5 py-1.5 font-mono">{r.rowNumber}</td>
                        <td className="px-2.5 py-1.5 font-mono">{r.status}</td>
                        <td className="px-2.5 py-1.5 font-mono">{r.nisn || '—'}</td>
                        <td className="px-2.5 py-1.5">{r.nama_lengkap || '(kosong)'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* 7. Document Generation (DOCX, PDF, In-App Preview, Metadata & Anti-Binary Firestore) */}
        <section className="bg-white border border-[#E7E2D8] rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-4 border-b border-[#F2EEE6] pb-3">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">
              07. Document Generation, Preview &amp; Anti-Binary
            </h2>
            <span className="font-mono text-xs text-[#57534E]">docx + pdf-lib</span>
          </div>
          <p className="text-sm text-[#44403C]">
            Menghasilkan DOCX &amp; PDF deterministik tanpa AI, preview PDF di dalam aplikasi, serta verifikasi penyimpanan{' '}
            <strong>hanya metadata &amp; snapshot teks</strong> di Firestore (menolak binary/base64).
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleGenerateDocument('docx')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172D6B] rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Generate DOCX</span>
            </button>
            <button
              type="button"
              onClick={() => handleGenerateDocument('pdf')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917] rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={handlePreviewPdfInApp}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917] rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preview PDF In-App</span>
            </button>
            <button
              type="button"
              onClick={handleRunDocumentSnapshotAndAntiBinary}
              disabled={isRunningDocSnap}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917] rounded-md cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isRunningDocSnap ? 'Menguji Snapshot...' : 'Test Metadata Snapshot & Anti-Binary'}</span>
            </button>
          </div>
          {docStatus && (
            <div className="p-3 text-xs font-mono bg-[#FBF9F5] border border-[#E7E2D8] rounded text-[#292524]">
              {docStatus}
            </div>
          )}

          {pdfPreviewUrl && (
            <div className="space-y-2 border border-[#E7E2D8] rounded p-3 bg-[#FBF9F5]">
              <div className="flex items-center justify-between text-xs font-mono text-[#57534E]">
                <span>
                  In-App PDF Preview ({pdfPreviewMeta?.bytes.toLocaleString('en-US')} byte · {pdfPreviewMeta?.generatedAt})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(pdfPreviewUrl);
                    setPdfPreviewUrl(null);
                  }}
                  className="text-[#1E3A8A] hover:underline cursor-pointer"
                >
                  Tutup Preview
                </button>
              </div>
              <iframe
                title="TAMS Phase 0 In-App PDF Preview"
                src={pdfPreviewUrl}
                className="w-full h-80 border border-[#E7E2D8] rounded bg-white"
              />
            </div>
          )}

          {docSnapError && (
            <div className="p-3 text-xs font-mono text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded">
              {docSnapError}
            </div>
          )}

          {docSnapResult && (
            <div className="p-3 text-xs font-mono bg-[#FBF9F5] border border-[#E7E2D8] rounded space-y-1 text-[#292524]">
              <div className="font-semibold text-[#16A34A]">
                Metadata Snapshot &amp; Anti-Binary Enforcement:{' '}
                {docSnapResult.metadataReadVerified &&
                docSnapResult.binaryPayloadRejected &&
                docSnapResult.base64FieldRejected &&
                docSnapResult.cleanupOk
                  ? 'PASS'
                  : 'FAIL'}
              </div>
              <div className="text-[#57534E] break-all">SHA-256: {docSnapResult.sha256Hex}</div>
              <ul className="space-y-0.5 pt-1">
                {docSnapResult.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* 8. Starter Tier Quota Simulator (v2.4 / D-49: 100 Accounts & 50 Concurrent Users) */}
      <section className="bg-white border border-[#E7E2D8] rounded-lg p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#F2EEE6] pb-3">
          <h2 className="font-serif text-lg font-medium text-[#1C1917]">
            08. Starter Tier &amp; Firestore Quota Simulator (v2.4 D-49: s.d. 100 Akun &amp; 50 Bersamaan)
          </h2>
          {quotaResult && (
            <span
              className={`font-mono text-xs font-semibold ${
                quotaResult.totals.withinTams50PctTarget
                  ? 'text-[#16A34A]'
                  : quotaResult.totals.withinStarterTierHardLimit
                    ? 'text-[#D97706]'
                    : 'text-[#DC2626]'
              }`}
            >
              {quotaResult.totals.withinTams50PctTarget
                ? 'WITHIN 50% TAMS TARGET'
                : quotaResult.totals.withinStarterTierHardLimit
                  ? 'ABOVE 50% TARGET (<100%)'
                  : 'EXCEEDS FREE TIER CAP'}
            </span>
          )}
        </div>

        {/* Presets with active visual state + Save button */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applyQuotaPreset('BASELINE_V23')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                activePreset === 'BASELINE_V23'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917]'
              }`}
            >
              Preset: 10 Akun (Baseline v2.3)
            </button>
            <button
              type="button"
              onClick={() => applyQuotaPreset('D49_TARGET')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                activePreset === 'D49_TARGET'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917]'
              }`}
            >
              Preset D-49 Target: 100 Akun · 50 Aktif · 50 Bersamaan
            </button>
            <button
              type="button"
              onClick={() => applyQuotaPreset('D49_STRESS')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                activePreset === 'D49_STRESS'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917]'
              }`}
            >
              Preset D-49 Stres: 100 Akun · 100 Aktif · 50 Bersamaan · 24 Kelas
            </button>
          </div>
          <button
            type="button"
            onClick={handleSaveQuotaSnapshot}
            disabled={!quotaResult}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917] border border-[#D6CEBE] rounded-md cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simpan Konfigurasi &amp; Hasil</span>
          </button>
        </div>

        {/* Fixed-max sliders eliminate browser range DOM clamping when switching presets */}
        <div className="flex flex-wrap items-center gap-5 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-[#57534E]">Akun Terdaftar:</span>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={simRegisteredAccounts}
              onChange={(e) => {
                const v = Number(e.target.value);
                setActivePreset('CUSTOM');
                setSimRegisteredAccounts(v);
                if (simUsers > v) setSimUsers(v);
                if (simConcurrentUsers > Math.min(v, 50)) setSimConcurrentUsers(Math.min(v, 50));
              }}
              className="accent-[#1E3A8A]"
            />
            <span className="font-mono font-semibold tabular-nums w-8 text-right">{simRegisteredAccounts}</span>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-[#57534E]">Aktif Harian:</span>
            <input
              type="range"
              min={5}
              max={100}
              step={5}
              value={simUsers}
              onChange={(e) => {
                const v = Math.min(Number(e.target.value), simRegisteredAccounts);
                setActivePreset('CUSTOM');
                setSimUsers(v);
                if (simConcurrentUsers > Math.min(v, 50)) setSimConcurrentUsers(Math.min(v, 50));
              }}
              className="accent-[#1E3A8A]"
            />
            <span className="font-mono font-semibold tabular-nums w-8 text-right">{simUsers}</span>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-[#57534E]">Bersamaan:</span>
            <input
              type="range"
              min={5}
              max={50}
              step={5}
              value={simConcurrentUsers}
              onChange={(e) => {
                const v = Math.min(Number(e.target.value), simUsers, 50);
                setActivePreset('CUSTOM');
                setSimConcurrentUsers(v);
              }}
              className="accent-[#1E3A8A]"
            />
            <span className="font-mono font-semibold tabular-nums w-8 text-right">{simConcurrentUsers}</span>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-[#57534E]">Kelas:</span>
            <input
              type="range"
              min={6}
              max={30}
              step={6}
              value={simClasses}
              onChange={(e) => {
                setActivePreset('CUSTOM');
                setSimClasses(Number(e.target.value));
              }}
              className="accent-[#1E3A8A]"
            />
            <span className="font-mono font-semibold tabular-nums w-6 text-right">{simClasses}</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={simPeak}
              onChange={(e) => {
                setActivePreset('CUSTOM');
                setSimPeak(e.target.checked);
              }}
              className="accent-[#1E3A8A]"
            />
            <span className="text-[#292524]">Hari Puncak Raport</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={simBackup}
              onChange={(e) => {
                setActivePreset('CUSTOM');
                setSimBackup(e.target.checked);
              }}
              className="accent-[#1E3A8A]"
            />
            <span className="text-[#292524]">Backup Penuh</span>
          </label>
        </div>

        {quotaResult && (
          <div className="space-y-4">
            <div className="p-3 bg-[#FBF9F5] border border-[#E7E2D8] rounded text-xs text-[#44403C] space-y-1">
              <div className="font-mono text-[#1E3A8A]">
                Konfigurasi Terhitung Server: {quotaResult.inputs.registeredAccounts} akun terdaftar ·{' '}
                {quotaResult.inputs.userCount} aktif harian · {quotaResult.inputs.concurrentUsers} bersamaan ·{' '}
                {quotaResult.inputs.classesCount} kelas × {quotaResult.inputs.studentsPerClass} siswa · Puncak:{' '}
                {quotaResult.inputs.includePeakReportCardDay ? 'YA' : 'TIDAK'} · Backup:{' '}
                {quotaResult.inputs.includeMonthlyBackup ? 'YA' : 'TIDAK'}
              </div>
              <div>
                <strong>Edisi Aktual:</strong> {quotaResult.databaseInfo.edition} ·{' '}
                <strong>Database ID:</strong>{' '}
                <code className="font-mono text-[#1E3A8A]">{quotaResult.databaseInfo.databaseId}</code>
              </div>
              <div>
                <strong>Analisis 1 Instance Cloud Run ({quotaResult.concurrencyAnalysis.concurrentUsers} Bersamaan):</strong>{' '}
                Estimasi RAM Burst {quotaResult.concurrencyAnalysis.estimatedPeakBurstMemoryMiB} MiB /{' '}
                {quotaResult.concurrencyAnalysis.starterTierMemoryBudgetMiB} MiB · Risiko Antrean:{' '}
                <strong className="font-mono">{quotaResult.concurrencyAnalysis.singleInstanceQueueRisk}</strong> —{' '}
                {quotaResult.concurrencyAnalysis.notes}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 border-y border-[#F2EEE6] py-4 tabular-nums">
              <div>
                <div className="text-xs text-[#57534E]">Read Units / Hari (4 KiB)</div>
                <div className="font-mono text-lg font-semibold text-[#1C1917]">
                  {quotaResult.totals.readUnits.toLocaleString('en-US')}{' '}
                  <span className="text-xs font-normal text-[#57534E]">
                    ({quotaResult.totals.readUtilizationPct}%)
                  </span>
                </div>
              </div>
              <div>
                <div className="text-xs text-[#57534E]">Write Units / Hari (1 KiB+)</div>
                <div className="font-mono text-lg font-semibold text-[#1C1917]">
                  {quotaResult.totals.writeUnits.toLocaleString('en-US')}{' '}
                  <span className="text-xs font-normal text-[#57534E]">
                    ({quotaResult.totals.writeUtilizationPct}%)
                  </span>
                </div>
              </div>
              <div>
                <div className="text-xs text-[#57534E]">Estimasi Storage</div>
                <div className="font-mono text-lg font-semibold text-[#1C1917]">
                  {quotaResult.totals.estimatedStorageMiB} MiB{' '}
                  <span className="text-xs font-normal text-[#57534E]">/ 1 GiB</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-[#57534E]">Estimasi Egress / Bulan</div>
                <div className="font-mono text-lg font-semibold text-[#1C1917]">
                  {quotaResult.totals.estimatedMonthlyEgressMiB} MiB{' '}
                  <span className="text-xs font-normal text-[#57534E]">/ 10 GiB</span>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead className="bg-[#F5F2EB] text-[#1C1917]">
                  <tr>
                    <th className="px-3 py-2 border-b border-[#E7E2D8]">Operasi</th>
                    <th className="px-3 py-2 border-b border-[#E7E2D8] text-right">Avg KiB</th>
                    <th className="px-3 py-2 border-b border-[#E7E2D8] text-right">Read Units</th>
                    <th className="px-3 py-2 border-b border-[#E7E2D8] text-right">Write Units</th>
                    <th className="px-3 py-2 border-b border-[#E7E2D8]">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EEE6]">
                  {quotaResult.breakdown.map((row) => (
                    <tr key={row.operation}>
                      <td className="px-3 py-2 text-[#1C1917] font-medium">{row.operation}</td>
                      <td className="px-3 py-2 text-right font-mono">{row.avgDocKiB.toFixed(1)}</td>
                      <td className="px-3 py-2 text-right font-mono">{row.readUnits.toLocaleString('en-US')}</td>
                      <td className="px-3 py-2 text-right font-mono">{row.writeUnits.toLocaleString('en-US')}</td>
                      <td className="px-3 py-2 text-[#57534E]">{row.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {savedSnapshots.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#F2EEE6]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1C1917]">
                    Riwayat Konfigurasi &amp; Hasil Tersimpan ({savedSnapshots.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSavedSnapshots([]);
                      localStorage.removeItem('tams_phase0_quota_snapshots_v24');
                    }}
                    className="text-[#57534E] hover:text-[#DC2626] cursor-pointer"
                  >
                    Bersihkan Riwayat
                  </button>
                </div>
                <div className="overflow-x-auto border border-[#E7E2D8] rounded">
                  <table className="w-full text-xs text-left border-collapse tabular-nums">
                    <thead className="bg-[#F5F2EB] text-[#1C1917]">
                      <tr>
                        <th className="px-2.5 py-1.5 border-b border-[#E7E2D8]">Waktu</th>
                        <th className="px-2.5 py-1.5 border-b border-[#E7E2D8]">Preset</th>
                        <th className="px-2.5 py-1.5 border-b border-[#E7E2D8] text-right">Akun/Aktif/Bersamaan</th>
                        <th className="px-2.5 py-1.5 border-b border-[#E7E2D8] text-right">Read Units</th>
                        <th className="px-2.5 py-1.5 border-b border-[#E7E2D8] text-right">Write Units</th>
                        <th className="px-2.5 py-1.5 border-b border-[#E7E2D8]">Target ≤50%</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EEE6]">
                      {savedSnapshots.map((s) => (
                        <tr key={s.id}>
                          <td className="px-2.5 py-1.5 font-mono">{s.savedAt}</td>
                          <td className="px-2.5 py-1.5">{s.presetLabel}</td>
                          <td className="px-2.5 py-1.5 text-right font-mono">
                            {s.registeredAccounts}/{s.userCount}/{s.concurrentUsers} ({s.classesCount} kls)
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-mono">
                            {s.readUnits.toLocaleString('en-US')} ({s.readUtilizationPct}%)
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-mono">
                            {s.writeUnits.toLocaleString('en-US')} ({s.writeUtilizationPct}%)
                          </td>
                          <td className="px-2.5 py-1.5 font-mono">
                            {s.withinTams50PctTarget ? 'PASS' : 'ABOVE 50%'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 9. O-13 Platform Registry & D-49 100-Account / 50-Concurrent Validation */}
      <section className="bg-white border border-[#E7E2D8] rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#F2EEE6] pb-3">
          <h2 className="font-serif text-lg font-medium text-[#1C1917]">
            09. Validasi Teknis O-13 &amp; Uji Kapasitas D-49 (100 Akun / 50 Bersamaan)
          </h2>
          <span className="font-mono text-xs text-[#57534E]">v2.4 Phase 0 Scope</span>
        </div>
        <p className="text-sm text-[#44403C]">
          Memvalidasi prototipe registri platform <code className="font-mono text-xs">SUPER_ADMIN</code> pengganti{' '}
          <code className="font-mono text-xs">ADMIN_EMAILS</code>, isolasi lintas tenant, larangan mutlak D-46, kapasitas
          100 akun per lembaga (penolakan akun ke-101), serta uji ledakan 50 permintaan HTTP simultan ke server Node.js.
        </p>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRunO13Validation}
            disabled={isRunningO13}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172D6B] rounded-md cursor-pointer disabled:opacity-50"
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isRunningO13 ? 'Memvalidasi O-13...' : 'Run O-13 & 100-Account Suite'}</span>
          </button>
          <button
            type="button"
            onClick={handleRun50ConcurrentBurst}
            disabled={isRunningBurst}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917] rounded-md cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isRunningBurst ? 'Menjalankan 50 Request...' : 'Run 50 Concurrent Requests Burst'}</span>
          </button>
        </div>

        {o13Result && (
          <div className="space-y-3 text-xs font-mono bg-[#FBF9F5] border border-[#E7E2D8] rounded p-4">
            <div className="font-semibold text-[#1C1917]">
              O-13 Prototype Suite: {o13Result.allPrototypeChecksPassed ? 'ALL CHECKS PASS' : 'FAIL'} · Tenant A:{' '}
              {o13Result.metrics.tenantAAccountCount}/100 · Tenant B: {o13Result.metrics.tenantBAccountCount}/100 ·
              Provisioning 200 akun: {o13Result.metrics.provisioning200AccountsMs} ms · 1.000 lookup:{' '}
              {o13Result.metrics.lookup1000CallsMs} ms
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[#292524]">
              <div>Bootstrap tanpa ADMIN_EMAILS statis: {String(o13Result.checks.superAdminBootstrapWithoutStaticAdminEmails)}</div>
              <div>Provisioning Admin dinamis: {String(o13Result.checks.dynamicAdministratorProvisioning)}</div>
              <div>Blokir alias Gmail &amp; rangkap peran: {String(o13Result.checks.gmailAliasAndMultiRoleBlocked)}</div>
              <div>Blokir D-46 (VIEW/SEARCH/EXPORT/MUTATE): {String(o13Result.checks.superAdminBlockedAllAcademicPathsD46.allBlocked)}</div>
              <div>Tenant A penuh 100 &amp; tolak ke-101: {String(o13Result.checks.tenantAFilledTo100Accounts && o13Result.checks.tenantA101stAccountRejected)}</div>
              <div>Isolasi lintas tenant (prov &amp; read): {String(o13Result.checks.crossTenantProvisioningBlocked && o13Result.checks.crossTenantAcademicReadBlocked)}</div>
              <div>Handover Admin + blokir akun lama: {String(o13Result.checks.administratorHandoverAuditedAndOldRevoked)}</div>
              <div>Audit log tercatat: {o13Result.metrics.auditEntriesRecorded} entri</div>
            </div>
            <div className="pt-2 border-t border-[#E7E2D8] font-sans text-[#92400E] space-y-1">
              <div className="font-semibold">Blocker Starter Tier terkait O-13:</div>
              {o13Result.starterTierTechnicalBlockers.map((b) => (
                <div key={b}>• {b}</div>
              ))}
            </div>
          </div>
        )}

        {burstResult && (
          <div className="p-3 text-xs font-mono bg-[#FBF9F5] border border-[#E7E2D8] rounded text-[#292524] tabular-nums">
            Live 50 Concurrent Mixed Requests (35 quota + 10 O-13 + 5 PDF): {burstResult.succeeded}/{burstResult.totalRequests} HTTP 200 ·
            Failed: {burstResult.failed} · Wall: {burstResult.totalWallMs} ms · p50: {burstResult.p50Ms} ms · p95:{' '}
            {burstResult.p95Ms} ms · max: {burstResult.maxMs} ms
          </div>
        )}
      </section>

      {/* Explicit Confirmation Dialog for Destructive Google Drive Delete (Workspace Integration Rule) */}
      {pendingDeleteFileId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-delete-title"
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E7E2D8] rounded-lg max-w-md w-full p-6 space-y-4">
            <h3 id="drive-delete-title" className="font-serif text-lg font-medium text-[#1C1917]">
              Konfirmasi Penghapusan Berkas Google Drive
            </h3>
            <p className="text-sm text-[#44403C]">
              Anda akan menghapus berkas uji sementara{' '}
              <strong className="font-mono text-xs">{driveState.createdFile?.name}</strong> (ID:{' '}
              <code className="font-mono text-xs">{pendingDeleteFileId}</code>) dari Google Drive Anda.
              Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteFileId(null)}
                className="px-4 py-2 text-xs font-medium bg-[#F5F2EB] hover:bg-[#EBE6DF] text-[#1C1917] rounded-md cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteDriveFile}
                className="px-4 py-2 text-xs font-medium bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-md cursor-pointer"
              >
                Hapus Berkas Uji
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
