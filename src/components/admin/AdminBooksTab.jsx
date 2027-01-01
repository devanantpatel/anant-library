import React from 'react';
import {
  Edit3,
  Eye,
  EyeOff,
  Trash2,
  BookOpen,
  User,
  HardDrive,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { normalizeCategoryLabel } from '../../config/bookCategories';

export default function AdminBooksTab({
  books = [],
  totalCount = 0,
  currentPage = 1,
  pageSize = 12,
  isSyncing = false,
  onPageChange,
  onEdit,
  onUpdateBook,
  onDeleteBook,
}) {
  const effectiveTotal = Math.max(totalCount, books.length);

  if (books.length === 0) {
    if (isSyncing) {
      return (
        <div className="p-10 text-center text-xs text-amber-300 bg-zinc-900/60 rounded-2xl border border-amber-500/25 flex flex-col items-center justify-center gap-2.5">
          <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
          <span className="font-semibold">Loading page {currentPage} books...</span>
        </div>
      );
    }

    return (
      <div className="p-10 text-center text-xs text-zinc-400 bg-zinc-900/50 rounded-2xl border border-zinc-800">
        No books found matching your search.
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(effectiveTotal / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
        <span>
          Showing <strong className="text-zinc-200">{startIdx + 1}</strong>–
          <strong className="text-zinc-200">
            {Math.min(startIdx + books.length, effectiveTotal)}
          </strong>{' '}
          of <strong className="text-zinc-200">{effectiveTotal}</strong> books (Latest to Oldest)
        </span>
        {isSyncing && (
          <span className="inline-flex items-center gap-1.5 text-amber-400 font-medium">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Fetching page...
          </span>
        )}
      </div>

      <div className="space-y-3">
        {books.map((b) => (
          <div
            key={b.id}
            className={`p-3.5 sm:p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-3.5 transition ${
              b.is_hidden
                ? 'bg-zinc-900/40 border-zinc-800/70 opacity-65'
                : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div className="w-12 h-16 sm:w-14 sm:h-18 rounded-xl overflow-hidden bg-gradient-to-br from-amber-800/40 to-zinc-800 border border-zinc-700/80 flex items-center justify-center shrink-0">
                {b.cover_url ? (
                  <img
                    src={b.cover_url}
                    alt={b.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <BookOpen className="w-5 h-5 text-amber-400/80" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-bold text-sm sm:text-base text-zinc-100 truncate">
                    {b.title}
                  </h4>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-zinc-800 text-zinc-300">
                    {b.format || 'PDF'}
                  </span>
                  {b.is_hidden && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/20 text-amber-300">
                      Hidden
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-400 truncate mt-0.5">
                  By{' '}
                  <span className="text-zinc-200 font-medium">
                    {b.author || 'Unknown Author'}
                  </span>
                </p>
                <p className="text-[11px] text-amber-400/85 truncate mt-0.5">
                  {normalizeCategoryLabel(b.category)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between md:justify-end gap-4 pt-2.5 md:pt-0 border-t md:border-t-0 border-zinc-800/80 shrink-0">
              <div className="text-left md:text-right min-w-0">
                <div className="flex items-center md:justify-end gap-1.5 text-xs text-zinc-300 font-medium truncate">
                  <User className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="truncate max-w-36 sm:max-w-44">
                    {b.submitter_name || b.submitter_email || 'Admin'}
                  </span>
                </div>
                <div className="flex items-center md:justify-end gap-1.5 text-[11px] text-amber-400/90 mt-0.5">
                  <HardDrive className="w-3 h-3 shrink-0" />
                  <span className="uppercase font-semibold">{b.storage_type || 'cloud'}</span>
                  <span className="text-zinc-500">• {b.approval_status}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onEdit(b)}
                  className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition cursor-pointer"
                  title="Edit Book"
                >
                  <Edit3 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateBook(
                      {
                        bookId: b.id,
                        is_telegram_virtual: b.is_telegram_virtual,
                        external_ref_id: b.external_ref_id,
                        title: b.title,
                        author: b.author,
                        category: normalizeCategoryLabel(b.category),
                        format: b.format,
                        cover_url: b.cover_url,
                        file_url: b.file_url,
                        is_hidden: !b.is_hidden,
                      },
                      b.is_hidden ? 'Book unhidden on website' : 'Book hidden from website'
                    )
                  }
                  className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 transition cursor-pointer"
                  title={b.is_hidden ? 'Unhide Book' : 'Hide Book'}
                >
                  {b.is_hidden ? (
                    <Eye className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <EyeOff className="w-4 h-4 text-amber-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteBook(b.id, b.title)}
                  className="p-2 rounded-xl bg-red-500/15 hover:bg-red-500/30 text-red-400 transition cursor-pointer"
                  title="Delete Book"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 px-1">
          <button
            type="button"
            disabled={safePage <= 1 || isSyncing}
            onClick={() => onPageChange?.(safePage - 1)}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer hover:bg-zinc-800"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>

          <span className="text-xs font-semibold text-zinc-400">
            Page <strong className="text-zinc-100">{safePage}</strong> of{' '}
            <strong className="text-zinc-100">{totalPages}</strong>
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages || isSyncing}
            onClick={() => onPageChange?.(safePage + 1)}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer hover:bg-zinc-800"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}