export const VIDEO_MAX = 250_000_000;
export const PHOTO_MAX = 25_000_000;
export const CHUNK_MAX = 1_048_576;
/** Stay under the live host's 4.5 MB function payload limit, including multipart overhead. */
export const SINGLE_REQUEST_MAX = 3_500_000;

const VIDEO_EXT = /\.(mov|mp4|m4v|webm|3gp|3gpp)$/i;

export function sniffMedia(buf: Uint8Array): string | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (
    buf.length > 12 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return "image/webp";
  }
  if (buf.length > 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "video/webm";
  const brand = ftypBrand(buf);
  if (!brand) return null;
  if (HEIC_BRANDS.has(brand)) return "image/heic";
  if (brand.startsWith("3g")) return "video/3gpp";
  if (brand === "qt  ") return "video/quicktime";
  return "video/mp4";
}

const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1", "miaf"]);

export function isVideoFile(file: { name: string; type: string }) {
  const type = file.type.toLowerCase();
  if (
    type === "video/quicktime" ||
    type === "video/mp4" ||
    type === "video/webm" ||
    type === "video/x-m4v" ||
    type === "video/3gpp" ||
    type === "video/3gpp2" ||
    type.startsWith("video/")
  ) {
    return true;
  }
  if ((type === "" || type === "application/octet-stream") && VIDEO_EXT.test(file.name)) return true;
  return false;
}

function ftypBrand(buf: Uint8Array) {
  const limit = Math.min(buf.length - 8, 64);
  for (let i = 0; i <= limit; i++) {
    if (buf[i] === 0x66 && buf[i + 1] === 0x74 && buf[i + 2] === 0x79 && buf[i + 3] === 0x70) {
      return String.fromCharCode(buf[i + 4] ?? 0, buf[i + 5] ?? 0, buf[i + 6] ?? 0, buf[i + 7] ?? 0);
    }
  }
  return null;
}
