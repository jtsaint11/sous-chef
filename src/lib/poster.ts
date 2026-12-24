import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import ffmpegPath from "ffmpeg-static";
import { one, sql } from "./db";
import { toBytes } from "./bytes";

const exec = promisify(execFile);
const preparing = new Map<string, Promise<void>>();
const posters = new Map<string, Promise<Uint8Array | null>>();

export function ensurePlayable(id: string) {
  const current = preparing.get(id);
  if (current) return current;
  const next = prepare(id).finally(() => preparing.delete(id));
  preparing.set(id, next);
  return next;
}

export async function ensurePoster(id: string) {
  const current = posters.get(id);
  if (current) return current;
  const next = makePoster(id).finally(() => posters.delete(id));
  posters.set(id, next);
  const poster = await next;
  void ensurePlayable(id);
  return poster;
}

async function makePoster(id: string) {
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
  if (jpeg) await sql(`update media set poster = $2 where id = $1`, [id, jpeg]);
  return jpeg;
}

async function prepare(id: string) {
  const row = await one<{ mime: string; poster: unknown; bytes: unknown; playback_ready: boolean }>(
    `select mime, poster, bytes, playback_ready from media where id = $1`,
    [id],
  );
  if (!row || !row.mime.startsWith("video/")) return;
  if (row.playback_ready) return;
  const video = toBytes(row.bytes);
  if (!video.byteLength) return;
  const prepared = await transcode(video, row.mime);
  const poster = row.poster ? toBytes(row.poster) : null;
  if (prepared) {
    await sql(`update media set bytes = $2, mime = 'video/mp4', poster = coalesce($3, poster), playback_ready = true where id = $1`, [
      id,
      prepared,
      poster && poster.byteLength > 0 ? poster : null,
    ]);
    return;
  }
  await sql(`update media set playback_ready = true where id = $1`, [id]);
}

async function transcode(video: Uint8Array, mime: string) {
  const bin = ffmpegBin();
  if (!bin) return null;
  const dir = await mkdtemp(join(tmpdir(), "sous-video-"));
  const input = join(dir, `clip.${extensionFor(mime)}`);
  const output = join(dir, "play.mp4");
  try {
    await writeFile(input, video);
    await exec(
      bin,
      [
        "-y",
        "-i",
        input,
        "-vf",
        "scale='min(1280,iw)':-2",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "26",
        "-c:a",
        "aac",
        "-movflags",
        "+faststart",
        output,
      ],
      { timeout: 600_000 },
    );
    const next = await readFile(output);
    return next.byteLength > 0 ? new Uint8Array(next) : null;
  } catch (error) {
    console.error(error instanceof Error ? error.message : "video transcode failed");
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function frameFromVideo(video: Uint8Array, mime: string) {
  const bin = ffmpegBin();
  if (!bin) return null;
  const dir = await mkdtemp(join(tmpdir(), "sous-poster-"));
  const input = join(dir, `clip.${extensionFor(mime)}`);
  const output = join(dir, "poster.jpg");
  try {
    await writeFile(input, video);
    await exec(bin, ["-y", "-ss", "0.1", "-i", input, "-frames:v", "1", "-vf", "scale=720:-2", "-q:v", "4", output], {
      timeout: 30_000,
    });
    const jpeg = await readFile(output);
    return jpeg.byteLength > 0 ? new Uint8Array(jpeg) : null;
  } catch (error) {
    console.error(error instanceof Error ? error.message : "poster failed");
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function ffmpegBin() {
  return ffmpegPath || "ffmpeg";
}

function extensionFor(mime: string) {
  if (mime.includes("webm")) return "webm";
  if (mime.includes("quicktime")) return "mov";
  return "mp4";
}
