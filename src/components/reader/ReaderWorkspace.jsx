import React, { useEffect, useRef, useState } from 'react';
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
} from 'lucide-react';
import PdfPageRenderer from './PdfPageRenderer';
import EpubPageRenderer from './EpubPageRenderer';
import AudioReadAloudBar from './AudioReadAloudBar';
import { useReaderSpeech } from '../../hooks/useReaderSpeech';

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

export default function ReaderWorkspace({
  book,
  onClose,
  onShareBook,
  onTextSelected,
  pageHighlights = [],
  onProgressChange,
  navMode = 'slide',
  flipDirection = 'next',
}) {
  const isEpub =
    book?.format?.toLowerCase() === 'epub' ||
    String(book?.title || '').toLowerCase().endsWith('.epub');

  const [themeId, setThemeId] = useState('paper');
  const [fontSizeScale, setFontSizeScale] = useState(1);
  const [fontSizePercent, setFontSizePercent] = useState(105);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [bionicEnabled, setBionicEnabled] = useState(false);

  const [currentPage, setCurrentPage] = useState(book?.currentPage || 1);
  const [totalPages, setTotalPages] = useState(book?.totalPages || 0);
  const [epubLocation, setEpubLocation] = useState(book?.cfi || '');
  const [toc, setToc] = useState([]);
  const [tocOpen, setTocOpen] = useState(false);

  const [audioBarOpen, setAudioBarOpen] = useState(false);
  const [autoAdvancePage, setAutoAdvancePage] = useState(false);
  const [highlightEnabled, setHighlightEnabled] = useState(false);

  const renditionRef = useRef(null);
  const pageWrapperRef = useRef(null);
  const speech = useReaderSpeech();

  const theme = READER_THEMES[themeId] || READER_THEMES.paper;

  useEffect(() => {
    setCurrentPage(book?.currentPage || 1);
    setTotalPages(book?.totalPages || 0);
    setEpubLocation(book?.cfi || '');
    setToc([]);
    setHighlightEnabled(false);
    speech.stop?.();
  }, [book?.id]);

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

  const handlePlayCurrentPage = () => {
    const text = extractReadableText();
    if (!text) return;
    speech.speakText(text, {
      onFinished: () => {
        if (autoAdvancePage) {
          handleNextPage();
        }
      },
    });
  };

  const handlePrevPage = () => {
    speech.stop?.();
    if (isEpub) {
      renditionRef.current?.prev?.();
      setCurrentPage((p) => Math.max(1, p - 1));
    } else {
      setCurrentPage((p) => {
        const next = Math.max(1, p - 1);
        onProgressChange?.({ currentPage: next, totalPages });
        return next;
      });
    }
  };

  const handleNextPage = () => {
    speech.stop?.();
    if (isEpub) {
      renditionRef.current?.next?.();
      setCurrentPage((p) => p + 1);
    } else {
      setCurrentPage((p) => {
        const next = totalPages ? Math.min(totalPages, p + 1) : p + 1;
        onProgressChange?.({ currentPage: next, totalPages });
        return next;
      });
    }
  };

  const handleTocSelect = (item) => {
    setTocOpen(false);
    speech.stop?.();
    if (isEpub && item?.href) {
      renditionRef.current?.display?.(item.href);
    } else if (typeof item?.href === 'number') {
      setCurrentPage(item.href);
      onProgressChange?.({ currentPage: item.href, totalPages });
    }
  };

  const cycleTheme = () => {
    setThemeId((prev) => (prev === 'paper' ? 'sepia' : prev === 'sepia' ? 'night' : 'paper'));
  };

  const activeSpokenText =
    highlightEnabled && speech.status === 'playing' ? speech.activeChunkText : '';
  const activeWordText =
    highlightEnabled && speech.status === 'playing' ? speech.activeWordText : '';

  return (
    <div
      style={{ backgroundColor: theme.uiBg, color: theme.text }}
      className="fixed inset-0 z-40 flex flex-col overflow-hidden select-none"
    >
      {/* Top Bar */}
      <header
        style={{ backgroundColor: theme.uiBg, borderColor: theme.border }}
        className="h-12 px-3 sm:px-4 border-b flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              speech.stop?.();
              onClose?.();
            }}
            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
            title="Back to Shelf"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setTocOpen((v) => !v)}
            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
            title="Table of Contents"
          >
            <List className="w-4 h-4" />
          </button>

          <span className="text-xs sm:text-sm font-bold truncate">
            {book?.title || 'Untitled Book'}
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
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
            onClick={() =>
              onProgressChange?.({ currentPage, totalPages, cfi: epubLocation, bookmark: true })
            }
            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
            title="Bookmark Position"
          >
            <Bookmark className="w-4 h-4" />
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
            onClick={() => {
              setFontSizeScale((s) => Math.max(0.75, Number((s - 0.1).toFixed(2))));
              setFontSizePercent((p) => Math.max(80, p - 10));
            }}
            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
            title="Decrease Text Size"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setFontSizeScale((s) => Math.min(1.6, Number((s + 0.1).toFixed(2))));
              setFontSizePercent((p) => Math.min(170, p + 10));
            }}
            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
            title="Increase Text Size"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Optional TOC Drawer */}
      {tocOpen && (
        <aside
          style={{ backgroundColor: theme.uiBg, borderColor: theme.border }}
          className="absolute top-12 left-0 bottom-12 w-72 max-w-[85vw] z-40 border-r shadow-2xl overflow-y-auto p-3 space-y-1"
        >
          <p className="text-xs font-bold uppercase tracking-wider opacity-70 px-2 py-1">
            Contents
          </p>
          {toc.length === 0 ? (
            <p className="text-xs opacity-60 px-2 py-2">No chapters available.</p>
          ) : (
            toc.map((item, idx) => (
              <button
                key={`${item.label}-${idx}`}
                type="button"
                onClick={() => handleTocSelect(item)}
                className="w-full text-left px-2.5 py-2 rounded-lg text-xs hover:bg-black/10 cursor-pointer truncate"
              >
                {item.label}
              </button>
            ))
          )}
        </aside>
      )}

      {/* Main Reader Stage */}
      <main className="relative flex-1 min-h-0 overflow-hidden">
        {isEpub ? (
          <EpubPageRenderer
            fileBlob={book?.fileBlob}
            initialLocation={epubLocation}
            onLocationChanged={(cfi) => {
              setEpubLocation(cfi);
              onProgressChange?.({ currentPage, totalPages, cfi });
            }}
            onTocLoaded={setToc}
            onTextSelected={onTextSelected}
            theme={theme}
            brightness={brightness}
            contrast={contrast}
            fontSizePercent={fontSizePercent}
            bionicEnabled={bionicEnabled}
            activeSpokenText={activeSpokenText}
            activeWordText={activeWordText}
            renditionRef={renditionRef}
            navMode={navMode}
            flipDirection={flipDirection}
            currentPageIndex={currentPage}
          />
        ) : (
          <PdfPageRenderer
            fileBlob={book?.fileBlob}
            currentPage={currentPage}
            totalPages={totalPages}
            onTotalPagesLoaded={setTotalPages}
            onTocLoaded={setToc}
            onTextSelected={onTextSelected}
            pageHighlights={pageHighlights}
            pageWrapperRef={pageWrapperRef}
            fontSizeScale={fontSizeScale}
            activeSpokenText={activeSpokenText}
            activeWordText={activeWordText}
            theme={theme}
          />
        )}
      </main>

      {/* Bottom Navigation Bar */}
      <footer
        style={{ backgroundColor: theme.uiBg, borderColor: theme.border }}
        className="h-12 px-4 border-t flex items-center justify-between shrink-0"
      >
        <button
          type="button"
          onClick={handlePrevPage}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-black/10 hover:bg-black/15 text-xs font-semibold cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Prev
        </button>

        <span className="text-xs font-mono opacity-75">
          Page {currentPage}
          {totalPages ? ` / ${totalPages}` : ''}
        </span>

        <button
          type="button"
          onClick={handleNextPage}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold cursor-pointer"
        >
          Next
          <ChevronRight className="w-4 h-4" />
        </button>
      </footer>

      {/* Audio Read-Aloud Bar */}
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
    </div>
  );
}