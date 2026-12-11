import React, { useState, useEffect } from 'react';
import { Download, Check, Loader2, BookOpen } from 'lucide-react';
import { searchFreePublicBooks, downloadExternalBookBlob } from '../../services/externalBooksApi';
import { saveBookOffline } from '../../db/offlineDb';

export default function ExploreFreeBooks({ searchQuery, onBookSaved, existingTitles }) {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        setError('');
        const results = await searchFreePublicBooks(searchQuery);
        setBooks(results);
      } catch (err) {
        setError('Offline hain ya library server se connect nahi ho pa raha.');
      } finally {
        setLoading(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSaveToOfflineShelf = async (book) => {
    try {
      setDownloadingId(book.externalId);
      const blob = await downloadExternalBookBlob(book.epubUrl);
      await saveBookOffline({
        title: book.title,
        author: book.author,
        format: 'epub',
        fileBlob: blob,
        coverUrl: book.coverUrl,
        source: book.source,
      });
      onBookSaved();
    } catch (err) {
      alert('Download failed: ' + err.message);
    } finally {
      setDownloadingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-stone-400">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400 mb-3" />
        <p className="text-sm">Searching Global Public Domain Library...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 rounded-2xl bg-rose-950/30 border border-rose-800/50 text-center text-rose-200 text-sm">
        {error}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-amber-300">
            Free Global Library (Project Gutenberg)
          </h2>
          <p className="text-xs text-stone-400">
            1-Click mein save karein — uske baad bina internet ke kabhi bhi padhein
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {books.map((book) => {
          const isSaved = existingTitles.includes(book.title.toLowerCase());
          const isDownloading = downloadingId === book.externalId;

          return (
            <div
              key={book.externalId}
              className="flex gap-3.5 p-3.5 rounded-2xl bg-stone-900/80 border border-stone-800 hover:border-stone-700 transition"
            >
              {/* Cover Thumbnail */}
              <div className="w-20 h-28 rounded-lg overflow-hidden bg-stone-800 shrink-0 border border-white/10">
                {book.coverUrl ? (
                  <img
                    src={book.coverUrl}
                    alt={book.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-stone-500">
                    <BookOpen className="w-6 h-6" />
                  </div>
                )}
              </div>

              {/* Details & Action */}
              <div className="flex flex-col justify-between flex-1 min-w-0">
                <div>
                  <h3 className="font-semibold text-sm text-stone-100 line-clamp-2">
                    {book.title}
                  </h3>
                  <p className="text-xs text-stone-400 truncate mt-0.5">{book.author}</p>
                  <span className="inline-block mt-1.5 text-[10px] px-2 py-0.5 rounded bg-stone-800 text-amber-300/90">
                    {book.source} • EPUB
                  </span>
                </div>

                <button
                  disabled={isSaved || isDownloading}
                  onClick={() => handleSaveToOfflineShelf(book)}
                  className={`mt-2 w-full py-1.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    isSaved
                      ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-700/50'
                      : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                  }`}
                >
                  {isDownloading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving Offline...
                    </>
                  ) : isSaved ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Saved in My Shelf
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      Save for Offline Reading
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}