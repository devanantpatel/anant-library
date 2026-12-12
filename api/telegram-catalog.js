const INDEX_HEADER = 'ANANT_LIBRARY_INDEX_V1\n';

function parseFilenameMetadata(fileName) {
  const base = fileName
    .replace(/\.(pdf|epub)$/i, '')
    .replace(/\[.*?\]|\(.*?\)/g, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (base.includes(' - ') || base.includes(' – ')) {
    const parts = base.split(/\s[-–]\s/);
    if (parts.length >= 2) {
      return {
        title: parts[0].trim(),
        author: parts.slice(1).join(' ').trim(),
      };
    }
  }

  const byMatch = base.match(/^(.+?)\s+by\s+(.+)$/i);
  if (byMatch) {
    return {
      title: byMatch[1].trim(),
      author: byMatch[2].trim(),
    };
  }

  return { title: base, author: '' };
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
    } else if (subjects.some((s) => s.includes('self-help') || s.includes('psychology') || s.includes('habit'))) {
      category = 'Self Growth';
    } else if (subjects.some((s) => s.includes('business') || s.includes('finance') || s.includes('economics'))) {
      category = 'Business & Finance';
    } else if (subjects.some((s) => s.includes('science') || s.includes('technology') || s.includes('computer'))) {
      category = 'Science & Tech';
    } else if (subjects.some((s) => s.includes('history') || s.includes('biography'))) {
      category = 'History & Biography';
    } else if (subjects.some((s) => s.includes('fiction') || s.includes('novel') || s.includes('literature'))) {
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

async function readPinnedIndex(botToken, channelId) {
  const chatRes = await fetch(
    `https://api.telegram.org/bot${botToken}/getChat?chat_id=${encodeURIComponent(channelId)}`
  );
  const chatData = await chatRes.json();
  if (!chatData.ok) return { pinnedMessageId: null, books: [] };

  const pinned = chatData.result?.pinned_message;
  const text = pinned?.text || '';
  if (!pinned || !text.startsWith(INDEX_HEADER)) {
    return { pinnedMessageId: null, books: [] };
  }

  try {
    const parsed = JSON.parse(text.slice(INDEX_HEADER.length));
    return {
      pinnedMessageId: pinned.message_id,
      books: Array.isArray(parsed) ? parsed : [],
    };
  } catch {
    return { pinnedMessageId: pinned.message_id, books: [] };
  }
}

async function writePinnedIndex(botToken, channelId, pinnedMessageId, booksList) {
  const compactList = booksList.map((b) => ({
    id: b.id,
    m: b.messageId || null,
    f: b.fileId,
    t: b.title,
    a: b.author,
    c: b.category,
    fmt: b.format,
    cov: b.coverUrl || '',
    dt: b.publishedAt || '',
  }));

  const payloadText = `${INDEX_HEADER}${JSON.stringify(compactList)}`;

  if (pinnedMessageId) {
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
    if (editData.ok) return;
  }

  const sendRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: channelId,
      text: payloadText,
      disable_notification: true,
    }),
  });
  const sendData = await sendRes.json();

  if (sendData.ok && sendData.result?.message_id) {
    await fetch(`https://api.telegram.org/bot${botToken}/pinChatMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: channelId,
        message_id: sendData.result.message_id,
        disable_notification: true,
      }),
    });
  }
}

/**
 * Silently verify if a channel message still exists or was deleted by admin
 */
async function isChannelMessageAlive(botToken, channelId, messageId) {
  if (!messageId) return true; // Keep legacy entries without messageId
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/setMessageReaction`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: channelId,
        message_id: messageId,
        reaction: [],
      }),
    });
    const data = await res.json();
    if (!data.ok) {
      const desc = (data.description || '').toLowerCase();
      if (desc.includes('not found') || desc.includes('invalid') || desc.includes('deleted')) {
        return false; // Message was deleted from Telegram channel
      }
    }
    return true;
  } catch {
    return true; // Do not accidentally delete on temporary network hiccups
  }
}

export default async function handler(req, res) {
  const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  const CHANNEL_ID = String(process.env.TELEGRAM_CHANNEL_ID || '');

  if (!BOT_TOKEN || !CHANNEL_ID) {
    return res.status(500).json({ error: 'Missing Telegram server credentials' });
  }

  try {
    // 1. Load permanent saved books from pinned index
    const { pinnedMessageId, books: savedCompactBooks } = await readPinnedIndex(
      BOT_TOKEN,
      CHANNEL_ID
    );

    const booksMap = new Map();
    for (const item of savedCompactBooks) {
      booksMap.set(item.id, {
        id: item.id,
        messageId: item.m || null,
        fileId: item.f,
        title: item.t,
        author: item.a,
        category: item.c,
        format: item.fmt || 'pdf',
        epubUrl: `/api/telegram-file?file_id=${encodeURIComponent(item.f)}`,
        coverUrl: item.cov || null,
        source: 'AnantLibrary',
        publishedAt: item.dt || null,
      });
    }

    let indexDirty = false;

    // 2. Check recent updates for newly uploaded books
    const tgRes = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?allowed_updates=["channel_post","edited_channel_post"]&limit=100`
    );
    const data = await tgRes.json();

    let maxUpdateId = 0;

    if (data.ok && Array.isArray(data.result)) {
      const newDocs = [];
      for (const update of data.result) {
        if (update.update_id > maxUpdateId) maxUpdateId = update.update_id;

        const post = update.channel_post || update.edited_channel_post;
        if (!post || String(post.chat?.id) !== CHANNEL_ID) continue;

        const doc = post.document;
        if (!doc) continue;

        const fileName = doc.file_name || '';
        const isPdf = fileName.toLowerCase().endsWith('.pdf') || doc.mime_type === 'application/pdf';
        const isEpub = fileName.toLowerCase().endsWith('.epub') || doc.mime_type === 'application/epub+zip';
        if (!isPdf && !isEpub) continue;

        const bookId = `tg_${doc.file_unique_id}`;
        if (!booksMap.has(bookId)) {
          newDocs.push({ post, doc, fileName, isPdf, bookId });
        } else if (!booksMap.get(bookId).messageId && post.message_id) {
          // Backfill messageId for existing entries
          booksMap.get(bookId).messageId = post.message_id;
          indexDirty = true;
        }
      }

      if (newDocs.length > 0) {
        await Promise.all(
          newDocs.map(async ({ post, doc, fileName, isPdf, bookId }) => {
            const parsed = parseFilenameMetadata(fileName);
            const enriched = await enrichBookMetadata(parsed.title, parsed.author);

            booksMap.set(bookId, {
              id: bookId,
              messageId: post.message_id,
              fileId: doc.file_id,
              title: parsed.title,
              author: enriched?.author || parsed.author || 'AnantLibrary Edition',
              category: enriched?.category || 'Community Releases',
              format: isPdf ? 'pdf' : 'epub',
              epubUrl: `/api/telegram-file?file_id=${encodeURIComponent(doc.file_id)}`,
              coverUrl: enriched?.coverUrl || null,
              source: 'AnantLibrary',
              publishedAt: post.date ? new Date(post.date * 1000).toISOString() : null,
            });
          })
        );
        indexDirty = true;
      }
    }

    // 3. Automatically prune books whose original message was deleted from Telegram Channel
    const entries = Array.from(booksMap.entries());
    await Promise.all(
      entries.map(async ([bookId, book]) => {
        if (!book.messageId) return;
        const alive = await isChannelMessageAlive(BOT_TOKEN, CHANNEL_ID, book.messageId);
        if (!alive) {
          booksMap.delete(bookId);
          indexDirty = true;
        }
      })
    );

    const finalBooks = Array.from(booksMap.values());

    // 4. Sync updated catalog back to Pinned Message & acknowledge processed updates
    if (indexDirty || (!pinnedMessageId && finalBooks.length > 0)) {
      await writePinnedIndex(BOT_TOKEN, CHANNEL_ID, pinnedMessageId, finalBooks);
      if (maxUpdateId > 0) {
        await fetch(
          `https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?offset=${maxUpdateId + 1}&limit=1`
        );
      }
    }

    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60');
    return res.status(200).json({ books: [...finalBooks].reverse() });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to sync permanent catalog' });
  }
}