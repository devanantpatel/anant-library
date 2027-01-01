import { getSql } from './_db.js';
import { writeAuditLog } from './_logger.js';

const INDEX_HEADER = 'ANANT_LIBRARY_INDEX_V1\n';
let indexTableReady = false;

async function ensureTelegramMirrorTable(sql) {
  if (indexTableReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS telegram_catalog_index (
      id TEXT PRIMARY KEY,
      message_id BIGINT,
      file_id TEXT NOT NULL,
      title TEXT NOT NULL,
      author TEXT DEFAULT '',
      category TEXT DEFAULT 'Community Releases',
      format TEXT DEFAULT 'pdf',
      cover_url TEXT DEFAULT '',
      source TEXT DEFAULT 'AnantLibrary',
      published_at TIMESTAMPTZ,
      is_forwarded BOOLEAN DEFAULT FALSE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  indexTableReady = true;
}

function parseFilenameMetadata(fileName) {
  const base = String(fileName || 'Untitled Book')
    .replace(/\.(pdf|epub)$/i, '')
    .replace(/\[.*?\]|\(.*?\)/g, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (base.includes(' - ') || base.includes(' – ')) {
    const parts = base.split(/\s[-–]\s/);
    if (parts.length >= 2) {
      return { title: parts[0].trim(), author: parts.slice(1).join(' ').trim() };
    }
  }

  const byMatch = base.match(/^(.+?)\s+by\s+(.+)$/i);
  if (byMatch) {
    return { title: byMatch[1].trim(), author: byMatch[2].trim() };
  }

  return { title: base || 'Untitled Book', author: '' };
}

function extractForwardInfo(post) {
  if (!post) return { isForwarded: false, fromTitle: '' };
  if (post.forward_origin) {
    const origin = post.forward_origin;
    if (origin.type === 'channel' && origin.chat?.title) {
      return { isForwarded: true, fromTitle: origin.chat.title };
    }
    if (origin.type === 'user' && origin.sender_user) {
      const name = [origin.sender_user.first_name, origin.sender_user.last_name]
        .filter(Boolean)
        .join(' ');
      return { isForwarded: true, fromTitle: name };
    }
    return { isForwarded: true, fromTitle: origin.sender_user_name || '' };
  }
  if (post.forward_from_chat?.title) {
    return { isForwarded: true, fromTitle: post.forward_from_chat.title };
  }
  if (post.forward_from) {
    const name = [post.forward_from.first_name, post.forward_from.last_name]
      .filter(Boolean)
      .join(' ');
    return { isForwarded: true, fromTitle: name };
  }
  return { isForwarded: false, fromTitle: '' };
}

async function enrichBookMetadata(title, existingAuthor) {
  try {
    const q = encodeURIComponent(existingAuthor ? `${title} ${existingAuthor}` : title);
    const res = await fetch(
      `https://openlibrary.org/search.json?q=${q}&limit=1&fields=title,author_name,subject,cover_i`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const doc = data.docs?.[0];
    if (!doc) return null;

    const detectedAuthor = existingAuthor || doc.author_name?.[0] || 'AnantLibrary Edition';
    const subjects = (doc.subject || []).map((s) => s.toLowerCase());

    let category = 'Community Releases';
    if (subjects.some((s) => s.includes('philosophy') || s.includes('stoic'))) {
      category = 'Philosophy';
    } else if (
      subjects.some(
        (s) => s.includes('self-help') || s.includes('psychology') || s.includes('habit')
      )
    ) {
      category = 'Self Growth';
    } else if (
      subjects.some(
        (s) => s.includes('business') || s.includes('finance') || s.includes('economics')
      )
    ) {
      category = 'Business & Finance';
    } else if (
      subjects.some(
        (s) => s.includes('science') || s.includes('technology') || s.includes('computer')
      )
    ) {
      category = 'Science & Tech';
    } else if (subjects.some((s) => s.includes('history') || s.includes('biography'))) {
      category = 'History & Biography';
    } else if (
      subjects.some(
        (s) => s.includes('fiction') || s.includes('novel') || s.includes('literature')
      )
    ) {
      category = 'Fiction & Classics';
    }

    const coverUrl = doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : null;

    return { author: detectedAuthor, category, coverUrl };
  } catch {
    return null;
  }
}

async function readPinnedIndexOnce(botToken, channelId) {
  const chatRes = await fetch(
    `https://api.telegram.org/bot${botToken}/getChat?chat_id=${encodeURIComponent(channelId)}`
  );
  const chatData = await chatRes.json();
  if (!chatData.ok) return { pinnedMessageId: null, books: [] };

  const pinned = chatData.result?.pinned_message;
  const pinnedId = pinned?.message_id || null;
  const text = pinned?.text || '';

  if (text.startsWith(INDEX_HEADER)) {
    try {
      const parsed = JSON.parse(text.slice(INDEX_HEADER.length));
      return { pinnedMessageId: pinnedId, books: Array.isArray(parsed) ? parsed : [] };
    } catch {
      return { pinnedMessageId: pinnedId, books: [] };
    }
  }
  return { pinnedMessageId: pinnedId, books: [] };
}

async function editPinnedIndexIfFits(botToken, channelId, pinnedMessageId, booksList) {
  if (!pinnedMessageId) return { mode: 'skipped_no_pin', pinnedMessageId: null };

  const compactList = booksList.slice(0, 35).map((b) => ({
    id: b.id,
    m: b.messageId || null,
    f: b.fileId,
    t: String(b.title || '').slice(0, 60),
    a: String(b.author || '').slice(0, 35),
    c: String(b.category || '').slice(0, 25),
    fmt: b.format || 'pdf',
    cov: b.coverUrl || '',
    dt: b.publishedAt || '',
    fwd: b.isForwarded ? 1 : 0,
  }));

  const payloadText = `${INDEX_HEADER}${JSON.stringify(compactList)}`;
  if (Buffer.byteLength(payloadText, 'utf8') > 3900) {
    return { mode: 'skipped_size_limit', pinnedMessageId };
  }

  const editRes = await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: channelId,
      message_id: pinnedMessageId,
      text: payloadText,
    }),
  });
  const editData = await editRes.json();
  return {
    mode: editData.ok ? 'edited_existing_pin' : 'edit_failed',
    pinnedMessageId,
  };
}

export default async function handler(req, res) {
  const startedAt = Date.now();
  const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  const CHANNEL_ID = String(process.env.TELEGRAM_CHANNEL_ID || '').trim();
  const pruneDeleted = String(req.query?.prune || '').toLowerCase() === 'true';

  if (!BOT_TOKEN || !CHANNEL_ID) {
    return res.status(500).json({ error: 'Missing Telegram server credentials' });
  }

  try {
    const sql = process.env.DATABASE_URL ? getSql() : null;
    if (sql) {
      await ensureTelegramMirrorTable(sql);
    }

    const booksMap = new Map();

    // 1. Load durable mirror from Neon DB first (prevents losing forwarded books)
    if (sql) {
      const dbRows = await sql`
        SELECT * FROM telegram_catalog_index
        ORDER BY COALESCE(published_at, updated_at) DESC
      `;
      for (const row of dbRows) {
        booksMap.set(row.id, {
          id: row.id,
          messageId: row.message_id || null,
          fileId: row.file_id,
          title: row.title,
          author: row.author || 'AnantLibrary Edition',
          category: row.category || 'Community Releases',
          format: row.format || 'pdf',
          epubUrl: `/api/telegram-file?file_id=${encodeURIComponent(row.file_id)}`,
          coverUrl: row.cover_url || null,
          source: row.source || 'AnantLibrary',
          publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
          isForwarded: Boolean(row.is_forwarded),
        });
      }
    }

    // 2. Bootstrap from pinned Telegram index if DB mirror is empty
    const { pinnedMessageId } = await readPinnedIndexOnce(BOT_TOKEN, CHANNEL_ID);
    if (booksMap.size === 0) {
      const pinnedData = await readPinnedIndexOnce(BOT_TOKEN, CHANNEL_ID);
      for (const item of pinnedData.books) {
        if (!item?.id || !item?.f) continue;
        booksMap.set(item.id, {
          id: item.id,
          messageId: item.m || null,
          fileId: item.f,
          title: item.t,
          author: item.a || 'AnantLibrary Edition',
          category: item.c || 'Community Releases',
          format: item.fmt || 'pdf',
          epubUrl: `/api/telegram-file?file_id=${encodeURIComponent(item.f)}`,
          coverUrl: item.cov || null,
          source: 'AnantLibrary',
          publishedAt: item.dt || null,
          isForwarded: Boolean(item.fwd),
        });
      }
    }

    // 3. Check webhook & fetch new updates
    const webhookRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo`);
    const webhookData = await webhookRes.json();
    const hasWebhook = Boolean(webhookData?.ok && webhookData?.result?.url);

    let newDocsCount = 0;
    let forwardedCount = 0;
    let prunedCount = 0;
    let maxUpdateId = 0;
    let updatesOk = false;
    const upsertedBooks = [];

    if (!hasWebhook) {
      const tgRes = await fetch(
        `https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?allowed_updates=["channel_post","edited_channel_post","message","edited_message"]&limit=100`
      );
      const data = await tgRes.json();
      updatesOk = Boolean(data?.ok);

      if (data.ok && Array.isArray(data.result)) {
        const newDocs = [];
        for (const update of data.result) {
          if (update.update_id > maxUpdateId) maxUpdateId = update.update_id;

          const post =
            update.channel_post ||
            update.edited_channel_post ||
            update.message ||
            update.edited_message;
          if (!post) continue;

          const chatId = String(post.chat?.id || '');
          const isTargetChannel = chatId === CHANNEL_ID;
          const fwdInfo = extractForwardInfo(post);

          if (!isTargetChannel && !fwdInfo.isForwarded) continue;

          const doc = post.document;
          if (!doc) continue;

          const fileName = doc.file_name || '';
          const isPdf =
            fileName.toLowerCase().endsWith('.pdf') || doc.mime_type === 'application/pdf';
          const isEpub =
            fileName.toLowerCase().endsWith('.epub') ||
            doc.mime_type === 'application/epub+zip';
          if (!isPdf && !isEpub) continue;

          const bookId = `tg_${doc.file_unique_id}`;
          if (!booksMap.has(bookId)) {
            newDocs.push({ post, doc, fileName, isPdf, bookId, fwdInfo });
          }
        }

        newDocsCount = newDocs.length;

        if (newDocs.length > 0) {
          await Promise.all(
            newDocs.map(async ({ post, doc, fileName, isPdf, bookId, fwdInfo }) => {
              const parsed = parseFilenameMetadata(fileName);
              const enriched = await enrichBookMetadata(parsed.title, parsed.author);
              if (fwdInfo.isForwarded) forwardedCount += 1;

              const bookObj = {
                id: bookId,
                messageId: String(post.chat?.id) === CHANNEL_ID ? post.message_id : null,
                fileId: doc.file_id,
                title: parsed.title,
                author:
                  enriched?.author ||
                  parsed.author ||
                  fwdInfo.fromTitle ||
                  'AnantLibrary Edition',
                category: enriched?.category || 'Community Releases',
                format: isPdf ? 'pdf' : 'epub',
                epubUrl: `/api/telegram-file?file_id=${encodeURIComponent(doc.file_id)}`,
                coverUrl: enriched?.coverUrl || null,
                source: 'AnantLibrary',
                publishedAt: post.date ? new Date(post.date * 1000).toISOString() : new Date().toISOString(),
                isForwarded: fwdInfo.isForwarded,
              };

              booksMap.set(bookId, bookObj);
              upsertedBooks.push(bookObj);
            })
          );
        }
      }
    }

    // 4. Optional explicit prune only when ?prune=true
    const removedIds = [];
    if (pruneDeleted) {
      for (const [bookId, book] of booksMap.entries()) {
        if (!book.messageId) continue;
        try {
          const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/setMessageReaction`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: CHANNEL_ID,
              message_id: book.messageId,
              reaction: [],
            }),
          });
          const d = await r.json();
          const desc = String(d?.description || '').toLowerCase();
          if (!d?.ok && (desc.includes('not found') || desc.includes('deleted'))) {
            booksMap.delete(bookId);
            removedIds.push(bookId);
            prunedCount += 1;
          }
        } catch {
          // Keep on network hiccup
        }
      }
    }

    // 5. Persist mirror to Neon DB
    if (sql) {
      for (const b of upsertedBooks) {
        await sql`
          INSERT INTO telegram_catalog_index (
            id, message_id, file_id, title, author, category, format,
            cover_url, source, published_at, is_forwarded, updated_at
          )
          VALUES (
            ${b.id}, ${b.messageId}, ${b.fileId}, ${b.title}, ${b.author},
            ${b.category}, ${b.format}, ${b.coverUrl || ''}, ${b.source},
            ${b.publishedAt}, ${Boolean(b.isForwarded)}, NOW()
          )
          ON CONFLICT (id) DO UPDATE SET
            message_id = COALESCE(EXCLUDED.message_id, telegram_catalog_index.message_id),
            file_id = EXCLUDED.file_id,
            title = EXCLUDED.title,
            author = EXCLUDED.author,
            category = EXCLUDED.category,
            cover_url = COALESCE(NULLIF(EXCLUDED.cover_url, ''), telegram_catalog_index.cover_url),
            is_forwarded = EXCLUDED.is_forwarded,
            updated_at = NOW()
        `;
      }
      for (const delId of removedIds) {
        await sql`DELETE FROM telegram_catalog_index WHERE id = ${delId}`;
      }
    }

    const orderedBooks = Array.from(booksMap.values()).sort((a, b) => {
      const ta = new Date(a.publishedAt || 0).getTime() || 0;
      const tb = new Date(b.publishedAt || 0).getTime() || 0;
      return tb - ta;
    });

    // 6. Edit existing pin ONLY when new docs/prunes occurred (no spammy re-pinning)
    let pinStatus = { mode: 'unchanged', pinnedMessageId };
    if (newDocsCount > 0 || prunedCount > 0) {
      pinStatus = await editPinnedIndexIfFits(BOT_TOKEN, CHANNEL_ID, pinnedMessageId, orderedBooks);
      if (updatesOk && maxUpdateId > 0) {
        await fetch(
          `https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?offset=${maxUpdateId + 1}&limit=1`
        );
      }

      await writeAuditLog({
        category: 'storage',
        source: 'telegram',
        level: hasWebhook ? 'warn' : 'info',
        action: 'TELEGRAM_INDEX_UPDATED',
        message: `Synced ${orderedBooks.length} books (+${newDocsCount} new, -${prunedCount} removed)`,
        method: 'GET',
        path: '/api/telegram-catalog',
        statusCode: 200,
        durationMs: Date.now() - startedAt,
        meta: {
          hasWebhook,
          totalBooks: orderedBooks.length,
          newDocsCount,
          forwardedCount,
          prunedCount,
          pinMode: pinStatus.mode,
          pinnedMessageId: pinStatus.pinnedMessageId,
        },
      });
    }

    res.setHeader('Cache-Control', 's-maxage=20, stale-while-revalidate=40');
    return res.status(200).json({
      books: orderedBooks,
      total: orderedBooks.length,
      meta: {
        hasWebhook,
        newDocsCount,
        forwardedCount,
        prunedCount,
        pinMode: pinStatus.mode,
      },
    });
  } catch (err) {
    await writeAuditLog({
      category: 'storage',
      source: 'telegram',
      level: 'error',
      action: 'TELEGRAM_CATALOG_ERROR',
      message: err?.message || 'Failed to sync Telegram catalog',
      method: 'GET',
      path: '/api/telegram-catalog',
      statusCode: 500,
      durationMs: Date.now() - startedAt,
    });
    return res.status(500).json({ error: err.message || 'Failed to sync Telegram catalog' });
  }
}