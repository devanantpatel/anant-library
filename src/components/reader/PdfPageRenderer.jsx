import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

let sharedWorkerPort = null;
let workerFailedPermanently = false;

function getPolyfilledPdfWorkerPort() {
  if (workerFailedPermanently || typeof Worker === 'undefined') return null;
  if (sharedWorkerPort) return sharedWorkerPort;

  try {
    const resolvedWorkerUrl = new URL(pdfWorkerUrl, window.location.origin).href;
    const bootstrapCode = `
      if (typeof Promise !== 'undefined' && !Promise.withResolvers) {
        Promise.withResolvers = function () {
          var resolve, reject;
          var promise = new Promise(function (res, rej) {
            resolve = res;
            reject = rej;
          });
          return { promise: promise, resolve: resolve, reject: reject };
        };
      }
      if (typeof self.Iterator === 'undefined') {
        self.Iterator = function () {};
        self.Iterator.from = function (it) {
          return it && typeof it[Symbol.iterator] === 'function' ? it[Symbol.iterator]() : it;
        };
      }
      import(${JSON.stringify(resolvedWorkerUrl)});
    `;
    const blob = new Blob([bootstrapCode], { type: 'application/javascript' });
    const blobUrl = URL.createObjectURL(blob);
    const worker = new Worker(blobUrl, { type: 'module' });
    worker.onerror = () => {
      workerFailedPermanently = true;
      sharedWorkerPort = null;
    };
    sharedWorkerPort = worker;
    return sharedWorkerPort;
  } catch {
    workerFailedPermanently = true;
    return null;
  }
}

async function readBlobToUint8Array(blob) {
  if (typeof blob.arrayBuffer === 'function') {
    try {
      const buf = await blob.arrayBuffer();
      return new Uint8Array(buf);
    } catch {
      // Fallback to FileReader for older iOS Safari IndexedDB Blobs
    }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.onerror = () => reject(new Error('Unable to read stored book file.'));
    reader.readAsArrayBuffer(blob);
  });
}

function loadWithTimeout(loadingTask, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      try {
        loadingTask.destroy();
      } catch {
        // Ignore
      }
      reject(new Error('WORKER_TIMEOUT'));
    }, ms);

    loadingTask.promise
      .then((doc) => {
        clearTimeout(timer);
        resolve(doc);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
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
  theme,
}) {
  const canvasRef = useRef(null);
  const textLayerRef = useRef(null);
  const canvasBoxRef = useRef(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [rendering, setRendering] = useState(false);
  const [pdfError, setPdfError] = useState('');

  // 1. Load PDF with Automatic Worker -> Main-Thread Fallback for all iOS Versions
  useEffect(() => {
    let active = true;
    let currentDoc = null;
    setPdfError('');

    async function loadPdf() {
      try {
        if (!fileBlob) throw new Error('Book file is empty.');
        const typedData = await readBlobToUint8Array(fileBlob);

        let loaded = null;
        const workerPort = getPolyfilledPdfWorkerPort();

        if (workerPort) {
          try {
            const task = pdfjsLib.getDocument({
              data: typedData.slice(),
              workerPort,
              useWorkerFetch: false,
              isEvalSupported: false,
            });
            loaded = await loadWithTimeout(task, 3500);
          } catch {
            // Worker rejected or timed out on older iOS Safari; switch cleanly to main-thread mode
            workerFailedPermanently = true;
            sharedWorkerPort = null;
          }
        }

        if (!loaded) {
          const fallbackTask = pdfjsLib.getDocument({
            data: typedData.slice(),
            useWorkerFetch: false,
            isEvalSupported: false,
          });
          loaded = await fallbackTask.promise;
        }

        if (!active) {
          loaded.destroy?.();
          return;
        }

        currentDoc = loaded;
        setPdfDoc(loaded);
        onTotalPagesLoaded(loaded.numPages);

        try {
          const outline = await loaded.getOutline();
          if (outline && outline.length > 0 && onTocLoaded) {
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
              onTocLoaded(resolvedChapters);
              return;
            }
          }
        } catch {
          // Fallback below
        }

        if (active && onTocLoaded) {
          const step = loaded.numPages > 50 ? 15 : 10;
          const fallbackChapters = [];
          for (let p = 1; p <= loaded.numPages; p += step) {
            const endP = Math.min(loaded.numPages, p + step - 1);
            fallbackChapters.push({
              label: `Section ${fallbackChapters.length + 1} (Pages ${p}–${endP})`,
              href: p,
            });
          }
          onTocLoaded(fallbackChapters);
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
          // Ignore cleanup errors
        }
      }
    };
  }, [fileBlob]);

  // 2. Render PDF Canvas + Memory-Safe Cleanup for Older iPhones
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask = null;
    let activePage = null;

    async function renderPage() {
      setRendering(true);
      try {
        const safePage = Math.max(1, Math.min(currentPage, pdfDoc.numPages));
        const page = await pdfDoc.getPage(safePage);
        if (cancelled) return;
        activePage = page;

        const containerWidth = Math.min(window.innerWidth - 28, 760);
        const unscaledViewport = page.getViewport({ scale: 1 });
        const scale = (containerWidth / unscaledViewport.width) * fontSizeScale;
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        const textLayerDiv = textLayerRef.current;
        if (!canvas || cancelled) return;

        const context = canvas.getContext('2d');
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);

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

        if (textLayerDiv && !cancelled) {
          textLayerDiv.innerHTML = '';
          textLayerDiv.style.width = `${cssWidth}px`;
          textLayerDiv.style.height = `${cssHeight}px`;

          const textContent = await page.getTextContent();
          if (cancelled) return;

          const measureCtx = document.createElement('canvas').getContext('2d');

          textContent.items.forEach((item, idx) => {
            if (!item.str) return;

            const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
            const fontHeight = Math.hypot(tx[2], tx[3]);
            const angle = Math.atan2(tx[1], tx[0]);

            const nextItem = textContent.items[idx + 1];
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
            const targetWidth = item.width * scale;
            const scaleX = measuredWidth > 0 && targetWidth > 0 ? targetWidth / measuredWidth : 1;

            const transforms = [];
            if (angle !== 0) transforms.push(`rotate(${angle}rad)`);
            if (Math.abs(scaleX - 1) > 0.02) transforms.push(`scaleX(${scaleX})`);
            if (transforms.length > 0) {
              span.style.transform = transforms.join(' ');
            }

            textLayerDiv.appendChild(span);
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
      onMouseUp={handleSelectionCheck}
      onTouchEnd={handleSelectionCheck}
      className="w-full h-full overflow-auto flex justify-center items-start p-3 sm:p-4 pb-20"
    >
      <div
        ref={pageWrapperRef}
        className="relative rounded-xl overflow-hidden shadow-2xl border border-black/15 flex flex-col bg-white"
      >
        {pdfError ? (
          <div className="p-6 max-w-sm text-center text-xs text-red-700 bg-red-50">
            <p className="font-bold mb-1">Could not display PDF page</p>
            <p className="opacity-80">{pdfError}</p>
          </div>
        ) : (
          <div ref={canvasBoxRef} className="relative min-h-[360px]">
            <div style={{ filter: getThemeFilter() }}>
              <canvas ref={canvasRef} className="block max-w-full h-auto" />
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

            <div ref={textLayerRef} className="pdf-text-layer z-20" />
          </div>
        )}

        <div
          style={{ backgroundColor: theme.uiBg, color: theme.text, borderColor: theme.border }}
          className="px-4 py-1.5 border-t-2 flex items-center justify-between text-[10px] font-bold"
        >
          <span>
            Page {currentPage} {totalPages ? `/ ${totalPages}` : ''}
          </span>
          <span className="h-0.5 flex-1 mx-3 bg-current/20 rounded-full" />
          <span>AnantLibrary</span>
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