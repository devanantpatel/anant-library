import React, { useState } from 'react';
import {
  LayoutDashboard,
  ShieldCheck,
  Clock,
  BookOpen,
  UploadCloud,
  HardDrive,
  Users,
  DatabaseBackup,
  ScrollText,
  LogOut,
  ArrowLeft,
  RefreshCw,
  Menu,
  X,
} from 'lucide-react';

export default function AdminSidebar({
  user,
  activeTab,
  onSelectTab,
  counts,
  isSyncing,
  lastSyncedLabel,
  onManualSync,
  onBackToLibrary,
  onLogout,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'upload',
      label: 'Upload Book',
      icon: UploadCloud,
      badge: null,
    },
    {
      id: 'review',
      label: 'Review Queue',
      icon: Clock,
      badge: counts?.pending ?? 0,
      badgeColor: 'bg-amber-500 text-zinc-950',
    },
    {
      id: 'books',
      label: 'All Books',
      icon: BookOpen,
      badge: counts?.totalBooks ?? 0,
      badgeColor: 'bg-zinc-800 text-zinc-300',
    },
    {
      id: 'storages',
      label: 'Multi-Storage',
      icon: HardDrive,
      badge: counts?.storages ?? 0,
      badgeColor: 'bg-zinc-800 text-zinc-300',
    },
    {
      id: 'users',
      label: 'Users Control',
      icon: Users,
      badge: counts?.users ?? 0,
      badgeColor: 'bg-zinc-800 text-zinc-300',
    },
    {
      id: 'backup',
      label: 'Backup & Restore',
      icon: DatabaseBackup,
      badge: null,
    },
   { id: 'logs', label: 'Logs', icon: ScrollText, count: counts?.logs ?? 0 },
  ];

  const handleNavClick = (tabId) => {
    onSelectTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Mobile Sticky Top Header with Hamburger Button */}
      <div className="lg:hidden sticky top-0 z-30 bg-zinc-900/95 backdrop-blur-md border-b border-zinc-800 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 cursor-pointer shrink-0"
            aria-label="Open Admin Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-bold text-sm truncate">AnantLibrary Admin</h1>
            <div className="flex items-center gap-1.5 text-[10px] text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Live • {lastSyncedLabel}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onManualSync}
            className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
            title="Sync Now"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-amber-400' : ''}`} />
          </button>
          <button
            onClick={onLogout}
            className="p-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-400 cursor-pointer"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile Slide-Over Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar (Fixed Slide-Over on Mobile, Static Sidebar on Desktop) */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-72 lg:w-68 bg-zinc-900 border-r border-zinc-800/90 flex flex-col shrink-0 transform transition-transform duration-200 ease-out ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-4 sm:p-5 border-b border-zinc-800/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-zinc-950 shadow-lg shadow-amber-500/20 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-sm sm:text-base tracking-tight truncate">
                AnantLibrary Admin
              </h1>
              <p className="text-[11px] text-zinc-400 truncate">
                {user?.email || 'Super Admin Console'}
              </p>
            </div>
          </div>

          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 cursor-pointer"
            aria-label="Close Menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Sync Status Pill */}
        <div className="px-4 py-2.5 border-b border-zinc-800/70 bg-zinc-950/50 flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-2 text-emerald-400 font-medium">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span>Live Sync Active</span>
          </div>
          <button
            onClick={onManualSync}
            className="text-zinc-400 hover:text-amber-400 flex items-center gap-1 cursor-pointer"
            title="Force refresh now"
          >
            <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin text-amber-400' : ''}`} />
            <span>{lastSyncedLabel}</span>
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 flex flex-col gap-1.5 overflow-y-auto flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-md shadow-amber-600/20'
                    : 'text-zinc-400 hover:bg-zinc-800/80 hover:text-zinc-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== null && item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      active ? 'bg-black/25 text-white' : item.badgeColor
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Actions (Back to Shelf & Logout) */}
        <div className="flex flex-col gap-2 p-3.5 border-t border-zinc-800/80">
          <button
            onClick={onBackToLibrary}
            className="w-full py-2.5 px-3.5 rounded-xl bg-zinc-800/90 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Bookshelf
          </button>
          <button
            onClick={onLogout}
            className="w-full py-2.5 px-3.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/25 text-red-400 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out Admin
          </button>
        </div>
      </aside>
    </>
  );
}