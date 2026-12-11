import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import BookCard from './BookCard';

export default function CategoryShelfRow({
  categoryTitle,
  books,
  onOpenBook,
  onDeleteBook,
  loadingBookId,
  shelfTheme,
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <section
      style={{
        background: shelfTheme.cabinetBg,
        borderColor: shelfTheme.cabinetBorder,
      }}
      className="rounded-2xl border-4 overflow-hidden shadow-xl transition-all"
    >
      {/* Category Header + Expand/Collapse Button */}
      <div
        style={{ color: shelfTheme.cardText }}
        className="px-4 sm:px-6 pt-3.5 pb-2 flex items-center justify-between"
      >
        <div className="flex items-center gap-2">
          <h2 className="font-serif-display text-base sm:text-lg font-bold tracking-tight">
            {categoryTitle}
          </h2>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/15 font-semibold">
            {books.length}
          </span>
        </div>

        <button
          onClick={() => setIsExpanded(!isExpanded)}
          style={{
            backgroundColor: shelfTheme.accentBg,
            color: shelfTheme.accentText,
          }}
          className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold shadow hover:opacity-90 transition cursor-pointer"
        >
          <span>{isExpanded ? 'Collapse' : 'Expand'}</span>
          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Mode 1: Horizontal Scroll Shelf (Default) */}
      {!isExpanded ? (
        <div>
          <div className="flex gap-5 overflow-x-auto px-4 sm:px-6 pt-2 pb-3 items-end">
            {books.map((book, idx) => (
              <div key={book.id || idx} className="w-32 sm:w-36 shrink-0 relative">
                {loadingBookId === book.id && (
                  <div className="absolute inset-0 z-30 bg-black/70 rounded-lg flex flex-col items-center justify-center text-white text-[10px] font-bold">
                    <Loader2 className="w-5 h-5 animate-spin mb-1 text-amber-400" />
                    Opening...
                  </div>
                )}
                <BookCard
                  book={book}
                  index={idx}
                  onOpenBook={onOpenBook}
                  onDeleteBook={onDeleteBook}
                />
              </div>
            ))}
          </div>
          {/* Wooden Plank */}
          <div style={{ background: shelfTheme.plankBg }} className="h-4 w-full shadow-md" />
        </div>
      ) : (
        /* Mode 2: Vertically Expanded Multi-Row Shelves */
        <div>
          {Array.from({ length: Math.ceil(books.length / 4) }).map((_, rowIdx) => {
            const rowSlice = books.slice(rowIdx * 4, rowIdx * 4 + 4);
            return (
              <div key={rowIdx} className="pt-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 px-4 sm:px-6 pb-2 items-end">
                  {rowSlice.map((book, idx) => (
                    <div key={book.id || idx} className="relative">
                      {loadingBookId === book.id && (
                        <div className="absolute inset-0 z-30 bg-black/70 rounded-lg flex flex-col items-center justify-center text-white text-[10px] font-bold">
                          <Loader2 className="w-5 h-5 animate-spin mb-1 text-amber-400" />
                          Opening...
                        </div>
                      )}
                      <BookCard
                        book={book}
                        index={rowIdx * 4 + idx}
                        onOpenBook={onOpenBook}
                        onDeleteBook={onDeleteBook}
                      />
                    </div>
                  ))}
                </div>
                <div style={{ background: shelfTheme.plankBg }} className="h-4 w-full shadow-md" />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}