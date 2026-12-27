import { execFile } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
const sampleUrl = "https://github.com/ianare/exif-samples/raw/master/heic/IMG_5195.HEIC";

const dir = await mkdtemp(join(tmpdir(), "sous-heic-check-"));
const sample = join(dir, "iphone.heic");
const response = await fetch(sampleUrl);
if (!response.ok) throw new Error(`Could not download the HEIC sample (${response.status}).`);
const bytes = new Uint8Array(await response.arrayBuffer());
await writeFile(sample, bytes);

const sniff = await import("../src/lib/media-type.ts");
const edit = await import("../src/lib/media-edit.ts");

assert(sniff.sniffMedia(bytes.subarray(0, 64)) === "image/heic", "HEIC must be classified as a photo");
assert(sniff.sniffMedia(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])) === "image/jpeg", "JPEG classification changed");

const video = new Uint8Array(32);
video.set([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d], 0);
assert(sniff.sniffMedia(video) === "video/mp4", "MP4 classification changed");

const single = await edit.photoFromUpload(bytes, "image/heic");
await assertFullPhoto(single, "single-request");

const chunked = joinChunks(bytes, 1_048_576);
assert(chunked.byteLength === bytes.byteLength, "Chunk join changed the HEIC length");
const chunkedPhoto = await edit.photoFromUpload(chunked, sniff.sniffMedia(chunked.subarray(0, 64)));
await assertFullPhoto(chunkedPhoto, "chunked");

console.log("HEIC photos decode to the full image on single-request and chunked uploads.");

function joinChunks(source, size) {
  const parts = [];
  for (let offset = 0; offset < source.byteLength; offset += size) {
    parts.push(source.subarray(offset, Math.min(source.byteLength, offset + size)));
  }
  const joined = new Uint8Array(source.byteLength);
  let cursor = 0;
  for (const part of parts) {
    joined.set(part, cursor);
    cursor += part.byteLength;
  }
  return joined;
}

async function assertFullPhoto(photo, label) {
  assert(photo.mime === "image/jpeg", `${label} upload did not store a JPEG`);
  const path = join(dir, `${label}.jpg`);
  await writeFile(path, photo.bytes);
  const probe = await exec("python3", ["-c", "from PIL import Image; import sys; im=Image.open(sys.argv[1]); print(im.size[0], im.size[1])", path]);
  const [width, height] = probe.stdout.trim().split(" ").map(Number);
  assert(width === 2566 && height === 3312, `${label} upload decoded ${width}x${height}, expected the full photo rather than one tile`);
  assert(photo.bytes[0] === 0xff && photo.bytes[1] === 0xd8, `${label} upload is not a JPEG`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
