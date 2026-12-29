import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const read = (path) => readFileSync(join(root, path), "utf8");

const cook = read("app/recipe/[slug]/cook.tsx");
const cache = read("src/video-cache.ts");
const ui = read("src/ui.tsx");
const clips = read("src/step-clip.tsx");
const recipe = read("app/recipe/[slug].tsx");

const failures = [];

if (!/if \(finished\) \{\s*router\.back\(\);/.test(cook)) {
  failures.push("Cook Mode Done must call router.back() on the finished screen.");
}
if (!/clip-\$\{hashUrl\(remote\)\}\.mp4/.test(cache) && !cache.includes(".mp4")) {
  failures.push("Cached videos must be stored with an .mp4 extension.");
}
if (!cache.includes("info.size !== expected")) {
  failures.push("Video cache must reject files whose size does not match the remote media.");
}
if (!ui.includes("cachedClipUri") || !ui.includes("prefetchClip") || !ui.includes('source.startsWith("file:")')) {
  failures.push("Hero/feed VideoSlide must play a cached file:// .mp4 when one is ready.");
}
if (clips.includes("createVideoPlayer")) {
  failures.push("Step clip duration probes must not create native video players.");
}
if (!recipe.includes("prefetchRecipeMedia")) {
  failures.push("Recipe Detail must prefetch the hero video before step clips.");
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("Cook Mode Done exits, and hero videos use validated .mp4 cache files.");
