import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { exportJWK, generateKeyPair, importJWK, jwtVerify, SignJWT } from 'jose';
import { normalizeEmailKey } from '../server/auth';

interface SignedGovernancePolicyClaims {
  policyVersion: number;
  installationId: string;
  firebaseProjectId: string;
  maxAccounts: number;
  activeAdminEmailKey: string;
  revokedEmailKeys: string[];
  installationStatus: 'ACTIVE' | 'SUSPENDED';
}

/**
 * Standalone Phase 0 PoC for Alternative C (Hybrid Central Registry + Local Enforcement):
 * Proves that a Central Registry can issue asymmetric EdDSA-signed governance bundles
 * (Admin handover, configurable maxAccounts, suspension) verified by each separate
 * local installation using ONLY a pinned public JWK — ZERO cross-project IAM,
 * ZERO shared secrets, and ZERO academic data exposure to the Central Registry.
 *
 * NOTE: This PoC validates ONLY the cryptographic cross-project control plane boundary.
 * It does NOT resolve Starter Tier local Firestore Admin SDK IAM restrictions.
 */
async function main() {
  const { publicKey, privateKey } = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
  const publicJwk = await exportJWK(publicKey);
  publicJwk.kid = 'tams-central-registry-key-2026-01';
  publicJwk.alg = 'EdDSA';

  const localPinnedPublicKey = await importJWK(publicJwk, 'EdDSA');

  async function signPolicyFromCentralRegistry(claims: SignedGovernancePolicyClaims): Promise<string> {
    return new SignJWT({ ...claims })
      .setProtectedHeader({ alg: 'EdDSA', kid: publicJwk.kid })
      .setIssuer('https://tams-central-registry.poc.invalid')
      .setAudience(claims.installationId)
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(privateKey);
  }

  // Local installation state (School A: separate Firebase Project)
  const localInstallationId = 'inst_sdn_01';
  let localPolicyVersion = 0;
  let localActiveAdmin = '';
  let localMaxAccounts = 100;
  let localRevokedSet = new Set<string>();

  async function verifyAndApplyOnLocalInstallation(token: string, expectedInstallationId: string) {
    const { payload } = await jwtVerify(token, localPinnedPublicKey, {
      issuer: 'https://tams-central-registry.poc.invalid',
      audience: expectedInstallationId,
      algorithms: ['EdDSA'],
    });

    const p = payload as unknown as SignedGovernancePolicyClaims;
    if (typeof p.policyVersion !== 'number' || p.policyVersion <= localPolicyVersion) {
      throw new Error('REPLAY_OR_STALE_POLICY_VERSION');
    }
    if (typeof p.maxAccounts !== 'number' || p.maxAccounts < 1 || p.maxAccounts > 500) {
      throw new Error('INVALID_MAX_ACCOUNTS');
    }

    localPolicyVersion = p.policyVersion;
    localActiveAdmin = p.activeAdminEmailKey;
    localMaxAccounts = p.maxAccounts;
    localRevokedSet = new Set(p.revokedEmailKeys);
    return p;
  }

  const t0 = performance.now();

  // 1. Initial dynamic Admin provisioning & default 100-account policy for School A
  const v1Token = await signPolicyFromCentralRegistry({
    policyVersion: 1,
    installationId: 'inst_sdn_01',
    firebaseProjectId: 'proj-school-a-separate',
    maxAccounts: 100,
    activeAdminEmailKey: normalizeEmailKey('admin.lama.sdn01@gmail.com'),
    revokedEmailKeys: [],
    installationStatus: 'ACTIVE',
  });
  const appliedV1 = await verifyAndApplyOnLocalInstallation(v1Token, localInstallationId);
  assert.equal(appliedV1.policyVersion, 1);
  assert.equal(localMaxAccounts, 100);
  assert.equal(localActiveAdmin, 'adminlamasdn01@gmail.com');

  // 2. Cross-tenant / cross-project isolation: Policy signed for School A MUST fail on School B
  let crossProjectRejected = false;
  try {
    await verifyAndApplyOnLocalInstallation(v1Token, 'inst_smp_02');
  } catch {
    crossProjectRejected = true;
  }
  assert.equal(crossProjectRejected, true);

  // 3. Tamper detection: Modifying maxAccounts or activeAdminEmailKey in payload MUST fail signature check
  const parts = v1Token.split('.');
  const forgedPayload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8')) as Record<string, unknown>;
  forgedPayload.maxAccounts = 9999;
  forgedPayload.policyVersion = 2;
  const tamperedToken = `${parts[0]}.${Buffer.from(JSON.stringify(forgedPayload)).toString('base64url')}.${parts[2]}`;
  let tamperedRejected = false;
  try {
    await verifyAndApplyOnLocalInstallation(tamperedToken, localInstallationId);
  } catch {
    tamperedRejected = true;
  }
  assert.equal(tamperedRejected, true);

  // 4. Administrator Handover + Configurable Capacity (100 -> 125) + Immediate Revocation Check
  const v2Token = await signPolicyFromCentralRegistry({
    policyVersion: 2,
    installationId: 'inst_sdn_01',
    firebaseProjectId: 'proj-school-a-separate',
    maxAccounts: 125,
    activeAdminEmailKey: normalizeEmailKey('admin.baru.sdn01@gmail.com'),
    revokedEmailKeys: [normalizeEmailKey('admin.lama.sdn01@gmail.com')],
    installationStatus: 'ACTIVE',
  });
  const appliedV2 = await verifyAndApplyOnLocalInstallation(v2Token, localInstallationId);
  assert.equal(appliedV2.policyVersion, 2);
  assert.equal(localMaxAccounts, 125);
  assert.equal(localActiveAdmin, 'adminbarusdn01@gmail.com');
  assert.equal(localRevokedSet.has('adminlamasdn01@gmail.com'), true);

  // 5. Anti-replay: Re-applying v1Token after v2Token MUST be rejected
  let replayRejected = false;
  try {
    await verifyAndApplyOnLocalInstallation(v1Token, localInstallationId);
  } catch (err) {
    replayRejected = err instanceof Error && err.message === 'REPLAY_OR_STALE_POLICY_VERSION';
  }
  assert.equal(replayRejected, true);

  // 6. Benchmark 100 verifications
  const vStart = performance.now();
  for (let i = 0; i < 100; i++) {
    await jwtVerify(v2Token, localPinnedPublicKey, {
      issuer: 'https://tams-central-registry.poc.invalid',
      audience: localInstallationId,
      algorithms: ['EdDSA'],
    });
  }
  const verify100Ms = Number((performance.now() - vStart).toFixed(2));
  const totalMs = Number((performance.now() - t0).toFixed(2));

  console.log(
    JSON.stringify(
      {
        poc: 'O-13 Alternative C Cross-Project Ed25519 Signed Governance Policy',
        zeroCrossProjectIamRequired: true,
        zeroAcademicDataInRegistry: true,
        checks: {
          initialPolicyVerifiedAndApplied: true,
          crossProjectAudienceRejected: crossProjectRejected,
          tamperedPayloadSignatureRejected: tamperedRejected,
          handoverAndConfigurableCapacityApplied: localMaxAccounts === 125 && localRevokedSet.has('adminlamasdn01@gmail.com'),
          stalePolicyVersionReplayRejected: replayRejected,
        },
        metrics: {
          totalSuiteMs: totalMs,
          verify100SignaturesMs: verify100Ms,
          avgVerifyMs: Number((verify100Ms / 100).toFixed(3)),
          signedTokenBytes: v2Token.length,
        },
        scopeBoundaryWarning:
          'PoC ini HANYA membuktikan distribusi kebijakan terverifikasi lintas Firebase Project tanpa IAM lintas proyek. Persistensi lokal via firebase-admin tetap BLOCKED pada Starter Tier tanpa billing.',
        status: 'PASS_CRYPTO_LAYER_ONLY',
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('O-13 CRYPTO POC FAILED:', err);
  process.exit(1);
});
