import { ANANT_LIBRARY_CATALOG } from '../data/anantCatalog';

export function buildLibraryViewData({
  activeSection,
  telegramBooks = [],
  offlineBooks,
  gutState,
  olState,
  iaState,
  loadMoreGutenberg,
  loadMoreOpenLibrary,
  loadMoreArchive,
  searchQuery,
  authorFilter,
  selectedLanguage,
  selectedGenre,
  selectedCategory,
}) {
  const q = searchQuery.toLowerCase().trim();
  const a = authorFilter.toLowerCase().trim();

  const matchesFilters = (book) => {
    if (q && !book.title.toLowerCase().includes(q) && !book.author.toLowerCase().includes(q)) {
      return false;
    }
    if (a && !book.author.toLowerCase().includes(a)) return false;
    if (selectedLanguage !== 'all' && book.language && book.language !== selectedLanguage) {
      return false;
    }
    if (
      selectedGenre !== 'all' &&
      book.genre &&
      !book.genre.toLowerCase().includes(selectedGenre.toLowerCase())
    ) {
      return false;
    }
    return true;
  };

  // Merge Telegram Channel books (newest first) with static AnantLibrary catalog
  const combinedAnantCatalog = [...telegramBooks, ...ANANT_LIBRARY_CATALOG];
  const allAnantCategories = [
    ...new Set(combinedAnantCatalog.map((b) => b.category || 'Community Releases')),
  ];

  const filteredCatalog = combinedAnantCatalog.filter(matchesFilters);
  const anantSections = allAnantCategories
    .filter((cat) => selectedCategory === 'all' || cat === selectedCategory)
    .map((cat) => ({
      title: cat,
      books: filteredCatalog.filter((b) => (b.category || 'Community Releases') === cat),
    }));

  const filteredMyUploads = offlineBooks.filter(matchesFilters);
  const rawMyUploadSections = [
    { title: 'Currently Reading', books: filteredMyUploads.slice(0, 6) },
    { title: 'My Favorites', books: filteredMyUploads.filter((b) => b.isFavorite) },
    {
      title: 'Saved from AnantLibrary',
      books: filteredMyUploads.filter((b) => b.source === 'AnantLibrary'),
    },
    {
      title: 'Saved from Other Libraries',
      books: filteredMyUploads.filter(
        (b) => b.source !== 'local' && b.source !== 'AnantLibrary'
      ),
    },
    {
      title: 'My Uploaded Books',
      books: filteredMyUploads.filter((b) => b.source === 'local'),
    },
  ];
  const myUploadSections = rawMyUploadSections.filter(
    (sec) => selectedCategory === 'all' || sec.title === selectedCategory
  );

  const rawOtherSections = [
    {
      title: 'Project Gutenberg',
      books: gutState.books.filter(matchesFilters),
      onLoadMore: loadMoreGutenberg,
      isLoadingMore: gutState.loading,
    },
    {
      title: 'Open Library',
      books: olState.books.filter(matchesFilters),
      onLoadMore: loadMoreOpenLibrary,
      isLoadingMore: olState.loading,
    },
    {
      title: 'Internet Archive',
      books: iaState.books.filter(matchesFilters),
      onLoadMore: loadMoreArchive,
      isLoadingMore: iaState.loading,
    },
  ];
  const otherLibrarySections = rawOtherSections.filter(
    (sec) => selectedCategory === 'all' || sec.title === selectedCategory
  );

  const availableCategories =
    activeSection === 'anant'
      ? allAnantCategories
      : activeSection === 'myupload'
        ? rawMyUploadSections.map((s) => s.title)
        : rawOtherSections.map((s) => s.title);

  const allSearchableBooks = [
    ...filteredMyUploads,
    ...filteredCatalog,
    ...gutState.books.filter(matchesFilters),
    ...olState.books.filter(matchesFilters),
    ...iaState.books.filter(matchesFilters),
  ];

  const currentSuggestions =
    activeSection === 'anant'
      ? [...filteredCatalog, ...allSearchableBooks.filter((b) => b.source !== 'AnantLibrary')]
      : activeSection === 'myupload'
        ? [...filteredMyUploads, ...allSearchableBooks.filter((b) => !b.fileBlob)]
        : allSearchableBooks;

  return {
    anantSections,
    myUploadSections,
    otherLibrarySections,
    availableCategories,
    currentSuggestions,
  };
}