import { getSql } from './_db.js';
import { verifyAdminRequest } from './_auth.js';
import { writeAuditLog, withApiAudit } from './_logger.js';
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

async function adminOperationsHandler(req, res) {
  const sql = getSql();
  const action = req.query?.action || req.body?.action;

  try {
    if (req.method === 'POST' && action === 'ingest-client-logs') {
      const entries = Array.isArray(req.body?.entries) ? req.body.entries.slice(0, 50) : [];
      for (const entry of entries) {
        await writeAuditLog({
          category: entry?.category || 'website',
          source: entry?.source || 'client',
          level: entry?.level || 'info',
          actorEmail: entry?.actor_email || '',
          action: entry?.action || 'CLIENT_EVENT',
          message: entry?.message || '',
          method: entry?.method || 'EVENT',
          path: entry?.path || '/',
          statusCode: entry?.status_code ?? 200,
          durationMs: entry?.duration_ms ?? 0,
          meta: entry?.meta || {},
        });
      }
      return res.status(200).json({ ok: true, count: entries.length });
    }

    const adminSession = verifyAdminRequest(req);
    if (!adminSession) {
      return res.status(401).json({ error: 'Admin authentication required' });
    }

    // 1. Paginated Books (Latest/Recent -> Oldest, 12 per page)
    if (req.method === 'GET' && action === 'all-books') {
      const page = Math.max(1, Number(req.query?.page || 1));
      const limit = Math.min(50, Math.max(1, Number(req.query?.limit || 12)));
      const search = String(req.query?.search || '').trim().toLowerCase();

      const [dbBooks, tgBooks] = await Promise.all([
        sql`
          SELECT
            b.*,
            u.full_name AS submitter_name,
            u.email AS submitter_email,
            u.username AS submitter_username
          FROM library_books b
          LEFT JOIN library_users u ON u.id = b.submitted_by
          ORDER BY b.created_at DESC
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
          created_at: tb.publishedAt || new Date(0).toISOString(),
        }));

      const merged = [...dbBooks, ...normalizedTgBooks].sort((a, b) => {
        const pa = a.approval_status === 'pending' ? 0 : 1;
        const pb = b.approval_status === 'pending' ? 0 : 1;
        if (pa !== pb) return pa - pb;
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      });

      const searched = search
        ? merged.filter((b) =>
            [b.title, b.author, b.category, b.submitter_name, b.submitter_email]
              .filter(Boolean)
              .some((v) => String(v).toLowerCase().includes(search))
          )
        : merged;

      const total = searched.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(page, totalPages);
      const start = (safePage - 1) * limit;
      const pagedBooks = searched.slice(start, start + limit);

      return res.status(200).json({
        books: pagedBooks,
        total,
        page: safePage,
        limit,
        totalPages,
      });
    }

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
        await writeAuditLog({
          category: 'storage',
          source: 'telegram',
          level: 'info',
          actorEmail: adminSession.email,
          action: 'TELEGRAM_BOOK_OVERRIDE',
          message: `Promoted/updated Telegram book ${refId}`,
          method: 'POST',
          path: '/api/admin-operations',
          statusCode: 200,
          meta: { bookId: inserted[0]?.id, refId, is_hidden: Boolean(is_hidden) },
        });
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

      await writeAuditLog({
        category: 'website',
        source: 'neon',
        level: 'info',
        actorEmail: adminSession.email,
        action: 'UPDATE_BOOK',
        message: `Updated book #${bookId}`,
        method: 'POST',
        path: '/api/admin-operations',
        statusCode: 200,
        meta: { bookId, approval_status, is_hidden },
      });

      return res.status(200).json({ ok: true, book: updated[0] || null });
    }

    if (req.method === 'POST' && action === 'delete-book') {
      const { bookId } = req.body || {};
      if (!bookId) return res.status(400).json({ error: 'bookId is required' });

      if (String(bookId).startsWith('tg_')) {
        return res.status(400).json({
          error: 'Telegram channel books cannot be deleted from here—use Hide instead.',
        });
      }

      await sql`DELETE FROM library_books WHERE id = ${bookId}`;
      await writeAuditLog({
        category: 'website',
        source: 'neon',
        level: 'warn',
        actorEmail: adminSession.email,
        action: 'DELETE_BOOK',
        message: `Deleted book #${bookId}`,
        method: 'POST',
        path: '/api/admin-operations',
        statusCode: 200,
        meta: { bookId },
      });
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'GET' && action === 'list-storages') {
      const providers = await sql`SELECT * FROM storage_providers ORDER BY created_at DESC`;
      return res.status(200).json({ providers });
    }

    if (req.method === 'POST' && action === 'add-storage') {
      const { name, provider_type, config = {}, is_admin_pool = true } = req.body || {};
      if (!name?.trim() || !provider_type) {
        return res.status(400).json({ error: 'Storage name and provider_type are required' });
      }
      const inserted = await sql`
        INSERT INTO storage_providers (name, provider_type, is_admin_pool, is_active, config)
        VALUES (${name.trim()}, ${provider_type}, ${Boolean(is_admin_pool)}, TRUE, ${JSON.stringify(config)}::jsonb)
        RETURNING *
      `;
      return res.status(200).json({ ok: true, provider: inserted[0] });
    }

    if (req.method === 'POST' && action === 'toggle-storage') {
      const { providerId, is_active } = req.body || {};
      if (!providerId) return res.status(400).json({ error: 'providerId is required' });
      const updated = await sql`
        UPDATE storage_providers SET is_active = ${Boolean(is_active)} WHERE id = ${providerId} RETURNING *
      `;
      return res.status(200).json({ ok: true, provider: updated[0] || null });
    }

    if (req.method === 'POST' && action === 'delete-storage') {
      const { providerId } = req.body || {};
      if (!providerId) return res.status(400).json({ error: 'providerId is required' });
      await sql`DELETE FROM storage_providers WHERE id = ${providerId}`;
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'GET' && action === 'logs') {
      const limit = Math.min(500, Math.max(20, Number(req.query?.limit || 250)));
      const rows = await sql`
        SELECT
          id, category, source, level, actor_email, action, message,
          method, path, status_code, duration_ms, meta_json AS meta, created_at
        FROM audit_logs
        ORDER BY created_at DESC
        LIMIT ${limit}
      `;
      return res.status(200).json({ logs: rows });
    }

    if (req.method === 'POST' && action === 'clear-logs') {
      const { mode = 'all', from, to } = req.body || {};
      if (mode === 'range' && (from || to)) {
        const fromTs = from ? new Date(from).toISOString() : '1970-01-01T00:00:00.000Z';
        const toTs = to ? new Date(to).toISOString() : '9999-12-31T23:59:59.999Z';
        await sql`
          DELETE FROM audit_logs
          WHERE created_at >= ${fromTs}::timestamptz AND created_at <= ${toTs}::timestamptz
        `;
      } else {
        await sql`DELETE FROM audit_logs`;
      }
      await writeAuditLog({
        category: 'website',
        source: 'neon',
        level: 'warn',
        actorEmail: adminSession.email,
        action: 'CLEAR_AUDIT_LOGS',
        message:
          mode === 'range'
            ? `Cleared logs (${from || 'start'} to ${to || 'end'})`
            : 'Cleared all audit_logs',
        method: 'POST',
        path: '/api/admin-operations',
        statusCode: 200,
      });
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Unknown admin-operations action' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Admin operations error' });
  }
}

export default withApiAudit('admin-operations', adminOperationsHandler);