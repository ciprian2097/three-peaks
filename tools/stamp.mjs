// Fingerprints the cached files, so installed copies notice a new version. `--write` updates sw.js.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
export function fingerprint() {
  const sw = readFileSync(new URL("sw.js", root), "utf8");
  const files = [...sw.match(/const FILES = \[([^\]]+)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const hash = createHash("sha256");
  for (const f of files) hash.update(readFileSync(new URL(f, root)));
  return { sw, files, version: hash.digest("hex").slice(0, 10), current: sw.match(/VERSION = "([^"]*)"/)[1] };
}
if (process.argv.includes("--write")) {
  const { sw, version } = fingerprint();
  writeFileSync(new URL("sw.js", root), sw.replace(/VERSION = "[^"]*"/, `VERSION = "${version}"`));
  console.log(version);
}
