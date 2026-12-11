import React, { useState, useRef, useEffect } from 'react';
import { Menu, Search, Sun, Sunset, Moon, X, BookOpen, Upload, ChevronDown } from 'lucide-react';

const SECTION_LABELS = {
  anant: 'AnantLibrary',
  myupload: 'MyUpload',
  otherlibraries: 'Other Libraries',
};

const THEME_OPTIONS = [
  { id: 'day', label: 'Day (Light)', icon: Sun },
  { id: 'afternoon', label: 'Afternoon', icon: Sunset },
  { id: 'night', label: 'Night (OLED)', icon: Moon },
];

export default function Navbar({
  activeSection,
  onOpenMenu,
  searchQuery,
  setSearchQuery,
  suggestions = [],
  onSelectSuggestion,
  onOpenUploadModal,
  shelfThemeId,
  setShelfThemeId,
  shelfTheme,
}) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);

  const searchBoxRef = useRef(null);
  const themeMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target)) {
        setIsThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeThemeObj =
    THEME_OPTIONS.find((t) => t.id === shelfThemeId) || THEME_OPTIONS[0];
  const ActiveThemeIcon = activeThemeObj.icon;

  return (
    <header
      style={{
        backgroundColor: shelfTheme.headerBg,
        color: shelfTheme.headerText,
        borderColor: shelfTheme.headerBorder,
      }}
      className="sticky top-0 z-40 border-b shadow-xs transition-colors duration-300 w-full"
    >
      <div className="max-w-6xl mx-auto px-2.5 sm:px-5 py-2.5 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* LEFT: Hamburger + Active Tab Name (Hidden on tiny screens when search input is expanded) */}
        <div
          className={`flex items-center gap-1.5 sm:gap-2.5 min-w-0 ${
            isSearchOpen ? 'hidden sm:flex' : 'flex'
          }`}
        >
          <button
            onClick={onOpenMenu}
            className="p-2 rounded-xl hover:bg-black/10 transition cursor-pointer shrink-0"
            title="Open Library Menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <h1 className="font-serif-display text-base sm:text-xl font-bold leading-none truncate">
              {SECTION_LABELS[activeSection] || 'AnantLibrary'}
            </h1>
            <span className="text-[10px] opacity-65 hidden md:inline">
              Offline Ready • Bookshelf
            </span>
          </div>
        </div>

        {/* CENTER: Search Icon (Mobile) / Pill (Desktop) + Contextual Upload Button */}
        <div className="flex items-center justify-end sm:justify-center gap-1.5 sm:gap-2 flex-1 min-w-0">
          <div ref={searchBoxRef} className="relative flex-1 max-w-md flex justify-end sm:justify-center">
            {!isSearchOpen && !searchQuery ? (
              <button
                onClick={() => {
                  setIsSearchOpen(true);
                  setShowSuggestions(true);
                }}
                className="flex items-center gap-2 p-2 sm:px-4 sm:py-1.5 rounded-full bg-black/5 hover:bg-black/10 border border-current/15 text-xs font-medium transition cursor-pointer"
                title={`Search ${SECTION_LABELS[activeSection]}`}
              >
                <Search className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline truncate">
                  Search {SECTION_LABELS[activeSection]}...
                </span>
              </button>
            ) : (
              <div className="w-full relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowSuggestions(true);
                  }}
                  placeholder={`Search ${SECTION_LABELS[activeSection]}...`}
                  className="w-full pl-9 pr-8 py-1.5 rounded-full bg-black/5 border border-current/20 text-xs sm:text-sm placeholder-current/50 focus:outline-none"
                />
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setIsSearchOpen(false);
                    setShowSuggestions(false);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Live Search Suggestions Dropdown */}
            {showSuggestions && searchQuery.trim().length > 0 && (
              <div className="fixed sm:absolute top-14 sm:top-full left-3 right-3 sm:left-0 sm:right-0 mt-1 bg-zinc-900 text-zinc-100 border border-zinc-700 rounded-2xl shadow-2xl overflow-hidden z-50">
                {suggestions.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-zinc-400">
                    No instant match for "{searchQuery}"
                  </div>
                ) : (
                  <div className="max-h-64 overflow-y-auto divide-y divide-zinc-800">
                    {suggestions.slice(0, 8).map((item, idx) => (
                      <button
                        key={item.id || idx}
                        onClick={() => {
                          setShowSuggestions(false);
                          onSelectSuggestion(item);
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-zinc-800 flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate">{item.title}</p>
                          <p className="text-[10px] text-zinc-400 truncate">
                            {item.author} {item.category ? `• ${item.category}` : ''}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Upload Button Beside Search in MyUpload Tab (Icon-only on mobile, Icon+Text on desktop) */}
          {activeSection === 'myupload' && (
            <button
              onClick={onOpenUploadModal}
              style={{
                backgroundColor: shelfTheme.accentBg,
                color: shelfTheme.accentText,
              }}
              className="flex items-center gap-1.5 p-2 sm:px-3.5 sm:py-1.5 rounded-full text-xs font-bold shadow hover:opacity-90 transition cursor-pointer shrink-0"
              title="Upload PDF or EPUB"
            >
              <Upload className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Upload</span>
            </button>
          )}
        </div>

        {/* RIGHT: Collapsible Theme Dropdown (Shows active theme icon; opens Day/Afternoon/Night on click) */}
        <div ref={themeMenuRef} className="relative shrink-0">
          <button
            onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)}
            className="flex items-center gap-1 p-2 rounded-xl bg-black/5 hover:bg-black/10 border border-current/15 transition cursor-pointer"
            title={`Theme: ${activeThemeObj.label}`}
          >
            <ActiveThemeIcon className="w-4 h-4" />
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>

          {isThemeMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-40 bg-zinc-900 text-zinc-100 border border-zinc-700 rounded-2xl shadow-2xl p-1.5 z-50">
              {THEME_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const isSelected = shelfThemeId === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => {
                      setShelfThemeId(opt.id);
                      setIsThemeMenuOpen(false);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500 text-zinc-950'
                        : 'text-zinc-200 hover:bg-zinc-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{opt.label}</span>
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