import { execFile } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
const samples = [
  {
    name: "tiled",
    url: "https://github.com/ianare/exif-samples/raw/master/heic/IMG_5195.HEIC",
    portrait: true,
  },
  {
    name: "rotated-gain-map",
    url: "https://github.com/ianare/exif-samples/raw/master/heic/mobile/iphone_13_pro_max.HEIC",
    portrait: true,
  },
  {
    name: "iphone-17-pro-max",
    url: "https://github.com/keeratita/heic-converter/raw/main/test/fixtures/iphone17-pro-max-udr.heic",
    portrait: false,
  },
];

const dir = await mkdtemp(join(tmpdir(), "sous-heic-check-"));
const sniff = await import("../src/lib/media-type.ts");
const edit = await import("../src/lib/media-edit.ts");

assert(sniff.sniffMedia(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])) === "image/jpeg", "JPEG classification changed");
const video = new Uint8Array(32);
video.set([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d], 0);
assert(sniff.sniffMedia(video) === "video/mp4", "MP4 classification changed");

for (const sample of samples) {
  const response = await fetch(sample.url);
  if (!response.ok) throw new Error(`Could not download the ${sample.name} HEIC sample (${response.status}).`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert(sniff.sniffMedia(bytes.subarray(0, 64)) === "image/heic", `${sample.name} must be classified as a photo`);

  const single = await edit.photoFromUpload(bytes, "image/heic");
  await assertStoredPhoto(single, `${sample.name}-single`, sample.portrait);

  const chunked = joinChunks(bytes, 1_048_576);
  assert(chunked.byteLength === bytes.byteLength, `${sample.name} chunk join changed the HEIC length`);
  const chunkedPhoto = await edit.photoFromUpload(chunked, sniff.sniffMedia(chunked.subarray(0, 64)));
  await assertStoredPhoto(chunkedPhoto, `${sample.name}-chunked`, sample.portrait);
}

console.log("HEIC photos decode upright and full-frame on single-request and chunked uploads.");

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

async function assertStoredPhoto(photo, label, portrait) {
  assert(photo.mime === "image/jpeg", `${label} upload did not store a JPEG`);
  assert(photo.bytes[0] === 0xff && photo.bytes[1] === 0xd8, `${label} upload is not a JPEG`);
  const path = join(dir, `${label}.jpg`);
  await writeFile(path, photo.bytes);
  const probe = await exec("python3", [
    "-c",
    "from PIL import Image; import sys; im=Image.open(sys.argv[1]); print(im.size[0], im.size[1])",
    path,
  ]);
  const [width, height] = probe.stdout.trim().split(" ").map(Number);
  assert(width > 1000 && height > 1000, `${label} decoded ${width}x${height}, which is too small to be the full photo`);
  assert(Math.max(width, height) <= 2400, `${label} stayed ${width}x${height}, larger than the stored photo limit`);
  assert(portrait ? height > width : width > height, `${label} orientation is ${width}x${height}`);
  assert(photo.bytes.byteLength < 2_500_000, `${label} stored ${photo.bytes.byteLength} bytes`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
