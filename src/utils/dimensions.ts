/**
 * Convert millimeters to CSS pixels using calibration.
 */
export function mmToPx(mm: number, mmPerPixel: number): number {
  return mm / mmPerPixel;
}

/**
 * Convert CSS pixels to millimeters using calibration.
 */
export function pxToMm(px: number, mmPerPixel: number): number {
  return px * mmPerPixel;
}
