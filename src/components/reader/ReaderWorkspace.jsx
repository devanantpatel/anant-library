import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { READER_THEMES } from '../../config/themes';
import {
  updateBookProgress,
  toggleBookmark,
  getBookBookmarks,
  removeBookmark,
  addHighlight,
  getBookHighlights,
  removeHighlight,
} from '../../db/offlineDb';
import ReaderTopBar from './ReaderTopBar';
import ReaderBottomControls from './ReaderBottomControls';
import TocDrawer from './TocDrawer';
import PdfPageRenderer from './PdfPageRenderer';
import EpubPageRenderer from './EpubPageRenderer';
import HighlightManager from '../features/HighlightManager';
import ReaderOnboardingTour from './ReaderOnboardingTour';

export default function ReaderWorkspace({ book, onClose, onBookUpdated }) {
  const [themeId, setThemeId] = useState('day');
  const [fontSize, setFontSize] = useState(105);
  const [isTocOpen, setIsTocOpen] = useState(false);

  const [currentPage, setCurrentPage] = useState(
    book.format === 'pdf' ? Number(book.lastLocation) || 1 : 1
  );
  const [epubPageCounter, setEpubPageCounter] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [epubLocation, setEpubLocation] = useState(
    book.format === 'epub' ? book.lastLocation : null
  );
  const [tocItems, setTocItems] = useState([]);

  const [bookmarks, setBookmarks] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [selectedText, setSelectedText] = useState('');
  const [selectedCfi, setSelectedCfi] = useState('');
  const [selectedRects, setSelectedRects] = useState([]);
  const [epubContentsRef, setEpubContentsRef] = useState(null);

  const renditionRef = useRef(null);
  const pageWrapperRef = useRef(null);
  const touchStartX = useRef(0);

  const activeTheme = READER_THEMES[themeId] || READER_THEMES.day;

  const refreshAnnotations = useCallback(async () => {
    const bms = await getBookBookmarks(book.id);
    const hls = await getBookHighlights(book.id);
    setBookmarks(bms);
    setHighlights(hls);
  }, [book.id]);

  useEffect(() => {
    refreshAnnotations();
  }, [refreshAnnotations]);

  const goToPdfPage = async (pageNum) => {
    const safe = Math.max(1, Math.min(totalPages || pageNum, Number(pageNum)));
    setCurrentPage(safe);
    setSelectedText('');
    await updateBookProgress(book.id, safe);
    onBookUpdated?.();
  };

  const handleNextPage = async () => {
    setSelectedText('');
    if (book.format === 'pdf') {
      await goToPdfPage(currentPage + 1);
    } else if (renditionRef.current) {
      renditionRef.current.next();
      setEpubPageCounter((p) => p + 1);
    }
  };

  const handlePrevPage = async () => {
    setSelectedText('');
    if (book.format === 'pdf') {
      await goToPdfPage(currentPage - 1);
    } else if (renditionRef.current) {
      renditionRef.current.prev();
      setEpubPageCounter((p) => Math.max(1, p - 1));
    }
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.changedTouches[0].screenX;
  };

  const handleTouchEnd = (e) => {
    if (window.getSelection()?.toString().trim()) return;
    const diff = touchStartX.current - e.changedTouches[0].screenX;
    if (Math.abs(diff) > 60) {
      if (diff > 0) handleNextPage();
      else handlePrevPage();
    }
  };

  const currentLoc = book.format === 'pdf' ? currentPage : epubLocation || epubPageCounter;
  const isCurrentPageBookmarked = bookmarks.some(
    (bm) => String(bm.location) === String(currentLoc)
  );

  const handleToggleBookmark = useCallback(async () => {
    const label =
      book.format === 'pdf' ? `Page ${currentPage}` : `Sheet #${epubPageCounter}`;
    await toggleBookmark(book.id, currentLoc, label);
    refreshAnnotations();
  }, [book.format, book.id, currentLoc, currentPage, epubPageCounter, refreshAnnotations]);

  const toggleDayNight = useCallback(() => {
    setThemeId((t) => (t === 'day' ? 'night' : 'day'));
  }, []);

  const readerTourControls = useMemo(
    () => ({
      setIsTocOpen,
      handleToggleBookmark,
      toggleDayNight,
    }),
    [handleToggleBookmark, toggleDayNight]
  );

  const handleSaveHighlight = async (text, color, note, styleType = 'highlight') => {
    const loc = book.format === 'pdf' ? currentPage : selectedCfi;
    await addHighlight(book.id, text, color, loc, note, styleType, selectedRects);

    if (book.format === 'epub' && epubContentsRef?.window) {
      try {
        const sel = epubContentsRef.window.getSelection();
        if (sel && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0);
          if (styleType === 'text-color') {
            const span = epubContentsRef.document.createElement('span');
            span.setAttribute('data-anant-color', 'true');
            span.style.color = color;
            span.style.fontWeight = '600';
            range.surroundContents(span);
          } else {
            const mark = epubContentsRef.document.createElement('mark');
            mark.style.backgroundColor = `${color}66`;
            mark.style.color = 'inherit';
            mark.style.borderRadius = '3px';
            mark.style.padding = '0 2px';
            range.surroundContents(mark);
          }
          sel.removeAllRanges();
        }
      } catch {
        if (renditionRef.current && selectedCfi && styleType === 'highlight') {
          renditionRef.current.annotations.add('highlight', selectedCfi, {}, null, 'hl', {
            fill: color,
            'fill-opacity': '0.35',
          });
        }
      }
    }

    setSelectedRects([]);
    refreshAnnotations();
  };

  const handleRemoveMatchingHighlight = async (targetText) => {
    const norm = targetText.toLowerCase().trim();
    const matches = highlights.filter(
      (h) =>
        (book.format !== 'pdf' || Number(h.location) === Number(currentPage)) &&
        (h.text.toLowerCase().includes(norm) || norm.includes(h.text.toLowerCase()))
    );

    for (const item of matches) {
      await removeHighlight(item.id);
    }

    if (book.format === 'epub' && epubContentsRef?.document) {
      try {
        const nodes = epubContentsRef.document.querySelectorAll(
          'mark, span[data-anant-color="true"]'
        );
        nodes.forEach((el) => {
          const elText = el.textContent.toLowerCase().trim();
          if (elText.includes(norm) || norm.includes(elText)) {
            const parent = el.parentNode;
            while (el.firstChild) {
              parent.insertBefore(el.firstChild, el);
            }
            parent.removeChild(el);
          }
        });
        epubContentsRef.window?.getSelection()?.removeAllRanges();
      } catch {
        // Ignore DOM unwrap edge cases
      }

      if (renditionRef.current && selectedCfi) {
        try {
          renditionRef.current.annotations.remove(selectedCfi, 'highlight');
        } catch {
          // Ignore if not a cfi annotation
        }
      }
    }

    refreshAnnotations();
  };

  const currentPageHighlights =
    book.format === 'pdf'
      ? highlights.filter((h) => Number(h.location) === Number(currentPage))
      : [];

  return (
    <div
      style={{ backgroundColor: activeTheme.bg, color: activeTheme.text }}
      className="fixed inset-0 h-[100dvh] w-screen max-w-full overflow-hidden z-50 flex flex-col select-text transition-colors duration-300"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <ReaderTopBar
        bookTitle={book.title}
        onClose={onClose}
        onOpenToc={() => setIsTocOpen(true)}
        isCurrentPageBookmarked={isCurrentPageBookmarked}
        onToggleBookmark={handleToggleBookmark}
        themeId={themeId}
        onToggleDayNight={toggleDayNight}
        onDecreaseFont={() => setFontSize((s) => Math.max(70, s - 10))}
        onIncreaseFont={() => setFontSize((s) => Math.min(180, s + 10))}
        theme={activeTheme}
      />

      <main className="flex-1 min-h-0 w-full overflow-hidden relative">
        {book.format === 'pdf' ? (
          <PdfPageRenderer
            fileBlob={book.fileBlob}
            currentPage={currentPage}
            totalPages={totalPages}
            onTotalPagesLoaded={setTotalPages}
            onTocLoaded={setTocItems}
            onTextSelected={(txt, pageNum, rects) => {
              setSelectedText(txt);
              setSelectedCfi(pageNum);
              setSelectedRects(rects || []);
            }}
            pageHighlights={currentPageHighlights}
            pageWrapperRef={pageWrapperRef}
            fontSizeScale={fontSize / 100}
            theme={activeTheme}
          />
        ) : (
          <EpubPageRenderer
            fileBlob={book.fileBlob}
            initialLocation={epubLocation}
            onLocationChanged={async (cfi) => {
              setEpubLocation(cfi);
              await updateBookProgress(book.id, cfi);
            }}
            onTocLoaded={setTocItems}
            onTextSelected={(txt, cfi, contents) => {
              setSelectedText(txt);
              setSelectedCfi(cfi);
              setEpubContentsRef(contents);
            }}
            theme={activeTheme}
            fontSizePercent={fontSize}
            renditionRef={renditionRef}
            navMode="swipe"
            currentPageIndex={epubPageCounter}
          />
        )}
      </main>

      <ReaderBottomControls
        currentPage={book.format === 'pdf' ? currentPage : epubPageCounter}
        totalPages={totalPages}
        onPrevPage={handlePrevPage}
        onNextPage={handleNextPage}
        theme={activeTheme}
      />

      <TocDrawer
        isOpen={isTocOpen}
        onClose={() => setIsTocOpen(false)}
        tocItems={tocItems}
        bookmarks={bookmarks}
        highlights={highlights}
        onSelectToc={(href) => {
          if (book.format === 'pdf') goToPdfPage(href);
          else renditionRef.current?.display(href);
        }}
        onSelectBookmark={(loc) => {
          if (book.format === 'pdf') goToPdfPage(loc);
          else renditionRef.current?.display(loc);
        }}
        onSelectHighlight={(loc) => {
          if (book.format === 'pdf') goToPdfPage(loc);
          else renditionRef.current?.display(loc);
        }}
        onDeleteBookmark={async (id) => {
          await removeBookmark(id);
          refreshAnnotations();
        }}
        onDeleteHighlight={async (id) => {
          await removeHighlight(id);
          refreshAnnotations();
        }}
        theme={activeTheme}
      />

      <HighlightManager
        selectedText={selectedText}
        onSaveHighlight={handleSaveHighlight}
        onRemoveMatchingHighlight={handleRemoveMatchingHighlight}
        onClearSelection={() => setSelectedText('')}
      />

      {/* Interactive Game-Style Reader Feature Tour */}
      <ReaderOnboardingTour controls={readerTourControls} />
    </div>
  );
}