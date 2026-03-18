import { useState, useCallback } from 'react';

/** View transform - pan only, no zoom (zoom would break 1:1 measurement accuracy) */
export function useViewTransform() {
  const [view, setView] = useState({ panX: 0, panY: 0, zoom: 1 });

  const handlePan = useCallback((dx: number, dy: number) => {
    setView((v) => ({ ...v, panX: v.panX + dx, panY: v.panY + dy }));
  }, []);

  const resetView = useCallback(() => {
    setView({ panX: 0, panY: 0, zoom: 1 });
  }, []);

  return { view, handlePan, resetView };
}
