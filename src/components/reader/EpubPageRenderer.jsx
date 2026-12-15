import React, { useEffect, useRef, useState } from 'react';
import ePub from 'epubjs';

async function readBookBuffer(fileData) {
  if (!fileData) throw new Error('Book file data is missing.');

  // If already stored as ArrayBuffer or Uint8Array
  if (fileData instanceof ArrayBuffer) {
    return fileData.slice(0);
  }
  if (ArrayBuffer.isView(fileData)) {
    return fileData.buffer.slice(fileData.byteOffset, fileData.byteOffset + fileData.byteLength);
  }

  // Try native arrayBuffer() first
  if (typeof fileData.arrayBuffer === 'function') {
    try {
      return await fileData.arrayBuffer();
    } catch {
      // Fall through to FileReader / Response fallback for iOS WebKit
    }
  }

  // Fallback 1: FileReader (handles detached iOS IndexedDB Blobs better)
  try {
    const buf = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
      reader.readAsArrayBuffer(fileData);
    });
    if (buf) return buf;
  } catch {
    // Fall through to Response fallback
  }

  // Fallback 2: ObjectURL + fetch
  const tempUrl = URL.createObjectURL(fileData);
  try {
    const res = await fetch(tempUrl);
    return await res.arrayBuffer();
  } finally {
    URL.revokeObjectURL(tempUrl);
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
  renditionRef,
  navMode,
  flipDirection,
  currentPageIndex,
}) {
  const viewerRef = useRef(null);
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
          allowScriptedContent: true,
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
          const msg = err?.message || '';
          if (msg.toLowerCase().includes('not be found')) {
            setEpubError('iOS Safari cleared temporary cache. Please remove this book from My Books and open it again.');
          } else {
            setEpubError(msg || 'Unable to open EPUB file.');
          }
        }
      });

    return () => {
      mounted = false;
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
          <div className="relative flex-1 min-h-[360px] w-full overflow-hidden">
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