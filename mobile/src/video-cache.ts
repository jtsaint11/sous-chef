import * as FileSystem from "expo-file-system/legacy";
import { mediaUrl } from "./api";
import { clipsOf, type Recipe } from "./types";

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

function cachePath(remote: string) {
  const dir = FileSystem.cacheDirectory;
  if (!dir) return null;
  return `${dir}step-clip-${hashUrl(remote)}.mp4`;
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
    const info = await FileSystem.getInfoAsync(dest);
    if (info.exists && !info.isDirectory && (info.size ?? 0) > 0) {
      ready.set(remote, dest);
      return dest;
    }
  } catch {
    return null;
  }
  return null;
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
        ready.set(remote, result.uri);
        return result.uri;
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

export async function prefetchRecipeClips(recipe: Pick<Recipe, "steps">) {
  for (const url of recipeClipUrls(recipe)) {
    await prefetchClip(url);
  }
}
