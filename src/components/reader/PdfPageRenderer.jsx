import React, { useEffect, useRef, useState } from 'react';

const PDFJS_CDN_SCRIPT = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_CDN_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

let pdfjsReadyPromise = null;

function loadSafariSafePdfJs() {
  if (typeof window !== 'undefined' && window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_CDN_WORKER;
    return Promise.resolve(window.pdfjsLib);
  }
  if (pdfjsReadyPromise) return pdfjsReadyPromise;

  pdfjsReadyPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${PDFJS_CDN_SCRIPT}"]`);
    if (existing) {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_CDN_WORKER;
        resolve(window.pdfjsLib);
        return;
      }
      existing.addEventListener('load', () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_CDN_WORKER;
        resolve(window.pdfjsLib);
      });
      existing.addEventListener('error', () => reject(new Error('Failed to load PDF engine.')));
      return;
    }

    const script = document.createElement('script');
    script.src = PDFJS_CDN_SCRIPT;
    script.async = true;
    script.onload = () => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_CDN_WORKER;
        resolve(window.pdfjsLib);
      } else {
        reject(new Error('PDF engine initialized empty.'));
      }
    };
    script.onerror = () => {
      pdfjsReadyPromise = null;
      reject(new Error('Network error while loading PDF engine.'));
    };
    document.head.appendChild(script);
  });

  return pdfjsReadyPromise;
}

async function readBlobToUint8Array(blob) {
  if (blob instanceof ArrayBuffer) return new Uint8Array(blob);
  if (ArrayBuffer.isView(blob)) {
    return new Uint8Array(blob.buffer, blob.byteOffset, blob.byteLength);
  }
  if (typeof blob.arrayBuffer === 'function') {
    try {
      const buf = await blob.arrayBuffer();
      return new Uint8Array(buf);
    } catch {
      // Fallback for iOS WebKit
    }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.onerror = () => reject(new Error('Unable to read book file.'));
    reader.readAsArrayBuffer(blob);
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

export default function PdfPageRenderer({
  fileBlob,
  currentPage,
  totalPages,
  onTotalPagesLoaded,
  onTocLoaded,
  onTextSelected,
  pageHighlights = [],
  pageWrapperRef,
  fontSizeScale = 1,
  activeSpokenText = '',
  activeWordText = '',
  theme,
}) {
  const scrollContainerRef = useRef(null);
  const canvasRef = useRef(null);
  const textLayerRef = useRef(null);
  const canvasBoxRef = useRef(null);
  const pdfLibRef = useRef(null);

  const onTotalPagesRef = useRef(onTotalPagesLoaded);
  const onTocLoadedRef = useRef(onTocLoaded);
  onTotalPagesRef.current = onTotalPagesLoaded;
  onTocLoadedRef.current = onTocLoaded;

  const lastRenderedPageRef = useRef(currentPage);
  const lastRenderedScaleRef = useRef(fontSizeScale);

  const [pdfDoc, setPdfDoc] = useState(null);
  const [pageTextContent, setPageTextContent] = useState(null);
  const [viewportMeta, setViewportMeta] = useState(null);
  const [rendering, setRendering] = useState(false);
  const [pdfError, setPdfError] = useState('');

  useEffect(() => {
    let active = true;
    let currentDoc = null;
    setPdfError('');
    setPdfDoc(null);
    setPageTextContent(null);

    async function loadPdf() {
      try {
        if (!fileBlob) throw new Error('Book file is empty.');
        const pdfjsLib = await loadSafariSafePdfJs();
        if (!active) return;
        pdfLibRef.current = pdfjsLib;

        const typedData = await readBlobToUint8Array(fileBlob);
        if (!active) return;

        const loadingTask = pdfjsLib.getDocument({
          data: typedData,
          isEvalSupported: false,
        });

        const loaded = await loadingTask.promise;
        if (!active) {
          loaded.destroy?.();
          return;
        }

        currentDoc = loaded;
        setPdfDoc(loaded);
        onTotalPagesRef.current?.(loaded.numPages);

        try {
          const outline = await loaded.getOutline();
          if (outline && outline.length > 0 && onTocLoadedRef.current) {
            const resolvedChapters = [];
            for (const item of outline) {
              let pageNum = 1;
              try {
                const dest =
                  typeof item.dest === 'string'
                    ? await loaded.getDestination(item.dest)
                    : item.dest;
                if (dest && dest[0]) {
                  const pageIndex = await loaded.getPageIndex(dest[0]);
                  pageNum = pageIndex + 1;
                }
              } catch {
                // Fallback
              }
              resolvedChapters.push({
                label: `${item.title} (Pg ${pageNum})`,
                href: pageNum,
              });
            }
            if (active && resolvedChapters.length > 0) {
              onTocLoadedRef.current(resolvedChapters);
              return;
            }
          }
        } catch {
          // Fallback below
        }

        if (active && onTocLoadedRef.current) {
          const step = loaded.numPages > 50 ? 15 : 10;
          const fallbackChapters = [];
          for (let p = 1; p <= loaded.numPages; p += step) {
            const endP = Math.min(loaded.numPages, p + step - 1);
            fallbackChapters.push({
              label: `Section ${fallbackChapters.length + 1} (Pages ${p}–${endP})`,
              href: p,
            });
          }
          onTocLoadedRef.current(fallbackChapters);
        }
      } catch (err) {
        if (active) {
          setPdfError(err?.message || 'Unable to render PDF on this browser.');
        }
      }
    }

    loadPdf();
    return () => {
      active = false;
      if (currentDoc) {
        try {
          currentDoc.destroy();
        } catch {
          // Ignore
        }
      }
    };
  }, [fileBlob]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || !pdfLibRef.current) return;
    let cancelled = false;
    let renderTask = null;
    let activePage = null;

    const host = scrollContainerRef.current;
    const isPageChange = lastRenderedPageRef.current !== currentPage;
    const isZoomChange = !isPageChange && lastRenderedScaleRef.current !== fontSizeScale;

    const prevAnchor =
      isZoomChange && host
        ? {
            ratioX: (host.scrollLeft + host.clientWidth / 2) / Math.max(1, host.scrollWidth),
            ratioY: (host.scrollTop + host.clientHeight / 2) / Math.max(1, host.scrollHeight),
          }
        : null;

    async function renderPage() {
      setRendering(true);
      try {
        const safePage = Math.max(1, Math.min(currentPage, pdfDoc.numPages));
        const page = await pdfDoc.getPage(safePage);
        if (cancelled) return;
        activePage = page;

        const hostWidth = Math.max(260, (host?.clientWidth || window.innerWidth) - 24);
        const hostHeight = Math.max(320, (host?.clientHeight || window.innerHeight) - 24);
        const unscaledViewport = page.getViewport({ scale: 1 });

        const fitScale = Math.min(
          hostWidth / unscaledViewport.width,
          hostHeight / unscaledViewport.height
        );
        const scale = Math.max(0.25, Math.min(2.6, fitScale * fontSizeScale));
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        const context = canvas.getContext('2d');
        const outputScale = Math.min(window.devicePixelRatio || 1, 1.5);

        const cssWidth = Math.floor(viewport.width);
        const cssHeight = Math.floor(viewport.height);

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;

        const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;

        renderTask = page.render({
          canvasContext: context,
          transform,
          viewport,
        });
        await renderTask.promise;
        if (cancelled) return;

        const textContent = await page.getTextContent();
        if (cancelled) return;

        lastRenderedPageRef.current = currentPage;
        lastRenderedScaleRef.current = fontSizeScale;

        setViewportMeta({
          cssWidth,
          cssHeight,
          scale,
          transform: viewport.transform,
        });
        setPageTextContent(textContent);

        if (host) {
          requestAnimationFrame(() => {
            if (isPageChange || fontSizeScale <= 1 || !prevAnchor) {
              host.scrollLeft = 0;
              host.scrollTop = 0;
              return;
            }
            const nextMaxX = Math.max(0, host.scrollWidth - host.clientWidth);
            const nextMaxY = Math.max(0, host.scrollHeight - host.clientHeight);
            const targetX = prevAnchor.ratioX * host.scrollWidth - host.clientWidth / 2;
            const targetY = prevAnchor.ratioY * host.scrollHeight - host.clientHeight / 2;
            host.scrollLeft = Math.max(0, Math.min(nextMaxX, targetX));
            host.scrollTop = Math.max(0, Math.min(nextMaxY, targetY));
          });
        }
      } catch (err) {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          setPdfError(err?.message || 'Failed to render PDF page.');
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    renderPage();
    return () => {
      cancelled = true;
      try {
        renderTask?.cancel?.();
      } catch {
        // Ignore
      }
      try {
        activePage?.cleanup?.();
      } catch {
        // Ignore
      }
    };
  }, [pdfDoc, currentPage, fontSizeScale]);

  useEffect(() => {
    const textLayerDiv = textLayerRef.current;
    const pdfjsLib = pdfLibRef.current;
    const boxEl = canvasBoxRef.current;
    if (!textLayerDiv || !pdfjsLib || !pageTextContent || !viewportMeta || !boxEl) return;

    textLayerDiv.innerHTML = '';
    textLayerDiv.style.width = `${viewportMeta.cssWidth}px`;
    textLayerDiv.style.height = `${viewportMeta.cssHeight}px`;

    boxEl.querySelectorAll('[data-lyric-box="1"]').forEach((el) => el.remove());

    const measureCtx = document.createElement('canvas').getContext('2d');
    const normSpoken = normalizeText(activeSpokenText);
    const normActiveWord = normalizeWord(activeWordText);
    const hasHighlight = normSpoken.length > 0 || normActiveWord.length > 0;
    const spokenWords = new Set(
      normSpoken
        .split(/\s+/)
        .map(normalizeWord)
        .filter((w) => w.length > 1)
    );

    const sentenceSpans = [];
    const wordSpans = [];

    const fragment = document.createDocumentFragment();
    const items = pageTextContent.items || [];

    for (let idx = 0; idx < items.length; idx += 1) {
      const item = items[idx];
      if (!item.str) continue;

      const tx = pdfjsLib.Util.transform(viewportMeta.transform, item.transform);
      const fontHeight = Math.hypot(tx[2], tx[3]);
      const angle = Math.atan2(tx[1], tx[0]);

      const nextItem = items[idx + 1];
      let needsSpace = !item.str.endsWith(' ');
      if (nextItem && nextItem.str && nextItem.str.startsWith(' ')) {
        needsSpace = false;
      }
      const displayStr = needsSpace ? `${item.str} ` : item.str;

      const span = document.createElement('span');
      span.textContent = displayStr;

      const topPos = tx[5] - fontHeight * 0.82;
      const leftPos = tx[4];

      span.style.left = `${leftPos}px`;
      span.style.top = `${topPos}px`;
      span.style.fontSize = `${fontHeight}px`;
      span.style.lineHeight = '1';
      span.style.fontFamily = 'sans-serif';

      measureCtx.font = `${fontHeight}px sans-serif`;
      const measuredWidth = measureCtx.measureText(item.str).width;
      const targetWidth = item.width * viewportMeta.scale;
      const scaleX = measuredWidth > 0 && targetWidth > 0 ? targetWidth / measuredWidth : 1;

      const transforms = [];
      if (angle !== 0) transforms.push(`rotate(${angle}rad)`);
      if (Math.abs(scaleX - 1) > 0.02) transforms.push(`scaleX(${scaleX})`);
      if (transforms.length > 0) {
        span.style.transform = transforms.join(' ');
      }

      if (hasHighlight) {
        const normItem = normalizeText(item.str);
        const normItemWord = normalizeWord(item.str);

        const isSentenceMatch =
          normSpoken.length > 3 &&
          ((normItem.length > 2 && normSpoken.includes(normItem)) ||
            (normItemWord.length > 1 && spokenWords.has(normItemWord)));

        const isWordMatch =
          normActiveWord.length > 0 &&
          normItemWord.length > 0 &&
          (normItemWord === normActiveWord ||
            (normActiveWord.length >= 3 && normItemWord.includes(normActiveWord)) ||
            (normItemWord.length >= 3 && normActiveWord.includes(normItemWord)));

        if (isWordMatch) {
          wordSpans.push(span);
        } else if (isSentenceMatch) {
          sentenceSpans.push(span);
        }
      }

      fragment.appendChild(span);
    }

    textLayerDiv.appendChild(fragment);

    if (!hasHighlight) return;

    const boxRect = boxEl.getBoundingClientRect();
    const blendMode = theme?.id === 'night' ? 'screen' : 'multiply';

    const drawBox = (span, { bg, border, zIndex, mixBlend }) => {
      const r = span.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const overlay = document.createElement('div');
      overlay.dataset.lyricBox = '1';
      overlay.style.position = 'absolute';
      overlay.style.left = `${r.left - boxRect.left - 2}px`;
      overlay.style.top = `${r.top - boxRect.top - 1}px`;
      overlay.style.width = `${r.width + 4}px`;
      overlay.style.height = `${r.height + 2}px`;
      overlay.style.backgroundColor = bg;
      overlay.style.border = border;
      overlay.style.borderRadius = '3px';
      overlay.style.pointerEvents = 'none';
      overlay.style.zIndex = String(zIndex);
      overlay.style.mixBlendMode = mixBlend;
      boxEl.appendChild(overlay);
    };

    sentenceSpans.forEach((span) =>
      drawBox(span, {
        bg: 'rgba(254, 240, 138, 0.5)',
        border: '1px solid rgba(245, 158, 11, 0.35)',
        zIndex: 20,
        mixBlend: blendMode,
      })
    );

    wordSpans.forEach((span) =>
      drawBox(span, {
        bg: 'rgba(251, 146, 60, 0.78)',
        border: '2px solid #9a3412',
        zIndex: 45,
        mixBlend: blendMode,
      })
    );

    const focusSpan = wordSpans[0] || sentenceSpans[0];
    if (focusSpan && boxEl.parentElement) {
      const container = boxEl.parentElement;
      const spanRect = focusSpan.getBoundingClientRect();
      const contRect = container.getBoundingClientRect();
      if (spanRect.top < contRect.top + 40 || spanRect.bottom > contRect.bottom - 40) {
        focusSpan.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    return () => {
      boxEl.querySelectorAll('[data-lyric-box="1"]').forEach((el) => el.remove());
    };
  }, [pageTextContent, viewportMeta, activeSpokenText, activeWordText, theme?.id]);

  const handleSelectionCheck = () => {
    const selection = window.getSelection();
    const rawText = selection?.toString() || '';
    const cleanedText = rawText.replace(/\s+/g, ' ').trim();
    if (!cleanedText || cleanedText.length < 2 || !onTextSelected || !canvasBoxRef.current) return;

    const canvasRect = canvasBoxRef.current.getBoundingClientRect();
    if (canvasRect.width === 0 || canvasRect.height === 0) return;

    const range = selection.getRangeAt(0);
    const boundingRect = range.getBoundingClientRect();
    const clientRects = Array.from(range.getClientRects());

    const normalizedRects = clientRects
      .filter((r) => r.width > 2 && r.height > 2)
      .map((r) => ({
        left: ((r.left - canvasRect.left) / canvasRect.width) * 100,
        top: ((r.top - canvasRect.top) / canvasRect.height) * 100,
        width: (r.width / canvasRect.width) * 100,
        height: (r.height / canvasRect.height) * 100,
      }));

    onTextSelected(cleanedText, currentPage, normalizedRects, {
      x: boundingRect.left + boundingRect.width / 2,
      top: boundingRect.top,
      bottom: boundingRect.bottom,
    });
  };

  const getThemeFilter = () => {
    if (theme.id === 'night') return 'invert(0.92) hue-rotate(180deg)';
    return 'none';
  };

  return (
    <div
      ref={scrollContainerRef}
      onMouseUp={handleSelectionCheck}
      onTouchEnd={handleSelectionCheck}
      className="w-full h-full overflow-auto p-2 sm:p-3"
    >
      <div className="min-h-full flex flex-col justify-center">
        <div
          ref={pageWrapperRef}
          className="relative mx-auto rounded-xl overflow-hidden shadow-2xl border border-black/15 flex flex-col bg-white shrink-0"
        >
          {pdfError ? (
            <div className="p-6 max-w-sm text-center text-xs text-red-700 bg-red-50">
              <p className="font-bold mb-1">Could not display PDF page</p>
              <p className="opacity-80">{pdfError}</p>
            </div>
          ) : (
            <div ref={canvasBoxRef} className="relative min-h-[240px]">
              <div style={{ filter: getThemeFilter() }}>
                <canvas ref={canvasRef} className="block" />
              </div>

              <div className="pointer-events-none absolute inset-0 z-10">
                {pageHighlights.map((hl) =>
                  (hl.rects || []).map((rect, idx) =>
                    hl.styleType === 'text-color' ? (
                      <div
                        key={`${hl.id}-${idx}`}
                        style={{
                          left: `${rect.left}%`,
                          top: `${rect.top}%`,
                          width: `${rect.width}%`,
                          height: `${rect.height}%`,
                          backgroundColor: hl.color,
                          mixBlendMode: theme.id === 'night' ? 'multiply' : 'screen',
                        }}
                        className="absolute"
                      />
                    ) : (
                      <div
                        key={`${hl.id}-${idx}`}
                        style={{
                          left: `${rect.left}%`,
                          top: `${rect.top}%`,
                          width: `${rect.width}%`,
                          height: `${rect.height}%`,
                          backgroundColor: `${hl.color}55`,
                        }}
                        className="absolute rounded-xs"
                      />
                    )
                  )
                )}
              </div>

              <div ref={textLayerRef} className="pdf-text-layer z-30" />
            </div>
          )}
        </div>
      </div>

      {rendering && (
        <div className="fixed bottom-16 right-5 text-xs px-3 py-1 rounded-full bg-black/75 text-white z-30">
          Loading page...
        </div>
      )}
    </div>
  );
}