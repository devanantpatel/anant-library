import React, { useState, useEffect } from 'react';
import { BookOpen, Sparkles } from 'lucide-react';

export default function ShelfLoadingState({
  title = 'Loading Bookshelf...',
  subtitle = 'Fetching books from the cloud. Please wait a moment...',
  shelfTheme,
}) {
  const [percent, setPercent] = useState(12);

  useEffect(() => {
    setPercent(12);
    const timer = setInterval(() => {
      setPercent((prev) => {
        if (prev >= 92) return 92;
        const step = prev < 45 ? 9 : prev < 75 ? 5 : 2;
        return Math.min(92, prev + step);
      });
    }, 260);
    return () => clearInterval(timer);
  }, [title]);

  const stageMessage =
    percent < 35
      ? 'Connecting to library servers...'
      : percent < 70
        ? 'Fetching book covers & metadata...'
        : 'Arranging books onto your wooden shelves...';

  return (
    <div className="h-full w-full flex items-center justify-center p-4 sm:p-8">
      <div
        style={{
          backgroundColor: shelfTheme?.headerBg || '#ffffff',
          color: shelfTheme?.headerText || '#18181b',
          borderColor: shelfTheme?.headerBorder || 'rgba(120, 53, 15, 0.2)',
        }}
        className="w-full max-w-md rounded-3xl border shadow-xl p-6 sm:p-8 text-center space-y-5"
      >
        {/* Animated Book Icon */}
        <div className="relative w-16 h-16 mx-auto rounded-2xl bg-amber-700/15 text-amber-700 flex items-center justify-center">
          <BookOpen className="w-8 h-8 animate-pulse" />
          <span className="absolute -top-1.5 -right-1.5 px-2 py-0.5 rounded-full bg-amber-700 text-white text-[10px] font-mono font-bold shadow">
            {percent}%
          </span>
        </div>

        {/* Title & Helpful Wait Message */}
        <div className="space-y-1.5">
          <h3 className="font-bold text-base sm:text-lg">{title}</h3>
          <p className="text-xs sm:text-sm opacity-75 leading-relaxed">{subtitle}</p>
        </div>

        {/* Smooth Percentage Progress Bar */}
        <div className="space-y-2">
          <div className="w-full h-2.5 rounded-full bg-black/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-600 via-orange-500 to-amber-700 transition-all duration-300 ease-out"
              style={{ width: `${percent}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] font-medium opacity-75">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-600 shrink-0" />
              <span>{stageMessage}</span>
            </span>
            <span className="font-mono font-bold">{percent}%</span>
          </div>
        </div>

        <p className="text-[11px] opacity-60 pt-1">
          Please stay on this page — your shelves will appear automatically.
        </p>
      </div>
    </div>
  );
}