import React, { useState, useRef, useEffect } from 'react';
import { Menu, Search, Sun, ChevronDown, X, User } from 'lucide-react';

const SECTION_META = {
  anant: {
    title: 'AnantLibrary',
    subtitle: 'Admin Curated • Bookshelf',
    placeholder: 'Search AnantLibrary...',
  },
  community: {
    title: 'Community Uploads',
    subtitle: 'Reader Shared • Bookshelf',
    placeholder: 'Search Community books...',
  },
  myupload: {
    title: 'My Books',
    subtitle: 'Offline Ready & Reading History',
    placeholder: 'Search My Books...',
  },
  otherlibraries: {
    title: 'Other Libraries',
    subtitle: 'Gutenberg & Archive • Catalog',
    placeholder: 'Search public libraries...',
  },
};

export default function Navbar({
  onOpenMenu,
  activeSection = 'anant',
  searchQuery = '',
  onSearchChange,
  shelfThemes = [],
  currentThemeId,
  onSelectTheme,
  shelfTheme,
  user,
  onOpenProfile,
}) {
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const meta = SECTION_META[activeSection] || SECTION_META.anant;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setThemeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header
      style={{
        backgroundColor: shelfTheme?.headerBg || '#ffffff',
        color: shelfTheme?.headerText || '#18181b',
        borderColor: shelfTheme?.headerBorder || '#e4e4e7',
      }}
      className="w-full px-3 sm:px-6 py-2.5 border-b flex items-center justify-between gap-2 sm:gap-4 shrink-0 z-30"
    >
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
        <button
          onClick={onOpenMenu}
          className="p-2 rounded-xl hover:bg-black/10 transition cursor-pointer shrink-0"
          title="Open Menu"
          aria-label="Open Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <h1 className="font-serif-display font-bold text-base sm:text-2xl leading-tight truncate">
            {meta.title}
          </h1>
          <p className="text-[10px] sm:text-xs opacity-65 truncate">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex-1 max-w-md mx-1 sm:mx-4 min-w-0">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 opacity-55 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder={meta.placeholder}
            className="w-full pl-8 sm:pl-9 pr-7 sm:pr-8 py-1.5 sm:py-2 text-xs sm:text-sm rounded-full bg-black/5 border border-black/10 focus:outline-none focus:ring-2 focus:ring-amber-500/40 transition"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange?.('')}
              className="absolute right-2.5 p-0.5 rounded-full hover:bg-black/10 opacity-70 cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          onClick={onOpenProfile}
          className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-2xl border border-black/15 bg-black/5 hover:bg-black/10 flex items-center gap-1.5 transition cursor-pointer"
          title={user ? `${user.full_name} (@${user.username})` : 'Sign In / Profile'}
          aria-label="Account & Profile"
        >
          {user?.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.full_name}
              className="w-6 h-6 rounded-full object-cover"
            />
          ) : (
            <div className="w-6 h-6 rounded-full bg-amber-800/90 text-amber-50 flex items-center justify-center">
              <User className="w-3.5 h-3.5" />
            </div>
          )}
          <span className="hidden md:inline text-xs font-semibold max-w-24 truncate">
            {user ? user.full_name.split(' ')[0] : 'Sign In'}
          </span>
        </button>

        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setThemeDropdownOpen(!themeDropdownOpen)}
            className="px-2.5 py-1.5 rounded-2xl border border-black/15 bg-black/5 hover:bg-black/10 flex items-center gap-1 text-xs font-semibold transition cursor-pointer"
            title="Shelf Theme"
          >
            <Sun className="w-4 h-4" />
            <ChevronDown className="w-3.5 h-3.5 opacity-70" />
          </button>

          {themeDropdownOpen && (
            <div
              style={{
                backgroundColor: shelfTheme?.headerBg || '#ffffff',
                color: shelfTheme?.headerText || '#18181b',
                borderColor: shelfTheme?.headerBorder || '#e4e4e7',
              }}
              className="absolute right-0 mt-2 w-44 rounded-2xl border shadow-xl p-1.5 z-50 space-y-1"
            >
              {shelfThemes.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    onSelectTheme?.(t.id);
                    setThemeDropdownOpen(false);
                  }}
                  className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                    currentThemeId === t.id ? 'bg-amber-500/20 font-bold' : 'hover:bg-black/5'
                  }`}
                >
                  <span>{t.name}</span>
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: t.shelfWood || t.pageBg }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}