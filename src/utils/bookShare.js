export function buildBookShareId(book) {
  if (!book) return '';
  const rawId = String(book.id ?? '').trim();
  if (rawId) return encodeURIComponent(rawId);

  const slug = String(book.title || 'book')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return encodeURIComponent(slug || 'book');
}

export function getShareableBookUrl(book, origin = window.location.origin) {
  const shareId = buildBookShareId(book);
  const url = new URL('/', origin);
  if (shareId) url.searchParams.set('book', shareId);
  return url.toString();
}

export function getLibraryAppUrl(origin = window.location.origin) {
  return new URL('/', origin).toString();
}

export function buildBookShareCaption(book, origin = window.location.origin) {
  const bookUrl = getShareableBookUrl(book, origin);
  const appUrl = getLibraryAppUrl(origin);
  const title = book?.title || 'Untitled Book';
  const author = book?.author ? ` by ${book.author}` : '';
  const category = book?.category ? `\nCategory: ${book.category}` : '';
  const format = book?.format ? ` (${String(book.format).toUpperCase()})` : '';

  return [
    `📖 ${title}${author}${format}${category}`,
    `Shared from AnantLibrary — Offline & Cloud Bookshelf`,
    `Read Book: ${bookUrl}`,
    `Explore AnantLibrary: ${appUrl}`,
  ].join('\n');
}

export function readBookParamFromUrl(search = window.location.search) {
  const params = new URLSearchParams(search);
  const raw = params.get('book');
  if (!raw) return '';
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

export function findBookByShareParam(shareId, lists = []) {
  if (!shareId) return null;
  const target = shareId.toLowerCase();

  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    const exactId = list.find((b) => String(b?.id ?? '').toLowerCase() === target);
    if (exactId) return exactId;

    const strippedDb = list.find(
      (b) =>
        String(b?.id ?? '')
          .replace(/^db_/i, '')
          .toLowerCase() === target.replace(/^db_/i, '')
    );
    if (strippedDb) return strippedDb;

    const titleMatch = list.find((b) => {
      const slug = String(b?.title || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      return slug === target || String(b?.title || '').toLowerCase() === target;
    });
    if (titleMatch) return titleMatch;
  }
  return null;
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fallback
    }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } finally {
    document.body.removeChild(ta);
  }
  return ok;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';

  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      if (line) lines.push(line);
      line = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

async function loadImageSafe(url) {
  if (!url) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function generateBookShareCardBlob(book, origin = window.location.origin) {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#1c1917');
  bg.addColorStop(0.55, '#292524');
  bg.addColorStop(1, '#451a03');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 40);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('ANANTLIBRARY', 96, 124);

  ctx.fillStyle = 'rgba(245, 235, 214, 0.72)';
  ctx.font = '24px sans-serif';
  ctx.fillText('Offline & Cloud Digital Bookshelf', 96, 164);

  const coverX = 96;
  const coverY = 215;
  const coverW = 360;
  const coverH = 520;
  const coverSrc = book?.coverUrl || book?.cover_url || '';
  const coverImg = await loadImageSafe(coverSrc);

  ctx.save();
  drawRoundedRect(ctx, coverX, coverY, coverW, coverH, 24);
  ctx.clip();

  if (coverImg) {
    ctx.drawImage(coverImg, coverX, coverY, coverW, coverH);
  } else {
    const cg = ctx.createLinearGradient(coverX, coverY, coverX + coverW, coverY + coverH);
    cg.addColorStop(0, '#78350f');
    cg.addColorStop(1, '#1c1917');
    ctx.fillStyle = cg;
    ctx.fillRect(coverX, coverY, coverW, coverH);

    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 32px serif';
    const cLines = wrapLines(ctx, book?.title || 'Book', coverW - 48, 4);
    cLines.forEach((l, i) => ctx.fillText(l, coverX + 24, coverY + 140 + i * 44));
  }
  ctx.restore();

  const infoX = 496;
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 22px sans-serif';
  const badgeText = `${String(book?.format || 'BOOK').toUpperCase()} • ${book?.category || 'Library'}`;
  ctx.fillText(badgeText.slice(0, 38), infoX, 265);

  ctx.fillStyle = '#fafaf9';
  ctx.font = 'bold 52px serif';
  const titleLines = wrapLines(ctx, book?.title || 'Untitled Book', width - infoX - 96, 4);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, infoX, 340 + idx * 64);
  });

  ctx.fillStyle = 'rgba(254, 243, 199, 0.85)';
  ctx.font = '30px sans-serif';
  const authorLines = wrapLines(ctx, `by ${book?.author || 'Unknown Author'}`, width - infoX - 96, 2);
  authorLines.forEach((line, idx) => {
    ctx.fillText(line, infoX, 620 + idx * 42);
  });

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 810);
  ctx.lineTo(width - 96, 810);
  ctx.stroke();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  drawRoundedRect(ctx, 96, 855, width - 192, 265, 24);
  ctx.fill();

  const bookUrl = getShareableBookUrl(book, origin);
  const appUrl = getLibraryAppUrl(origin);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('DIRECT BOOK LINK', 132, 912);

  ctx.fillStyle = '#ffffff';
  ctx.font = '24px monospace';
  wrapLines(ctx, bookUrl, width - 264, 2).forEach((l, i) => {
    ctx.fillText(l, 132, 952 + i * 34);
  });

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('ANANTLIBRARY APP', 132, 1044);

  ctx.fillStyle = '#e7e5e4';
  ctx.font = '24px monospace';
  ctx.fillText(appUrl.slice(0, 56), 132, 1084);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = '24px sans-serif';
  ctx.fillText('Scan or tap the link to read free on AnantLibrary', 96, 1215);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}
