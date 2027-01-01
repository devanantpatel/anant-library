import { useState, useEffect, useCallback } from 'react';

const USER_STORAGE_KEY = 'anant_library_user_profile_v1';
const TOKEN_STORAGE_KEY = 'anant_library_google_token_v1';
const ADMIN_TOKEN_STORAGE_KEY = 'anant_library_admin_token_v1';

export function useUserSession() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(USER_STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [googleToken, setGoogleToken] = useState(() => {
    try {
      const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!raw) return '';
      const parsed = JSON.parse(raw);
      return parsed.exp > Date.now() ? parsed.token : '';
    } catch {
      return '';
    }
  });

  const [adminToken, setAdminToken] = useState(() => {
    try {
      return localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const persistUser = useCallback((profile) => {
    setUser(profile);
    if (profile) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  }, []);

  const persistToken = useCallback((token, expiresInSec = 3500) => {
    setGoogleToken(token);
    if (token) {
      localStorage.setItem(
        TOKEN_STORAGE_KEY,
        JSON.stringify({ token, exp: Date.now() + expiresInSec * 1000 })
      );
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  }, []);

  const persistAdminToken = useCallback((token) => {
    const val = token || '';
    setAdminToken(val);
    if (val) {
      localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, val);
    } else {
      localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    if (!user?.email) return;
    fetch(`/api/user-auth?action=me&email=${encodeURIComponent(user.email)}`, {
      credentials: 'include',
    })
      .then(async (res) => {
        const data = await res.json();
        if (res.status === 403 || data.blocked) {
          persistUser(null);
          persistToken('');
          persistAdminToken('');
          setAuthError('Your account has been blocked by the admin.');
        } else if (res.ok && data.user) {
          persistUser(data.user);
          if (data.adminToken) persistAdminToken(data.adminToken);
        }
      })
      .catch(() => {});
  }, [persistUser, persistToken, persistAdminToken]);

  const loginWithEmail = useCallback(
    async ({ email, password }) => {
      setAuthLoading(true);
      setAuthError('');
      try {
        const res = await fetch('/api/user-auth', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'email-login', email, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Login failed');
        persistUser(data.user);
        if (data.adminToken) persistAdminToken(data.adminToken);
        return data.user;
      } catch (err) {
        setAuthError(err.message);
        throw err;
      } finally {
        setAuthLoading(false);
      }
    },
    [persistUser, persistAdminToken]
  );

  const registerWithEmail = useCallback(
    async ({ full_name, email, password }) => {
      setAuthLoading(true);
      setAuthError('');
      try {
        const res = await fetch('/api/user-auth', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'email-register', full_name, email, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Registration failed');
        persistUser(data.user);
        if (data.adminToken) persistAdminToken(data.adminToken);
        return data.user;
      } catch (err) {
        setAuthError(err.message);
        throw err;
      } finally {
        setAuthLoading(false);
      }
    },
    [persistUser, persistAdminToken]
  );

  const signInWithGoogle = useCallback(() => {
    setAuthError('');
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId || !window.google?.accounts?.oauth2) {
      setAuthError('Google Sign-In SDK not loaded yet. Please refresh and try again.');
      return;
    }

    setAuthLoading(true);
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile https://www.googleapis.com/auth/drive.file',
      callback: async (tokenResponse) => {
        if (tokenResponse.error || !tokenResponse.access_token) {
          setAuthLoading(false);
          setAuthError('Google login cancelled or failed.');
          return;
        }

        try {
          persistToken(tokenResponse.access_token, Number(tokenResponse.expires_in || 3500));
          const res = await fetch('/api/user-auth', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'google-login',
              googleAccessToken: tokenResponse.access_token,
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Login failed');
          persistUser(data.user);
          if (data.adminToken) persistAdminToken(data.adminToken);
        } catch (err) {
          setAuthError(err.message);
        } finally {
          setAuthLoading(false);
        }
      },
    });

    tokenClient.requestAccessToken({ prompt: 'select_account' });
  }, [persistToken, persistUser, persistAdminToken]);

  const updateProfile = useCallback(
    async (updates) => {
      if (!user?.email) throw new Error('Not signed in');
      setAuthLoading(true);
      setAuthError('');
      try {
        const res = await fetch('/api/user-auth', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update-profile',
            googleAccessToken: googleToken || undefined,
            email: user.email,
            ...updates,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Profile update failed');
        persistUser(data.user);
        return data.user;
      } catch (err) {
        setAuthError(err.message);
        throw err;
      } finally {
        setAuthLoading(false);
      }
    },
    [googleToken, user, persistUser]
  );

  const linkUserGoogleDrive = useCallback(async () => {
    if (!googleToken || !user) {
      signInWithGoogle();
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      const q = encodeURIComponent(
        "name='AnantLibrary_Uploads' and mimeType='application/vnd.google-apps.folder' and trashed=false"
      );
      const searchRes = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`,
        { headers: { Authorization: `Bearer ${googleToken}` } }
      );
      const searchData = await searchRes.json();
      let folderId = searchData.files?.[0]?.id;

      if (!folderId) {
        const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${googleToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: 'AnantLibrary_Uploads',
            mimeType: 'application/vnd.google-apps.folder',
          }),
        });
        const folder = await createRes.json();
        if (!folder.id) throw new Error('Could not create Google Drive folder');
        folderId = folder.id;
      }

      await updateProfile({
        full_name: user.full_name,
        username: user.username,
        bio: user.bio,
        linked_drive_email: user.email,
        linked_drive_folder_id: folderId,
      });
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }, [googleToken, user, signInWithGoogle, updateProfile]);

  const logout = useCallback(() => {
    persistUser(null);
    persistToken('');
    persistAdminToken('');
    setAuthError('');
    fetch('/api/user-auth', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    }).catch(() => {});
  }, [persistUser, persistToken, persistAdminToken]);

  return {
    user,
    googleToken,
    adminToken,
    authLoading,
    authError,
    loginWithEmail,
    registerWithEmail,
    signInWithGoogle,
    updateProfile,
    linkUserGoogleDrive,
    logout,
  };
}