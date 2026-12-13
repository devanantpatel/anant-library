import { getSql } from './_db.js';
import { verifyAdminRequest } from './_auth.js';
import telegramCatalogHandler from './telegram-catalog.js';

async function fetchTelegramBooksInternal(req) {
  return new Promise((resolve) => {
    const mockRes = {
      statusCode: 200,
      headers: {},
      setHeader(k, v) {
        this.headers[k] = v;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        resolve(Array.isArray(data?.books) ? data.books : []);
        return this;
      },
      send(body) {
        try {
          const parsed = typeof body === 'string' ? JSON.parse(body) : body;
          resolve(Array.isArray(parsed?.books) ? parsed.books : []);
        } catch {
          resolve([]);
        }
        return this;
      },
      end() {
        resolve([]);
      },
    };
    telegramCatalogHandler(req, mockRes).catch(() => resolve([]));
  });
}

export default async function handler(req, res) {
  const adminSession = verifyAdminRequest(req);
  if (!adminSession) {
    return res.status(401).json({ error: 'Admin authentication required' });
  }

  const sql = getSql();
  const action = req.query?.action || req.body?.action;

  try {
    // 1. Get All Books (Neon DB Books + Website Telegram Catalog Books)
    if (req.method === 'GET' && action === 'all-books') {
      const [dbBooks, tgBooks] = await Promise.all([
        sql`
          SELECT
            b.*,
            u.full_name AS submitter_name,
            u.email AS submitter_email,
            u.username AS submitter_username
          FROM library_books b
          LEFT JOIN library_users u ON u.id = b.submitted_by
          ORDER BY
            CASE WHEN b.approval_status = 'pending' THEN 0 ELSE 1 END,
            b.created_at DESC
        `,
        fetchTelegramBooksInternal(req),
      ]);

      const overriddenTgRefs = new Set(
        dbBooks
          .filter((b) => b.storage_type === 'telegram' && b.external_ref_id)
          .map((b) => String(b.external_ref_id))
      );

      const normalizedTgBooks = tgBooks
        .filter((tb) => !overriddenTgRefs.has(String(tb.id)))
        .map((tb) => ({
          id: `tg_${tb.id}`,
          is_telegram_virtual: true,
          external_ref_id: String(tb.id),
          title: tb.title || 'Untitled Book',
          author: tb.author || 'Telegram Vault',
          category: tb.category || 'Curated Classics',
          format: tb.format || 'pdf',
          cover_url: tb.coverUrl || '',
          file_url: tb.epubUrl || '',
          storage_type: 'telegram',
          approval_status: 'approved',
          is_hidden: false,
          submitter_name: 'Telegram Channel',
          submitter_email: 'AnantLibrary Vault',
          created_at: new Date().toISOString(),
        }));

      return res.status(200).json({
        books: [...dbBooks, ...normalizedTgBooks],
      });
    }

    // 2. Edit, Approve, Reject, or Hide/Unhide Any Book (Including Promoting Telegram Book to DB Override)
    if (req.method === 'POST' && action === 'update-book') {
      const {
        bookId,
        is_telegram_virtual,
        external_ref_id,
        format,
        title,
        author,
        category,
        cover_url,
        file_url,
        approval_status,
        is_hidden,
        admin_notes,
      } = req.body || {};

      if (!bookId) return res.status(400).json({ error: 'bookId is required' });

      // If Admin edits/hides a Telegram-sourced book, save override record in Neon DB
      if (is_telegram_virtual || String(bookId).startsWith('tg_')) {
        const refId = external_ref_id || String(bookId).replace(/^tg_/, '');
        const inserted = await sql`
          INSERT INTO library_books (
            title, author, category, format, cover_url, file_url,
            storage_type, external_ref_id, approval_status, is_hidden, admin_notes
          )
          VALUES (
            ${(title || 'Untitled Book').trim()},
            ${(author || 'Unknown Author').trim()},
            ${(category || 'Curated Classics').trim()},
            ${format || 'pdf'},
            ${cover_url || ''},
            ${file_url || ''},
            'telegram',
            ${refId},
            ${approval_status || 'approved'},
            ${Boolean(is_hidden)},
            ${admin_notes || ''}
          )
          RETURNING *
        `;
        return res.status(200).json({ ok: true, book: inserted[0] });
      }

      const updated = await sql`
        UPDATE library_books
        SET
          title = COALESCE(NULLIF(${title?.trim() || ''}, ''), title),
          author = COALESCE(NULLIF(${author?.trim() || ''}, ''), author),
          category = COALESCE(NULLIF(${category?.trim() || ''}, ''), category),
          cover_url = COALESCE(${cover_url ?? null}, cover_url),
          file_url = COALESCE(NULLIF(${file_url?.trim() || ''}, ''), file_url),
          approval_status = COALESCE(${approval_status || null}, approval_status),
          is_hidden = COALESCE(${typeof is_hidden === 'boolean' ? is_hidden : null}, is_hidden),
          admin_notes = COALESCE(${admin_notes ?? null}, admin_notes),
          updated_at = NOW()
        WHERE id = ${bookId}
        RETURNING *
      `;

      return res.status(200).json({ ok: true, book: updated[0] || null });
    }

    // 3. Permanently Delete Any Book
    if (req.method === 'POST' && action === 'delete-book') {
      const { bookId } = req.body || {};
      if (!bookId) return res.status(400).json({ error: 'bookId is required' });

      if (String(bookId).startsWith('tg_')) {
        return res.status(400).json({
          error: 'Telegram channel books cannot be deleted from here—use Hide instead.',
        });
      }

      await sql`DELETE FROM library_books WHERE id = ${bookId}`;
      return res.status(200).json({ ok: true });
    }

    // 4. List Storage Providers
    if (req.method === 'GET' && action === 'list-storages') {
      const providers = await sql`
        SELECT * FROM storage_providers ORDER BY created_at DESC
      `;
      return res.status(200).json({ providers });
    }

    // 5. Add New Storage Provider
    if (req.method === 'POST' && action === 'add-storage') {
      const { name, provider_type, config = {}, is_admin_pool = true } = req.body || {};
      if (!name?.trim() || !provider_type) {
        return res.status(400).json({ error: 'Storage name and provider_type are required' });
      }

      const inserted = await sql`
        INSERT INTO storage_providers (name, provider_type, is_admin_pool, is_active, config)
        VALUES (
          ${name.trim()},
          ${provider_type},
          ${Boolean(is_admin_pool)},
          TRUE,
          ${JSON.stringify(config)}::jsonb
        )
        RETURNING *
      `;
      return res.status(200).json({ ok: true, provider: inserted[0] });
    }

    // 6. Toggle Storage Active State
    if (req.method === 'POST' && action === 'toggle-storage') {
      const { providerId, is_active } = req.body || {};
      if (!providerId) return res.status(400).json({ error: 'providerId is required' });

      const updated = await sql`
        UPDATE storage_providers
        SET is_active = ${Boolean(is_active)}
        WHERE id = ${providerId}
        RETURNING *
      `;
      return res.status(200).json({ ok: true, provider: updated[0] });
    }

    // 7. Delete Storage Provider
    if (req.method === 'POST' && action === 'delete-storage') {
      const { providerId } = req.body || {};
      if (!providerId) return res.status(400).json({ error: 'providerId is required' });

      await sql`DELETE FROM storage_providers WHERE id = ${providerId}`;
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Unknown admin-operations action' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Admin operations error' });
  }
}