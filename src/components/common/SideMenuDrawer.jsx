import React, { useEffect, useState } from 'react';
import { X, Library, FolderHeart, Globe, Download, CheckCircle2, Cloud, RefreshCw } from 'lucide-react';

function formatSyncTime(isoString) {
  if (!isoString) return 'Not synced yet';
  const date = new Date(isoString);
  const isToday = date.toDateString() === new Date().toDateString();
  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return isToday
    ? `Synced today, ${timeStr}`
    : `Synced ${date.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${timeStr}`;
}

export default function SideMenuDrawer({
  isOpen,
  onClose,
  activeSection,
  onSelectSection,
  myUploadCount = 0,
  onOpenCloudSync,
  driveProfile,
  syncState = 'unlinked',
  lastSyncedAt,
  shelfTheme,
}) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  if (!isOpen) return null;

  const MENU_ITEMS = [
    {
      id: 'anant',
      label: 'AnantLibrary',
      sub: 'Curated Classics & Philosophy',
      icon: Library,
    },
    {
      id: 'myupload',
      label: 'MyUpload',
      sub: `Offline Books & Favorites (${myUploadCount})`,
      icon: FolderHeart,
    },
    {
      id: 'otherlibraries',
      label: 'Other Libraries',
      sub: 'Gutenberg, Open Library & Archive',
      icon: Globe,
    },
  ];

  const isLinked = syncState !== 'unlinked';

  return (
    <div className="fixed inset-0 h-[100dvh] w-screen z-50 bg-black/60 backdrop-blur-xs flex overflow-hidden overscroll-none">
      <aside
        style={{
          backgroundColor: shelfTheme?.headerBg || '#ffffff',
          color: shelfTheme?.headerText || '#18181b',
          borderColor: shelfTheme?.headerBorder || '#e4e4e7',
        }}
        className="w-72 max-w-[82vw] h-full border-r shadow-2xl flex flex-col justify-between overflow-hidden"
      >
        <div className="min-h-0 flex-1 flex flex-col">
          {/* Brand Header */}
          <div
            style={{ borderColor: shelfTheme?.headerBorder }}
            className="px-4 py-3.5 border-b flex items-center justify-between shrink-0"
          >
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="AnantLibrary"
                className="w-9 h-9 rounded-xl object-cover border border-amber-500/40 shadow-sm shrink-0"
              />
              <div>
                <h2 className="font-serif-display font-bold text-base leading-none">
                  AnantLibrary
                </h2>
                <span className="text-[10px] opacity-70">Universal Reader</span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-black/10 transition cursor-pointer"
              title="Close Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Sections */}
          <nav className="p-3 space-y-1.5 overflow-y-auto flex-1">
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectSection(item.id);
                    onClose();
                  }}
                  style={
                    isActive
                      ? {
                          backgroundColor: shelfTheme?.accentBg,
                          color: shelfTheme?.accentText,
                        }
                      : {}
                  }
                  className={`w-full px-3.5 py-2.5 rounded-2xl text-left flex items-center gap-3 transition cursor-pointer ${
                    isActive ? 'shadow-md' : 'hover:bg-black/10 opacity-85 hover:opacity-100'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold truncate">{item.label}</p>
                    <p className="text-[10px] opacity-75 truncate">{item.sub}</p>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Google Account DP + Latest Sync Time + PWA Install Footer */}
        <div
          style={{ borderColor: shelfTheme?.headerBorder }}
          className="p-3 border-t space-y-2 shrink-0"
        >
          {isLinked ? (
            <button
              onClick={() => {
                onClose();
                onOpenCloudSync?.();
              }}
              style={{ borderColor: shelfTheme?.headerBorder }}
              className="w-full p-2.5 rounded-2xl border bg-black/5 hover:bg-black/10 flex items-center gap-2.5 text-left transition cursor-pointer"
            >
              <div className="relative shrink-0">
                {driveProfile?.picture ? (
                  <img
                    src={driveProfile.picture}
                    alt={driveProfile.name || 'Account'}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover border border-amber-500/50"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-amber-500/20 text-amber-500 font-bold text-xs flex items-center justify-center border border-amber-500/40">
                    {(driveProfile?.name || 'G')[0].toUpperCase()}
                  </div>
                )}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-zinc-900 ${
                    syncState === 'syncing'
                      ? 'bg-amber-400 animate-pulse'
                      : syncState === 'needs_reconnect'
                        ? 'bg-rose-500'
                        : 'bg-emerald-500'
                  }`}
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold truncate">
                  {driveProfile?.name || 'Google Drive Linked'}
                </p>
                <p className="text-[10px] opacity-75 truncate flex items-center gap-1">
                  {syncState === 'syncing' ? (
                    <>
                      <RefreshCw className="w-2.5 h-2.5 animate-spin shrink-0" />
                      <span>Syncing now...</span>
                    </>
                  ) : syncState === 'needs_reconnect' ? (
                    <span className="text-rose-400 font-medium">Tap to refresh sync</span>
                  ) : (
                    <span>{formatSyncTime(lastSyncedAt)}</span>
                  )}
                </p>
              </div>
            </button>
          ) : (
            <button
              onClick={() => {
                onClose();
                onOpenCloudSync?.();
              }}
              style={{ borderColor: shelfTheme?.headerBorder }}
              className="w-full py-2.5 px-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 hover:bg-black/10 transition cursor-pointer"
            >
              <Cloud className="w-4 h-4 text-amber-500" />
              <span>Connect Google Drive Sync</span>
            </button>
          )}

          {deferredPrompt && !isInstalled && (
            <button
              onClick={handleInstallClick}
              style={{
                backgroundColor: shelfTheme?.accentBg,
                color: shelfTheme?.accentText,
              }}
              className="w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow hover:opacity-90 transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Install App (Offline)</span>
            </button>
          )}

          <div className="flex items-center justify-between text-[11px] opacity-75 px-1">
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              {isInstalled ? 'App Installed • Offline Ready' : 'Offline IndexedDB Ready'}
            </span>
          </div>
        </div>
      </aside>

      <div className="flex-1 h-full" onClick={onClose} />
    </div>
  );
}