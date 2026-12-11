const MEMORY_CACHE = new Map();

function getCached(key) {
  if (MEMORY_CACHE.has(key)) return MEMORY_CACHE.get(key);
  try {
    const raw = sessionStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      MEMORY_CACHE.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage quota errors
  }
  return null;
}

function setCached(key, data) {
  if (!data || data.length === 0) return;
  MEMORY_CACHE.set(key, data);
  try {
    sessionStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

// 1. Project Gutenberg (Supports Query, Language, Genre/Topic & Page)
export async function fetchGutenbergPage({ query = '', language = 'all', genre = 'all', page = 1 } = {}) {
  const cacheKey = `gut_v2:${query}:${language}:${genre}:${page}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const params = new URLSearchParams({ page: String(page) });
  if (query.trim()) params.set('search', query.trim());
  else params.set('sort', 'popular');

  if (language && language !== 'all') params.set('languages', language);
  if (genre && genre !== 'all') params.set('topic', genre);

  try {
    const res = await fetch(`https://gutendex.com/books?${params.toString()}`);
    if (!res.ok) return [];
    const data = await res.json();

    const items = (data.results || [])
      .map((book) => {
        const epubUrl =
          book.formats['application/epub+zip'] ||
          book.formats['application/epub+zip; charset=utf-8'];
        const coverUrl = book.formats['image/jpeg'] || null;

        return {
          id: `gut-${book.id}-p${page}`,
          externalId: `gut-${book.id}`,
          title: book.title,
          author: book.authors?.map((a) => a.name).join(', ') || 'Classic Author',
          coverUrl,
          epubUrl,
          format: 'epub',
          language: book.languages?.[0] || 'en',
          genre: book.subjects?.[0] || 'Classics',
          category: 'Project Gutenberg',
          source: 'Project Gutenberg',
        };
      })
      .filter((b) => Boolean(b.epubUrl));

    setCached(cacheKey, items);
    return items;
  } catch {
    return [];
  }
}

export async function searchFreePublicBooks(query = '', page = 1) {
  return fetchGutenbergPage({ query, page });
}

// 2. Open Library (Supports Query, Language, Genre & Page)
export async function fetchOpenLibraryPage({ query = '', language = 'all', genre = 'all', page = 1 } = {}) {
  const cacheKey = `ol_v2:${query}:${language}:${genre}:${page}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const terms = [];
  if (query.trim()) terms.push(query.trim());
  if (genre && genre !== 'all') terms.push(genre);
  if (terms.length === 0) terms.push('classic');

  const langMap = { en: 'eng', hi: 'hin', fr: 'fre', es: 'spa', sa: 'san' };
  let qStr = terms.join(' ');
  if (language && language !== 'all' && langMap[language]) {
    qStr += ` language:${langMap[language]}`;
  }

  try {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(
      qStr
    )}&has_fulltext=true&public_scan_b=true&limit=20&page=${page}`;

    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();

    const items = (data.docs || [])
      .filter((doc) => doc.ia && doc.ia.length > 0 && doc.cover_i)
      .map((doc) => {
        const iaId = doc.ia[0];
        return {
          id: `ol-${doc.key}-p${page}`,
          title: doc.title,
          author: doc.author_name?.[0] || 'Open Library Author',
          coverUrl: `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`,
          epubUrl: `https://archive.org/download/${iaId}/${iaId}.epub`,
          format: 'epub',
          language: language !== 'all' ? language : 'en',
          genre: genre !== 'all' ? genre : 'Literature',
          category: 'Open Library',
          source: 'Open Library',
        };
      });

    setCached(cacheKey, items);
    return items;
  } catch {
    return [];
  }
}

// 3. Internet Archive (Broad Reliable Query)
export async function fetchInternetArchivePage({ query = '', language = 'all', genre = 'all', page = 1 } = {}) {
  const cacheKey = `ia_v2:${query}:${language}:${genre}:${page}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const langMap = { en: 'eng', hi: 'hin', fr: 'fre', es: 'spa', sa: 'san' };
  const clauses = ['mediatype:(texts)', 'collection:(gutenberg OR americana OR universallibrary)'];

  if (query.trim()) {
    clauses.push(`(title:(${query.trim()}) OR creator:(${query.trim()}))`);
  }
  if (genre && genre !== 'all') {
    clauses.push(`subject:(${genre})`);
  }
  if (language && language !== 'all' && langMap[language]) {
    clauses.push(`language:(${langMap[language]})`);
  }

  try {
    const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
      clauses.join(' AND ')
    )}&fl[]=identifier,title,creator&sort[]=downloads+desc&rows=20&page=${page}&output=json`;

    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();

    const items = (data.response?.docs || []).map((doc) => ({
      id: `ia-${doc.identifier}-p${page}`,
      title: Array.isArray(doc.title) ? doc.title[0] : doc.title,
      author: Array.isArray(doc.creator) ? doc.creator[0] : doc.creator || 'Internet Archive',
      coverUrl: `https://archive.org/services/img/${doc.identifier}`,
      epubUrl: `https://archive.org/download/${doc.identifier}/${doc.identifier}.epub`,
      format: 'epub',
      language: language !== 'all' ? language : 'en',
      genre: genre !== 'all' ? genre : 'Archive',
      category: 'Internet Archive',
      source: 'Internet Archive',
    }));

    setCached(cacheKey, items);
    return items;
  } catch {
    return [];
  }
}

// Production + Localhost CORS-Safe EPUB Downloader
export async function downloadExternalBookBlob(epubUrl) {
  let rewriteUrl = null;

  if (epubUrl.startsWith('https://www.gutenberg.org')) {
    rewriteUrl = epubUrl.replace('https://www.gutenberg.org', '/proxy-gutenberg');
  } else if (epubUrl.startsWith('https://archive.org')) {
    rewriteUrl = epubUrl.replace('https://archive.org', '/proxy-archive');
  }

  const serverlessProxyUrl = `/api/book-proxy?url=${encodeURIComponent(epubUrl)}`;

  // Order: 1. Vercel Serverless Proxy (handles 302 redirects cleanly), 2. Rewrite path, 3. Direct URL
  const candidates = [serverlessProxyUrl, rewriteUrl, epubUrl].filter(Boolean);

  for (const target of candidates) {
    try {
      const response = await fetch(target);
      if (response.ok) {
        const contentType = response.headers.get('content-type') || '';
        // Reject HTML error/fallback pages
        if (contentType.includes('text/html')) continue;

        const blob = await response.blob();
        if (blob && blob.size > 2000) {
          return blob;
        }
      }
    } catch {
      // Try next candidate
    }
  }

  throw new Error(
    'Is book ki EPUB file source server par available nahi hai ya network block hai.'
  );
}