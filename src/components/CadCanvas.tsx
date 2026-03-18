import { useRef, useCallback, useState, useEffect } from 'react';
import { mmToPx } from '../utils/dimensions';
import type { Circle, Rectangle } from '../types';
import { DEFAULT_FILL, DEFAULT_STROKE, getShapeZIndex } from '../types';

interface CadCanvasProps {
  circles: Circle[];
  rectangles: Rectangle[];
  mmPerPixel: number;
  showGrid: boolean;
  snapToGrid: boolean;
  gridSizeMm: number;
  canvasWidth: number;
  canvasHeight: number;
  view: { panX: number; panY: number; zoom: number };
  selectedIds: Set<string>;
  onSelect: (ids: Set<string>) => void;
  onCanvasClick: (worldX: number, worldY: number, shapeType: 'circle' | 'rectangle') => void;
  onEditCircle: (circle: Circle) => void;
  onEditRectangle: (rect: Rectangle) => void;
  onMoveShapes: (updates: Map<string, { x: number; y: number }>) => void;
  onBringToFront: (shapeId: string) => void;
  onPan: (dx: number, dy: number) => void;
  placingCircleAt: { x: number; y: number } | null;
  placingRectAt: { x: number; y: number } | null;
  editingCircleId: string | null;
  editingRectId: string | null;
  dimensionInputValue: string;
  dimensionInputValue2: string;
  lengthVariableNames?: string[];
  onDimensionInputChange: (value: string) => void;
  onDimensionInputChange2: (value: string) => void;
  onDimensionConfirm: () => void;
  onDimensionCancel: () => void;
  dimensionInputRef: React.RefObject<HTMLInputElement>;
  tool: 'select' | 'circle' | 'rectangle';
  editingFillColor: string;
  editingStrokeColor: string;
  onEditingFillColorChange: (color: string) => void;
  onEditingStrokeColorChange: (color: string) => void;
}

function snap(value: number, gridSize: number): number {
  return Math.round(value / gridSize) * gridSize;
}

export function CadCanvas({
  circles,
  rectangles,
  mmPerPixel,
  showGrid,
  snapToGrid,
  gridSizeMm,
  canvasWidth,
  canvasHeight,
  view,
  selectedIds,
  onSelect,
  onCanvasClick,
  onEditCircle,
  onEditRectangle,
  onMoveShapes,
  onBringToFront,
  onPan,
  placingCircleAt,
  placingRectAt,
  editingCircleId,
  editingRectId,
  dimensionInputValue,
  dimensionInputValue2,
  lengthVariableNames = [],
  onDimensionInputChange,
  onDimensionInputChange2,
  onDimensionConfirm,
  onDimensionCancel,
  dimensionInputRef,
  tool,
  editingFillColor,
  editingStrokeColor,
  onEditingFillColorChange,
  onEditingStrokeColorChange,
}: CadCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: canvasWidth, height: canvasHeight });
  const [isPanning, setIsPanning] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{
    worldX: number;
    worldY: number;
    initialCenters: Map<string, { x: number; y: number }>;
  } | null>(null);
  const [lastPan, setLastPan] = useState<{ x: number; y: number } | null>(null);
  const touchEmptyStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setContainerSize((prev) => {
        if (prev.width === rect.width && prev.height === rect.height) return prev;
        return { width: rect.width, height: rect.height };
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [canvasWidth, canvasHeight]);

  const originX = containerSize.width / 2;
  const originY = containerSize.height / 2;

  const worldToScreen = useCallback(
    (worldX: number, worldY: number) => ({
      x: worldX * view.zoom + originX + view.panX,
      y: worldY * view.zoom + originY + view.panY,
    }),
    [originX, originY, view]
  );

  const getPointerCoords = useCallback(
    (e: { clientX: number; clientY: number }) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0, originX: 0, originY: 0 };
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        originX: rect.width / 2,
        originY: rect.height / 2,
      };
    },
    []
  );

  const findAllShapesAt = useCallback(
    (worldX: number, worldY: number): Array<{ type: 'circle'; shape: Circle } | { type: 'rectangle'; shape: Rectangle }> => {
      const hits: Array<{ type: 'circle'; shape: Circle } | { type: 'rectangle'; shape: Rectangle }> = [];
      for (const circle of circles) {
        const radius = mmToPx(circle.diameterMm / 2, mmPerPixel);
        const dx = worldX - circle.centerX;
        const dy = worldY - circle.centerY;
        if (dx * dx + dy * dy <= radius * radius) hits.push({ type: 'circle', shape: circle });
      }
      for (const rect of rectangles) {
        const hw = mmToPx(rect.widthMm / 2, mmPerPixel);
        const hh = mmToPx(rect.heightMm / 2, mmPerPixel);
        const dx = Math.abs(worldX - rect.centerX);
        const dy = Math.abs(worldY - rect.centerY);
        if (dx <= hw && dy <= hh) hits.push({ type: 'rectangle', shape: rect });
      }
      return hits.sort((a, b) => getShapeZIndex(b.shape) - getShapeZIndex(a.shape));
    },
    [circles, rectangles, mmPerPixel]
  );

  const findShapeAt = useCallback(
    (worldX: number, worldY: number): { type: 'circle'; shape: Circle } | { type: 'rectangle'; shape: Rectangle } | null => {
      const hits = findAllShapesAt(worldX, worldY);
      return hits[0] ?? null;
    },
    [findAllShapesAt]
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as Element).closest('input')) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    e.preventDefault();
    const { x: screenX, y: screenY, originX: ox, originY: oy } = getPointerCoords(e);
    const worldX = (screenX - ox - view.panX) / view.zoom;
    const worldY = (screenY - oy - view.panY) / view.zoom;
    const isTouch = e.pointerType === 'touch';

    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      setIsPanning(true);
      setLastPan({ x: screenX, y: screenY });
      return;
    }

    if (e.button === 0 || isTouch) {
      const hit = findShapeAt(worldX, worldY);
      if (tool === 'select') {
        if (hit) {
          touchEmptyStartRef.current = null;
          if (selectedIds.has(hit.shape.id)) {
            onBringToFront(hit.shape.id);
            setIsDragging(true);
            const initialCenters = new Map<string, { x: number; y: number }>();
            circles.forEach((c) => {
              if (selectedIds.has(c.id)) initialCenters.set(c.id, { x: c.centerX, y: c.centerY });
            });
            rectangles.forEach((r) => {
              if (selectedIds.has(r.id)) initialCenters.set(r.id, { x: r.centerX, y: r.centerY });
            });
            dragStartRef.current = { worldX, worldY, initialCenters };
          } else {
            onSelect(new Set([hit.shape.id]));
            onBringToFront(hit.shape.id);
          }
        } else {
          if (isTouch) {
            touchEmptyStartRef.current = { x: screenX, y: screenY };
          }
          onSelect(new Set());
        }
      } else if (tool === 'circle' && !placingCircleAt && !editingCircleId) {
        const circle = hit?.type === 'circle' ? hit.shape : null;
        if (circle) {
          onBringToFront(circle.id);
          onEditCircle(circle);
        }
        else {
          let wx = worldX, wy = worldY;
          if (snapToGrid) {
            const gridPx = Math.max(0.5, mmToPx(gridSizeMm, mmPerPixel));
            wx = snap(wx, gridPx);
            wy = snap(wy, gridPx);
          }
          onCanvasClick(wx, wy, 'circle');
        }
      } else if (tool === 'rectangle' && !placingRectAt && !editingRectId) {
        const rect = hit?.type === 'rectangle' ? hit.shape : null;
        if (rect) {
          onBringToFront(rect.id);
          onEditRectangle(rect);
        }
        else {
          let wx = worldX, wy = worldY;
          if (snapToGrid) {
            const gridPx = Math.max(0.5, mmToPx(gridSizeMm, mmPerPixel));
            wx = snap(wx, gridPx);
            wy = snap(wy, gridPx);
          }
          onCanvasClick(wx, wy, 'rectangle');
        }
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const { x: screenX, y: screenY, originX: ox, originY: oy } = getPointerCoords(e);
    const worldX = (screenX - ox - view.panX) / view.zoom;
    const worldY = (screenY - oy - view.panY) / view.zoom;

    if (touchEmptyStartRef.current && !isPanning && !isDragging) {
      const dx = screenX - touchEmptyStartRef.current.x;
      const dy = screenY - touchEmptyStartRef.current.y;
      if (Math.sqrt(dx * dx + dy * dy) > 8) {
        setIsPanning(true);
        setLastPan({ x: screenX, y: screenY });
        touchEmptyStartRef.current = null;
      }
    }

    if (isPanning && lastPan) {
      onPan(screenX - lastPan.x, screenY - lastPan.y);
      setLastPan({ x: screenX, y: screenY });
    } else if (isDragging && dragStartRef.current && selectedIds.size > 0) {
      const { worldX: startX, worldY: startY, initialCenters } = dragStartRef.current;
      const totalDx = worldX - startX;
      const totalDy = worldY - startY;
      const gridPx = snapToGrid ? Math.max(0.5, mmToPx(gridSizeMm, mmPerPixel)) : 0;
      const updates = new Map<string, { x: number; y: number }>();
      initialCenters.forEach((pos, id) => {
        let nx = pos.x + totalDx;
        let ny = pos.y + totalDy;
        if (gridPx > 0) {
          nx = snap(nx, gridPx);
          ny = snap(ny, gridPx);
        }
        updates.set(id, { x: nx, y: ny });
      });
      onMoveShapes(updates);
    }
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    setIsDragging(false);
    dragStartRef.current = null;
    setLastPan(null);
    touchEmptyStartRef.current = null;
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    if (placingCircleAt || placingRectAt || editingCircleId || editingRectId) return;
    const { x: screenX, y: screenY, originX: ox, originY: oy } = getPointerCoords(e);
    const worldX = (screenX - ox - view.panX) / view.zoom;
    const worldY = (screenY - oy - view.panY) / view.zoom;
    const hit = findShapeAt(worldX, worldY);
    if (hit) {
      onBringToFront(hit.shape.id);
      if (hit.type === 'circle') onEditCircle(hit.shape);
      else onEditRectangle(hit.shape);
    }
  };

  const isCircleMode = placingCircleAt || editingCircleId;

  const inputAnchor = placingCircleAt
    ? worldToScreen(placingCircleAt.x, placingCircleAt.y)
    : placingRectAt
      ? worldToScreen(placingRectAt.x, placingRectAt.y)
      : editingCircleId
        ? circles.find((c) => c.id === editingCircleId)
          ? worldToScreen(
              circles.find((c) => c.id === editingCircleId)!.centerX,
              circles.find((c) => c.id === editingCircleId)!.centerY
            )
          : null
        : editingRectId
          ? rectangles.find((r) => r.id === editingRectId)
            ? worldToScreen(
                rectangles.find((r) => r.id === editingRectId)!.centerX,
                rectangles.find((r) => r.id === editingRectId)!.centerY
              )
            : null
          : null;

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 select-none"
      style={{
        touchAction: 'none',
        cursor: isPanning ? 'grabbing' : isDragging ? 'move' : tool === 'circle' || tool === 'rectangle' ? 'crosshair' : 'default',
        backgroundImage: showGrid
          ? `linear-gradient(rgba(80,80,80,0.35) 1px, transparent 1px),
             linear-gradient(90deg, rgba(80,80,80,0.35) 1px, transparent 1px)`
          : undefined,
        backgroundSize: showGrid ? `${mmToPx(gridSizeMm, mmPerPixel)}px ${mmToPx(gridSizeMm, mmPerPixel)}px` : undefined,
        backgroundPosition: `${originX + view.panX}px ${originY + view.panY}px`,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={handleDoubleClick}
    >
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        width={containerSize.width}
        height={containerSize.height}
      >
        <g transform={`translate(${originX + view.panX}, ${originY + view.panY})`}>
          <line x1={0} y1={0} x2={24} y2={0} stroke="#666" strokeWidth={1} />
          <line x1={0} y1={0} x2={0} y2={24} stroke="#666" strokeWidth={1} />
          <line x1={0} y1={0} x2={-24} y2={0} stroke="#555" strokeWidth={1} />
          <line x1={0} y1={0} x2={0} y2={-24} stroke="#555" strokeWidth={1} />
          <circle cx={0} cy={0} r={3} fill="#777" />
          <text x={28} y={14} fill="#888" style={{ fontSize: 10, fontFamily: 'monospace' }}>0,0</text>

          {(() => {
            type ShapeItem = { type: 'circle'; shape: Circle } | { type: 'rectangle'; shape: Rectangle };
            const shapes: ShapeItem[] = [
              ...circles.map((shape) => ({ type: 'circle' as const, shape })),
              ...rectangles.map((shape) => ({ type: 'rectangle' as const, shape })),
            ].sort((a, b) => getShapeZIndex(a.shape) - getShapeZIndex(b.shape));
            return shapes.map((item) => {
              if (item.type === 'circle') {
                const circle = item.shape;
                const rPx = mmToPx(circle.diameterMm / 2, mmPerPixel);
                const isSelected = selectedIds.has(circle.id);
                const fill = circle.fillColor ?? DEFAULT_FILL;
                const stroke = circle.strokeColor ?? DEFAULT_STROKE;
                return (
                  <g key={circle.id}>
                    <circle
                      cx={circle.centerX}
                      cy={circle.centerY}
                      r={rPx}
                      fill={fill}
                      stroke={isSelected ? '#4a9eff' : stroke}
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    {isSelected && (
                      <circle cx={circle.centerX} cy={circle.centerY} r={6} fill="#4a9eff" stroke="#fff" strokeWidth={1} />
                    )}
                  </g>
                );
              } else {
                const rect = item.shape;
                const hw = mmToPx(rect.widthMm / 2, mmPerPixel);
                const hh = mmToPx(rect.heightMm / 2, mmPerPixel);
                const rx = rect.cornerRadiusMm != null ? mmToPx(rect.cornerRadiusMm, mmPerPixel) : 0;
                const isSelected = selectedIds.has(rect.id);
                const fill = rect.fillColor ?? DEFAULT_FILL;
                const stroke = rect.strokeColor ?? DEFAULT_STROKE;
                return (
                  <g key={rect.id}>
                    <rect
                      x={rect.centerX - hw}
                      y={rect.centerY - hh}
                      width={hw * 2}
                      height={hh * 2}
                      rx={rx}
                      ry={rx}
                      fill={fill}
                      stroke={isSelected ? '#4a9eff' : stroke}
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    {isSelected && (
                      <circle cx={rect.centerX} cy={rect.centerY} r={6} fill="#4a9eff" stroke="#fff" strokeWidth={1} />
                    )}
                  </g>
                );
              }
            });
          })()}

          {placingCircleAt && (
            <circle cx={placingCircleAt.x} cy={placingCircleAt.y} r={4} fill="#888" stroke="#aaa" strokeWidth={1} />
          )}
          {placingRectAt && (
            <circle cx={placingRectAt.x} cy={placingRectAt.y} r={4} fill="#888" stroke="#aaa" strokeWidth={1} />
          )}
        </g>
      </svg>

      {inputAnchor && (
        <div
          className="absolute pointer-events-auto"
          style={{
            left: Math.min(Math.max(inputAnchor.x + 12, 8), containerSize.width - 220),
            top: Math.min(Math.max(inputAnchor.y + 12, 8), containerSize.height - 80),
          }}
        >
          <div className="flex items-center gap-2 bg-[#1a1a1a] border border-[#444] rounded px-2 py-1 shadow-lg flex-wrap">
            <datalist id="dimension-vars">
              {lengthVariableNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            {isCircleMode ? (
              <>
                <label className="font-mono text-xs text-[#888]">Diameter:</label>
                <input
                  ref={dimensionInputRef}
                  type="text"
                  value={dimensionInputValue}
                  onChange={(e) => onDimensionInputChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onDimensionConfirm();
                    if (e.key === 'Escape') onDimensionCancel();
                  }}
                  placeholder="mm or variable"
                  list="dimension-vars"
                  inputMode="decimal"
                  className="bg-[#0a0a0a] border border-[#333] text-white font-mono w-20 min-h-[36px] px-2 py-1.5 rounded text-sm focus:outline-none focus:border-[#555]"
                  autoFocus
                />
                <span className="font-mono text-xs text-[#555]">mm</span>
              </>
            ) : (
              <>
                <label className="font-mono text-xs text-[#888]">W:</label>
                <input
                  ref={dimensionInputRef}
                  type="text"
                  value={dimensionInputValue}
                  onChange={(e) => onDimensionInputChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onDimensionConfirm();
                    if (e.key === 'Escape') onDimensionCancel();
                  }}
                  placeholder="mm or variable"
                  list="dimension-vars"
                  inputMode="decimal"
                  className="bg-[#0a0a0a] border border-[#333] text-white font-mono w-16 min-h-[36px] px-2 py-1.5 rounded text-sm focus:outline-none focus:border-[#555]"
                  autoFocus
                />
                <label className="font-mono text-xs text-[#888]">H:</label>
                <input
                  type="text"
                  value={dimensionInputValue2}
                  onChange={(e) => onDimensionInputChange2(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onDimensionConfirm();
                    if (e.key === 'Escape') onDimensionCancel();
                  }}
                  placeholder="mm or variable"
                  list="dimension-vars"
                  inputMode="decimal"
                  className="bg-[#0a0a0a] border border-[#333] text-white font-mono w-16 min-h-[36px] px-2 py-1.5 rounded text-sm focus:outline-none focus:border-[#555]"
                />
                <span className="font-mono text-xs text-[#555]">mm</span>
              </>
            )}
            <label className="font-mono text-xs text-[#888] ml-1">Fill:</label>
            <input
              type="color"
              value={editingFillColor}
              onChange={(e) => onEditingFillColorChange(e.target.value)}
              className="w-10 h-8 sm:w-8 sm:h-6 cursor-pointer bg-transparent border border-[#333] rounded"
            />
            <label className="font-mono text-xs text-[#888]">Stroke:</label>
            <input
              type="color"
              value={editingStrokeColor}
              onChange={(e) => onEditingStrokeColorChange(e.target.value)}
              className="w-10 h-8 sm:w-8 sm:h-6 cursor-pointer bg-transparent border border-[#333] rounded"
            />
          </div>
        </div>
      )}
    </div>
  );
}
