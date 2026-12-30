import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import ffmpegPath from "ffmpeg-static";
import { HttpError } from "./http";

const exec = promisify(execFile);

export const HERO_CLIP_MAX_SECONDS = 60;
export const STEP_CLIP_MAX_SECONDS = 20;
export const MAX_SHORT_SIDE = 720;
export const MAX_LONG_SIDE = 1280;

export type VideoPurpose = "hero" | "step";

export function clipLimitSeconds(purpose: VideoPurpose) {
  return purpose === "step" ? STEP_CLIP_MAX_SECONDS : HERO_CLIP_MAX_SECONDS;
}

export function parseVideoPurpose(value: unknown): VideoPurpose {
  return value === "step" ? "step" : "hero";
}

export async function guardUploadedVideo(bytes: Uint8Array, mime: string, purpose: VideoPurpose) {
  const probe = await probeVideo(bytes, mime);
  const limit = clipLimitSeconds(purpose);
  if (probe.duration > limit + 0.35) {
    throw new HttpError(
      400,
      purpose === "step"
        ? `Step clips can be up to ${STEP_CLIP_MAX_SECONDS} seconds. Trim this clip and try again.`
        : `Recipe videos can be up to ${HERO_CLIP_MAX_SECONDS} seconds. Trim this clip and try again.`,
    );
  }
  const oversized = probe.width > 0 && probe.height > 0 && (Math.min(probe.width, probe.height) > MAX_SHORT_SIDE || Math.max(probe.width, probe.height) > MAX_LONG_SIDE);
  const needsTranscode = oversized || mime !== "video/mp4" || !probe.playableMp4;
  if (!needsTranscode) return { bytes, mime: "video/mp4" as const };
  const next = await transcodeTo720(bytes, mime, limit);
  if (!next) {
    if (oversized) throw new HttpError(400, "This video is larger than 720p. Export a 720p copy and try again.");
    return { bytes, mime };
  }
  const after = await probeVideo(next, "video/mp4");
  if (after.duration > limit + 0.35) {
    throw new HttpError(
      400,
      purpose === "step"
        ? `Step clips can be up to ${STEP_CLIP_MAX_SECONDS} seconds. Trim this clip and try again.`
        : `Recipe videos can be up to ${HERO_CLIP_MAX_SECONDS} seconds. Trim this clip and try again.`,
    );
  }
  return { bytes: next, mime: "video/mp4" as const };
}

export async function probeVideo(bytes: Uint8Array, mime: string) {
  const bin = ffmpegBin();
  if (!bin) {
    return { duration: mp4Duration(bytes), width: 0, height: 0, playableMp4: mime === "video/mp4" };
  }
  const dir = await mkdtemp(join(tmpdir(), "passata-probe-"));
  const input = join(dir, `clip.${extensionFor(mime)}`);
  try {
    await writeFile(input, bytes);
    try {
      await exec(bin, ["-hide_banner", "-i", input], { timeout: 20_000 });
    } catch (error) {
      const stderr = error && typeof error === "object" && "stderr" in error ? String(error.stderr) : "";
      return parseProbe(stderr, mime, bytes);
    }
    return parseProbe("", mime, bytes);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function transcodeTo720(bytes: Uint8Array, mime: string, maxSeconds: number) {
  const bin = ffmpegBin();
  if (!bin) return null;
  const dir = await mkdtemp(join(tmpdir(), "passata-720-"));
  const input = join(dir, `clip.${extensionFor(mime)}`);
  const output = join(dir, "play.mp4");
  try {
    await writeFile(input, bytes);
    const scale =
      "scale=w='if(gte(iw,ih),min(1280,iw),min(720,iw))':h='if(gte(iw,ih),min(720,ih),min(1280,ih))':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p";
    await exec(
      bin,
      [
        "-y",
        "-i",
        input,
        "-t",
        String(maxSeconds),
        "-vf",
        scale,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "23",
        "-pix_fmt",
        "yuv420p",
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
    console.error(error instanceof Error ? error.message : "720p transcode failed");
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function parseProbe(stderr: string, mime: string, bytes: Uint8Array) {
  const durationMatch = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const duration = durationMatch
    ? Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3])
    : mp4Duration(bytes);
  const size = stderr.match(/Video:.*?(\d{2,5})x(\d{2,5})/);
  const width = size ? Number(size[1]) : 0;
  const height = size ? Number(size[2]) : 0;
  const playableMp4 = mime === "video/mp4" && /Video:\s*h264/i.test(stderr) && !/hvc1|hev1|dvh1|dvhe/i.test(stderr);
  return { duration: Number.isFinite(duration) ? duration : 0, width, height, playableMp4 };
}

function mp4Duration(bytes: Uint8Array) {
  const buf = Buffer.from(bytes);
  const moov = buf.indexOf("moov");
  if (moov < 0) return 0;
  const mvhd = buf.indexOf("mvhd", moov);
  if (mvhd < 0 || mvhd + 32 > buf.length) return 0;
  const version = buf[mvhd + 4] ?? 0;
  if (version === 1) {
    const timescale = buf.readUInt32BE(mvhd + 24);
    const duration = Number(buf.readBigUInt64BE(mvhd + 28));
    return timescale > 0 ? duration / timescale : 0;
  }
  const timescale = buf.readUInt32BE(mvhd + 16);
  const duration = buf.readUInt32BE(mvhd + 20);
  return timescale > 0 ? duration / timescale : 0;
}

function ffmpegBin() {
  return ffmpegPath || "ffmpeg";
}

function extensionFor(mime: string) {
  if (mime.includes("webm")) return "webm";
  if (mime.includes("quicktime")) return "mov";
  return "mp4";
}
