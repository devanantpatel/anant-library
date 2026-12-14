import React, { useState, useRef, useEffect } from 'react';
import { Menu, Search, Sun, ChevronDown, X } from 'lucide-react';
import UserAvatar from './UserAvatar';

const SECTION_META = {
  anant: {
    title: 'AnantLibrary',
    subtitle: 'Admin Curated • Bookshelf',
    placeholder: 'Search AnantLibrary...',
  },
  community: {
    title: 'Community Uploads',
    subtitle: 'Reader Shared • Bookshelf',
    placeholder: 'Search Community...',
  },
  myupload: {
    title: 'My Books',
    subtitle: 'Offline Ready & Reading History',
    placeholder: 'Search My Books...',
  },
  otherlibraries: {
    title: 'Other Libraries',
    subtitle: 'Gutenberg & Archive • Catalog',
    placeholder: 'Search libraries...',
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
      className="w-full px-2.5 sm:px-6 py-2.5 border-b flex items-center justify-between gap-2 sm:gap-4 shrink-0 z-30"
    >
      {/* Left: Hamburger + Title */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        <button
          data-tour="menu-btn"
          onClick={onOpenMenu}
          className="p-2 rounded-xl hover:bg-black/10 transition cursor-pointer shrink-0"
          title="Open Menu"
          aria-label="Open Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <h1 className="font-serif-display font-bold text-sm sm:text-2xl leading-tight truncate max-w-[115px] sm:max-w-none">
            {meta.title}
          </h1>
          <p className="text-[10px] sm:text-xs opacity-65 truncate max-w-[115px] sm:max-w-none">
            {meta.subtitle}
          </p>
        </div>
      </div>

      {/* Center: Responsive Search Input */}
      <div data-tour="search-bar" className="flex-1 min-w-0 max-w-md mx-1 sm:mx-3">
        <div className="relative flex items-center w-full">
          <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 opacity-55 absolute left-2.5 sm:left-3 pointer-events-none shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder={meta.placeholder}
            className="w-full min-w-0 pl-7 sm:pl-9 pr-6 sm:pr-8 py-1.5 sm:py-2 text-xs sm:text-sm rounded-full bg-black/5 border border-black/10 focus:outline-none focus:ring-2 focus:ring-amber-500/40 transition"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange?.('')}
              className="absolute right-2 p-0.5 rounded-full hover:bg-black/10 opacity-70 cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Right: Account/Profile Button + Theme Selector */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          data-tour="profile-btn"
          onClick={onOpenProfile}
          className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-2xl border border-black/15 bg-black/5 hover:bg-black/10 flex items-center gap-1.5 transition cursor-pointer shrink-0"
          title={user ? `${user.full_name} (@${user.username})` : 'Sign In / Profile'}
          aria-label="Account & Profile"
        >
          <UserAvatar user={user} sizeClass="w-6 h-6" textClass="text-[11px]" />
          <span className="hidden md:inline text-xs font-semibold max-w-24 truncate">
            {user ? user.full_name.split(' ')[0] : 'Sign In'}
          </span>
        </button>

        <div className="relative shrink-0" ref={dropdownRef}>
          <button
            data-tour="theme-btn"
            onClick={() => setThemeDropdownOpen(!themeDropdownOpen)}
            className="px-2 sm:px-2.5 py-1.5 rounded-2xl border border-black/15 bg-black/5 hover:bg-black/10 flex items-center gap-1 text-xs font-semibold transition cursor-pointer"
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
              className="absolute right-0 mt-2 w-48 rounded-2xl border shadow-2xl p-1.5 z-50 space-y-1"
            >
              {shelfThemes.map((t) => {
                const themeTitle = t.label || t.name || t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => {
                      onSelectTheme?.(t.id);
                      setThemeDropdownOpen(false);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${
                      currentThemeId === t.id ? 'bg-amber-500/20 font-bold' : 'hover:bg-black/5'
                    }`}
                  >
                    <span className="truncate">{themeTitle}</span>
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/25 shrink-0"
                      style={{ backgroundColor: t.shelfWood || t.accentBg || t.pageBg }}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}