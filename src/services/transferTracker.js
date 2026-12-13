const listeners = new Set();
let activeTransfers = {};

function emit() {
  const list = Object.values(activeTransfers);
  listeners.forEach((fn) => fn(list));
}

export function subscribeTransfers(listener) {
  listeners.add(listener);
  listener(Object.values(activeTransfers));
  return () => listeners.delete(listener);
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

export function formatSpeed(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec <= 0) return '0 KB/s';
  if (bytesPerSec >= 1024 * 1024) {
    return `${(bytesPerSec / (1024 * 1024)).toFixed(2)} MB/s`;
  }
  return `${Math.max(1, Math.round(bytesPerSec / 1024))} KB/s`;
}

export function startTransfer(id, { title, direction = 'download', totalBytes = 0 }) {
  activeTransfers[id] = {
    id,
    title: title || 'File Transfer',
    direction,
    loadedBytes: 0,
    totalBytes,
    percent: 0,
    speedText: 'Starting...',
    startedAt: Date.now(),
  };
  emit();
}

export function updateTransfer(id, loadedBytes, totalBytes) {
  const current = activeTransfers[id];
  if (!current) return;
  const elapsedSec = Math.max(0.2, (Date.now() - current.startedAt) / 1000);
  const bytesPerSec = loadedBytes / elapsedSec;
  const finalTotal = totalBytes || current.totalBytes || 0;
  const percent = finalTotal > 0 ? Math.min(100, Math.round((loadedBytes / finalTotal) * 100)) : 0;

  activeTransfers[id] = {
    ...current,
    loadedBytes,
    totalBytes: finalTotal,
    percent,
    speedText: formatSpeed(bytesPerSec),
  };
  emit();
}

export function finishTransfer(id) {
  delete activeTransfers[id];
  emit();
}

// Fetch Blob with real-time ReadableStream speed & progress tracking
export async function fetchBlobWithProgress(url, { id, title }) {
  const transferId = id || `dl_${Date.now()}`;
  startTransfer(transferId, { title, direction: 'download' });

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Download failed (${response.status})`);
    }

    const totalBytes = Number(response.headers.get('content-length') || 0);
    if (!response.body) {
      const blob = await response.blob();
      updateTransfer(transferId, blob.size, blob.size);
      return blob;
    }

    const reader = response.body.getReader();
    const chunks = [];
    let loadedBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loadedBytes += value.byteLength;
      updateTransfer(transferId, loadedBytes, totalBytes);
    }

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    return new Blob(chunks, { type: contentType });
  } finally {
    finishTransfer(transferId);
  }
}

// XHR Upload with real-time upload speed & progress tracking
export function xhrUploadWithProgress({
  url,
  method = 'POST',
  headers = {},
  body,
  title = 'Uploading file',
}) {
  const transferId = `ul_${Date.now()}`;
  const totalEst = body instanceof Blob ? body.size : 0;
  startTransfer(transferId, { title, direction: 'upload', totalBytes: totalEst });

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        updateTransfer(transferId, e.loaded, e.total);
      } else {
        updateTransfer(transferId, e.loaded, totalEst);
      }
    };

    xhr.onload = () => {
      finishTransfer(transferId);
      let parsed = null;
      try {
        parsed = JSON.parse(xhr.responseText);
      } catch {
        parsed = xhr.responseText;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(parsed);
      } else {
        reject(new Error(parsed?.error?.message || parsed?.error || `Upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => {
      finishTransfer(transferId);
      reject(new Error('Network error during upload'));
    };

    xhr.send(body);
  });
}