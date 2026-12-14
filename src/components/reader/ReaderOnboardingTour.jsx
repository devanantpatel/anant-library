import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  X,
  MousePointerClick,
  Sparkles,
  BookOpen,
} from 'lucide-react';

const READER_TOUR_KEY = 'anant_library_reader_tour_done_v2';

const READER_STEPS = [
  {
    id: 'reader_toc',
    getRect: () => ({ top: 6, left: 42, width: 44, height: 42 }),
    badge: 'Reader Quest 1 • Index & Saved Notes',
    title: 'Open Contents, Bookmarks & Highlights',
    instruction:
      'Tap the highlighted Index icon (next to the Back arrow) or press Next to open your Chapters, Bookmarks, and Saved Highlights drawer.',
    requireTargetClick: true,
    onAdvanceAction: ({ setIsTocOpen }) => setIsTocOpen(true),
  },
  {
    id: 'reader_drawer_preview',
    getRect: () => ({
      top: 0,
      left: 0,
      width: Math.min(320, Math.round(window.innerWidth * 0.85)),
      height: window.innerHeight,
    }),
    badge: 'Reader Quest 2 • 3-in-1 Drawer',
    title: 'Jump to Any Chapter, Bookmark, or Highlight',
    instruction:
      'Inside this drawer you can switch between Table of Contents, Bookmarks, and Highlights—tap any saved item to jump straight to that page!',
    requireTargetClick: false,
    ensureState: ({ setIsTocOpen }) => setIsTocOpen(true),
    onAdvanceAction: ({ setIsTocOpen }) => setIsTocOpen(false),
  },
  {
    id: 'reader_bookmark',
    getRect: () => {
      const w = window.innerWidth;
      return { top: 6, left: Math.max(12, w - 164), width: 40, height: 42 };
    },
    badge: 'Reader Quest 3 • Quick Bookmark',
    title: 'Bookmark Current Page',
    instruction:
      'Tap the highlighted Bookmark icon in the top-right bar (or press Next) to bookmark this page.',
    requireTargetClick: true,
    ensureState: ({ setIsTocOpen }) => setIsTocOpen(false),
    onAdvanceAction: ({ handleToggleBookmark }) => handleToggleBookmark?.(),
  },
  {
    id: 'reader_theme',
    getRect: () => {
      const w = window.innerWidth;
      return { top: 6, left: Math.max(12, w - 124), width: 40, height: 42 };
    },
    badge: 'Reader Quest 4 • Day / Night Mode',
    title: 'Switch Day & Night Reading Theme',
    instruction:
      'Tap the Moon/Sun icon in the top-right toolbar (or press Next) to toggle between Day and Night reading modes.',
    requireTargetClick: true,
    ensureState: ({ setIsTocOpen }) => setIsTocOpen(false),
    onAdvanceAction: ({ toggleDayNight }) => toggleDayNight?.(),
  },
  {
    id: 'reader_font',
    getRect: () => {
      const w = window.innerWidth;
      return { top: 6, left: Math.max(12, w - 84), width: 76, height: 42 };
    },
    badge: 'Reader Quest 5 • Font & Page Zoom',
    title: 'Resize Text & Zoom (A- / A+)',
    instruction:
      'Use A- and A+ in the top-right corner anytime to shrink or enlarge the book text and PDF zoom.',
    requireTargetClick: false,
    ensureState: ({ setIsTocOpen }) => setIsTocOpen(false),
  },
  {
    id: 'reader_highlighter',
    getRect: () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      return {
        top: Math.round(h * 0.18),
        left: Math.round(w * 0.14),
        width: Math.round(w * 0.72),
        height: Math.round(h * 0.56),
      };
    },
    badge: 'Reader Quest 6 • Smart Highlighter & Notes',
    title: 'How to Highlight Text & Add Notes',
    instruction:
      'Long-press or drag your cursor across any sentence on the book page to select text—the Highlighter & Note toolbar will automatically pop up with colors, text-color, and eraser!',
    requireTargetClick: false,
    ensureState: ({ setIsTocOpen }) => setIsTocOpen(false),
  },
  {
    id: 'reader_bottom_nav',
    getRect: () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      return {
        top: Math.max(60, h - 54),
        left: 10,
        width: Math.max(200, w - 20),
        height: 48,
      };
    },
    badge: 'Final Quest • Page Navigation',
    title: 'Turn Pages with Prev / Next or Swipe',
    instruction:
      'Use the bottom Prev & Next buttons or swipe left/right across the screen to flip pages. Your exact reading progress is saved automatically!',
    requireTargetClick: false,
    ensureState: ({ setIsTocOpen }) => setIsTocOpen(false),
  },
];

export default function ReaderOnboardingTour({
  controls,
  forceOpen = false,
  onCloseForce,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState(null);

  useEffect(() => {
    try {
      if (!localStorage.getItem(READER_TOUR_KEY)) {
        setIsOpen(true);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (forceOpen) {
      setStepIdx(0);
      setIsOpen(true);
    }
  }, [forceOpen]);

  const finishTour = useCallback(() => {
    setIsOpen(false);
    controls?.setIsTocOpen?.(false);
    try {
      localStorage.setItem(READER_TOUR_KEY, '1');
    } catch {
      // ignore
    }
    onCloseForce?.();
  }, [controls, onCloseForce]);

  const advanceStep = useCallback(() => {
    const current = READER_STEPS[stepIdx];
    current?.onAdvanceAction?.(controls || {});
    if (stepIdx >= READER_STEPS.length - 1) {
      finishTour();
    } else {
      setStepIdx((prev) => prev + 1);
    }
  }, [stepIdx, controls, finishTour]);

  useEffect(() => {
    if (!isOpen) return;
    const step = READER_STEPS[stepIdx];
    step?.ensureState?.(controls || {});

    const measure = () => {
      setRect(step.getRect());
    };

    measure();
    window.addEventListener('resize', measure);

    // Allow clicking directly inside the highlighted target box to execute & advance
    const handlePointerClick = (e) => {
      if (!step.requireTargetClick) return;
      const r = step.getRect();
      const x = e.clientX;
      const y = e.clientY;
      if (x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height) {
        setTimeout(() => {
          advanceStep();
        }, 160);
      }
    };

    document.addEventListener('click', handlePointerClick, true);
    return () => {
      window.removeEventListener('resize', measure);
      document.removeEventListener('click', handlePointerClick, true);
    };
  }, [isOpen, stepIdx, controls, advanceStep]);

  if (!isOpen || !rect) return null;

  const step = READER_STEPS[stepIdx];
  const isLast = stepIdx === READER_STEPS.length - 1;

  const getTooltipStyle = () => {
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const cardW = Math.min(340, vw - 24);

    if (step.id === 'reader_drawer_preview') {
      const rightSpace = vw - rect.width;
      if (rightSpace > 260) {
        return {
          top: '84px',
          left: `${rect.width + 16}px`,
          width: `${Math.min(330, rightSpace - 28)}px`,
        };
      }
      return {
        bottom: '20px',
        left: `${Math.max(12, vw / 2 - cardW / 2)}px`,
        width: `${cardW}px`,
      };
    }

    let left = rect.left + rect.width / 2 - cardW / 2;
    left = Math.max(12, Math.min(vw - cardW - 12, left));

    if (step.id === 'reader_highlighter') {
      return {
        bottom: '68px',
        left: `${Math.max(12, vw / 2 - cardW / 2)}px`,
        width: `${cardW}px`,
      };
    }

    if (rect.top < vh / 2) {
      return {
        top: `${rect.top + rect.height + 14}px`,
        left: `${left}px`,
        width: `${cardW}px`,
      };
    }

    return {
      bottom: `${vh - rect.top + 14}px`,
      left: `${left}px`,
      width: `${cardW}px`,
    };
  };

  return (
    <div className="fixed inset-0 z-[70] pointer-events-none">
      {/* Spotlight Ring */}
      <div
        style={{
          top: `${rect.top}px`,
          left: `${rect.left}px`,
          width: `${rect.width}px`,
          height: `${rect.height}px`,
          boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.72)',
        }}
        className="fixed rounded-2xl border-2 border-amber-400 transition-all duration-200 pointer-events-none"
      >
        <span className="absolute -top-2 -right-2 flex h-5 w-5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-85" />
          <span className="relative inline-flex rounded-full h-5 w-5 bg-amber-500 text-zinc-950 items-center justify-center shadow">
            <MousePointerClick className="w-3 h-3" />
          </span>
        </span>
      </div>

      {/* Interactive Guide Card */}
      <div
        style={getTooltipStyle()}
        className="fixed rounded-3xl bg-zinc-900 text-zinc-100 border-2 border-amber-500/60 shadow-2xl p-4 sm:p-5 space-y-3 pointer-events-auto"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> {step.badge}
          </span>

          <button
            type="button"
            onClick={finishTour}
            className="px-2.5 py-1 rounded-full text-[11px] font-bold text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center gap-1 cursor-pointer"
          >
            <span>Skip</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-1">
          <h4 className="font-bold text-sm sm:text-base text-white flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{step.title}</span>
          </h4>
          <p className="text-xs text-zinc-300 leading-relaxed">{step.instruction}</p>
        </div>

        {step.requireTargetClick && (
          <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
            <MousePointerClick className="w-3.5 h-3.5 text-amber-400 animate-bounce shrink-0" />
            <span>Tap the highlighted icon or press Next</span>
          </div>
        )}

        <div className="pt-2 border-t border-zinc-800 flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono font-bold text-zinc-400">
            {stepIdx + 1} / {READER_STEPS.length}
          </span>

          <div className="flex items-center gap-1.5">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-zinc-800 hover:bg-zinc-700 flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Back
              </button>
            )}

            <button
              type="button"
              onClick={advanceStep}
              className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1 shadow cursor-pointer"
            >
              <span>{isLast ? 'Start Reading' : 'Next'}</span>
              {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}