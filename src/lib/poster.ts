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
  const video = toBytes(row.bytes);
  if (!video.byteLength) return null;
  const existing = row.poster ? toBytes(row.poster) : null;
  if (existing && existing.byteLength > 0 && playableMp4(row.mime, video)) return existing;
  const jpeg = await frameFromVideo(video, row.mime);
  if (jpeg) await sql(`update media set poster = $2 where id = $1`, [id, jpeg]);
  return jpeg ?? existing;
}

async function prepare(id: string) {
  const row = await one<{ mime: string; poster: unknown; bytes: unknown; playback_ready: boolean }>(
    `select mime, poster, bytes, playback_ready from media where id = $1`,
    [id],
  );
  if (!row || !row.mime.startsWith("video/")) return;
  const video = toBytes(row.bytes);
  if (!video.byteLength) return;
  if (row.playback_ready && playableMp4(row.mime, video) && !(await needsDownscale(video, row.mime))) return;
  const prepared = await transcode(video, row.mime);
  if (prepared) {
    const poster = await frameFromVideo(prepared, "video/mp4");
    await sql(`update media set bytes = $2, mime = 'video/mp4', poster = coalesce($3, poster), playback_ready = true where id = $1`, [
      id,
      prepared,
      poster,
    ]);
    return;
  }
}

async function transcode(video: Uint8Array, mime: string) {
  const bin = ffmpegBin();
  if (!bin) return null;
  const dir = await mkdtemp(join(tmpdir(), "sous-video-"));
  const input = join(dir, `clip.${extensionFor(mime)}`);
  const output = join(dir, "play.mp4");
  try {
    await writeFile(input, video);
    const hdr = await isHdr(bin, input);
    const filters = hdr ? [await videoFilter(bin, input)] : [await videoFilter(bin, input), `${SCALE_720},format=yuv420p`];
    for (const filter of filters) {
      try {
        await exec(
          bin,
          ["-y", "-i", input, "-vf", filter, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", output],
          { timeout: 600_000 },
        );
        const next = await readFile(output);
        if (next.byteLength > 0) return new Uint8Array(next);
      } catch (error) {
        console.error(error instanceof Error ? error.message : "video transcode failed");
      }
    }
    return null;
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
    const hdr = await isHdr(bin, input);
    const filters = hdr ? [await videoFilter(bin, input, 720)] : [await videoFilter(bin, input, 720), "scale=720:-2"];
    for (const filter of filters) {
      try {
        await exec(bin, ["-y", "-ss", "0.1", "-i", input, "-frames:v", "1", "-update", "1", "-vf", filter, "-q:v", "4", output], {
          timeout: 30_000,
        });
        const jpeg = await readFile(output);
        if (jpeg.byteLength > 0) return new Uint8Array(jpeg);
      } catch (error) {
        console.error(error instanceof Error ? error.message : "poster failed");
      }
    }
    return null;
  } catch (error) {
    console.error(error instanceof Error ? error.message : "poster failed");
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const TONEMAP = "zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p";

const SCALE_720 =
  "scale=w='if(gte(iw,ih),min(1280,iw),min(720,iw))':h='if(gte(iw,ih),min(720,ih),min(1280,ih))':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2";

async function videoFilter(bin: string, input: string, width = 1280) {
  const scale = width <= 720 ? "scale=720:-2" : SCALE_720;
  return (await isHdr(bin, input)) ? `${TONEMAP},${scale}` : `${scale},format=yuv420p`;
}

async function needsDownscale(video: Uint8Array, mime: string) {
  const { probeVideo } = await import("./video-guard");
  const probe = await probeVideo(video, mime);
  if (!probe.width || !probe.height) return false;
  return Math.min(probe.width, probe.height) > 720 || Math.max(probe.width, probe.height) > 1280;
}

async function isHdr(bin: string, input: string) {
  try {
    await exec(bin, ["-hide_banner", "-i", input], { timeout: 20_000 });
  } catch (error) {
    const stderr = error && typeof error === "object" && "stderr" in error ? String(error.stderr) : "";
    if (/arib-std-b67|smpte2084|bt2020|yuv420p10|Video:\s*hevc|hvc1|dvh1|dvhe/i.test(stderr)) return true;
    if (/Video:\s*h264|Video:\s*vp9|Video:\s*av1/i.test(stderr)) return false;
  }
  return fileLooksHdr(input);
}

async function fileLooksHdr(input: string) {
  const bytes = await readFile(input);
  const head = bytes.subarray(0, Math.min(bytes.byteLength, 2_000_000)).toString("latin1");
  const tail = bytes.subarray(Math.max(0, bytes.byteLength - 4_000_000)).toString("latin1");
  return /hvc1|hev1|dvh1|dvhe|bt2020/.test(head) || /hvc1|hev1|dvh1|dvhe|bt2020/.test(tail);
}

function playableMp4(mime: string, bytes: Uint8Array) {
  if (mime !== "video/mp4") return false;
  const head = Buffer.from(bytes.subarray(0, Math.min(bytes.byteLength, 64))).toString("latin1");
  const moov = indexOfAtom(bytes, "moov");
  const mdat = indexOfAtom(bytes, "mdat");
  if (moov < 0 || mdat < 0 || moov > mdat) return false;
  const headSample = Buffer.from(bytes.subarray(0, Math.min(bytes.byteLength, 2_000_000))).toString("latin1");
  const tailSample = Buffer.from(bytes.subarray(Math.max(0, bytes.byteLength - 4_000_000))).toString("latin1");
  return !/hvc1|hev1|dvh1|dvhe/.test(headSample) && !/hvc1|hev1|dvh1|dvhe/.test(tailSample) && head.includes("ftyp");
}

function indexOfAtom(bytes: Uint8Array, atom: string) {
  return Buffer.from(bytes).indexOf(atom);
}

function ffmpegBin() {
  return ffmpegPath || "ffmpeg";
}

function extensionFor(mime: string) {
  if (mime.includes("webm")) return "webm";
  if (mime.includes("quicktime")) return "mov";
  return "mp4";
}
