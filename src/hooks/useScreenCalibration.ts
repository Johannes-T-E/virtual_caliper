import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'measuring-app-calibration';

export type CalibrationDimension = 'width' | 'height';

export type CalibrationMode = 'screen' | 'credit_card' | 'ruler';

const CREDIT_CARD_WIDTH_MM = 85.6;
const CREDIT_CARD_HEIGHT_MM = 53.98;

export interface CalibrationState {
  dimension: CalibrationDimension;
  valueMm: number;
  mmPerPixel: number | null;
  screenWidth: number;
  screenHeight: number;
  devicePixelRatio: number;
}

function getScreenInfo() {
  return {
    screenWidth: typeof window !== 'undefined' ? window.screen.width : 0,
    screenHeight: typeof window !== 'undefined' ? window.screen.height : 0,
    devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio : 1,
  };
}

interface StoredScreenCalibration {
  mode: 'screen';
  dimension: CalibrationDimension;
  valueMm: number;
}

interface StoredCreditCardCalibration {
  mode: 'credit_card';
  measuredPixels: number;
  knownMm: number;
}

interface StoredRulerCalibration {
  mode: 'ruler';
  measuredPixels: number;
  knownMm: number;
}

type StoredCalibration = StoredScreenCalibration | StoredCreditCardCalibration | StoredRulerCalibration;

function loadStoredCalibration(): StoredCalibration | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed.mode === 'credit_card' || parsed.mode === 'ruler') {
        if (
          typeof parsed.measuredPixels === 'number' &&
          parsed.measuredPixels > 0 &&
          typeof parsed.knownMm === 'number' &&
          parsed.knownMm > 0
        ) {
          return parsed;
        }
      } else if (parsed.mode === 'screen' || !parsed.mode) {
        if (
          (parsed.dimension === 'width' || parsed.dimension === 'height') &&
          typeof parsed.valueMm === 'number' &&
          parsed.valueMm > 0
        ) {
          return { mode: 'screen', dimension: parsed.dimension, valueMm: parsed.valueMm };
        }
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function saveCalibration(data: StoredCalibration) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function useScreenCalibration() {
  const [screenInfo, setScreenInfo] = useState(getScreenInfo);
  const [mode, setMode] = useState<CalibrationMode>(() => {
    const stored = loadStoredCalibration();
    return stored?.mode ?? 'screen';
  });
  const [dimension, setDimension] = useState<CalibrationDimension>(() => {
    const stored = loadStoredCalibration();
    if (stored?.mode === 'screen') return stored.dimension;
    return 'width';
  });
  const [valueMm, setValueMm] = useState<number>(() => {
    const stored = loadStoredCalibration();
    if (stored?.mode === 'screen') return stored.valueMm;
    return 500;
  });
  const [measuredPixels, setMeasuredPixels] = useState<number | null>(() => {
    const stored = loadStoredCalibration();
    if (stored?.mode === 'credit_card' || stored?.mode === 'ruler') return stored.measuredPixels;
    return null;
  });
  const [measuredKnownMm, setMeasuredKnownMm] = useState<number>(() => {
    const stored = loadStoredCalibration();
    if (stored?.mode === 'credit_card' || stored?.mode === 'ruler') return stored.knownMm;
    return CREDIT_CARD_WIDTH_MM;
  });

  useEffect(() => {
    const handleResize = () => setScreenInfo(getScreenInfo());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const mmPerPixel =
    (mode === 'credit_card' || mode === 'ruler') && measuredPixels != null && measuredPixels > 0
      ? measuredKnownMm / measuredPixels
      : valueMm > 0
        ? dimension === 'width'
          ? valueMm / screenInfo.screenWidth
          : valueMm / screenInfo.screenHeight
        : null;

  const setCalibration = useCallback((dim: CalibrationDimension, mm: number) => {
    setMode('screen');
    setDimension(dim);
    setValueMm(mm);
    saveCalibration({ mode: 'screen', dimension: dim, valueMm: mm });
  }, []);

  const setCalibrationFromCreditCard = useCallback((pixels: number, useWidth: boolean) => {
    const knownMm = useWidth ? CREDIT_CARD_WIDTH_MM : CREDIT_CARD_HEIGHT_MM;
    setMode('credit_card');
    setMeasuredPixels(pixels);
    setMeasuredKnownMm(knownMm);
    saveCalibration({ mode: 'credit_card', measuredPixels: pixels, knownMm });
  }, []);

  const setCalibrationFromRuler = useCallback((pixels: number, knownMm: number) => {
    setMode('ruler');
    setMeasuredPixels(pixels);
    setMeasuredKnownMm(knownMm);
    saveCalibration({ mode: 'ruler', measuredPixels: pixels, knownMm });
  }, []);

  return {
    mode,
    dimension,
    valueMm,
    measuredKnownMm: (mode === 'credit_card' || mode === 'ruler') ? measuredKnownMm : valueMm,
    mmPerPixel,
    screenWidth: screenInfo.screenWidth,
    screenHeight: screenInfo.screenHeight,
    devicePixelRatio: screenInfo.devicePixelRatio,
    setCalibration,
    setCalibrationFromCreditCard,
    setCalibrationFromRuler,
    creditCardWidthMm: CREDIT_CARD_WIDTH_MM,
    creditCardHeightMm: CREDIT_CARD_HEIGHT_MM,
  };
}
