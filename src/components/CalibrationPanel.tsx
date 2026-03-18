import { useState, useEffect } from 'react';
import type { CalibrationDimension, CalibrationMode } from '../hooks/useScreenCalibration';

interface CalibrationPanelProps {
  mode: CalibrationMode;
  dimension: CalibrationDimension;
  valueMm: number;
  measuredKnownMm?: number;
  onSetCalibration: (dimension: CalibrationDimension, valueMm: number) => void;
  onStartCreditCardMeasure: () => void;
  onStartRulerMeasure: (knownMm: number) => void;
  mmPerPixel: number | null;
  screenWidth: number;
  screenHeight: number;
  devicePixelRatio?: number;
  creditCardWidthMm: number;
  creditCardHeightMm: number;
}

export function CalibrationPanel({
  mode,
  dimension,
  valueMm,
  onSetCalibration,
  onStartCreditCardMeasure,
  onStartRulerMeasure,
  measuredKnownMm,
  mmPerPixel,
  screenWidth,
  screenHeight,
  devicePixelRatio = 1,
  creditCardWidthMm,
  creditCardHeightMm,
}: CalibrationPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(mmPerPixel !== null);
  const [localMode, setLocalMode] = useState<CalibrationMode>(mode);
  const [localDimension, setLocalDimension] = useState<CalibrationDimension>(dimension);
  const [localValue, setLocalValue] = useState(valueMm.toString());
  const [rulerMm, setRulerMm] = useState('100');

  useEffect(() => {
    if (!isCollapsed) {
      setLocalMode(mode);
      setLocalDimension(dimension);
      setLocalValue(valueMm.toString());
    }
  }, [isCollapsed, mode, dimension, valueMm]);

  const handleApply = () => {
    const mm = parseFloat(localValue);
    if (!isNaN(mm) && mm > 0) {
      onSetCalibration(localDimension, mm);
      setIsCollapsed(true);
    }
  };

  const collapsedLabel =
    mode === 'credit_card'
      ? `Calibration: Credit card (${creditCardWidthMm} × ${creditCardHeightMm} mm)`
      : mode === 'ruler'
        ? `Calibration: Ruler (${measuredKnownMm ?? valueMm} mm span)`
        : `Calibration: ${dimension === 'width' ? 'Width' : 'Height'} = ${valueMm} mm`;

  return (
    <div className="bg-[#111] border-b border-[#333] font-mono text-sm">
      {isCollapsed ? (
        <button
          onClick={() => setIsCollapsed(false)}
          className="w-full px-3 py-1.5 sm:px-4 sm:py-2 text-left text-[#888] hover:text-white transition-colors flex justify-between items-center text-xs sm:text-sm"
        >
          <span className="truncate min-w-0">
            {collapsedLabel}
            {mmPerPixel && (
              <span className="ml-1 sm:ml-2 text-[#555] hidden sm:inline">
                ({mmPerPixel.toFixed(4)} mm/px)
              </span>
            )}
          </span>
          <span className="text-[#555] flex-shrink-0 ml-2">Edit</span>
        </button>
      ) : (
        <div className="p-3 sm:p-4 space-y-2 sm:space-y-3">
          <div className="flex flex-wrap gap-4 mb-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="calMode"
                checked={localMode === 'screen'}
                onChange={() => setLocalMode('screen')}
                className="accent-[#555]"
              />
              <span className="text-white">Monitor size</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="calMode"
                checked={localMode === 'credit_card'}
                onChange={() => setLocalMode('credit_card')}
                className="accent-[#555]"
              />
              <span className="text-white">Credit card</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="calMode"
                checked={localMode === 'ruler'}
                onChange={() => setLocalMode('ruler')}
                className="accent-[#555]"
              />
              <span className="text-white">Ruler</span>
            </label>
          </div>

          {localMode === 'screen' ? (
            <>
              <p className="text-[#888]">
                Enter your monitor&apos;s physical {dimension === 'width' ? 'width' : 'height'} in mm.
                Screen: {Math.round(screenWidth * devicePixelRatio)} × {Math.round(screenHeight * devicePixelRatio)} px
              </p>
              <div className="flex flex-wrap gap-3 items-center">
                <select
                  value={localDimension}
                  onChange={(e) => setLocalDimension(e.target.value as CalibrationDimension)}
                  className="bg-[#0a0a0a] border border-[#333] text-white px-3 py-1.5 rounded focus:outline-none focus:border-[#555]"
                >
                  <option value="width">Width (mm)</option>
                  <option value="height">Height (mm)</option>
                </select>
                <input
                  type="number"
                  value={localValue}
                  onChange={(e) => setLocalValue(e.target.value)}
                  placeholder="e.g. 500"
                  min="1"
                  step="1"
                  className="bg-[#0a0a0a] border border-[#333] text-white px-3 py-1.5 w-24 rounded focus:outline-none focus:border-[#555]"
                />
                <button
                  onClick={handleApply}
                  className="bg-[#333] hover:bg-[#444] text-white px-4 py-1.5 rounded transition-colors"
                >
                  Apply
                </button>
                <button
                  onClick={() => setIsCollapsed(true)}
                  className="text-[#555] hover:text-[#888] text-sm"
                >
                  Done
                </button>
              </div>
            </>
          ) : localMode === 'credit_card' ? (
            <>
              <p className="text-[#888]">
                Hold a credit card (ISO 85.6 × 53.98 mm) against the screen. Click below, then drag to span the width or height.
              </p>
              <div className="flex gap-2 items-center">
                <button
                  onClick={onStartCreditCardMeasure}
                  className="bg-[#333] hover:bg-[#444] text-white px-4 py-1.5 rounded transition-colors"
                >
                  Start measurement
                </button>
                <button
                  onClick={() => setIsCollapsed(true)}
                  className="text-[#555] hover:text-[#888] text-sm"
                >
                  Done
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-[#888]">
                Place a ruler against the screen. Enter the length you will measure (e.g. 100 for 100 mm), then drag the bars to span that length.
              </p>
              <div className="flex flex-wrap gap-2 items-center">
                <input
                  type="number"
                  value={rulerMm}
                  onChange={(e) => setRulerMm(e.target.value)}
                  placeholder="e.g. 100"
                  min="1"
                  step="1"
                  className="bg-[#0a0a0a] border border-[#333] text-white px-3 py-1.5 w-20 rounded focus:outline-none focus:border-[#555]"
                />
                <span className="text-[#888] text-sm">mm</span>
                <button
                  onClick={() => {
                    const mm = parseFloat(rulerMm);
                    if (!isNaN(mm) && mm > 0) onStartRulerMeasure(mm);
                  }}
                  className="bg-[#333] hover:bg-[#444] text-white px-4 py-1.5 rounded transition-colors"
                >
                  Start measurement
                </button>
                <button
                  onClick={() => setIsCollapsed(true)}
                  className="text-[#555] hover:text-[#888] text-sm"
                >
                  Done
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
