import React, { useState } from 'react';
import {
  ChevronUp,
  ChevronDown,
  Camera,
  Sparkles,
  Bookmark,
  Volume2,
  Palette,
  Zap,
} from 'lucide-react';

export default function QuickToolDock({
  recentTools = [],
  onCycleTheme,
  onToggleAmbient,
  onAddBookmark,
  onCaptureFullPage,
  onOpenQuoteStudio,
  onToggleBionic,
  isAmbientPlaying,
  bionicEnabled,
  bookFormat,
  theme,
}) {
  const [isExpanded, setIsExpanded] = useState(true);

  const TOOL_CONFIG = {
    theme: {
      label: 'Theme',
      icon: Palette,
      onClick: onCycleTheme,
      active: false,
    },
    screenshot: {
      label: 'Full Page',
      icon: Camera,
      onClick: onCaptureFullPage,
      active: false,
      hidden: bookFormat !== 'pdf',
    },
    insta: {
      label: 'Insta Card',
      icon: Sparkles,
      onClick: () => onOpenQuoteStudio(''),
      active: false,
    },
    bookmark: {
      label: 'Mark Page',
      icon: Bookmark,
      onClick: onAddBookmark,
      active: false,
    },
    ambient: {
      label: 'Rain Audio',
      icon: Volume2,
      onClick: onToggleAmbient,
      active: isAmbientPlaying,
    },
    bionic: {
      label: 'Bionic',
      icon: Zap,
      onClick: onToggleBionic,
      active: bionicEnabled,
      hidden: bookFormat !== 'epub',
    },
  };

  // Default + recently used tools (max 4 quick tools)
  const displayKeys = [...new Set([...recentTools, 'theme', 'screenshot', 'insta', 'bookmark'])]
    .filter((k) => TOOL_CONFIG[k] && !TOOL_CONFIG[k].hidden)
    .slice(0, 4);

  return (
    <div className="fixed bottom-14 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center">
      {isExpanded && (
        <div
          style={{ backgroundColor: theme.uiBg, color: theme.text, borderColor: theme.border }}
          className="mb-1 px-2.5 py-1.5 rounded-2xl border shadow-xl backdrop-blur-md flex items-center gap-1.5"
        >
          {displayKeys.map((key) => {
            const tool = TOOL_CONFIG[key];
            const Icon = tool.icon;
            return (
              <button
                key={key}
                onClick={tool.onClick}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                  tool.active
                    ? 'bg-amber-500 text-stone-950'
                    : 'hover:bg-black/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{tool.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Fold / Unfold Handle */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        style={{ backgroundColor: theme.uiBg, color: theme.text, borderColor: theme.border }}
        className="px-3 py-0.5 rounded-full border text-[10px] font-bold flex items-center gap-1 shadow cursor-pointer opacity-80 hover:opacity-100"
        title={isExpanded ? 'Fold Quick Bar' : 'Open Quick Tools'}
      >
        {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
        <span>Quick Tools</span>
      </button>
    </div>
  );
}