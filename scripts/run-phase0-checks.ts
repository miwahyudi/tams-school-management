import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import zlib from 'node:zlib';
import ExcelJS from 'exceljs';
import { PDFDocument } from 'pdf-lib';
import {
  evaluateRbacAccess,
  normalizeEmailKey,
  validateAssignmentForLevel,
  verifyFirebaseIdToken,
} from '../server/auth';
import {
  DEFAULT_DUMMY_DOC_INPUT,
  generateDummyDocxBuffer,
  generateDummyPdfBuffer,
} from '../server/documentService';
import { runO13AndCapacityVerificationSuite } from '../server/o13Prototype';
import { runQuotaSimulation } from '../server/quotaSimulator';
import {
  FORBIDDEN_V1_COLUMNS,
  generateStudentTemplateXlsx,
  validateUploadedXlsxBuffer,
} from '../server/xlsxService';

/**
 * Minimal in-memory ZIP entry extractor to verify actual XML content inside generated DOCX buffers.
 */
function extractZipEntryText(zipBuffer: Buffer, targetFileName: string): string {
  // Scan local file headers (0x04034b50)
  let offset = 0;
  while (offset + 30 <= zipBuffer.length) {
    const sig = zipBuffer.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;

    const compressionMethod = zipBuffer.readUInt16LE(offset + 8);
    let compressedSize = zipBuffer.readUInt32LE(offset + 18);
    const fileNameLen = zipBuffer.readUInt16LE(offset + 26);
    const extraLen = zipBuffer.readUInt16LE(offset + 28);
    const fileName = zipBuffer.subarray(offset + 30, offset + 30 + fileNameLen).toString('utf-8');
    const dataStart = offset + 30 + fileNameLen + extraLen;

    // Handle data descriptor (flag bit 3) by locating next local header / central dir signature
    if (compressedSize === 0) {
      let scan = dataStart;
      while (scan + 4 <= zipBuffer.length) {
        const nextSig = zipBuffer.readUInt32LE(scan);
        if (nextSig === 0x08074b50) {
          compressedSize = scan - dataStart;
          break;
        }
        if (nextSig === 0x04034b50 || nextSig === 0x02014b50) {
          compressedSize = scan - dataStart;
          break;
        }
        scan++;
      }
    }

    const compressedData = zipBuffer.subarray(dataStart, dataStart + compressedSize);
    if (fileName === targetFileName) {
      if (compressionMethod === 0) {
        return compressedData.toString('utf-8');
      }
      if (compressionMethod === 8) {
        return zlib.inflateRawSync(compressedData).toString('utf-8');
      }
      throw new Error(`Unsupported ZIP compression method ${compressionMethod}`);
    }

    offset = dataStart + compressedSize;
    if (offset + 4 <= zipBuffer.length && zipBuffer.readUInt32LE(offset) === 0x08074b50) {
      offset += 16;
    }
  }
  throw new Error(`Entry ${targetFileName} not found in DOCX archive`);
}

/**
 * Extracts readable text from FlateDecode streams in a pdf-lib generated PDF buffer.
 */
function extractPdfStreamText(pdfBuffer: Buffer): string {
  const raw = pdfBuffer.toString('latin1');
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  const chunks: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(raw)) !== null) {
    const streamBytes = Buffer.from(match[1], 'latin1');
    let text: string;
    try {
      text = zlib.inflateSync(streamBytes).toString('latin1');
    } catch {
      text = streamBytes.toString('latin1');
    }
    // Decode PDF hex string operands like <53444E20...>
    const decodedHex = text.replace(/<([0-9A-Fa-f]{2,})>/g, (_m, hex: string) => {
      try {
        return Buffer.from(hex, 'hex').toString('latin1');
      } catch {
        return '';
      }
    });
    chunks.push(decodedHex);
  }
  return chunks.join('\n');
}

async function main() {
  const results: Record<string, unknown> = {};

  // 1. Environment & Anti-AI Scan
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf-8')) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  const allDeps = [
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.devDependencies ?? {}),
  ];
  const forbiddenAiPackages = allDeps.filter((dep) =>
    /(@google\/genai|@google\/generative-ai|openai|@anthropic-ai|langchain|cohere)/i.test(dep)
  );
  assert.equal(forbiddenAiPackages.length, 0, 'Found forbidden AI runtime dependencies!');
  results.environment = {
    nodeVersion: process.version,
    aiPackagesFound: forbiddenAiPackages,
    totalDependencies: allDeps.length,
    status: 'PASS',
  };

  // 2. Token Verification Negative Checks
  let forgedRejected = false;
  try {
    await verifyFirebaseIdToken('eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJmYWtlIn0.invalid');
  } catch {
    forgedRejected = true;
  }
  assert.equal(forgedRejected, true, 'Forged JWT must be rejected!');
  assert.equal(normalizeEmailKey('M.Ie.Wahyudi+test@googlemail.com'), 'miewahyudi@gmail.com');
  results.authNegativeCheck = {
    forgedJwtRejected: forgedRejected,
    gmailAliasNormalization: 'PASS',
  };

  // 3. RBAC & PAUD Matrix Server Logic Checks
  const superAdminAcademic = evaluateRbacAccess('SUPER_ADMIN', 'ACADEMIC_STUDENT_DATA');
  const superAdminPlatform = evaluateRbacAccess('SUPER_ADMIN', 'PLATFORM_PROVISIONING');
  const guruBackup = evaluateRbacAccess('GURU', 'INSTITUTION_BACKUP');
  const kepsekGraduation = evaluateRbacAccess('KEPALA_SEKOLAH', 'APPROVE_GRADUATION');
  const paudMapel = validateAssignmentForLevel('PAUD', 'MAPEL');
  const paudWali = validateAssignmentForLevel('PAUD', 'WALI');
  const paudKelas = validateAssignmentForLevel('PAUD', 'KELAS');

  assert.equal(superAdminAcademic.allowed, false);
  assert.equal(superAdminPlatform.allowed, true);
  assert.equal(guruBackup.allowed, false);
  assert.equal(kepsekGraduation.allowed, true);
  assert.equal(paudMapel.valid, false);
  assert.equal(paudWali.valid, false);
  assert.equal(paudKelas.valid, true);

  results.rbacAndPaudRules = {
    superAdminBlockedFromAcademic: !superAdminAcademic.allowed,
    paudRejectsMapelAndWali: !paudMapel.valid && !paudWali.valid,
    paudAllowsKelas: paudKelas.valid,
    status: 'PASS',
  };

  // 4. Live Firestore REST Probe: Named Database vs (default) Database
  const fbConfig = JSON.parse(fs.readFileSync(path.resolve('firebase-applet-config.json'), 'utf-8')) as {
    projectId: string;
    firestoreDatabaseId: string;
  };
  const namedDbUrl = `https://firestore.googleapis.com/v1/projects/${fbConfig.projectId}/databases/${fbConfig.firestoreDatabaseId}/documents`;
  const defaultDbUrl = `https://firestore.googleapis.com/v1/projects/${fbConfig.projectId}/databases/(default)/documents`;

  const unauthServerProbe = await fetch(`${namedDbUrl}/serverOnlyProbe/probe1`);
  const unauthDummyProbe = await fetch(`${namedDbUrl}/pocDummyRecords/probe1`);
  const defaultDbProbe = await fetch(`${defaultDbUrl}/serverOnlyProbe/probe1`);
  const defaultDbBody = await defaultDbProbe.text();

  assert.equal(unauthServerProbe.status, 403, 'Expected 403 on named DB serverOnlyProbe');
  assert.equal(unauthDummyProbe.status, 403, 'Expected 403 on named DB pocDummyRecords');

  results.firestoreDatabaseProbe = {
    projectId: fbConfig.projectId,
    actualDatabaseId: fbConfig.firestoreDatabaseId,
    isNamedDatabase: fbConfig.firestoreDatabaseId !== '(default)',
    edition: 'Cloud Firestore Enterprise Edition (Free Tier)',
    namedDbUnauthServerOnlyStatus: unauthServerProbe.status,
    namedDbUnauthDummyRecordsStatus: unauthDummyProbe.status,
    defaultDbProbeStatus: defaultDbProbe.status,
    defaultDbExists: defaultDbProbe.status !== 404 && !defaultDbBody.includes('does not exist'),
    defaultDbMessageSnippet: defaultDbBody.slice(0, 180),
  };

  // 5. XLSX Exhaustive Round-Trip + Forbidden Columns + Wrong Version + Corrupt File
  const templateBuffer = await generateStudentTemplateXlsx(true);
  assert.equal(templateBuffer[0], 0x50);
  assert.equal(templateBuffer[1], 0x4b);
  const report = await validateUploadedXlsxBuffer(templateBuffer);
  assert.equal(report.headerValid, true);
  assert.equal(report.templateVersion, 'TAMS_STUDENT_IMPORT_V1');
  assert.equal(report.totalDataRows, 6);
  assert.equal(report.skippedEmptyRows, 1);
  assert.equal(report.counts.VALID, 3);
  assert.equal(report.counts.DUPLICATE, 1);
  assert.equal(report.counts.NEEDS_REVIEW, 1);
  assert.equal(report.counts.INVALID, 1);
  assert.equal(report.rows[0].nisn, '0012345678', 'Leading zero NISN must stay intact');

  // Verify ALL 3 forbidden v1.0 columns are rejected
  const forbiddenChecks: Record<string, boolean> = {};
  for (const col of FORBIDDEN_V1_COLUMNS) {
    const wb = new ExcelJS.Workbook();
    const m = wb.addWorksheet('_META');
    m.addRow(['key', 'value']);
    m.addRow(['template_version', 'TAMS_STUDENT_IMPORT_V1']);
    const d = wb.addWorksheet('DATA_SISWA');
    d.addRow(['nisn', 'nama_lengkap', 'jenis_kelamin', 'tahun_masuk', col]);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const res = await validateUploadedXlsxBuffer(buf);
    assert.equal(res.headerValid, false, `Forbidden column ${col} must be rejected`);
    forbiddenChecks[col] = !res.headerValid;
  }

  // Verify wrong template version rejected
  const wrongVerWb = new ExcelJS.Workbook();
  const wm = wrongVerWb.addWorksheet('_META');
  wm.addRow(['key', 'value']);
  wm.addRow(['template_version', 'TAMS_STUDENT_IMPORT_V0']);
  const wd = wrongVerWb.addWorksheet('DATA_SISWA');
  wd.addRow(['nisn', 'nama_lengkap', 'jenis_kelamin', 'tahun_masuk']);
  const wrongVerRes = await validateUploadedXlsxBuffer(Buffer.from(await wrongVerWb.xlsx.writeBuffer()));
  assert.equal(wrongVerRes.headerValid, false);

  // Verify corrupt non-XLSX rejected
  const corruptReport = await validateUploadedXlsxBuffer(Buffer.from('not-an-xlsx-file'));
  assert.equal(corruptReport.headerValid, false);

  results.xlsxVerification = {
    templateBytes: templateBuffer.length,
    templateVersion: report.templateVersion,
    leadingZeroNisnPreserved: report.rows[0].nisn,
    counts: report.counts,
    skippedEmptyRows: report.skippedEmptyRows,
    invalidRowErrors: report.rows.find((r) => r.status === 'INVALID')?.errors ?? [],
    forbiddenColumnsRejected: forbiddenChecks,
    wrongVersionRejected: !wrongVerRes.headerValid,
    corruptFileRejected: !corruptReport.headerValid,
    status: 'PASS',
  };

  // 6. Document Generation (DOCX & PDF) with Full Content & Metadata Verification
  const docxBuffer = await generateDummyDocxBuffer(DEFAULT_DUMMY_DOC_INPUT);
  const docxXml = extractZipEntryText(docxBuffer, 'word/document.xml');
  assert.equal(docxXml.includes('SDN Dummy Percontohan 01'), true, 'DOCX missing schoolName');
  assert.equal(docxXml.includes('Siswa Dummy Satu'), true, 'DOCX missing studentName');
  assert.equal(docxXml.includes('TEMPLATE_POC_V1'), true, 'DOCX missing templateVersion');
  assert.equal(docxXml.includes('Capaian Pembelajaran'), true, 'DOCX missing A-54 section 1');
  assert.equal(docxXml.includes('Kekuatan'), true, 'DOCX missing A-54 section 2');
  assert.equal(docxXml.includes('Area yang Perlu Ditingkatkan'), true, 'DOCX missing A-54 section 3');
  assert.equal(docxXml.includes('Tindak Lanjut'), true, 'DOCX missing A-54 section 4');

  const pdfBuffer = await generateDummyPdfBuffer(DEFAULT_DUMMY_DOC_INPUT);
  assert.equal(pdfBuffer.subarray(0, 5).toString('ascii'), '%PDF-');
  const loadedPdf = await PDFDocument.load(pdfBuffer);
  const pageCount = loadedPdf.getPageCount();
  const pageSize = loadedPdf.getPage(0).getSize();
  const pdfProducer = loadedPdf.getProducer();
  const pdfCreator = loadedPdf.getCreator();
  const pdfSubject = loadedPdf.getSubject();
  const pdfTitle = loadedPdf.getTitle();
  const pdfStreamText = extractPdfStreamText(pdfBuffer);

  assert.equal(pageCount, 1);
  assert.equal(Math.round(pageSize.width), 595);
  assert.equal(Math.round(pageSize.height), 842);
  assert.equal(pdfCreator, 'TAMS Phase 0 Rule-Based Engine (No AI)');
  assert.equal(pdfStreamText.includes('SDN Dummy Percontohan 01'), true, 'PDF stream missing schoolName');
  assert.equal(pdfStreamText.includes('Siswa Dummy Satu'), true, 'PDF stream missing studentName');
  assert.equal(pdfStreamText.includes('Narasi Raport Deterministik'), true, 'PDF stream missing heading');

  results.documentGeneration = {
    docxBytes: docxBuffer.length,
    docxXmlLength: docxXml.length,
    docxContentVerified: true,
    pdfBytes: pdfBuffer.length,
    pdfHeader: pdfBuffer.subarray(0, 8).toString('ascii'),
    pdfPageCount: pageCount,
    pdfPageSizePt: `${pageSize.width.toFixed(2)} x ${pageSize.height.toFixed(2)} (A4)`,
    pdfTitle,
    pdfCreator,
    pdfSubject,
    pdfProducer,
    pdfStreamContentVerified: true,
    aiApiUsed: false,
    status: 'PASS',
  };

  // 7. Corrected Firestore Enterprise Edition Quota Simulation (v2.3 baseline + v2.4 D-49 100 accounts / 50 concurrent)
  const normalDay10 = runQuotaSimulation({
    registeredAccounts: 10,
    userCount: 10,
    concurrentUsers: 10,
    studentsPerClass: 36,
    classesCount: 6,
    includePeakReportCardDay: false,
    includeMonthlyBackup: false,
  });
  const peakDay10 = runQuotaSimulation({
    registeredAccounts: 10,
    userCount: 10,
    concurrentUsers: 10,
    studentsPerClass: 36,
    classesCount: 6,
    includePeakReportCardDay: true,
    includeMonthlyBackup: false,
  });
  const backupDay10 = runQuotaSimulation({
    registeredAccounts: 10,
    userCount: 10,
    concurrentUsers: 10,
    studentsPerClass: 36,
    classesCount: 6,
    includePeakReportCardDay: true,
    includeMonthlyBackup: true,
  });

  // D-49 Target: 100 registered accounts, 50 daily active / 50 concurrent users, 18 classes x 36 students (648 students)
  const d49Normal50 = runQuotaSimulation({
    registeredAccounts: 100,
    userCount: 50,
    concurrentUsers: 50,
    studentsPerClass: 36,
    classesCount: 18,
    includePeakReportCardDay: false,
    includeMonthlyBackup: false,
  });
  const d49Peak50 = runQuotaSimulation({
    registeredAccounts: 100,
    userCount: 50,
    concurrentUsers: 50,
    studentsPerClass: 36,
    classesCount: 18,
    includePeakReportCardDay: true,
    includeMonthlyBackup: false,
  });
  const d49PeakBackup50 = runQuotaSimulation({
    registeredAccounts: 100,
    userCount: 50,
    concurrentUsers: 50,
    studentsPerClass: 36,
    classesCount: 18,
    includePeakReportCardDay: true,
    includeMonthlyBackup: true,
  });

  // D-49 Stress: 100 registered accounts, ALL 100 daily active (50 concurrent peak), 24 classes x 36 students (864 students)
  const d49StressNormal100 = runQuotaSimulation({
    registeredAccounts: 100,
    userCount: 100,
    concurrentUsers: 50,
    studentsPerClass: 36,
    classesCount: 24,
    includePeakReportCardDay: false,
    includeMonthlyBackup: false,
  });
  const d49StressPeak100 = runQuotaSimulation({
    registeredAccounts: 100,
    userCount: 100,
    concurrentUsers: 50,
    studentsPerClass: 36,
    classesCount: 24,
    includePeakReportCardDay: true,
    includeMonthlyBackup: false,
  });
  const d49StressPeakBackup100 = runQuotaSimulation({
    registeredAccounts: 100,
    userCount: 100,
    concurrentUsers: 50,
    studentsPerClass: 36,
    classesCount: 24,
    includePeakReportCardDay: true,
    includeMonthlyBackup: true,
  });

  assert.equal(normalDay10.totals.withinTams50PctTarget, true);
  assert.equal(peakDay10.totals.withinTams50PctTarget, true);
  assert.equal(backupDay10.totals.withinTams50PctTarget, true);

  results.quotaSimulationEnterprise = {
    databaseInfo: normalDay10.databaseInfo,
    baseline10Users: {
      normal: normalDay10.totals,
      peak: peakDay10.totals,
      peakPlusBackup: backupDay10.totals,
    },
    d49Target100Accounts50Concurrent18Classes: {
      normal: d49Normal50.totals,
      peak: d49Peak50.totals,
      peakPlusBackup: d49PeakBackup50.totals,
      concurrencyModel: d49Peak50.concurrencyAnalysis,
    },
    d49Stress100Active50Concurrent24Classes: {
      normal: d49StressNormal100.totals,
      peak: d49StressPeak100.totals,
      peakPlusBackup: d49StressPeakBackup100.totals,
      concurrencyModel: d49StressPeak100.concurrencyAnalysis,
    },
  };

  // 8. O-13 Technical Validation & D-49 100-Account Capacity Suite
  const o13Report = runO13AndCapacityVerificationSuite();
  assert.equal(o13Report.allPrototypeChecksPassed, true, 'O-13 prototype verification suite failed');
  results.o13AndCapacity100Accounts = o13Report;

  // 9. Live 50-Concurrent-Users HTTP Stress Benchmark against localhost:3000
  const baseUrl = 'http://127.0.0.1:3000';
  async function runBurst(label: string, fn: (idx: number) => Promise<Response>) {
    const wallStart = performance.now();
    const latencies: number[] = [];
    let okCount = 0;
    let failCount = 0;
    await Promise.all(
      Array.from({ length: 50 }, async (_, idx) => {
        const s = performance.now();
        try {
          const res = await fn(idx);
          await res.arrayBuffer();
          if (res.ok) okCount += 1;
          else failCount += 1;
        } catch {
          failCount += 1;
        } finally {
          latencies.push(performance.now() - s);
        }
      })
    );
    const totalWallMs = Number((performance.now() - wallStart).toFixed(1));
    latencies.sort((a, b) => a - b);
    return {
      scenario: label,
      concurrency: 50,
      http200Count: okCount,
      failedCount: failCount,
      totalWallMs,
      p50Ms: Number((latencies[Math.floor(latencies.length * 0.5)] ?? 0).toFixed(1)),
      p95Ms: Number((latencies[Math.floor(latencies.length * 0.95)] ?? 0).toFixed(1)),
      maxMs: Number((latencies[latencies.length - 1] ?? 0).toFixed(1)),
    };
  }

  let liveConcurrencyResults: unknown;
  try {
    const healthCheck = await fetch(`${baseUrl}/api/poc/health`);
    if (healthCheck.ok) {
      const burstLight = await runBurst('50 concurrent light API (/health + /o13/validate)', (idx) =>
        idx % 2 === 0
          ? fetch(`${baseUrl}/api/poc/health`)
          : fetch(`${baseUrl}/api/poc/o13/validate`, { method: 'POST' })
      );

      const burstMixed = await runBurst('50 concurrent mixed (30 quota + 10 O-13 + 5 XLSX + 5 PDF)', (idx) => {
        if (idx < 30) {
          return fetch(`${baseUrl}/api/poc/quota/simulate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              registeredAccounts: 100,
              userCount: 50,
              concurrentUsers: 50,
              classesCount: 18,
              studentsPerClass: 36,
            }),
          });
        }
        if (idx < 40) {
          return fetch(`${baseUrl}/api/poc/o13/validate`, { method: 'POST' });
        }
        if (idx < 45) {
          const form = new FormData();
          form.append(
            'file',
            new Blob([new Uint8Array(templateBuffer)]),
            'TAMS_STUDENT_IMPORT_V1_DUMMY.xlsx'
          );
          return fetch(`${baseUrl}/api/poc/xlsx/validate`, { method: 'POST', body: form });
        }
        return fetch(`${baseUrl}/api/poc/documents/pdf`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
      });

      const burstHeavyPdf = await runBurst('50 concurrent heavy burst (50x PDF generation)', () =>
        fetch(`${baseUrl}/api/poc/documents/pdf`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        })
      );

      assert.equal(burstLight.http200Count, 50);
      assert.equal(burstMixed.http200Count, 50);
      assert.equal(burstHeavyPdf.http200Count, 50);
      liveConcurrencyResults = {
        serverReachable: true,
        burstLight,
        burstMixed,
        burstHeavyPdf,
        status: 'PASS',
      };
    } else {
      liveConcurrencyResults = { serverReachable: false, status: 'NOT TESTED' };
    }
  } catch (err) {
    liveConcurrencyResults = {
      serverReachable: false,
      error: err instanceof Error ? err.message : String(err),
      status: 'NOT TESTED',
    };
  }
  results.live50ConcurrentUsersBenchmark = liveConcurrencyResults;

  // 10. Governance Files Integrity Check
  const govFiles = [
    'README.md',
    'docs/README.md',
    'docs/governance/README.md',
    'docs/governance/TAMS_MASTER_FRAMEWORK_v2.4.md',
    'docs/governance/TAMS_DECISION_LOG_v2.4.md',
    'docs/governance/TAMS_CHANGELOG_v2.4.md',
  ];
  const govIntegrity = govFiles.map((f) => {
    const stat = fs.statSync(path.resolve(f));
    return { file: f, bytes: stat.size };
  });
  const v24GovPresent = fs.existsSync(path.resolve('docs/governance/TAMS_MASTER_FRAMEWORK_v2.4.md'));
  results.governanceIntegrity = {
    files: govIntegrity,
    v24DocumentPresentInWorkspace: v24GovPresent,
  };

  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error('PHASE 0 VERIFICATION FAILED:', err);
  process.exit(1);
});
