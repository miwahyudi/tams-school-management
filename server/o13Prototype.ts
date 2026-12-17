import { performance } from 'node:perf_hooks';
import {
  normalizeEmailKey,
  type AccountStatus,
  type InstitutionLevel,
  type TamsRole,
} from './auth';

export const MAX_ACCOUNTS_PER_INSTITUTION = 100; // D-49 Phase 0 capacity baseline
export const TARGET_CONCURRENT_USERS = 50; // D-49 Phase 0 concurrency baseline

export interface PlatformSuperAdminRecord {
  uid: string;
  email: string;
  emailKey: string;
  status: AccountStatus;
  source: 'BOOTSTRAP_SECRET' | 'PLATFORM_REGISTRY';
}

export interface PlatformInstitutionRecord {
  tenantId: string;
  name: string;
  level: InstitutionLevel;
  status: 'ACTIVE' | 'SUSPENDED';
  maxAccounts: number;
  currentAdminEmailKey: string | null;
  accountCount: number;
}

export interface TenantAccountRecord {
  accountId: string;
  tenantId: string;
  email: string;
  emailKey: string;
  role: Exclude<TamsRole, 'SUPER_ADMIN'>;
  status: AccountStatus;
  provisionedBy: string;
}

export interface O13AuditEntry {
  id: string;
  timestamp: string;
  actorEmailKey: string;
  actorRole: TamsRole | 'UNKNOWN';
  action: string;
  targetTenantId: string | null;
  targetEmailKey: string | null;
  reason: string;
  outcome: 'ALLOWED' | 'DENIED';
  errorCode?: string;
}

export interface O13ActionResult {
  allowed: boolean;
  code: string;
  message: string;
  requiresAuthTokenRevocation?: boolean;
}

/**
 * Phase 0 Technical Proof-of-Concept for O-13 & D-49:
 * - Platform Super Admin registry separated from tenant academic stores
 * - Dynamic Administrator provisioning & formal handover (replacing static ADMIN_EMAILS)
 * - Strict tenant isolation (cross-tenant access denial)
 * - Absolute D-46 prohibition of SUPER_ADMIN from all academic/student data paths
 * - D-40 / D-47 single-role-per-account invariant across platform and tenants
 * - D-49 100-account-per-institution capacity cap enforcement
 *
 * NOTE: In-memory Phase 0 prototype only — NOT production persistence.
 */
export class O13RegistryPrototype {
  private readonly superAdmins = new Map<string, PlatformSuperAdminRecord>();
  private readonly institutions = new Map<string, PlatformInstitutionRecord>();
  private readonly tenantAccounts = new Map<string, TenantAccountRecord>();
  private readonly globalEmailIndex = new Map<
    string,
    { scope: 'PLATFORM' | 'TENANT'; tenantId: string | null; role: TamsRole; status: AccountStatus }
  >();
  private readonly auditLogs: O13AuditEntry[] = [];
  private seq = 0;

  private recordAudit(entry: Omit<O13AuditEntry, 'id' | 'timestamp'>): void {
    this.seq += 1;
    this.auditLogs.push({
      id: `o13_audit_${this.seq}`,
      timestamp: new Date().toISOString(),
      ...entry,
    });
  }

  private resolveActor(email: string): {
    emailKey: string;
    role: TamsRole | 'UNKNOWN';
    tenantId: string | null;
    status: AccountStatus | 'UNKNOWN';
  } {
    const emailKey = normalizeEmailKey(email);
    const superAdmin = this.superAdmins.get(emailKey);
    if (superAdmin) {
      return {
        emailKey,
        role: 'SUPER_ADMIN',
        tenantId: null,
        status: superAdmin.status,
      };
    }
    const indexed = this.globalEmailIndex.get(emailKey);
    if (indexed && indexed.scope === 'TENANT' && indexed.tenantId) {
      const account = this.tenantAccounts.get(`${indexed.tenantId}::${emailKey}`);
      if (account) {
        return {
          emailKey,
          role: account.role,
          tenantId: account.tenantId,
          status: account.status,
        };
      }
    }
    return {
      emailKey,
      role: 'UNKNOWN',
      tenantId: null,
      status: 'UNKNOWN',
    };
  }

  bootstrapSuperAdmin(email: string, uid: string): O13ActionResult {
    const emailKey = normalizeEmailKey(email);
    if (this.globalEmailIndex.has(emailKey)) {
      return {
        allowed: false,
        code: 'ROLE_CONFLICT_D47',
        message: 'D-47: Email sudah terdaftar pada peran lain.',
      };
    }
    this.superAdmins.set(emailKey, {
      uid,
      email,
      emailKey,
      status: 'ACTIVE',
      source: 'BOOTSTRAP_SECRET',
    });
    this.globalEmailIndex.set(emailKey, {
      scope: 'PLATFORM',
      tenantId: null,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
    });
    this.recordAudit({
      actorEmailKey: emailKey,
      actorRole: 'SUPER_ADMIN',
      action: 'BOOTSTRAP_SUPER_ADMIN',
      targetTenantId: null,
      targetEmailKey: emailKey,
      reason: 'Inisialisasi registri platform O-13 (pengganti ADMIN_EMAILS statis).',
      outcome: 'ALLOWED',
    });
    return {
      allowed: true,
      code: 'OK',
      message: `Bootstrap SUPER_ADMIN '${emailKey}' aktif di registri platform.`,
    };
  }

  createInstitution(
    actorEmail: string,
    input: { tenantId: string; name: string; level: InstitutionLevel }
  ): O13ActionResult {
    const actor = this.resolveActor(actorEmail);
    if (actor.role !== 'SUPER_ADMIN' || actor.status !== 'ACTIVE') {
      this.recordAudit({
        actorEmailKey: actor.emailKey,
        actorRole: actor.role,
        action: 'CREATE_INSTITUTION',
        targetTenantId: input.tenantId,
        targetEmailKey: null,
        reason: 'Hanya SUPER_ADMIN aktif yang berwenang membuat tenant lembaga.',
        outcome: 'DENIED',
        errorCode: 'FORBIDDEN_PLATFORM_ONLY',
      });
      return {
        allowed: false,
        code: 'FORBIDDEN_PLATFORM_ONLY',
        message: 'D-45: Hanya SUPER_ADMIN aktif yang dapat membuat instalasi/lembaga.',
      };
    }
    if (this.institutions.has(input.tenantId)) {
      return {
        allowed: false,
        code: 'TENANT_ALREADY_EXISTS',
        message: `Tenant '${input.tenantId}' sudah terdaftar.`,
      };
    }
    this.institutions.set(input.tenantId, {
      tenantId: input.tenantId,
      name: input.name,
      level: input.level,
      status: 'ACTIVE',
      maxAccounts: MAX_ACCOUNTS_PER_INSTITUTION,
      currentAdminEmailKey: null,
      accountCount: 0,
    });
    this.recordAudit({
      actorEmailKey: actor.emailKey,
      actorRole: 'SUPER_ADMIN',
      action: 'CREATE_INSTITUTION',
      targetTenantId: input.tenantId,
      targetEmailKey: null,
      reason: `Registrasi tenant lembaga '${input.name}' (${input.level}), batas ${MAX_ACCOUNTS_PER_INSTITUTION} akun.`,
      outcome: 'ALLOWED',
    });
    return {
      allowed: true,
      code: 'OK',
      message: `Tenant '${input.tenantId}' terdaftar dengan batas ${MAX_ACCOUNTS_PER_INSTITUTION} akun.`,
    };
  }

  provisionAdministrator(
    actorEmail: string,
    input: { tenantId: string; adminEmail: string; reason: string }
  ): O13ActionResult {
    const actor = this.resolveActor(actorEmail);
    const targetEmailKey = normalizeEmailKey(input.adminEmail);

    if (actor.role !== 'SUPER_ADMIN' || actor.status !== 'ACTIVE') {
      this.recordAudit({
        actorEmailKey: actor.emailKey,
        actorRole: actor.role,
        action: 'PROVISION_ADMINISTRATOR',
        targetTenantId: input.tenantId,
        targetEmailKey,
        reason: input.reason,
        outcome: 'DENIED',
        errorCode: 'FORBIDDEN_PLATFORM_ONLY',
      });
      return {
        allowed: false,
        code: 'FORBIDDEN_PLATFORM_ONLY',
        message: 'D-45: Hanya SUPER_ADMIN aktif yang berwenang menetapkan Administrator lembaga.',
      };
    }

    const inst = this.institutions.get(input.tenantId);
    if (!inst) {
      return { allowed: false, code: 'TENANT_NOT_FOUND', message: 'Lembaga sasaran tidak ditemukan.' };
    }
    if (inst.currentAdminEmailKey) {
      return {
        allowed: false,
        code: 'ADMIN_ALREADY_ASSIGNED',
        message: 'Lembaga sudah memiliki Administrator aktif; gunakan alur handover resmi.',
      };
    }
    if (inst.accountCount >= inst.maxAccounts) {
      return {
        allowed: false,
        code: 'INSTITUTION_ACCOUNT_LIMIT_REACHED',
        message: `D-49: Batas maksimum ${inst.maxAccounts} akun per lembaga telah tercapai.`,
      };
    }
    if (this.globalEmailIndex.has(targetEmailKey)) {
      this.recordAudit({
        actorEmailKey: actor.emailKey,
        actorRole: 'SUPER_ADMIN',
        action: 'PROVISION_ADMINISTRATOR',
        targetTenantId: input.tenantId,
        targetEmailKey,
        reason: 'Penolakan duplikasi/rangkap peran lintas platform atau tenant.',
        outcome: 'DENIED',
        errorCode: 'SINGLE_ROLE_INVARIANT_VIOLATION',
      });
      return {
        allowed: false,
        code: 'SINGLE_ROLE_INVARIANT_VIOLATION',
        message: 'D-40/D-47: Email sudah memiliki peran lain (termasuk alias Gmail terdeteksi).',
      };
    }

    const account: TenantAccountRecord = {
      accountId: `acc_${input.tenantId}_${inst.accountCount + 1}`,
      tenantId: input.tenantId,
      email: input.adminEmail,
      emailKey: targetEmailKey,
      role: 'ADMINISTRATOR',
      status: 'ACTIVE',
      provisionedBy: actor.emailKey,
    };

    this.tenantAccounts.set(`${input.tenantId}::${targetEmailKey}`, account);
    this.globalEmailIndex.set(targetEmailKey, {
      scope: 'TENANT',
      tenantId: input.tenantId,
      role: 'ADMINISTRATOR',
      status: 'ACTIVE',
    });
    inst.currentAdminEmailKey = targetEmailKey;
    inst.accountCount += 1;

    this.recordAudit({
      actorEmailKey: actor.emailKey,
      actorRole: 'SUPER_ADMIN',
      action: 'PROVISION_ADMINISTRATOR',
      targetTenantId: input.tenantId,
      targetEmailKey,
      reason: input.reason,
      outcome: 'ALLOWED',
    });

    return {
      allowed: true,
      code: 'OK',
      message: `Administrator '${targetEmailKey}' ditetapkan secara dinamis pada '${input.tenantId}'.`,
    };
  }

  handoverAdministrator(
    actorEmail: string,
    input: { tenantId: string; newAdminEmail: string; reason: string }
  ): O13ActionResult {
    const actor = this.resolveActor(actorEmail);
    const newKey = normalizeEmailKey(input.newAdminEmail);

    if (actor.role !== 'SUPER_ADMIN' || actor.status !== 'ACTIVE') {
      return {
        allowed: false,
        code: 'FORBIDDEN_PLATFORM_ONLY',
        message: 'D-45: Penggantian/pemulihan Administrator hanya dapat dilakukan SUPER_ADMIN aktif.',
      };
    }
    const inst = this.institutions.get(input.tenantId);
    if (!inst || !inst.currentAdminEmailKey) {
      return {
        allowed: false,
        code: 'NO_ACTIVE_ADMIN',
        message: 'Tenant atau Administrator sebelumnya tidak ditemukan.',
      };
    }
    if (this.globalEmailIndex.has(newKey)) {
      return {
        allowed: false,
        code: 'SINGLE_ROLE_INVARIANT_VIOLATION',
        message: 'D-40/D-47: Calon Administrator baru tidak boleh merangkap peran lain.',
      };
    }

    const prevKey = inst.currentAdminEmailKey;
    const prevAccount = this.tenantAccounts.get(`${input.tenantId}::${prevKey}`);
    if (prevAccount) {
      prevAccount.status = 'SUSPENDED';
    }
    const prevIdx = this.globalEmailIndex.get(prevKey);
    if (prevIdx) {
      prevIdx.status = 'SUSPENDED';
    }

    // Replacement reuses the active Administrator slot while preserving outgoing record as SUSPENDED for audit
    const replacementAccount: TenantAccountRecord = {
      accountId: `acc_${input.tenantId}_admin_handover_${this.seq + 1}`,
      tenantId: input.tenantId,
      email: input.newAdminEmail,
      emailKey: newKey,
      role: 'ADMINISTRATOR',
      status: 'ACTIVE',
      provisionedBy: actor.emailKey,
    };

    this.tenantAccounts.set(`${input.tenantId}::${newKey}`, replacementAccount);
    this.globalEmailIndex.set(newKey, {
      scope: 'TENANT',
      tenantId: input.tenantId,
      role: 'ADMINISTRATOR',
      status: 'ACTIVE',
    });
    inst.currentAdminEmailKey = newKey;

    this.recordAudit({
      actorEmailKey: actor.emailKey,
      actorRole: 'SUPER_ADMIN',
      action: 'HANDOVER_ADMINISTRATOR',
      targetTenantId: input.tenantId,
      targetEmailKey: newKey,
      reason: `Serah-terima dari '${prevKey}' ke '${newKey}': ${input.reason}`,
      outcome: 'ALLOWED',
    });

    return {
      allowed: true,
      code: 'OK',
      message: `Serah-terima Administrator berhasil (${prevKey} -> ${newKey}).`,
      requiresAuthTokenRevocation: true,
    };
  }

  provisionInstitutionalAccount(
    actorEmail: string,
    input: { tenantId: string; targetEmail: string; role: 'KEPALA_SEKOLAH' | 'GURU' }
  ): O13ActionResult {
    const actor = this.resolveActor(actorEmail);
    const targetEmailKey = normalizeEmailKey(input.targetEmail);

    if (actor.role !== 'ADMINISTRATOR' || actor.status !== 'ACTIVE') {
      this.recordAudit({
        actorEmailKey: actor.emailKey,
        actorRole: actor.role,
        action: 'PROVISION_INSTITUTIONAL_ACCOUNT',
        targetTenantId: input.tenantId,
        targetEmailKey,
        reason: 'Hanya ADMINISTRATOR aktif lembaga yang berwenang menyetujui akun lembaga.',
        outcome: 'DENIED',
        errorCode: 'FORBIDDEN_ADMIN_ONLY',
      });
      return {
        allowed: false,
        code: 'FORBIDDEN_ADMIN_ONLY',
        message: 'Hanya ADMINISTRATOR lembaga aktif yang dapat menambah akun Guru/Kepala Sekolah.',
      };
    }

    if (actor.tenantId !== input.tenantId) {
      this.recordAudit({
        actorEmailKey: actor.emailKey,
        actorRole: actor.role,
        action: 'PROVISION_INSTITUTIONAL_ACCOUNT',
        targetTenantId: input.tenantId,
        targetEmailKey,
        reason: 'Percobaan provisioning lintas tenant ditolak.',
        outcome: 'DENIED',
        errorCode: 'TENANT_ISOLATION_VIOLATION',
      });
      return {
        allowed: false,
        code: 'TENANT_ISOLATION_VIOLATION',
        message: 'O-13: Administrator tidak boleh mengelola akun lembaga lain.',
      };
    }

    const inst = this.institutions.get(input.tenantId);
    if (!inst) {
      return { allowed: false, code: 'TENANT_NOT_FOUND', message: 'Lembaga tidak ditemukan.' };
    }

    if (inst.accountCount >= inst.maxAccounts) {
      this.recordAudit({
        actorEmailKey: actor.emailKey,
        actorRole: actor.role,
        action: 'PROVISION_INSTITUTIONAL_ACCOUNT',
        targetTenantId: input.tenantId,
        targetEmailKey,
        reason: `Batas kapasitas ${inst.maxAccounts} akun per lembaga tercapai.`,
        outcome: 'DENIED',
        errorCode: 'INSTITUTION_ACCOUNT_LIMIT_REACHED',
      });
      return {
        allowed: false,
        code: 'INSTITUTION_ACCOUNT_LIMIT_REACHED',
        message: `D-49: Kapasitas maksimum ${inst.maxAccounts} akun untuk tenant '${input.tenantId}' telah tercapai.`,
      };
    }

    if (this.globalEmailIndex.has(targetEmailKey)) {
      this.recordAudit({
        actorEmailKey: actor.emailKey,
        actorRole: actor.role,
        action: 'PROVISION_INSTITUTIONAL_ACCOUNT',
        targetTenantId: input.tenantId,
        targetEmailKey,
        reason: 'Duplikasi email / alias Gmail / pelanggaran satu peran per akun.',
        outcome: 'DENIED',
        errorCode: 'SINGLE_ROLE_INVARIANT_VIOLATION',
      });
      return {
        allowed: false,
        code: 'SINGLE_ROLE_INVARIANT_VIOLATION',
        message: 'D-40/D-47: Email sudah terdaftar (termasuk deteksi alias titik/plus Gmail).',
      };
    }

    const record: TenantAccountRecord = {
      accountId: `acc_${input.tenantId}_${inst.accountCount + 1}`,
      tenantId: input.tenantId,
      email: input.targetEmail,
      emailKey: targetEmailKey,
      role: input.role,
      status: 'ACTIVE',
      provisionedBy: actor.emailKey,
    };
    this.tenantAccounts.set(`${input.tenantId}::${targetEmailKey}`, record);
    this.globalEmailIndex.set(targetEmailKey, {
      scope: 'TENANT',
      tenantId: input.tenantId,
      role: input.role,
      status: 'ACTIVE',
    });
    inst.accountCount += 1;

    return {
      allowed: true,
      code: 'OK',
      message: `Akun ${input.role} '${targetEmailKey}' aktif (${inst.accountCount}/${inst.maxAccounts}).`,
    };
  }

  accessAcademicData(
    actorEmail: string,
    targetTenantId: string,
    operation: 'VIEW' | 'SEARCH' | 'EXPORT' | 'MUTATE'
  ): O13ActionResult {
    const actor = this.resolveActor(actorEmail);

    if (actor.role === 'SUPER_ADMIN') {
      this.recordAudit({
        actorEmailKey: actor.emailKey,
        actorRole: 'SUPER_ADMIN',
        action: `ACADEMIC_${operation}`,
        targetTenantId,
        targetEmailKey: null,
        reason: 'D-46: Penolakan mutlak akses Super Admin ke data akademik/siswa.',
        outcome: 'DENIED',
        errorCode: 'D46_SUPER_ADMIN_ACADEMIC_FORBIDDEN',
      });
      return {
        allowed: false,
        code: 'D46_SUPER_ADMIN_ACADEMIC_FORBIDDEN',
        message: `D-46: SUPER_ADMIN dilarang mutlak melakukan '${operation}' pada data siswa/akademik lembaga.`,
      };
    }

    if (actor.status !== 'ACTIVE') {
      return {
        allowed: false,
        code: 'ACCOUNT_NOT_ACTIVE',
        message: `Akun berstatus '${actor.status}' tidak diizinkan mengakses data akademik.`,
      };
    }

    if (actor.tenantId !== targetTenantId) {
      this.recordAudit({
        actorEmailKey: actor.emailKey,
        actorRole: actor.role,
        action: `ACADEMIC_${operation}`,
        targetTenantId,
        targetEmailKey: null,
        reason: 'O-13: Penolakan akses data akademik lintas tenant.',
        outcome: 'DENIED',
        errorCode: 'TENANT_ISOLATION_VIOLATION',
      });
      return {
        allowed: false,
        code: 'TENANT_ISOLATION_VIOLATION',
        message: `O-13: Pengguna tenant '${actor.tenantId}' ditolak mengakses tenant '${targetTenantId}'.`,
      };
    }

    return {
      allowed: true,
      code: 'OK',
      message: `Akses ${operation} diizinkan untuk ${actor.role} pada tenant '${targetTenantId}'.`,
    };
  }

  getInstitutionStats(tenantId: string): PlatformInstitutionRecord | null {
    return this.institutions.get(tenantId) ?? null;
  }

  getAuditCount(): number {
    return this.auditLogs.length;
  }
}

export interface O13ValidationReport {
  baseline: 'TAMS v2.4 Scope (D-49 + O-13)';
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

export function runO13AndCapacityVerificationSuite(): O13ValidationReport {
  const registry = new O13RegistryPrototype();

  // 1. Platform bootstrap (replaces static ADMIN_EMAILS)
  const boot = registry.bootstrapSuperAdmin('superadmin.platform@dummy.tams.test', 'uid_sa_01');
  const instA = registry.createInstitution('superadmin.platform@dummy.tams.test', {
    tenantId: 'tenant_sdn_01',
    name: 'SDN Dummy Percontohan 01',
    level: 'SD',
  });
  const instB = registry.createInstitution('superadmin.platform@dummy.tams.test', {
    tenantId: 'tenant_smp_02',
    name: 'SMP Dummy Percontohan 02',
    level: 'SMP',
  });

  // 2. Dynamic Administrator provisioning
  const provAdminA = registry.provisionAdministrator('superadmin.platform@dummy.tams.test', {
    tenantId: 'tenant_sdn_01',
    adminEmail: 'admin.sdn01@gmail.com',
    reason: 'Penetapan awal Administrator SDN Dummy 01',
  });
  const provAdminB = registry.provisionAdministrator('superadmin.platform@dummy.tams.test', {
    tenantId: 'tenant_smp_02',
    adminEmail: 'admin.smp02@gmail.com',
    reason: 'Penetapan awal Administrator SMP Dummy 02',
  });

  // 3. Gmail alias & multi-role collision tests (D-40/D-47)
  const aliasCollision = registry.provisionInstitutionalAccount('admin.sdn01@gmail.com', {
    tenantId: 'tenant_sdn_01',
    targetEmail: 'a.d.m.i.n.sdn01+guru@googlemail.com',
    role: 'GURU',
  });
  const superAdminAsTeacher = registry.provisionInstitutionalAccount('admin.sdn01@gmail.com', {
    tenantId: 'tenant_sdn_01',
    targetEmail: 'superadmin.platform@dummy.tams.test',
    role: 'GURU',
  });

  // 4. D-46 absolute SUPER_ADMIN block across all academic operations
  const saView = registry.accessAcademicData('superadmin.platform@dummy.tams.test', 'tenant_sdn_01', 'VIEW');
  const saSearch = registry.accessAcademicData('superadmin.platform@dummy.tams.test', 'tenant_sdn_01', 'SEARCH');
  const saExport = registry.accessAcademicData('superadmin.platform@dummy.tams.test', 'tenant_sdn_01', 'EXPORT');
  const saMutate = registry.accessAcademicData('superadmin.platform@dummy.tams.test', 'tenant_sdn_01', 'MUTATE');

  // 5. Provision 100 accounts in Tenant A (1 Admin + 1 Kepala Sekolah + 98 Guru) & 100 in Tenant B
  const t0 = performance.now();
  const kepsekA = registry.provisionInstitutionalAccount('admin.sdn01@gmail.com', {
    tenantId: 'tenant_sdn_01',
    targetEmail: 'kepsek.sdn01@dummy.tams.test',
    role: 'KEPALA_SEKOLAH',
  });
  let tenantAGuruSuccess = 0;
  for (let i = 1; i <= 98; i++) {
    const r = registry.provisionInstitutionalAccount('admin.sdn01@gmail.com', {
      tenantId: 'tenant_sdn_01',
      targetEmail: `guru${String(i).padStart(3, '0')}.sdn01@dummy.tams.test`,
      role: 'GURU',
    });
    if (r.allowed) tenantAGuruSuccess += 1;
  }

  // Attempt 101st account on Tenant A (must be rejected per D-49)
  const account101A = registry.provisionInstitutionalAccount('admin.sdn01@gmail.com', {
    tenantId: 'tenant_sdn_01',
    targetEmail: 'guru099.overflow.sdn01@dummy.tams.test',
    role: 'GURU',
  });

  // Fill Tenant B independently to 100 accounts (proves cap is per-institution, isolated per tenant)
  const kepsekB = registry.provisionInstitutionalAccount('admin.smp02@gmail.com', {
    tenantId: 'tenant_smp_02',
    targetEmail: 'kepsek.smp02@dummy.tams.test',
    role: 'KEPALA_SEKOLAH',
  });
  let tenantBGuruSuccess = 0;
  for (let i = 1; i <= 98; i++) {
    const r = registry.provisionInstitutionalAccount('admin.smp02@gmail.com', {
      tenantId: 'tenant_smp_02',
      targetEmail: `guru${String(i).padStart(3, '0')}.smp02@dummy.tams.test`,
      role: 'GURU',
    });
    if (r.allowed) tenantBGuruSuccess += 1;
  }
  const provisioning200AccountsMs = Number((performance.now() - t0).toFixed(2));

  // 6. Cross-tenant isolation checks
  const crossTenantProv = registry.provisionInstitutionalAccount('admin.sdn01@gmail.com', {
    tenantId: 'tenant_smp_02',
    targetEmail: 'intruder@dummy.tams.test',
    role: 'GURU',
  });
  const crossTenantRead = registry.accessAcademicData('guru001.sdn01@dummy.tams.test', 'tenant_smp_02', 'VIEW');
  const ownTenantRead = registry.accessAcademicData('guru001.sdn01@dummy.tams.test', 'tenant_sdn_01', 'VIEW');

  // 7. Lookup benchmark (1,000 authorization checks across 200 multi-tenant accounts)
  const l0 = performance.now();
  for (let i = 0; i < 1000; i++) {
    const idx = (i % 98) + 1;
    registry.accessAcademicData(
      `guru${String(idx).padStart(3, '0')}.sdn01@dummy.tams.test`,
      'tenant_sdn_01',
      'VIEW'
    );
  }
  const lookup1000CallsMs = Number((performance.now() - l0).toFixed(2));

  // 8. Formal Administrator Handover (D-45/D-47) + verify outgoing admin immediately blocked
  const handover = registry.handoverAdministrator('superadmin.platform@dummy.tams.test', {
    tenantId: 'tenant_sdn_01',
    newAdminEmail: 'admin.baru.sdn01@gmail.com',
    reason: 'Serah-terima resmi pergantian operator sekolah',
  });
  const oldAdminBlocked = registry.accessAcademicData('admin.sdn01@gmail.com', 'tenant_sdn_01', 'VIEW');
  const newAdminAllowed = registry.accessAcademicData('admin.baru.sdn01@gmail.com', 'tenant_sdn_01', 'VIEW');

  const statsA = registry.getInstitutionStats('tenant_sdn_01');
  const statsB = registry.getInstitutionStats('tenant_smp_02');

  const checks = {
    superAdminBootstrapWithoutStaticAdminEmails: boot.allowed && instA.allowed && instB.allowed,
    dynamicAdministratorProvisioning: provAdminA.allowed && provAdminB.allowed,
    gmailAliasAndMultiRoleBlocked:
      !aliasCollision.allowed &&
      aliasCollision.code === 'SINGLE_ROLE_INVARIANT_VIOLATION' &&
      !superAdminAsTeacher.allowed,
    superAdminBlockedAllAcademicPathsD46: {
      VIEW: !saView.allowed && saView.code === 'D46_SUPER_ADMIN_ACADEMIC_FORBIDDEN',
      SEARCH: !saSearch.allowed && saSearch.code === 'D46_SUPER_ADMIN_ACADEMIC_FORBIDDEN',
      EXPORT: !saExport.allowed && saExport.code === 'D46_SUPER_ADMIN_ACADEMIC_FORBIDDEN',
      MUTATE: !saMutate.allowed && saMutate.code === 'D46_SUPER_ADMIN_ACADEMIC_FORBIDDEN',
      allBlocked: !saView.allowed && !saSearch.allowed && !saExport.allowed && !saMutate.allowed,
    },
    tenantAFilledTo100Accounts: kepsekA.allowed && tenantAGuruSuccess === 98 && statsA?.accountCount === 100,
    tenantA101stAccountRejected:
      !account101A.allowed && account101A.code === 'INSTITUTION_ACCOUNT_LIMIT_REACHED',
    tenantBIndependent100Accounts: kepsekB.allowed && tenantBGuruSuccess === 98 && statsB?.accountCount === 100,
    crossTenantProvisioningBlocked:
      !crossTenantProv.allowed && crossTenantProv.code === 'TENANT_ISOLATION_VIOLATION',
    crossTenantAcademicReadBlocked:
      !crossTenantRead.allowed &&
      crossTenantRead.code === 'TENANT_ISOLATION_VIOLATION' &&
      ownTenantRead.allowed,
    administratorHandoverAuditedAndOldRevoked:
      handover.allowed &&
      handover.requiresAuthTokenRevocation === true &&
      !oldAdminBlocked.allowed &&
      oldAdminBlocked.code === 'ACCOUNT_NOT_ACTIVE' &&
      newAdminAllowed.allowed,
  };

  const allPrototypeChecksPassed =
    checks.superAdminBootstrapWithoutStaticAdminEmails &&
    checks.dynamicAdministratorProvisioning &&
    checks.gmailAliasAndMultiRoleBlocked &&
    checks.superAdminBlockedAllAcademicPathsD46.allBlocked &&
    checks.tenantAFilledTo100Accounts &&
    checks.tenantA101stAccountRejected &&
    checks.tenantBIndependent100Accounts &&
    checks.crossTenantProvisioningBlocked &&
    checks.crossTenantAcademicReadBlocked &&
    checks.administratorHandoverAuditedAndOldRevoked;

  return {
    baseline: 'TAMS v2.4 Scope (D-49 + O-13)',
    maxAccountsPerInstitution: MAX_ACCOUNTS_PER_INSTITUTION,
    checks,
    metrics: {
      tenantAAccountCount: statsA?.accountCount ?? 0,
      tenantBAccountCount: statsB?.accountCount ?? 0,
      totalMultiTenantAccounts: (statsA?.accountCount ?? 0) + (statsB?.accountCount ?? 0),
      provisioning200AccountsMs,
      lookup1000CallsMs,
      avgLookupMicros: Number(((lookup1000CallsMs * 1000) / 1000).toFixed(2)),
      auditEntriesRecorded: registry.getAuditCount(),
    },
    starterTierTechnicalBlockers: [
      'Persistensi registri platform O-13 & transaksi atomik batas 100 akun dari server (firebase-admin) masih BLOCKED di Starter Tier tanpa IAM/Cloud Billing.',
      'Revokasi paksa sesi ID Token Firebase saat handover/suspend Administrator (auth.revokeRefreshTokens + verifyIdToken(t, true)) masih BLOCKED di Starter Tier tanpa roles/firebaseauth.admin.',
      'Jika memilih Opsi A (Firestore Client Rules tanpa billing), batas 100 akun harus ditegakkan via dokumen counter atomik yang divalidasi Rules dan isolasi tenant via path /institutions/{tenantId}/..., namun tidak dapat merevokasi JWT secara instan di layer Auth.',
    ],
    allPrototypeChecksPassed,
  };
}
