import { useState, useCallback, useRef, useEffect } from 'react';
import { pxToMm } from '../utils/dimensions';

const BAR_HIT_WIDTH = 24;
const MIN_GAP = 40;
const BORDER_WIDTH = 8;
const RED = '#e53935';
const WHITE = '#ffffff';

export type MeasureMode = 'horizontal' | 'vertical' | 'diameter' | 'angle';

interface MeasureOverlayProps {
  onClose: () => void;
  mmPerPixel: number;
  onSaveVariable: (name: string, value: number, unit: string, type: 'length' | 'angle') => string;
  devicePixelRatio?: number;
}

export function MeasureOverlay({ onClose, mmPerPixel, onSaveVariable, devicePixelRatio = 1 }: MeasureOverlayProps) {
  const [mode, setMode] = useState<MeasureMode>('horizontal');
  const [saveName, setSaveName] = useState('');
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });

  const horizontal = mode === 'horizontal' || mode === 'diameter';
  const range = horizontal ? bounds.width : bounds.height;
  const initialGap = range > 0 ? Math.min(120, Math.max(range * 0.2, 80)) : 100;

  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(0);

  const [angleArm1, setAngleArm1] = useState(0);
  const [angleArm2, setAngleArm2] = useState(60);
  const [angleDragging, setAngleDragging] = useState<'arm1' | 'arm2' | null>(null);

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
    if (mode === 'angle') return;
    const size = horizontal ? bounds.width : bounds.height;
    if (size === 0) return;
    const gap = Math.min(initialGap, size * 0.3);
    const center = size / 2;
    setLeft(center - gap / 2);
    setRight(center + gap / 2);
  }, [mode, horizontal, bounds.width, bounds.height, initialGap]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent, side: 'left' | 'right') => {
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      e.stopPropagation();
      setDragging(side);
      dragStartRef.current = {
        x: horizontal ? e.clientX : e.clientY,
        left,
        right,
      };
    },
    [horizontal, left, right]
  );

  const handleGlobalPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!dragging || !dragStartRef.current) return;
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;

      const max = horizontal ? rect.width : rect.height;
      const { x: startX, left: startLeft, right: startRight } = dragStartRef.current;
      const currentPos = horizontal ? e.clientX : e.clientY;
      const delta = currentPos - startX;

      if (dragging === 'left') {
        const newLeft = Math.max(0, Math.min(startLeft + delta, startRight - MIN_GAP));
        setLeft(newLeft);
      } else {
        const newRight = Math.min(max, Math.max(startRight + delta, startLeft + MIN_GAP));
        setRight(newRight);
      }
    },
    [dragging, horizontal]
  );

  const handlePointerUp = useCallback(() => {
    setDragging(null);
    dragStartRef.current = null;
  }, []);

  const handleAdjust = useCallback(
    (side: 'left' | 'right', deltaDevicePixels: number) => {
      const max = horizontal ? bounds.width : bounds.height;
      const cssDelta = deltaDevicePixels / devicePixelRatio;
      if (side === 'left') {
        setLeft((l) => Math.max(0, Math.min(l + cssDelta, right - MIN_GAP)));
      } else {
        setRight((r) => Math.min(max, Math.max(r + cssDelta, left + MIN_GAP)));
      }
    },
    [horizontal, bounds.width, bounds.height, left, right, devicePixelRatio]
  );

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

  const measuredPixels = Math.max(
    0,
    (right - left) - (mode === 'diameter' ? BORDER_WIDTH : BORDER_WIDTH * 2)
  );
  const measuredMm = pxToMm(measuredPixels, mmPerPixel);

  const angleDeg = (() => {
    let d = Math.abs(angleArm2 - angleArm1);
    if (d > 180) d = 360 - d;
    return d;
  })();

  const handleAnglePointerDown = useCallback((e: React.PointerEvent, arm: 'arm1' | 'arm2') => {
    e.preventDefault();
    e.stopPropagation();
    containerRef.current?.setPointerCapture(e.pointerId);
    setAngleDragging(arm);
  }, []);

  const handleAnglePointerMove = useCallback(
    (e: PointerEvent) => {
      if (!angleDragging) return;
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const angle = Math.atan2(y - cy, x - cx);
      const deg = ((angle * 180) / Math.PI + 90 + 360) % 360;
      if (angleDragging === 'arm1') {
        setAngleArm1(deg);
      } else {
        setAngleArm2(deg);
      }
    },
    [angleDragging]
  );

  const handleAnglePointerUp = useCallback(() => {
    setAngleDragging(null);
  }, []);

  useEffect(() => {
    if (angleDragging) {
      document.addEventListener('pointermove', handleAnglePointerMove, { capture: true });
      document.addEventListener('pointerup', handleAnglePointerUp, { capture: true });
      document.addEventListener('pointercancel', handleAnglePointerUp, { capture: true });
      return () => {
        document.removeEventListener('pointermove', handleAnglePointerMove, { capture: true });
        document.removeEventListener('pointerup', handleAnglePointerUp, { capture: true });
        document.removeEventListener('pointercancel', handleAnglePointerUp, { capture: true });
      };
    }
  }, [angleDragging, handleAnglePointerMove, handleAnglePointerUp]);

  const handleSave = useCallback(() => {
    const name = saveName.trim() || `m${Date.now()}`;
    if (mode === 'angle') {
      onSaveVariable(name, angleDeg, '°', 'angle');
    } else {
      onSaveVariable(name, measuredMm, 'mm', 'length');
    }
    setSavedMessage(`Saved as ${name}`);
    setSaveName('');
    setTimeout(() => setSavedMessage(null), 2000);
  }, [saveName, mode, angleDeg, measuredMm, onSaveVariable]);

  const displayValue = mode === 'angle' ? angleDeg : measuredMm;
  const displayUnit = mode === 'angle' ? '°' : 'mm';
  const displayLabel =
    mode === 'diameter'
      ? `Ø ${measuredMm.toFixed(2)} mm (r: ${(measuredMm / 2).toFixed(2)} mm)`
      : mode === 'angle'
        ? `${angleDeg.toFixed(1)}°`
        : `${measuredMm.toFixed(2)} mm`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/90">
      <div className="flex-shrink-0 p-2 sm:p-4 flex flex-col gap-2 sm:gap-3 bg-[#1a1a1a] border-b border-[#333]">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <div className="min-w-0">
            <h3 className="text-white font-mono text-base sm:text-lg">Measure</h3>
            <p className="text-[#888] text-xs sm:text-sm mt-0.5 sm:mt-1 hidden sm:block">
              Drag the bars to align with the edges. Save as variable for reuse.
            </p>
          </div>
          <div className="flex gap-1.5 sm:gap-2 flex-wrap">
            {(['horizontal', 'vertical', 'diameter', 'angle'] as const).map((m) => (
              <label key={m} className="flex items-center gap-1.5 sm:gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="measureMode"
                  checked={mode === m}
                  onChange={() => setMode(m)}
                  className="accent-[#555]"
                />
                <span className="text-white text-xs sm:text-sm capitalize">{m}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
          <span className="font-mono text-[#4a9eff] text-sm sm:text-lg font-medium min-w-[6rem] sm:min-w-[8rem]">
            {displayLabel}
          </span>
          {mode !== 'angle' && (
            <span className="font-mono text-[#555] text-xs sm:text-sm">
              ({Math.round(measuredPixels * devicePixelRatio).toFixed(0)} px)
            </span>
          )}
          {mode !== 'angle' && (
            <div className="flex items-center gap-1 sm:hidden">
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
          )}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <input
              type="text"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Variable name"
              className="bg-[#0a0a0a] border border-[#333] text-white font-mono px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-xs sm:text-sm w-20 sm:w-28 focus:outline-none focus:border-[#555]"
            />
            <button
              onClick={handleSave}
              className="px-2 sm:px-3 py-0.5 sm:py-1 rounded bg-[#333] hover:bg-[#444] text-white font-mono text-xs sm:text-sm"
            >
              Save
            </button>
          </div>
          {savedMessage && (
            <span className="font-mono text-green-500 text-xs sm:text-sm">{savedMessage}</span>
          )}
          <button
            onClick={onClose}
            className="ml-auto px-3 sm:px-4 py-1.5 sm:py-2 rounded bg-[#333] hover:bg-[#444] text-white font-mono text-xs sm:text-sm"
          >
            Done
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="flex-1 relative overflow-hidden"
        style={{ touchAction: 'none' }}
        onPointerUp={mode === 'angle' ? handleAnglePointerUp : handlePointerUp}
        onPointerLeave={mode !== 'angle' ? handlePointerUp : undefined}
      >
        {mode === 'angle' ? (
          <AngleMeasureUI
            bounds={bounds}
            arm1={angleArm1}
            arm2={angleArm2}
            onArm1Down={(e) => handleAnglePointerDown(e, 'arm1')}
            onArm2Down={(e) => handleAnglePointerDown(e, 'arm2')}
          />
        ) : mode === 'diameter' ? (
          <DiameterMeasureUI
            left={left}
            right={right}
            bounds={bounds}
            onPointerDown={handlePointerDown}
            onAdjust={handleAdjust}
            BAR_HIT_WIDTH={BAR_HIT_WIDTH}
            RED={RED}
            WHITE={WHITE}
          />
        ) : horizontal ? (
          <BarMeasureUI
            horizontal
            left={left}
            right={right}
            onPointerDown={handlePointerDown}
            onAdjust={handleAdjust}
            BAR_HIT_WIDTH={BAR_HIT_WIDTH}
            RED={RED}
            WHITE={WHITE}
          />
        ) : (
          <BarMeasureUI
            horizontal={false}
            left={left}
            right={right}
            onPointerDown={handlePointerDown}
            onAdjust={handleAdjust}
            BAR_HIT_WIDTH={BAR_HIT_WIDTH}
            RED={RED}
            WHITE={WHITE}
          />
        )}
      </div>
    </div>
  );
}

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
    <div
      className="absolute hidden sm:flex gap-2 sm:gap-1 z-20"
      style={container}
    >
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

function DiameterMeasureUI({
  left,
  right,
  bounds,
  onPointerDown,
  onAdjust,
  BAR_HIT_WIDTH,
  RED,
  WHITE,
}: {
  left: number;
  right: number;
  bounds: { width: number; height: number };
  onPointerDown: (e: React.PointerEvent, side: 'left' | 'right') => void;
  onAdjust: (side: 'left' | 'right', delta: number) => void;
  BAR_HIT_WIDTH: number;
  RED: string;
  WHITE: string;
}) {
  const cx = (left + right) / 2;
  const cy = bounds.height / 2;
  const radius = (right - left) / 2;

  return (
    <>
      <div className="absolute inset-0 bg-[#111]" />
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill={WHITE}
          stroke={RED}
          strokeWidth={8}
        />
      </svg>
      <IncDecButtons side="left" onAdjust={onAdjust} horizontal pos={left} />
      <IncDecButtons side="right" onAdjust={onAdjust} horizontal pos={right} />
      <div
        className="absolute top-0 bottom-0 cursor-ew-resize z-10"
        style={{ left: left - BAR_HIT_WIDTH / 2, width: BAR_HIT_WIDTH }}
        onPointerDown={(e) => onPointerDown(e, 'left')}
      />
      <div
        className="absolute top-0 bottom-0 cursor-ew-resize z-10"
        style={{ left: right - BAR_HIT_WIDTH / 2, width: BAR_HIT_WIDTH }}
        onPointerDown={(e) => onPointerDown(e, 'right')}
      />
    </>
  );
}

function BarMeasureUI({
  horizontal,
  left,
  right,
  onPointerDown,
  onAdjust,
  BAR_HIT_WIDTH,
  RED,
  WHITE,
}: {
  horizontal: boolean;
  left: number;
  right: number;
  onPointerDown: (e: React.PointerEvent, side: 'left' | 'right') => void;
  onAdjust: (side: 'left' | 'right', delta: number) => void;
  BAR_HIT_WIDTH: number;
  RED: string;
  WHITE: string;
}) {
  if (horizontal) {
    return (
      <>
        <div className="absolute top-0 bottom-0 bg-[#111]" style={{ left: 0, width: left }} />
        <div
          className="absolute top-0 bottom-0 bg-white border-x-[8px] z-0"
          style={{ left, width: right - left, borderColor: RED }}
        />
        <IncDecButtons side="left" onAdjust={onAdjust} horizontal pos={left} />
        <IncDecButtons side="right" onAdjust={onAdjust} horizontal pos={right} />
        <div
          className="absolute top-0 bottom-0 cursor-ew-resize z-10"
          style={{ left: left - BAR_HIT_WIDTH / 2, width: BAR_HIT_WIDTH }}
          onPointerDown={(e) => onPointerDown(e, 'left')}
        />
        <div
          className="absolute top-0 bottom-0 cursor-ew-resize z-10"
          style={{ left: right - BAR_HIT_WIDTH / 2, width: BAR_HIT_WIDTH }}
          onPointerDown={(e) => onPointerDown(e, 'right')}
        />
        <div className="absolute top-0 bottom-0 bg-[#111]" style={{ left: right, right: 0 }} />
      </>
    );
  }
  return (
    <>
      <div className="absolute left-0 right-0 bg-[#111]" style={{ top: 0, height: left }} />
      <div
        className="absolute left-0 right-0 bg-white border-y-[8px] z-0"
        style={{ top: left, height: right - left, borderColor: RED }}
      />
      <IncDecButtons side="left" onAdjust={onAdjust} horizontal={false} pos={left} />
      <IncDecButtons side="right" onAdjust={onAdjust} horizontal={false} pos={right} />
      <div
        className="absolute left-0 right-0 cursor-ns-resize z-10"
        style={{ top: left - BAR_HIT_WIDTH / 2, height: BAR_HIT_WIDTH }}
        onPointerDown={(e) => onPointerDown(e, 'left')}
      />
      <div
        className="absolute left-0 right-0 cursor-ns-resize z-10"
        style={{ top: right - BAR_HIT_WIDTH / 2, height: BAR_HIT_WIDTH }}
        onPointerDown={(e) => onPointerDown(e, 'right')}
      />
      <div className="absolute left-0 right-0 bg-[#111]" style={{ top: right, bottom: 0 }} />
    </>
  );
}

function AngleMeasureUI({
  bounds,
  arm1,
  arm2,
  onArm1Down,
  onArm2Down,
}: {
  bounds: { width: number; height: number };
  arm1: number;
  arm2: number;
  onArm1Down: (e: React.PointerEvent) => void;
  onArm2Down: (e: React.PointerEvent) => void;
}) {
  const cx = bounds.width / 2;
  const cy = bounds.height / 2;
  const radius = Math.min(bounds.width, bounds.height) * 0.4;
  const toRad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(toRad(arm1));
  const y1 = cy + radius * Math.sin(toRad(arm1));
  const x2 = cx + radius * Math.cos(toRad(arm2));
  const y2 = cy + radius * Math.sin(toRad(arm2));

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      style={{ touchAction: 'none', pointerEvents: 'auto' }}
    >
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="none"
        stroke="#333"
        strokeWidth={2}
        strokeDasharray="4 4"
      />
      <line x1={cx} y1={cy} x2={x1} y2={y1} stroke={RED} strokeWidth={4} />
      <line x1={cx} y1={cy} x2={x2} y2={y2} stroke={RED} strokeWidth={4} />
      <circle
        cx={x1}
        cy={y1}
        r={28}
        fill={WHITE}
        stroke={RED}
        strokeWidth={3}
        style={{ cursor: 'grab', touchAction: 'none' }}
        onPointerDown={onArm1Down}
      />
      <circle
        cx={x2}
        cy={y2}
        r={28}
        fill={WHITE}
        stroke={RED}
        strokeWidth={3}
        style={{ cursor: 'grab', touchAction: 'none' }}
        onPointerDown={onArm2Down}
      />
    </svg>
  );
}
