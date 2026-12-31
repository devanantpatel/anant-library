import { useRef, useCallback } from 'react';

export function useFullscreenPageNav({
  enabled = false,
  containerRef,
  onNext,
  onPrev,
  wheelCooldownMs = 450,
  swipeThresholdPx = 55,
}) {
  const lastWheelAtRef = useRef(0);
  const pointerDownRef = useRef({ x: 0, y: 0, moved: false });

  const onWheel = useCallback(
    (e) => {
      if (!enabled) return;
      const now = Date.now();
      if (now - lastWheelAtRef.current < wheelCooldownMs) return;

      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) < 36) return;

      lastWheelAtRef.current = now;
      if (delta > 0) onNext?.();
      else onPrev?.();
    },
    [enabled, onNext, onPrev, wheelCooldownMs]
  );

  const onPointerDown = useCallback(
    (e) => {
      if (!enabled) return;
      pointerDownRef.current = { x: e.clientX, y: e.clientY, moved: false };
    },
    [enabled]
  );

  const onPointerMove = useCallback(
    (e) => {
      if (!enabled) return;
      const dx = Math.abs(e.clientX - pointerDownRef.current.x);
      const dy = Math.abs(e.clientY - pointerDownRef.current.y);
      if (dx > 12 || dy > 12) {
        pointerDownRef.current.moved = true;
      }
    },
    [enabled]
  );

  const onPointerUp = useCallback(
    (e) => {
      if (!enabled) return;

      const dx = e.clientX - pointerDownRef.current.x;
      const dy = e.clientY - pointerDownRef.current.y;

      // Mobile / touch horizontal swipe
      if (Math.abs(dx) > swipeThresholdPx && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) onNext?.();
        else onPrev?.();
        return;
      }

      // Skip click if user dragged or selected text
      if (pointerDownRef.current.moved) return;
      const sel = window.getSelection?.()?.toString?.().trim();
      if (sel) return;

      const rect = containerRef?.current?.getBoundingClientRect?.();
      if (!rect || rect.width <= 0) return;

      const relX = e.clientX - rect.left;
      const edgeWidth = Math.min(140, rect.width * 0.25);

      if (relX <= edgeWidth) {
        onPrev?.();
      } else if (relX >= rect.width - edgeWidth) {
        onNext?.();
      }
    },
    [enabled, containerRef, onNext, onPrev, swipeThresholdPx]
  );

  return {
    fullscreenNavHandlers: {
      onWheel,
      onPointerDown,
      onPointerMove,
      onPointerUp,
    },
  };
}