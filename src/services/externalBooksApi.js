// src/services/externalBooksApi.js

function buildSearchText(query, genre) {
  const parts = [];
  if (query?.trim()) parts.push(query.trim());
  if (genre && genre !== 'all') parts.push(genre.trim());
  return parts.join(' ').trim();
}

/**
 * 1. Fetch books from Project Gutenberg (Gutendex API)
 */
export async function fetchGutenbergPage({ query = '', language = 'all', genre = 'all', page = 1 } = {}) {
  try {
    const params = new URLSearchParams({ page: String(page) });
    const search = buildSearchText(query, genre);
    if (search) params.set('search', search);
    if (language && language !== 'all') params.set('languages', language);

    const res = await fetch(`https://gutendex.com/books/?${params.toString()}`);
    if (!res.ok) return [];
    const data = await res.json();

    return (data.results || [])
      .map((item) => {
        const formats = item.formats || {};
        const epubUrl =
          formats['application/epub+zip'] ||
          Object.entries(formats).find(([k]) => k.includes('epub'))?.[1] ||
          null;

        if (!epubUrl) return null;

        return {
          id: `gut_${item.id}`,
          title: item.title || 'Untitled Classic',
          author: item.authors?.[0]?.name || 'Unknown Author',
          language: item.languages?.[0] || 'en',
          genre: (item.subjects || []).slice(0, 2).join(', '),
          coverUrl: formats['image/jpeg'] || null,
          epubUrl,
          format: 'epub',
          source: 'Project Gutenberg',
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * 2. Fetch readable books from Open Library API
 */
export async function fetchOpenLibraryPage({ query = '', language = 'all', genre = 'all', page = 1 } = {}) {
  try {
    const search = buildSearchText(query, genre) || 'classic literature';
    const params = new URLSearchParams({
      q: search,
      has_fulltext: 'true',
      public_scan_b: 'true',
      page: String(page),
      limit: '15',
      fields: 'key,title,author_name,cover_i,ia,language,subject',
    });

    if (language && language !== 'all') {
      const langMap = { en: 'eng', hi: 'hin', fr: 'fre', de: 'ger', es: 'spa' };
      params.set('language', langMap[language] || language);
    }

    const res = await fetch(`https://openlibrary.org/search.json?${params.toString()}`);
    if (!res.ok) return [];
    const data = await res.json();

    return (data.docs || [])
      .map((doc) => {
        const iaId = Array.isArray(doc.ia) ? doc.ia[0] : null;
        if (!iaId) return null;

        return {
          id: `ol_${doc.key || iaId}`,
          title: doc.title || 'Open Library Book',
          author: doc.author_name?.[0] || 'Unknown Author',
          language: language !== 'all' ? language : 'en',
          genre: (doc.subject || []).slice(0, 2).join(', '),
          coverUrl: doc.cover_i
            ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
            : null,
          epubUrl: `https://archive.org/download/${iaId}/${iaId}.epub`,
          format: 'epub',
          source: 'Open Library',
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * 3. Fetch public domain books from Internet Archive Advanced Search API
 */
export async function fetchInternetArchivePage({ query = '', language = 'all', genre = 'all', page = 1 } = {}) {
  try {
    const search = buildSearchText(query, genre) || 'literature';
    const qParts = [`(${search})`, 'mediatype:texts', 'format:(EPUB OR "Text PDF")'];
    if (language && language !== 'all') {
      const langMap = { en: 'English', hi: 'Hindi', fr: 'French', de: 'German', es: 'Spanish' };
      qParts.push(`language:${langMap[language] || language}`);
    }

    const params = new URLSearchParams({
      q: qParts.join(' AND '),
      'fl[]': 'identifier,title,creator,subject',
      rows: '15',
      page: String(page),
      output: 'json',
    });

    const res = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`);
    if (!res.ok) return [];
    const data = await res.json();

    return (data.response?.docs || []).map((doc) => {
      const id = doc.identifier;
      return {
        id: `ia_${id}`,
        title: Array.isArray(doc.title) ? doc.title[0] : doc.title || id,
        author: Array.isArray(doc.creator)
          ? doc.creator[0]
          : doc.creator || 'Internet Archive',
        language: language !== 'all' ? language : 'en',
        genre: Array.isArray(doc.subject) ? doc.subject.slice(0, 2).join(', ') : doc.subject || '',
        coverUrl: `https://archive.org/services/img/${id}`,
        epubUrl: `https://archive.org/download/${id}/${id}.epub`,
        format: 'epub',
        source: 'Internet Archive',
      };
    });
  } catch {
    return [];
  }
}

/**
 * 4. Download book blob with strict validation (blocks JSON/HTML errors & corrupt PDFs)
 */
export async function downloadExternalBookBlob(url) {
  const res = await fetch(url);

  if (!res.ok) {
    let errMsg = `Download failed (HTTP ${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.error) errMsg = errJson.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(errMsg);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json') || contentType.includes('text/html')) {
    const errJson = await res.json().catch(() => null);
    throw new Error(errJson?.error || 'Server returned an invalid file response.');
  }

  const blob = await res.blob();
  if (!blob || blob.size < 100) {
    throw new Error('Downloaded file is empty or corrupted.');
  }

  if (contentType.includes('pdf') || url.toLowerCase().includes('.pdf')) {
    const headerSlice = await blob.slice(0, 5).text();
    if (!headerSlice.startsWith('%PDF')) {
      throw new Error('Invalid PDF file received from server.');
    }
  }

  return blob;
}