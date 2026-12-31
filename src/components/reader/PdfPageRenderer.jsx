import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

if (typeof window !== 'undefined' && pdfjsLib?.GlobalWorkerOptions) {
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  }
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

function rectsOverlap(a, b) {
  return !(
    a.right < b.left ||
    a.left > b.right ||
    a.bottom < b.top ||
    a.top > b.bottom
  );
}
export default function PdfPageRenderer({
  fileBlob,
  currentPage = 1,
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
  const internalWrapperRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const canvasRef = useRef(null);
  const textLayerRef = useRef(null);
  const highlightLayerRef = useRef(null);
  const pdfDocRef = useRef(null);
  const renderTaskRef = useRef(null);
  const renderSeqRef = useRef(0);

  const [pdfError, setPdfError] = useState('');
  const [isRendering, setIsRendering] = useState(true);
  const [docVersion, setDocVersion] = useState(0);
  const [pageSize, setPageSize] = useState({ width: 0, height: 0 });
  const [selectedRects, setSelectedRects] = useState([]);

  const wrapperRef = pageWrapperRef || internalWrapperRef;

  const onTotalPagesLoadedRef = useRef(onTotalPagesLoaded);
  const onTocLoadedRef = useRef(onTocLoaded);
  const onTextSelectedRef = useRef(onTextSelected);

  onTotalPagesLoadedRef.current = onTotalPagesLoaded;
  onTocLoadedRef.current = onTocLoaded;
  onTextSelectedRef.current = onTextSelected;

  useEffect(() => {
    let cancelled = false;
    let objectUrl = '';

    async function loadDocument() {
      setPdfError('');
      setIsRendering(true);
      pdfDocRef.current = null;

      if (!fileBlob) {
        setPdfError('PDF file is empty.');
        setIsRendering(false);
        return;
      }

      try {
        let loadingTask;
        if (fileBlob instanceof ArrayBuffer) {
          loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(fileBlob) });
        } else if (typeof fileBlob.arrayBuffer === 'function') {
          const buf = await fileBlob.arrayBuffer();
          loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
        } else {
          objectUrl = URL.createObjectURL(fileBlob);
          loadingTask = pdfjsLib.getDocument(objectUrl);
        }

        const doc = await loadingTask.promise;
        if (cancelled) {
          doc?.destroy?.();
          return;
        }

        pdfDocRef.current = doc;
        setDocVersion((v) => v + 1);
        onTotalPagesLoadedRef.current?.(doc.numPages || 0);

        try {
          const outline = await doc.getOutline?.();
          if (Array.isArray(outline) && outline.length > 0) {
            const flat = [];
            const walk = async (items = []) => {
              for (const item of items) {
                if (item?.title && item?.dest) {
                  let pageNum = null;
                  try {
                    const dest =
                      typeof item.dest === 'string'
                        ? await doc.getDestination(item.dest)
                        : item.dest;
                    if (Array.isArray(dest) && dest[0]) {
                      const idx = await doc.getPageIndex(dest[0]);
                      pageNum = idx + 1;
                    }
                  } catch {
                    // Ignore dest resolve error
                  }
                  if (pageNum) {
                    flat.push({ label: String(item.title).trim(), href: pageNum });
                  }
                }
                if (Array.isArray(item?.items) && item.items.length > 0) {
                  await walk(item.items);
                }
              }
            };
            await walk(outline);
            if (!cancelled && flat.length > 0) {
              onTocLoadedRef.current?.(flat);
            }
          }
        } catch {
          // Ignore outline errors
        }
      } catch (err) {
        if (!cancelled) {
          setPdfError(err?.message || 'Unable to open PDF.');
          setIsRendering(false);
        }
      }
    }

    loadDocument();

    return () => {
      cancelled = true;
      try {
        renderTaskRef.current?.cancel?.();
      } catch {
        // Ignore
      }
      try {
        pdfDocRef.current?.destroy?.();
      } catch {
        // Ignore
      }
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      pdfDocRef.current = null;
    };
  }, [fileBlob]);

  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    const textLayer = textLayerRef.current;
    if (!doc || !canvas) return;

    const seq = ++renderSeqRef.current;

    async function renderPage() {
      try {
        setIsRendering(true);

        if (renderTaskRef.current?.cancel) {
          try {
            renderTaskRef.current.cancel();
          } catch {
            // Ignore
          }
        }

        const safePage = Math.min(doc.numPages || 1, Math.max(1, Number(currentPage) || 1));
        const page = await doc.getPage(safePage);
        if (seq !== renderSeqRef.current) return;

        const containerWidth =
          scrollContainerRef.current?.clientWidth ||
          wrapperRef.current?.clientWidth ||
          window.innerWidth ||
          600;
        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.max(0.5, Math.min(2.2, (containerWidth - 32) / baseViewport.width));
        const scale = fitScale * Math.max(0.5, Number(fontSizeScale) || 1);
        const viewport = page.getViewport({ scale });

        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        const cssWidth = Math.floor(viewport.width);
        const cssHeight = Math.floor(viewport.height);

        canvas.width = Math.floor(cssWidth * dpr);
        canvas.height = Math.floor(cssHeight * dpr);
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;

        setPageSize({ width: cssWidth, height: cssHeight });

        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const task = page.render({ canvasContext: ctx, viewport });
        renderTaskRef.current = task;
        await task.promise;
        if (seq !== renderSeqRef.current) return;

        if (textLayer) {
          textLayer.innerHTML = '';
          textLayer.style.width = `${cssWidth}px`;
          textLayer.style.height = `${cssHeight}px`;
          textLayer.style.setProperty('--scale-factor', String(viewport.scale));

          const textContent = await page.getTextContent();
          if (seq !== renderSeqRef.current) return;

          const frag = document.createDocumentFragment();
          for (const item of textContent.items || []) {
            if (!('str' in item) || !item.str) continue;
            const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
            const fontHeight = Math.hypot(tx[2], tx[3]) || 12;
            const span = document.createElement('span');
            span.textContent = item.str;
            span.style.position = 'absolute';
            span.style.left = `${tx[4]}px`;
            span.style.top = `${tx[5] - fontHeight}px`;
            span.style.fontSize = `${fontHeight}px`;
            span.style.fontFamily = item.fontName ? 'sans-serif' : 'inherit';
            span.style.color = 'transparent';
            span.style.whiteSpace = 'pre';
            span.style.transformOrigin = '0% 0%';
            if (item.width && viewport.scale) {
              const targetW = item.width * viewport.scale;
              const actualW = span.getBoundingClientRect?.().width;
              if (actualW > 0 && targetW > 0) {
                const ratio = targetW / actualW;
                if (Math.abs(ratio - 1) > 0.05) {
                  span.style.transform = `scaleX(${ratio})`;
                }
              }
            }
            frag.appendChild(span);
          }
          textLayer.appendChild(frag);
        }
      } catch (err) {
        if (err?.name !== 'RenderingCancelledException' && seq === renderSeqRef.current) {
          setPdfError(err?.message || 'Unable to render PDF page.');
        }
      } finally {
        if (seq === renderSeqRef.current) {
          setIsRendering(false);
        }
      }
    }

    renderPage();
  }, [docVersion, currentPage, fontSizeScale, fileBlob, wrapperRef]);
  const handleMouseUp = () => {
    try {
      const sel = window.getSelection?.();
      if (!sel || sel.isCollapsed) return;
      const text = String(sel.toString?.() ?? '').replace(/\s+/g, ' ').trim();
      if (!text) return;

      const hostRect = wrapperRef.current?.getBoundingClientRect?.();
      const rects = [];
      if (hostRect) {
        for (let i = 0; i < sel.rangeCount; i += 1) {
          const range = sel.getRangeAt(i);
          const clientRects = range.getClientRects?.() || [];
          for (const r of clientRects) {
            if (r.width < 1 || r.height < 1) continue;
            const box = {
              left: (r.left - hostRect.left) / Math.max(1, hostRect.width),
              top: (r.top - hostRect.top) / Math.max(1, hostRect.height),
              width: r.width / Math.max(1, hostRect.width),
              height: r.height / Math.max(1, hostRect.height),
            };
            box.right = box.left + box.width;
            box.bottom = box.top + box.height;
            rects.push(box);
          }
        }
      }

      setSelectedRects(rects);
      onTextSelectedRef.current?.(text, currentPage, rects);
    } catch {
      // Ignore selection errors
    }
  };

  useEffect(() => {
    const textLayer = textLayerRef.current;
    if (!textLayer) return;

    const normSpoken = normalizeText(activeSpokenText);
    const normWord = normalizeWord(activeWordText);

    textLayer.querySelectorAll('span').forEach((span) => {
      span.style.backgroundColor = 'transparent';
      if (!normSpoken && !normWord) return;
      const raw = span.textContent || '';
      const nText = normalizeText(raw);
      if (nText && (normSpoken.includes(nText) || (normWord && normalizeWord(raw) === normWord))) {
        span.style.backgroundColor = 'rgba(251, 191, 36, 0.35)';
      }
    });
  }, [activeSpokenText, activeWordText, currentPage]);

  if (pdfError) {
    return (
      <div className="w-full h-full flex items-center justify-center p-6">
        <div className="max-w-sm text-center text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-5">
          <p className="font-bold mb-1">Could not display PDF</p>
          <p className="opacity-80">{pdfError}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      className="w-full h-full overflow-auto px-3 sm:px-8 py-4"
    >
      <div className="min-h-full w-max min-w-full flex items-center justify-center">
        <div
          ref={wrapperRef}
          onMouseUp={handleMouseUp}
          onTouchEnd={handleMouseUp}
          style={{
            width: pageSize.width ? `${pageSize.width}px` : 'min(100%, 420px)',
            height: pageSize.height ? `${pageSize.height}px` : '240px',
            backgroundColor: theme?.pageBg || '#FDFBF7',
          }}
          className="relative mx-auto rounded-xl shadow-md overflow-hidden select-text shrink-0"
        >
          <canvas
            ref={canvasRef}
            className="block"
            style={{ transform: 'translateZ(0)' }}
          />

          {isRendering && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/5 text-xs font-mono opacity-70 pointer-events-none">
              Rendering page...
            </div>
          )}

          <div
            ref={highlightLayerRef}
            className="pointer-events-none absolute inset-0"
          >
            {(pageHighlights || []).map((hl) =>
              (hl.rects || []).map((r, idx) => (
                <div
                  key={`${hl.id}-${idx}`}
                  style={{
                    left: `${(r.left || 0) * 100}%`,
                    top: `${(r.top || 0) * 100}%`,
                    width: `${(r.width || 0) * 100}%`,
                    height: `${(r.height || 0) * 100}%`,
                    backgroundColor: hl.color || 'rgba(250, 204, 21, 0.35)',
                  }}
                  className="absolute rounded-[2px] mix-blend-multiply"
                />
              ))
            )}
            {selectedRects.map((r, idx) =>
              rectsOverlap(r, { left: 0, top: 0, right: 1, bottom: 1 }) ? (
                <div
                  key={`sel-${idx}`}
                  style={{
                    left: `${r.left * 100}%`,
                    top: `${r.top * 100}%`,
                    width: `${r.width * 100}%`,
                    height: `${r.height * 100}%`,
                    backgroundColor: 'rgba(251, 191, 36, 0.22)',
                  }}
                  className="absolute rounded-[2px]"
                />
              ) : null
            )}
          </div>

          <div
            ref={textLayerRef}
            className="pdf-text-layer absolute inset-0 select-text"
          />
        </div>
      </div>
    </div>
  );
}
