import React, { useState } from 'react';
import { X, List, Bookmark, StickyNote, Trash2, ArrowUpRight } from 'lucide-react';

export default function TocDrawer({
  isOpen,
  onClose,
  tocItems = [],
  bookmarks = [],
  highlights = [],
  onSelectToc,
  onSelectBookmark,
  onSelectHighlight,
  onDeleteBookmark,
  onDeleteHighlight,
  theme,
}) {
  const [tab, setTab] = useState('toc');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex">
      <div
        style={{ backgroundColor: theme.uiBg, color: theme.text, borderColor: theme.border }}
        className="w-80 max-w-[85vw] h-full border-r flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div
          style={{ borderColor: theme.border }}
          className="p-4 border-b flex items-center justify-between"
        >
          <span className="font-bold text-sm">Chapters, Bookmarks &amp; Notes</span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div
          style={{ borderColor: theme.border }}
          className="grid grid-cols-3 border-b text-xs font-semibold"
        >
          <button
            onClick={() => setTab('toc')}
            className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition cursor-pointer ${
              tab === 'toc' ? 'border-amber-500 text-amber-500' : 'border-transparent opacity-70'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Chapters
          </button>
          <button
            onClick={() => setTab('bookmarks')}
            className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition cursor-pointer ${
              tab === 'bookmarks'
                ? 'border-amber-500 text-amber-500'
                : 'border-transparent opacity-70'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            Marks ({bookmarks.length})
          </button>
          <button
            onClick={() => setTab('notes')}
            className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition cursor-pointer ${
              tab === 'notes'
                ? 'border-amber-500 text-amber-500'
                : 'border-transparent opacity-70'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            Notes ({highlights.length})
          </button>
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {tab === 'toc' && (
            <>
              {tocItems.length === 0 ? (
                <p className="text-xs opacity-60 text-center py-8">
                  No chapters found in this file.
                </p>
              ) : (
                tocItems.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      onSelectToc(item.href);
                      onClose();
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl text-xs hover:bg-black/10 transition line-clamp-2 cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))
              )}
            </>
          )}

          {tab === 'bookmarks' && (
            <>
              {bookmarks.length === 0 ? (
                <p className="text-xs opacity-60 text-center py-8">
                  No bookmarks saved yet.
                </p>
              ) : (
                bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    style={{ borderColor: theme.border }}
                    className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                  >
                    <button
                      onClick={() => {
                        onSelectBookmark(bm.location);
                        onClose();
                      }}
                      className="text-left text-xs font-medium flex-1 truncate cursor-pointer"
                    >
                      {bm.label}
                    </button>
                    <button
                      onClick={() => onDeleteBookmark(bm.id)}
                      className="p-1 text-rose-400 hover:bg-rose-500/10 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'notes' && (
            <>
              {highlights.length === 0 ? (
                <p className="text-xs opacity-60 text-center py-8">
                  Select any text while reading to highlight, color, or save notes.
                </p>
              ) : (
                highlights.map((hl) => (
                  <div
                    key={hl.id}
                    style={{ borderColor: theme.border }}
                    className="p-3 rounded-xl border space-y-1.5 text-xs hover:bg-black/5 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() => {
                          if (hl.location) {
                            onSelectHighlight(hl.location);
                            onClose();
                          }
                        }}
                        className="flex items-center gap-1 text-[10px] font-bold text-amber-500 hover:underline cursor-pointer"
                      >
                        <span>
                          {typeof hl.location === 'number' ? `Page ${hl.location}` : 'Jump to spot'}
                        </span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>

                      <button
                        onClick={() => onDeleteHighlight(hl.id)}
                        className="text-rose-400 hover:opacity-80 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p
                      onClick={() => {
                        if (hl.location) {
                          onSelectHighlight(hl.location);
                          onClose();
                        }
                      }}
                      style={{ borderColor: hl.color }}
                      className="italic border-l-3 pl-2 line-clamp-4 cursor-pointer"
                    >
                      "{hl.text}"
                    </p>

                    {hl.note && (
                      <p className="text-[11px] opacity-85 bg-black/10 px-2 py-1 rounded-lg">
                        {hl.note}
                      </p>
                    )}
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>

      <div className="flex-1" onClick={onClose} />
    </div>
  );
}