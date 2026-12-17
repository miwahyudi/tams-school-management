import { FIREBASE_PROJECT_ID, FIRESTORE_DATABASE_ID } from './auth';

export interface QuotaSimulationInput {
  registeredAccounts: number;
  userCount: number; // Daily active users (up to registeredAccounts, max 100)
  concurrentUsers: number; // Peak simultaneous users (target D-49: up to 50)
  studentsPerClass: number;
  classesCount: number;
  includePeakReportCardDay: boolean;
  includeMonthlyBackup: boolean;
}

export interface QuotaScenarioBreakdown {
  operation: string;
  avgDocKiB: number;
  readUnits: number;
  writeUnits: number;
  realtimeUnits: number;
  notes: string;
}

export interface ConcurrencyModelSummary {
  concurrentUsers: number;
  cloudRunMaxInstances: number;
  cloudRunDefaultConcurrencyPerInstance: number;
  estimatedActiveInFlightRequests: number;
  estimatedBaseRssMiB: number;
  estimatedPeakBurstMemoryMiB: number;
  starterTierMemoryBudgetMiB: number;
  singleInstanceQueueRisk: 'LOW' | 'MODERATE' | 'HIGH';
  notes: string;
}

export interface QuotaSimulationResult {
  baseline: 'TAMS v2.4 Scope (D-49: 100 Accounts / 50 Concurrent Users)';
  databaseInfo: {
    projectId: string;
    databaseId: string;
    isNamedDatabase: boolean;
    edition: 'Cloud Firestore Enterprise Edition (Free Tier)';
    billingModel: string;
    standardEditionComparisonNote: string;
  };
  inputs: QuotaSimulationInput;
  limits: {
    maxAccountsPerInstitution: number;
    firestoreReadUnitsDaily: number;
    firestoreWriteUnitsDaily: number;
    firestoreRealtimeUnitsDaily: number;
    firestoreStorageGiB: number;
    firestoreEgressGiBMonthly: number;
    tamsSafeTargetPercent: number;
    cloudRunMaxInstances: number;
    cloudRunActiveAppsPerAccount: number;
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
  concurrencyAnalysis: ConcurrencyModelSummary;
  breakdown: QuotaScenarioBreakdown[];
}

/**
 * Firestore Enterprise Edition billing units:
 * - Read unit: 1 unit per 4 KiB read (minimum 1 unit per doc/index scan)
 * - Write unit: 1 unit per 1 KiB written (including document + indexed fields; deletes also count)
 */
function calcReadUnits(docCount: number, avgDocKiB: number): number {
  const unitsPerDoc = Math.max(1, Math.ceil(avgDocKiB / 4));
  return docCount * unitsPerDoc;
}

function calcWriteUnits(docCount: number, avgDocWithIndexKiB: number): number {
  const unitsPerDoc = Math.max(1, Math.ceil(avgDocWithIndexKiB / 1));
  return docCount * unitsPerDoc;
}

export function runQuotaSimulation(raw?: Partial<QuotaSimulationInput>): QuotaSimulationResult {
  const userCount = Math.min(100, Math.max(1, Math.round(raw?.userCount ?? 10)));
  const registeredAccounts = Math.min(
    100,
    Math.max(userCount, Math.round(raw?.registeredAccounts ?? userCount))
  );
  const concurrentUsers = Math.min(
    userCount,
    Math.max(1, Math.round(raw?.concurrentUsers ?? Math.min(userCount, 50)))
  );
  const studentsPerClass = Math.min(60, Math.max(5, Math.round(raw?.studentsPerClass ?? 36)));
  const classesCount = Math.min(40, Math.max(1, Math.round(raw?.classesCount ?? 6)));
  const includePeakReportCardDay = raw?.includePeakReportCardDay ?? false;
  const includeMonthlyBackup = raw?.includeMonthlyBackup ?? false;

  const inputs: QuotaSimulationInput = {
    registeredAccounts,
    userCount,
    concurrentUsers,
    studentsPerClass,
    classesCount,
    includePeakReportCardDay,
    includeMonthlyBackup,
  };

  const teacherUsers = Math.max(1, userCount - 2);

  const breakdown: QuotaScenarioBreakdown[] = [
    {
      operation: `Login & profil akun (${userCount} aktif dari ${registeredAccounts} terdaftar; cache 60d + last_login 1x/hari)`,
      avgDocKiB: 0.8,
      readUnits: calcReadUnits(userCount * 2, 0.8),
      writeUnits: calcWriteUnits(userCount * 1, 1.0),
      realtimeUnits: 0,
      notes: 'Dokumen akun <=1 KiB -> 1 read unit / 1 write unit (TAMS §16.1 + O-13 lookup).',
    },
    {
      operation: 'Dashboard agregat & cache (5x buka/pengguna aktif)',
      avgDocKiB: 2.0,
      readUnits: calcReadUnits(userCount * 10, 2.0),
      writeUnits: 0,
      realtimeUnits: 0,
      notes: 'Membaca dokumen agregat stats (<=4 KiB = 1 read unit/doc).',
    },
    {
      operation: 'Daftar siswa kelas (2x buka/guru aktif, paginasi tanpa listener)',
      avgDocKiB: 1.5,
      readUnits: calcReadUnits(teacherUsers * (studentsPerClass + 4) * 2, 1.5),
      writeUnits: 0,
      realtimeUnits: 0,
      notes: 'Paginasi per kelas penugasan tanpa listener real-time (1 read unit/doc <=4 KiB).',
    },
    {
      operation: 'Input jurnal pembelajaran & RPM harian (~2,5 KiB + indeks)',
      avgDocKiB: 2.5,
      readUnits: calcReadUnits(userCount * 12, 2.5),
      writeUnits: calcWriteUnits(userCount * 6, 3.0),
      realtimeUnits: 0,
      notes: 'Enterprise Edition menghitung 3 write units per dokumen ~2,5–3 KiB.',
    },
    {
      operation: 'Input asesmen & scoreSheet per kelas (~3,5 KiB + indeks)',
      avgDocKiB: 3.5,
      readUnits: calcReadUnits(teacherUsers * 8, 3.5),
      writeUnits: calcWriteUnits(teacherUsers * 6, 4.0),
      realtimeUnits: 0,
      notes: '1 scoreSheet ~3,5 KiB = 1 read unit (<=4 KiB), 4 write units (~4 KiB).',
    },
  ];

  if (includePeakReportCardDay) {
    breakdown.push(
      {
        operation: 'Puncak: Impor 1 kelas siswa baru (batch XLSX, ~1,5 KiB/siswa + indeks)',
        avgDocKiB: 1.5,
        readUnits: calcReadUnits(studentsPerClass + 10, 1.5),
        writeUnits: calcWriteUnits(studentsPerClass * 2 + 5, 2.0),
        realtimeUnits: 0,
        notes: 'Batch write siswa + studentClassHistory (~2 write units/doc) + 1 auditLog.',
      },
      {
        operation: `Puncak: Finalisasi raport (${classesCount} kelas x ${studentsPerClass} siswa, snapshot ~4,5 KiB)`,
        avgDocKiB: 4.5,
        readUnits: calcReadUnits(classesCount * Math.ceil(studentsPerClass * 3.5), 4.5),
        writeUnits: calcWriteUnits(classesCount * Math.ceil(studentsPerClass * 2.2), 5.0),
        realtimeUnits: 0,
        notes: 'Snapshot raport ~4,5 KiB = 2 read units (>4 KiB) dan 5 write units (~5 KiB termasuk indeks).',
      }
    );
  }

  if (includeMonthlyBackup) {
    const estimatedDocs = classesCount * studentsPerClass * 6 + registeredAccounts + 300;
    breakdown.push({
      operation: 'Ekspor cadangan manual penuh (luar jam sibuk, rata-rata ~2,5 KiB/doc)',
      avgDocKiB: 2.5,
      readUnits: calcReadUnits(estimatedDocs, 2.5),
      writeUnits: calcWriteUnits(2, 1.0),
      realtimeUnits: 0,
      notes: 'Membaca seluruh koleksi 1x untuk ekspor JSON/XLSX ke Drive Administrator.',
    });
  }

  const readUnits = breakdown.reduce((sum, item) => sum + item.readUnits, 0);
  const writeUnits = breakdown.reduce((sum, item) => sum + item.writeUnits, 0);
  const realtimeUnits = breakdown.reduce((sum, item) => sum + item.realtimeUnits, 0);

  // Storage & egress estimation for institution capacity check
  const totalStudents = classesCount * studentsPerClass;
  const accountsKiB = registeredAccounts * 1.2;
  const studentAndAcademicKiB = totalStudents * 25; // profiles + history + scoreSheets + report snapshots + audit
  const estimatedStorageMiB = Number(((accountsKiB + studentAndAcademicKiB) / 1024).toFixed(2));
  const estimatedDailyEgressKiB = readUnits * 2.5;
  const estimatedMonthlyEgressMiB = Number(((estimatedDailyEgressKiB * 22) / 1024).toFixed(2));

  const limits = {
    maxAccountsPerInstitution: 100,
    firestoreReadUnitsDaily: 50000,
    firestoreWriteUnitsDaily: 40000,
    firestoreRealtimeUnitsDaily: 50000,
    firestoreStorageGiB: 1,
    firestoreEgressGiBMonthly: 10,
    tamsSafeTargetPercent: 50,
    cloudRunMaxInstances: 1,
    cloudRunActiveAppsPerAccount: 2,
  };

  const readUtilizationPct = Number(((readUnits / limits.firestoreReadUnitsDaily) * 100).toFixed(2));
  const writeUtilizationPct = Number(
    ((writeUnits / limits.firestoreWriteUnitsDaily) * 100).toFixed(2)
  );
  const realtimeUtilizationPct = Number(
    ((realtimeUnits / limits.firestoreRealtimeUnitsDaily) * 100).toFixed(2)
  );

  // Cloud Run Starter Tier single-instance concurrency model (D-49: 50 concurrent users)
  // Assume worst-case 15% of concurrent users hit DOCX/PDF/XLSX in-memory buffers simultaneously (~4 MiB each)
  const heavyInFlight = Math.max(1, Math.ceil(concurrentUsers * 0.15));
  const lightInFlight = Math.max(0, concurrentUsers - heavyInFlight);
  const estimatedBaseRssMiB = 95;
  const estimatedPeakBurstMemoryMiB = Math.round(
    estimatedBaseRssMiB + lightInFlight * 0.6 + heavyInFlight * 4.5
  );
  const starterTierMemoryBudgetMiB = 512;
  const singleInstanceQueueRisk: 'LOW' | 'MODERATE' | 'HIGH' =
    concurrentUsers <= 20
      ? 'LOW'
      : concurrentUsers <= 50 && estimatedPeakBurstMemoryMiB < 350
        ? 'MODERATE'
        : 'HIGH';

  const concurrencyAnalysis: ConcurrencyModelSummary = {
    concurrentUsers,
    cloudRunMaxInstances: 1,
    cloudRunDefaultConcurrencyPerInstance: 80,
    estimatedActiveInFlightRequests: concurrentUsers,
    estimatedBaseRssMiB,
    estimatedPeakBurstMemoryMiB,
    starterTierMemoryBudgetMiB,
    singleInstanceQueueRisk,
    notes:
      concurrentUsers >= 40
        ? 'Pada 1 instance Cloud Run Starter Tier (max_instances=1), 50 permintaan API ringan masih di bawah default concurrency 80, namun burst simultan XLSX/PDF/DOCX perlu rate-limiting/antrian ringan agar tidak memicu CPU throttling atau lonjakan latensi.'
        : 'Beban simultan masih rendah untuk 1 instance Node.js Cloud Run Starter Tier.',
  };

  return {
    baseline: 'TAMS v2.4 Scope (D-49: 100 Accounts / 50 Concurrent Users)',
    databaseInfo: {
      projectId: FIREBASE_PROJECT_ID,
      databaseId: FIRESTORE_DATABASE_ID,
      isNamedDatabase: FIRESTORE_DATABASE_ID !== '(default)',
      edition: 'Cloud Firestore Enterprise Edition (Free Tier)',
      billingModel:
        'Enterprise Free Tier: 50.000 read units/hari (4 KiB/unit), 40.000 write units/hari (1 KiB/unit + indeks; hapus dihitung), 50.000 realtime update units/hari (4 KiB/push), 1 GiB storage, 10 GiB/bulan egress.',
      standardEditionComparisonNote:
        'Sebagai pembanding, Firestore Standard Edition Spark hanya menyediakan 20.000 write/hari dan 20.000 delete/hari (tanpa named database pada provisioning gratis AI Studio).',
    },
    inputs,
    limits,
    totals: {
      readUnits,
      writeUnits,
      realtimeUnits,
      estimatedStorageMiB,
      estimatedMonthlyEgressMiB,
      readUtilizationPct,
      writeUtilizationPct,
      realtimeUtilizationPct,
      withinTams50PctTarget: readUtilizationPct <= 50 && writeUtilizationPct <= 50,
      withinStarterTierHardLimit: readUtilizationPct <= 100 && writeUtilizationPct <= 100,
    },
    concurrencyAnalysis,
    breakdown,
  };
}
