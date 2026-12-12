import React, { useState, useEffect, useCallback } from 'react';
import { getAllOfflineBooks, saveBookOffline } from './db/offlineDb';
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
import UnifiedShelfCabinet from './components/shelf/UnifiedShelfCabinet';
import BookSettingsModal from './components/shelf/BookSettingsModal';
import ReaderWorkspace from './components/reader/ReaderWorkspace';
import { Upload } from 'lucide-react';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [shelfThemeId, setShelfThemeId] = useState('day');
  const [activeSection, setActiveSection] = useState('anant');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isCloudSyncOpen, setIsCloudSyncOpen] = useState(false);

  const [offlineBooks, setOfflineBooks] = useState([]);
  const [telegramBooks, setTelegramBooks] = useState([]);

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

  const loadOfflineBooks = useCallback(async () => {
    const stored = await getAllOfflineBooks();
    setOfflineBooks(stored);
  }, []);

  // Fetch published books from Telegram Channel Bridge
  const loadTelegramCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/telegram-catalog');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.books)) {
        setTelegramBooks(data.books);
      }
    } catch {
      // Silently fallback to offline/static catalog when offline or on local Vite without Vercel dev
    }
  }, []);

  useEffect(() => {
    loadOfflineBooks();
    loadTelegramCatalog();
  }, [loadOfflineBooks, loadTelegramCatalog]);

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
    myUploadSections,
    otherLibrarySections,
    availableCategories,
    currentSuggestions,
  } = buildLibraryViewData({
    activeSection,
    telegramBooks,
    offlineBooks,
    ...externalLibs,
    searchQuery,
    authorFilter,
    selectedLanguage,
    selectedGenre,
    selectedCategory,
  });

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
      const detectedFormat =
        catalogItem.format ||
        (blob.type === 'application/pdf' || catalogItem.epubUrl?.toLowerCase().includes('.pdf')
          ? 'pdf'
          : 'epub');

      const newId = await saveBookOffline({
        title: catalogItem.title,
        author: catalogItem.author,
        format: detectedFormat,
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
          onSelectSuggestion={(item) =>
            item.fileBlob ? setActiveBook(item) : handleOpenExternalBook(item)
          }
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
        onOpenCloudSync={() => setIsCloudSyncOpen(true)}
        driveProfile={cloudSync.driveProfile}
        syncState={cloudSync.syncState}
        lastSyncedAt={cloudSync.lastSyncedAt}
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