export interface Circle {
  id: string;
  centerX: number;
  centerY: number;
  diameterMm: number;
  zIndex?: number;
  fillColor?: string;
  strokeColor?: string;
}

export interface Rectangle {
  id: string;
  centerX: number;
  centerY: number;
  widthMm: number;
  heightMm: number;
  zIndex?: number;
  cornerRadiusMm?: number;
  fillColor?: string;
  strokeColor?: string;
}

export function getShapeZIndex(shape: Circle | Rectangle): number {
  return shape.zIndex ?? 0;
}

export function getNextZIndex(circles: Circle[], rectangles: Rectangle[]): number {
  const max = Math.max(
    0,
    ...circles.map((c) => getShapeZIndex(c)),
    ...rectangles.map((r) => getShapeZIndex(r))
  );
  return max + 1;
}

export const DEFAULT_FILL = '#ffffff';
export const DEFAULT_STROKE = '#e53935';

export type Shape = Circle | Rectangle;

export function isCircle(s: Shape): s is Circle {
  return 'diameterMm' in s;
}

export function isRectangle(s: Shape): s is Rectangle {
  return 'widthMm' in s;
}
