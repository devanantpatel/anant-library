import React, { useState } from 'react';
import {
  X,
  Library,
  Users,
  BookMarked,
  Globe,
  Cloud,
  RefreshCw,
  ShieldCheck,
  Download,
  HelpCircle,
  ChevronRight,
  BookOpen,
} from 'lucide-react';
import UserAvatar from './UserAvatar';

function formatSyncTime(raw) {
  if (!raw) return 'Tap to link Google Drive';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return String(raw);
  return `Synced ${parsed.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
  })}, ${parsed.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export default function SideMenuDrawer({
  isOpen,
  onClose,
  activeSection,
  onSelectSection,
  communityCount = 0,
  myUploadCount = 0,
  onOpenCloudSync,
  driveProfile,
  syncState,
  lastSyncedAt,
  shelfTheme,
  user,
  onOpenProfile,
  pwa,
  onReplayTour,
  isTourActive = false,
  onNavigate,
}) {
  const [logoFailed, setLogoFailed] = useState(false);

  if (!isOpen) return null;

  const navItems = [
    {
      id: 'anant',
      tourId: 'nav-anant',
      label: 'AnantLibrary',
      subtitle: 'Admin Curated Bookshelf',
      icon: Library,
    },
    {
      id: 'community',
      tourId: 'nav-community',
      label: 'Community Uploads',
      subtitle: `Reader Shared Books (${communityCount})`,
      icon: Users,
    },
    {
      id: 'myupload',
      tourId: 'nav-mybooks',
      label: 'My Books',
      subtitle: `Currently Reading & Offline (${myUploadCount})`,
      icon: BookMarked,
    },
    {
      id: 'otherlibraries',
      tourId: 'nav-other',
      label: 'Other Libraries',
      subtitle: 'Gutenberg, Open Library & Archive',
      icon: Globe,
    },
  ];

  const showInstallBtn = Boolean(pwa && !pwa.isInstalled);

  return (
    <div
      className="fixed inset-0 z-40 flex bg-black/55 backdrop-blur-xs"
      onClick={() => {
        if (!isTourActive) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: shelfTheme?.headerBg || '#ffffff',
          color: shelfTheme?.headerText || '#18181b',
        }}
        className="w-76 max-w-[85vw] h-full shadow-2xl flex flex-col justify-between p-4 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Section: Brand + Account + Shelves */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between pb-2.5 border-b border-black/10">
            <div className="flex items-center gap-2.5">
              {!logoFailed ? (
                <img
                  src="/logo.png"
                  alt="AnantLibrary"
                  onError={() => setLogoFailed(true)}
                  className="w-9 h-9 rounded-xl object-contain shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-xl bg-amber-800 text-amber-50 flex items-center justify-center shadow-xs shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
              )}
              <div>
                <h2 className="font-bold text-base leading-tight">AnantLibrary</h2>
                <p className="text-[11px] opacity-65">Universal Reader</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-black/10 cursor-pointer"
              aria-label="Close Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <button
            data-tour="drawer-profile"
            onClick={() => {
              onClose();
              onOpenProfile?.();
            }}
            className="w-full p-2.5 rounded-2xl border border-black/10 bg-black/[0.04] hover:bg-black/[0.08] flex items-center gap-3 text-left transition cursor-pointer"
          >
            <UserAvatar user={user} sizeClass="w-9 h-9" textClass="text-xs" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <p className="text-xs font-bold truncate">
                  {user ? user.full_name : 'Sign In / Create Account'}
                </p>
                {user?.role === 'admin' && (
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                )}
              </div>
              <p className="text-[11px] opacity-65 truncate">
                {user
                  ? user.role === 'admin'
                    ? 'Open Admin Console'
                    : `@${user.username} • Dashboard`
                  : 'Publish books & sync shelves'}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 opacity-45 shrink-0" />
          </button>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  data-tour={item.tourId}
                  onClick={() => {
                    onSelectSection(item.id);
                    if (!isTourActive) onClose();
                  }}
                  className={`w-full px-3 py-2.5 rounded-2xl flex items-center gap-3 text-left transition cursor-pointer ${
                    isActive
                      ? 'bg-zinc-900 text-white shadow-sm'
                      : 'hover:bg-black/[0.05] opacity-85 hover:opacity-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold truncate">{item.label}</div>
                    <div className="text-[11px] opacity-70 truncate">{item.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Clean, Organized Bottom Utility Dock */}
        <div className="pt-3 mt-4 border-t border-black/10 space-y-2.5">
          {/* Cloud Sync + Offline Status Card */}
          <button
            data-tour="drawer-sync"
            onClick={() => {
              onClose();
              onOpenCloudSync?.();
            }}
            className="w-full p-2.5 rounded-2xl border border-black/10 bg-black/[0.03] hover:bg-black/[0.07] flex items-center justify-between gap-2 text-left transition cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-700/12 text-amber-800 flex items-center justify-center shrink-0">
                <Cloud className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">
                  {driveProfile?.name || 'Drive Backup'}
                </p>
                <p className="text-[10px] opacity-65 truncate">
                  {formatSyncTime(lastSyncedAt)}
                </p>
              </div>
            </div>

            {syncState === 'syncing' ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-700 shrink-0" />
            ) : (
              <span className="px-2 py-0.5 rounded-full bg-emerald-600/12 text-emerald-800 text-[10px] font-bold shrink-0">
                Offline Ready
              </span>
            )}
          </button>

          {/* Compact Action Row: Install App + App Tour */}
          <div className={`grid gap-2 ${showInstallBtn ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {showInstallBtn && (
              <button
                type="button"
                onClick={async () => {
                  onClose();
                  await pwa.promptInstall();
                }}
                className="py-2 px-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Install App</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onReplayTour?.();
              }}
              className="py-2 px-2.5 rounded-xl border border-black/12 bg-black/[0.04] hover:bg-black/[0.08] text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <HelpCircle className="w-3.5 h-3.5 opacity-75 shrink-0" />
              <span>App Tour</span>
            </button>
          </div>

          {/* Minimal Legal Links Strip */}
          <div className="flex items-center justify-center gap-3 pt-1 text-[11px] opacity-60">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate?.('/privacy');
              }}
              className="hover:opacity-100 hover:underline cursor-pointer"
            >
              Privacy
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate?.('/terms');
              }}
              className="hover:opacity-100 hover:underline cursor-pointer"
            >
              Terms
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate?.('/about');
              }}
              className="hover:opacity-100 hover:underline cursor-pointer"
            >
              About
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}