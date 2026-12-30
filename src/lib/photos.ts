import { PHOTO_MAX, SINGLE_REQUEST_MAX } from "@/lib/media-type";

export async function compressPhoto(file: File) {
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    throw new Error("Choose a photo.");
  }
  if (file.size > PHOTO_MAX) throw new Error("Use a photo under 25 MB.");
  const image = await loadImage(file);
  const max = 1600;
  const scale = Math.min(1, max / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Couldn't prepare that photo.");
  context.drawImage(image.source, 0, 0, width, height);
  image.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  if (!blob || blob.size < 32) throw new Error("This photo format isn't supported here. Choose a JPEG or PNG.");
  return new File([blob], "cover.jpg", { type: "image/jpeg" });
}

async function loadImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // HEIC and a few camera formats only decode in some browsers. Fall through to an Image element, then a clear error.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("This photo format isn't supported here. Choose a JPEG or PNG."));
      element.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export async function uploadVideo(file: File, onProgress?: (percent: number) => void, edits?: unknown, purpose: "hero" | "step" = "hero") {
  if (file.size <= 0) throw new Error("That video file is empty.");
  if (file.size > 250_000_000) throw new Error("That video is over 250 MB. Trim it and try again.");
  const started = (await postJson("/api/upload", { name: file.name, size: file.size, type: file.type })) as { id?: string };
  if (!started.id) throw new Error("Couldn't start the video upload.");
  const chunkSize = 1_048_576;
  let offset = 0;
  while (offset < file.size) {
    const end = Math.min(file.size, offset + chunkSize);
    let lastError = "The video upload stopped. Try again.";
    let sent = false;
    for (let attempt = 0; attempt < 3 && !sent; attempt++) {
      try {
        const res = await fetch(`/api/upload/${started.id}`, {
          method: "PUT",
          headers: { "content-type": "application/octet-stream", "x-upload-offset": String(offset) },
          body: file.slice(offset, end),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(data.error || lastError);
        sent = true;
      } catch (error) {
        lastError = error instanceof Error ? error.message : lastError;
        if (attempt === 2) throw new Error(lastError);
      }
    }
    offset = end;
    onProgress?.(Math.max(1, Math.round((offset / file.size) * 96)));
  }
  const done = (await postJson(`/api/upload/${started.id}`, { ...(edits ? { edits } : {}), purpose })) as { url?: string };
  if (!done.url) throw new Error("The video didn't finish saving. Try again.");
  onProgress?.(100);
  return done.url;
}

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error || "The video upload stopped. Try again.");
  return data;
}

export async function uploadPhoto(file: File, onProgress?: (percent: number) => void, edits?: unknown) {
  if (file.size <= 0) throw new Error("That photo file is empty.");
  if (file.size > PHOTO_MAX) throw new Error("Use a photo under 25 MB.");
  if (file.size > SINGLE_REQUEST_MAX) return uploadPhotoInChunks(file, onProgress, edits);
  return uploadPhotoOnce(file, onProgress, edits);
}

async function uploadPhotoInChunks(file: File, onProgress?: (percent: number) => void, edits?: unknown) {
  const started = (await postJson("/api/upload", { name: file.name || "photo.jpg", size: file.size, type: file.type })) as { id?: string };
  if (!started.id) throw new Error("Couldn't start the photo upload.");
  const chunkSize = 1_048_576;
  let offset = 0;
  while (offset < file.size) {
    const end = Math.min(file.size, offset + chunkSize);
    let lastError = "The photo upload stopped. Try again.";
    let sent = false;
    for (let attempt = 0; attempt < 3 && !sent; attempt++) {
      try {
        const res = await fetch(`/api/upload/${started.id}`, {
          method: "PUT",
          headers: { "content-type": "application/octet-stream", "x-upload-offset": String(offset) },
          body: file.slice(offset, end),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(data.error || lastError);
        sent = true;
      } catch (error) {
        lastError = error instanceof Error ? error.message : lastError;
        if (attempt === 2) throw new Error(lastError);
      }
    }
    offset = end;
    onProgress?.(Math.max(1, Math.round((offset / file.size) * 96)));
  }
  const done = (await postJson(`/api/upload/${started.id}`, edits ? { edits } : {})) as { url?: string };
  if (!done.url) throw new Error("The photo didn't finish saving. Try again.");
  onProgress?.(100);
  return done.url;
}

function uploadPhotoOnce(file: File, onProgress?: (percent: number) => void, edits?: unknown) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      const data = parse(xhr.responseText);
      if (xhr.status >= 200 && xhr.status < 300 && data.url) resolve(data.url);
      else reject(new Error(data.error || "Could not upload that photo."));
    };
    xhr.onerror = () => reject(new Error("The upload didn't reach the kitchen. Try again."));
    const form = new FormData();
    form.set("file", file);
    if (edits) form.set("edits", JSON.stringify(edits));
    xhr.send(form);
  });
}

function parse(raw: string) {
  try {
    return JSON.parse(raw) as { url?: string; error?: string };
  } catch {
    return {};
  }
}
