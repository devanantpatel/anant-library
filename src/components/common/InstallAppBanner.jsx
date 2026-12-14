import React, { useState } from 'react';
import { Download, X, Smartphone, Share, Monitor, MoreVertical } from 'lucide-react';

export default function InstallAppBanner({ pwa, shelfTheme }) {
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (!pwa) return null;

  return (
    <>
      {/* Bottom Floating Install Prompt */}
      {pwa.canShowInstallPrompt && (
        <div className="fixed bottom-11 left-3 right-3 sm:left-auto sm:right-5 sm:w-96 z-40">
          <div
            style={{
              backgroundColor: shelfTheme?.headerBg || '#ffffff',
              color: shelfTheme?.headerText || '#18181b',
              borderColor: shelfTheme?.headerBorder || 'rgba(120, 53, 15, 0.25)',
            }}
            className="rounded-2xl border shadow-2xl p-3.5 backdrop-blur-md space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-700 text-white flex items-center justify-center shrink-0 shadow">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-bold truncate">
                    Install AnantLibrary App
                  </h4>
                  <p className="text-[11px] opacity-75 leading-snug">
                    Read offline books anytime with instant home-screen access.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={pwa.dismissBanner}
                className="p-1 rounded-full hover:bg-black/10 opacity-70 cursor-pointer shrink-0"
                aria-label="Dismiss Install Banner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pwa.canInstallNative ? (
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={pwa.dismissBanner}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold opacity-75 hover:bg-black/5 cursor-pointer"
                >
                  Later
                </button>
                <button
                  type="button"
                  onClick={pwa.promptInstall}
                  style={{
                    backgroundColor: shelfTheme?.accentBg || '#b45309',
                    color: shelfTheme?.accentText || '#ffffff',
                  }}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Install Now
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setShowIosGuide(!showIosGuide)}
                  className="w-full py-1.5 px-3 rounded-xl bg-amber-700/15 text-amber-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Share className="w-3.5 h-3.5" /> How to Install on iPhone / iPad
                </button>
                {showIosGuide && (
                  <p className="text-[11px] opacity-80 bg-black/5 p-2 rounded-xl">
                    Tap the <strong>Share</strong> icon in Safari toolbar, then tap{' '}
                    <strong>&quot;Add to Home Screen&quot;</strong>.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Manual Install Guide Modal (Opens when user clicks "Install App" button if browser hid auto-prompt) */}
      {pwa.showManualModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => pwa.setShowManualModal(false)}
        >
          <div
            style={{
              backgroundColor: shelfTheme?.headerBg || '#ffffff',
              color: shelfTheme?.headerText || '#18181b',
              borderColor: shelfTheme?.headerBorder || 'rgba(120, 53, 15, 0.25)',
            }}
            className="w-full max-w-sm rounded-3xl border shadow-2xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-black/10">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Download className="w-4 h-4 text-amber-700" /> Install AnantLibrary
              </h3>
              <button
                type="button"
                onClick={() => pwa.setShowManualModal(false)}
                className="p-1 rounded-full hover:bg-black/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs leading-relaxed">
              <div className="p-3 rounded-2xl bg-black/5 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-amber-700" /> Android (Chrome / Brave / Edge)
                </p>
                <p className="opacity-80">
                  Tap the browser menu (<MoreVertical className="w-3.5 h-3.5 inline" />) in the top-right corner and select{' '}
                  <strong>&quot;Install app&quot;</strong> or <strong>&quot;Add to Home screen&quot;</strong>.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-black/5 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Share className="w-4 h-4 text-amber-700" /> iPhone / iPad (Safari)
                </p>
                <p className="opacity-80">
                  Tap the <strong>Share</strong> button at the bottom of Safari and choose{' '}
                  <strong>&quot;Add to Home Screen&quot;</strong>.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-black/5 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Monitor className="w-4 h-4 text-amber-700" /> Windows / Mac (Chrome / Edge)
                </p>
                <p className="opacity-80">
                  Click the <strong>Install icon</strong> on the right side of the browser address bar (or Menu →{' '}
                  <strong>Cast, save, and share → Install AnantLibrary</strong>).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => pwa.setShowManualModal(false)}
              style={{
                backgroundColor: shelfTheme?.accentBg || '#b45309',
                color: shelfTheme?.accentText || '#ffffff',
              }}
              className="w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}