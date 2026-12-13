import React from 'react';
import {
  X,
  Library,
  Users,
  BookMarked,
  Globe,
  Cloud,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  User,
} from 'lucide-react';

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
}) {
  if (!isOpen) return null;

  const navItems = [
    {
      id: 'anant',
      label: 'AnantLibrary',
      subtitle: 'Admin Curated Bookshelf',
      icon: Library,
    },
    {
      id: 'community',
      label: 'Community Uploads',
      subtitle: `Reader Shared Books (${communityCount})`,
      icon: Users,
    },
    {
      id: 'myupload',
      label: 'My Books',
      subtitle: `Currently Reading, Favorites & Offline (${myUploadCount})`,
      icon: BookMarked,
    },
    {
      id: 'otherlibraries',
      label: 'Other Libraries',
      subtitle: 'Gutenberg, Open Library & Archive',
      icon: Globe,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: shelfTheme?.headerBg || '#ffffff',
          color: shelfTheme?.headerText || '#18181b',
        }}
        className="w-76 max-w-[85vw] h-full shadow-2xl flex flex-col justify-between p-4 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-black/10">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-800 text-amber-50 font-bold flex items-center justify-center">
                A
              </div>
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
            onClick={() => {
              onClose();
              onOpenProfile?.();
            }}
            className="w-full p-3 rounded-2xl border border-black/10 bg-black/5 hover:bg-black/10 flex items-center gap-3 text-left transition cursor-pointer"
          >
            {user?.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.full_name}
                className="w-9 h-9 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-amber-700 text-white flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <p className="text-xs font-bold truncate">
                  {user ? user.full_name : 'Sign In / Create Account'}
                </p>
                {user?.role === 'admin' && (
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                )}
              </div>
              <p className="text-[11px] opacity-70 truncate">
                {user
                  ? user.role === 'admin'
                    ? 'Open Admin Console'
                    : `@${user.username} • Dashboard`
                  : 'Publish books & sync shelves'}
              </p>
            </div>
          </button>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectSection(item.id);
                    onClose();
                  }}
                  className={`w-full p-3 rounded-2xl flex items-center gap-3 text-left transition cursor-pointer ${
                    isActive
                      ? 'bg-zinc-900 text-white shadow-md'
                      : 'hover:bg-black/5 opacity-85 hover:opacity-100'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold truncate">{item.label}</div>
                    <div className="text-[11px] opacity-70 truncate">{item.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-3 border-t border-black/10 space-y-2">
          <button
            onClick={() => {
              onClose();
              onOpenCloudSync?.();
            }}
            className="w-full p-2.5 rounded-2xl border border-black/10 bg-black/5 hover:bg-black/10 flex items-center justify-between text-left transition cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Cloud className="w-4 h-4 text-amber-700 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">
                  {driveProfile?.name || 'Google Drive Backup'}
                </p>
                <p className="text-[10px] opacity-65 truncate">
                  {lastSyncedAt ? `Synced: ${lastSyncedAt}` : 'Tap to configure sync'}
                </p>
              </div>
            </div>
            {syncState === 'syncing' && (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600 shrink-0" />
            )}
          </button>

          <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium px-1">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Offline IndexedDB Ready</span>
          </div>
        </div>
      </div>
    </div>
  );
}