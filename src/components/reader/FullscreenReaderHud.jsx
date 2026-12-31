import React from 'react';
import { Minimize2, Minus, Plus } from 'lucide-react';

export default function FullscreenReaderHud({
  currentPage,
  totalPages,
  zoomPercent,
  minZoom = 50,
  maxZoom = 250,
  onZoomOut,
  onZoomIn,
  onAutoFit,
  onExitFullscreen,
}) {
  const safeCurrent = Math.max(1, Number(currentPage) || 1);
  const safeTotal = Number(totalPages) > 0 ? Number(totalPages) : 0;

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 pointer-events-none max-w-[96vw]">
      <div className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-950/88 text-zinc-100 border border-white/15 backdrop-blur-md shadow-2xl text-xs font-mono">
        <span className="px-1.5 font-semibold whitespace-nowrap">
          Page {safeCurrent} / {safeTotal || '—'}
        </span>

        <span className="h-4 w-px bg-white/15" />

        <button
          type="button"
          onClick={onZoomOut}
          disabled={zoomPercent <= minZoom}
          title={`Zoom Out (Min ${minZoom}%)`}
          className="p-1 rounded-full hover:bg-white/15 disabled:opacity-35 cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onAutoFit}
          title="Click for Auto-Fit (100%)"
          className={`min-w-[52px] px-2 py-0.5 rounded-full text-center font-bold cursor-pointer transition ${
            zoomPercent === 100
              ? 'bg-amber-500 text-stone-950'
              : 'bg-white/10 hover:bg-white/20 text-white'
          }`}
        >
          {zoomPercent}%
        </button>

        <button
          type="button"
          onClick={onZoomIn}
          disabled={zoomPercent >= maxZoom}
          title={`Zoom In (Max ${maxZoom}%)`}
          className="p-1 rounded-full hover:bg-white/15 disabled:opacity-35 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-white/15" />

        <button
          type="button"
          onClick={onExitFullscreen}
          title="Exit Fullscreen"
          className="p-1 rounded-full hover:bg-white/15 text-amber-300 cursor-pointer"
        >
          <Minimize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}