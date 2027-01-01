import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";

export async function fetchPublic(url: URL, headers: Record<string, string>) {
  const address = await publicAddress(url.hostname);
  const transport = url.protocol === "https:" ? https : http;
  return new Promise<{ status: number; location: string; body: string }>((resolve, reject) => {
    const req = transport.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (url.protocol === "https:" ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: "GET",
        headers,
        servername: url.hostname,
        lookup: (_hostname, options, callback) => {
          if (options.all) callback(null, [{ address: address.address, family: address.family }]);
          else callback(null, address.address, address.family);
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.byteLength;
          if (size > 1_500_000) {
            req.destroy();
            reject(new Error("That page could not be opened."));
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            location: String(res.headers.location ?? ""),
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    req.setTimeout(12_000, () => {
      req.destroy();
      reject(new Error("That page could not be opened."));
    });
    req.on("error", () => reject(new Error("That page could not be opened.")));
    req.end();
  });
}

async function publicAddress(hostname: string) {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("That link cannot be imported.");
  }
  const records = await lookup(host, { all: true, verbatim: true });
  if (!records.length) throw new Error("That page could not be opened.");
  if (records.some((record) => isPrivateAddress(record.address))) {
    throw new Error("That link cannot be imported.");
  }
  const chosen = records[0];
  if (!chosen) throw new Error("That page could not be opened.");
  return chosen;
}

export function isPrivateAddress(address: string) {
  const normalized = address.toLowerCase().split("%")[0] ?? "";
  const mapped = mappedIpv4(normalized);
  if (mapped) return isPrivateIpv4(mapped);
  if (normalized.includes(":")) return isPrivateIpv6(normalized);
  return isPrivateIpv4(normalized);
}

function mappedIpv4(address: string) {
  const dotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(address);
  if (dotted?.[1]) return dotted[1];
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(address);
  if (!hex?.[1] || !hex[2]) return "";
  const high = Number.parseInt(hex[1], 16);
  const low = Number.parseInt(hex[2], 16);
  return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
}

function isPrivateIpv4(address: string) {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  const [a, b] = parts;
  if (a == null || b == null) return true;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
}

function isPrivateIpv6(address: string) {
  if (address === "::" || address === "::1") return true;
  const first = Number.parseInt(address.split(":")[0] || "0", 16);
  if (!Number.isFinite(first)) return true;
  return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80 || (first & 0xff00) === 0xff00;
}
