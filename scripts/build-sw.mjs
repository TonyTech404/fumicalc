// Writes out/sw.js with a precache list of every file in the static export, so
// the whole app is on the phone after the first visit and runs with no signal.
// The cache name changes with the build, so a new deploy replaces the old cache.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const OUT = "out";
const SKIP = new Set(["sw.js", "_headers", "_redirects"]);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const hash = createHash("sha256");
const urls = [];
for (const file of walk(OUT).sort()) {
  const rel = relative(OUT, file).split(sep).join("/");
  if (SKIP.has(rel) || rel.endsWith(".map")) continue;
  hash.update(rel).update(readFileSync(file));
  // Pages are served without ".html" (index.html is "/").
  let url = "/" + rel;
  if (rel === "index.html") url = "/";
  else if (rel.endsWith("/index.html")) url = "/" + rel.slice(0, -"index.html".length);
  else if (rel.endsWith(".html")) url = "/" + rel.slice(0, -".html".length);
  urls.push(url);
}

const version = hash.digest("hex").slice(0, 12);
const template = readFileSync("scripts/sw.template.js", "utf8");
writeFileSync(
  join(OUT, "sw.js"),
  template.replace("__VERSION__", version).replace("__PRECACHE__", JSON.stringify(urls)),
);
console.log(`sw.js: ${urls.length} files precached, version ${version}`);
