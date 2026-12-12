import React, { useState } from 'react';
import { Cloud, CheckCircle2, RefreshCw, Unlink, X, AlertCircle } from 'lucide-react';

export default function CloudSyncModal({
  isOpen,
  onClose,
  syncState,
  lastSyncedAt,
  onConnectAndSync,
  onSyncNowManual,
  onUnlinkDrive,
  shelfTheme,
}) {
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const isLinked = syncState !== 'unlinked';
  const isBusy = syncState === 'syncing';

  const handleConnect = async () => {
    try {
      setErrorMsg('');
      await onConnectAndSync();
    } catch (err) {
      setErrorMsg(err.message || 'Unable to connect Google Drive.');
    }
  };

  const handleManualSync = async () => {
    try {
      setErrorMsg('');
      await onSyncNowManual();
    } catch (err) {
      setErrorMsg(err.message || 'Sync failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        style={{
          backgroundColor: shelfTheme?.headerBg || '#18181B',
          color: shelfTheme?.headerText || '#FAFAFA',
          borderColor: shelfTheme?.headerBorder || '#27272A',
        }}
        className="w-full max-w-md rounded-3xl border shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-amber-500" />
            <h3 className="font-serif-display font-bold text-lg">Automatic Cloud Sync</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-black/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs opacity-75 leading-relaxed">
          Connect Google Drive once. AnantLibrary will automatically sync your reading progress, favorites, and highlights in the background across your devices.
        </p>

        {!isLinked ? (
          <button
            onClick={handleConnect}
            disabled={isBusy}
            className="w-full py-3 px-4 rounded-2xl bg-amber-500 text-zinc-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-amber-400 disabled:opacity-50 transition cursor-pointer"
          >
            <Cloud className="w-4 h-4" />
            <span>{isBusy ? 'Connecting...' : 'Enable Auto-Sync with Google Drive'}</span>
          </button>
        ) : (
          <div className="space-y-3">
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <div>
                  <p>
                    {syncState === 'syncing'
                      ? 'Syncing in background...'
                      : syncState === 'needs_reconnect'
                        ? 'Session paused • Tap Refresh'
                        : 'Auto-Sync Active'}
                  </p>
                  {lastSyncedAt && (
                    <p className="text-[10px] opacity-75 font-normal">
                      Last synced: {new Date(lastSyncedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>

              <button
                onClick={syncState === 'needs_reconnect' ? handleConnect : handleManualSync}
                disabled={isBusy}
                className="p-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 transition cursor-pointer"
                title="Sync Now"
              >
                <RefreshCw className={`w-4 h-4 ${isBusy ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <button
              onClick={() => {
                onUnlinkDrive();
                setErrorMsg('');
              }}
              className="w-full py-2 px-3 rounded-xl border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-rose-500/10 transition cursor-pointer"
            >
              <Unlink className="w-3.5 h-3.5" />
              <span>Disconnect Google Drive</span>
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/30 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
}