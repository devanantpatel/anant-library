import React from 'react';
import { Play, Pause, Square, Volume2, X, Gauge, Highlighter } from 'lucide-react';

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

export default function AudioReadAloudBar({
  isOpen,
  onClose,
  speech,
  onPlayCurrentPage,
  autoAdvancePage,
  onToggleAutoAdvance,
  highlightEnabled = false,
  onToggleHighlight,
  theme,
}) {
  if (!isOpen) return null;

  const {
    isSupported,
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    rate,
    changeRate,
    status,
    chunkIndex,
    totalChunks,
    activeWordText,
    errorMsg,
    pause,
    resume,
    stop,
  } = speech;

  const handlePrimaryAction = () => {
    if (status === 'playing') pause();
    else if (status === 'paused') resume();
    else onPlayCurrentPage?.();
  };

  return (
    <div
      style={{
        backgroundColor: theme?.uiBg || '#18181b',
        color: theme?.text || '#f4f4f5',
        borderColor: theme?.border || 'rgba(255,255,255,0.14)',
      }}
      className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 w-[94vw] max-w-xl rounded-2xl border shadow-2xl px-3.5 py-2.5 backdrop-blur-md space-y-2"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            disabled={!isSupported}
            onClick={handlePrimaryAction}
            className="w-9 h-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
            title={status === 'playing' ? 'Pause' : status === 'paused' ? 'Resume' : 'Read Page'}
          >
            {status === 'playing' ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            disabled={status === 'idle'}
            onClick={stop}
            className="w-9 h-9 rounded-xl bg-black/15 hover:bg-black/25 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
            title="Stop Audio"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>

          <div className="min-w-0">
            <p className="text-xs font-bold flex items-center gap-1.5 truncate">
              <Volume2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                {status === 'playing'
                  ? 'Lyrical Read-Aloud'
                  : status === 'paused'
                    ? 'Paused'
                    : 'Audio Read-Aloud'}
              </span>
            </p>
            <p className="text-[10px] opacity-70 font-mono truncate">
              {totalChunks > 0
                ? `Line ${chunkIndex}/${totalChunks}${
                    highlightEnabled && activeWordText ? ` • "${activeWordText}"` : ''
                  }`
                : 'Ready for current page'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Left-Right Sliding Highlight Toggle + Icon */}
          <button
            type="button"
            role="switch"
            aria-checked={highlightEnabled}
            onClick={onToggleHighlight}
            title={highlightEnabled ? 'Highlight ON' : 'Highlight OFF'}
            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border cursor-pointer transition ${
              highlightEnabled
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-400'
                : 'bg-black/15 border-current/20 opacity-80 hover:opacity-100'
            }`}
          >
            <Highlighter className="w-3.5 h-3.5 shrink-0" />
            <span
              className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                highlightEnabled ? 'bg-amber-500' : 'bg-zinc-600'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
                  highlightEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoAdvance}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
              autoAdvancePage
                ? 'bg-amber-500/20 border-amber-500/50 text-amber-400'
                : 'bg-black/10 border-current/15 opacity-75'
            }`}
            title="Auto-turn page after finishing current page"
          >
            Auto-Next: {autoAdvancePage ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => {
              stop();
              onClose?.();
            }}
            className="p-1.5 rounded-lg hover:bg-black/15 cursor-pointer"
            title="Close Audio Bar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Speed Dropdown (0.5x - 3x) + Voice Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/15 border border-current/15 font-semibold">
          <Gauge className="w-3.5 h-3.5 text-amber-400" />
          <span>Speed:</span>
          <select
            value={rate}
            onChange={(e) => changeRate(Number(e.target.value))}
            className="bg-transparent font-mono font-bold focus:outline-none cursor-pointer"
          >
            {SPEED_OPTIONS.map((sp) => (
              <option key={sp} value={sp} className="bg-zinc-900 text-zinc-100">
                {sp}x
              </option>
            ))}
          </select>
        </label>

        {voices.length > 0 && (
          <select
            value={selectedVoiceURI}
            onChange={(e) => setSelectedVoiceURI(e.target.value)}
            className="max-w-[200px] px-2 py-1 rounded-lg bg-black/15 border border-current/15 text-[11px] focus:outline-none truncate"
          >
            {voices.map((v, idx) => (
              <option
                key={`${v.voiceURI || v.name}-${v.lang}-${idx}`}
                value={v.voiceURI}
                className="bg-zinc-900 text-zinc-100"
              >
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        )}
      </div>

      {errorMsg && <p className="text-[11px] text-rose-400 font-medium">{errorMsg}</p>}
    </div>
  );
}