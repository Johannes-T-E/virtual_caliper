/** Preset objects for measurement verification (ISO standards) */

export interface PresetCircle {
  type: 'circle';
  name: string;
  diameterMm: number;
  description?: string;
}

export interface PresetRectangle {
  type: 'rectangle';
  name: string;
  widthMm: number;
  heightMm: number;
  cornerRadiusMm?: number;
  description?: string;
}

export type Preset = PresetCircle | PresetRectangle;

export const PRESETS: Preset[] = [
  {
    type: 'rectangle',
    name: 'Credit card',
    widthMm: 85.6,
    heightMm: 53.98,
    cornerRadiusMm: 3.18,
    description: 'ISO/IEC 7810 ID-1',
  },
  {
    type: 'circle',
    name: 'Snusboks',
    diameterMm: 68.8,
    description: 'Standard snus can diameter',
  },
  {
    type: 'rectangle',
    name: 'A4',
    widthMm: 210,
    heightMm: 297,
    description: 'ISO 216',
  },
  {
    type: 'rectangle',
    name: 'A5',
    widthMm: 148,
    heightMm: 210,
    description: 'ISO 216',
  },
  {
    type: 'rectangle',
    name: 'A3',
    widthMm: 297,
    heightMm: 420,
    description: 'ISO 216',
  },
  {
    type: 'rectangle',
    name: 'A6',
    widthMm: 105,
    heightMm: 148,
    description: 'ISO 216',
  },
];
