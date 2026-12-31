import { useRef, useCallback } from 'react';

export function useEdgeClickPageNav({
  enabled = true,
  containerRef,
  onNext,
  onPrev,
  edgeRatio = 0.22,
  maxEdgePx = 140,
}) {
  const pointerDownRef = useRef({ x: 0, y: 0, moved: false });

  const onPointerDown = useCallback(
    (e) => {
      if (!enabled || e.button !== 0) return;
      pointerDownRef.current = { x: e.clientX, y: e.clientY, moved: false };
    },
    [enabled]
  );

  const onPointerMove = useCallback(
    (e) => {
      if (!enabled) return;
      const dx = Math.abs(e.clientX - pointerDownRef.current.x);
      const dy = Math.abs(e.clientY - pointerDownRef.current.y);
      if (dx > 10 || dy > 10) {
        pointerDownRef.current.moved = true;
      }
    },
    [enabled]
  );

  const onPointerUp = useCallback(
    (e) => {
      if (!enabled || e.button !== 0) return;
      if (pointerDownRef.current.moved) return;

      const selected = window.getSelection?.()?.toString?.trim();
      if (selected) return;

      const rect = containerRef?.current?.getBoundingClientRect?.();
      if (!rect || rect.width <= 0) return;

      const relX = e.clientX - rect.left;
      const edgeWidth = Math.min(maxEdgePx, rect.width * edgeRatio);

      if (relX <= edgeWidth) {
        onPrev?.();
      } else if (relX >= rect.width - edgeWidth) {
        onNext?.();
      }
    },
    [enabled, containerRef, onNext, onPrev, edgeRatio, maxEdgePx]
  );

  return {
    edgeClickHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
    },
  };
}