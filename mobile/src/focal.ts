export const DEFAULT_FOCAL = 50;

export function clampFocal(value: unknown, fallback = DEFAULT_FOCAL) {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, n));
}

export function focalPair(x: unknown, y: unknown) {
  return { focalX: clampFocal(x), focalY: clampFocal(y) };
}

export function imagePosition(focalX?: number | null, focalY?: number | null) {
  return { left: `${clampFocal(focalX)}%`, top: `${clampFocal(focalY)}%` } as const;
}

export function coverShift(
  focalX: number,
  focalY: number,
  boxW: number,
  boxH: number,
  mediaW: number,
  mediaH: number,
) {
  if (boxW <= 0 || boxH <= 0 || mediaW <= 0 || mediaH <= 0) return { dx: 0, dy: 0 };
  const scale = Math.max(boxW / mediaW, boxH / mediaH);
  const overflowX = Math.max(0, mediaW * scale - boxW);
  const overflowY = Math.max(0, mediaH * scale - boxH);
  return {
    dx: ((DEFAULT_FOCAL - clampFocal(focalX)) / 100) * overflowX,
    dy: ((DEFAULT_FOCAL - clampFocal(focalY)) / 100) * overflowY,
  };
}
