import React, { useState, useEffect } from 'react';
import { BookOpen, Settings, Check, Heart, Share2 } from 'lucide-react';

const COVER_PALETTES = [
  'from-[#1E3A5F] via-[#13263E] to-[#0B1624]',
  'from-[#5C2A1D] via-[#3D1B12] to-[#210E09]',
  'from-[#1F4A38] via-[#143024] to-[#0B1B14]',
  'from-[#4A3520] via-[#302214] to-[#1A120A]',
  'from-[#3B2645] via-[#26182D] to-[#140C18]',
];

function resolveCoverSrc(book) {
  const raw = book?.coverUrl || book?.cover_url || book?.cover || '';
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://')) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }
  return trimmed;
}

export default function BookCard({
  book,
  index,
  onOpenBook,
  onOpenBookSettings,
  onShareBook,
}) {
  const palette = COVER_PALETTES[index % COVER_PALETTES.length];
  const hasSettings = typeof book.id === 'number' && typeof onOpenBookSettings === 'function';
  const hasShare = typeof onShareBook === 'function';

  const resolvedSrc = resolveCoverSrc(book);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc, book?.id]);

  const showImage = Boolean(resolvedSrc) && !imgFailed;

  return (
    <div className="group relative flex flex-col items-center">
      {/* 3D Book Cover */}
      <div
        onClick={() => onOpenBook(book)}
        className={`relative w-full aspect-[2/3] max-w-[144px] rounded-r-lg rounded-l-[3px] cursor-pointer book-3d overflow-hidden bg-gradient-to-br ${palette} border border-white/15`}
      >
        {/* Left Spine Crease */}
        <div className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/65 via-white/20 to-transparent z-10 pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-[2px] bg-white/25 z-10 pointer-events-none" />

        {/* Favorite Indicator */}
        {book.isFavorite && (
          <div className="absolute top-2 right-2 z-20 p-1 rounded-full bg-black/65 text-rose-400">
            <Heart className="w-3 h-3 fill-rose-400" />
          </div>
        )}

        {showImage ? (
          <img
            src={resolvedSrc}
            alt={book.title || 'Book cover'}
            className="w-full h-full object-cover"
            loading="eager"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="w-full h-full p-3 pl-4 flex flex-col justify-between text-[#F5EBD6]">
            <span className="text-[9px] uppercase tracking-widest text-amber-300 font-bold">
              {book.format || 'BOOK'}
            </span>
            <h3 className="font-serif-display font-bold text-xs sm:text-sm leading-snug line-clamp-4">
              {book.title}
            </h3>
            <p className="text-[10px] text-[#F5EBD6]/70 truncate">{book.author || 'AnantLibrary'}</p>
          </div>
        )}

        {/* Offline / Source Pill */}
        <div className="absolute inset-x-0 bottom-0 pt-6 pb-1.5 px-1.5 bg-gradient-to-t from-black/90 via-black/55 to-transparent flex justify-center z-10">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/75 border border-white/20 text-[9px] font-semibold text-white">
            <Check className="w-2.5 h-2.5 text-emerald-400" />
            {book.fileBlob ? 'Offline' : 'Read Free'}
          </span>
        </div>

        {/* Hover Open Overlay */}
        <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-20">
          <span className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-400 text-stone-950 text-[11px] font-bold shadow-lg">
            <BookOpen className="w-3.5 h-3.5" />
            Open
          </span>
        </div>
      </div>

      {/* Book Title + Share & Settings Icons */}
      <div className="mt-1.5 w-full flex items-center justify-center gap-1 px-1">
        <span className="text-[11px] font-medium truncate max-w-[98px] opacity-90">
          {book.title}
        </span>

        {hasShare && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onShareBook(book);
            }}
            title="Share Book Link"
            className="p-0.5 rounded opacity-75 hover:opacity-100 hover:bg-black/15 transition cursor-pointer shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        )}

        {hasSettings && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenBookSettings(book);
            }}
            title="Book Settings (Cover, Favorite, DB, Delete)"
            className="p-0.5 rounded opacity-75 hover:opacity-100 hover:bg-black/15 transition cursor-pointer shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}