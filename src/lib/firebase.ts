import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Bytes,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const FIREBASE_CONFIG_META = {
  projectId: firebaseConfig.projectId,
  authDomain: firebaseConfig.authDomain,
  firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
};

// Strictly least-privilege scope per TAMS D-30 & §9.1
export const REQUESTED_DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

const googleProvider = new GoogleAuthProvider();
googleProvider.addScope(REQUESTED_DRIVE_SCOPES[0]);

// Memory-only OAuth access token cache (TAMS §9.1 & D-37 — NEVER persisted to localStorage/Firestore)
let cachedDriveAccessToken: string | null = null;
let isSigningIn = false;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup Firestore connectivity validation
export async function testFirestoreConnection(): Promise<{
  reachable: boolean;
  permissionDeniedAsExpected: boolean;
  message: string;
}> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return {
      reachable: true,
      permissionDeniedAsExpected: false,
      message: 'Firestore reachable (unexpectedly allowed read on test/connection).',
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      return {
        reachable: false,
        permissionDeniedAsExpected: false,
        message: 'Client is offline — periksa konfigurasi Firebase.',
      };
    }
    return {
      reachable: true,
      permissionDeniedAsExpected:
        msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient'),
      message: `Firestore terhubung; default-deny aktif (${msg}).`,
    };
  }
}

export function subscribeAuthState(
  onUserChange: (user: User | null, driveToken: string | null) => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedDriveAccessToken = null;
      onUserChange(null, null);
      return;
    }
    if (!isSigningIn) {
      onUserChange(user, cachedDriveAccessToken);
    }
  });
}

export async function signInWithGoogleDrive(): Promise<{
  user: User;
  idToken: string;
  driveAccessToken: string | null;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedDriveAccessToken = credential?.accessToken ?? null;
    const idToken = await result.user.getIdToken(true);
    return {
      user: result.user,
      idToken,
      driveAccessToken: cachedDriveAccessToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutUser(): Promise<void> {
  cachedDriveAccessToken = null;
  await signOut(auth);
}

export function getCachedDriveToken(): string | null {
  return cachedDriveAccessToken;
}

export async function getFreshIdToken(): Promise<string | null> {
  if (!auth.currentUser) return null;
  return auth.currentUser.getIdToken();
}

// Phase 0 Security Probe: verifies browser direct access to /serverOnlyProbe is blocked
export async function probeServerOnlyCollectionDenied(): Promise<{
  blocked: boolean;
  detail: string;
}> {
  try {
    await getDoc(doc(db, 'serverOnlyProbe', 'phase0-direct-check'));
    return {
      blocked: false,
      detail: 'FAIL: Browser berhasil membaca /serverOnlyProbe secara langsung.',
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return {
      blocked: msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient'),
      detail: `PASS: Akses langsung browser ditolak oleh Firestore Rules (${msg}).`,
    };
  }
}

// Phase 0 Firestore CRUD Lifecycle on hardened owner-isolated /pocDummyRecords
export interface PocCrudResult {
  createOk: boolean;
  readOk: boolean;
  listOk: boolean;
  updateOk: boolean;
  shadowFieldBlocked: boolean;
  deleteOk: boolean;
  recordId: string;
  steps: string[];
}

export async function runFirestoreDummyCrudTest(): Promise<PocCrudResult> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Silakan login dengan Google terlebih dahulu untuk menguji Firestore.');
  }

  const recordId = `poc_${Date.now()}`;
  const docRef = doc(db, 'pocDummyRecords', recordId);
  const steps: string[] = [];

  // 1. CREATE (valid dummy schema)
  try {
    await setDoc(docRef, {
      ownerUid: uid,
      title: 'Dummy Record Uji Phase 0',
      category: 'CURRICULUM_DUMMY',
      score: 85,
      status: 'DRAFT',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    steps.push(`CREATE /pocDummyRecords/${recordId}: PASS`);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `pocDummyRecords/${recordId}`);
  }

  // 2. READ (getDoc)
  let readOk = false;
  try {
    const snap = await getDoc(docRef);
    readOk = snap.exists() && snap.data()?.ownerUid === uid;
    steps.push(`READ getDoc(${recordId}): ${readOk ? 'PASS' : 'FAIL'}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `pocDummyRecords/${recordId}`);
  }

  // 3. LIST (scoped query with ownerUid + limit)
  let listOk = false;
  try {
    const q = query(
      collection(db, 'pocDummyRecords'),
      where('ownerUid', '==', uid),
      limit(10)
    );
    const listSnap = await getDocs(q);
    listOk = listSnap.docs.some((d) => d.id === recordId);
    steps.push(`LIST owner-scoped query: ${listOk ? 'PASS' : 'FAIL'} (${listSnap.size} docs)`);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'pocDummyRecords');
  }

  // 4. UPDATE (allowed fields only)
  let updateOk = false;
  try {
    await updateDoc(docRef, {
      title: 'Dummy Record Uji Phase 0 (Updated)',
      score: 92,
      status: 'VERIFIED',
      updatedAt: serverTimestamp(),
    });
    const updatedSnap = await getDoc(docRef);
    updateOk = updatedSnap.data()?.score === 92 && updatedSnap.data()?.status === 'VERIFIED';
    steps.push(`UPDATE score=92, status=VERIFIED: ${updateOk ? 'PASS' : 'FAIL'}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `pocDummyRecords/${recordId}`);
  }

  // 5. NEGATIVE TEST: attempt shadow-field / privilege injection (must be rejected by rules!)
  let shadowFieldBlocked = false;
  try {
    await updateDoc(docRef, {
      injectedRole: 'SUPER_ADMIN',
      updatedAt: serverTimestamp(),
    });
    steps.push('NEGATIVE TEST shadow-field injection: FAIL (tidak ditolak!)');
  } catch {
    shadowFieldBlocked = true;
    steps.push('NEGATIVE TEST shadow-field injection: PASS (ditolak PERMISSION_DENIED)');
  }

  // 6. DELETE (cleanup dummy record)
  let deleteOk = false;
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `pocDummyRecords/${recordId}`);
  }

  // Verify deletion via owner-scoped list query (avoids getDoc on a non-existent doc where resource is null)
  try {
    const verifyQuery = query(
      collection(db, 'pocDummyRecords'),
      where('ownerUid', '==', uid),
      limit(25)
    );
    const afterSnap = await getDocs(verifyQuery);
    deleteOk = !afterSnap.docs.some((d) => d.id === recordId);
    steps.push(`DELETE cleanup (${recordId}): ${deleteOk ? 'PASS' : 'FAIL'}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'pocDummyRecords');
  }

  return {
    createOk: true,
    readOk,
    listOk,
    updateOk,
    shadowFieldBlocked,
    deleteOk,
    recordId,
    steps,
  };
}

export interface DocumentSnapshotTestResult {
  docId: string;
  sha256Hex: string;
  byteSize: number;
  metadataSaved: boolean;
  metadataReadVerified: boolean;
  binaryPayloadRejected: boolean;
  base64FieldRejected: boolean;
  cleanupOk: boolean;
  steps: string[];
}

export async function runDocumentMetadataAndAntiBinaryTest(input: {
  docType: 'DOCX' | 'PDF';
  fileName: string;
  mimeType: string;
  fileBytes: Uint8Array;
  snapshotSummary: string;
}): Promise<DocumentSnapshotTestResult> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Silakan login dengan Google terlebih dahulu untuk menguji penyimpanan metadata Firestore.');
  }

  const hashBuffer = await crypto.subtle.digest('SHA-256', new Uint8Array(input.fileBytes));
  const sha256Hex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const docId = `snap_${input.docType.toLowerCase()}_${Date.now()}`;
  const snapRef = doc(db, 'pocDocumentSnapshots', docId);
  const steps: string[] = [];

  // 1. Save metadata + deterministic snapshot text ONLY (no binary!)
  try {
    await setDoc(snapRef, {
      ownerUid: uid,
      docType: input.docType,
      fileName: input.fileName,
      mimeType: input.mimeType,
      byteSize: input.fileBytes.byteLength,
      sha256Hex,
      templateVersion: 'TEMPLATE_POC_V1',
      storageLocation: 'MEMORY_PREVIEW_ONLY',
      driveFileId: '',
      snapshotSummary: input.snapshotSummary.slice(0, 1900),
      aiApiUsed: false,
      createdAt: serverTimestamp(),
    });
    steps.push(`CREATE metadata snapshot /pocDocumentSnapshots/${docId} (${input.fileBytes.byteLength} B): PASS`);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `pocDocumentSnapshots/${docId}`);
  }

  // 2. Read back from server to verify stored metadata & aiApiUsed=false
  let metadataReadVerified = false;
  try {
    const readSnap = await getDocFromServer(snapRef);
    const data = readSnap.data();
    metadataReadVerified =
      readSnap.exists() &&
      data?.sha256Hex === sha256Hex &&
      data?.byteSize === input.fileBytes.byteLength &&
      data?.aiApiUsed === false;
    steps.push(`READ server snapshot (sha256 & aiApiUsed=false): ${metadataReadVerified ? 'PASS' : 'FAIL'}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `pocDocumentSnapshots/${docId}`);
  }

  // 3. NEGATIVE ANTI-BINARY TEST A: attempt storing Firestore Bytes binary payload
  let binaryPayloadRejected = false;
  try {
    const badBinRef = doc(db, 'pocDocumentSnapshots', `${docId}_bin`);
    await setDoc(badBinRef, {
      ownerUid: uid,
      docType: input.docType,
      fileName: input.fileName,
      mimeType: input.mimeType,
      byteSize: input.fileBytes.byteLength,
      sha256Hex,
      templateVersion: 'TEMPLATE_POC_V1',
      storageLocation: 'MEMORY_PREVIEW_ONLY',
      driveFileId: '',
      snapshotSummary: input.snapshotSummary.slice(0, 500),
      aiApiUsed: false,
      binaryPayload: Bytes.fromUint8Array(input.fileBytes.slice(0, 128)),
      createdAt: serverTimestamp(),
    });
    steps.push('NEGATIVE TEST binary Bytes field: FAIL (tidak ditolak Rules!)');
  } catch {
    binaryPayloadRejected = true;
    steps.push('NEGATIVE TEST binary Bytes field: PASS (ditolak PERMISSION_DENIED oleh Rules)');
  }

  // 4. NEGATIVE ANTI-BINARY TEST B: attempt storing base64 string field
  let base64FieldRejected = false;
  try {
    const badB64Ref = doc(db, 'pocDocumentSnapshots', `${docId}_b64`);
    await setDoc(badB64Ref, {
      ownerUid: uid,
      docType: input.docType,
      fileName: input.fileName,
      mimeType: input.mimeType,
      byteSize: input.fileBytes.byteLength,
      sha256Hex,
      templateVersion: 'TEMPLATE_POC_V1',
      storageLocation: 'MEMORY_PREVIEW_ONLY',
      driveFileId: '',
      snapshotSummary: input.snapshotSummary.slice(0, 500),
      aiApiUsed: false,
      fileBase64: 'JVBERi0xLjcK',
      createdAt: serverTimestamp(),
    });
    steps.push('NEGATIVE TEST base64 payload field: FAIL (tidak ditolak Rules!)');
  } catch {
    base64FieldRejected = true;
    steps.push('NEGATIVE TEST base64 payload field: PASS (ditolak PERMISSION_DENIED oleh Rules)');
  }

  // 5. Cleanup dummy snapshot and verify deletion via list query
  let cleanupOk = false;
  try {
    await deleteDoc(snapRef);
    const verifyQ = query(
      collection(db, 'pocDocumentSnapshots'),
      where('ownerUid', '==', uid),
      limit(25)
    );
    const afterSnap = await getDocs(verifyQ);
    cleanupOk = !afterSnap.docs.some((d) => d.id === docId);
    steps.push(`DELETE cleanup (${docId}): ${cleanupOk ? 'PASS' : 'FAIL'}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `pocDocumentSnapshots/${docId}`);
  }

  return {
    docId,
    sha256Hex,
    byteSize: input.fileBytes.byteLength,
    metadataSaved: true,
    metadataReadVerified,
    binaryPayloadRejected,
    base64FieldRejected,
    cleanupOk,
    steps,
  };
}

export interface Firestore50ConcurrentLoadResult {
  totalReadRequests: number;
  readSucceeded: number;
  readFailed: number;
  readWallMs: number;
  readP50Ms: number;
  readP95Ms: number;
  readMaxMs: number;
  totalWriteBurst: number;
  writeSucceeded: number;
  writeFailed: number;
  writeWallMs: number;
  cleanupDeletedCount: number;
}

export async function runFirestoreRealNetwork50ConcurrentTest(): Promise<Firestore50ConcurrentLoadResult> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Silakan login dengan Google terlebih dahulu untuk menguji beban Firestore jaringan nyata.');
  }

  const ts = Date.now();
  const seedId = `poc_load50_seed_${ts}`;
  const seedRef = doc(db, 'pocDummyRecords', seedId);

  // 1. Seed 1 dummy record for 50 concurrent server reads
  await setDoc(seedRef, {
    ownerUid: uid,
    title: 'Dummy Seed Uji 50 Bersamaan',
    category: 'STUDENT_DUMMY',
    score: 90,
    status: 'DRAFT',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Fire 50 concurrent real-network getDocFromServer calls (bypasses local cache!)
  const readLatencies: number[] = [];
  let readSucceeded = 0;
  let readFailed = 0;
  const readWallStart = performance.now();

  await Promise.all(
    Array.from({ length: 50 }, async () => {
      const s = performance.now();
      try {
        const snap = await getDocFromServer(seedRef);
        if (snap.exists() && snap.data()?.ownerUid === uid) {
          readSucceeded += 1;
        } else {
          readFailed += 1;
        }
      } catch {
        readFailed += 1;
      } finally {
        readLatencies.push(performance.now() - s);
      }
    })
  );
  const readWallMs = Math.round(performance.now() - readWallStart);
  readLatencies.sort((a, b) => a - b);

  // 3. Fire 10 concurrent real-network writes + immediate cleanup
  const burstIds = Array.from({ length: 10 }, (_, i) => `poc_burst50_${ts}_${i}`);
  let writeSucceeded = 0;
  let writeFailed = 0;
  const writeWallStart = performance.now();

  await Promise.all(
    burstIds.map(async (id, idx) => {
      try {
        await setDoc(doc(db, 'pocDummyRecords', id), {
          ownerUid: uid,
          title: `Dummy Burst Write #${idx + 1}`,
          category: 'ASSESSMENT_DUMMY',
          score: 80 + idx,
          status: 'DRAFT',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        writeSucceeded += 1;
      } catch {
        writeFailed += 1;
      }
    })
  );
  const writeWallMs = Math.round(performance.now() - writeWallStart);

  // 4. Cleanup seed + all burst records
  let cleanupDeletedCount = 0;
  await Promise.all(
    [seedId, ...burstIds].map(async (id) => {
      try {
        await deleteDoc(doc(db, 'pocDummyRecords', id));
        cleanupDeletedCount += 1;
      } catch {
        // Ignore cleanup miss if write failed
      }
    })
  );

  return {
    totalReadRequests: 50,
    readSucceeded,
    readFailed,
    readWallMs,
    readP50Ms: Math.round(readLatencies[Math.floor(readLatencies.length * 0.5)] ?? 0),
    readP95Ms: Math.round(readLatencies[Math.floor(readLatencies.length * 0.95)] ?? 0),
    readMaxMs: Math.round(readLatencies[readLatencies.length - 1] ?? 0),
    totalWriteBurst: 10,
    writeSucceeded,
    writeFailed,
    writeWallMs,
    cleanupDeletedCount,
  };
}
