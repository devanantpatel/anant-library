import React from 'react';
import { X, Library, FolderHeart, Globe, BookMarked } from 'lucide-react';

export default function SideMenuDrawer({
  isOpen,
  onClose,
  activeSection,
  onSelectSection,
  myUploadCount = 0,
  shelfTheme,
}) {
  if (!isOpen) return null;

  const MENU_ITEMS = [
    {
      id: 'anant',
      label: 'AnantLibrary',
      sub: 'Curated Classics & Philosophy',
      icon: Library,
    },
    {
      id: 'myupload',
      label: 'MyUpload',
      sub: `Offline Books & Favorites (${myUploadCount})`,
      icon: FolderHeart,
    },
    {
      id: 'otherlibraries',
      label: 'Other Libraries',
      sub: 'Gutenberg, Open Library & Archive',
      icon: Globe,
    },
  ];

  return (
    <div className="fixed inset-0 h-[100dvh] w-screen z-50 bg-black/60 backdrop-blur-xs flex overflow-hidden overscroll-none">
      {/* Slide-in Drawer Panel */}
      <aside
        style={{
          backgroundColor: shelfTheme.headerBg,
          color: shelfTheme.headerText,
          borderColor: shelfTheme.headerBorder,
        }}
        className="w-72 max-w-[82vw] h-full border-r shadow-2xl flex flex-col justify-between overflow-hidden"
      >
        <div className="min-h-0 flex-1 flex flex-col">
          {/* Brand Header */}
          <div
            style={{ borderColor: shelfTheme.headerBorder }}
            className="px-4 py-3.5 border-b flex items-center justify-between shrink-0"
          >
            <div className="flex items-center gap-2">
              <div
                style={{
                  backgroundColor: shelfTheme.accentBg,
                  color: shelfTheme.accentText,
                }}
                className="p-2 rounded-xl"
              >
                <BookMarked className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-serif-display font-bold text-base leading-none">
                  AnantLibrary
                </h2>
                <span className="text-[10px] opacity-70">Universal Reader</span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-black/10 transition cursor-pointer"
              title="Close Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3 Main Navigation Sections */}
          <nav className="p-3 space-y-1.5 overflow-y-auto flex-1">
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectSection(item.id);
                    onClose();
                  }}
                  style={
                    isActive
                      ? {
                          backgroundColor: shelfTheme.accentBg,
                          color: shelfTheme.accentText,
                        }
                      : {}
                  }
                  className={`w-full px-3.5 py-2.5 rounded-2xl text-left flex items-center gap-3 transition cursor-pointer ${
                    isActive ? 'shadow-md' : 'hover:bg-black/10 opacity-85 hover:opacity-100'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold truncate">{item.label}</p>
                    <p className="text-[10px] opacity-75 truncate">{item.sub}</p>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Drawer Footer */}
        <div
          style={{ borderColor: shelfTheme.headerBorder }}
          className="px-4 py-2.5 border-t text-[11px] opacity-70 shrink-0"
        >
          100% Offline IndexedDB Storage
        </div>
      </aside>

      {/* Backdrop Click to Close */}
      <div className="flex-1 h-full" onClick={onClose} />
    </div>
  );
}