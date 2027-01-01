import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  BookOpen,
} from 'lucide-react';
import BookCard from './BookCard';

function ShelfSectionRow({
  categoryTitle,
  books,
  onOpenBook,
  onOpenBookSettings,
  onShareBook,
  loadingBookId,
  onLoadMoreForSection,
  isLoadingMore = false,
  shelfTheme,
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);

  const sectionRef = useRef(null);
  const sliderRef = useRef(null);
  const expandedBoxRef = useRef(null);

  const expandedItems =
    typeof onLoadMoreForSection === 'function'
      ? [...books, { __isLoadMoreCard: true, id: `load-more-${categoryTitle}` }]
      : books;

  const updateHorizontalArrows = useCallback(() => {
    const el = sliderRef.current;
    if (!el || isExpanded) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll > 4 && el.scrollLeft < maxScroll - 4);
  }, [isExpanded]);

  const updateVerticalArrows = useCallback(() => {
    const box = expandedBoxRef.current;
    if (!box || !isExpanded) {
      setCanScrollUp(false);
      setCanScrollDown(false);
      return;
    }
    const maxY = Math.ceil(box.scrollHeight - box.clientHeight);
    const curY = Math.ceil(box.scrollTop);
    setCanScrollUp(curY > 6);
    setCanScrollDown(maxY > 6 && curY < maxY - 6);
  }, [isExpanded]);

  useEffect(() => {
    const target = isExpanded ? expandedBoxRef.current : sliderRef.current;
    if (!target) return;

    const sync = () => {
      if (isExpanded) updateVerticalArrows();
      else updateHorizontalArrows();
    };

    const raf = requestAnimationFrame(sync);
    const timer = setTimeout(sync, 180);

    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(sync);
      observer.observe(target);
    }

    window.addEventListener('resize', sync);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, [
    books.length,
    isExpanded,
    typeof onLoadMoreForSection,
    updateHorizontalArrows,
    updateVerticalArrows,
  ]);

  const scrollSlider = (direction) => {
    const el = sliderRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const scrollExpandedSection = (direction) => {
    const box = expandedBoxRef.current;
    if (!box) return;
    const step = Math.max(220, Math.round(box.clientHeight * 0.72));
    box.scrollBy({ top: direction * step, behavior: 'smooth' });
  };

  const handleToggleExpand = () => {
    const nextState = !isExpanded;
    setIsExpanded(nextState);
    if (!nextState && sectionRef.current) {
      sectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  return (
    <section ref={sectionRef} className="relative">
      <div
        style={{
          color: shelfTheme.cardText,
          backgroundColor: shelfTheme.headerBg,
          borderColor: shelfTheme.cabinetBorder,
        }}
        className={`px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 transition-shadow ${
          isExpanded
            ? 'sticky top-0 z-20 border-b shadow-sm backdrop-blur-md'
            : 'bg-transparent'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-serif-display text-sm sm:text-lg font-bold tracking-tight truncate">
            {categoryTitle}
          </h2>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/10 font-semibold shrink-0">
            {books.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {typeof onLoadMoreForSection === 'function' && (
            <button
              onClick={onLoadMoreForSection}
              disabled={isLoadingMore}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/10 hover:bg-black/20 text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
              title={`Load more books from ${categoryTitle}`}
            >
              {isLoadingMore ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Plus className="w-3 h-3" />
              )}
              <span>{isLoadingMore ? 'Loading' : 'More'}</span>
            </button>
          )}

          <button
            onClick={handleToggleExpand}
            style={{
              backgroundColor: shelfTheme.accentBg,
              color: shelfTheme.accentText,
            }}
            className="flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold shadow hover:opacity-90 transition cursor-pointer"
          >
            <span>{isExpanded ? 'Collapse' : 'Expand'}</span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {books.length === 0 ? (
        <div>
          <div className="px-4 sm:px-6 py-6 min-h-[175px] flex flex-col items-center justify-center text-center opacity-60">
            <BookOpen className="w-6 h-6 mb-1.5 opacity-60" />
            <p className="text-xs font-medium">
              {isLoadingMore
                ? `Fetching books from ${categoryTitle}...`
                : `No books on "${categoryTitle}" shelf for current filter`}
            </p>
          </div>
          <div style={{ background: shelfTheme.plankBg }} className="h-4 w-full shadow-md" />
        </div>
      ) : !isExpanded ? (
        <div className="relative">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollSlider(-1)}
              aria-label={`Scroll ${categoryTitle} left`}
              title="Scroll Left"
              className="flex items-center justify-center w-9 h-9 rounded-full bg-zinc-900/90 hover:bg-amber-700 text-amber-50 border border-white/20 shadow-lg absolute left-2 top-1/2 -translate-y-1/2 z-20 transition cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollSlider(1)}
              aria-label={`Scroll ${categoryTitle} right`}
              title="Scroll Right"
              className="flex items-center justify-center w-9 h-9 rounded-full bg-zinc-900/90 hover:bg-amber-700 text-amber-50 border border-white/20 shadow-lg absolute right-2 top-1/2 -translate-y-1/2 z-20 transition cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          <div
            ref={sliderRef}
            onScroll={updateHorizontalArrows}
            className="flex gap-4 sm:gap-5 overflow-x-auto px-3 sm:px-6 pt-1 pb-2.5 items-end min-h-[210px] scroll-smooth"
          >
            {books.map((book, idx) => (
              <div key={book.id || idx} className="w-28 sm:w-36 shrink-0 relative">
                {loadingBookId === book.id && (
                  <div className="absolute inset-0 z-30 bg-black/75 rounded-lg flex flex-col items-center justify-center text-white text-[10px] font-bold">
                    <Loader2 className="w-5 h-5 animate-spin mb-1 text-amber-400" />
                    Opening...
                  </div>
                )}
                <BookCard
                  book={book}
                  index={idx}
                  onOpenBook={onOpenBook}
                  onOpenBookSettings={onOpenBookSettings}
                  onShareBook={onShareBook}
                />
              </div>
            ))}

            {typeof onLoadMoreForSection === 'function' && (
              <button
                onClick={onLoadMoreForSection}
                disabled={isLoadingMore}
                className="w-28 sm:w-32 aspect-[2/3] shrink-0 rounded-xl border-2 border-dashed border-current/25 hover:border-current/50 flex flex-col items-center justify-center gap-2 text-xs font-bold opacity-75 hover:opacity-100 transition cursor-pointer mb-6"
              >
                {isLoadingMore ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Plus className="w-6 h-6" />
                )}
                <span>{isLoadingMore ? 'Fetching...' : 'Load More'}</span>
              </button>
            )}
          </div>
          <div style={{ background: shelfTheme.plankBg }} className="h-4 w-full shadow-md" />
        </div>
      ) : (
        <div className="relative">
          {(canScrollUp || canScrollDown) && (
            <div className="pointer-events-none sticky top-14 z-30 h-0 flex justify-end pr-3">
              <div className="pointer-events-auto flex flex-col gap-1.5 pt-2">
                <button
                  type="button"
                  disabled={!canScrollUp}
                  onClick={() => scrollExpandedSection(-1)}
                  aria-label={`Scroll ${categoryTitle} up`}
                  title="Scroll Up"
                  className={`flex items-center justify-center w-9 h-9 rounded-full bg-zinc-900/95 text-amber-50 border border-white/20 shadow-xl transition ${
                    canScrollUp
                      ? 'hover:bg-amber-700 cursor-pointer opacity-100'
                      : 'opacity-35 cursor-not-allowed'
                  }`}
                >
                  <ChevronUp className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  disabled={!canScrollDown}
                  onClick={() => scrollExpandedSection(1)}
                  aria-label={`Scroll ${categoryTitle} down`}
                  title="Scroll Down"
                  className={`flex items-center justify-center w-9 h-9 rounded-full bg-zinc-900/95 text-amber-50 border border-white/20 shadow-xl transition ${
                    canScrollDown
                      ? 'hover:bg-amber-700 cursor-pointer opacity-100'
                      : 'opacity-35 cursor-not-allowed'
                  }`}
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          <div
            ref={expandedBoxRef}
            onScroll={updateVerticalArrows}
            className="max-h-[420px] overflow-y-auto pr-1"
          >
            {Array.from({ length: Math.ceil(expandedItems.length / 4) }).map((_, rowIdx) => {
              const rowSlice = expandedItems.slice(rowIdx * 4, rowIdx * 4 + 4);
              return (
                <div key={rowIdx} className="pt-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 px-3 sm:px-6 pb-2.5 items-end">
                    {rowSlice.map((item, idx) => {
                      if (item.__isLoadMoreCard) {
                        return (
                          <div key={item.id} className="flex flex-col items-center">
                            <button
                              onClick={onLoadMoreForSection}
                              disabled={isLoadingMore}
                              className="w-full aspect-[2/3] max-w-[144px] rounded-xl border-2 border-dashed border-current/25 hover:border-current/50 flex flex-col items-center justify-center gap-2 text-xs font-bold opacity-80 hover:opacity-100 transition cursor-pointer"
                            >
                              {isLoadingMore ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                              ) : (
                                <Plus className="w-6 h-6" />
                              )}
                              <span>{isLoadingMore ? 'Fetching...' : 'Load More'}</span>
                            </button>
                            <span className="mt-1.5 text-[11px] font-medium opacity-0 select-none">
                              More
                            </span>
                          </div>
                        );
                      }

                      return (
                        <div key={item.id || idx} className="relative">
                          {loadingBookId === item.id && (
                            <div className="absolute inset-0 z-30 bg-black/75 rounded-lg flex flex-col items-center justify-center text-white text-[10px] font-bold">
                              <Loader2 className="w-5 h-5 animate-spin mb-1 text-amber-400" />
                              Opening...
                            </div>
                          )}
                          <BookCard
                            book={item}
                            index={rowIdx * 4 + idx}
                            onOpenBook={onOpenBook}
                            onOpenBookSettings={onOpenBookSettings}
                            onShareBook={onShareBook}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ background: shelfTheme.plankBg }} className="h-4 w-full shadow-md" />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

export default function UnifiedShelfCabinet({
  sections = [],
  onOpenBook,
  onOpenBookSettings,
  onShareBook,
  loadingBookId,
  shelfTheme,
  topBannerAction,
}) {
  return (
    <div className="h-full max-w-6xl mx-auto px-2 sm:px-5 py-2.5 flex flex-col overflow-hidden">
      <div
        style={{
          background: shelfTheme.cabinetBg,
          borderColor: shelfTheme.cabinetBorder,
        }}
        className="flex-1 rounded-2xl border-4 sm:border-8 shadow-2xl flex flex-col overflow-hidden"
      >
        {topBannerAction && (
          <div
            style={{ borderColor: shelfTheme.cabinetBorder }}
            className="px-4 py-2 border-b bg-black/5 flex items-center justify-between gap-2 shrink-0"
          >
            {topBannerAction}
          </div>
        )}

        <div className="flex-1 overflow-y-auto overflow-x-hidden divide-y divide-black/10">
          {sections.map((sec) => (
            <ShelfSectionRow
              key={sec.title}
              categoryTitle={sec.title}
              books={sec.books}
              onOpenBook={onOpenBook}
              onOpenBookSettings={onOpenBookSettings}
              onShareBook={onShareBook}
              loadingBookId={loadingBookId}
              onLoadMoreForSection={sec.onLoadMore}
              isLoadingMore={sec.isLoadingMore}
              shelfTheme={shelfTheme}
            />
          ))}
        </div>
      </div>
    </div>
  );
}