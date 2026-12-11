import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function ReaderBottomControls({
  currentPage,
  totalPages,
  onPrevPage,
  onNextPage,
  theme,
}) {
  const progressPercent =
    totalPages && totalPages > 0 ? Math.min(100, Math.round((currentPage / totalPages) * 100)) : 0;

  return (
    <footer
      style={{ backgroundColor: theme.uiBg, color: theme.text, borderColor: theme.border }}
      className="w-full px-2.5 sm:px-5 py-2 border-t flex items-center justify-between gap-2 shrink-0 z-40"
    >
      <button
        onClick={onPrevPage}
        className="flex items-center gap-0.5 px-2.5 py-1.5 rounded-xl bg-black/10 hover:bg-black/20 text-xs font-semibold transition cursor-pointer shrink-0"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>Prev</span>
      </button>

      <div className="flex-1 min-w-0 max-w-md flex flex-col items-center gap-1">
        <div className="text-[11px] font-medium opacity-85 truncate">
          {totalPages
            ? `Page ${currentPage} of ${totalPages} (${progressPercent}%)`
            : `Sheet #${currentPage}`}
        </div>
        {totalPages > 0 && (
          <div className="w-full h-1.5 rounded-full bg-black/15 overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        )}
      </div>

      <button
        onClick={onNextPage}
        className="flex items-center gap-0.5 px-2.5 py-1.5 rounded-xl bg-amber-500 text-zinc-950 hover:bg-amber-400 text-xs font-bold transition cursor-pointer shrink-0"
      >
        <span>Next</span>
        <ChevronRight className="w-4 h-4" />
      </button>
    </footer>
  );
}