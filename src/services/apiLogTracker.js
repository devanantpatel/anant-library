const STORAGE_KEY = 'anant_client_logs_v1';
const MAX_CLIENT_LOGS = 250;
let installed = false;
let pendingBatch = [];
let flushTimer = null;

export function readClientLogs() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearClientLogs(options = { mode: 'all' }) {
  pendingBatch = [];
  try {
    if (options?.mode === 'range') {
      const fromMs = options.from ? new Date(options.from).getTime() : -Infinity;
      const toMs = options.to ? new Date(options.to).getTime() : Infinity;
      const remaining = readClientLogs().filter((item) => {
        const t = new Date(item?.created_at || 0).getTime();
        return Number.isNaN(t) || t < fromMs || t > toMs;
      });
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
      return;
    }
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function appendClientLog(entry) {
  try {
    const current = readClientLogs();
    const next = [entry, ...current].slice(0, MAX_CLIENT_LOGS);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

function scheduleBatchFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(async () => {
    flushTimer = null;
    const batch = pendingBatch.splice(0, 25);
    if (!batch.length || typeof navigator === 'undefined' || !navigator.onLine) return;
    try {
      await fetch('/api/admin-operations?action=ingest-client-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ingest-client-logs', entries: batch }),
      });
    } catch {
      // Ignore background log flush errors
    }
  }, 2500);
}

export function recordActivityLog({
  category = 'website',
  source = 'client',
  level = 'info',
  actorEmail = '',
  action = '',
  message = '',
  meta = {},
  syncToServer = false,
}) {
  const entry = {
    id: `cl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    category,
    source,
    level,
    actor_email: actorEmail,
    action,
    message,
    method: 'EVENT',
    path: window.location?.pathname || '/',
    status_code: level === 'error' ? 500 : 200,
    duration_ms: 0,
    meta,
    created_at: new Date().toISOString(),
  };
  appendClientLog(entry);
  if (syncToServer) {
    pendingBatch.push(entry);
    scheduleBatchFlush();
  }
}

export function installApiFetchTracker() {
  if (installed || typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  installed = true;

  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const rawUrl = typeof input === 'string' ? input : input?.url || '';
    const method = String(init?.method || input?.method || 'GET').toUpperCase();
    const isApi = rawUrl.includes('/api/');
    const isLogEndpoint =
      rawUrl.includes('action=logs') || rawUrl.includes('ingest-client-logs');
    const started = performance.now();

    try {
      const res = await nativeFetch(input, init);
      if (isApi && !isLogEndpoint) {
        const cleanPath = rawUrl.split('?')[0];
        const source = cleanPath.includes('telegram')
          ? 'telegram'
          : cleanPath.includes('books-hub')
            ? 'neon'
            : 'api';
        appendClientLog({
          id: `api_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          category: 'api',
          source,
          level: res.status >= 500 ? 'error' : res.status >= 400 ? 'warn' : 'info',
          actor_email: '',
          action: `${method} ${cleanPath}`,
          message: rawUrl,
          method,
          path: cleanPath,
          status_code: res.status,
          duration_ms: Math.round(performance.now() - started),
          meta: { query: rawUrl.includes('?') ? rawUrl.split('?')[1] : '' },
          created_at: new Date().toISOString(),
        });
      }
      return res;
    } catch (err) {
      if (isApi && !isLogEndpoint) {
        const cleanPath = rawUrl.split('?')[0];
        appendClientLog({
          id: `api_err_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          category: 'api',
          source: 'api',
          level: 'error',
          actor_email: '',
          action: `${method} ${cleanPath}`,
          message: err?.message || 'Network error',
          method,
          path: cleanPath,
          status_code: 0,
          duration_ms: Math.round(performance.now() - started),
          meta: {},
          created_at: new Date().toISOString(),
        });
      }
      throw err;
    }
  };
}