import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { one, sql } from "./db";
import { toBytes } from "./bytes";

const exec = promisify(execFile);

export async function ensurePoster(id: string) {
  const row = await one<{ mime: string; poster: unknown; bytes: unknown }>(
    `select mime, poster, bytes from media where id = $1`,
    [id],
  );
  if (!row || !row.mime.startsWith("video/")) return null;
  const existing = row.poster ? toBytes(row.poster) : null;
  if (existing && existing.byteLength > 0) return existing;
  const video = toBytes(row.bytes);
  if (!video.byteLength) return null;
  const jpeg = await frameFromVideo(video, row.mime);
  if (!jpeg) return null;
  await sql(`update media set poster = $2 where id = $1`, [id, jpeg]);
  return jpeg;
}

async function frameFromVideo(video: Uint8Array, mime: string) {
  const dir = await mkdtemp(join(tmpdir(), "sous-poster-"));
  const input = join(dir, `clip.${extensionFor(mime)}`);
  const output = join(dir, "poster.jpg");
  try {
    await writeFile(input, video);
    await exec("ffmpeg", ["-y", "-ss", "0.1", "-i", input, "-frames:v", "1", "-vf", "scale=720:-2", "-q:v", "4", output], {
      timeout: 20_000,
    });
    const jpeg = await readFile(output);
    return jpeg.byteLength > 0 ? new Uint8Array(jpeg) : null;
  } catch {
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function extensionFor(mime: string) {
  if (mime.includes("webm")) return "webm";
  if (mime.includes("quicktime")) return "mov";
  return "mp4";
}
