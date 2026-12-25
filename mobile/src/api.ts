import * as SecureStore from "expo-secure-store";

export const API = (process.env.EXPO_PUBLIC_API_URL || "https://sous-chef.apps.grok.bot").replace(/\/$/, "");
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
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

export async function uploadPhoto(uri: string, edits?: unknown) {
  const token = await readToken();
  const form = new FormData();
  form.append("file", { uri, name: "photo.jpg", type: "image/jpeg" } as unknown as Blob);
  if (edits) form.append("edits", JSON.stringify(edits));
  const res = await fetch(`${API}/api/media`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error || "Could not upload that photo.");
  return data.url;
}

export async function uploadVideo(uri: string, onProgress?: (percent: number) => void, edits?: unknown) {
  const token = await readToken();
  const blob = await videoBlob(uri);
  const size = blob.size;
  if (size <= 0) throw new Error("That video file is empty.");
  if (size > 250_000_000) throw new Error("That video is over 250 MB. Trim it and try again.");
  const started = await api<{ id: string }>("/api/upload", {
    method: "POST",
    body: JSON.stringify({ name: "clip.mp4", size }),
  });
  const chunk = 1024 * 1024;
  for (let offset = 0; offset < size; offset += chunk) {
    const piece = blob.slice(offset, Math.min(size, offset + chunk));
    let lastError = "The video upload stopped.";
    let sent = false;
    for (let attempt = 0; attempt < 3 && !sent; attempt++) {
      try {
        const res = await fetch(`${API}/api/upload/${started.id}`, {
          method: "PUT",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            "Content-Type": "application/octet-stream",
            "x-upload-offset": String(offset),
          },
          body: piece,
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) throw new Error(data.error || lastError);
        sent = true;
      } catch (error) {
        lastError = error instanceof Error ? error.message : lastError;
        if (attempt === 2) throw new Error(lastError);
      }
    }
    onProgress?.(Math.round((Math.min(size, offset + chunk) / size) * 100));
  }
  const finished = await api<{ url: string }>(`/api/upload/${started.id}`, { method: "POST", body: JSON.stringify(edits ? { edits } : {}) });
  return finished.url;
}

async function videoBlob(uri: string) {
  const file = await fetch(uri);
  return file.blob();
}

export async function uploadAvatar(uri: string) {
  const token = await readToken();
  const file = await fetch(uri);
  const blob = await file.blob();
  const res = await fetch(`${API}/api/avatar`, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "Content-Type": blob.type || "image/jpeg",
    },
    body: blob,
  });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error || "Could not save that photo.");
  return data.url;
}

export async function uploadCover(uri: string) {
  const token = await readToken();
  const file = await fetch(uri);
  const blob = await file.blob();
  const res = await fetch(`${API}/api/cover`, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "Content-Type": blob.type || "image/jpeg",
    },
    body: blob,
  });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error || "Could not save that header photo.");
  return data.url;
}

export async function clearCover() {
  await api("/api/cover", { method: "DELETE" });
}
