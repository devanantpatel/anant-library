import React, { useState, useEffect } from 'react';
import { getAllOfflineBooks, saveBookOffline } from './db/offlineDb';
import {
  fetchGutenbergPage,
  fetchOpenLibraryPage,
  fetchInternetArchivePage,
  downloadExternalBookBlob,
} from './services/externalBooksApi';
import { SHELF_THEMES } from './config/shelfThemes';
import { ANANT_LIBRARY_CATALOG } from './data/anantCatalog';
import SplashLoader from './components/common/SplashLoader';
import Navbar from './components/common/Navbar';
import FilterBar from './components/common/FilterBar';
import SideMenuDrawer from './components/common/SideMenuDrawer';
import UploadBookModal from './components/common/UploadBookModal';
import UnifiedShelfCabinet from './components/shelf/UnifiedShelfCabinet';
import BookSettingsModal from './components/shelf/BookSettingsModal';
import ReaderWorkspace from './components/reader/ReaderWorkspace';
import { Upload } from 'lucide-react';

const ALL_ANANT_CATEGORIES = [...new Set(ANANT_LIBRARY_CATALOG.map((b) => b.category))];

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [shelfThemeId, setShelfThemeId] = useState('day');
  const [activeSection, setActiveSection] = useState('anant');
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const [offlineBooks, setOfflineBooks] = useState([]);

  const [gutState, setGutState] = useState({ books: [], page: 1, loading: false });
  const [olState, setOlState] = useState({ books: [], page: 1, loading: false });
  const [iaState, setIaState] = useState({ books: [], page: 1, loading: false });

  const [searchQuery, setSearchQuery] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('all');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [authorFilter, setAuthorFilter] = useState('');

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [activeBook, setActiveBook] = useState(null);
  const [settingsBook, setSettingsBook] = useState(null);
  const [loadingCatalogBookId, setLoadingCatalogBookId] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');

  const shelfTheme = SHELF_THEMES[shelfThemeId] || SHELF_THEMES.day;

  const showToast = (msg) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(''), 3000);
  };

  const loadOfflineBooks = async () => {
    const stored = await getAllOfflineBooks();
    setOfflineBooks(stored);
  };

  useEffect(() => {
    loadOfflineBooks();
  }, []);

  useEffect(() => {
    if (activeSection !== 'otherlibraries' && !searchQuery.trim()) return;
    let cancelled = false;

    const timer = setTimeout(() => {
      const filters = {
        query: searchQuery,
        language: selectedLanguage,
        genre: selectedGenre,
        page: 1,
      };

      setGutState((prev) => ({ ...prev, page: 1, loading: true }));
      setOlState((prev) => ({ ...prev, page: 1, loading: true }));
      setIaState((prev) => ({ ...prev, page: 1, loading: true }));

      fetchGutenbergPage(filters).then((res) => {
        if (!cancelled) setGutState({ books: res, page: 1, loading: false });
      });

      fetchOpenLibraryPage(filters).then((res) => {
        if (!cancelled) setOlState({ books: res, page: 1, loading: false });
      });

      fetchInternetArchivePage(filters).then((res) => {
        if (!cancelled) setIaState({ books: res, page: 1, loading: false });
      });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeSection, searchQuery, selectedLanguage, selectedGenre]);

  const handleLoadMoreGutenberg = async () => {
    const nextPage = gutState.page + 1;
    setGutState((prev) => ({ ...prev, loading: true }));
    const more = await fetchGutenbergPage({
      query: searchQuery,
      language: selectedLanguage,
      genre: selectedGenre,
      page: nextPage,
    });
    setGutState((prev) => ({
      books: [...prev.books, ...more],
      page: nextPage,
      loading: false,
    }));
  };

  const handleLoadMoreOpenLibrary = async () => {
    const nextPage = olState.page + 1;
    setOlState((prev) => ({ ...prev, loading: true }));
    const more = await fetchOpenLibraryPage({
      query: searchQuery,
      language: selectedLanguage,
      genre: selectedGenre,
      page: nextPage,
    });
    setOlState((prev) => ({
      books: [...prev.books, ...more],
      page: nextPage,
      loading: false,
    }));
  };

  const handleLoadMoreArchive = async () => {
    const nextPage = iaState.page + 1;
    setIaState((prev) => ({ ...prev, loading: true }));
    const more = await fetchInternetArchivePage({
      query: searchQuery,
      language: selectedLanguage,
      genre: selectedGenre,
      page: nextPage,
    });
    setIaState((prev) => ({
      books: [...prev.books, ...more],
      page: nextPage,
      loading: false,
    }));
  };

  const handleOpenExternalBook = async (catalogItem) => {
    const existing = offlineBooks.find(
      (b) => b.title.toLowerCase() === catalogItem.title.toLowerCase()
    );
    if (existing) {
      setActiveBook(existing);
      return;
    }

    try {
      setLoadingCatalogBookId(catalogItem.id);
      const blob = await downloadExternalBookBlob(catalogItem.epubUrl);
      const newId = await saveBookOffline({
        title: catalogItem.title,
        author: catalogItem.author,
        format: 'epub',
        fileBlob: blob,
        coverUrl: catalogItem.coverUrl,
        source: catalogItem.source || 'AnantLibrary',
      });
      const updated = await getAllOfflineBooks();
      setOfflineBooks(updated);
      const savedBook = updated.find((b) => b.id === newId) || updated[0];
      if (savedBook) setActiveBook(savedBook);
    } catch (err) {
      showToast(err.message || 'Unable to load book right now.');
    } finally {
      setLoadingCatalogBookId(null);
    }
  };

  const matchesFilters = (book) => {
    const q = searchQuery.toLowerCase().trim();
    const a = authorFilter.toLowerCase().trim();

    if (q && !book.title.toLowerCase().includes(q) && !book.author.toLowerCase().includes(q)) {
      return false;
    }
    if (a && !book.author.toLowerCase().includes(a)) {
      return false;
    }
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

  const filteredCatalog = ANANT_LIBRARY_CATALOG.filter(matchesFilters);
  const anantSections = ALL_ANANT_CATEGORIES.filter(
    (cat) => selectedCategory === 'all' || cat === selectedCategory
  ).map((cat) => ({
    title: cat,
    books: filteredCatalog.filter((b) => b.category === cat),
  }));

  const filteredMyUploads = offlineBooks.filter(matchesFilters);
  const rawMyUploadSections = [
    {
      title: 'Currently Reading',
      books: filteredMyUploads.slice(0, 6),
    },
    {
      title: 'My Favorites',
      books: filteredMyUploads.filter((b) => b.isFavorite),
    },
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
      onLoadMore: handleLoadMoreGutenberg,
      isLoadingMore: gutState.loading,
    },
    {
      title: 'Open Library',
      books: olState.books.filter(matchesFilters),
      onLoadMore: handleLoadMoreOpenLibrary,
      isLoadingMore: olState.loading,
    },
    {
      title: 'Internet Archive',
      books: iaState.books.filter(matchesFilters),
      onLoadMore: handleLoadMoreArchive,
      isLoadingMore: iaState.loading,
    },
  ];
  const otherLibrarySections = rawOtherSections.filter(
    (sec) => selectedCategory === 'all' || sec.title === selectedCategory
  );

  const availableCategories =
    activeSection === 'anant'
      ? ALL_ANANT_CATEGORIES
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

  if (showSplash) {
    return <SplashLoader onFinish={() => setShowSplash(false)} />;
  }

  return (
    <div
      style={{ backgroundColor: shelfTheme.pageBg, color: shelfTheme.cardText }}
      className="h-[100dvh] w-full overflow-hidden overscroll-none flex flex-col transition-colors duration-300"
    >
      <div className="shrink-0">
        <Navbar
          activeSection={activeSection}
          onOpenMenu={() => setIsMenuOpen(true)}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          suggestions={currentSuggestions}
          onSelectSuggestion={(item) => {
            if (item.fileBlob) setActiveBook(item);
            else handleOpenExternalBook(item);
          }}
          onOpenUploadModal={() => setIsUploadModalOpen(true)}
          shelfThemeId={shelfThemeId}
          setShelfThemeId={setShelfThemeId}
          shelfTheme={shelfTheme}
        />

        <FilterBar
          isOpen={isFilterOpen}
          onToggle={() => setIsFilterOpen(!isFilterOpen)}
          selectedLanguage={selectedLanguage}
          setSelectedLanguage={setSelectedLanguage}
          selectedGenre={selectedGenre}
          setSelectedGenre={setSelectedGenre}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          authorFilter={authorFilter}
          setAuthorFilter={setAuthorFilter}
          availableCategories={availableCategories}
          shelfTheme={shelfTheme}
        />
      </div>

      {/* Non-blocking subtle status pill (No modal popup!) */}
      {statusBanner && (
        <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-zinc-900/90 text-zinc-100 text-xs font-medium shadow-lg pointer-events-none">
          {statusBanner}
        </div>
      )}

      <SideMenuDrawer
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          setSelectedCategory('all');
        }}
        myUploadCount={offlineBooks.length}
        shelfTheme={shelfTheme}
      />

      <main className="flex-1 min-h-0 w-full overflow-hidden">
        {activeSection === 'anant' && (
          <UnifiedShelfCabinet
            sections={anantSections}
            onOpenBook={handleOpenExternalBook}
            loadingBookId={loadingCatalogBookId}
            shelfTheme={shelfTheme}
          />
        )}

        {activeSection === 'myupload' && (
          <UnifiedShelfCabinet
            sections={myUploadSections}
            onOpenBook={(book) => setActiveBook(book)}
            onOpenBookSettings={(book) => setSettingsBook(book)}
            shelfTheme={shelfTheme}
            topBannerAction={
              <>
                <span className="text-xs font-semibold opacity-80">
                  Offline Books Saved: {offlineBooks.length}
                </span>
                <button
                  onClick={() => setIsUploadModalOpen(true)}
                  style={{
                    backgroundColor: shelfTheme.accentBg,
                    color: shelfTheme.accentText,
                  }}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shadow hover:opacity-90 transition cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>+ Add PDF / EPUB</span>
                </button>
              </>
            }
          />
        )}

        {activeSection === 'otherlibraries' && (
          <UnifiedShelfCabinet
            sections={otherLibrarySections}
            onOpenBook={handleOpenExternalBook}
            loadingBookId={loadingCatalogBookId}
            shelfTheme={shelfTheme}
          />
        )}
      </main>

      <footer
        style={{
          backgroundColor: shelfTheme.headerBg,
          borderColor: shelfTheme.headerBorder,
        }}
        className="shrink-0 py-2.5 border-t text-center text-xs opacity-80"
      >
        AnantLibrary • Designed &amp; Developed by{' '}
        <a
          href="https://github.com/devanantpatel"
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold underline"
        >
          AnantPatel
        </a>
      </footer>

      <UploadBookModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onBookAdded={() => {
          loadOfflineBooks();
          setActiveSection('myupload');
        }}
      />

      <BookSettingsModal
        book={settingsBook}
        onClose={() => setSettingsBook(null)}
        onUpdated={loadOfflineBooks}
      />

      {activeBook && (
        <ReaderWorkspace
          book={activeBook}
          onClose={() => {
            setActiveBook(null);
            loadOfflineBooks();
          }}
          onBookUpdated={loadOfflineBooks}
        />
      )}
    </div>
  );
}