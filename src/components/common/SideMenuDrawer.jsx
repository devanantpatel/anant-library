import React from 'react';
import { X, BookOpen, UploadCloud, Globe, ExternalLink } from 'lucide-react';

export default function SideMenuDrawer({
  isOpen,
  onClose,
  activeSection,
  onSelectSection,
  myUploadCount,
  shelfTheme,
}) {
  if (!isOpen) return null;

  const menuItems = [
    {
      id: 'anant',
      label: 'AnantLibrary',
      subtitle: 'Curated Categorized Shelves',
      icon: BookOpen,
    },
    {
      id: 'myupload',
      label: 'MyUpload',
      subtitle: `Personal & Saved Shelf (${myUploadCount})`,
      icon: UploadCloud,
    },
    {
      id: 'otherlibraries',
      label: 'Other Libraries',
      subtitle: 'Gutenberg, Open Library & Archive',
      icon: Globe,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex">
      <div
        style={{
          backgroundColor: shelfTheme.headerBg,
          color: shelfTheme.headerText,
          borderColor: shelfTheme.headerBorder,
        }}
        className="w-72 max-w-[82vw] h-full border-r flex flex-col justify-between shadow-2xl"
      >
        <div>
          {/* Drawer Header */}
          <div
            style={{ borderColor: shelfTheme.headerBorder }}
            className="p-4 border-b flex items-center justify-between"
          >
            <div>
              <h2 className="font-serif-display text-xl font-bold">AnantLibrary</h2>
              <p className="text-[11px] opacity-70">Universal Offline Bookshelf</p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-black/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Section Navigation */}
          <nav className="p-3 space-y-2">
            {menuItems.map((item) => {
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
                      ? { backgroundColor: shelfTheme.accentBg, color: shelfTheme.accentText }
                      : {}
                  }
                  className={`w-full p-3 rounded-2xl flex items-center gap-3 text-left transition cursor-pointer ${
                    isActive ? 'shadow-md font-bold' : 'hover:bg-black/10 opacity-90'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <div>
                    <div className="text-sm leading-tight">{item.label}</div>
                    <div className="text-[10px] opacity-75 mt-0.5">{item.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Clickable Developer Attribution Footer */}
        <div
          style={{ borderColor: shelfTheme.headerBorder }}
          className="p-4 border-t text-center text-[11px] opacity-80"
        >
          Designed &amp; Developed by{' '}
          <a
            href="https://github.com/devanantpatel"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold underline"
          >
            AnantPatel
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      <div className="flex-1" onClick={onClose} />
    </div>
  );
}