import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';

export type TamsRole = 'SUPER_ADMIN' | 'ADMINISTRATOR' | 'KEPALA_SEKOLAH' | 'GURU';
export type AccountStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';
export type InstitutionLevel = 'PAUD' | 'SD' | 'SMP' | 'SMA';
export type AssignmentType = 'KELAS' | 'MAPEL' | 'WALI';

export interface VerifiedUserContext {
  uid: string;
  email: string;
  emailKey: string;
  emailVerified: boolean;
  name: string;
  role: TamsRole;
  status: AccountStatus;
  issuedAt: number;
  expiresAt: number;
}

export interface AuthenticatedRequest extends Request {
  verifiedUser?: VerifiedUserContext;
}

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
  authDomain?: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig: FirebaseAppletConfig = JSON.parse(
  fs.readFileSync(configPath, 'utf-8')
) as FirebaseAppletConfig;

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';

// Google's official public JWK Set for Firebase Auth ID Tokens (requires zero IAM)
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

// 5-minute negative cache for rejected/unverified tokens (TAMS §5.5 quota protection)
const negativeTokenCache = new Map<string, number>();
const NEGATIVE_CACHE_TTL_MS = 5 * 60 * 1000;

export function normalizeEmailKey(email: string): string {
  const lower = email.trim().toLowerCase();
  const [localPart, domain] = lower.split('@');
  if (!localPart || !domain) return lower;
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const withoutPlus = localPart.split('+')[0];
    const withoutDots = withoutPlus.replace(/\./g, '');
    return `${withoutDots}@gmail.com`;
  }
  return lower;
}

// Phase 0 PoC in-memory dummy registry (not production account storage — O-13 remains open)
const POC_ACCOUNTS = new Map<string, { role: TamsRole; status: AccountStatus }>([
  [normalizeEmailKey('miewahyoedi@gmail.com'), { role: 'ADMINISTRATOR', status: 'ACTIVE' }],
]);

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUserContext> {
  if (!idToken || idToken.length > 8192) {
    throw new Error('Invalid token format');
  }

  const cachedFailure = negativeTokenCache.get(idToken.slice(-24));
  if (cachedFailure && Date.now() < cachedFailure) {
    throw new Error('Token rejected (cached invalid signature)');
  }

  try {
    const { payload } = await jwtVerify(idToken, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
      algorithms: ['RS256'],
    });

    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    const email = typeof payload.email === 'string' ? payload.email : '';
    const emailVerified = payload.email_verified === true;
    const name = typeof payload.name === 'string' ? payload.name : email;

    if (!uid || !email || !emailVerified) {
      throw new Error('Verified email identity is required');
    }

    const emailKey = normalizeEmailKey(email);
    const accountEntry = POC_ACCOUNTS.get(emailKey) ?? {
      role: 'GURU' as TamsRole,
      status: 'PENDING' as AccountStatus,
    };

    return {
      uid,
      email,
      emailKey,
      emailVerified,
      name,
      role: accountEntry.role,
      status: accountEntry.status,
      issuedAt: typeof payload.iat === 'number' ? payload.iat : 0,
      expiresAt: typeof payload.exp === 'number' ? payload.exp : 0,
    };
  } catch (error) {
    if (negativeTokenCache.size > 500) {
      negativeTokenCache.clear();
    }
    negativeTokenCache.set(idToken.slice(-24), Date.now() + NEGATIVE_CACHE_TTL_MS);
    throw error;
  }
}

export async function requireVerifiedAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required',
      code: 'AUTH_MISSING_TOKEN',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const verifiedUser = await verifyFirebaseIdToken(token);
    req.verifiedUser = verifiedUser;
    next();
  } catch {
    res.status(401).json({
      error: 'Authentication failed',
      code: 'AUTH_INVALID_TOKEN',
    });
  }
}

export function requireActiveAccount(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.verifiedUser) {
    res.status(401).json({ error: 'Authentication required', code: 'AUTH_MISSING_USER' });
    return;
  }
  if (req.verifiedUser.status !== 'ACTIVE') {
    res.status(403).json({
      error: 'Account is not active',
      code: 'ACCOUNT_NOT_ACTIVE',
      status: req.verifiedUser.status,
    });
    return;
  }
  next();
}

export function evaluateRbacAccess(
  role: TamsRole,
  resource: 'ACADEMIC_STUDENT_DATA' | 'PLATFORM_PROVISIONING' | 'INSTITUTION_BACKUP' | 'APPROVE_GRADUATION'
): { allowed: boolean; reason: string } {
  switch (resource) {
    case 'ACADEMIC_STUDENT_DATA':
      if (role === 'SUPER_ADMIN') {
        return {
          allowed: false,
          reason: 'D-46: SUPER_ADMIN dilarang mutlak mengakses data siswa dan data akademik lembaga.',
        };
      }
      return {
        allowed: true,
        reason: `Peran ${role} diizinkan mengakses data akademik sesuai cakupan lembaga/penugasan.`,
      };
    case 'PLATFORM_PROVISIONING':
      return role === 'SUPER_ADMIN'
        ? { allowed: true, reason: 'D-45: SUPER_ADMIN berwenang mengelola instalasi dan penetapan Administrator.' }
        : { allowed: false, reason: `Peran ${role} tidak memiliki kewenangan tingkat platform.` };
    case 'INSTITUTION_BACKUP':
      return role === 'ADMINISTRATOR'
        ? { allowed: true, reason: 'D-24/D-34: ADMINISTRATOR berwenang menjalankan backup dan pemulihan lembaga.' }
        : { allowed: false, reason: `Peran ${role} tidak diizinkan menjalankan backup lembaga.` };
    case 'APPROVE_GRADUATION':
      return role === 'KEPALA_SEKOLAH'
        ? { allowed: true, reason: '§6.2/§10.9: KEPALA_SEKOLAH berwenang memberi persetujuan kelulusan.' }
        : { allowed: false, reason: `Peran ${role} tidak berwenang menyetujui kelulusan.` };
  }
}

export function validateAssignmentForLevel(
  level: InstitutionLevel,
  assignmentType: AssignmentType
): { valid: boolean; reason: string } {
  if (level === 'PAUD' && assignmentType !== 'KELAS') {
    return {
      valid: false,
      reason: `D-39: Instalasi jenjang PAUD hanya mengizinkan penugasan KELAS. Nilai '${assignmentType}' ditolak di server.`,
    };
  }
  return {
    valid: true,
    reason: `Penugasan '${assignmentType}' valid untuk jenjang '${level}'.`,
  };
}

export function requireRoles(allowedRoles: TamsRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.verifiedUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!allowedRoles.includes(req.verifiedUser.role)) {
      res.status(403).json({
        error: 'Insufficient role permissions',
        code: 'RBAC_FORBIDDEN',
      });
      return;
    }
    next();
  };
}
