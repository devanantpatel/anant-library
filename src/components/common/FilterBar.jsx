import React, { useMemo } from 'react';
import { SlidersHorizontal, RotateCcw, User, Globe2, Tag, Layers } from 'lucide-react';
import { DEFAULT_BOOK_CATEGORIES } from '../../config/bookCategories';

const LANGUAGES = [
  { id: 'all', label: 'All Languages' },
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'Hindi' },
  { id: 'sa', label: 'Sanskrit' },
  { id: 'fr', label: 'French' },
  { id: 'es', label: 'Spanish' },
];

const GENRES = [
  { id: 'all', label: 'All Genres' },
  { id: 'Fiction', label: 'Fiction' },
  { id: 'Philosophy', label: 'Philosophy' },
  { id: 'History', label: 'History' },
  { id: 'Science', label: 'Science' },
  { id: 'Literature', label: 'Literature & Novels' },
  { id: 'Self-Help', label: 'Self-Help & Mindset' },
  { id: 'Poetry', label: 'Poetry, Shayari & Gazal' },
];

export default function FilterBar({
  isOpen,
  onToggle,
  selectedLanguage,
  setSelectedLanguage,
  selectedGenre,
  setSelectedGenre,
  selectedCategory,
  setSelectedCategory,
  authorFilter,
  setAuthorFilter,
  availableCategories = [],
  shelfTheme,
}) {
  // Top bar pills: All Categories + every active shelf/custom category
  const quickCategoryPills = useMemo(() => {
    const activeCats = Array.from(
      new Set(availableCategories.map((c) => String(c || '').trim()).filter(Boolean))
    ).sort((a, b) => {
      if (a.toLowerCase() === 'other') return 1;
      if (b.toLowerCase() === 'other') return -1;
      return a.localeCompare(b);
    });

    return [{ id: 'all', label: 'All Categories' }, ...activeCats.map((c) => ({ id: c, label: c }))];
  }, [availableCategories]);

  // Dropdown options: merged active categories + full predefined list
  const dropdownCategories = useMemo(() => {
    const merged = new Set([...availableCategories, ...DEFAULT_BOOK_CATEGORIES]);
    return Array.from(merged).filter(Boolean);
  }, [availableCategories]);

  const activeCount = [
    selectedLanguage !== 'all',
    selectedGenre !== 'all',
    selectedCategory !== 'all',
    authorFilter.trim() !== '',
  ].filter(Boolean).length;

  const handleReset = () => {
    setSelectedLanguage('all');
    setSelectedGenre('all');
    setSelectedCategory('all');
    setAuthorFilter('');
  };

  return (
    <div
      style={{
        backgroundColor: shelfTheme.headerBg,
        color: shelfTheme.headerText,
        borderColor: shelfTheme.headerBorder,
      }}
      className="border-b transition-colors duration-300"
    >
      <div className="max-w-6xl mx-auto px-3 sm:px-5 py-1.5 flex items-center justify-between gap-2">
        {/* Dynamic Category Pills (Includes Custom Categories & Other) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {quickCategoryPills.map((cat) => {
            const isSelected =
              selectedCategory.toLowerCase() === cat.id.toLowerCase();
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                style={
                  isSelected
                    ? { backgroundColor: shelfTheme.accentBg, color: shelfTheme.accentText }
                    : {}
                }
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  isSelected ? 'shadow-xs' : 'bg-black/5 hover:bg-black/10 opacity-85'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Filter Toggle & Reset */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeCount > 0 && (
            <button
              onClick={handleReset}
              className="p-1.5 rounded-full bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 transition cursor-pointer"
              title="Reset Filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={onToggle}
            style={
              isOpen || activeCount > 0
                ? { backgroundColor: shelfTheme.accentBg, color: shelfTheme.accentText }
                : {}
            }
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border border-current/15 transition cursor-pointer ${
              isOpen || activeCount > 0 ? 'shadow-xs' : 'bg-black/5 hover:bg-black/10'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Filters</span>
            {activeCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-white/25 text-[10px]">
                {activeCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Expandable Advanced Filter Tray */}
      {isOpen && (
        <div
          style={{ borderColor: shelfTheme.headerBorder }}
          className="max-w-6xl mx-auto px-3 sm:px-5 py-3 border-t grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs"
        >
          {/* Language Filter */}
          <div className="flex items-center gap-2 bg-black/5 px-3 py-1.5 rounded-xl border border-current/10">
            <Globe2 className="w-3.5 h-3.5 opacity-70 shrink-0" />
            <select
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="w-full bg-transparent focus:outline-none font-medium cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.id} value={l.id} className="bg-zinc-900 text-zinc-100">
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          {/* Genre Filter */}
          <div className="flex items-center gap-2 bg-black/5 px-3 py-1.5 rounded-xl border border-current/10">
            <Tag className="w-3.5 h-3.5 opacity-70 shrink-0" />
            <select
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              className="w-full bg-transparent focus:outline-none font-medium cursor-pointer"
            >
              {GENRES.map((g) => (
                <option key={g.id} value={g.id} className="bg-zinc-900 text-zinc-100">
                  {g.label}
                </option>
              ))}
            </select>
          </div>

          {/* Category / Shelf Filter */}
          <div className="flex items-center gap-2 bg-black/5 px-3 py-1.5 rounded-xl border border-current/10">
            <Layers className="w-3.5 h-3.5 opacity-70 shrink-0" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full bg-transparent focus:outline-none font-medium cursor-pointer"
            >
              <option value="all" className="bg-zinc-900 text-zinc-100">
                All Shelves / Categories
              </option>
              {dropdownCategories.map((cat) => (
                <option key={cat} value={cat} className="bg-zinc-900 text-zinc-100">
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Author Filter */}
          <div className="flex items-center gap-2 bg-black/5 px-3 py-1.5 rounded-xl border border-current/10">
            <User className="w-3.5 h-3.5 opacity-70 shrink-0" />
            <input
              type="text"
              value={authorFilter}
              onChange={(e) => setAuthorFilter(e.target.value)}
              placeholder="Filter by Author name..."
              className="w-full bg-transparent focus:outline-none placeholder-current/50"
            />
          </div>
        </div>
      )}
    </div>
  );
}