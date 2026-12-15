import { normalizeCategoryLabel } from '../config/bookCategories';

function matchesSearchAndFilters(
  book,
  { searchQuery, authorFilter, selectedLanguage, selectedGenre, selectedCategory }
) {
  const q = (searchQuery || '').trim().toLowerCase();
  const authQ = (authorFilter || '').trim().toLowerCase();

  if (q) {
    const hay = `${book.title || ''} ${book.author || ''} ${book.category || ''} ${
      book.source || ''
    }`.toLowerCase();
    if (!hay.includes(q)) return false;
  }

  if (authQ) {
    if (!(book.author || '').toLowerCase().includes(authQ)) return false;
  }

  if (selectedLanguage && selectedLanguage !== 'all') {
    const bLang = (book.language || 'all').toLowerCase();
    if (bLang !== 'all' && bLang !== selectedLanguage.toLowerCase()) return false;
  }

  if (selectedGenre && selectedGenre !== 'all') {
    const bGenre = `${book.genre || ''} ${book.category || ''}`.toLowerCase();
    if (!bGenre.includes(selectedGenre.toLowerCase())) return false;
  }

  if (selectedCategory && selectedCategory !== 'all') {
    const bookCat = normalizeCategoryLabel(book.category).toLowerCase();
    if (bookCat !== selectedCategory.toLowerCase()) return false;
  }

  return true;
}

function groupBooksByCategory(
  books,
  emptyTitle,
  emptySubtitle,
  { includeAllBooksTopRow = false, allBooksTitle = 'All Books', allBooksSubtitle = '' } = {}
) {
  if (!books || books.length === 0) {
    return [
      {
        id: 'empty_shelf',
        title: emptyTitle,
        subtitle: emptySubtitle,
        books: [],
      },
    ];
  }

  const sections = [];

  if (includeAllBooksTopRow) {
    sections.push({
      id: 'shelf_all_books_top',
      title: allBooksTitle,
      subtitle: allBooksSubtitle || `Complete collection (${books.length} books)`,
      books,
    });
  }

  const map = new Map();
  for (const b of books) {
    const cat = normalizeCategoryLabel(b.category);
    if (!map.has(cat)) map.set(cat, []);
    map.get(cat).push(b);
  }

  // Keep 'Other' at the bottom of category rows
  const entries = Array.from(map.entries()).sort(([a], [b]) => {
    if (a.toLowerCase() === 'other') return 1;
    if (b.toLowerCase() === 'other') return -1;
    return a.localeCompare(b);
  });

  for (const [cat, items] of entries) {
    sections.push({
      id: `shelf_${cat.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      title: cat,
      books: items,
    });
  }

  return sections;
}

function classifyOfflineBookOrigin(book) {
  const src = String(book.source || '').toLowerCase();
  const sectionOrigin = String(book.originSection || '').toLowerCase();

  if (
    sectionOrigin === 'otherlibraries' ||
    src.includes('gutenberg') ||
    src.includes('open library') ||
    src.includes('internet archive') ||
    src.includes('archive')
  ) {
    return 'otherlibraries';
  }

  if (
    sectionOrigin === 'community' ||
    src.includes('community') ||
    src.startsWith('by ')
  ) {
    return 'community';
  }

  if (
    sectionOrigin === 'anant' ||
    src.includes('anantlibrary') ||
    src.includes('telegram')
  ) {
    return 'anant';
  }

  return 'uploaded';
}

export function buildLibraryViewData({
  activeSection,
  telegramBooks = [],
  communityBooks = [],
  offlineBooks = [],
  gutenbergBooks = [],
  openLibraryBooks = [],
  internetArchiveBooks = [],
  loadMoreGutenberg,
  hasMoreGutenberg,
  loadingMoreGutenberg,
  loadMoreOpenLibrary,
  hasMoreOpenLibrary,
  loadingMoreOpenLibrary,
  loadMoreInternetArchive,
  hasMoreInternetArchive,
  loadingMoreInternetArchive,
  searchQuery = '',
  authorFilter = '',
  selectedLanguage = 'all',
  selectedGenre = 'all',
  selectedCategory = 'all',
}) {
  const filterOpts = {
    searchQuery,
    authorFilter,
    selectedLanguage,
    selectedGenre,
    selectedCategory,
  };

  // 1. AnantLibrary (All Books at top + All Category Shelves below)
  const filteredAdminBooks = telegramBooks.filter((b) => matchesSearchAndFilters(b, filterOpts));
  const anantSections = groupBooksByCategory(
    filteredAdminBooks,
    'AnantLibrary Official Collection',
    'No admin-uploaded books found yet.',
    {
      includeAllBooksTopRow: true,
      allBooksTitle: 'All Books',
      allBooksSubtitle: 'Browse all curated books across every category',
    }
  );

  // 2. Community Uploads (Reader-submitted & Admin-approved books)
  const filteredCommunityBooks = communityBooks.filter((b) =>
    matchesSearchAndFilters(b, filterOpts)
  );
  const communitySections = groupBooksByCategory(
    filteredCommunityBooks,
    'Community Uploads',
    'No community-uploaded books published yet. Upload yours from your Dashboard!',
    {
      includeAllBooksTopRow: filteredCommunityBooks.length > 0,
      allBooksTitle: 'All Community Books',
      allBooksSubtitle: 'All reader-published books',
    }
  );

  // 3. My Books (Full Categorized Offline Shelves)
  const filteredOffline = offlineBooks.filter((b) => matchesSearchAndFilters(b, filterOpts));

  const currentlyReading = filteredOffline
    .filter(
      (b) =>
        Boolean(b.lastOpenedAt) ||
        Number(b.progress || 0) > 0 ||
        Number(b.currentPage || 0) >= 1 ||
        Boolean(b.lastLocation)
    )
    .sort((a, b) => new Date(b.lastOpenedAt || 0).getTime() - new Date(a.lastOpenedAt || 0).getTime());

  const favoriteBooks = filteredOffline.filter((b) => Boolean(b.isFavorite));
  const localUploadedBooks = filteredOffline.filter(
    (b) => classifyOfflineBookOrigin(b) === 'uploaded'
  );
  const fromAnantLibrary = filteredOffline.filter(
    (b) => classifyOfflineBookOrigin(b) === 'anant'
  );
  const fromCommunity = filteredOffline.filter(
    (b) => classifyOfflineBookOrigin(b) === 'community'
  );
  const fromOtherLibraries = filteredOffline.filter(
    (b) => classifyOfflineBookOrigin(b) === 'otherlibraries'
  );

  const myUploadSections = [
    {
      id: 'my_currently_reading',
      title: 'Currently Reading',
      subtitle: 'Recently opened & in-progress books',
      books: currentlyReading,
    },
    {
      id: 'my_favorites',
      title: 'Favorites',
      subtitle: 'Your starred books',
      books: favoriteBooks,
    },
    {
      id: 'my_local_uploads',
      title: 'Uploaded Books',
      subtitle: 'PDFs & EPUBs added from your device',
      books: localUploadedBooks,
    },
    {
      id: 'my_from_anant',
      title: 'Books from AnantLibrary',
      subtitle: 'Saved offline from AnantLibrary shelf',
      books: fromAnantLibrary,
    },
    {
      id: 'my_from_community',
      title: 'Books from Community',
      subtitle: 'Saved offline from Community Uploads',
      books: fromCommunity,
    },
    {
      id: 'my_from_other',
      title: 'Books from Other Libraries',
      subtitle: 'Saved offline from Gutenberg, Open Library & Archive',
      books: fromOtherLibraries,
    },
  ];

  // 4. Other Libraries (External APIs)
  const otherLibrarySections = [
    {
      id: 'ext_gutenberg',
      title: 'Project Gutenberg',
      books: gutenbergBooks.filter((b) => matchesSearchAndFilters(b, filterOpts)),
      onLoadMore: loadMoreGutenberg,
      hasMore: hasMoreGutenberg,
      loadingMore: loadingMoreGutenberg,
    },
    {
      id: 'ext_openlibrary',
      title: 'Open Library',
      books: openLibraryBooks.filter((b) => matchesSearchAndFilters(b, filterOpts)),
      onLoadMore: loadMoreOpenLibrary,
      hasMore: hasMoreOpenLibrary,
      loadingMore: loadingMoreOpenLibrary,
    },
    {
      id: 'ext_archive',
      title: 'Internet Archive',
      books: internetArchiveBooks.filter((b) => matchesSearchAndFilters(b, filterOpts)),
      onLoadMore: loadMoreInternetArchive,
      hasMore: hasMoreInternetArchive,
      loadingMore: loadingMoreInternetArchive,
    },
  ];

  let sourceForCategories = filteredAdminBooks;
  if (activeSection === 'community') sourceForCategories = filteredCommunityBooks;
  else if (activeSection === 'myupload') sourceForCategories = filteredOffline;

  const availableCategories = Array.from(
    new Set(sourceForCategories.map((b) => normalizeCategoryLabel(b.category)).filter(Boolean))
  );

  return {
    anantSections,
    communitySections,
    myUploadSections,
    otherLibrarySections,
    availableCategories,
  };
}