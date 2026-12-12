const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCOPES = [
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

const BACKUP_FILE_NAME = 'anantlibrary-backup.json';
const CONNECTED_FLAG_KEY = 'anant_gdrive_connected';
const PROFILE_STORAGE_KEY = 'anant_gdrive_profile';
const TOKEN_STORAGE_KEY = 'anant_gdrive_token_cache';

let tokenClient = null;

export function isDriveLinked() {
  return localStorage.getItem(CONNECTED_FLAG_KEY) === 'true';
}

export function getSavedDriveProfile() {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
}

function getCachedValidToken() {
  try {
    const raw = JSON.parse(localStorage.getItem(TOKEN_STORAGE_KEY) || 'null');
    if (raw?.accessToken && raw?.expiresAt && Date.now() < raw.expiresAt - 60_000) {
      return raw.accessToken;
    }
  } catch {
    // ignore
  }
  return null;
}

function setCachedToken(accessToken, expiresInSec = 3500) {
  localStorage.setItem(
    TOKEN_STORAGE_KEY,
    JSON.stringify({
      accessToken,
      expiresAt: Date.now() + Number(expiresInSec) * 1000,
    })
  );
}

function clearCachedToken() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function disconnectGoogleDrive() {
  clearCachedToken();
  localStorage.removeItem(CONNECTED_FLAG_KEY);
  localStorage.removeItem(PROFILE_STORAGE_KEY);
  localStorage.removeItem('anant_last_cloud_sync');
}

async function fetchAndCacheUserProfile(token) {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const profile = {
      name: data.name || 'Google User',
      email: data.email || '',
      picture: data.picture || '',
    };
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    return profile;
  } catch {
    return null;
  }
}

export function initGoogleDriveAuth() {
  return new Promise((resolve, reject) => {
    if (!CLIENT_ID) {
      reject(new Error('Missing VITE_GOOGLE_CLIENT_ID in .env'));
      return;
    }
    if (!window.google?.accounts?.oauth2) {
      reject(new Error('Google Identity Services script not loaded yet.'));
      return;
    }
    if (!tokenClient) {
      tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPES,
        callback: () => {},
      });
    }
    resolve(tokenClient);
  });
}

/**
 * Connect Google Drive without triggering popup on page reloads
 */
export function connectGoogleDrive({ silent = false } = {}) {
  return new Promise(async (resolve, reject) => {
    try {
      // 1. Reuse cached valid token across page reloads (no popup!)
      const cached = getCachedValidToken();
      if (cached) {
        resolve(cached);
        return;
      }

      await initGoogleDriveAuth();
      const savedProfile = getSavedDriveProfile();

      tokenClient.callback = async (response) => {
        if (response.error) {
          reject(new Error(response.error_description || response.error));
          return;
        }
        if (!response.scope || !response.scope.includes('drive.appdata')) {
          reject(new Error('Google Drive App Data permission not granted.'));
          return;
        }

        setCachedToken(response.access_token, response.expires_in || 3500);
        localStorage.setItem(CONNECTED_FLAG_KEY, 'true');

        if (!savedProfile || !silent) {
          await fetchAndCacheUserProfile(response.access_token);
        }

        resolve(response.access_token);
      };

      // 2. For background sync, pass login_hint + prompt:'none' so Google NEVER opens a popup
      tokenClient.requestAccessToken({
        prompt: silent ? 'none' : 'consent',
        ...(savedProfile?.email ? { hint: savedProfile.email } : {}),
      });
    } catch (err) {
      reject(err);
    }
  });
}

async function parseGoogleApiError(res, fallbackMsg) {
  try {
    const errData = await res.json();
    const apiMsg = errData?.error?.message;
    if (apiMsg) return `${fallbackMsg}: ${apiMsg}`;
  } catch {
    // ignore
  }
  return `${fallbackMsg} (HTTP ${res.status})`;
}

async function findBackupFileMeta(token) {
  const query = encodeURIComponent(`name='${BACKUP_FILE_NAME}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (!res.ok) {
    if (res.status === 401) clearCachedToken();
    const err = new Error(await parseGoogleApiError(res, 'Drive API Error'));
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  return data.files?.[0] || null;
}

export async function backupToGoogleDrive(payloadObject, { silent = false } = {}) {
  let token = await connectGoogleDrive({ silent });
  let existingFile;

  try {
    existingFile = await findBackupFileMeta(token);
  } catch (err) {
    if ((err.status === 401 || err.status === 403) && !silent) {
      clearCachedToken();
      token = await connectGoogleDrive({ silent: false });
      existingFile = await findBackupFileMeta(token);
    } else {
      throw err;
    }
  }

  const metadata = {
    name: BACKUP_FILE_NAME,
    mimeType: 'application/json',
    ...(existingFile ? {} : { parents: ['appDataFolder'] }),
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', new Blob([JSON.stringify(payloadObject)], { type: 'application/json' }));

  const uploadUrl = existingFile
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFile.id}?uploadType=multipart`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

  const res = await fetch(uploadUrl, {
    method: existingFile ? 'PATCH' : 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  if (!res.ok) {
    if (res.status === 401) clearCachedToken();
    throw new Error(await parseGoogleApiError(res, 'Backup upload failed'));
  }

  const result = await res.json();
  const syncedAt = new Date().toISOString();
  localStorage.setItem('anant_last_cloud_sync', syncedAt);

  return { fileId: result.id, syncedAt };
}

export async function restoreFromGoogleDrive({ silent = false } = {}) {
  const token = await connectGoogleDrive({ silent });
  const existingFile = await findBackupFileMeta(token);

  if (!existingFile) {
    return null;
  }

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${existingFile.id}?alt=media`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (!res.ok) {
    if (res.status === 401) clearCachedToken();
    throw new Error(await parseGoogleApiError(res, 'Failed to download backup'));
  }

  const data = await res.json();
  return {
    data,
    modifiedTime: existingFile.modifiedTime,
  };
}