import React from 'react';
import { BookPlus, Sparkles, BookOpen } from 'lucide-react';
import BookCard from './BookCard';

export default function BookshelfGrid({
  books,
  onOpenBook,
  onDeleteBook,
  onOpenUploadModal,
  onSwitchToExplore,
}) {
  if (books.length === 0) {
    return (
      <div className="max-w-md mx-auto my-14 text-center px-6 py-10 rounded-3xl bg-[#2E1F16]/90 border border-[#6B4423]/60 shadow-2xl">
        <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#E5B869]/15 border border-[#E5B869]/30 text-[#E5B869] flex items-center justify-center">
          <BookPlus className="w-7 h-7" />
        </div>
        <h2 className="font-serif-display text-xl font-bold text-[#E5B869]">
          Your Bookshelf is Empty
        </h2>
        <p className="text-xs sm:text-sm text-[#F5EBD6]/75 mt-2 leading-relaxed">
          Apne phone/PC se koi bhi <strong>PDF</strong> ya <strong>EPUB</strong> book add karein, ya{' '}
          <strong>Explore Free Books</strong> se 75,000+ books 1-click mein offline save karein.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={onOpenUploadModal}
            className="px-4 py-2.5 rounded-xl bg-[#E5B869] text-[#241811] text-xs font-bold hover:bg-[#edd096] transition cursor-pointer"
          >
            + Upload Local Book
          </button>
          <button
            onClick={onSwitchToExplore}
            className="px-4 py-2.5 rounded-xl bg-[#6B4423] text-[#F5EBD6] text-xs font-semibold hover:bg-[#7c502b] flex items-center gap-1.5 transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#E5B869]" />
            Explore Free Books
          </button>
        </div>
      </div>
    );
  }

  // Group books into rows of 4 (exact match to Screen 2 bookshelf layout)
  const rows = [];
  const itemsPerRow = 4;
  for (let i = 0; i < books.length; i += itemsPerRow) {
    rows.push(books.slice(i, i + itemsPerRow));
  }

  return (
    <div className="max-w-4xl mx-auto px-2 sm:px-4 py-4 pb-24">
      {/* Wooden Bookshelf Cabinet Frame */}
      <div className="walnut-cabinet rounded-2xl border-x-8 border-t-8 border-[#4A2D16] overflow-hidden shadow-2xl">
        {rows.map((rowBooks, rowIndex) => (
          <div key={rowIndex} className="pt-5">
            {/* 4-Column 3D Books Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 px-4 sm:px-7 pb-2 items-end">
              {rowBooks.map((book, idx) => (
                <BookCard
                  key={book.id}
                  book={book}
                  index={rowIndex * itemsPerRow + idx}
                  onOpenBook={onOpenBook}
                  onDeleteBook={onDeleteBook}
                />
              ))}
            </div>

            {/* Solid Walnut Wood Shelf Plank */}
            <div className="h-4 w-full walnut-plank" />
          </div>
        ))}
      </div>

      {/* Golden Floating Action Button (Quick Resume Last Book) */}
      <button
        onClick={() => onOpenBook(books[0])}
        title={`Continue Reading: ${books[0].title}`}
        className="fixed bottom-20 right-5 z-30 w-14 h-14 rounded-full bg-gradient-to-br from-[#F5EBD6] via-[#E5B869] to-[#B88330] text-[#241811] shadow-[0_8px_25px_rgba(229,184,105,0.45)] flex items-center justify-center hover:scale-105 active:scale-95 transition cursor-pointer"
      >
        <BookOpen className="w-6 h-6" />
      </button>
    </div>
  );
}