// Start your own deck: set aside the card list and mappings that came with the repo, so your
// cards get their own numbers and nothing plays somebody else's mapping.
// Usage: bun run fresh-deck
import { rename } from "node:fs/promises";

const ROOT = new URL("../..", import.meta.url).pathname;
const stamp = new Date().toISOString().slice(0, 10);

for (const name of ["cards.json", "mappings.json"]) {
  const path = `${ROOT}${name}`;
  if (!(await Bun.file(path).exists())) {
    console.log(`${name}: not there, nothing to set aside`);
    continue;
  }
  const kept = `${ROOT}${name.replace(".json", `.before-${stamp}.json`)}`;
  await rename(path, kept);
  console.log(`${name} → ${kept.slice(ROOT.length)}`);
}
console.log("Fresh deck. Restart the bridge, then press m to map your cards.");
