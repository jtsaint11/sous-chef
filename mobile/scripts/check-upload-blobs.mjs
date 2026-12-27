import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const banned = [
  { pattern: /new\s+Blob\s*\(/, reason: "React Native cannot construct a Blob from an ArrayBuffer or ArrayBufferView." },
  { pattern: /arrayBuffer\s*\(/, reason: "Upload code should not read files into an ArrayBuffer and wrap them in a Blob." },
  { pattern: /\{\s*uri\s*,\s*name\s*:/, reason: "Expo fetch rejects React Native FormData parts shaped like { uri, name, type }." },
];

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "ios" || entry === ".expo") continue;
    const path = join(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) walk(path, files);
    else if (/\.(ts|tsx|js|mjs)$/.test(entry)) files.push(path);
  }
  return files;
}

const hits = [];
for (const file of walk(join(root, "src")).concat(walk(join(root, "app")))) {
  const text = readFileSync(file, "utf8");
  for (const rule of banned) {
    if (rule.pattern.test(text)) hits.push(`${file}: ${rule.reason}`);
  }
}

if (hits.length) {
  console.error(hits.join("\n"));
  process.exit(1);
}

console.log("Mobile upload paths do not construct Blobs from ArrayBuffers or use Expo FormData URI parts.");
