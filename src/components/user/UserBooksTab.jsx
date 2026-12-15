import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Edit3,
  Eye,
  EyeOff,
  Trash2,
  CheckCircle2,
  Clock,
  XCircle,
  Plus,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { downloadExternalBookBlob } from '../../services/externalBooksApi';
import { normalizeCategoryLabel } from '../../config/bookCategories';
import ReaderWorkspace from '../reader/ReaderWorkspace';

const USER_BOOKS_PER_PAGE = 10;

export default function UserBooksTab({
  books,
  isSyncing = false,
  onEditBook,
  onToggleHide,
  onDeleteBook,
  onGoPublish,
}) {
  const [readingBook, setReadingBook] = useState(null);
  const [loadingBookId, setLoadingBookId] = useState(null);
  const [readError, setReadError] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [books.length]);

  const handleReadBook = async (b) => {
    if (!b.file_url || loadingBookId) return;
    setReadError('');
    setLoadingBookId(b.id);
    try {
      const blob = await downloadExternalBookBlob(b.file_url, b.title);
      const head = await blob.slice(0, 64).text();
      const trimmed = head.trimStart();
      if (
        trimmed.toLowerCase().startsWith('<!doctype') ||
        trimmed.toLowerCase().startsWith('<html')
      ) {
        throw new Error('Book file returned an HTML page instead of a valid PDF/EPUB.');
      }

      const detectedFormat = head.includes('%PDF-')
        ? 'pdf'
        : trimmed.startsWith('PK')
          ? 'epub'
          : b.format || 'pdf';

      const typedBlob = new Blob([blob], {
        type: detectedFormat === 'pdf' ? 'application/pdf' : 'application/epub+zip',
      });

      setReadingBook({
        id: `user_book_${b.id}`,
        title: b.title,
        author: b.author,
        format: detectedFormat,
        fileBlob: typedBlob,
        coverUrl: b.cover_url || '',
      });
    } catch (err) {
      setReadError(err.message || 'Unable to open book.');
    } finally {
      setLoadingBookId(null);
    }
  };

  if (books.length === 0) {
    if (isSyncing) {
      return (
        <div className="p-10 rounded-3xl bg-white dark:bg-zinc-900 border border-amber-900/15 dark:border-zinc-800 text-center space-y-2.5 flex flex-col items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-amber-700" />
          <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            Syncing your uploaded books...
          </p>
        </div>
      );
    }

    return (
      <div className="p-10 rounded-3xl bg-white dark:bg-zinc-900 border border-amber-900/15 dark:border-zinc-800 text-center space-y-3">
        <BookOpen className="w-10 h-10 text-amber-700 mx-auto opacity-80" />
        <h3 className="font-bold text-base">No Books Uploaded Yet</h3>
        <p className="text-xs text-zinc-500 max-w-sm mx-auto">
          Upload your PDFs or EPUBs to your Google Drive or cloud and manage them anytime from here.
        </p>
        <button
          onClick={onGoPublish}
          className="px-5 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Publish Your First Book
        </button>
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(books.length / USER_BOOKS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * USER_BOOKS_PER_PAGE;
  const paginatedBooks = books.slice(startIdx, startIdx + USER_BOOKS_PER_PAGE);

  return (
    <>
      {readError && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-300 text-xs">
          {readError}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-zinc-500 px-1">
        <span>
          Showing <strong>{startIdx + 1}</strong>–
          <strong>{Math.min(startIdx + USER_BOOKS_PER_PAGE, books.length)}</strong> of{' '}
          <strong>{books.length}</strong> books
        </span>
        {isSyncing && (
          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Syncing...
          </span>
        )}
      </div>

      <div className="space-y-3">
        {paginatedBooks.map((b) => (
          <div
            key={b.id}
            className={`p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-amber-900/15 dark:border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-3.5 shadow-xs ${
              b.is_hidden ? 'opacity-65' : ''
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <button
                type="button"
                disabled={loadingBookId === b.id}
                onClick={() => handleReadBook(b)}
                title="Click to read book"
                className="w-12 h-16 sm:w-14 sm:h-18 rounded-xl overflow-hidden bg-gradient-to-br from-amber-800 to-stone-900 border border-amber-700/30 flex items-center justify-center shrink-0 cursor-pointer"
              >
                {b.cover_url ? (
                  <img
                    src={b.cover_url}
                    alt={b.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <BookOpen className="w-5 h-5 text-amber-300" />
                )}
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-bold text-sm sm:text-base truncate">{b.title}</h4>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                    {b.format || 'PDF'}
                  </span>
                  {b.is_hidden && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/20 text-amber-700 dark:text-amber-300">
                      Hidden
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 truncate mt-0.5">
                  By {b.author} • {normalizeCategoryLabel(b.category)}
                </p>
                {b.admin_notes && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                    Admin Note: {b.admin_notes}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between md:justify-end gap-3 pt-2.5 md:pt-0 border-t md:border-t-0 border-zinc-200/70 dark:border-zinc-800 shrink-0">
              <div className="text-left md:text-right">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    b.approval_status === 'approved'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : b.approval_status === 'rejected'
                        ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {b.approval_status === 'approved' && <CheckCircle2 className="w-3 h-3" />}
                  {b.approval_status === 'pending' && <Clock className="w-3 h-3" />}
                  {b.approval_status === 'rejected' && <XCircle className="w-3 h-3" />}
                  {b.approval_status}
                </span>
                <p className="text-[10px] text-zinc-400 uppercase mt-0.5">{b.storage_type}</p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={loadingBookId === b.id}
                  onClick={() => handleReadBook(b)}
                  className="p-2 rounded-xl bg-amber-700/10 hover:bg-amber-700/20 text-amber-800 dark:text-amber-300 cursor-pointer disabled:opacity-50"
                  title="Read Content"
                >
                  <BookOpen className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onEditBook(b)}
                  className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 cursor-pointer"
                  title="Edit Book Details"
                >
                  <Edit3 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onToggleHide(b)}
                  className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 cursor-pointer"
                  title={b.is_hidden ? 'Show on Shelf' : 'Hide from Shelf'}
                >
                  {b.is_hidden ? (
                    <Eye className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <EyeOff className="w-4 h-4 text-amber-600" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteBook(b)}
                  className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 cursor-pointer"
                  title="Delete Permanently"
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
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>

          <span className="text-xs font-semibold text-zinc-500">
            Page <strong>{safePage}</strong> of <strong>{totalPages}</strong>
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {readingBook && (
        <ReaderWorkspace book={readingBook} onClose={() => setReadingBook(null)} />
      )}
    </>
  );
}