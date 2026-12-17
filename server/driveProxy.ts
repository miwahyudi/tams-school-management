import type { Response } from 'express';
import type { AuthenticatedRequest } from './auth';

const ALLOWED_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FORBIDDEN_BROAD_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
];

function extractDriveToken(req: AuthenticatedRequest): string | null {
  const token = req.headers['x-drive-access-token'];
  if (typeof token !== 'string' || !token.trim() || token.length > 4096) {
    return null;
  }
  return token.trim();
}

export async function handleVerifyDriveScope(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const accessToken = extractDriveToken(req);
  if (!accessToken) {
    res.status(400).json({
      error: 'Missing X-Drive-Access-Token header (obtain via Google Sign-In first).',
    });
    return;
  }

  try {
    // Use POST form body so the token never appears in URL query logs
    const form = new URLSearchParams({ access_token: accessToken });
    const infoRes = await fetch('https://oauth2.googleapis.com/tokeninfo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });

    if (!infoRes.ok) {
      res.status(401).json({
        error: 'Google Drive access token is invalid or expired. Please sign in again.',
      });
      return;
    }

    const info = (await infoRes.json()) as {
      scope?: string;
      expires_in?: string;
      email?: string;
    };

    const grantedScopes = (info.scope || '').split(/\s+/).filter(Boolean);
    const hasDriveFile = grantedScopes.includes(ALLOWED_DRIVE_SCOPE);
    const forbiddenDetected = grantedScopes.filter(
      (s) =>
        FORBIDDEN_BROAD_SCOPES.includes(s) ||
        (s.includes('googleapis.com/auth/drive') && s !== ALLOWED_DRIVE_SCOPE)
    );

    res.json({
      verified: hasDriveFile && forbiddenDetected.length === 0,
      hasDriveFileScope: hasDriveFile,
      forbiddenBroadScopesDetected: forbiddenDetected,
      grantedScopes,
      expiresInSeconds: Number(info.expires_in || 0),
      tokenStoredOnServer: false,
    });
  } catch {
    res.status(502).json({ error: 'Failed to verify Google OAuth tokeninfo endpoint.' });
  }
}

export async function handleDriveCreateAndRead(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const accessToken = extractDriveToken(req);
  if (!accessToken) {
    res.status(400).json({ error: 'Missing X-Drive-Access-Token header.' });
    return;
  }

  const boundary = 'tams_phase0_boundary_' + Date.now();
  const fileName = `TAMS_Phase0_Dummy_${Date.now()}.txt`;
  const dummyBody = `TAMS Phase 0 Drive PoC\nScope: drive.file\nTimestamp: ${new Date().toISOString()}\nData: DUMMY_ONLY`;

  const metadata = JSON.stringify({
    name: fileName,
    mimeType: 'text/plain',
    description: 'TAMS Phase 0 temporary PoC verification file (dummy data).',
  });

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    '',
    dummyBody,
    `--${boundary}--`,
  ].join('\r\n');

  try {
    // 1. Create dummy file using drive.file scope
    const createRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,createdTime',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      }
    );

    if (!createRes.ok) {
      const errText = await createRes.text();
      res.status(createRes.status).json({
        error: 'Gagal membuat berkas uji di Google Drive.',
        details: errText.slice(0, 300),
      });
      return;
    }

    const created = (await createRes.json()) as {
      id: string;
      name: string;
      mimeType: string;
      createdTime: string;
    };

    // 2. Read back file content to verify drive.file read access on app-created file
    const readRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(created.id)}?alt=media`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!readRes.ok) {
      res.status(readRes.status).json({
        error: 'Berkas dibuat tetapi gagal dibaca ulang dari Google Drive.',
        createdFile: created,
      });
      return;
    }

    const readContent = await readRes.text();

    res.json({
      created: true,
      readVerified: readContent === dummyBody,
      file: created,
      contentPreview: readContent,
      tokenStoredOnServer: false,
    });
  } catch {
    res.status(502).json({ error: 'Network error communicating with Google Drive API.' });
  }
}

export async function handleDriveDeleteFile(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const accessToken = extractDriveToken(req);
  if (!accessToken) {
    res.status(400).json({ error: 'Missing X-Drive-Access-Token header.' });
    return;
  }

  const rawFileId = req.params.fileId;
  const fileId = typeof rawFileId === 'string' ? rawFileId : '';
  if (!fileId || !/^[a-zA-Z0-9_-]{5,128}$/.test(fileId)) {
    res.status(400).json({ error: 'Invalid Google Drive file ID format.' });
    return;
  }

  const body = req.body as { confirmDelete?: boolean } | undefined;
  if (body?.confirmDelete !== true) {
    res.status(400).json({
      error: 'Explicit user confirmation (confirmDelete: true) is required before deleting Drive files.',
    });
    return;
  }

  try {
    const deleteRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!deleteRes.ok && deleteRes.status !== 204) {
      const errText = await deleteRes.text();
      res.status(deleteRes.status).json({
        error: 'Gagal menghapus berkas uji dari Google Drive.',
        details: errText.slice(0, 300),
      });
      return;
    }

    // Verify deletion by attempting to read file metadata back (expect HTTP 404 Not Found)
    const verifyRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,trashed`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    let verifiedGone = verifyRes.status === 404;
    if (verifyRes.ok) {
      const meta = (await verifyRes.json()) as { trashed?: boolean };
      verifiedGone = meta.trashed === true;
    }

    res.json({
      deleted: true,
      fileId,
      httpStatus: deleteRes.status,
      postDeleteVerifyStatus: verifyRes.status,
      verifiedGone,
    });
  } catch {
    res.status(502).json({ error: 'Network error deleting file from Google Drive API.' });
  }
}
