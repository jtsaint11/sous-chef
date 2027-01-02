import * as FileSystem from "expo-file-system/legacy";
import * as SecureStore from "expo-secure-store";

export const API = (process.env.EXPO_PUBLIC_API_URL || "https://sous-chef.apps.grok.bot").replace(/\/$/, "");
const PHOTO_MAX = 25_000_000;
const SINGLE_REQUEST_MAX = 3_500_000;
const TOKEN_KEY = "souschef.session";

export function mediaPath(path: string) {
  if (!path) return "";
  return path.split("?")[0] ?? path;
}

export function mediaUrl(path: string) {
  if (!path) return "";
  if (/^(https?|file|content|ph):\/\//.test(path)) return path;
  const resolved = path.startsWith("/") ? path : `/${path}`;
  const clean = mediaPath(resolved);
  if (clean.startsWith("/api/media/")) return `${API}${clean}?v=sdr3`;
  return `${API}${resolved}`;
}

export function posterUrl(path: string) {
  const clean = mediaPath(path);
  const match = /^\/api\/media\/(med_[a-f0-9]{32})$/.exec(clean);
  return match ? mediaUrl(`/api/media/${match[1]}/poster`) : "";
}

export async function readToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function writeToken(token: string | null) {
  if (!token) await SecureStore.deleteItemAsync(TOKEN_KEY);
  else await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await readToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${API}${path}`, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    const error = new Error(data.error || (res.status === 404 ? "That item is gone." : "Could not finish that request.")) as Error & {
      status?: number;
      missingRoute?: boolean;
    };
    error.status = res.status;
    error.missingRoute = res.status === 404 && !data.error;
    throw error;
  }
  return data;
}

function mimeFromUri(uri: string, fallback: string) {
  const path = uri.split("?")[0]?.toLowerCase() ?? "";
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  if (path.endsWith(".heic") || path.endsWith(".heif")) return "image/heic";
  if (path.endsWith(".gif")) return "image/gif";
  if (path.endsWith(".mov")) return "video/quicktime";
  if (path.endsWith(".m4v")) return "video/x-m4v";
  if (path.endsWith(".webm")) return "video/webm";
  if (path.endsWith(".mp4")) return "video/mp4";
  return fallback;
}

function extensionFor(uri: string, fallback: string) {
  const match = /\.([a-z0-9]{2,5})$/i.exec(uri.split("?")[0] ?? "");
  return match?.[1]?.toLowerCase() || fallback;
}

async function localFile(uri: string, fallbackExt: string) {
  if (/^file:\/\//i.test(uri)) {
    const info = await FileSystem.getInfoAsync(uri);
    if (info.exists && !info.isDirectory) return { uri, copied: false, size: info.size };
  }
  const cache = FileSystem.cacheDirectory;
  if (!cache) throw new Error("Could not prepare that file.");
  const dest = `${cache}upload-${Date.now()}-${Math.random().toString(16).slice(2)}.${extensionFor(uri, fallbackExt)}`;
  await FileSystem.copyAsync({ from: uri, to: dest });
  const info = await FileSystem.getInfoAsync(dest);
  if (!info.exists || info.isDirectory) throw new Error("Could not read that file.");
  return { uri: dest, copied: true, size: info.size };
}

async function forgetCopy(file: { uri: string; copied: boolean }) {
  if (!file.copied) return;
  await FileSystem.deleteAsync(file.uri, { idempotent: true }).catch(() => undefined);
}

function parseUploadBody(body: string) {
  try {
    return JSON.parse(body || "{}") as { url?: string; error?: string };
  } catch {
    return {};
  }
}

async function authHeaders(extra?: Record<string, string>) {
  const token = await readToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

export async function uploadPhoto(uri: string, edits?: unknown) {
  const file = await localFile(uri, "jpg");
  try {
    if (file.size <= 0) throw new Error("That photo file is empty.");
    if (file.size > PHOTO_MAX) throw new Error("Use a photo under 25 MB.");
    if (file.size > SINGLE_REQUEST_MAX) return uploadInChunks(file.uri, file.size, edits ? { edits } : {});
    const result = await FileSystem.uploadAsync(`${API}/api/media`, file.uri, {
      httpMethod: "POST",
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: "file",
      mimeType: mimeFromUri(file.uri, "image/jpeg"),
      headers: await authHeaders(),
      parameters: edits ? { edits: JSON.stringify(edits) } : undefined,
      sessionType: FileSystem.FileSystemSessionType.FOREGROUND,
    });
    const data = parseUploadBody(result.body);
    if (result.status >= 400 || !data.url) throw new Error(data.error || "Could not upload that photo.");
    return data.url;
  } finally {
    await forgetCopy(file);
  }
}

function base64ToBytes(value: string) {
  const binary = globalThis.atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function putBytes(url: string, headers: Record<string, string>, bytes: Uint8Array) {
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [key, value] of Object.entries(headers)) xhr.setRequestHeader(key, value);
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText || "" });
    xhr.onerror = () => reject(new Error("The video upload stopped."));
    xhr.send(bytes);
  });
}

export async function uploadVideo(uri: string, onProgress?: (percent: number) => void, edits?: unknown, purpose: "hero" | "step" = "hero") {
  const file = await localFile(uri, "mp4");
  try {
    const size = file.size;
    if (size <= 0) throw new Error("That video file is empty.");
    if (size > 250_000_000) throw new Error("That video is over 250 MB. Trim it and try again.");
    return uploadInChunks(file.uri, size, { ...(edits ? { edits } : {}), purpose }, onProgress);
  } finally {
    await forgetCopy(file);
  }
}

async function uploadInChunks(
  uri: string,
  size: number,
  finish: { edits?: unknown; target?: "avatar" | "cover"; purpose?: "hero" | "step" },
  onProgress?: (percent: number) => void,
) {
  const started = await api<{ id: string }>("/api/upload", {
    method: "POST",
    body: JSON.stringify({ name: "upload.bin", size }),
  });
  const chunk = 1024 * 1024;
  const token = await readToken();
  for (let offset = 0; offset < size; offset += chunk) {
    const length = Math.min(chunk, size - offset);
    const encoded = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
      position: offset,
      length,
    });
    const bytes = base64ToBytes(encoded);
    let lastError = "The upload stopped.";
    let sent = false;
    for (let attempt = 0; attempt < 3 && !sent; attempt++) {
      try {
        const result = await putBytes(
          `${API}/api/upload/${started.id}`,
          {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            "Content-Type": "application/octet-stream",
            "x-upload-offset": String(offset),
          },
          bytes,
        );
        const data = parseUploadBody(result.body);
        if (result.status >= 400) throw new Error(data.error || lastError);
        sent = true;
      } catch (error) {
        lastError = error instanceof Error ? error.message : lastError;
        if (attempt === 2) throw new Error(lastError);
      }
    }
    onProgress?.(Math.round((Math.min(size, offset + chunk) / size) * 100));
  }
  const finished = await api<{ url: string }>(`/api/upload/${started.id}`, { method: "POST", body: JSON.stringify(finish) });
  return finished.url;
}

async function uploadBinary(path: string, uri: string, fallbackType: string, emptyMessage: string, target: "avatar" | "cover") {
  const file = await localFile(uri, "jpg");
  try {
    if (file.size <= 0) throw new Error("That photo file is empty.");
    if (file.size > PHOTO_MAX) throw new Error("Use a photo under 25 MB.");
    if (file.size > SINGLE_REQUEST_MAX) return uploadInChunks(file.uri, file.size, { target });
    const result = await FileSystem.uploadAsync(`${API}${path}`, file.uri, {
      httpMethod: "POST",
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: await authHeaders({ "Content-Type": mimeFromUri(file.uri, fallbackType) }),
      sessionType: FileSystem.FileSystemSessionType.FOREGROUND,
    });
    const data = parseUploadBody(result.body);
    if (result.status >= 400 || !data.url) throw new Error(data.error || emptyMessage);
    return data.url;
  } finally {
    await forgetCopy(file);
  }
}

export async function uploadAvatar(uri: string) {
  return uploadBinary("/api/avatar", uri, "image/jpeg", "Could not save that photo.", "avatar");
}

export async function uploadCover(uri: string) {
  return uploadBinary("/api/cover", uri, "image/jpeg", "Could not save that header photo.", "cover");
}

export async function clearCover() {
  await api("/api/cover", { method: "DELETE" });
}
