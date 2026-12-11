import React, { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { X, Download, Share2, Sparkles, Quote, Camera, Type } from 'lucide-react';

const CARD_STYLES = [
  {
    id: 'vintage',
    name: 'Vintage Paper',
    wrapper: 'bg-[#F4ECD8] text-[#2C2216] border-[#D5C5A3]',
    quoteColor: 'text-amber-800/30',
    font: 'font-serif',
    badge: 'bg-amber-900/10 text-amber-900',
  },
  {
    id: 'academia',
    name: 'Dark Academia',
    wrapper: 'bg-gradient-to-br from-stone-900 via-neutral-950 to-amber-950 text-amber-100 border-amber-500/30',
    quoteColor: 'text-amber-400/25',
    font: 'font-serif',
    badge: 'bg-amber-500/15 text-amber-300',
  },
  {
    id: 'sunset',
    name: 'Aesthetic Aura',
    wrapper: 'bg-gradient-to-tr from-rose-950 via-purple-950 to-indigo-950 text-rose-50 border-rose-400/30',
    quoteColor: 'text-rose-300/25',
    font: 'font-sans',
    badge: 'bg-white/10 text-rose-200',
  },
  {
    id: 'minimal',
    name: 'Clean Noir',
    wrapper: 'bg-black text-zinc-100 border-zinc-800',
    quoteColor: 'text-zinc-700',
    font: 'font-mono',
    badge: 'bg-zinc-900 text-zinc-400',
  },
];

export default function QuoteCardStudio({
  isOpen,
  onClose,
  quoteText,
  bookTitle,
  author,
  pageScreenshotUrl = null,
  initialMode = 'quote', // 'quote' | 'page'
}) {
  const [mode, setMode] = useState(initialMode);
  const [selectedStyle, setSelectedStyle] = useState(CARD_STYLES[1]);
  const [aspectRatio, setAspectRatio] = useState('square');
  const [customText, setCustomText] = useState(quoteText || '');
  const [exporting, setExporting] = useState(false);
  const cardRef = useRef(null);

  React.useEffect(() => {
    setCustomText(quoteText || '');
  }, [quoteText]);

  React.useEffect(() => {
    setMode(initialMode);
  }, [initialMode, isOpen]);

  if (!isOpen) return null;

  const getExportDataUrl = async () => {
    if (mode === 'page' && pageScreenshotUrl) {
      return pageScreenshotUrl;
    }
    return await toPng(cardRef.current, { pixelRatio: 3 });
  };

  const handleDownloadPng = async () => {
    try {
      setExporting(true);
      const dataUrl = await getExportDataUrl();
      const link = document.createElement('a');
      link.download = `${bookTitle.slice(0, 20).replace(/\s+/g, '_')}-${mode}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      alert('Export failed: ' + err.message);
    } finally {
      setExporting(false);
    }
  };

  const handleNativeShare = async () => {
    try {
      setExporting(true);
      const dataUrl = await getExportDataUrl();
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `${mode}-share.png`, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: bookTitle,
          text: customText ? `"${customText}" — ${bookTitle}` : `Reading ${bookTitle}`,
        });
      } else {
        handleDownloadPng();
      }
    } catch {
      // User cancelled
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-2xl p-5 sm:p-6 text-stone-100 shadow-2xl my-auto">
        {/* Header + Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <h2 className="text-base sm:text-lg font-bold">Visual Share Studio</h2>
          </div>

          {pageScreenshotUrl && (
            <div className="flex bg-stone-950 p-1 rounded-xl border border-stone-800 text-xs">
              <button
                onClick={() => setMode('quote')}
                className={`flex items-center gap-1 px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                  mode === 'quote' ? 'bg-amber-500 text-stone-950' : 'text-stone-400'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                Quote Card
              </button>
              <button
                onClick={() => setMode('page')}
                className={`flex items-center gap-1 px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                  mode === 'page' ? 'bg-amber-500 text-stone-950' : 'text-stone-400'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                Full Page Shot
              </button>
            </div>
          )}

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preview & Controls */}
        {mode === 'page' && pageScreenshotUrl ? (
          <div className="space-y-4">
            <div className="max-h-[55vh] overflow-auto flex justify-center bg-stone-950 p-4 rounded-2xl border border-stone-800">
              <img
                src={pageScreenshotUrl}
                alt="Full Page Snapshot"
                className="max-w-full h-auto rounded-lg shadow-xl"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={handleDownloadPng}
                disabled={exporting}
                className="py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download Full Page PNG
              </button>
              <button
                onClick={handleNativeShare}
                disabled={exporting}
                className="py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-stone-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Share Page with Highlights
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            {/* Live Quote Card Preview */}
            <div className="flex justify-center bg-stone-950/80 p-4 rounded-2xl border border-stone-800">
              <div
                ref={cardRef}
                className={`relative border rounded-2xl p-7 flex flex-col justify-between transition-all shadow-2xl ${
                  selectedStyle.wrapper
                } ${selectedStyle.font} ${
                  aspectRatio === 'square' ? 'w-72 h-72' : 'w-64 h-[420px]'
                }`}
              >
                <Quote className={`w-10 h-10 ${selectedStyle.quoteColor}`} />

                <p className="text-sm sm:text-base leading-relaxed my-auto py-3">
                  “{customText || 'Select any line in the book to turn it into an aesthetic quote.'}”
                </p>

                <div className="pt-3 border-t border-current/15 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{bookTitle}</p>
                    <p className="text-[10px] opacity-75 truncate">{author}</p>
                  </div>
                  <span
                    className={`text-[9px] px-2 py-0.5 rounded-full font-sans shrink-0 ${selectedStyle.badge}`}
                  >
                    AnantLibrary
                  </span>
                </div>
              </div>
            </div>

            {/* Controls */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-stone-400 mb-1.5">Format Size</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setAspectRatio('square')}
                    className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      aspectRatio === 'square'
                        ? 'bg-amber-500 text-stone-950 border-amber-400'
                        : 'bg-stone-950 border-stone-800 text-stone-300'
                    }`}
                  >
                    Insta Post (1:1)
                  </button>
                  <button
                    onClick={() => setAspectRatio('story')}
                    className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      aspectRatio === 'story'
                        ? 'bg-amber-500 text-stone-950 border-amber-400'
                        : 'bg-stone-950 border-stone-800 text-stone-300'
                    }`}
                  >
                    Insta Story (9:16)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs text-stone-400 mb-1.5">Visual Aesthetic</label>
                <div className="grid grid-cols-2 gap-2">
                  {CARD_STYLES.map((style) => (
                    <button
                      key={style.id}
                      onClick={() => setSelectedStyle(style)}
                      className={`py-2 px-3 rounded-xl text-xs font-medium border text-left transition cursor-pointer ${
                        selectedStyle.id === style.id
                          ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                          : 'border-stone-800 bg-stone-950 text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      {style.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-stone-400 mb-1">Edit Quote Text</label>
                <textarea
                  rows={3}
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-stone-950 border border-stone-800 text-xs text-stone-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={handleDownloadPng}
                  disabled={exporting}
                  className="py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Save PNG
                </button>
                <button
                  onClick={handleNativeShare}
                  disabled={exporting}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-stone-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  Share Now
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}