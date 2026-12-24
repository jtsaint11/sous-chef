export type MediaAspect = "original" | "3:4" | "4:5" | "1:1" | "16:9" | "9:16";
export type MediaFilter = "original" | "warm" | "crisp" | "golden" | "bistro" | "vivid" | "matte" | "bw";

export type MediaEdits = {
  aspect: MediaAspect;
  zoom: number;
  offsetX: number;
  offsetY: number;
  rotate: 0 | 90 | 180 | 270;
  flipH: boolean;
  fit: "fill" | "fit";
  filter: MediaFilter;
  filterIntensity: number;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  vignette: number;
  trimStart: number;
  trimEnd: number;
  muted: boolean;
  coverSec: number;
};

export const FILTERS: { id: MediaFilter; label: string }[] = [
  { id: "original", label: "Original" },
  { id: "warm", label: "Warm Kitchen" },
  { id: "crisp", label: "Crisp" },
  { id: "golden", label: "Golden Hour" },
  { id: "bistro", label: "Bistro" },
  { id: "vivid", label: "Vivid" },
  { id: "matte", label: "Matte Film" },
  { id: "bw", label: "B&W" },
];

export function emptyEdits(): MediaEdits {
  return {
    aspect: "original",
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    rotate: 0,
    flipH: false,
    fit: "fill",
    filter: "original",
    filterIntensity: 100,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    warmth: 0,
    vignette: 0,
    trimStart: 0,
    trimEnd: 0,
    muted: false,
    coverSec: 0,
  };
}

export function parseEdits(value: unknown): MediaEdits | null {
  if (value == null || value === "") return null;
  let raw: unknown = value;
  if (typeof value === "string") {
    try {
      raw = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!raw || typeof raw !== "object") return null;
  const input = raw as Record<string, unknown>;
  const aspect = String(input.aspect ?? "original");
  const filter = String(input.filter ?? "original");
  const rotate = Number(input.rotate ?? 0);
  return {
    aspect: aspect === "3:4" || aspect === "4:5" || aspect === "1:1" || aspect === "16:9" || aspect === "9:16" ? aspect : "original",
    zoom: clamp(Number(input.zoom ?? 1), 1, 3),
    offsetX: clamp(Number(input.offsetX ?? 0), -1, 1),
    offsetY: clamp(Number(input.offsetY ?? 0), -1, 1),
    rotate: rotate === 90 || rotate === 180 || rotate === 270 ? rotate : 0,
    flipH: input.flipH === true,
    fit: input.fit === "fit" ? "fit" : "fill",
    filter: FILTERS.some((item) => item.id === filter) ? (filter as MediaFilter) : "original",
    filterIntensity: clamp(Number(input.filterIntensity ?? 100), 0, 100),
    brightness: clamp(Number(input.brightness ?? 0), -50, 50),
    contrast: clamp(Number(input.contrast ?? 0), -50, 50),
    saturation: clamp(Number(input.saturation ?? 0), -50, 50),
    warmth: clamp(Number(input.warmth ?? 0), -50, 50),
    vignette: clamp(Number(input.vignette ?? 0), 0, 100),
    trimStart: Math.max(0, Number(input.trimStart ?? 0) || 0),
    trimEnd: Math.max(0, Number(input.trimEnd ?? 0) || 0),
    muted: input.muted === true,
    coverSec: Math.max(0, Number(input.coverSec ?? 0) || 0),
  };
}

export function editsAreOriginal(edits: MediaEdits | null) {
  if (!edits) return true;
  const blank = emptyEdits();
  return (Object.keys(blank) as (keyof MediaEdits)[]).every((key) => edits[key] === blank[key]);
}

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function previewFilter(edits: MediaEdits) {
  const intensity = edits.filterIntensity / 100;
  const look = filterLook(edits.filter);
  const brightness = 1 + (edits.brightness + look.brightness * intensity) / 100;
  const contrast = 1 + (edits.contrast + look.contrast * intensity) / 100;
  const saturation = Math.max(0, 1 + (edits.saturation + look.saturation * intensity) / 100);
  const warmth = edits.warmth + look.warmth * intensity;
  const sepia = Math.max(0, warmth) / 140;
  const hue = warmth < 0 ? warmth * 0.4 : 0;
  return `brightness(${brightness}) contrast(${contrast}) saturate(${saturation}) sepia(${sepia}) hue-rotate(${hue}deg)`;
}

export function aspectValue(aspect: MediaAspect) {
  if (aspect === "3:4") return 3 / 4;
  if (aspect === "4:5") return 4 / 5;
  if (aspect === "1:1") return 1;
  if (aspect === "16:9") return 16 / 9;
  if (aspect === "9:16") return 9 / 16;
  return 0;
}

function filterLook(filter: MediaFilter) {
  if (filter === "warm") return { brightness: 4, contrast: 6, saturation: 8, warmth: 28 };
  if (filter === "crisp") return { brightness: 2, contrast: 16, saturation: 4, warmth: -6 };
  if (filter === "golden") return { brightness: 6, contrast: 4, saturation: 10, warmth: 36 };
  if (filter === "bistro") return { brightness: -4, contrast: 12, saturation: -8, warmth: 16 };
  if (filter === "vivid") return { brightness: 2, contrast: 10, saturation: 28, warmth: 4 };
  if (filter === "matte") return { brightness: 6, contrast: -12, saturation: -16, warmth: 8 };
  if (filter === "bw") return { brightness: 0, contrast: 8, saturation: -100, warmth: 0 };
  return { brightness: 0, contrast: 0, saturation: 0, warmth: 0 };
}
