import { useState, useCallback, useRef, useEffect } from 'react';

const BAR_HIT_WIDTH = 24;

function IncDecButtons({
  side,
  onAdjust,
  horizontal,
  pos,
}: {
  side: 'left' | 'right';
  onAdjust: (side: 'left' | 'right', delta: number) => void;
  horizontal: boolean;
  pos: number;
}) {
  const btn = 'min-w-[48px] min-h-[48px] w-12 h-12 sm:min-w-0 sm:min-h-0 sm:w-6 sm:h-6 flex items-center justify-center bg-[#333] hover:bg-[#444] active:bg-[#555] text-white font-mono text-lg sm:text-sm rounded select-none touch-manipulation';
  const container: React.CSSProperties = horizontal
    ? side === 'left'
      ? { left: pos, top: '50%', transform: 'translate(-100%, -50%)' }
      : { left: pos + 4, top: '50%', transform: 'translateY(-50%)' }
    : side === 'left'
      ? { left: '50%', top: pos, transform: 'translate(-50%, -100%)' }
      : { left: '50%', top: pos + 4, transform: 'translate(-50%, 0)' };
  return (
    <div className="absolute hidden gap-2 sm:gap-1 z-20" style={container}>
      <button
        type="button"
        className={btn}
        onClick={(e) => { e.stopPropagation(); onAdjust(side, -1); }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        −
      </button>
      <button
        type="button"
        className={btn}
        onClick={(e) => { e.stopPropagation(); onAdjust(side, 1); }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        +
      </button>
    </div>
  );
}
const MIN_GAP = 40;
const BORDER_WIDTH = 4;
const RED = '#e53935';
const WHITE = '#ffffff';

interface CreditCardMeasureOverlayProps {
  onComplete: (measuredPixels: number, useWidth: boolean) => void;
  onCancel: () => void;
  knownWidthMm: number;
  knownHeightMm: number;
  devicePixelRatio?: number;
  /** Override title when using ruler instead of credit card */
  title?: string;
  /** Override instructions when using ruler instead of credit card */
  instructions?: string;
}

export function CreditCardMeasureOverlay({
  onComplete,
  onCancel,
  knownWidthMm,
  knownHeightMm,
  devicePixelRatio = 1,
  title = 'Calibrate with credit card',
  instructions,
}: CreditCardMeasureOverlayProps) {
  const [useWidth, setUseWidth] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });

  const range = useWidth ? bounds.width : bounds.height;
  const initialGap = range > 0 ? Math.min(120, Math.max(range * 0.2, 80)) : 100;

  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(0);

  const [dragging, setDragging] = useState<'left' | 'right' | null>(null);
  const dragStartRef = useRef<{ x: number; left: number; right: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setBounds({ width: rect.width, height: rect.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const size = useWidth ? bounds.width : bounds.height;
    if (size === 0) return;
    const gap = Math.min(initialGap, size * 0.3);
    const center = size / 2;
    setLeft(center - gap / 2);
    setRight(center + gap / 2);
  }, [useWidth, bounds.width, bounds.height, initialGap]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent, side: 'left' | 'right') => {
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      e.stopPropagation();
      setDragging(side);
      dragStartRef.current = {
        x: useWidth ? e.clientX : e.clientY,
        left,
        right,
      };
    },
    [useWidth, left, right]
  );

  const handleGlobalPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!dragging || !dragStartRef.current) return;
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;

      const max = useWidth ? rect.width : rect.height;
      const { x: startX, left: startLeft, right: startRight } = dragStartRef.current;
      const currentPos = useWidth ? e.clientX : e.clientY;
      const delta = currentPos - startX;

      if (dragging === 'left') {
        const newLeft = Math.max(0, Math.min(startLeft + delta, startRight - MIN_GAP));
        setLeft(newLeft);
      } else {
        const newRight = Math.min(max, Math.max(startRight + delta, startLeft + MIN_GAP));
        setRight(newRight);
      }
    },
    [dragging, useWidth]
  );

  const handlePointerUp = useCallback(() => {
    setDragging(null);
    dragStartRef.current = null;
  }, []);

  useEffect(() => {
    if (dragging) {
      window.addEventListener('pointermove', handleGlobalPointerMove);
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerUp);
      return () => {
        window.removeEventListener('pointermove', handleGlobalPointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerUp);
      };
    }
  }, [dragging, handleGlobalPointerMove, handlePointerUp]);

  const handleAdjust = useCallback(
    (side: 'left' | 'right', deltaDevicePixels: number) => {
      const max = useWidth ? bounds.width : bounds.height;
      const cssDelta = deltaDevicePixels / devicePixelRatio;
      if (side === 'left') {
        setLeft((l) => Math.max(0, Math.min(l + cssDelta, right - MIN_GAP)));
      } else {
        setRight((r) => Math.min(max, Math.max(r + cssDelta, left + MIN_GAP)));
      }
    },
    [useWidth, bounds.width, bounds.height, left, right, devicePixelRatio]
  );

  const measuredPixels = (right - left) - BORDER_WIDTH * 2;

  const handleApply = useCallback(() => {
    if (measuredPixels > MIN_GAP) {
      onComplete(measuredPixels, useWidth);
    }
  }, [measuredPixels, useWidth, onComplete]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/90">
      <div className="flex-shrink-0 p-2 sm:p-4 flex flex-col sm:flex-row gap-2 sm:gap-4 items-center justify-between bg-[#1a1a1a] border-b border-[#333]">
        <div className="min-w-0">
          <h3 className="text-white font-mono text-base sm:text-lg">{title}</h3>
          <p className="text-[#888] text-xs sm:text-sm mt-0.5 sm:mt-1 hidden sm:block">
            {instructions ?? 'Place your card on the screen. Drag the bars to align with the card edges. When only the red border is visible (white covered by card), click Apply.'}
          </p>
        </div>
        <div className="flex gap-2 sm:gap-4 items-center flex-wrap">
          <div className="flex items-center gap-1">
            <span className="font-mono text-[#666] text-xs mr-1">Left</span>
            <button
              type="button"
              className="w-8 h-8 flex items-center justify-center bg-[#333] hover:bg-[#444] active:bg-[#555] text-white font-mono text-sm rounded touch-manipulation"
              onClick={() => handleAdjust('left', -1)}
            >
              −
            </button>
            <button
              type="button"
              className="w-8 h-8 flex items-center justify-center bg-[#333] hover:bg-[#444] active:bg-[#555] text-white font-mono text-sm rounded touch-manipulation"
              onClick={() => handleAdjust('left', 1)}
            >
              +
            </button>
            <span className="font-mono text-[#666] text-xs ml-2 mr-1">Right</span>
            <button
              type="button"
              className="w-8 h-8 flex items-center justify-center bg-[#333] hover:bg-[#444] active:bg-[#555] text-white font-mono text-sm rounded touch-manipulation"
              onClick={() => handleAdjust('right', -1)}
            >
              −
            </button>
            <button
              type="button"
              className="w-8 h-8 flex items-center justify-center bg-[#333] hover:bg-[#444] active:bg-[#555] text-white font-mono text-sm rounded touch-manipulation"
              onClick={() => handleAdjust('right', 1)}
            >
              +
            </button>
          </div>
          <div className="flex gap-2 sm:gap-3">
            <label className="flex items-center gap-1.5 sm:gap-2 cursor-pointer">
              <input
                type="radio"
                name="dim"
                checked={useWidth}
                onChange={() => setUseWidth(true)}
                className="accent-[#555]"
              />
              <span className="text-white text-xs sm:text-sm">Width ({knownWidthMm} mm)</span>
            </label>
            <label className="flex items-center gap-1.5 sm:gap-2 cursor-pointer">
              <input
                type="radio"
                name="dim"
                checked={!useWidth}
                onChange={() => setUseWidth(false)}
                className="accent-[#555]"
              />
              <span className="text-white text-xs sm:text-sm">Height ({knownHeightMm} mm)</span>
            </label>
          </div>
          <span className="font-mono text-[#4a9eff] text-xs sm:text-sm">
            {Math.round(measuredPixels * devicePixelRatio).toFixed(0)} px
          </span>
          <div className="flex gap-1.5 sm:gap-2">
            <button
              onClick={handleApply}
              disabled={measuredPixels <= 20}
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded bg-[#333] hover:bg-[#444] disabled:opacity-50 disabled:cursor-not-allowed text-white font-mono text-xs sm:text-sm"
            >
              Apply
            </button>
            <button
              onClick={onCancel}
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded bg-[#222] hover:bg-[#333] text-[#888] hover:text-white font-mono text-xs sm:text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>

      <div
        ref={containerRef}
        className="flex-1 relative overflow-hidden"
        style={{ touchAction: 'none' }}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        {useWidth ? (
          <>
            <div
              className="absolute top-0 bottom-0 bg-[#111]"
              style={{ left: 0, width: left }}
            />
            <div
              className="absolute top-0 bottom-0 bg-white border-x-4 z-0"
              style={{
                left,
                width: right - left,
                borderColor: RED,
              }}
            />
            <IncDecButtons side="left" onAdjust={handleAdjust} horizontal pos={left} />
            <IncDecButtons side="right" onAdjust={handleAdjust} horizontal pos={right} />
            <div
              className="absolute top-0 bottom-0 cursor-ew-resize z-10"
              style={{
                left: left - BAR_HIT_WIDTH / 2,
                width: BAR_HIT_WIDTH,
              }}
              onPointerDown={(e) => handlePointerDown(e, 'left')}
            />
            <div
              className="absolute top-0 bottom-0 cursor-ew-resize z-10"
              style={{
                left: right - BAR_HIT_WIDTH / 2,
                width: BAR_HIT_WIDTH,
              }}
              onPointerDown={(e) => handlePointerDown(e, 'right')}
            />
            <div
              className="absolute top-0 bottom-0 bg-[#111]"
              style={{ left: right, right: 0 }}
            />
          </>
        ) : (
          <>
            <div
              className="absolute left-0 right-0 bg-[#111]"
              style={{ top: 0, height: left }}
            />
            <div
              className="absolute left-0 right-0 bg-white border-y-4 z-0"
              style={{
                top: left,
                height: right - left,
                borderColor: RED,
              }}
            />
            <IncDecButtons side="left" onAdjust={handleAdjust} horizontal={false} pos={left} />
            <IncDecButtons side="right" onAdjust={handleAdjust} horizontal={false} pos={right} />
            <div
              className="absolute left-0 right-0 cursor-ns-resize z-10"
              style={{
                top: left - BAR_HIT_WIDTH / 2,
                height: BAR_HIT_WIDTH,
              }}
              onPointerDown={(e) => handlePointerDown(e, 'left')}
            />
            <div
              className="absolute left-0 right-0 cursor-ns-resize z-10"
              style={{
                top: right - BAR_HIT_WIDTH / 2,
                height: BAR_HIT_WIDTH,
              }}
              onPointerDown={(e) => handlePointerDown(e, 'right')}
            />
            <div
              className="absolute left-0 right-0 bg-[#111]"
              style={{ top: right, bottom: 0 }}
            />
          </>
        )}
      </div>
    </div>
  );
}
