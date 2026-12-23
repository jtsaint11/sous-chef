import * as SecureStore from "expo-secure-store";

export const API = (process.env.EXPO_PUBLIC_API_URL || "https://sous-chef.apps.grok.bot").replace(/\/$/, "");
const TOKEN_KEY = "souschef.session";

export function mediaUrl(path: string) {
  if (!path) return "";
  if (/^https?:\/\//.test(path)) return path;
  return `${API}${path.startsWith("/") ? path : `/${path}`}`;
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

export async function uploadPhoto(uri: string) {
  const token = await readToken();
  const form = new FormData();
  form.append("file", { uri, name: "photo.jpg", type: "image/jpeg" } as unknown as Blob);
  const res = await fetch(`${API}/api/media`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error || "Could not upload that photo.");
  return data.url;
}

export async function uploadVideo(uri: string, onProgress?: (percent: number) => void) {
  const token = await readToken();
  const file = await fetch(uri);
  const blob = await file.blob();
  const started = await api<{ id: string }>("/api/upload", {
    method: "POST",
    body: JSON.stringify({ name: "clip.mp4", size: blob.size }),
  });
  const chunk = 1024 * 1024;
  for (let offset = 0; offset < blob.size; offset += chunk) {
    const piece = blob.slice(offset, Math.min(blob.size, offset + chunk));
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
    if (!res.ok) throw new Error(data.error || "The video upload stopped.");
    onProgress?.(Math.round((Math.min(blob.size, offset + chunk) / blob.size) * 100));
  }
  const finished = await api<{ url: string }>(`/api/upload/${started.id}`, { method: "POST" });
  return finished.url;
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
