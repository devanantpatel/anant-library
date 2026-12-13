import { getSql } from './_db.js';
import { verifyGoogleAccessToken, verifyAdminRequest } from './_auth.js';

async function resolveVerifiedUser(sql, { googleAccessToken, userEmail }) {
  let verifiedEmail = String(userEmail || '').trim().toLowerCase();
  if (googleAccessToken) {
    const googleUser = await verifyGoogleAccessToken(googleAccessToken);
    if (googleUser) verifiedEmail = googleUser.email;
  }
  if (!verifiedEmail) return null;

  const rows = await sql`SELECT * FROM library_users WHERE email = ${verifiedEmail} LIMIT 1`;
  return rows[0] || null;
}

export default async function handler(req, res) {
  const sql = getSql();
  const action = req.query?.action || req.body?.action;

  try {
    if (req.method === 'GET' && action === 'providers') {
      const providers = await sql`
        SELECT id, name, provider_type, is_admin_pool, is_active, config
        FROM storage_providers
        WHERE is_active = TRUE
        ORDER BY created_at ASC
      `;

      const isAdmin = Boolean(verifyAdminRequest(req));
      const safeProviders = providers.map((p) => {
        const cfg = p.config || {};
        return {
          id: p.id,
          name: p.name,
          provider_type: p.provider_type,
          is_admin_pool: p.is_admin_pool,
          publicConfig: isAdmin
            ? cfg
            : {
                cloudName: cfg.cloudName || '',
                uploadPreset: cfg.uploadPreset || '',
                supabaseUrl: cfg.supabaseUrl || '',
                bucketName: cfg.bucketName || '',
                anonKey: cfg.anonKey || '',
                folderId: cfg.folderId || '',
              },
        };
      });

      return res.status(200).json({ providers: safeProviders });
    }

    if (req.method === 'POST' && action === 'submit-book') {
      const {
        googleAccessToken,
        userEmail,
        title,
        author,
        category,
        format,
        file_size_bytes,
        cover_url,
        file_url,
        storage_provider_id,
        storage_type,
        external_ref_id,
      } = req.body || {};

      const dbUser = await resolveVerifiedUser(sql, { googleAccessToken, userEmail });
      if (!dbUser) {
        return res.status(401).json({ error: 'Please sign in to publish books.' });
      }
      if (dbUser.status === 'blocked') {
        return res.status(403).json({ error: 'Your account is blocked from publishing.' });
      }
      if (!title?.trim() || !file_url?.trim()) {
        return res.status(400).json({ error: 'Book title and file URL are required.' });
      }

      const cleanFormat = String(format || 'pdf').toLowerCase() === 'epub' ? 'epub' : 'pdf';
      const initialStatus =
        dbUser.role === 'admin' || dbUser.role === 'trusted' ? 'approved' : 'pending';

      const inserted = await sql`
        INSERT INTO library_books (
          title, author, category, format, file_size_bytes, cover_url, file_url,
          storage_provider_id, storage_type, external_ref_id, submitted_by, approval_status, is_hidden
        )
        VALUES (
          ${title.trim()},
          ${(author || 'Unknown Author').trim()},
          ${(category || 'Community Releases').trim()},
          ${cleanFormat},
          ${Number(file_size_bytes) || 0},
          ${(cover_url || '').trim()},
          ${file_url.trim()},
          ${storage_provider_id || null},
          ${storage_type || 'google_drive'},
          ${external_ref_id || ''},
          ${dbUser.id},
          ${initialStatus},
          FALSE
        )
        RETURNING *
      `;

      return res.status(200).json({
        ok: true,
        book: inserted[0],
        message:
          initialStatus === 'approved'
            ? 'Book published directly to AnantLibrary!'
            : 'Book submitted! It will appear in Community Uploads once approved by Admin.',
      });
    }

    if (req.method === 'POST' && action === 'user-update-book') {
      const {
        googleAccessToken,
        userEmail,
        bookId,
        title,
        author,
        category,
        cover_url,
        file_url,
        is_hidden,
      } = req.body || {};

      const dbUser = await resolveVerifiedUser(sql, { googleAccessToken, userEmail });
      if (!dbUser) return res.status(401).json({ error: 'Authentication required' });
      if (!bookId) return res.status(400).json({ error: 'bookId is required' });

      const updated = await sql`
        UPDATE library_books
        SET
          title = COALESCE(NULLIF(${title?.trim() || ''}, ''), title),
          author = COALESCE(NULLIF(${author?.trim() || ''}, ''), author),
          category = COALESCE(NULLIF(${category?.trim() || ''}, ''), category),
          cover_url = COALESCE(${cover_url ?? null}, cover_url),
          file_url = COALESCE(NULLIF(${file_url?.trim() || ''}, ''), file_url),
          is_hidden = COALESCE(${typeof is_hidden === 'boolean' ? is_hidden : null}, is_hidden),
          updated_at = NOW()
        WHERE id = ${bookId} AND submitted_by = ${dbUser.id}
        RETURNING *
      `;

      if (updated.length === 0) {
        return res.status(403).json({ error: 'Book not found or permission denied.' });
      }
      return res.status(200).json({ ok: true, book: updated[0] });
    }

    if (req.method === 'POST' && action === 'user-delete-book') {
      const { googleAccessToken, userEmail, bookId } = req.body || {};
      const dbUser = await resolveVerifiedUser(sql, { googleAccessToken, userEmail });
      if (!dbUser) return res.status(401).json({ error: 'Authentication required' });
      if (!bookId) return res.status(400).json({ error: 'bookId is required' });

      const deleted = await sql`
        DELETE FROM library_books
        WHERE id = ${bookId} AND submitted_by = ${dbUser.id}
        RETURNING id
      `;
      if (deleted.length === 0) {
        return res.status(403).json({ error: 'Book not found or permission denied.' });
      }
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'GET' && action === 'my-submissions') {
      const email = String(req.query?.email || '').trim().toLowerCase();
      if (!email) return res.status(400).json({ error: 'Email is required' });

      const books = await sql`
        SELECT b.*
        FROM library_books b
        INNER JOIN library_users u ON u.id = b.submitted_by
        WHERE u.email = ${email}
        ORDER BY b.created_at DESC
      `;
      return res.status(200).json({ books });
    }

    if (req.method === 'GET' && action === 'public-catalog') {
      const books = await sql`
        SELECT
          b.*,
          u.full_name AS publisher_name,
          u.username AS publisher_username,
          u.role AS publisher_role
        FROM library_books b
        LEFT JOIN library_users u ON u.id = b.submitted_by
        WHERE b.approval_status = 'approved' AND b.is_hidden = FALSE
        ORDER BY b.created_at DESC
      `;
      return res.status(200).json({ books });
    }

    return res.status(400).json({ error: 'Unknown books-hub action' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Books hub server error' });
  }
}