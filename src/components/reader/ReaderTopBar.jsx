import React from 'react';
import { ArrowLeft, List, Bookmark, Sun, Moon } from 'lucide-react';

export default function ReaderTopBar({
  bookTitle,
  onClose,
  onOpenToc,
  isCurrentPageBookmarked,
  onToggleBookmark,
  themeId,
  onToggleDayNight,
  onDecreaseFont,
  onIncreaseFont,
  theme,
}) {
  return (
    <header
      style={{ backgroundColor: theme.uiBg, color: theme.text, borderColor: theme.border }}
      className="w-full px-2 sm:px-5 py-2 border-b flex items-center justify-between gap-1 shrink-0 z-40"
    >
      {/* Left: Back + Index Drawer + Book Title */}
      <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1">
        <button
          onClick={onClose}
          className="p-1.5 sm:p-2 rounded-xl hover:bg-black/10 transition cursor-pointer shrink-0"
          title="Back to Bookshelf"
        >
          <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        <button
          onClick={onOpenToc}
          className="p-1.5 sm:p-2 rounded-xl hover:bg-black/10 transition cursor-pointer shrink-0"
          title="Chapters, Bookmarks & Notes"
        >
          <List className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        <h1 className="font-semibold text-xs sm:text-sm truncate">{bookTitle}</h1>
      </div>

      {/* Right: Bookmark Toggle + Single Day/Night Icon + A- & A+ */}
      <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
        <button
          onClick={onToggleBookmark}
          className={`p-1.5 sm:p-2 rounded-xl transition cursor-pointer ${
            isCurrentPageBookmarked ? 'text-amber-500 bg-amber-500/15' : 'hover:bg-black/10'
          }`}
          title={isCurrentPageBookmarked ? 'Remove Bookmark' : 'Bookmark This Page'}
        >
          <Bookmark
            className={`w-4 h-4 ${isCurrentPageBookmarked ? 'fill-amber-500' : ''}`}
          />
        </button>

        <button
          onClick={onToggleDayNight}
          className="p-1.5 sm:p-2 rounded-xl hover:bg-black/10 transition cursor-pointer"
          title={themeId === 'night' ? 'Switch to Day Mode' : 'Switch to Night Mode'}
        >
          {themeId === 'night' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>

        <button
          onClick={onDecreaseFont}
          className="px-1.5 sm:px-2 py-1 rounded-lg hover:bg-black/10 text-xs font-bold transition cursor-pointer"
          title="Decrease Font Size"
        >
          A-
        </button>

        <button
          onClick={onIncreaseFont}
          className="px-1.5 sm:px-2 py-1 rounded-lg hover:bg-black/10 text-xs font-bold transition cursor-pointer"
          title="Increase Font Size"
        >
          A+
        </button>
      </div>
    </header>
  );
}