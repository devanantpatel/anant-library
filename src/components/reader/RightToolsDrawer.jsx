import React from 'react';
import {
  X,
  Palette,
  Zap,
  Volume2,
  VolumeX,
  Camera,
  Sparkles,
  Bookmark,
  Minus,
  Plus,
} from 'lucide-react';
import ThemeSelector from '../features/ThemeSelector';

export default function RightToolsDrawer({
  isOpen,
  onClose,
  themeId,
  onSelectTheme,
  fontSize,
  setFontSize,
  bionicEnabled,
  onToggleBionic,
  isAmbientPlaying,
  onToggleAmbient,
  onAddBookmark,
  onCaptureFullPage,
  onOpenQuoteStudio,
  selectedText,
  bookFormat,
  theme,
  onRecordRecentTool,
}) {
  if (!isOpen) return null;

  const triggerTool = (toolId, action) => {
    onRecordRecentTool(toolId);
    action();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end">
      <div
        style={{ backgroundColor: theme.uiBg, color: theme.text, borderColor: theme.border }}
        className="w-80 max-w-[85vw] h-full border-l flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div
          style={{ borderColor: theme.border }}
          className="p-4 border-b flex items-center justify-between"
        >
          <span className="font-bold text-sm flex items-center gap-2">
            <Palette className="w-4 h-4 text-amber-500" />
            Reading & Creative Tools
          </span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tools Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* 1. Eye Care & Reading Themes */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider opacity-70">
              Reading Ambience & Themes
            </label>
            <ThemeSelector
              currentThemeId={themeId}
              onSelectTheme={(id) => triggerTool('theme', () => onSelectTheme(id))}
            />
          </div>

          {/* 2. Text / Zoom Size */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider opacity-70">
              Page Zoom / Font Size
            </label>
            <div className="flex items-center justify-between bg-black/10 px-3 py-2 rounded-xl">
              <button
                onClick={() => triggerTool('zoom', () => setFontSize((s) => Math.max(75, s - 10)))}
                className="p-1.5 hover:bg-black/10 rounded-lg cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-sm font-bold">{fontSize}%</span>
              <button
                onClick={() => triggerTool('zoom', () => setFontSize((s) => Math.min(160, s + 10)))}
                className="p-1.5 hover:bg-black/10 rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3. Quick Action Tools Grid */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider opacity-70">
              Interactive & Share Tools
            </label>

            <div className="grid grid-cols-1 gap-2.5">
              {/* Full Page Screenshot + Share */}
              {bookFormat === 'pdf' && (
                <button
                  onClick={() => {
                    onClose();
                    triggerTool('screenshot', onCaptureFullPage);
                  }}
                  className="w-full p-3 rounded-xl bg-amber-500 text-stone-950 font-bold text-xs flex items-center gap-2.5 hover:bg-amber-400 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Full Page Screenshot & Share
                </button>
              )}

              {/* Instagram Quote Studio */}
              <button
                onClick={() => {
                  onClose();
                  triggerTool('insta', () => onOpenQuoteStudio(selectedText || ''));
                }}
                className="w-full p-3 rounded-xl bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/40 text-xs font-bold flex items-center gap-2.5 hover:bg-amber-500/30 transition cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-500" />
                Instagram Quote Studio
              </button>

              {/* Bookmark Page */}
              <button
                onClick={() => {
                  onClose();
                  triggerTool('bookmark', onAddBookmark);
                }}
                className="w-full p-3 rounded-xl bg-black/10 hover:bg-black/20 text-xs font-semibold flex items-center gap-2.5 transition cursor-pointer"
              >
                <Bookmark className="w-4 h-4 text-amber-500" />
                Bookmark Current Page
              </button>

              {/* Ambient Rain Sound */}
              <button
                onClick={() => triggerTool('ambient', onToggleAmbient)}
                className={`w-full p-3 rounded-xl text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                  isAmbientPlaying ? 'bg-emerald-500/20 border border-emerald-500/40' : 'bg-black/10'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {isAmbientPlaying ? (
                    <Volume2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                  Ambient Rain Focus Audio
                </span>
                <span className="text-[10px] font-bold uppercase">
                  {isAmbientPlaying ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Bionic Reading (for EPUB) */}
              {bookFormat === 'epub' && (
                <button
                  onClick={() => triggerTool('bionic', onToggleBionic)}
                  className={`w-full p-3 rounded-xl text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                    bionicEnabled ? 'bg-amber-500/20 border border-amber-500/40' : 'bg-black/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Zap className="w-4 h-4 text-amber-500" />
                    Bionic Speed Reading
                  </span>
                  <span className="text-[10px] font-bold uppercase">
                    {bionicEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}