import React, { useEffect, useRef, useState } from 'react';
import ePub from 'epubjs';

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeWord(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .trim();
}

export default function EpubPageRenderer({
  fileBlob,
  initialLocation,
  onLocationChanged,
  onTocLoaded,
  onTextSelected,
  theme,
  brightness = 100,
  contrast = 100,
  fontSizePercent = 100,
  bionicEnabled = false,
  activeSpokenText = '',
  activeWordText = '',
  renditionRef,
}) {
  const viewerRef = useRef(null);
  const bookRef = useRef(null);
  const localRenditionRef = useRef(null);
  const [renditionInstance, setRenditionInstance] = useState(null);
  const [epubError, setEpubError] = useState('');

  const onLocationChangedRef = useRef(onLocationChanged);
  const onTocLoadedRef = useRef(onTocLoaded);
  const onTextSelectedRef = useRef(onTextSelected);
  const initialLocationRef = useRef(initialLocation);

  onLocationChangedRef.current = onLocationChanged;
  onTocLoadedRef.current = onTocLoaded;
  onTextSelectedRef.current = onTextSelected;

  useEffect(() => {
    let destroyed = false;
    let objectUrl = '';

    async function initEpub() {
      setEpubError('');
      setRenditionInstance(null);

      if (!fileBlob || !viewerRef.current) {
        setEpubError('EPUB file is empty.');
        return;
      }

      try {
        viewerRef.current.innerHTML = '';

        let epubBook;
        if (fileBlob instanceof ArrayBuffer) {
          epubBook = ePub(fileBlob);
        } else if (typeof fileBlob.arrayBuffer === 'function') {
          const buf = await fileBlob.arrayBuffer();
          epubBook = ePub(buf);
        } else {
          objectUrl = URL.createObjectURL(fileBlob);
          epubBook = ePub(objectUrl);
        }

        if (destroyed) {
          epubBook?.destroy?.();
          return;
        }

        bookRef.current = epubBook;

        const rendition = epubBook.renderTo(viewerRef.current, {
          width: '100%',
          height: '100%',
          spread: 'none',
          flow: 'paginated',
          allowScriptedContent: true,
        });

        localRenditionRef.current = rendition;
        if (renditionRef) {
          renditionRef.current = rendition;
        }
        setRenditionInstance(rendition);

        rendition.on('relocated', (location) => {
          const cfi = location?.start?.cfi || '';
          if (cfi) {
            onLocationChangedRef.current?.(cfi, location);
          }
        });

        rendition.on('selected', (cfiRange, contents) => {
          try {
            const range = contents?.range?.(cfiRange);
            const text =
              range?.toString?.() ||
              contents?.window?.getSelection?.()?.toString?.() ||
              '';
            const clean = String(text).replace(/\s+/g, ' ').trim();
            if (clean) {
              onTextSelectedRef.current?.(clean, cfiRange);
            }
          } catch {
            // Ignore selection read errors
          }
        });

        const startLoc = initialLocationRef.current;
        if (startLoc) {
          await rendition.display(startLoc);
        } else {
          await rendition.display();
        }

        try {
          const nav = await epubBook.loaded.navigation;
          const flatToc = [];
          const walk = (items = []) => {
            items.forEach((item) => {
              if (item?.label && item?.href) {
                flatToc.push({
                  label: String(item.label).trim(),
                  href: item.href,
                });
              }
              if (Array.isArray(item?.subitems) && item.subitems.length > 0) {
                walk(item.subitems);
              }
            });
          };
          walk(nav?.toc || []);
          if (!destroyed && flatToc.length > 0) {
            onTocLoadedRef.current?.(flatToc);
          }
        } catch {
          // Ignore TOC errors
        }
      } catch (err) {
        if (!destroyed) {
          setEpubError(err?.message || 'Unable to open EPUB book.');
        }
      }
    }

    initEpub();

    return () => {
      destroyed = true;
      try {
        localRenditionRef.current?.destroy?.();
      } catch {
        // Ignore
      }
      try {
        bookRef.current?.destroy?.();
      } catch {
        // Ignore
      }
      localRenditionRef.current = null;
      bookRef.current = null;
      if (renditionRef) {
        renditionRef.current = null;
      }
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [fileBlob]);

  useEffect(() => {
    const rendition = renditionInstance || localRenditionRef.current;
    if (!rendition?.themes) return;

    const bg = theme?.pageBg || '#FDFBF7';
    const fg = theme?.text || '#1F1A14';

    try {
      rendition.themes.register('anant', {
        body: {
          background: `${bg} !important`,
          color: `${fg} !important`,
          'font-size': `${fontSizePercent}% !important`,
          padding: '0 18px !important',
          'box-sizing': 'border-box !important',
          filter: `brightness(${brightness}%) contrast(${contrast}%)`,
        },
      });
      rendition.themes.select('anant');
    } catch {
      // Ignore theme errors before ready
    }
  }, [renditionInstance, theme?.pageBg, theme?.text, fontSizePercent, brightness, contrast]);

  useEffect(() => {
    const rendition = renditionInstance || localRenditionRef.current;
    if (!rendition) return;

    const normSpoken = normalizeText(activeSpokenText);
    const normWord = normalizeWord(activeWordText);
    const contentsList = rendition.getContents?.() || [];

    contentsList.forEach((contents) => {
      const doc = contents?.document;
      if (!doc?.body) return;
      doc.querySelectorAll('[data-anant-tts="1"]').forEach((el) => {
        el.removeAttribute('data-anant-tts');
        el.style.backgroundColor = '';
        el.style.borderRadius = '';
      });

      if (!normSpoken && !normWord) return;

      const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        const raw = node.nodeValue || '';
        const nText = normalizeText(raw);
        if (nText && (normSpoken.includes(nText) || (normWord && normalizeWord(raw) === normWord))) {
          const parent = node.parentElement;
          if (parent && parent.tagName !== 'SCRIPT' && parent.tagName !== 'STYLE') {
            parent.setAttribute('data-anant-tts', '1');
            parent.style.backgroundColor = 'rgba(251, 191, 36, 0.35)';
            parent.style.borderRadius = '3px';
          }
        }
        node = walker.nextNode();
      }
    });
  }, [renditionInstance, activeSpokenText, activeWordText, bionicEnabled]);

  if (epubError) {
    return (
      <div className="w-full h-full flex items-center justify-center p-6">
        <div className="max-w-sm text-center text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-5">
          <p className="font-bold mb-1">Could not display EPUB</p>
          <p className="opacity-80">{epubError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full px-3 sm:px-8 md:px-12 py-3 sm:py-5 overflow-hidden flex items-center justify-center">
      <div
        style={{ backgroundColor: theme?.pageBg || '#FDFBF7' }}
        className="w-full max-w-4xl h-full rounded-xl shadow-sm overflow-hidden"
      >
        <div ref={viewerRef} className="w-full h-full" />
      </div>
    </div>
  );
}