import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import BookCard from './BookCard';

export default function CategoryShelfRow({
  section,
  onOpenBook,
  onOpenBookSettings,
  onShareBook,
  shelfTheme,
}) {
  const rowRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const books = Array.isArray(section?.books) ? section.books : [];

  const updateScrollButtons = useCallback(() => {
    const el = rowRef.current;
    if (!el || isExpanded) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    const hasOverflow = maxScrollLeft > 4 || books.length > 6;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(hasOverflow && el.scrollLeft < maxScrollLeft - 2);
  }, [isExpanded, books.length]);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;

    const raf1 = requestAnimationFrame(updateScrollButtons);
    const t1 = setTimeout(updateScrollButtons, 150);
    const t2 = setTimeout(updateScrollButtons, 600);

    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScrollButtons);
      observer.observe(el);
    }

    window.addEventListener('resize', updateScrollButtons);
    return () => {
      cancelAnimationFrame(raf1);
      clearTimeout(t1);
      clearTimeout(t2);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', updateScrollButtons);
    };
  }, [books.length, isExpanded, updateScrollButtons]);

  const scrollByAmount = (direction) => {
    const el = rowRef.current;
    if (!el) return;
    const distance = Math.max(280, Math.round(el.clientWidth * 0.75));
    el.scrollBy({
      left: direction * distance,
      behavior: 'smooth',
    });
    setTimeout(updateScrollButtons, 280);
  };

  if (books.length === 0) return null;

  const showArrows = !isExpanded && (canScrollLeft || canScrollRight || books.length > 6);

  return (
    <section
      style={{
        backgroundColor: shelfTheme?.shelfBg || '#efe6d5',
        borderColor: shelfTheme?.headerBorder || 'rgba(120, 53, 15, 0.16)',
      }}
      className="rounded-3xl border p-4 sm:p-5 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h3
            style={{ color: shelfTheme?.cardText || '#241811' }}
            className="font-serif-display font-bold text-base sm:text-xl truncate"
          >
            {section.title}
          </h3>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-black/10 opacity-80 shrink-0">
            {books.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="px-3 py-1 rounded-full text-xs font-bold bg-black/10 hover:bg-black/15 transition cursor-pointer shrink-0"
        >
          {isExpanded ? 'Collapse ^' : 'Expand v'}
        </button>
      </div>

      <div className="relative">
        {showArrows && (
          <button
            type="button"
            disabled={!canScrollLeft}
            onClick={() => scrollByAmount(-1)}
            aria-label={`Scroll ${section.title} left`}
            title="Scroll Left"
            className={`flex items-center justify-center w-10 h-10 rounded-full bg-zinc-900/95 text-amber-50 border border-white/25 shadow-xl absolute left-2 top-1/2 -translate-y-1/2 z-40 transition ${
              canScrollLeft
                ? 'hover:bg-amber-700 cursor-pointer opacity-100'
                : 'opacity-35 cursor-not-allowed'
            }`}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {showArrows && (
          <button
            type="button"
            disabled={!canScrollRight && books.length <= 6}
            onClick={() => scrollByAmount(1)}
            aria-label={`Scroll ${section.title} right`}
            title="Scroll Right"
            className={`flex items-center justify-center w-10 h-10 rounded-full bg-zinc-900/95 text-amber-50 border border-white/25 shadow-xl absolute right-2 top-1/2 -translate-y-1/2 z-40 transition ${
              canScrollRight || books.length > 6
                ? 'hover:bg-amber-700 cursor-pointer opacity-100'
                : 'opacity-35 cursor-not-allowed'
            }`}
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        <div
          ref={rowRef}
          onScroll={updateScrollButtons}
          className={
            isExpanded
              ? 'grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 gap-4'
              : 'flex items-start gap-4 overflow-x-auto no-scrollbar scroll-smooth pb-2'
          }
        >
          {books.map((book) => (
            <div
              key={book.id || book.title}
              className={isExpanded ? 'min-w-0' : 'w-36 sm:w-40 shrink-0'}
            >
              <BookCard
                book={book}
                onOpen={() => onOpenBook?.(book)}
                onOpenSettings={onOpenBookSettings ? () => onOpenBookSettings(book) : undefined}
                onShare={() => onShareBook?.(book)}
                shelfTheme={shelfTheme}
              />
            </div>
          ))}
        </div>

        {!isExpanded && (
          <div
            style={{
              background:
                shelfTheme?.shelfRail ||
                'linear-gradient(to bottom, #9a6338, #6b3f1d)',
            }}
            className="h-3 rounded-full shadow-inner -mt-1 pointer-events-none"
          />
        )}
      </div>
    </section>
  );
}