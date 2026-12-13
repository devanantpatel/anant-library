import { getSql } from './_db.js';
import {
  createAdminToken,
  verifyAdminRequest,
  setAdminCookie,
  clearAdminCookie,
  verifyGoogleAccessToken,
} from './_auth.js';

export default async function handler(req, res) {
  const sql = getSql();
  const action = req.query?.action || req.body?.action;

  try {
    // 1. Dual-Layer Admin Login (Google Access Token + Server PIN)
    if (req.method === 'POST' && action === 'login') {
      const { googleAccessToken, pin } = req.body || {};
      const expectedEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
      const expectedPin = String(process.env.ADMIN_PIN || '').trim();

      if (!expectedEmail || !expectedPin) {
        return res.status(500).json({ error: 'ADMIN_EMAIL or ADMIN_PIN not configured on server' });
      }

      const googleUser = await verifyGoogleAccessToken(googleAccessToken);
      if (!googleUser || googleUser.email !== expectedEmail) {
        return res.status(403).json({ error: 'Unauthorized Google account' });
      }

      if (String(pin || '').trim() !== expectedPin) {
        return res.status(401).json({ error: 'Invalid Admin PIN' });
      }

      // Ensure admin exists in library_users
      const username = googleUser.email.split('@')[0].replace(/[^a-z0-9_]/gi, '').toLowerCase();
      await sql`
        INSERT INTO library_users (email, username, full_name, avatar_url, role, status)
        VALUES (${googleUser.email}, ${username}, ${googleUser.name}, ${googleUser.picture}, 'admin', 'active')
        ON CONFLICT (email) DO UPDATE SET
          role = 'admin',
          status = 'active',
          avatar_url = COALESCE(NULLIF(${googleUser.picture}, ''), library_users.avatar_url),
          updated_at = NOW()
      `;

      const token = createAdminToken(googleUser.email);
      setAdminCookie(res, token);
      return res.status(200).json({ ok: true, admin: googleUser, token });
    }

    if (req.method === 'POST' && action === 'logout') {
      clearAdminCookie(res);
      return res.status(200).json({ ok: true });
    }

    // All routes below require active Admin session
    const adminSession = verifyAdminRequest(req);
    if (!adminSession) {
      return res.status(401).json({ error: 'Admin authentication required' });
    }

    if (req.method === 'GET' && action === 'session') {
      return res.status(200).json({ authenticated: true, email: adminSession.email });
    }

    // 2. User Control: List All Users with Submission Counts
    if (req.method === 'GET' && action === 'users') {
      const users = await sql`
        SELECT
          u.*,
          COUNT(b.id)::int AS book_count
        FROM library_users u
        LEFT JOIN library_books b ON b.submitted_by = u.id
        GROUP BY u.id
        ORDER BY u.created_at DESC
      `;
      return res.status(200).json({ users });
    }

    // 3. User Control: Block / Unblock / Role Change
    if (req.method === 'POST' && action === 'update-user') {
      const { userId, status, role } = req.body || {};
      if (!userId) return res.status(400).json({ error: 'userId is required' });

      const updated = await sql`
        UPDATE library_users
        SET
          status = COALESCE(${status || null}, status),
          role = COALESCE(${role || null}, role),
          updated_at = NOW()
        WHERE id = ${userId} AND email <> ${adminSession.email}
        RETURNING *
      `;
      return res.status(200).json({ user: updated[0] || null });
    }

    // 4. User Control: Permanent Delete User (Optionally delete their books too)
    if (req.method === 'POST' && action === 'delete-user') {
      const { userId, deleteTheirBooks = false } = req.body || {};
      if (!userId) return res.status(400).json({ error: 'userId is required' });

      if (deleteTheirBooks) {
        await sql`DELETE FROM library_books WHERE submitted_by = ${userId}`;
      }
      await sql`
        DELETE FROM library_users
        WHERE id = ${userId} AND email <> ${adminSession.email}
      `;
      return res.status(200).json({ ok: true });
    }

    // 5. Full Website Backup Export (Used for both Offline JSON download & Online Drive upload)
    if (req.method === 'GET' && action === 'backup-export') {
      const [users, providers, books, backups] = await Promise.all([
        sql`SELECT * FROM library_users ORDER BY created_at ASC`,
        sql`SELECT * FROM storage_providers ORDER BY created_at ASC`,
        sql`SELECT * FROM library_books ORDER BY created_at ASC`,
        sql`SELECT * FROM system_backups ORDER BY created_at DESC LIMIT 20`,
      ]);

      return res.status(200).json({
        version: 'ANANT_LIBRARY_FULL_BACKUP_V1',
        exportedAt: new Date().toISOString(),
        exportedBy: adminSession.email,
        stats: {
          users: users.length,
          providers: providers.length,
          books: books.length,
        },
        data: {
          library_users: users,
          storage_providers: providers,
          library_books: books,
          system_backups: backups,
        },
      });
    }

    // 6. Log Online Backup Snapshot Metadata (after uploading to Google Drive)
    if (req.method === 'POST' && action === 'backup-log') {
      const { label, storageTarget = 'google_drive', externalFileId = '', stats = {} } = req.body || {};
      const inserted = await sql`
        INSERT INTO system_backups (label, storage_target, external_file_id, stats)
        VALUES (${label || 'Manual Snapshot'}, ${storageTarget}, ${externalFileId}, ${JSON.stringify(stats)}::jsonb)
        RETURNING *
      `;
      return res.status(200).json({ backup: inserted[0] });
    }

    // 7. Full Website Restore (Supports 'merge' or 'overwrite' from Offline JSON or Online Drive)
    if (req.method === 'POST' && action === 'backup-restore') {
      const { snapshot, mode = 'merge' } = req.body || {};
      if (!snapshot?.data || snapshot.version !== 'ANANT_LIBRARY_FULL_BACKUP_V1') {
        return res.status(400).json({ error: 'Invalid backup snapshot format' });
      }

      const { library_users = [], storage_providers = [], library_books = [] } = snapshot.data;

      if (mode === 'overwrite') {
        await sql`DELETE FROM library_books`;
        await sql`DELETE FROM storage_providers`;
        await sql`DELETE FROM library_users WHERE email <> ${adminSession.email}`;
      }

      for (const u of library_users) {
        await sql`
          INSERT INTO library_users (id, email, username, full_name, bio, avatar_url, role, status, linked_drive_email, linked_drive_folder_id, created_at)
          VALUES (${u.id}, ${u.email}, ${u.username}, ${u.full_name}, ${u.bio || ''}, ${u.avatar_url || ''}, ${u.role || 'user'}, ${u.status || 'active'}, ${u.linked_drive_email || ''}, ${u.linked_drive_folder_id || ''}, ${u.created_at || new Date().toISOString()})
          ON CONFLICT (email) DO UPDATE SET
            full_name = EXCLUDED.full_name,
            bio = EXCLUDED.bio,
            avatar_url = EXCLUDED.avatar_url,
            role = EXCLUDED.role,
            status = EXCLUDED.status,
            linked_drive_email = EXCLUDED.linked_drive_email,
            linked_drive_folder_id = EXCLUDED.linked_drive_folder_id,
            updated_at = NOW()
        `;
      }

      for (const p of storage_providers) {
        await sql`
          INSERT INTO storage_providers (id, name, provider_type, owner_user_id, is_admin_pool, is_active, config, created_at)
          VALUES (${p.id}, ${p.name}, ${p.provider_type}, ${p.owner_user_id || null}, ${Boolean(p.is_admin_pool)}, ${Boolean(p.is_active)}, ${JSON.stringify(p.config || {})}::jsonb, ${p.created_at || new Date().toISOString()})
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            is_active = EXCLUDED.is_active,
            config = EXCLUDED.config
        `;
      }

      for (const b of library_books) {
        await sql`
          INSERT INTO library_books (id, title, author, category, format, file_size_bytes, cover_url, file_url, storage_provider_id, storage_type, external_ref_id, submitted_by, approval_status, is_hidden, admin_notes, created_at)
          VALUES (${b.id}, ${b.title}, ${b.author}, ${b.category}, ${b.format || 'pdf'}, ${b.file_size_bytes || 0}, ${b.cover_url || ''}, ${b.file_url}, ${b.storage_provider_id || null}, ${b.storage_type || 'telegram'}, ${b.external_ref_id || ''}, ${b.submitted_by || null}, ${b.approval_status || 'approved'}, ${Boolean(b.is_hidden)}, ${b.admin_notes || ''}, ${b.created_at || new Date().toISOString()})
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            author = EXCLUDED.author,
            category = EXCLUDED.category,
            cover_url = EXCLUDED.cover_url,
            approval_status = EXCLUDED.approval_status,
            is_hidden = EXCLUDED.is_hidden,
            updated_at = NOW()
        `;
      }

      return res.status(200).json({
        ok: true,
        restored: {
          users: library_users.length,
          providers: storage_providers.length,
          books: library_books.length,
        },
      });
    }

    return res.status(400).json({ error: 'Unknown admin action' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Admin core error' });
  }
}