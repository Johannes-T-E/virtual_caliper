import { useState, useEffect, useRef } from 'react';

export function ZoomWarning() {
  const [isZoomed, setIsZoomed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const measureRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkZoom = () => {
      const el = measureRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const expectedWidth = 100;
      const actualWidth = rect.width;
      const ratio = actualWidth / expectedWidth;

      // Allow 2% tolerance
      const zoomed = Math.abs(ratio - 1) > 0.02;
      setIsZoomed(zoomed);
    };

    checkZoom();

    const observer = new ResizeObserver(checkZoom);
    const el = measureRef.current;
    if (el) observer.observe(el);

    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div
        ref={measureRef}
        className="absolute w-[100px] h-0 overflow-hidden pointer-events-none opacity-0"
        aria-hidden
      />
      {isZoomed && !dismissed && (
      <div className="bg-amber-900/90 text-amber-100 px-4 py-2 flex items-center justify-between gap-4 border-b border-amber-700">
        <span className="font-mono text-sm">
          For accurate measurements, set browser zoom to 100% (Ctrl+0 or Cmd+0)
        </span>
        <button
          onClick={() => setDismissed(true)}
          className="text-amber-300 hover:text-white transition-colors text-sm"
        >
          Dismiss
        </button>
      </div>
      )}
    </>
  );
}
