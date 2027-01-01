import { useEffect, useRef } from 'react';

const navStack = [];
let listenerAttached = false;

function handleGlobalPopState() {
  const top = navStack.pop();
  if (top && typeof top.onClose === 'function') {
    top.active = false;
    top.onClose();
  }
}

function ensureListener() {
  if (listenerAttached || typeof window === 'undefined') return;
  window.addEventListener('popstate', handleGlobalPopState);
  listenerAttached = true;
}

export function useBackNavigation(isOpen, onClose, keyName = 'layer') {
  const entryRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    ensureListener();

    if (!isOpen) {
      const current = entryRef.current;
      if (current && current.active) {
        current.active = false;
        const idx = navStack.indexOf(current);
        if (idx !== -1) {
          navStack.splice(idx, 1);
          if (window.history.state && window.history.state.__anantNavId === current.id) {
            try {
              window.history.back();
            } catch {
              // Ignore restricted history environments
            }
          }
        }
        entryRef.current = null;
      }
      return;
    }

    const id = `${keyName}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const entry = {
      id,
      keyName,
      active: true,
      onClose: () => onCloseRef.current?.(),
    };
    entryRef.current = entry;
    navStack.push(entry);

    try {
      window.history.pushState(
        {
          ...(window.history.state || {}),
          __anantNavId: id,
          __anantNavKey: keyName,
        },
        '',
        window.location.href
      );
    } catch {
      entry.active = false;
    }

    return () => {
      const idx = navStack.indexOf(entry);
      if (idx !== -1) {
        navStack.splice(idx, 1);
      }
      entry.active = false;
    };
  }, [isOpen, keyName]);
}

export default useBackNavigation;