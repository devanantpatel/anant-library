import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  List,
  Volume2,
  Share2,
  Bookmark,
  Moon,
  Sun,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Highlighter,
  Maximize2,
} from 'lucide-react';
import PdfPageRenderer from './PdfPageRenderer';
import EpubPageRenderer from './EpubPageRenderer';
import AudioReadAloudBar from './AudioReadAloudBar';
import TocDrawer from './TocDrawer';
import FullscreenReaderHud from './FullscreenReaderHud';
import HighlightManager from '../features/HighlightManager';
import { useReaderSpeech } from '../../hooks/useReaderSpeech';
import { useReaderFullscreen } from '../../hooks/useReaderFullscreen';
import {
  addHighlight,
  getBookHighlights,
  removeHighlight,
  toggleBookmark,
  getBookBookmarks,
  removeBookmark,
  updateBookProgress,
  updateOfflineBook,
} from '../../db/offlineDb';

const MIN_ZOOM_PERCENT = 50;
const MAX_ZOOM_PERCENT = 250;
const ZOOM_STEP_PERCENT = 15;

const READER_THEMES = {
  paper: {
    id: 'paper',
    pageBg: '#FDFBF7',
    uiBg: '#F4EFE6',
    text: '#1F1A14',
    border: 'rgba(68, 51, 32, 0.18)',
  },
  sepia: {
    id: 'sepia',
    pageBg: '#F3E7CE',
    uiBg: '#E7D7B7',
    text: '#2E2114',
    border: 'rgba(89, 60, 29, 0.22)',
  },
  night: {
    id: 'night',
    pageBg: '#141518',
    uiBg: '#1C1E24',
    text: '#E6E7EB',
    border: 'rgba(255, 255, 255, 0.14)',
  },
};

function getSelectedText() {
  try {
    const sel = window.getSelection?.();
    if (!sel) return '';
    return String(sel.toString?.() ?? '').trim();
  } catch {
    return '';
  }
}

export default function ReaderWorkspace({
  book,
  onClose,
  onBookUpdated,
  onShareBook,
  onProgressChange,
}) {
  const isEpub =
    book?.format?.toLowerCase() === 'epub' ||
    String(book?.title || '').toLowerCase().endsWith('.epub');
  const bookId = book?.id;
  const canPersistDb = typeof bookId === 'number';

  const [themeId, setThemeId] = useState('paper');
  const [zoomPercent, setZoomPercent] = useState(100);
  const [brightness] = useState(100);
  const [contrast] = useState(100);
  const [bionicEnabled] = useState(false);

  const [currentPage, setCurrentPage] = useState(
    Math.max(1, Number(book?.currentPage || book?.lastLocation || 1))
  );
  const [totalPages, setTotalPages] = useState(Number(book?.totalPages || 0));
  const [epubLocation, setEpubLocation] = useState(book?.lastCfi || book?.cfi || '');
  const [toc, setToc] = useState([]);
  const [tocOpen, setTocOpen] = useState(false);

  const [bookmarks, setBookmarks] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [selectionState, setSelectionState] = useState(null);
  const [highlighterToolbarOpen, setHighlighterToolbarOpen] = useState(false);

  const [audioBarOpen, setAudioBarOpen] = useState(false);
  const [autoAdvancePage, setAutoAdvancePage] = useState(false);
  const [highlightEnabled, setHighlightEnabled] = useState(false);
  const [toast, setToast] = useState('');

  const rootRef = useRef(null);
  const mainRef = useRef(null);
  const renditionRef = useRef(null);
  const pageWrapperRef = useRef(null);
  const toastTimerRef = useRef(null);
  const tapRef = useRef({ x: 0, y: 0, moved: false, active: false });

  const speech = useReaderSpeech();
  const theme = READER_THEMES[themeId] || READER_THEMES.paper;
  const { isFullscreen, toggleFullscreen } = useReaderFullscreen(rootRef);

  const fontSizeScale = useMemo(() => zoomPercent / 100, [zoomPercent]);
  const fontSizePercent = zoomPercent;

  const handleZoomOut = useCallback(() => {
    setZoomPercent((z) => Math.max(MIN_ZOOM_PERCENT, z - ZOOM_STEP_PERCENT));
  }, []);

  const handleZoomIn = useCallback(() => {
    setZoomPercent((z) => Math.min(MAX_ZOOM_PERCENT, z + ZOOM_STEP_PERCENT));
  }, []);

  const handleAutoFit = useCallback(() => {
    setZoomPercent(100);
    if (mainRef.current) {
      mainRef.current.scrollLeft = 0;
      mainRef.current.scrollTop = 0;
    }
  }, []);

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const refreshAnnotations = useCallback(async () => {
    if (!canPersistDb) return;
    try {
      const [bmList, hlList] = await Promise.all([
        getBookBookmarks(bookId),
        getBookHighlights(bookId),
      ]);
      setBookmarks(bmList);
      setHighlights(hlList);
    } catch {
      // Ignore IndexedDB read errors
    }
  }, [bookId, canPersistDb]);

  useEffect(() => {
    setCurrentPage(Math.max(1, Number(book?.currentPage || book?.lastLocation || 1)));
    setTotalPages(Number(book?.totalPages || 0));
    setEpubLocation(book?.lastCfi || book?.cfi || '');
    setZoomPercent(100);
    setToc([]);
    setSelectionState(null);
    setHighlighterToolbarOpen(false);
    setHighlightEnabled(false);
    try {
      speech.stop?.();
    } catch {
      // Ignore
    }
    refreshAnnotations();
  }, [bookId, refreshAnnotations]);

  const handleTocLoaded = useCallback(
    (items) => {
      setToc(items || []);
      if (isEpub && Array.isArray(items) && items.length > 0) {
        setTotalPages((prev) => (prev > 0 ? prev : items.length));
      }
    },
    [isEpub]
  );

  const handlePdfTotalPagesLoaded = useCallback(
    (pages) => {
      const safeTotal = Math.max(0, Number(pages || 0));
      setTotalPages(safeTotal);
      if (canPersistDb && safeTotal > 0 && Number(book?.totalPages || 0) !== safeTotal) {
        updateOfflineBook(bookId, { totalPages: safeTotal }).catch(() => {});
      }
    },
    [bookId, book?.totalPages, canPersistDb]
  );

  useEffect(() => {
    if (!isFullscreen) return;
    setTocOpen(false);
    setAudioBarOpen(false);
  }, [isFullscreen]);

  const persistProgress = useCallback(
    async ({ page, cfi }) => {
      const nextPage = page ?? currentPage;
      const nextCfi = cfi ?? epubLocation;
      if (canPersistDb) {
        try {
          await updateBookProgress(bookId, nextPage);
          if (cfi) {
            await updateOfflineBook(bookId, { lastCfi: cfi });
          }
          onBookUpdated?.();
        } catch {
          // Ignore DB progress write errors
        }
      }
      onProgressChange?.({
        currentPage: nextPage,
        totalPages,
        cfi: nextCfi,
      });
    },
    [bookId, canPersistDb, currentPage, totalPages, epubLocation, onBookUpdated, onProgressChange]
  );

  const pageHighlights = useMemo(
    () => highlights.filter((h) => Number(h.location) === Number(currentPage)),
    [highlights, currentPage]
  );

  const isCurrentPageBookmarked = useMemo(
    () =>
      bookmarks.some((bm) =>
        isEpub
          ? epubLocation && String(bm.location) === String(epubLocation)
          : Number(bm.location) === Number(currentPage)
      ),
    [bookmarks, isEpub, epubLocation, currentPage]
  );

  const handleToggleBookmark = async () => {
    const location = isEpub ? epubLocation || `page-${currentPage}` : currentPage;
    const label = isEpub ? `EPUB Bookmark (Sheet #${currentPage})` : `Page ${currentPage}`;

    if (canPersistDb) {
      const res = await toggleBookmark(bookId, location, label);
      await refreshAnnotations();
      showToast(res.added ? `Bookmarked ${label}` : 'Bookmark removed');
    } else {
      showToast('Save book offline to persist bookmarks');
    }
  };

  const handlePdfTextSelected = useCallback((text, pageNum, rects = []) => {
    const clean = String(text || '').trim();
    if (!clean) return;
    setSelectionState({ text: clean, location: pageNum, rects, cfiRange: '' });
    setHighlighterToolbarOpen(true);
  }, []);

  const handleEpubTextSelected = useCallback(
    (text, cfiRange) => {
      const clean = String(text || '').trim();
      if (!clean) return;
      setSelectionState({
        text: clean,
        location: cfiRange || `page-${currentPage}`,
        rects: [],
        cfiRange,
      });
      setHighlighterToolbarOpen(true);
    },
    [currentPage]
  );

  const handleToggleHighlighterToolbar = () => {
    if (highlighterToolbarOpen || selectionState?.text) {
      setHighlighterToolbarOpen(false);
      setSelectionState(null);
      return;
    }
    const currentSel = getSelectedText().replace(/\s+/g, ' ');
    if (!currentSel) {
      showToast('Select text on the page to highlight');
      return;
    }
    setSelectionState({
      text: currentSel,
      location: currentPage,
      rects: [],
      cfiRange: '',
    });
    setHighlighterToolbarOpen(true);
  };

  const handleSaveHighlight = async (text, color, note = '', styleType = 'highlight') => {
    const cleanText = String(text || '').trim();
    if (!cleanText) return;
    if (!canPersistDb) {
      showToast('Save book offline to persist highlights & notes');
      return;
    }
    await addHighlight(
      bookId,
      cleanText,
      color,
      selectionState?.location ?? currentPage,
      note,
      styleType,
      selectionState?.rects || []
    );
    await refreshAnnotations();
    showToast(note ? 'Highlight & note saved' : 'Highlight saved');
  };

  const handleRemoveMatchingHighlight = async (text) => {
    if (!canPersistDb) return;
    const target = String(text || '').trim().toLowerCase();
    const matches = highlights.filter((h) => String(h.text || '').trim().toLowerCase() === target);
    for (const m of matches) {
      await removeHighlight(m.id);
    }
    await refreshAnnotations();
    showToast('Matching highlight removed');
  };

  const handleJumpToLocation = (location) => {
    setTocOpen(false);
    try {
      speech.stop?.();
    } catch {
      // Ignore
    }
    if (typeof location === 'number') {
      setCurrentPage(location);
      persistProgress({ page: location });
    } else if (typeof location === 'string' && location) {
      renditionRef.current?.display?.(location);
      setEpubLocation(location);
    }
  };

  const extractReadableText = () => {
    if (isEpub) {
      const chunks = [];
      try {
        renditionRef.current?.getContents()?.forEach((contents) => {
          const text = contents?.document?.body?.innerText || '';
          if (text.trim()) chunks.push(text.trim());
        });
      } catch {
        // Ignore
      }
      return chunks.join('\n');
    }
    const textLayer = pageWrapperRef.current?.querySelector('.pdf-text-layer');
    return textLayer?.innerText?.trim() || '';
  };

  const handlePrevPage = useCallback(() => {
    try {
      speech.stop?.();
    } catch {
      // Ignore
    }
    setSelectionState(null);
    setHighlighterToolbarOpen(false);

    if (isEpub) {
      renditionRef.current?.prev?.();
      setCurrentPage((p) => Math.max(1, p - 1));
    } else {
      const next = Math.max(1, currentPage - 1);
      setCurrentPage(next);
      persistProgress({ page: next });
    }
  }, [speech, isEpub, currentPage, persistProgress]);

  const handleNextPage = useCallback(() => {
    try {
      speech.stop?.();
    } catch {
      // Ignore
    }
    setSelectionState(null);
    setHighlighterToolbarOpen(false);

    if (isEpub) {
      renditionRef.current?.next?.();
      setCurrentPage((p) => (totalPages ? Math.min(totalPages, p + 1) : p + 1));
    } else {
      const next = totalPages ? Math.min(totalPages, currentPage + 1) : currentPage + 1;
      setCurrentPage(next);
      persistProgress({ page: next });
    }
  }, [speech, isEpub, currentPage, totalPages, persistProgress]);

  const handlePlayCurrentPage = () => {
    const text = extractReadableText();
    if (!text) return;
    speech.speakText(text, {
      onFinished: () => {
        if (autoAdvancePage) handleNextPage();
      },
    });
  };

  const cycleTheme = () => {
    setThemeId((prev) => (prev === 'paper' ? 'sepia' : prev === 'sepia' ? 'night' : 'paper'));
  };

  const hasSelectedPill = Boolean(selectionState?.text);
  const canEdgeTap =
    !isEpub && !tocOpen && !audioBarOpen && !highlighterToolbarOpen && !hasSelectedPill;

  const handleMainPointerDown = (e) => {
    if (!canEdgeTap || e.button !== 0) {
      tapRef.current.active = false;
      return;
    }
    tapRef.current = { x: e.clientX, y: e.clientY, moved: false, active: true };
  };

  const handleMainPointerMove = (e) => {
    if (!tapRef.current.active) return;
    const dx = Math.abs(e.clientX - tapRef.current.x);
    const dy = Math.abs(e.clientY - tapRef.current.y);
    if (dx > 8 || dy > 8) {
      tapRef.current.moved = true;
    }
  };

  const handleMainPointerUp = (e) => {
    if (!tapRef.current.active) return;
    const moved = tapRef.current.moved;
    tapRef.current.active = false;

    if (moved) return;
    if (getSelectedText()) return;

    const host = mainRef.current;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    if (!rect.width) return;

    const relX = e.clientX - rect.left;
    if (relX < rect.width * 0.5) {
      handlePrevPage();
    } else {
      handleNextPage();
    }
  };

  const activeSpokenText =
    highlightEnabled && speech.status === 'playing' ? speech.activeChunkText : '';
  const activeWordText =
    highlightEnabled && speech.status === 'playing' ? speech.activeWordText : '';

  const pageLabel = totalPages ? `${currentPage} / ${totalPages}` : `${currentPage}`;

  return (
    <div
      ref={rootRef}
      style={{ backgroundColor: isFullscreen ? theme.pageBg : theme.uiBg, color: theme.text }}
      className="fixed inset-0 z-40 flex flex-col overflow-hidden select-none"
    >
      {!isFullscreen && (
        <header
          style={{ backgroundColor: theme.uiBg, borderColor: theme.border }}
          className="relative z-40 h-12 px-2.5 sm:px-4 border-b flex items-center justify-between gap-2 shrink-0"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                try {
                  speech.stop?.();
                } catch {
                  // Ignore
                }
                onClose?.();
              }}
              className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
              title="Back to Shelf"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setTocOpen(true)}
              className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
              title="Chapters, Bookmarks & Notes"
            >
              <List className="w-4 h-4" />
            </button>
            <span className="text-xs sm:text-sm font-bold truncate">
              {book?.title || 'Untitled Book'}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleToggleHighlighterToolbar}
              className={`p-1.5 rounded-lg cursor-pointer ${
                highlighterToolbarOpen || hasSelectedPill
                  ? 'bg-amber-500/25 text-amber-500'
                  : 'hover:bg-black/10'
              }`}
              title="Highlighter & Translate Toolbar"
            >
              <Highlighter className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
              title="Fullscreen Book View"
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setAudioBarOpen((v) => !v)}
              className={`p-1.5 rounded-lg cursor-pointer ${
                audioBarOpen ? 'bg-amber-500/25 text-amber-500' : 'hover:bg-black/10'
              }`}
              title="Audio Read-Aloud"
            >
              <Volume2 className="w-4 h-4" />
            </button>

            {onShareBook && (
              <button
                type="button"
                onClick={() => onShareBook(book)}
                className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                title="Share Book"
              >
                <Share2 className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleBookmark}
              className={`p-1.5 rounded-lg cursor-pointer ${
                isCurrentPageBookmarked ? 'text-amber-500 bg-amber-500/15' : 'hover:bg-black/10'
              }`}
              title="Bookmark Page"
            >
              <Bookmark className={`w-4 h-4 ${isCurrentPageBookmarked ? 'fill-amber-500' : ''}`} />
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
              title={`Theme: ${theme.id}`}
            >
              {theme.id === 'night' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoomPercent <= MIN_ZOOM_PERCENT}
              className="p-1.5 rounded-lg hover:bg-black/10 disabled:opacity-35 cursor-pointer"
              title={`Zoom Out (Min ${MIN_ZOOM_PERCENT}%)`}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleAutoFit}
              className="px-1.5 py-1 rounded-lg hover:bg-black/10 text-[11px] font-mono font-bold cursor-pointer"
              title="Click for Auto-Fit (100%)"
            >
              {zoomPercent}%
            </button>

            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoomPercent >= MAX_ZOOM_PERCENT}
              className="p-1.5 rounded-lg hover:bg-black/10 disabled:opacity-35 cursor-pointer"
              title={`Zoom In (Max ${MAX_ZOOM_PERCENT}%)`}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>
      )}

      {!isFullscreen && (
        <TocDrawer
          isOpen={tocOpen}
          onClose={() => setTocOpen(false)}
          tocItems={toc}
          bookmarks={bookmarks}
          highlights={highlights}
          onSelectToc={(href) => handleJumpToLocation(href)}
          onSelectBookmark={handleJumpToLocation}
          onSelectHighlight={handleJumpToLocation}
          onDeleteBookmark={async (id) => {
            await removeBookmark(id);
            await refreshAnnotations();
          }}
          onDeleteHighlight={async (id) => {
            await removeHighlight(id);
            await refreshAnnotations();
          }}
          theme={theme}
        />
      )}

      <main
        ref={mainRef}
        onPointerDown={handleMainPointerDown}
        onPointerMove={handleMainPointerMove}
        onPointerUp={handleMainPointerUp}
        className="relative flex-1 min-h-0 overflow-hidden"
      >
        {isEpub ? (
          <EpubPageRenderer
            fileBlob={book?.fileBlob}
            initialLocation={epubLocation}
            onLocationChanged={(cfi) => {
              setEpubLocation(cfi);
              persistProgress({ cfi });
            }}
            onTocLoaded={handleTocLoaded}
            onTextSelected={handleEpubTextSelected}
            theme={theme}
            brightness={brightness}
            contrast={contrast}
            fontSizePercent={fontSizePercent}
            bionicEnabled={bionicEnabled}
            activeSpokenText={activeSpokenText}
            activeWordText={activeWordText}
            renditionRef={renditionRef}
          />
        ) : (
          <PdfPageRenderer
            fileBlob={book?.fileBlob}
            currentPage={currentPage}
            totalPages={totalPages}
            onTotalPagesLoaded={handlePdfTotalPagesLoaded}
            onTocLoaded={handleTocLoaded}
            onTextSelected={handlePdfTextSelected}
            pageHighlights={pageHighlights}
            pageWrapperRef={pageWrapperRef}
            fontSizeScale={fontSizeScale}
            activeSpokenText={activeSpokenText}
            activeWordText={activeWordText}
            theme={theme}
          />
        )}

        {isFullscreen && (
          <FullscreenReaderHud
            currentPage={currentPage}
            totalPages={totalPages}
            zoomPercent={zoomPercent}
            minZoom={MIN_ZOOM_PERCENT}
            maxZoom={MAX_ZOOM_PERCENT}
            onZoomOut={handleZoomOut}
            onZoomIn={handleZoomIn}
            onAutoFit={handleAutoFit}
            onExitFullscreen={toggleFullscreen}
          />
        )}

        {!isFullscreen && toast && (
          <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-zinc-900 text-amber-300 text-xs font-semibold shadow-lg pointer-events-none">
            {toast}
          </div>
        )}
      </main>

      {!isFullscreen && (
        <footer
          style={{ backgroundColor: theme.uiBg, borderColor: theme.border }}
          className="relative z-40 h-12 px-4 border-t flex items-center justify-between shrink-0"
        >
          <button
            type="button"
            onClick={handlePrevPage}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-black/10 hover:bg-black/15 text-xs font-semibold cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Prev
          </button>
          <span className="text-xs font-mono opacity-75">Page {pageLabel}</span>
          <button
            type="button"
            onClick={handleNextPage}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold cursor-pointer"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </footer>
      )}

      {hasSelectedPill && (
        <div className="fixed left-1/2 -translate-x-1/2 z-50 bottom-16">
          <HighlightManager
            selectedText={selectionState.text}
            onSaveHighlight={handleSaveHighlight}
            onRemoveMatchingHighlight={handleRemoveMatchingHighlight}
            onClearSelection={() => {
              setHighlighterToolbarOpen(false);
              setSelectionState(null);
              try {
                window.getSelection?.()?.removeAllRanges?.();
              } catch {
                // Ignore
              }
            }}
          />
        </div>
      )}

      {!isFullscreen && (
        <AudioReadAloudBar
          isOpen={audioBarOpen}
          onClose={() => setAudioBarOpen(false)}
          speech={speech}
          onPlayCurrentPage={handlePlayCurrentPage}
          autoAdvancePage={autoAdvancePage}
          onToggleAutoAdvance={() => setAutoAdvancePage((v) => !v)}
          highlightEnabled={highlightEnabled}
          onToggleHighlight={() => setHighlightEnabled((v) => !v)}
          theme={theme}
        />
      )}
    </div>
  );
}