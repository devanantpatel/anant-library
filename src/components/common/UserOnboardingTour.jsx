import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  X,
  MousePointerClick,
  Sparkles,
  Download,
} from 'lucide-react';

const TOUR_STORAGE_KEY = 'anant_library_tour_done_v1';

const GAME_STEPS = [
  {
    id: 'step_menu',
    selector: '[data-tour="menu-btn"]',
    badge: 'Quest 1 • Navigation',
    title: 'Tap the Menu Button (☰)',
    instruction:
      'Click the highlighted Menu button in the top-left corner to open your library sections.',
    requireTargetClick: true,
    onAdvanceAction: ({ setIsMenuOpen }) => setIsMenuOpen(true),
  },
  {
    id: 'step_community',
    selector: '[data-tour="nav-community"]',
    badge: 'Quest 2 • Community Uploads',
    title: 'Explore Community Uploads',
    instruction:
      'Click "Community Uploads" to see books shared by readers across AnantLibrary.',
    requireTargetClick: true,
    ensureState: ({ setIsMenuOpen }) => setIsMenuOpen(true),
    onAdvanceAction: ({ setActiveSection, setIsMenuOpen }) => {
      setActiveSection('community');
      setIsMenuOpen(true);
    },
  },
  {
    id: 'step_mybooks',
    selector: '[data-tour="nav-mybooks"]',
    badge: 'Quest 3 • Offline Shelf',
    title: 'Open "My Books"',
    instruction:
      'Click "My Books" to view your Currently Reading shelf, Favorites, and offline PDFs/EPUBs.',
    requireTargetClick: true,
    ensureState: ({ setIsMenuOpen }) => setIsMenuOpen(true),
    // Keep sidebar OPEN so Quest 4 immediately spotlights "Other Libraries"
    onAdvanceAction: ({ setActiveSection, setIsMenuOpen }) => {
      setActiveSection('myupload');
      setIsMenuOpen(true);
    },
  },
  {
    id: 'step_other',
    selector: '[data-tour="nav-other"]',
    badge: 'Quest 4 • Global Libraries',
    title: 'Open "Other Libraries"',
    instruction:
      'Click "Other Libraries" to search and read millions of free books from Project Gutenberg, Open Library & Internet Archive!',
    requireTargetClick: true,
    ensureState: ({ setIsMenuOpen }) => setIsMenuOpen(true),
    onAdvanceAction: ({ setActiveSection, setIsMenuOpen }) => {
      setActiveSection('otherlibraries');
      setIsMenuOpen(false);
    },
  },
  {
    id: 'step_search',
    selector: '[data-tour="search-bar"]',
    badge: 'Quest 5 • Instant Search',
    title: 'Search Any Book or Author',
    instruction:
      'Type any book title, author, or topic here to filter shelves in real time.',
    requireTargetClick: false,
    ensureState: ({ setIsMenuOpen }) => setIsMenuOpen(false),
  },
  {
    id: 'step_theme',
    selector: '[data-tour="theme-btn"]',
    badge: 'Quest 6 • Shelf Themes',
    title: 'Switch Reading & Shelf Themes',
    instruction:
      'Click the Theme button to switch between Day, Night, Sepia, and Classic Wood shelves.',
    requireTargetClick: true,
    ensureState: ({ setIsMenuOpen }) => setIsMenuOpen(false),
  },
  {
    id: 'step_profile',
    selector: '[data-tour="profile-btn"]',
    badge: 'Final Quest • Publish & Sync',
    title: 'Your Account & Publisher Studio',
    instruction:
      'Sign in here to link your Google Drive, upload your own books, or manage your profile!',
    requireTargetClick: false,
    ensureState: ({ setIsMenuOpen, setActiveSection }) => {
      setIsMenuOpen(false);
      setActiveSection('anant');
    },
  },
];

export default function UserOnboardingTour({
  forceOpen = false,
  onCloseForce,
  onTourStateChange,
  controls,
  pwa,
  shelfTheme,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState(null);

  useEffect(() => {
    try {
      const done = localStorage.getItem(TOUR_STORAGE_KEY);
      if (!done) {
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

  useEffect(() => {
    onTourStateChange?.(isOpen);
  }, [isOpen, onTourStateChange]);

  const finishTour = useCallback(() => {
    setIsOpen(false);
    setTargetRect(null);
    controls?.setIsMenuOpen?.(false);
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    onCloseForce?.();
  }, [controls, onCloseForce]);

  const advanceStep = useCallback(() => {
    const current = GAME_STEPS[stepIdx];
    current?.onAdvanceAction?.(controls || {});
    if (stepIdx >= GAME_STEPS.length - 1) {
      finishTour();
    } else {
      setStepIdx((prev) => prev + 1);
    }
  }, [stepIdx, controls, finishTour]);

  useEffect(() => {
    if (!isOpen) return;
    const step = GAME_STEPS[stepIdx];
    step?.ensureState?.(controls || {});

    const updateRect = () => {
      const el = document.querySelector(step.selector);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          setTargetRect({
            top: r.top,
            left: r.left,
            width: r.width,
            height: r.height,
          });
        }
      } else {
        setTargetRect(null);
      }
    };

    const timer = setTimeout(updateRect, 80);
    const interval = setInterval(updateRect, 250);
    window.addEventListener('resize', updateRect);

    const handleDocumentClick = (e) => {
      const el = document.querySelector(step.selector);
      if (el && (el === e.target || el.contains(e.target))) {
        setTimeout(() => {
          advanceStep();
        }, 180);
      }
    };

    if (step.requireTargetClick) {
      document.addEventListener('click', handleDocumentClick, true);
    }

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener('resize', updateRect);
      document.removeEventListener('click', handleDocumentClick, true);
    };
  }, [isOpen, stepIdx, controls, advanceStep]);

  if (!isOpen) return null;

  const step = GAME_STEPS[stepIdx];
  const isLast = stepIdx === GAME_STEPS.length - 1;
  const pad = 6;

  const getTooltipStyle = () => {
    if (!targetRect) {
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };
    }

    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const cardWidth = Math.min(340, viewportW - 24);

    let left = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    left = Math.max(12, Math.min(viewportW - cardWidth - 12, left));

    const spaceBelow = viewportH - (targetRect.top + targetRect.height);
    if (spaceBelow > 240) {
      return {
        top: `${targetRect.top + targetRect.height + 16}px`,
        left: `${left}px`,
        width: `${cardWidth}px`,
      };
    }

    return {
      bottom: `${viewportH - targetRect.top + 16}px`,
      left: `${left}px`,
      width: `${cardWidth}px`,
    };
  };

  return (
    <div className="fixed inset-0 z-50 pointer-events-none">
      {targetRect ? (
        <div
          style={{
            top: `${Math.max(0, targetRect.top - pad)}px`,
            left: `${Math.max(0, targetRect.left - pad)}px`,
            width: `${targetRect.width + pad * 2}px`,
            height: `${targetRect.height + pad * 2}px`,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.68)',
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
      ) : (
        <div className="fixed inset-0 bg-black/65 pointer-events-none" />
      )}

      <div
        style={{
          ...getTooltipStyle(),
          backgroundColor: shelfTheme?.headerBg || '#ffffff',
          color: shelfTheme?.headerText || '#18181b',
          borderColor: shelfTheme?.headerBorder || 'rgba(180, 83, 9, 0.35)',
        }}
        className="fixed rounded-3xl border-2 shadow-2xl p-4 sm:p-5 space-y-3 pointer-events-auto transition-all duration-200"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-600/20 text-amber-800 flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> {step.badge}
          </span>

          <button
            type="button"
            onClick={finishTour}
            className="px-2.5 py-1 rounded-full text-[11px] font-bold opacity-75 hover:opacity-100 hover:bg-black/10 flex items-center gap-1 cursor-pointer"
          >
            <span>Skip</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-1">
          <h4 className="font-bold text-sm sm:text-base leading-snug">{step.title}</h4>
          <p className="text-xs opacity-80 leading-relaxed">{step.instruction}</p>
        </div>

        {step.requireTargetClick && (
          <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
            <MousePointerClick className="w-3.5 h-3.5 text-amber-700 animate-bounce shrink-0" />
            <span>Tap the highlighted button or press Next</span>
          </div>
        )}

        {isLast && pwa?.canInstallNative && (
          <button
            type="button"
            onClick={async () => {
              await pwa.promptInstall();
              finishTour();
            }}
            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Install AnantLibrary App
          </button>
        )}

        <div className="pt-2 border-t border-black/10 flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono font-bold opacity-65">
            {stepIdx + 1} / {GAME_STEPS.length}
          </span>

          <div className="flex items-center gap-1.5">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-black/5 hover:bg-black/10 flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Back
              </button>
            )}

            <button
              type="button"
              onClick={advanceStep}
              style={{
                backgroundColor: shelfTheme?.accentBg || '#b45309',
                color: shelfTheme?.accentText || '#ffffff',
              }}
              className="px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shadow cursor-pointer"
            >
              <span>{isLast ? 'Finish Tour' : 'Next'}</span>
              {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}