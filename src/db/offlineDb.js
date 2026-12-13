import Dexie from 'dexie';

export const db = new Dexie('AnantUniversalLibraryDB');

db.version(4).stores({
  books:
    '++id, title, author, format, source, originSection, isFavorite, isSubmittedToDb, addedAt, lastOpenedAt, lastLocation',
  bookmarks: '++id, bookId, location, label, createdAt',
  highlights: '++id, bookId, text, color, styleType, note, location, rects, createdAt',
});

// 1. Books Operations
export async function saveBookOffline({
  title,
  author,
  format,
  fileBlob,
  coverUrl = null,
  source = 'local',
  originSection = '',
  lastOpenedAt = null,
  currentPage = null,
}) {
  const now = lastOpenedAt ? new Date(lastOpenedAt).toISOString() : new Date().toISOString();
  return await db.books.add({
    title,
    author: author || 'Unknown Author',
    format,
    fileBlob,
    coverUrl,
    source,
    originSection,
    isFavorite: false,
    isSubmittedToDb: false,
    addedAt: now,
    lastOpenedAt: now,
    lastLocation: currentPage || (format === 'pdf' ? 1 : null),
  });
}

export async function getAllOfflineBooks() {
  return await db.books.orderBy('lastOpenedAt').reverse().toArray();
}

export async function updateBookMetadata(bookId, updates) {
  const normalized = { ...updates };
  if (typeof normalized.lastOpenedAt === 'number') {
    normalized.lastOpenedAt = new Date(normalized.lastOpenedAt).toISOString();
  }
  if (normalized.currentPage !== undefined && normalized.lastLocation === undefined) {
    normalized.lastLocation = normalized.currentPage;
  }
  return await db.books.update(bookId, normalized);
}

// Alias for BookSettingsModal & App.jsx
export const updateOfflineBook = updateBookMetadata;

export async function deleteOfflineBook(bookId) {
  await db.bookmarks.where('bookId').equals(bookId).delete();
  await db.highlights.where('bookId').equals(bookId).delete();
  return await db.books.delete(bookId);
}

export async function clearAllOfflineBooks() {
  await db.bookmarks.clear();
  await db.highlights.clear();
  return await db.books.clear();
}

export async function updateBookProgress(bookId, lastLocation) {
  return await db.books.update(bookId, {
    lastLocation,
    lastOpenedAt: new Date().toISOString(),
  });
}

// 2. Bookmarks Operations (Toggle / Deduplicated per Location)
export async function toggleBookmark(bookId, location, label) {
  const existing = await db.bookmarks
    .where('bookId')
    .equals(bookId)
    .filter((bm) => String(bm.location) === String(location))
    .first();

  if (existing) {
    await db.bookmarks.delete(existing.id);
    return { added: false };
  }

  await db.bookmarks.add({
    bookId,
    location,
    label,
    createdAt: new Date().toISOString(),
  });
  return { added: true };
}

export async function addBookmark(bookId, location, label) {
  return await toggleBookmark(bookId, location, label);
}

export async function getBookBookmarks(bookId) {
  return await db.bookmarks.where('bookId').equals(bookId).reverse().toArray();
}

export async function removeBookmark(id) {
  return await db.bookmarks.delete(id);
}

// 3. Highlights & Notes Operations
export async function addHighlight(
  bookId,
  text,
  color,
  location,
  note = '',
  styleType = 'highlight',
  rects = []
) {
  return await db.highlights.add({
    bookId,
    text,
    color,
    styleType,
    note,
    location,
    rects,
    createdAt: new Date().toISOString(),
  });
}

export async function getBookHighlights(bookId) {
  return await db.highlights.where('bookId').equals(bookId).reverse().toArray();
}

export async function removeHighlight(id) {
  return await db.highlights.delete(id);
}