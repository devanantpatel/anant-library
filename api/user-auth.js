import crypto from 'crypto';
import { getSql } from './_db.js';
import {
  verifyGoogleAccessToken,
  createAdminToken,
  setAdminCookie,
  clearAdminCookie,
} from './_auth.js';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const keyBuffer = Buffer.from(key, 'hex');
  const derivedKey = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedKey.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedKey);
}

function sanitizeUser(row) {
  if (!row) return null;
  const { password_hash, ...safe } = row;
  return {
    ...safe,
    has_password: Boolean(password_hash),
  };
}

function issueAdminSessionIfApplicable(res, userRow) {
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const rowEmail = String(userRow?.email || '').trim().toLowerCase();
  const isAdmin =
    userRow?.role === 'admin' || (adminEmail && rowEmail === adminEmail);

  if (isAdmin && rowEmail) {
    const token = createAdminToken(rowEmail);
    setAdminCookie(res, token);
    return token;
  }

  clearAdminCookie(res);
  return '';
}

export default async function handler(req, res) {
  const sql = getSql();
  const action = req.query?.action || req.body?.action;

  try {
    if (req.method === 'POST' && action === 'logout') {
      clearAdminCookie(res);
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'POST' && action === 'email-register') {
      const { full_name, email, password } = req.body || {};
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanName = String(full_name || '').trim();

      if (!cleanName || !cleanEmail || !password || password.length < 6) {
        return res
          .status(400)
          .json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
      }

      const existing = await sql`SELECT id FROM library_users WHERE email = ${cleanEmail} LIMIT 1`;
      if (existing.length > 0) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
      const isAdminEmail = adminEmail && cleanEmail === adminEmail;
      const baseUsername = cleanEmail.split('@')[0].replace(/[^a-z0-9_]/gi, '').toLowerCase();
      const uniqueUsername = `${baseUsername}_${Math.floor(100 + Math.random() * 900)}`;
      const pwdHash = hashPassword(password);

      const created = await sql`
        INSERT INTO library_users (email, username, full_name, password_hash, role, status)
        VALUES (${cleanEmail}, ${uniqueUsername}, ${cleanName}, ${pwdHash}, ${isAdminEmail ? 'admin' : 'user'}, 'active')
        RETURNING *
      `;
      const safeUser = sanitizeUser(created[0]);
      const adminToken = issueAdminSessionIfApplicable(res, safeUser);
      return res.status(200).json({
        user: safeUser,
        ...(adminToken ? { adminToken } : {}),
      });
    }

    if (req.method === 'POST' && action === 'email-login') {
      const { email, password } = req.body || {};
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const rows = await sql`SELECT * FROM library_users WHERE email = ${cleanEmail} LIMIT 1`;
      if (rows.length === 0) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const user = rows[0];
      if (!user.password_hash) {
        return res
          .status(400)
          .json({ error: 'This account uses Google Sign-In. Please continue with Google.' });
      }

      if (!verifyPassword(password, user.password_hash)) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      if (user.status === 'blocked' && user.role !== 'admin') {
        return res.status(403).json({ error: 'Your account has been blocked by the administrator.' });
      }

      const safeUser = sanitizeUser(user);
      const adminToken = issueAdminSessionIfApplicable(res, safeUser);
      return res.status(200).json({
        user: safeUser,
        ...(adminToken ? { adminToken } : {}),
      });
    }

    if (req.method === 'POST' && action === 'google-login') {
      const { googleAccessToken } = req.body || {};
      const googleUser = await verifyGoogleAccessToken(googleAccessToken);
      if (!googleUser) {
        return res.status(401).json({ error: 'Invalid or expired Google token' });
      }

      const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
      const isAdminEmail = adminEmail && googleUser.email === adminEmail;

      const existing = await sql`
        SELECT * FROM library_users WHERE email = ${googleUser.email} LIMIT 1
      `;

      if (existing.length > 0) {
        const user = existing[0];
        if (user.status === 'blocked' && !isAdminEmail) {
          return res.status(403).json({
            error: 'Your account has been blocked by the administrator.',
          });
        }

        const updated = await sql`
          UPDATE library_users
          SET
            avatar_url = COALESCE(NULLIF(${googleUser.picture}, ''), avatar_url),
            role = CASE WHEN ${isAdminEmail} THEN 'admin' ELSE role END,
            updated_at = NOW()
          WHERE id = ${user.id}
          RETURNING *
        `;
        const safeUser = sanitizeUser(updated[0]);
        const adminToken = issueAdminSessionIfApplicable(res, safeUser);
        return res.status(200).json({
          user: safeUser,
          ...(adminToken ? { adminToken } : {}),
        });
      }

      const baseUsername = googleUser.email
        .split('@')[0]
        .replace(/[^a-z0-9_]/gi, '')
        .toLowerCase();
      const uniqueUsername = `${baseUsername}_${Math.floor(100 + Math.random() * 900)}`;

      const created = await sql`
        INSERT INTO library_users (email, username, full_name, avatar_url, role, status)
        VALUES (
          ${googleUser.email},
          ${uniqueUsername},
          ${googleUser.name},
          ${googleUser.picture},
          ${isAdminEmail ? 'admin' : 'user'},
          'active'
        )
        RETURNING *
      `;
      const safeUser = sanitizeUser(created[0]);
      const adminToken = issueAdminSessionIfApplicable(res, safeUser);
      return res.status(200).json({
        user: safeUser,
        isNewUser: true,
        ...(adminToken ? { adminToken } : {}),
      });
    }

    if (req.method === 'GET' && action === 'me') {
      const email = String(req.query?.email || '').trim().toLowerCase();
      if (!email) return res.status(400).json({ error: 'Email required' });

      const rows = await sql`SELECT * FROM library_users WHERE email = ${email} LIMIT 1`;
      if (rows.length === 0) return res.status(404).json({ error: 'User profile not found' });
      if (rows[0].status === 'blocked') {
        clearAdminCookie(res);
        return res.status(403).json({ error: 'Account blocked by admin', blocked: true });
      }
      const safeUser = sanitizeUser(rows[0]);
      const adminToken = issueAdminSessionIfApplicable(res, safeUser);
      return res.status(200).json({
        user: safeUser,
        ...(adminToken ? { adminToken } : {}),
      });
    }

    if (req.method === 'POST' && action === 'update-profile') {
      const {
        googleAccessToken,
        email,
        full_name,
        username,
        bio,
        avatar_url,
        current_password,
        new_password,
        linked_drive_email,
        linked_drive_folder_id,
      } = req.body || {};

      let targetEmail = String(email || '').trim().toLowerCase();
      if (googleAccessToken) {
        const googleUser = await verifyGoogleAccessToken(googleAccessToken);
        if (googleUser) targetEmail = googleUser.email;
      }

      if (!targetEmail) {
        return res.status(401).json({ error: 'Authentication required to update profile' });
      }

      const existingRows = await sql`
        SELECT * FROM library_users WHERE email = ${targetEmail} LIMIT 1
      `;
      if (existingRows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      const existingUser = existingRows[0];

      const cleanUsername = String(username || existingUser.username)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '');

      if (cleanUsername.length < 3) {
        return res.status(400).json({ error: 'Username must be at least 3 characters' });
      }

      const conflict = await sql`
        SELECT id FROM library_users
        WHERE username = ${cleanUsername} AND email <> ${targetEmail}
        LIMIT 1
      `;
      if (conflict.length > 0) {
        return res.status(409).json({ error: 'This username is already taken' });
      }

      let newHash = null;
      if (new_password) {
        if (new_password.length < 6) {
          return res.status(400).json({ error: 'New password must be at least 6 characters.' });
        }
        if (existingUser.password_hash) {
          if (!current_password || !verifyPassword(current_password, existingUser.password_hash)) {
            return res.status(401).json({ error: 'Current password is incorrect.' });
          }
        }
        newHash = hashPassword(new_password);
      }

      const updated = await sql`
        UPDATE library_users
        SET
          full_name = COALESCE(NULLIF(${String(full_name || '').trim()}, ''), full_name),
          username = ${cleanUsername},
          bio = ${bio !== undefined ? String(bio).trim() : existingUser.bio || ''},
          avatar_url = COALESCE(NULLIF(${String(avatar_url || '').trim()}, ''), avatar_url),
          password_hash = COALESCE(${newHash}, password_hash),
          linked_drive_email = COALESCE(${linked_drive_email ?? null}, linked_drive_email),
          linked_drive_folder_id = COALESCE(${linked_drive_folder_id ?? null}, linked_drive_folder_id),
          updated_at = NOW()
        WHERE email = ${targetEmail} AND status = 'active'
        RETURNING *
      `;

      if (updated.length === 0) {
        return res.status(403).json({ error: 'Account blocked or not found' });
      }

      const safeUser = sanitizeUser(updated[0]);
      const adminToken = issueAdminSessionIfApplicable(res, safeUser);
      return res.status(200).json({
        user: safeUser,
        ...(adminToken ? { adminToken } : {}),
      });
    }

    return res.status(400).json({ error: 'Unknown user-auth action' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'User auth server error' });
  }
}