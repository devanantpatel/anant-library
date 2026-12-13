import { fetchBlobWithProgress } from './transferTracker';

const LANGUAGE_MAP = {
  all: '',
  english: 'en',
  hindi: 'hi',
  sanskrit: 'sa',
  french: 'fr',
  spanish: 'es',
  german: 'de',
};

const OPEN_LIBRARY_LANG_MAP = {
  all: '',
  english: 'eng',
  hindi: 'hin',
  sanskrit: 'san',
  french: 'fre',
  spanish: 'spa',
  german: 'ger',
};

function normalizeGutendexBook(book) {
  const formats = book.formats || {};
  const epubUrl =
    formats['application/epub+zip'] ||
    formats['application/pdf'] ||
    Object.entries(formats).find(([mime]) => mime.includes('epub') || mime.includes('pdf'))?.[1] ||
    '';

  const format = epubUrl.toLowerCase().includes('.pdf') ? 'pdf' : 'epub';
  const coverUrl = formats['image/jpeg'] || '';
  const author =
    Array.isArray(book.authors) && book.authors.length > 0
      ? book.authors.map((a) => a.name).join(', ')
      : 'Unknown Author';

  return {
    id: `gutendex_${book.id}`,
    title: book.title || 'Untitled Book',
    author,
    category: book.subjects?.[0] || 'Project Gutenberg',
    genre: book.bookshelves?.[0] || book.subjects?.[0] || 'Classic Literature',
    language: book.languages?.[0] || 'en',
    format,
    coverUrl,
    epubUrl,
    source: 'Project Gutenberg',
  };
}

// 1. Project Gutenberg Paginated Fetcher
export async function fetchGutenbergPage({
  page = 1,
  query = '',
  language = 'all',
  genre = 'all',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));

  const searchTerms = [];
  if (query && query.trim()) searchTerms.push(query.trim());
  if (genre && genre !== 'all') searchTerms.push(genre.trim());
  if (searchTerms.length > 0) {
    params.set('search', searchTerms.join(' '));
  }

  const langCode = LANGUAGE_MAP[String(language || 'all').toLowerCase()];
  if (langCode) {
    params.set('languages', langCode);
  }

  const res = await fetch(`https://gutendex.com/books/?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Gutendex catalog error (${res.status})`);
  }

  const data = await res.json();
  const books = (data.results || [])
    .map(normalizeGutendexBook)
    .filter((b) => Boolean(b.epubUrl));

  return {
    books,
    hasMore: Boolean(data.next),
    totalCount: Number(data.count || books.length),
  };
}

// 2. Open Library Paginated Fetcher
export async function fetchOpenLibraryPage({
  page = 1,
  query = '',
  language = 'all',
  genre = 'all',
} = {}) {
  const terms = [];
  if (query && query.trim()) terms.push(query.trim());
  if (genre && genre !== 'all') terms.push(genre.trim());
  const q = terms.length > 0 ? terms.join(' ') : 'classic literature';

  const params = new URLSearchParams({
    q,
    has_fulltext: 'true',
    page: String(page),
    limit: '20',
  });

  const olLang = OPEN_LIBRARY_LANG_MAP[String(language || 'all').toLowerCase()];
  if (olLang) {
    params.set('language', olLang);
  }

  const res = await fetch(`https://openlibrary.org/search.json?${params.toString()}`);
  if (!res.ok) return { books: [], hasMore: false };

  const data = await res.json();
  const books = (data.docs || [])
    .filter((d) => Array.isArray(d.ia) && d.ia.length > 0)
    .map((d) => {
      const iaId = d.ia[0];
      return {
        id: `ol_${d.key?.replace('/works/', '') || iaId}`,
        title: d.title || 'Open Library Book',
        author: d.author_name?.[0] || 'Unknown Author',
        category: 'Open Library',
        genre: d.subject?.[0] || 'General',
        language: d.language?.[0] || 'eng',
        format: 'epub',
        coverUrl: d.cover_i
          ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`
          : `https://archive.org/services/img/${iaId}`,
        epubUrl: `https://archive.org/download/${iaId}/${iaId}.epub`,
        source: 'Open Library',
      };
    });

  return {
    books,
    hasMore: books.length >= 10,
  };
}

// 3. Internet Archive Paginated Fetcher
export async function fetchInternetArchivePage({
  page = 1,
  query = '',
  language = 'all',
  genre = 'all',
  rows = 20,
} = {}) {
  const filters = ['mediatype:(texts)', 'format:(EPUB OR "Text PDF")'];
  if (query && query.trim()) {
    filters.push(`(title:(${query.trim()}) OR creator:(${query.trim()}))`);
  } else if (genre && genre !== 'all') {
    filters.push(`subject:(${genre.trim()})`);
  } else {
    filters.push('collection:(americana OR gutenberg)');
  }

  const olLang = OPEN_LIBRARY_LANG_MAP[String(language || 'all').toLowerCase()];
  if (olLang) {
    filters.push(`language:(${olLang})`);
  }

  const params = new URLSearchParams({
    q: filters.join(' AND '),
    'fl[]': 'identifier,title,creator,language,subject',
    rows: String(rows),
    page: String(page),
    output: 'json',
  });

  const res = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`);
  if (!res.ok) return { books: [], hasMore: false };

  const data = await res.json();
  const docs = data?.response?.docs || [];

  const books = docs.map((d) => {
    const id = d.identifier;
    return {
      id: `ia_${id}`,
      title: Array.isArray(d.title) ? d.title[0] : d.title || id,
      author: Array.isArray(d.creator) ? d.creator[0] : d.creator || 'Internet Archive',
      category: 'Internet Archive',
      genre: Array.isArray(d.subject) ? d.subject[0] : d.subject || 'Archive Collection',
      language: Array.isArray(d.language) ? d.language[0] : d.language || 'en',
      format: 'epub',
      coverUrl: `https://archive.org/services/img/${id}`,
      epubUrl: `https://archive.org/download/${id}/${id}.epub`,
      source: 'Internet Archive',
    };
  });

  return {
    books,
    hasMore: docs.length >= rows,
  };
}

// Aliases for backward compatibility
export const searchOpenLibraryBooks = fetchOpenLibraryPage;
export const searchInternetArchiveBooks = fetchInternetArchivePage;

// 4. CORS-Safe Book Downloader with Live Speed & Size Progress Bar
export async function downloadExternalBookBlob(rawUrl, bookTitle = 'Downloading Book') {
  if (!rawUrl) throw new Error('Book file URL is missing.');

  const isRelativeApi = rawUrl.startsWith('/');
  const fetchUrl = isRelativeApi
    ? rawUrl
    : `/api/proxy-book?url=${encodeURIComponent(rawUrl)}`;

  return fetchBlobWithProgress(fetchUrl, {
    id: `book_${rawUrl.slice(-24)}`,
    title: bookTitle,
  });
}