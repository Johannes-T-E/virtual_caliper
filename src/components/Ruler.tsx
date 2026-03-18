import { mmToPx } from '../utils/dimensions';

export type RulerUnit = 'mm' | 'cm';

export const VERTICAL_RULER_WIDTH = 40;

interface RulerProps {
  orientation: 'horizontal' | 'vertical';
  lengthPx: number;
  mmPerPixel: number;
  /** Offset in px from ruler edge to grid origin (0 mm) */
  originOffsetPx: number;
  gridSizeMm: number;
  unit?: RulerUnit;
}

function formatRulerLabel(mm: number, unit: RulerUnit): string {
  if (Math.abs(mm) < 0.001) return '0';
  if (unit === 'cm') {
    const cm = mm / 10;
    return cm % 1 === 0 ? String(cm) : cm.toFixed(1);
  }
  return mm % 1 === 0 ? String(mm) : mm.toFixed(1);
}

export function Ruler({ orientation, lengthPx, mmPerPixel, originOffsetPx, gridSizeMm, unit = 'mm' }: RulerProps) {
  const lengthMm = lengthPx * mmPerPixel;
  const mmMin = -originOffsetPx * mmPerPixel;
  const mmMax = (lengthPx - originOffsetPx) * mmPerPixel;
  const labelInterval = gridSizeMm * Math.max(1, Math.ceil(10 / gridSizeMm));

  const ticks: number[] = [];
  const startMm = Math.floor(mmMin / gridSizeMm) * gridSizeMm;
  for (let mm = startMm; mm <= mmMax + 0.001; mm += gridSizeMm) {
    ticks.push(mm);
  }

  const isHorizontal = orientation === 'horizontal';

  return (
    <div
      className="bg-[#0a0a0a] border-[#333] flex-shrink-0 relative"
      style={{
        width: isHorizontal ? lengthPx : VERTICAL_RULER_WIDTH,
        height: isHorizontal ? 24 : lengthPx,
        borderStyle: 'solid',
        borderWidth: isHorizontal ? '0 0 1px 0' : '0 1px 0 0',
      }}
    >
      {ticks.map((mm, i) => {
        const px = originOffsetPx + mmToPx(mm, mmPerPixel);
        const isLabel = Math.abs(mm % labelInterval) < 0.001;
        const isLongTick = isLabel;

        return (
          <div
            key={i}
            className="absolute"
            style={
              isHorizontal
                ? {
                    left: px,
                    top: 0,
                    width: 1,
                    height: isLongTick ? 12 : 6,
                    backgroundColor: '#333',
                  }
                : {
                    top: px,
                    left: 0,
                    height: 1,
                    width: isLongTick ? VERTICAL_RULER_WIDTH : 6,
                    backgroundColor: '#333',
                  }
            }
          >
            {isLabel && (
              <span
                className="absolute font-mono text-[10px] text-[#888] whitespace-nowrap"
                style={
                  isHorizontal
                    ? { left: '50%', top: 13, transform: 'translateX(-50%)' }
                    : { left: 8, top: '50%', transform: 'translateY(-50%)' }
                }
              >
                {formatRulerLabel(mm, unit)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
