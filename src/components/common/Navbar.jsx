import React, { useState, useRef, useEffect } from 'react';
import { Menu, Search, Sun, ChevronDown, X } from 'lucide-react';

const SECTION_META = {
  anant: {
    title: 'AnantLibrary',
    subtitle: 'Curated Classics • Bookshelf',
    placeholder: 'Search AnantLibrary...',
  },
  myupload: {
    title: 'MyUpload',
    subtitle: 'Offline Ready • Bookshelf',
    placeholder: 'Search MyUpload...',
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
      {/* Left: Hamburger Menu + Brand Title */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink-0">
        <button
          onClick={onOpenMenu}
          className="p-2 rounded-xl hover:bg-black/10 transition cursor-pointer shrink-0"
          title="Open Menu"
          aria-label="Open Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <h1 className="font-serif-display font-bold text-lg sm:text-2xl leading-tight truncate">
            {meta.title}
          </h1>
          <p className="text-[10px] sm:text-xs opacity-65 truncate">
            {meta.subtitle}
          </p>
        </div>
      </div>

      {/* Center: Pill Search Input */}
      <div className="flex-1 max-w-md mx-1 sm:mx-4">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 opacity-55 absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder={meta.placeholder}
            className="w-full pl-9 pr-8 py-1.5 sm:py-2 text-xs sm:text-sm rounded-full bg-black/5 border border-black/10 focus:outline-none focus:ring-2 focus:ring-amber-500/40 transition"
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

      {/* Right: Theme Switcher Only (Upload pill removed) */}
      <div className="relative shrink-0" ref={dropdownRef}>
        <button
          onClick={() => setThemeDropdownOpen((prev) => !prev)}
          className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-2xl border border-black/15 bg-black/5 hover:bg-black/10 flex items-center gap-1.5 transition cursor-pointer"
          title="Change Bookshelf Theme"
        >
          <Sun className="w-4 h-4" />
          <ChevronDown className="w-3.5 h-3.5 opacity-70" />
        </button>

        {themeDropdownOpen && shelfThemes.length > 0 && (
          <div
            style={{
              backgroundColor: shelfTheme?.headerBg || '#ffffff',
              color: shelfTheme?.headerText || '#18181b',
              borderColor: shelfTheme?.headerBorder || '#e4e4e7',
            }}
            className="absolute right-0 mt-2 w-48 rounded-2xl border shadow-xl py-1.5 z-50"
          >
            {shelfThemes.map((theme) => {
              const active = theme.id === currentThemeId;
              return (
                <button
                  key={theme.id}
                  onClick={() => {
                    onSelectTheme?.(theme.id);
                    setThemeDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left text-xs font-medium flex items-center justify-between hover:bg-black/10 transition cursor-pointer ${
                    active ? 'font-bold bg-black/5' : ''
                  }`}
                >
                  <span className="truncate">{theme.name}</span>
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: theme.accentBg || theme.shelfColor }}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
}