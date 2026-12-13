import React, { useState, useEffect } from 'react';
import { DownloadCloud, UploadCloud } from 'lucide-react';
import { subscribeTransfers, formatBytes } from '../../services/transferTracker';

export default function TransferProgressBar() {
  const [transfers, setTransfers] = useState([]);

  useEffect(() => {
    return subscribeTransfers(setTransfers);
  }, []);

  if (transfers.length === 0) return null;

  return (
    <div className="fixed bottom-12 right-3 left-3 sm:left-auto sm:w-88 z-50 space-y-2 pointer-events-none">
      {transfers.map((t) => {
        const isUpload = t.direction === 'upload';
        return (
          <div
            key={t.id}
            className="p-3 rounded-2xl bg-zinc-900/95 text-zinc-100 border border-amber-500/40 shadow-2xl backdrop-blur-md space-y-1.5"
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
              <span className="shrink-0 font-mono text-[11px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                {t.speedText}
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  isUpload ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                style={{ width: `${t.totalBytes > 0 ? t.percent : 65}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono">
              <span>
                {formatBytes(t.loadedBytes)}
                {t.totalBytes > 0 ? ` / ${formatBytes(t.totalBytes)}` : ''}
              </span>
              <span>{t.totalBytes > 0 ? `${t.percent}%` : 'Streaming...'}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}