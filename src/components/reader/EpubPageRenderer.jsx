import React, { useEffect, useRef, useState } from 'react';
import ePub from 'epubjs';

async function readBookBuffer(fileData) {
  if (!fileData) throw new Error('Book file data is missing.');
  if (fileData instanceof ArrayBuffer) return fileData.slice(0);
  if (ArrayBuffer.isView(fileData)) {
    return fileData.buffer.slice(fileData.byteOffset, fileData.byteOffset + fileData.byteLength);
  }
  if (typeof fileData.arrayBuffer === 'function') {
    try {
      return await fileData.arrayBuffer();
    } catch {
      // Fallback below
    }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
    reader.readAsArrayBuffer(fileData);
  });
}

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

function clearOuterOverlay(container) {
  if (!container) return;
  container.querySelectorAll('[data-anant-epub-overlay="1"]').forEach((el) => el.remove());
}

function renderOuterEpubKaraokeOverlay(container, rendition, activeSpokenText, activeWordText, isNight) {
  clearOuterOverlay(container);

  const normSpoken = normalizeText(activeSpokenText);
  const targetWord = normalizeWord(activeWordText);
  if (!container || !rendition || (!normSpoken && !targetWord)) return;

  try {
    const containerRect = container.getBoundingClientRect();
    if (!containerRect.width || !containerRect.height) return;

    const spokenWords = new Set(
      normSpoken
        .split(/\s+/)
        .map(normalizeWord)
        .filter((w) => w.length > 1)
    );

    const blendMode = isNight ? 'screen' : 'multiply';
    const ownerDoc = container.ownerDocument;
    const overlayLayer = ownerDoc.createElement('div');
    overlayLayer.dataset.anantEpubOverlay = '1';
    overlayLayer.style.position = 'absolute';
    overlayLayer.style.inset = '0';
    overlayLayer.style.pointerEvents = 'none';
    overlayLayer.style.zIndex = '40';

    let hasBox = false;

    const addRectBoxes = (iframeRect, range, isActiveWord) => {
      Array.from(range.getClientRects()).forEach((r) => {
        if (r.width < 1 || r.height < 1) return;
        const left = iframeRect.left - containerRect.left + r.left - 2;
        const top = iframeRect.top - containerRect.top + r.top - 1;
        const width = r.width + 4;
        const height = r.height + 2;

        if (
          left + width < 0 ||
          top + height < 0 ||
          left > containerRect.width ||
          top > containerRect.height
        ) {
          return;
        }

        const box = ownerDoc.createElement('div');
        box.style.position = 'absolute';
        box.style.left = `${Math.max(0, left)}px`;
        box.style.top = `${Math.max(0, top)}px`;
        box.style.width = `${width}px`;
        box.style.height = `${height}px`;
        box.style.borderRadius = '3px';
        box.style.pointerEvents = 'none';

        if (isActiveWord) {
          box.style.backgroundColor = 'rgba(251, 146, 60, 0.78)';
          box.style.border = '2px solid #9a3412';
          box.style.mixBlendMode = blendMode;
          box.style.zIndex = '50';
        } else {
          box.style.backgroundColor = 'rgba(254, 240, 138, 0.5)';
          box.style.border = '1px solid rgba(245, 158, 11, 0.35)';
          box.style.mixBlendMode = blendMode;
          box.style.zIndex = '20';
        }

        overlayLayer.appendChild(box);
        hasBox = true;
      });
    };

    rendition.getContents().forEach((contents) => {
      const doc = contents?.document;
      const iframe = doc?.defaultView?.frameElement || container.querySelector('iframe');
      if (!doc?.body || !iframe) return;

      const iframeRect = iframe.getBoundingClientRect();
      const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, null);
      let node;

      while ((node = walker.nextNode())) {
        const parentTag = node.parentElement?.tagName;
        if (!parentTag || ['SCRIPT', 'STYLE'].includes(parentTag)) continue;

        const text = node.nodeValue || '';
        const normNode = normalizeText(text);
        const nodeInSentence =
          normSpoken.length > 3 && normNode.length > 2 && normSpoken.includes(normNode);

        const regex = /[\p{L}\p{N}]+/gu;
        let match;

        while ((match = regex.exec(text)) !== null) {
          const tokenNorm = normalizeWord(match[0]);
          if (!tokenNorm) continue;

          const isWordMatch =
            targetWord.length > 0 &&
            (tokenNorm === targetWord ||
              (targetWord.length >= 3 && tokenNorm.includes(targetWord)) ||
              (tokenNorm.length >= 3 && targetWord.includes(tokenNorm)));

          const isSentenceWord = nodeInSentence || spokenWords.has(tokenNorm);

          if (!isWordMatch && !isSentenceWord) continue;

          const range = doc.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          addRectBoxes(iframeRect, range, isWordMatch);
        }
      }
    });

    if (hasBox) {
      container.appendChild(overlayLayer);
    }
  } catch {
    // Safe fallback: never blank EPUB
  }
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
  fontSizePercent = 105,
  bionicEnabled = false,
  activeSpokenText = '',
  activeWordText = '',
  renditionRef,
  navMode,
  flipDirection,
  currentPageIndex,
}) {
  const viewerRef = useRef(null);
  const stageRef = useRef(null);
  const [epubError, setEpubError] = useState('');
  const [isLoadingEpub, setIsLoadingEpub] = useState(true);

  const applyBionicToDocument = (doc, isEnabled) => {
    if (!doc || !doc.body) return;

    if (!isEnabled) {
      doc.querySelectorAll('b[data-bionic="true"]').forEach((el) => {
        const textNode = doc.createTextNode(el.textContent);
        el.parentNode?.replaceChild(textNode, el);
      });
      return;
    }

    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      if (
        node.parentElement &&
        !['SCRIPT', 'STYLE', 'B', 'STRONG'].includes(node.parentElement.tagName) &&
        node.nodeValue.trim().length > 1
      ) {
        textNodes.push(node);
      }
    }

    textNodes.forEach((textNode) => {
      const words = textNode.nodeValue.split(/(\s+)/);
      const frag = doc.createDocumentFragment();

      words.forEach((part) => {
        if (/\s+/.test(part) || part.length <= 1) {
          frag.appendChild(doc.createTextNode(part));
        } else {
          const boldLen = Math.ceil(part.length * 0.45);
          const b = doc.createElement('b');
          b.setAttribute('data-bionic', 'true');
          b.style.fontWeight = '800';
          b.textContent = part.slice(0, boldLen);

          frag.appendChild(b);
          frag.appendChild(doc.createTextNode(part.slice(boldLen)));
        }
      });

      textNode.parentNode?.replaceChild(frag, textNode);
    });
  };

  useEffect(() => {
    if (!viewerRef.current || !fileBlob) return;

    let mounted = true;
    setEpubError('');
    setIsLoadingEpub(true);
    const book = ePub();

    readBookBuffer(fileBlob)
      .then(async (buffer) => {
        if (!mounted || !viewerRef.current) return;

        const headerBytes = new Uint8Array(buffer.slice(0, 4));
        const isZip = headerBytes[0] === 0x50 && headerBytes[1] === 0x4b;
        if (!isZip) {
          setEpubError('Invalid EPUB archive. Please delete from My Books and re-open.');
          setIsLoadingEpub(false);
          return;
        }

        await book.open(buffer);
        if (!mounted || !viewerRef.current) return;

        const rect = viewerRef.current.getBoundingClientRect();
        const renderWidth = Math.max(260, Math.floor(rect.width || window.innerWidth - 32));
        const renderHeight = Math.max(360, Math.floor(rect.height || window.innerHeight - 150));

        const rendition = book.renderTo(viewerRef.current, {
          width: renderWidth,
          height: renderHeight,
          spread: 'none',
          flow: 'paginated',
        });

        renditionRef.current = rendition;

        rendition.themes.default({
          body: {
            background: `${theme.pageBg} !important`,
            color: `${theme.text} !important`,
            'font-family': 'Georgia, serif !important',
            'line-height': '1.75 !important',
            padding: '18px 20px !important',
          },
        });
        rendition.themes.fontSize(`${fontSizePercent}%`);

        book.loaded.navigation
          .then((nav) => {
            if (mounted && nav?.toc) {
              onTocLoaded(nav.toc);
            }
          })
          .catch(() => {});

        rendition.on('rendered', () => {
          if (mounted) setIsLoadingEpub(false);
        });

        rendition.on('relocated', (location) => {
          if (mounted) {
            setIsLoadingEpub(false);
            clearOuterOverlay(stageRef.current);
            if (location?.start?.cfi) {
              onLocationChanged(location.start.cfi);
            }
          }
        });

        rendition.on('selected', (cfiRange, contents) => {
          const text = contents.window.getSelection()?.toString().trim();
          if (text && text.length > 2) {
            onTextSelected(text, cfiRange, contents);
          }
        });

        rendition.hooks.content.register((contents) => {
          applyBionicToDocument(contents.document, bionicEnabled);
        });

        await rendition.display(initialLocation || undefined);
        if (mounted) setIsLoadingEpub(false);
      })
      .catch((err) => {
        if (mounted) {
          setIsLoadingEpub(false);
          setEpubError(err?.message || 'Unable to open EPUB file.');
        }
      });

    return () => {
      mounted = false;
      clearOuterOverlay(stageRef.current);
      try {
        book.destroy();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [fileBlob]);

  useEffect(() => {
    const rendition = renditionRef.current;
    if (!rendition) return;

    rendition.themes.default({
      body: {
        background: `${theme.pageBg} !important`,
        color: `${theme.text} !important`,
        'font-family': 'Georgia, serif !important',
        'line-height': '1.75 !important',
        padding: '18px 20px !important',
      },
    });
    rendition.themes.fontSize(`${fontSizePercent}%`);
  }, [theme, fontSizePercent]);

  useEffect(() => {
    const rendition = renditionRef.current;
    if (!rendition) return;
    rendition.getContents().forEach((contents) => {
      applyBionicToDocument(contents.document, bionicEnabled);
    });
  }, [bionicEnabled]);

  useEffect(() => {
    if (!activeSpokenText && !activeWordText) {
      clearOuterOverlay(stageRef.current);
      return;
    }

    renderOuterEpubKaraokeOverlay(
      stageRef.current,
      renditionRef.current,
      activeSpokenText,
      activeWordText,
      theme?.id === 'night'
    );

    return () => {
      clearOuterOverlay(stageRef.current);
    };
  }, [activeSpokenText, activeWordText, currentPageIndex, theme?.id]);

  const foldAnimClass =
    navMode === 'fold3d'
      ? flipDirection === 'next'
        ? 'fold-3d-next'
        : flipDirection === 'prev'
          ? 'fold-3d-prev'
          : ''
      : '';

  return (
    <div className="w-full h-full flex items-center justify-center p-2 sm:p-4 overflow-hidden">
      <div
        key={navMode === 'fold3d' ? `${currentPageIndex}-${flipDirection}` : 'epub-sheet'}
        style={{
          backgroundColor: theme.pageBg,
          borderColor: theme.border,
          filter: `brightness(${brightness}%) contrast(${contrast}%)`,
        }}
        className={`relative w-full max-w-3xl h-full rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${foldAnimClass}`}
      >
        {navMode === 'fold3d' && (
          <div className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-black/20 via-black/5 to-transparent z-20" />
        )}

        {epubError ? (
          <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-red-700 bg-red-50">
            <div>
              <p className="font-bold mb-1">Could not display EPUB</p>
              <p className="opacity-80">{epubError}</p>
            </div>
          </div>
        ) : (
          <div ref={stageRef} className="relative flex-1 min-h-[360px] w-full overflow-hidden">
            {isLoadingEpub && (
              <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold opacity-70 pointer-events-none z-10">
                Opening EPUB chapters...
              </div>
            )}
            <div ref={viewerRef} className="w-full h-full overflow-hidden" />
          </div>
        )}

        <div
          style={{ borderColor: theme.border, color: theme.text }}
          className="px-5 py-1.5 border-t-2 flex items-center justify-between text-[10px] font-semibold opacity-70 shrink-0"
        >
          <span>Page Sheet #{currentPageIndex}</span>
          <span className="h-0.5 flex-1 mx-3 bg-current/20 rounded-full" />
          <span>AnantLibrary</span>
        </div>
      </div>
    </div>
  );
}