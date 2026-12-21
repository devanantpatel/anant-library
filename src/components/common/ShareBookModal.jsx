import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Copy,
  Check,
  Share2,
  ExternalLink,
  BookOpen,
  Download,
  Sparkles,
} from 'lucide-react';
import {
  getShareableBookUrl,
  getLibraryAppUrl,
  buildBookShareCaption,
  generateBookShareCardBlob,
  copyTextToClipboard,
} from '../../utils/bookShare';

export default function ShareBookModal({ book, onClose, shelfTheme }) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [downloadingCard, setDownloadingCard] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const shareUrl = useMemo(() => (book ? getShareableBookUrl(book) : ''), [book]);
  const appUrl = useMemo(() => getLibraryAppUrl(), []);
  const captionText = useMemo(() => (book ? buildBookShareCaption(book) : ''), [book]);

  useEffect(() => {
    setCopiedLink(false);
    setCopiedCaption(false);
    setStatusMsg('');
  }, [book?.id, book?.title]);

  if (!book) return null;

  const coverSrc = book.coverUrl || book.cover_url || '';

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      setStatusMsg('Book link copied.');
      setTimeout(() => {
        setCopiedLink(false);
        setStatusMsg('');
      }, 2200);
    }
  };

  const handleCopyCaption = async () => {
    const ok = await copyTextToClipboard(captionText);
    if (ok) {
      setCopiedCaption(true);
      setStatusMsg('Branded caption + Book & App links copied.');
      setTimeout(() => {
        setCopiedCaption(false);
        setStatusMsg('');
      }, 2500);
    }
  };

  const handleDownloadCard = async () => {
    try {
      setDownloadingCard(true);
      const blob = await generateBookShareCardBlob(book);
      if (!blob) throw new Error('Card generation failed');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = String(book.title || 'book')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      a.href = url;
      a.download = `AnantLibrary-${safeName}-share-card.png`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Shareable PNG card downloaded.');
    } catch {
      setStatusMsg('Could not generate PNG card on this browser.');
    } finally {
      setDownloadingCard(false);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator.share !== 'function') {
      await handleCopyCaption();
      return;
    }
    try {
      const cardBlob = await generateBookShareCardBlob(book);
      const file = cardBlob
        ? new File([cardBlob], 'anantlibrary-book-card.png', { type: 'image/png' })
        : null;

      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `${book.title} — AnantLibrary`,
          text: captionText,
          files: [file],
        });
      } else {
        await navigator.share({
          title: `${book.title} — AnantLibrary`,
          text: captionText,
          url: shareUrl,
        });
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        await handleCopyCaption();
      }
    }
  };

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedCaption = encodeURIComponent(captionText);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        e.stopPropagation();
        onClose?.();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: shelfTheme?.headerBg || '#18181b',
          color: shelfTheme?.headerText || '#f4f4f5',
          borderColor: shelfTheme?.headerBorder || 'rgba(255,255,255,0.14)',
        }}
        className="w-full max-w-md rounded-3xl border shadow-2xl p-4 sm:p-5 space-y-4 my-auto"
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400">
            <Sparkles className="w-3.5 h-3.5" /> AnantLibrary Share Card
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose?.();
            }}
            className="p-1.5 rounded-full hover:bg-black/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Branded Visual Card */}
        <div className="rounded-2xl p-4 bg-gradient-to-br from-stone-900 via-zinc-900 to-amber-950/85 text-stone-100 border border-amber-500/35 shadow-lg space-y-3">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase text-amber-400">
            <span>From AnantLibrary</span>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
              {book.format || 'BOOK'}
            </span>
          </div>

          <div className="flex gap-3.5 items-center">
            <div className="w-16 h-24 rounded-xl overflow-hidden bg-amber-900/40 border border-amber-400/25 flex items-center justify-center shrink-0">
              {coverSrc ? (
                <img src={coverSrc} alt={book.title} className="w-full h-full object-cover" />
              ) : (
                <BookOpen className="w-6 h-6 text-amber-300" />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <h3 className="font-bold text-sm sm:text-base leading-snug line-clamp-2">
                {book.title}
              </h3>
              <p className="text-xs text-amber-200/80 truncate">
                {book.author || 'Unknown Author'}
              </p>
              <p className="text-[10px] text-stone-400 truncate">
                {book.category || 'Other'} • AnantLibrary Bookshelf
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-white/10 text-[10px] font-mono space-y-0.5">
            <p className="truncate text-amber-300">Book: {shareUrl}</p>
            <p className="truncate text-emerald-300">App: {appUrl}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            className="py-2.5 px-3 rounded-xl bg-black/15 hover:bg-black/25 border border-current/15 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedLink ? 'Link Copied' : 'Copy Book Link'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyCaption}
            style={{
              backgroundColor: shelfTheme?.accentBg || '#d97706',
              color: shelfTheme?.accentText || '#ffffff',
            }}
            className="py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copiedCaption ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedCaption ? 'Card Copied' : 'Copy Promo Text'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={downloadingCard}
            onClick={handleDownloadCard}
            className="py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloadingCard ? 'Creating...' : 'Save Card PNG'}</span>
          </button>

          <button
            type="button"
            onClick={handleNativeShare}
            className="py-2.5 px-3 rounded-xl bg-black/20 hover:bg-black/30 border border-current/15 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share Card</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <a
            href={`https://wa.me/?text=${encodedCaption}`}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <span>WhatsApp</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href={`https://t.me/share/url?url=${encodedUrl}&text=${encodedCaption}`}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 bg-sky-600 hover:bg-sky-500 text-white"
          >
            <span>Telegram</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href={`https://twitter.com/intent/tweet?text=${encodedCaption}`}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 bg-zinc-800 hover:bg-zinc-700 text-white border border-zinc-600"
          >
            <span>X</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {statusMsg && (
          <p className="text-xs text-center text-amber-400 font-medium">{statusMsg}</p>
        )}
      </div>
    </div>
  );
}