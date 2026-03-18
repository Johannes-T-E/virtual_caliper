import { useState, useRef, useEffect, useCallback } from 'react';
import { useScreenCalibration } from './hooks/useScreenCalibration';
import { useVariables } from './hooks/useVariables';
import { useViewTransform } from './hooks/useViewTransform';
import { CalibrationPanel } from './components/CalibrationPanel';
import { CreditCardMeasureOverlay } from './components/CreditCardMeasureOverlay';
import { MeasureOverlay } from './components/MeasureOverlay';
import { ZoomWarning } from './components/ZoomWarning';
import { Ruler, VERTICAL_RULER_WIDTH, type RulerUnit } from './components/Ruler';
import { Canvas } from './components/Canvas';
import { CadCanvas } from './components/CadCanvas';
import type { Circle, Rectangle } from './types';
import { DEFAULT_FILL, DEFAULT_STROKE, getNextZIndex } from './types';
import { PRESETS } from './presets';
import { PresetPanel } from './components/PresetPanel';
import { VariablesPanel } from './components/VariablesPanel';

type Tool = 'ruler' | 'select' | 'circle' | 'rectangle';

const GRID_STORAGE_KEY = 'measuring-app-grid-mm';
const RULER_UNIT_STORAGE_KEY = 'measuring-app-ruler-unit';

function loadGridSizeMm(): number {
  try {
    const stored = localStorage.getItem(GRID_STORAGE_KEY);
    if (stored) {
      const n = Math.round(parseFloat(stored));
      if (!isNaN(n) && n >= 1) return n;
    }
  } catch {
    // ignore
  }
  return 5;
}

function loadRulerUnit(): RulerUnit {
  try {
    const stored = localStorage.getItem(RULER_UNIT_STORAGE_KEY);
    if (stored === 'mm' || stored === 'cm') return stored;
  } catch {
    // ignore
  }
  return 'mm';
}

function generateId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function switchToSelect(
  setTool: (t: Tool) => void,
  clearPlacement: () => void,
  clearEditing: () => void
) {
  setTool('select');
  clearPlacement();
  clearEditing();
}

function App() {
  const calibration = useScreenCalibration();
  const viewTransform = useViewTransform();
  const { variables, addVariable, removeVariable } = useVariables();

  const resolveDimensionValue = useCallback(
    (input: string): number | null => {
      const trimmed = input.trim();
      if (!trimmed) return null;
      const v = variables.find((x) => x.name === trimmed);
      if (v && v.type === 'length') return v.value;
      const num = parseFloat(trimmed);
      return isNaN(num) ? null : num;
    },
    [variables]
  );
  const [tool, setTool] = useState<Tool>('select');
  const [showGrid, setShowGrid] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [gridSizeMm, setGridSizeMm] = useState(loadGridSizeMm);
  const [rulerUnit, setRulerUnit] = useState<'mm' | 'cm'>(loadRulerUnit);

  useEffect(() => {
    localStorage.setItem(GRID_STORAGE_KEY, gridSizeMm.toString());
  }, [gridSizeMm]);

  useEffect(() => {
    localStorage.setItem(RULER_UNIT_STORAGE_KEY, rulerUnit);
  }, [rulerUnit]);
  const [circles, setCircles] = useState<Circle[]>([]);
  const [rectangles, setRectangles] = useState<Rectangle[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [placingCircleAt, setPlacingCircleAt] = useState<{ x: number; y: number } | null>(null);
  const [placingRectAt, setPlacingRectAt] = useState<{ x: number; y: number } | null>(null);
  const [editingCircleId, setEditingCircleId] = useState<string | null>(null);
  const [editingRectId, setEditingRectId] = useState<string | null>(null);
  const [dimensionInputValue, setDimensionInputValue] = useState('');
  const [dimensionInputValue2, setDimensionInputValue2] = useState('');
  const [editingFillColor, setEditingFillColor] = useState(DEFAULT_FILL);
  const [editingStrokeColor, setEditingStrokeColor] = useState(DEFAULT_STROKE);
  const dimensionInputRef = useRef<HTMLInputElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [isMeasuringCreditCard, setIsMeasuringCreditCard] = useState(false);
  const [isMeasuringRuler, setIsMeasuringRuler] = useState(false);
  const [rulerKnownMm, setRulerKnownMm] = useState(100);
  const [isMeasureOverlayOpen, setIsMeasureOverlayOpen] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    let rafId: number | undefined;
    const updateSize = () => {
      rafId = requestAnimationFrame(() => {
        if (el) {
          const rect = el.getBoundingClientRect();
          setCanvasSize((prev) => {
            if (prev.width === rect.width && prev.height === rect.height) return prev;
            return { width: rect.width, height: rect.height };
          });
        }
      });
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => {
      if (rafId !== undefined) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  const { mmPerPixel } = calibration;

  const clearPlacement = useCallback(() => {
    setPlacingCircleAt(null);
    setPlacingRectAt(null);
  }, []);

  const clearEditing = useCallback(() => {
    setEditingCircleId(null);
    setEditingRectId(null);
    setDimensionInputValue('');
    setDimensionInputValue2('');
    setEditingFillColor(DEFAULT_FILL);
    setEditingStrokeColor(DEFAULT_STROKE);
  }, []);

  const handleInsertPreset = useCallback(
    (preset: (typeof PRESETS)[number]) => {
      const nextZ = getNextZIndex(circles, rectangles);
      if (preset.type === 'circle') {
        setCircles((prev) => [
          ...prev,
          {
            id: generateId('circle'),
            centerX: 0,
            centerY: 0,
            diameterMm: preset.diameterMm,
            zIndex: nextZ,
            fillColor: DEFAULT_FILL,
            strokeColor: DEFAULT_STROKE,
          },
        ]);
      } else {
        setRectangles((prev) => [
          ...prev,
          {
            id: generateId('rect'),
            centerX: 0,
            centerY: 0,
            widthMm: preset.widthMm,
            heightMm: preset.heightMm,
            cornerRadiusMm: preset.cornerRadiusMm,
            zIndex: nextZ,
            fillColor: DEFAULT_FILL,
            strokeColor: DEFAULT_STROKE,
          },
        ]);
      }
      setTool('select');
    },
    [circles, rectangles]
  );

  const handleCanvasClick = useCallback(
    (worldX: number, worldY: number, shapeType: 'circle' | 'rectangle') => {
      if (shapeType === 'circle' && tool === 'circle' && !placingCircleAt && !editingCircleId) {
        setPlacingCircleAt({ x: worldX, y: worldY });
        setDimensionInputValue('');
        setEditingFillColor(DEFAULT_FILL);
        setEditingStrokeColor(DEFAULT_STROKE);
        setTimeout(() => dimensionInputRef.current?.focus(), 0);
      } else if (shapeType === 'rectangle' && tool === 'rectangle' && !placingRectAt && !editingRectId) {
        setPlacingRectAt({ x: worldX, y: worldY });
        setDimensionInputValue('');
        setDimensionInputValue2('');
        setEditingFillColor(DEFAULT_FILL);
        setEditingStrokeColor(DEFAULT_STROKE);
        setTimeout(() => dimensionInputRef.current?.focus(), 0);
      }
    },
    [tool, placingCircleAt, placingRectAt, editingCircleId, editingRectId]
  );

  const handleEditCircle = useCallback((circle: Circle) => {
    setEditingCircleId(circle.id);
    setEditingRectId(null);
    setDimensionInputValue(circle.diameterMm.toString());
    setDimensionInputValue2('');
    setEditingFillColor(circle.fillColor ?? DEFAULT_FILL);
    setEditingStrokeColor(circle.strokeColor ?? DEFAULT_STROKE);
    setTimeout(() => dimensionInputRef.current?.focus(), 0);
  }, []);

  const handleEditRectangle = useCallback((rect: Rectangle) => {
    setEditingRectId(rect.id);
    setEditingCircleId(null);
    setDimensionInputValue(rect.widthMm.toString());
    setDimensionInputValue2(rect.heightMm.toString());
    setEditingFillColor(rect.fillColor ?? DEFAULT_FILL);
    setEditingStrokeColor(rect.strokeColor ?? DEFAULT_STROKE);
    setTimeout(() => dimensionInputRef.current?.focus(), 0);
  }, []);

  const handleDimensionRequest = useCallback(() => {
    if (selectedIds.size !== 1) return;
    const circle = circles.find((c) => c.id === Array.from(selectedIds)[0]);
    const rect = rectangles.find((r) => r.id === Array.from(selectedIds)[0]);
    if (circle) handleEditCircle(circle);
    else if (rect) handleEditRectangle(rect);
  }, [selectedIds, circles, rectangles, handleEditCircle, handleEditRectangle]);

  const handleMoveShapes = useCallback(
    (updates: Map<string, { x: number; y: number }>) => {
      setCircles((prev) =>
        prev.map((c) => {
          const pos = updates.get(c.id);
          return pos ? { ...c, centerX: pos.x, centerY: pos.y } : c;
        })
      );
      setRectangles((prev) =>
        prev.map((r) => {
          const pos = updates.get(r.id);
          return pos ? { ...r, centerX: pos.x, centerY: pos.y } : r;
        })
      );
    },
    []
  );

  const handleBringToFront = useCallback((shapeId: string) => {
    const nextZ = getNextZIndex(circles, rectangles);
    setCircles((prev) =>
      prev.map((c) => (c.id === shapeId ? { ...c, zIndex: nextZ } : c))
    );
    setRectangles((prev) =>
      prev.map((r) => (r.id === shapeId ? { ...r, zIndex: nextZ } : r))
    );
  }, [circles, rectangles]);

  const handleDimensionConfirm = useCallback(() => {
    const value = resolveDimensionValue(dimensionInputValue);
    const value2 = resolveDimensionValue(dimensionInputValue2);

    if (placingCircleAt) {
      if (value === null || value <= 0) return;
      const nextZ = getNextZIndex(circles, rectangles);
      setCircles((prev) => [
        ...prev,
        {
          id: generateId('circle'),
          centerX: placingCircleAt.x,
          centerY: placingCircleAt.y,
          diameterMm: value,
          zIndex: nextZ,
          fillColor: DEFAULT_FILL,
          strokeColor: DEFAULT_STROKE,
        },
      ]);
      setPlacingCircleAt(null);
      setTool('select');
    } else if (placingRectAt) {
      if (value === null || value <= 0 || value2 === null || value2 <= 0) return;
      const nextZ = getNextZIndex(circles, rectangles);
      setRectangles((prev) => [
        ...prev,
        {
          id: generateId('rect'),
          centerX: placingRectAt.x,
          centerY: placingRectAt.y,
          widthMm: value,
          heightMm: value2,
          zIndex: nextZ,
          fillColor: DEFAULT_FILL,
          strokeColor: DEFAULT_STROKE,
        },
      ]);
      setPlacingRectAt(null);
      setTool('select');
    } else if (editingCircleId) {
      if (value === null || value <= 0) return;
      setCircles((prev) =>
        prev.map((c) =>
          c.id === editingCircleId
            ? { ...c, diameterMm: value, fillColor: editingFillColor, strokeColor: editingStrokeColor }
            : c
        )
      );
      setEditingCircleId(null);
      setTool('select');
    } else if (editingRectId) {
      if (value === null || value <= 0 || value2 === null || value2 <= 0) return;
      setRectangles((prev) =>
        prev.map((r) =>
          r.id === editingRectId
            ? { ...r, widthMm: value, heightMm: value2, fillColor: editingFillColor, strokeColor: editingStrokeColor }
            : r
        )
      );
      setEditingRectId(null);
      setTool('select');
    }
    setDimensionInputValue('');
    setDimensionInputValue2('');
  }, [
    dimensionInputValue,
    dimensionInputValue2,
    resolveDimensionValue,
    editingFillColor,
    editingStrokeColor,
    placingCircleAt,
    placingRectAt,
    editingCircleId,
    editingRectId,
    circles,
    rectangles,
  ]);

  const handleDimensionCancel = useCallback(() => {
    clearPlacement();
    clearEditing();
    setTool('select');
  }, [clearPlacement, clearEditing]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.size === 0) return;
    setCircles((prev) => prev.filter((c) => !selectedIds.has(c.id)));
    setRectangles((prev) => prev.filter((r) => !selectedIds.has(r.id)));
    setSelectedIds(new Set());
    clearEditing();
  }, [selectedIds]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
      if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        handleDimensionRequest();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDimensionRequest, handleDeleteSelected]);

  const handleCreditCardMeasureComplete = useCallback(
    (measuredPixels: number, useWidth: boolean) => {
      calibration.setCalibrationFromCreditCard(measuredPixels, useWidth);
      setIsMeasuringCreditCard(false);
    },
    [calibration]
  );

  const handleRulerMeasureComplete = useCallback(
    (measuredPixels: number, _useWidth: boolean) => {
      calibration.setCalibrationFromRuler(measuredPixels, rulerKnownMm);
      setIsMeasuringRuler(false);
    },
    [calibration, rulerKnownMm]
  );

  return (
    <div className="h-full flex flex-col bg-[#0a0a0a] text-white overflow-hidden">
      <CalibrationPanel
        mode={calibration.mode}
        dimension={calibration.dimension}
        valueMm={calibration.valueMm}
        measuredKnownMm={calibration.measuredKnownMm}
        onSetCalibration={calibration.setCalibration}
        onStartCreditCardMeasure={() => setIsMeasuringCreditCard(true)}
        onStartRulerMeasure={(mm) => {
          setRulerKnownMm(mm);
          setIsMeasuringRuler(true);
        }}
        mmPerPixel={mmPerPixel}
        screenWidth={calibration.screenWidth}
        screenHeight={calibration.screenHeight}
        devicePixelRatio={calibration.devicePixelRatio}
        creditCardWidthMm={calibration.creditCardWidthMm}
        creditCardHeightMm={calibration.creditCardHeightMm}
      />
      {isMeasuringCreditCard && (
        <CreditCardMeasureOverlay
          onComplete={handleCreditCardMeasureComplete}
          onCancel={() => setIsMeasuringCreditCard(false)}
          knownWidthMm={calibration.creditCardWidthMm}
          knownHeightMm={calibration.creditCardHeightMm}
          devicePixelRatio={calibration.devicePixelRatio}
        />
      )}
      {isMeasuringRuler && (
        <CreditCardMeasureOverlay
          onComplete={handleRulerMeasureComplete}
          onCancel={() => setIsMeasuringRuler(false)}
          knownWidthMm={rulerKnownMm}
          knownHeightMm={rulerKnownMm}
          devicePixelRatio={calibration.devicePixelRatio}
          title="Calibrate with ruler"
          instructions="Place a ruler against the screen. Drag the bars to span the known length you entered, then click Apply."
        />
      )}
      {isMeasureOverlayOpen && mmPerPixel && (
        <MeasureOverlay
          onClose={() => setIsMeasureOverlayOpen(false)}
          mmPerPixel={mmPerPixel}
          onSaveVariable={addVariable}
          devicePixelRatio={calibration.devicePixelRatio}
        />
      )}

      <div className="relative">
        <ZoomWarning />
      </div>

      <div className="flex gap-0.5 sm:gap-1 p-1.5 sm:p-2 border-b border-[#333] items-center flex-wrap">
        <span className="font-mono text-xs text-[#555] mr-1 sm:mr-2">Tool:</span>
        <button
          onClick={() => {
            setTool('ruler');
            clearPlacement();
            clearEditing();
            setSelectedIds(new Set());
          }}
          className={`px-1.5 sm:px-3 py-1 sm:py-1.5 rounded font-mono text-xs sm:text-sm transition-colors ${
            tool === 'ruler' ? 'bg-[#333] text-white' : 'bg-[#111] text-[#888] hover:text-white'
          }`}
        >
          Ruler
        </button>
        <button
          onClick={() => switchToSelect(setTool, clearPlacement, clearEditing)}
          className={`px-1.5 sm:px-3 py-1 sm:py-1.5 rounded font-mono text-xs sm:text-sm transition-colors ${
            tool === 'select' ? 'bg-[#333] text-white' : 'bg-[#111] text-[#888] hover:text-white'
          }`}
          title="Select and move shapes"
        >
          Select
        </button>
        <button
          onClick={() => setTool('circle')}
          className={`px-1.5 sm:px-3 py-1 sm:py-1.5 rounded font-mono text-xs sm:text-sm transition-colors ${
            tool === 'circle' ? 'bg-[#333] text-white' : 'bg-[#111] text-[#888] hover:text-white'
          }`}
          title="Draw circles"
        >
          Circle
        </button>
        <button
          onClick={() => setTool('rectangle')}
          className={`px-1.5 sm:px-3 py-1 sm:py-1.5 rounded font-mono text-xs sm:text-sm transition-colors ${
            tool === 'rectangle' ? 'bg-[#333] text-white' : 'bg-[#111] text-[#888] hover:text-white'
          }`}
          title="Draw rectangles"
        >
          Rectangle
        </button>
        <button
          onClick={handleDimensionRequest}
          disabled={selectedIds.size !== 1}
          className="px-1.5 sm:px-3 py-1 sm:py-1.5 rounded font-mono text-xs sm:text-sm transition-colors bg-[#111] text-[#888] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed"
          title="Edit dimension of selected shape (D)"
        >
          Dimension [D]
        </button>
        <label className="flex items-center gap-1 sm:gap-2 ml-1 sm:ml-4 cursor-pointer">
          <input
            type="checkbox"
            checked={showGrid}
            onChange={(e) => setShowGrid(e.target.checked)}
            className="accent-[#555]"
          />
          <span className="font-mono text-xs text-[#555]">Grid</span>
        </label>
        <label className="flex items-center gap-1 sm:gap-2 ml-1 sm:ml-2 cursor-pointer">
          <input
            type="checkbox"
            checked={snapToGrid}
            onChange={(e) => setSnapToGrid(e.target.checked)}
            className="accent-[#555]"
          />
          <span className="font-mono text-xs text-[#555]">Snap</span>
        </label>
        <label className="flex items-center gap-1 sm:gap-2 ml-1 sm:ml-4 font-mono text-xs text-[#555]">
          <span>Grid:</span>
          <input
            type="number"
            min="1"
            max="1000"
            step="1"
            value={gridSizeMm}
            onChange={(e) => {
              const v = Math.round(parseFloat(e.target.value));
              if (!isNaN(v) && v >= 1) setGridSizeMm(v);
            }}
            className="w-10 sm:w-14 bg-[#0a0a0a] border border-[#333] text-white px-1 py-0.5 rounded text-xs focus:outline-none focus:border-[#555]"
          />
          <span>mm</span>
        </label>
        <label className="flex items-center gap-1 sm:gap-2 ml-1 sm:ml-4 font-mono text-xs text-[#555]">
          <span>Ruler:</span>
          <select
            value={rulerUnit}
            onChange={(e) => setRulerUnit(e.target.value as 'mm' | 'cm')}
            className="bg-[#0a0a0a] border border-[#333] text-white px-1 py-0.5 rounded text-xs focus:outline-none focus:border-[#555]"
          >
            <option value="mm">mm</option>
            <option value="cm">cm</option>
          </select>
        </label>
        <button
          onClick={() => setIsMeasureOverlayOpen(true)}
          disabled={!mmPerPixel}
          className="ml-1 sm:ml-2 px-1.5 sm:px-2 py-1 sm:py-1.5 rounded font-mono text-xs sm:text-sm transition-colors bg-[#111] text-[#888] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed"
          title="Measure length with adjustable bars"
        >
          Measure
        </button>
        <button
          onClick={viewTransform.resetView}
          className="ml-1 sm:ml-2 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded font-mono text-xs text-[#555] hover:text-white hover:bg-[#222] transition-colors"
          title="Reset pan to center"
        >
          Reset
        </button>
        <span className="font-mono text-xs text-[#444] ml-1 sm:ml-2 hidden sm:inline">
          Alt+drag: pan | Drag: move | D: dimension | Del: delete
        </span>
        <span className="font-mono text-[10px] sm:text-xs text-[#444] ml-1 sm:ml-2 sm:hidden">
          Drag: pan | D: dimension
        </span>
      </div>

      <div className="flex gap-0.5 sm:gap-1 p-1.5 sm:p-2 border-b border-[#333] items-center flex-wrap">
        <PresetPanel presets={PRESETS} onInsert={handleInsertPreset} />
      </div>

      <VariablesPanel variables={variables} onRemove={removeVariable} />

      <div className="flex-1 flex min-h-0">
        <div className="flex flex-col flex-1 min-w-0">
          {mmPerPixel && (
            <Ruler
              orientation="horizontal"
              lengthPx={VERTICAL_RULER_WIDTH + canvasSize.width}
              mmPerPixel={mmPerPixel}
              originOffsetPx={VERTICAL_RULER_WIDTH + canvasSize.width / 2 + viewTransform.view.panX}
              gridSizeMm={gridSizeMm}
              unit={rulerUnit}
            />
          )}
          <div className="flex flex-1 min-h-0">
            {mmPerPixel && (
              <Ruler
                orientation="vertical"
                lengthPx={canvasSize.height}
                mmPerPixel={mmPerPixel}
                originOffsetPx={canvasSize.height / 2 + viewTransform.view.panY}
                gridSizeMm={gridSizeMm}
                unit={rulerUnit}
              />
            )}
            <div ref={canvasRef} className="flex-1 min-w-0 min-h-0 flex flex-col">
              <Canvas>
                {mmPerPixel && (
                  <CadCanvas
                    circles={circles}
                    rectangles={rectangles}
                    mmPerPixel={mmPerPixel}
                    showGrid={showGrid}
                    snapToGrid={snapToGrid}
                    gridSizeMm={gridSizeMm}
                    canvasWidth={canvasSize.width}
                    canvasHeight={canvasSize.height}
                    view={viewTransform.view}
                    selectedIds={selectedIds}
                    onSelect={setSelectedIds}
                    onCanvasClick={handleCanvasClick}
                    onEditCircle={handleEditCircle}
                    onEditRectangle={handleEditRectangle}
                    onMoveShapes={handleMoveShapes}
                    onBringToFront={handleBringToFront}
                    onPan={viewTransform.handlePan}
                    placingCircleAt={placingCircleAt}
                    placingRectAt={placingRectAt}
                    editingCircleId={editingCircleId}
                    editingRectId={editingRectId}
                    dimensionInputValue={dimensionInputValue}
                    dimensionInputValue2={dimensionInputValue2}
                    lengthVariableNames={variables.filter((v) => v.type === 'length').map((v) => v.name)}
                    onDimensionInputChange={setDimensionInputValue}
                    onDimensionInputChange2={setDimensionInputValue2}
                    onDimensionConfirm={handleDimensionConfirm}
                    onDimensionCancel={handleDimensionCancel}
                    dimensionInputRef={dimensionInputRef}
                    tool={tool === 'ruler' ? 'select' : tool}
                    editingFillColor={editingFillColor}
                    editingStrokeColor={editingStrokeColor}
                    onEditingFillColorChange={setEditingFillColor}
                    onEditingStrokeColorChange={setEditingStrokeColor}
                  />
                )}
              </Canvas>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
