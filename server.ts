import express from 'express';
import http from 'node:http';
import multer from 'multer';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  evaluateRbacAccess,
  requireActiveAccount,
  requireRoles,
  requireVerifiedAuth,
  validateAssignmentForLevel,
  type AssignmentType,
  type AuthenticatedRequest,
  type InstitutionLevel,
  type TamsRole,
} from './server/auth';
import {
  generateStudentTemplateXlsx,
  validateUploadedXlsxBuffer,
} from './server/xlsxService';
import {
  generateDummyDocxBuffer,
  generateDummyPdfBuffer,
  parseDocumentInput,
} from './server/documentService';
import { runQuotaSimulation } from './server/quotaSimulator';
import { runO13AndCapacityVerificationSuite } from './server/o13Prototype';
import {
  handleDriveCreateAndRead,
  handleDriveDeleteFile,
  handleVerifyDriveScope,
} from './server/driveProxy';

const PORT = 3000;
const HOST = '0.0.0.0';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max in-memory upload
    files: 1,
  },
});

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // 1. Public Health & Environment Metadata (no secrets exposed)
  app.get('/api/poc/health', (_req, res) => {
    res.json({
      status: 'ok',
      phase: 'Phase 0 — Feasibility & PoC (Baseline Target v2.4: D-49 + O-13)',
      runtime: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        mode: process.env.NODE_ENV === 'production' ? 'production' : 'development',
        aiRuntimeDependencies: false,
      },
      firebase: {
        projectId: FIREBASE_PROJECT_ID,
        firestoreDatabaseId: FIRESTORE_DATABASE_ID,
        starterTierServerAdminSdkBlocked: true,
      },
    });
  });

  // 2. Authentication Verification Endpoint (requires valid Firebase ID Token verified via JWKS)
  app.get('/api/poc/auth/me', requireVerifiedAuth, (req: AuthenticatedRequest, res) => {
    res.json({
      authenticated: true,
      verificationMethod: 'JWT RS256 via Google Public JWKS (Zero IAM)',
      user: req.verifiedUser,
    });
  });

  // 3. Backend Security & RBAC Endpoints
  // 3a. Academic data probe: requires ACTIVE institutional role (blocks SUPER_ADMIN per D-46)
  app.get(
    '/api/poc/academic/students',
    requireVerifiedAuth,
    requireActiveAccount,
    requireRoles(['ADMINISTRATOR', 'KEPALA_SEKOLAH', 'GURU']),
    (req: AuthenticatedRequest, res) => {
      res.json({
        accessGranted: true,
        actorRole: req.verifiedUser?.role,
        note: 'Data dummy Phase 0 (bukan data siswa nyata).',
        dummyStudents: [
          { student_id: 'stu_dummy_01', nama_lengkap: 'Siswa Dummy Satu', status: 'AKTIF' },
          { student_id: 'stu_dummy_02', nama_lengkap: 'Siswa Dummy Dua', status: 'AKTIF' },
        ],
      });
    }
  );

  // 3b. Deterministic RBAC & PAUD Assignment Rule Evaluator (requires verified Firebase Auth)
  app.post('/api/poc/security/evaluate-rules', requireVerifiedAuth, (req: AuthenticatedRequest, res) => {
    const body = req.body as {
      role?: TamsRole;
      resource?: 'ACADEMIC_STUDENT_DATA' | 'PLATFORM_PROVISIONING' | 'INSTITUTION_BACKUP' | 'APPROVE_GRADUATION';
      level?: InstitutionLevel;
      assignmentType?: AssignmentType;
    };

    const validRoles: TamsRole[] = ['SUPER_ADMIN', 'ADMINISTRATOR', 'KEPALA_SEKOLAH', 'GURU'];
    const validResources = [
      'ACADEMIC_STUDENT_DATA',
      'PLATFORM_PROVISIONING',
      'INSTITUTION_BACKUP',
      'APPROVE_GRADUATION',
    ] as const;
    const validLevels: InstitutionLevel[] = ['PAUD', 'SD', 'SMP', 'SMA'];
    const validAssignments: AssignmentType[] = ['KELAS', 'MAPEL', 'WALI'];

    const role = validRoles.includes(body.role as TamsRole) ? (body.role as TamsRole) : 'SUPER_ADMIN';
    const resource = validResources.includes(body.resource as (typeof validResources)[number])
      ? (body.resource as (typeof validResources)[number])
      : 'ACADEMIC_STUDENT_DATA';
    const level = validLevels.includes(body.level as InstitutionLevel)
      ? (body.level as InstitutionLevel)
      : 'PAUD';
    const assignmentType = validAssignments.includes(body.assignmentType as AssignmentType)
      ? (body.assignmentType as AssignmentType)
      : 'MAPEL';

    const rbacResult = evaluateRbacAccess(role, resource);
    const assignmentResult = validateAssignmentForLevel(level, assignmentType);

    res.json({
      evaluatedByServer: true,
      authenticatedCaller: req.verifiedUser?.email,
      rbacCheck: { role, resource, ...rbacResult },
      paudAssignmentCheck: { level, assignmentType, ...assignmentResult },
    });
  });

  // 4. Google Drive API (drive.file scope only, memory-only token)
  app.post('/api/poc/drive/verify-scope', requireVerifiedAuth, handleVerifyDriveScope);
  app.post('/api/poc/drive/create-and-read', requireVerifiedAuth, handleDriveCreateAndRead);
  app.delete('/api/poc/drive/file/:fileId', requireVerifiedAuth, handleDriveDeleteFile);

  // 5. XLSX Template Export & In-Memory Validation Import
  app.get('/api/poc/xlsx/template', async (req, res) => {
    try {
      const includeDummy = req.query.dummy !== 'false';
      const buffer = await generateStudentTemplateXlsx(includeDummy);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="TAMS_STUDENT_IMPORT_V1_DUMMY.xlsx"'
      );
      res.send(buffer);
    } catch {
      res.status(500).json({ error: 'Gagal membuat template XLSX di memori.' });
    }
  });

  app.post('/api/poc/xlsx/validate', upload.single('file'), async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'File XLSX wajib diunggah pada field "file".' });
      return;
    }
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (ext !== '.xlsx') {
      res.status(400).json({ error: 'Hanya file dengan ekstensi .xlsx yang diizinkan.' });
      return;
    }

    try {
      const report = await validateUploadedXlsxBuffer(req.file.buffer);
      res.json({
        processedInMemory: true,
        fileName: req.file.originalname,
        fileSizeBytes: req.file.size,
        report,
      });
    } catch {
      res.status(400).json({ error: 'Gagal membaca arsip XLSX. Pastikan berkas tidak rusak.' });
    }
  });

  // 6. Document Generation (DOCX & PDF — Zero AI API, Server In-Memory)
  app.post('/api/poc/documents/docx', async (req, res) => {
    try {
      const input = parseDocumentInput(req.body as Record<string, unknown>);
      const buffer = await generateDummyDocxBuffer(input);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="TAMS_Phase0_PoC_Dummy.docx"');
      res.send(buffer);
    } catch {
      res.status(500).json({ error: 'Gagal menghasilkan dokumen DOCX.' });
    }
  });

  app.post('/api/poc/documents/pdf', async (req, res) => {
    try {
      const input = parseDocumentInput(req.body as Record<string, unknown>);
      const buffer = await generateDummyPdfBuffer(input);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="TAMS_Phase0_PoC_Dummy.pdf"');
      res.send(buffer);
    } catch {
      res.status(500).json({ error: 'Gagal menghasilkan dokumen PDF.' });
    }
  });

  // 7. Starter Tier Quota Simulator (v2.4 / D-49: up to 100 accounts & 50 concurrent users)
  app.post('/api/poc/quota/simulate', (req, res) => {
    const result = runQuotaSimulation(req.body as Record<string, unknown>);
    res.json(result);
  });

  // 8. O-13 Technical Validation & D-49 100-Account Capacity Suite (in-memory dummy prototype)
  app.post('/api/poc/o13/validate', (_req, res) => {
    const report = runO13AndCapacityVerificationSuite();
    res.json(report);
  });

  // Multer / Express error handler
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: `Kesalahan unggah berkas: ${err.message}` });
      return;
    }
    if (err instanceof Error) {
      res.status(500).json({ error: 'Terjadi kesalahan internal server.' });
      return;
    }
    next();
  });

  // Mount Vite middleware in development, static dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`[TAMS Phase 0] Server listening on http://${HOST}:${PORT}`);
  });
}

startServer();
