import React, { useState, useEffect, useCallback } from 'react';
import { getAllOfflineBooks, saveBookOffline, updateOfflineBook } from './db/offlineDb';
import { downloadExternalBookBlob } from './services/externalBooksApi';
import { SHELF_THEMES } from './config/shelfThemes';
import { useExternalLibraries } from './hooks/useExternalLibraries';
import { useAutoCloudSync } from './hooks/useAutoCloudSync';
import { buildLibraryViewData } from './utils/librarySections';
import SplashLoader from './components/common/SplashLoader';
import Navbar from './components/common/Navbar';
import FilterBar from './components/common/FilterBar';
import SideMenuDrawer from './components/common/SideMenuDrawer';
import CloudSyncModal from './components/common/CloudSyncModal';
import UploadBookModal from './components/common/UploadBookModal';
import TransferProgressBar from './components/common/TransferProgressBar';
import ShelfLoadingState from './components/common/ShelfLoadingState';
import UnifiedShelfCabinet from './components/shelf/UnifiedShelfCabinet';
import BookSettingsModal from './components/shelf/BookSettingsModal';
import ReaderWorkspace from './components/reader/ReaderWorkspace';
import { Upload } from 'lucide-react';
import { useUserSession } from './hooks/useUserSession';
import AuthPage from './pages/AuthPage';
import UserDashboardPage from './pages/UserDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';

export default function App() {
  const [routePath, setRoutePath] = useState(() => window.location.pathname || '/');
  const [showSplash, setShowSplash] = useState(() => window.location.pathname === '/');
  const [shelfThemeId, setShelfThemeId] = useState('day');
  const [activeSection, setActiveSection] = useState('anant');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isCloudSyncOpen, setIsCloudSyncOpen] = useState(false);

  const [offlineBooks, setOfflineBooks] = useState([]);
  const [adminBooks, setAdminBooks] = useState([]);
  const [communityBooks, setCommunityBooks] = useState([]);
  const [isCatalogLoading, setIsCatalogLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('all');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [authorFilter, setAuthorFilter] = useState('');

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [activeBook, setActiveBook] = useState(null);
  const [settingsBook, setSettingsBook] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');

  const shelfTheme = SHELF_THEMES[shelfThemeId] || SHELF_THEMES.day;
  const userSession = useUserSession();

  const navigate = useCallback((path) => {
    window.history.pushState({}, '', path);
    setRoutePath(path);
  }, []);

  useEffect(() => {
    const onPop = () => setRoutePath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const showToast = (msg) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(''), 3500);
  };

  const loadOfflineBooks = useCallback(async () => {
    const stored = await getAllOfflineBooks();
    setOfflineBooks(stored);
  }, []);

  const loadMergedCatalog = useCallback(async (showLoader = false) => {
    if (showLoader) setIsCatalogLoading(true);
    try {
      const [tgRes, dbRes] = await Promise.allSettled([
        fetch('/api/telegram-catalog').then((r) => (r.ok ? r.json() : { books: [] })),
        fetch('/api/books-hub?action=public-catalog').then((r) => (r.ok ? r.json() : { books: [] })),
      ]);

      const tgBooks =
        tgRes.status === 'fulfilled' && Array.isArray(tgRes.value.books) ? tgRes.value.books : [];

      const dbBooksRaw =
        dbRes.status === 'fulfilled' && Array.isArray(dbRes.value.books) ? dbRes.value.books : [];

      const overriddenTgIds = new Set(
        dbBooksRaw
          .filter((b) => b.storage_type === 'telegram' && b.external_ref_id)
          .map((b) => String(b.external_ref_id))
      );

      const visibleTgBooks = tgBooks.filter((tb) => !overriddenTgIds.has(String(tb.id)));

      const adminDbList = [];
      const userDbList = [];

      for (const b of dbBooksRaw) {
        const isAdminUpload =
          b.publisher_role === 'admin' || !b.submitted_by || b.storage_type === 'telegram';

        const normalized = {
          id: `db_${b.id}`,
          title: b.title,
          author: b.author || 'Author',
          category: b.category || 'Community Releases',
          format: b.format || 'pdf',
          coverUrl: b.cover_url || '',
          epubUrl: b.file_url,
          source: isAdminUpload
            ? 'AnantLibrary'
            : b.publisher_name
              ? `Community • By ${b.publisher_name}`
              : 'Community Uploads',
          language: 'all',
          genre: b.category || 'Community Releases',
        };

        if (isAdminUpload) {
          adminDbList.push(normalized);
        } else {
          userDbList.push(normalized);
        }
      }

      setAdminBooks([...adminDbList, ...visibleTgBooks]);
      setCommunityBooks(userDbList);
    } finally {
      if (showLoader) setIsCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOfflineBooks();
    loadMergedCatalog(true);

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadMergedCatalog(false);
      }
    }, 10000);

    const onFocus = () => loadMergedCatalog(false);
    window.addEventListener('focus', onFocus);

    let bc = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('anant_library_live_sync');
      bc.onmessage = () => loadMergedCatalog(false);
    }

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
      if (bc) bc.close();
    };
  }, [loadOfflineBooks, loadMergedCatalog]);

  const syncTriggerKey = offlineBooks
    .map((b) => `${b.id}-${b.isFavorite}-${b.progress || b.currentPage || 0}`)
    .join('|');

  const cloudSync = useAutoCloudSync({
    syncTriggerKey,
    onRestored: loadOfflineBooks,
  });

  const externalLibs = useExternalLibraries({
    activeSection,
    searchQuery,
    selectedLanguage,
    selectedGenre,
  });

  const {
    anantSections,
    communitySections,
    myUploadSections,
    otherLibrarySections,
    availableCategories,
  } = buildLibraryViewData({
    activeSection,
    telegramBooks: adminBooks,
    communityBooks,
    offlineBooks,
    ...externalLibs,
    searchQuery,
    authorFilter,
    selectedLanguage,
    selectedGenre,
    selectedCategory,
  });

  // Open an offline book and record it in Currently Reading immediately
  const handleOpenOfflineBook = async (book) => {
    const openedBook = {
      ...book,
      lastOpenedAt: Date.now(),
      currentPage: Math.max(1, Number(book.currentPage || 1)),
    };
    setActiveBook(openedBook);
    await updateOfflineBook(book.id, {
      lastOpenedAt: openedBook.lastOpenedAt,
      currentPage: openedBook.currentPage,
    });
    await loadOfflineBooks();
  };

  const handleOpenExternalBook = async (catalogItem) => {
    const existing = offlineBooks.find(
      (b) => b.title.toLowerCase() === catalogItem.title.toLowerCase()
    );

    if (existing?.fileBlob) {
      const cachedHead = await existing.fileBlob.slice(0, 32).text();
      const isCorruptHtml =
        cachedHead.trimStart().toLowerCase().startsWith('<!doctype') ||
        cachedHead.trimStart().toLowerCase().startsWith('<html');

      if (!isCorruptHtml && existing.fileBlob.size > 100) {
        await handleOpenOfflineBook(existing);
        return;
      }
    }

    try {
      showToast(`Downloading "${catalogItem.title}"... Please wait`);
      const blob = await downloadExternalBookBlob(catalogItem.epubUrl, catalogItem.title);

      const headerSlice = await blob.slice(0, 32).text();
      const trimmedHead = headerSlice.trimStart();

      if (
        trimmedHead.toLowerCase().startsWith('<!doctype') ||
        trimmedHead.toLowerCase().startsWith('<html')
      ) {
        throw new Error('Downloaded file is an HTML page, not a valid PDF/EPUB.');
      }

      let detectedFormat = catalogItem.format;
      if (trimmedHead.startsWith('%PDF')) {
        detectedFormat = 'pdf';
      } else if (trimmedHead.startsWith('PK')) {
        detectedFormat = 'epub';
      } else if (!detectedFormat) {
        detectedFormat = 'pdf';
      }

      const typedBlob = new Blob([blob], {
        type: detectedFormat === 'pdf' ? 'application/pdf' : 'application/epub+zip',
      });

      const newId = await saveBookOffline({
        title: catalogItem.title,
        author: catalogItem.author,
        format: detectedFormat,
        fileBlob: typedBlob,
        coverUrl: catalogItem.coverUrl,
        source: catalogItem.source || 'AnantLibrary',
        originSection: activeSection,
        lastOpenedAt: Date.now(),
        currentPage: 1,
      });
      const updated = await getAllOfflineBooks();
      setOfflineBooks(updated);
      const savedBook = updated.find((b) => b.id === newId) || updated[0];
      if (savedBook) setActiveBook(savedBook);
    } catch (err) {
      showToast(err.message || 'Unable to load book right now.');
    }
  };

  if (routePath === '/login') {
    return (
      <>
        <AuthPage session={userSession} onNavigate={navigate} />
        <TransferProgressBar />
      </>
    );
  }

  if (routePath === '/dashboard') {
    return (
      <>
        <UserDashboardPage
          session={userSession}
          onNavigate={navigate}
          onCatalogUpdated={() => loadMergedCatalog(false)}
        />
        <TransferProgressBar />
      </>
    );
  }

  if (routePath === '/admin') {
    return (
      <>
        <AdminDashboardPage
          session={userSession}
          onNavigate={navigate}
          onCatalogUpdated={() => loadMergedCatalog(false)}
        />
        <TransferProgressBar />
      </>
    );
  }

  if (showSplash) {
    return <SplashLoader onFinish={() => setShowSplash(false)} />;
  }

  const handleProfileRouteClick = () => {
    if (!userSession.user) {
      navigate('/login');
    } else if (userSession.user.role === 'admin') {
      navigate('/admin');
    } else {
      navigate('/dashboard');
    }
  };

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
          onSearchChange={setSearchQuery}
          shelfThemes={Object.values(SHELF_THEMES)}
          currentThemeId={shelfThemeId}
          onSelectTheme={setShelfThemeId}
          shelfTheme={shelfTheme}
          user={userSession.user}
          onOpenProfile={handleProfileRouteClick}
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
        communityCount={communityBooks.length}
        myUploadCount={offlineBooks.length}
        onOpenCloudSync={() => setIsCloudSyncOpen(true)}
        driveProfile={cloudSync.driveProfile}
        syncState={cloudSync.syncState}
        lastSyncedAt={cloudSync.lastSyncedAt}
        shelfTheme={shelfTheme}
        user={userSession.user}
        onOpenProfile={handleProfileRouteClick}
      />

      <main className="flex-1 min-h-0 w-full overflow-hidden">
        {activeSection === 'anant' &&
          (isCatalogLoading && adminBooks.length === 0 ? (
            <ShelfLoadingState
              title="Loading AnantLibrary Collection..."
              subtitle="Fetching admin-curated books and Telegram vault catalog. Please wait..."
              shelfTheme={shelfTheme}
            />
          ) : (
            <UnifiedShelfCabinet
              sections={anantSections}
              onOpenBook={handleOpenExternalBook}
              shelfTheme={shelfTheme}
            />
          ))}

        {activeSection === 'community' &&
          (isCatalogLoading && communityBooks.length === 0 ? (
            <ShelfLoadingState
              title="Loading Community Uploads..."
              subtitle="Fetching reader-shared books approved by AnantLibrary. Please wait..."
              shelfTheme={shelfTheme}
            />
          ) : (
            <UnifiedShelfCabinet
              sections={communitySections}
              onOpenBook={handleOpenExternalBook}
              shelfTheme={shelfTheme}
              topBannerAction={
                <button
                  onClick={() => navigate(userSession.user ? '/dashboard' : '/login')}
                  style={{
                    backgroundColor: shelfTheme.accentBg,
                    color: shelfTheme.accentText,
                  }}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shadow hover:opacity-90 transition cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>+ Publish to Community</span>
                </button>
              }
            />
          ))}

        {activeSection === 'myupload' && (
          <UnifiedShelfCabinet
            sections={myUploadSections}
            onOpenBook={handleOpenOfflineBook}
            onOpenBookSettings={(book) => setSettingsBook(book)}
            shelfTheme={shelfTheme}
            topBannerAction={
              <>
                <span className="text-xs font-semibold opacity-80">
                  Saved in My Books: {offlineBooks.length}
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

        {activeSection === 'otherlibraries' &&
          (externalLibs.isLoadingExternal ? (
            <ShelfLoadingState
              title="Searching Global Public Libraries..."
              subtitle="Connecting to Project Gutenberg, Open Library & Internet Archive. Please wait..."
              shelfTheme={shelfTheme}
            />
          ) : (
            <UnifiedShelfCabinet
              sections={otherLibrarySections}
              onOpenBook={handleOpenExternalBook}
              shelfTheme={shelfTheme}
              topBannerAction={
                externalLibs.externalError ? (
                  <span className="text-xs text-red-600 font-semibold">
                    {externalLibs.externalError}
                  </span>
                ) : null
              }
            />
          ))}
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

      <CloudSyncModal
        isOpen={isCloudSyncOpen}
        onClose={() => setIsCloudSyncOpen(false)}
        syncState={cloudSync.syncState}
        lastSyncedAt={cloudSync.lastSyncedAt}
        onConnectAndSync={cloudSync.connectAndSyncNow}
        onSyncNowManual={cloudSync.syncNowManual}
        onUnlinkDrive={cloudSync.unlinkDrive}
        shelfTheme={shelfTheme}
      />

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
        shelfTheme={shelfTheme}
      />

      <TransferProgressBar />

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