import React, { useState, useEffect, useRef } from 'react';
import { DownloadCloud, UploadCloud, Minimize2, Maximize2, Clock } from 'lucide-react';
import { subscribeTransfers, formatBytes } from '../../services/transferTracker';

function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Calculating...';
  if (seconds < 60) return `~${Math.ceil(seconds)}s left`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.ceil(seconds % 60);
  return `~${mins}m ${secs}s left`;
}

export default function TransferProgressBar() {
  const [transfers, setTransfers] = useState([]);
  const [isBackgrounded, setIsBackgrounded] = useState(false);
  const startTimesRef = useRef({});

  useEffect(() => {
    return subscribeTransfers((list) => {
      const now = Date.now();
      const activeIds = new Set(list.map((t) => t.id));
      for (const id of Object.keys(startTimesRef.current)) {
        if (!activeIds.has(id)) delete startTimesRef.current[id];
      }
      list.forEach((t) => {
        if (!startTimesRef.current[t.id]) {
          startTimesRef.current[t.id] = now;
        }
      });
      if (list.length === 0) {
        setIsBackgrounded(false);
      }
      setTransfers(list);
    });
  }, []);

  if (transfers.length === 0) return null;

  const computeEtaText = (t) => {
    if (!t.totalBytes || t.totalBytes <= 0 || t.loadedBytes <= 0) {
      return 'Estimating time...';
    }
    if (t.loadedBytes >= t.totalBytes) return 'Finishing...';
    const startedAt = startTimesRef.current[t.id] || Date.now();
    const elapsedSec = Math.max(0.5, (Date.now() - startedAt) / 1000);
    const bytesPerSec = t.loadedBytes / elapsedSec;
    if (bytesPerSec <= 0) return 'Calculating...';
    const remainingBytes = Math.max(0, t.totalBytes - t.loadedBytes);
    return formatEta(remainingBytes / bytesPerSec);
  };

  if (isBackgrounded) {
    const primary = transfers[0];
    const pct = primary.totalBytes > 0 ? `${primary.percent}%` : '...';
    return (
      <button
        type="button"
        onClick={() => setIsBackgrounded(false)}
        title="Show transfer details"
        className="fixed bottom-12 right-3 z-40 px-3.5 py-2 rounded-full bg-zinc-900/95 text-amber-300 border border-amber-500/40 shadow-xl backdrop-blur-md flex items-center gap-2 text-xs font-bold hover:bg-zinc-800 transition cursor-pointer"
      >
        <DownloadCloud className="w-4 h-4 animate-pulse shrink-0" />
        <span>
          Background ({transfers.length}): {pct}
        </span>
        <Maximize2 className="w-3.5 h-3.5 opacity-75" />
      </button>
    );
  }

  return (
    <div className="fixed bottom-12 right-3 left-3 sm:left-auto sm:w-92 z-40 space-y-2 pointer-events-none">
      {transfers.map((t) => {
        const isUpload = t.direction === 'upload';
        const pct = t.totalBytes > 0 ? t.percent : 65;
        return (
          <div
            key={t.id}
            className="pointer-events-auto p-3.5 rounded-2xl bg-zinc-900/95 text-zinc-100 border border-amber-500/40 shadow-2xl backdrop-blur-md space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0 font-semibold">
                {isUpload ? (
                  <UploadCloud className="w-4 h-4 text-emerald-400 shrink-0 animate-bounce" />
                ) : (
                  <DownloadCloud className="w-4 h-4 text-amber-400 shrink-0 animate-bounce" />
                )}
                <span className="truncate">{t.title}</span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                  {t.totalBytes > 0 ? `${t.percent}%` : t.speedText}
                </span>
                <button
                  type="button"
                  onClick={() => setIsBackgrounded(true)}
                  className="px-2 py-0.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-[10px] font-semibold text-zinc-300 flex items-center gap-1 cursor-pointer"
                >
                  <Minimize2 className="w-3 h-3" />
                  <span>Run in Background</span>
                </button>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  isUpload ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono">
              <span>
                {formatBytes(t.loadedBytes)}
                {t.totalBytes > 0 ? ` / ${formatBytes(t.totalBytes)}` : ''} ({t.speedText})
              </span>
              <span className="flex items-center gap-1 text-amber-300/90">
                <Clock className="w-3 h-3" />
                {computeEtaText(t)}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}