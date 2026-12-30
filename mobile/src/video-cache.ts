import * as FileSystem from "expo-file-system/legacy";
import { mediaUrl } from "./api";
import { clipsOf, type Recipe, type Slide } from "./types";

const ready = new Map<string, string>();
const inflight = new Map<string, Promise<string | null>>();

function hashUrl(url: string) {
  let hash = 2166136261;
  for (let i = 0; i < url.length; i += 1) {
    hash ^= url.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function asFileUri(path: string) {
  if (!path) return path;
  return path.startsWith("file:") ? path : `file://${path}`;
}

function cachePath(remote: string) {
  const dir = FileSystem.cacheDirectory;
  if (!dir) return null;
  return `${dir}clip-${hashUrl(remote)}.mp4`;
}

async function expectedSize(remote: string) {
  try {
    const res = await fetch(remote, { method: "HEAD" });
    const etag = res.headers.get("etag") ?? "";
    const tagged = /-(\d+)"?\s*$/.exec(etag);
    if (tagged) return Number(tagged[1]);
    const length = Number(res.headers.get("content-length"));
    return Number.isFinite(length) && length > 0 ? length : 0;
  } catch {
    return 0;
  }
}

async function cachedFile(dest: string, remote: string) {
  const info = await FileSystem.getInfoAsync(dest);
  if (!info.exists || info.isDirectory || (info.size ?? 0) <= 0) return null;
  const expected = await expectedSize(remote);
  if (expected > 0 && info.size !== expected) {
    ready.delete(remote);
    await FileSystem.deleteAsync(dest, { idempotent: true }).catch(() => undefined);
    return null;
  }
  const uri = asFileUri(dest);
  ready.set(remote, uri);
  return uri;
}

export async function cachedClipUri(videoUrl: string) {
  const remote = mediaUrl(videoUrl);
  if (!remote) return null;
  if (remote.startsWith("file:")) return remote;
  const known = ready.get(remote);
  if (known) return known;
  const dest = cachePath(remote);
  if (!dest) return null;
  try {
    return await cachedFile(dest, remote);
  } catch {
    return null;
  }
}

export function prefetchClip(videoUrl: string) {
  const remote = mediaUrl(videoUrl);
  if (!remote || !/^https?:\/\//.test(remote)) return Promise.resolve(cachedClipUri(videoUrl));
  const pending = inflight.get(remote);
  if (pending) return pending;
  const task = (async () => {
    const existing = await cachedClipUri(videoUrl);
    if (existing) return existing;
    const dest = cachePath(remote);
    if (!dest) return null;
    try {
      const result = await FileSystem.downloadAsync(remote, dest);
      if (result.status >= 200 && result.status < 300) {
        const uri = asFileUri(result.uri || dest);
        const info = await FileSystem.getInfoAsync(uri);
        const expected = await expectedSize(remote);
        if (!info.exists || info.isDirectory || (info.size ?? 0) <= 0 || (expected > 0 && info.size !== expected)) {
          await FileSystem.deleteAsync(dest, { idempotent: true });
          return null;
        }
        ready.set(remote, uri);
        return uri;
      }
      await FileSystem.deleteAsync(dest, { idempotent: true });
      return null;
    } catch {
      await FileSystem.deleteAsync(dest, { idempotent: true }).catch(() => undefined);
      return null;
    }
  })().finally(() => {
    inflight.delete(remote);
  });
  inflight.set(remote, task);
  return task;
}

export function recipeClipUrls(recipe: Pick<Recipe, "steps">) {
  const urls: string[] = [];
  for (const step of recipe.steps) {
    for (const clip of clipsOf(step)) {
      if (clip.kind !== "image" && clip.videoUrl) urls.push(clip.videoUrl);
    }
  }
  return urls;
}

export function recipeHeroUrls(media: Slide[] | undefined) {
  return (media ?? []).filter((slide) => slide.kind === "video" && slide.url).map((slide) => slide.url);
}

export async function prefetchRecipeClips(recipe: Pick<Recipe, "steps">, fromStep = 0) {
  const urls = recipeClipUrls(recipe);
  const current = urls[fromStep];
  const next = urls[fromStep + 1];
  if (current) await prefetchClip(current);
  if (next && next !== current) await prefetchClip(next);
}

export async function prefetchRecipeMedia(recipe: Pick<Recipe, "steps" | "media">) {
  const heroes = recipeHeroUrls(recipe.media);
  if (heroes[0]) await prefetchClip(heroes[0]);
  if (heroes[1]) await prefetchClip(heroes[1]);
  const firstStep = recipeClipUrls(recipe)[0];
  if (firstStep && firstStep !== heroes[0] && firstStep !== heroes[1]) await prefetchClip(firstStep);
}

function decodeBase64(input: string) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const clean = input.replace(/[^A-Za-z0-9+/=]/g, "");
  const bytes = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let out = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = chars.indexOf(clean[i] ?? "A");
    const b = chars.indexOf(clean[i + 1] ?? "A");
    const c = clean[i + 2] === "=" ? 0 : chars.indexOf(clean[i + 2] ?? "A");
    const d = clean[i + 3] === "=" ? 0 : chars.indexOf(clean[i + 3] ?? "A");
    const triple = (a << 18) | (b << 12) | (c << 6) | d;
    bytes[out++] = (triple >> 16) & 255;
    if (clean[i + 2] !== "=") bytes[out++] = (triple >> 8) & 255;
    if (clean[i + 3] !== "=") bytes[out++] = triple & 255;
  }
  return bytes.subarray(0, out);
}

function readU32(bytes: Uint8Array, offset: number) {
  return ((bytes[offset] ?? 0) << 24) | ((bytes[offset + 1] ?? 0) << 16) | ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0);
}

function atomType(bytes: Uint8Array, offset: number) {
  return String.fromCharCode(bytes[offset] ?? 0, bytes[offset + 1] ?? 0, bytes[offset + 2] ?? 0, bytes[offset + 3] ?? 0);
}

function findAtom(bytes: Uint8Array, type: string, start = 0, end = bytes.length) {
  let offset = start;
  while (offset + 8 <= end) {
    let size = readU32(bytes, offset);
    const name = atomType(bytes, offset + 4);
    let header = 8;
    if (size === 1 && offset + 16 <= end) {
      size = readU32(bytes, offset + 12);
      header = 16;
    } else if (size === 0) {
      size = end - offset;
    }
    if (size < header) break;
    if (name === type) return { offset, size, header };
    offset += size;
  }
  return null;
}

export function durationFromMp4Bytes(bytes: Uint8Array) {
  const moov = findAtom(bytes, "moov");
  if (!moov) return 0;
  const mvhd = findAtom(bytes, "mvhd", moov.offset + moov.header, moov.offset + moov.size);
  if (!mvhd) return 0;
  const version = bytes[mvhd.offset + mvhd.header] ?? 0;
  if (version === 1) {
    const timescale = readU32(bytes, mvhd.offset + mvhd.header + 20);
    const duration = readU32(bytes, mvhd.offset + mvhd.header + 28);
    return timescale > 0 ? duration / timescale : 0;
  }
  const timescale = readU32(bytes, mvhd.offset + mvhd.header + 12);
  const duration = readU32(bytes, mvhd.offset + mvhd.header + 16);
  return timescale > 0 ? duration / timescale : 0;
}

export async function cachedClipDuration(videoUrl: string) {
  const local = (await cachedClipUri(videoUrl)) ?? (await prefetchClip(videoUrl));
  if (!local) return 0;
  try {
    const base64 = await FileSystem.readAsStringAsync(local, {
      encoding: "base64",
      position: 0,
      length: 262144,
    });
    return durationFromMp4Bytes(decodeBase64(base64));
  } catch {
    return 0;
  }
}
