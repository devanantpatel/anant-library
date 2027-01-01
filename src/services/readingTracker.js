const GUEST_KEY = 'anant_guest_alias_v1';
const SESSION_KEY = 'anant_session_id_v1';
const READ_LOG_KEY = 'anant_reading_activity_v1';

export function getOrCreateGuestIdentity() {
  try {
    let existing = JSON.parse(localStorage.getItem(GUEST_KEY) || 'null');
    if (!existing?.id || !existing?.label) {
      const code = Math.random().toString(36).slice(2, 6).toUpperCase();
      existing = {
        id: `guest_${code}`,
        label: `Guest-${code}`,
        createdAt: new Date().toISOString(),
      };
      localStorage.setItem(GUEST_KEY, JSON.stringify(existing));
    }
    return existing;
  } catch {
    return { id: 'guest_local', label: 'Guest-LOCAL' };
  }
}

export function getOrCreateSessionId() {
  try {
    let sid = sessionStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      sessionStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return 'sess_local';
  }
}

function pushLocalCache(entry) {
  try {
    const current = JSON.parse(localStorage.getItem(READ_LOG_KEY) || '[]');
    const next = [entry, ...current].slice(0, 300);
    localStorage.setItem(READ_LOG_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function sendActivityToServer(payload) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const body = JSON.stringify(payload);

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/activity-log', blob);
      if (sent) return;
    }
  } catch {
    // Fallback to fetch
  }

  fetch('/api/activity-log', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {});
}

export function trackUserActivity({ user, action = 'PAGE_VIEW', path = '/', book = null, meta = {} }) {
  const guest = getOrCreateGuestIdentity();
  const sessionId = getOrCreateSessionId();
  const isLoggedIn = Boolean(user?.email);
  const actorKey = isLoggedIn ? user.email : guest.label;
  const actorType = isLoggedIn ? (user.role === 'admin' ? 'admin' : 'user') : 'guest';

  const entry = {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    actor_key: actorKey,
    actor_type: actorType,
    session_id: sessionId,
    action,
    path,
    book_id: book?.id ? String(book.id) : null,
    book_title: book?.title || null,
    book_format: book?.format || null,
    shelf_source: book?.source || meta.source || null,
    referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
    viewport:
      typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '',
    meta,
    created_at: new Date().toISOString(),
  };

  pushLocalCache(entry);
  sendActivityToServer(entry);
  return entry;
}

export function recordVisitorHit({ user, path = '/' } = {}) {
  return trackUserActivity({ user, action: 'PAGE_VIEW', path });
}

export function recordBookOpenEvent({ user, book, source = 'shelf' } = {}) {
  if (!book?.title) return null;
  return trackUserActivity({
    user,
    action: 'BOOK_OPEN',
    path: typeof window !== 'undefined' ? window.location.pathname : '/',
    book,
    meta: { source },
  });
}

export function readReadingActivity() {
  try {
    const list = JSON.parse(localStorage.getItem(READ_LOG_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}