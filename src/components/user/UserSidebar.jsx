import React, { useState } from 'react';
import {
  BookOpen,
  UploadCloud,
  Library,
  UserCog,
  ShieldCheck,
  ArrowLeft,
  LogOut,
  Menu,
  X,
} from 'lucide-react';

export default function UserSidebar({
  user,
  activeTab,
  onSelectTab,
  bookCount,
  onNavigate,
  onLogout,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { id: 'books', label: 'My Books & Files', icon: Library, badge: bookCount },
    { id: 'publish', label: '+ Publish New Book', icon: UploadCloud, badge: null },
    { id: 'profile', label: 'Profile & Security', icon: UserCog, badge: null },
  ];

  const handlePick = (id) => {
    onSelectTab(id);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile Sticky Top Header with Hamburger */}
      <div className="lg:hidden sticky top-0 z-30 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-b border-amber-900/15 dark:border-zinc-800 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-xl bg-amber-900/10 dark:bg-zinc-800 text-amber-900 dark:text-zinc-100 cursor-pointer shrink-0"
            aria-label="Open Dashboard Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-bold text-sm truncate">{user.full_name}</h1>
            <p className="text-[11px] text-zinc-500 truncate">@{user.username}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => onNavigate('/')}
            className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
            title="Back to Library"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            onClick={onLogout}
            className="p-2 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 cursor-pointer"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-72 lg:w-68 bg-white dark:bg-zinc-900 border-r border-amber-900/15 dark:border-zinc-800 flex flex-col shrink-0 transform transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.full_name}
                className="w-10 h-10 rounded-full object-cover border border-amber-500/40 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-600 to-orange-700 text-white font-bold flex items-center justify-center shrink-0">
                {user.full_name?.[0]?.toUpperCase() || 'U'}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-bold text-sm truncate">{user.full_name}</h2>
              <p className="text-xs text-zinc-500 truncate">@{user.username}</p>
            </div>
          </div>

          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-zinc-200/70 dark:border-zinc-800/80 flex items-center justify-between text-[11px]">
          <span className="text-zinc-500">Account Role</span>
          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold uppercase">
            {user.role}
          </span>
        </div>

        <nav className="p-3 flex flex-col gap-1.5 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handlePick(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-amber-700 text-white shadow-md shadow-amber-700/20'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-amber-900/5 dark:hover:bg-zinc-800'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== null && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      active
                        ? 'bg-black/20 text-white'
                        : 'bg-amber-900/10 dark:bg-zinc-800 text-amber-900 dark:text-zinc-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-zinc-200/80 dark:border-zinc-800 space-y-2">
          {user.role === 'admin' && (
            <button
              onClick={() => onNavigate('/admin')}
              className="w-full py-2.5 px-3 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" /> Open Admin Console
            </button>
          )}
          <button
            onClick={() => onNavigate('/')}
            className="w-full py-2.5 px-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" /> Back to Bookshelf
          </button>
          <button
            onClick={onLogout}
            className="w-full py-2.5 px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}