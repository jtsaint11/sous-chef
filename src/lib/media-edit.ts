import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import ffmpegPath from "ffmpeg-static";
import { HttpError } from "./http";
import { editsAreOriginal, type MediaEdits } from "./media-edits";

const exec = promisify(execFile);

export async function bakePhoto(bytes: Uint8Array, mime: string, edits: MediaEdits | null) {
  const photo = await photoFromUpload(bytes, mime);
  if (!edits || editsAreOriginal(edits)) return photo;
  const edited = await runPhoto(photo.bytes, photo.mime, edits);
  return edited ? { bytes: edited, mime: "image/jpeg" } : photo;
}

export async function photoFromUpload(bytes: Uint8Array, mime: string) {
  if (mime !== "image/heic") return { bytes, mime };
  const jpeg = await heicToJpeg(bytes);
  if (!jpeg) throw new HttpError(400, "That HEIC photo could not be opened.");
  return { bytes: jpeg, mime: "image/jpeg" };
}

async function heicToJpeg(bytes: Uint8Array) {
  const bin = ffmpegBin();
  if (!bin) return null;
  const dir = await mkdtemp(join(tmpdir(), "sous-heic-"));
  const input = join(dir, "photo.heic");
  const output = join(dir, "photo.jpg");
  try {
    await writeFile(input, bytes);
    const grid = await heicGrid(bin, input);
    if (grid) {
      const pattern = join(dir, "tile-%02d.jpg");
      await exec(bin, ["-y", "-i", input, "-map", "0", pattern], { timeout: 60_000 });
      const tiles = (await readdir(dir)).filter((name) => name.startsWith("tile-"));
      if (tiles.length !== grid.rows * grid.cols) return null;
      await exec(
        bin,
        [
          "-y",
          "-i",
          pattern,
          "-vf",
          `tile=${grid.cols}x${grid.rows},crop=${grid.width - (grid.width % 2)}:${grid.height - (grid.height % 2)}:0:0`,
          "-frames:v",
          "1",
          "-update",
          "1",
          "-q:v",
          "3",
          output,
        ],
        { timeout: 60_000 },
      );
    } else {
      await exec(bin, ["-y", "-i", input, "-frames:v", "1", "-update", "1", "-q:v", "3", output], { timeout: 60_000 });
    }
    const next = await readFile(output);
    return next.byteLength > 0 ? new Uint8Array(next) : null;
  } catch (error) {
    console.error(error instanceof Error ? error.message : "heic convert failed");
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function heicGrid(bin: string, input: string) {
  let stderr = "";
  try {
    const result = await exec(bin, ["-hide_banner", "-loglevel", "trace", "-i", input, "-f", "null", "-"], { timeout: 20_000 });
    stderr = String(result.stderr ?? "");
  } catch (error) {
    stderr = error && typeof error === "object" && "stderr" in error ? String(error.stderr) : "";
  }
  const match = /grid: grid_rows (\d+) grid_cols (\d+) output_width (\d+) output_height (\d+)/.exec(stderr);
  if (!match) return null;
  return { rows: Number(match[1]), cols: Number(match[2]), width: Number(match[3]), height: Number(match[4]) };
}

export async function bakeVideo(bytes: Uint8Array, mime: string, edits: MediaEdits | null) {
  if (!edits || editsAreOriginal(edits)) return null;
  return runVideo(bytes, mime, edits);
}

export async function posterAt(bytes: Uint8Array, mime: string, coverSec: number) {
  const bin = ffmpegBin();
  if (!bin) return null;
  const dir = await mkdtemp(join(tmpdir(), "sous-cover-"));
  const input = join(dir, `clip.${extensionFor(mime)}`);
  const output = join(dir, "poster.jpg");
  try {
    await writeFile(input, bytes);
    const filters = [
      "zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,scale=720:-2",
      "scale=720:-2",
    ];
    let jpeg: Buffer | null = null;
    for (const filter of filters) {
      try {
        await exec(bin, ["-y", "-ss", String(Math.max(0, coverSec)), "-i", input, "-frames:v", "1", "-vf", filter, "-q:v", "4", output], {
          timeout: 30_000,
        });
        const written = await readFile(output);
        if (written.byteLength > 0) {
          jpeg = written;
          break;
        }
      } catch (error) {
        console.error(error instanceof Error ? error.message : "cover frame failed");
      }
    }
    return jpeg ? new Uint8Array(jpeg) : null;
  } catch (error) {
    console.error(error instanceof Error ? error.message : "cover frame failed");
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function runPhoto(bytes: Uint8Array, mime: string, edits: MediaEdits) {
  const bin = ffmpegBin();
  if (!bin) return null;
  const dir = await mkdtemp(join(tmpdir(), "sous-photo-"));
  const input = join(dir, `photo.${photoExt(mime)}`);
  const output = join(dir, "edited.jpg");
  try {
    await writeFile(input, bytes);
    await exec(bin, ["-y", "-i", input, "-vf", photoFilters(edits), "-q:v", "3", output], { timeout: 60_000 });
    const next = await readFile(output);
    return next.byteLength > 0 ? new Uint8Array(next) : null;
  } catch (error) {
    console.error(error instanceof Error ? error.message : "photo edit failed");
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function runVideo(bytes: Uint8Array, mime: string, edits: MediaEdits) {
  const bin = ffmpegBin();
  if (!bin) return null;
  const dir = await mkdtemp(join(tmpdir(), "sous-edit-"));
  const input = join(dir, `clip.${extensionFor(mime)}`);
  const output = join(dir, "edited.mp4");
  try {
    await writeFile(input, bytes);
    const base = ["-y"];
    if (edits.trimStart > 0) base.push("-ss", String(edits.trimStart));
    base.push("-i", input);
    if (edits.trimEnd > edits.trimStart) base.push("-t", String(Math.max(0.1, edits.trimEnd - edits.trimStart)));
    const attempts = edits.muted ? [["-an"]] : [["-c:a", "aac"], ["-an"]];
    let next: Buffer | null = null;
    for (const filter of [videoFilters(edits), videoFilters(edits, false)]) {
      for (const audio of attempts) {
      try {
        await exec(bin, [...base, "-vf", filter, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", ...audio, output], { timeout: 600_000 });
        const written = await readFile(output);
        if (written.byteLength > 0) {
          next = written;
          break;
        }
      } catch (error) {
        console.error(error instanceof Error ? error.message : "video edit failed");
      }
      }
      if (next) break;
    }
    return next ? new Uint8Array(next) : null;
  } catch (error) {
    console.error(error instanceof Error ? error.message : "video edit failed");
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function photoFilters(edits: MediaEdits) {
  return [...geometry(edits, false), ...look(edits), "scale='min(1600,iw)':-2"].join(",");
}

function videoFilters(edits: MediaEdits, toneMap = true) {
  const color = toneMap ? ["zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p"] : [];
  return [...color, ...geometry(edits, true), ...look(edits), "scale='min(1280,iw)':-2", "scale=trunc(iw/2)*2:trunc(ih/2)*2"].join(",");
}

function geometry(edits: MediaEdits, video: boolean) {
  const filters: string[] = [];
  if (edits.rotate === 90) filters.push("transpose=1");
  if (edits.rotate === 270) filters.push("transpose=2");
  if (edits.rotate === 180) filters.push("transpose=1", "transpose=1");
  if (edits.flipH) filters.push("hflip");
  const ratio = aspectRatio(edits.aspect);
  if (ratio) {
    const zoom = Math.max(1, edits.zoom);
    if (edits.fit === "fit" && video) {
      filters.push(`scale='if(gt(a,${ratio}),1280,-2)':'if(gt(a,${ratio}),-2,1280)',pad='if(gt(a,${ratio}),iw,ih*${ratio})':'if(gt(a,${ratio}),iw/${ratio},ih)':(ow-iw)/2:(oh-ih)/2:black`);
    } else {
      filters.push(`crop='if(gt(a,${ratio}),ih*${ratio},iw)/${zoom}':'if(gt(a,${ratio}),ih,iw/${ratio})/${zoom}':'(iw-ow)/2+${edits.offsetX}*(iw-ow)/2':'(ih-oh)/2+${edits.offsetY}*(ih-oh)/2'`);
    }
  } else if (edits.zoom > 1.01) {
    filters.push(`crop=iw/${edits.zoom}:ih/${edits.zoom}:'(iw-ow)/2+${edits.offsetX}*(iw-ow)/2':'(ih-oh)/2+${edits.offsetY}*(ih-oh)/2'`);
  }
  return filters;
}

function look(edits: MediaEdits) {
  const intensity = edits.filterIntensity / 100;
  const preset = presetLook(edits.filter);
  const brightness = (edits.brightness + preset.brightness * intensity) / 100;
  const contrast = 1 + (edits.contrast + preset.contrast * intensity) / 100;
  const saturation = Math.max(0, 1 + (edits.saturation + preset.saturation * intensity) / 100);
  const warmth = (edits.warmth + preset.warmth * intensity) / 100;
  const filters = [`eq=brightness=${brightness.toFixed(3)}:contrast=${contrast.toFixed(3)}:saturation=${saturation.toFixed(3)}`];
  if (Math.abs(warmth) > 0.01) filters.push(`colorbalance=rs=${(warmth * 0.25).toFixed(3)}:bs=${(-warmth * 0.25).toFixed(3)}`);
  if (edits.vignette > 1) filters.push(`vignette=PI/${Math.max(3, 8 - edits.vignette / 20).toFixed(2)}`);
  return filters;
}

function presetLook(filter: MediaEdits["filter"]) {
  if (filter === "warm") return { brightness: 4, contrast: 6, saturation: 8, warmth: 28 };
  if (filter === "crisp") return { brightness: 2, contrast: 16, saturation: 4, warmth: -6 };
  if (filter === "golden") return { brightness: 6, contrast: 4, saturation: 10, warmth: 36 };
  if (filter === "bistro") return { brightness: -4, contrast: 12, saturation: -8, warmth: 16 };
  if (filter === "vivid") return { brightness: 2, contrast: 10, saturation: 28, warmth: 4 };
  if (filter === "matte") return { brightness: 6, contrast: -12, saturation: -16, warmth: 8 };
  if (filter === "bw") return { brightness: 0, contrast: 8, saturation: -100, warmth: 0 };
  return { brightness: 0, contrast: 0, saturation: 0, warmth: 0 };
}

function aspectRatio(aspect: MediaEdits["aspect"]) {
  if (aspect === "3:4") return 3 / 4;
  if (aspect === "4:5") return 4 / 5;
  if (aspect === "1:1") return 1;
  if (aspect === "16:9") return 16 / 9;
  if (aspect === "9:16") return 9 / 16;
  return 0;
}

function ffmpegBin() {
  return ffmpegPath || "ffmpeg";
}

function photoExt(mime: string) {
  if (mime.includes("png")) return "png";
  if (mime.includes("webp")) return "webp";
  return "jpg";
}

function extensionFor(mime: string) {
  if (mime.includes("webm")) return "webm";
  if (mime.includes("quicktime")) return "mov";
  return "mp4";
}
