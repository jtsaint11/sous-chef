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
  if (row.playback_ready && playableMp4(row.mime, video)) return;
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
    const filters = [await videoFilter(bin, input), "scale='min(1280,iw)':-2,format=yuv420p"];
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
    const filters = [await videoFilter(bin, input, 720), "scale=720:-2"];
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

async function videoFilter(bin: string, input: string, width = 1280) {
  const scale = `scale='min(${width},iw)':-2`;
  return (await isHdr(bin, input)) ? `${TONEMAP},${scale}` : `${scale},format=yuv420p`;
}

async function isHdr(bin: string, input: string) {
  try {
    const { stdout } = await exec(bin.replace(/ffmpeg$/, "ffprobe") === bin ? "ffprobe" : bin.replace(/ffmpeg$/, "ffprobe"), [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=color_transfer,color_primaries,pix_fmt,codec_name",
      "-of",
      "csv=p=0",
      input,
    ]);
    return /arib-std-b67|smpte2084|bt2020|yuv420p10|hevc|hvc1/i.test(stdout);
  } catch {
    return /hvc1|hev1|dvh1|dvhe/.test(input) ? false : await fileLooksHdr(input);
  }
}

async function fileLooksHdr(input: string) {
  const bytes = await readFile(input);
  const text = bytes.subarray(0, Math.min(bytes.byteLength, 2_000_000)).toString("latin1");
  return /hvc1|hev1|dvh1|dvhe|bt2020/.test(text);
}

function playableMp4(mime: string, bytes: Uint8Array) {
  if (mime !== "video/mp4") return false;
  const head = Buffer.from(bytes.subarray(0, Math.min(bytes.byteLength, 64))).toString("latin1");
  const moov = indexOfAtom(bytes, "moov");
  const mdat = indexOfAtom(bytes, "mdat");
  if (moov < 0 || mdat < 0 || moov > mdat) return false;
  const sample = Buffer.from(bytes.subarray(0, Math.min(bytes.byteLength, 4_000_000))).toString("latin1");
  return !/hvc1|hev1|dvh1|dvhe/.test(sample) && head.includes("ftyp");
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
