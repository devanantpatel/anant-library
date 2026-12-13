import crypto from 'crypto';

const COOKIE_NAME = 'anant_admin_session';

function getSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PIN || 'fallback-dev-secret-change-me';
}

export function createAdminToken(email) {
  const payload = JSON.stringify({
    email: email.toLowerCase(),
    exp: Date.now() + 12 * 60 * 60 * 1000, // 12 hours session
  });
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminRequest(req) {
  const cookieHeader = req.headers?.cookie || '';
  const match = cookieHeader
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE_NAME}=`));

  const token = match ? match.slice(COOKIE_NAME.length + 1) : req.headers?.['x-admin-token'];
  if (!token || !token.includes('.')) return null;

  const [encoded, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  if (sig !== expectedSig) return null;

  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!data.exp || Date.now() > data.exp) return null;
    const allowedEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    if (allowedEmail && data.email !== allowedEmail) return null;
    return data;
  } catch {
    return null;
  }
}

export function setAdminCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production';
  const cookie = `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200${
    isProd ? '; Secure' : ''
  }`;
  res.setHeader('Set-Cookie', cookie);
}

export function clearAdminCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
}

export async function verifyGoogleAccessToken(accessToken) {
  if (!accessToken) return null;
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const profile = await res.json();
  if (!profile?.email) return null;
  return {
    email: profile.email.toLowerCase(),
    name: profile.name || profile.email.split('@')[0],
    picture: profile.picture || '',
  };
}