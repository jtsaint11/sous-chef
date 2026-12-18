import { HttpError } from "@/lib/http";

export async function readBounded(req: Request, max: number, message: string) {
  const declared = req.headers.get("content-length");
  if (declared != null) {
    const length = Number(declared);
    if (!Number.isFinite(length) || length < 0 || length > max) throw new HttpError(413, message);
  }
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > max) {
      await reader.cancel().catch(() => undefined);
      throw new HttpError(413, message);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function readJson(req: Request, max: number, message: string) {
  const bytes = await readBounded(req, max, message);
  if (!bytes.byteLength) return null;
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return null;
  }
}
