import React, { useEffect, useRef } from 'react';
import ePub from 'epubjs';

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
    const book = ePub();

    fileBlob.arrayBuffer().then((buffer) => {
      if (!mounted) return;
      book.open(buffer);

      const rendition = book.renderTo(viewerRef.current, {
        width: '100%',
        height: '100%',
        spread: 'none',
        flow: 'paginated',
      });

      renditionRef.current = rendition;

      book.loaded.navigation.then((nav) => {
        if (mounted && nav?.toc) {
          onTocLoaded(nav.toc);
        }
      });

      rendition.display(initialLocation || undefined);

      rendition.on('relocated', (location) => {
        if (mounted && location?.start?.cfi) {
          onLocationChanged(location.start.cfi);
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
    });

    return () => {
      mounted = false;
      book.destroy();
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
        padding: '18px 24px !important',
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

        <div ref={viewerRef} className="flex-1 w-full overflow-hidden" />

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