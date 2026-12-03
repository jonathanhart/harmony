// Cross-track kick phase check at waveform level, before and after phase-locking.
// "After" re-extracts every kick from the audio at its corrected grid, so it is a real
// measurement, not arithmetic on the correction.
//
//   bun run src/tools/phasecheck.ts <a.wav> <b.wav> ...
import { alignKicks, attackEdge, kickGrid, kickOffset, templateAt } from "./kickgrid";

const files = process.argv.slice(2);
if (files.length < 2) throw new Error("usage: phasecheck.ts <a.wav> <b.wav> ...");

const tracks = [];
for (const file of files) tracks.push({ file, name: file.split("/").pop()!.replace(/\.wav$/, ""), g: await kickGrid(file) });
const grids = tracks.map((t) => t.g);

const alignment = alignKicks(grids);
const ref = alignment.findIndex((a) => a.method === "reference");
const refT = await templateAt(tracks[ref]!.file, grids[ref]!.firstBeat, grids[ref]!.kickTimes);

console.log(`reference kick: ${tracks[ref]!.name}`);
console.log("shift applied · re-measured offset after (waveform / envelope) · similarity · method");
let worst = 0;
for (const [i, t] of tracks.entries()) {
  const a = alignment[i]!;
  const after = await templateAt(t.file, t.g.firstBeat, t.g.kickTimes);
  const wave = kickOffset(refT, after).ms, env = kickOffset(attackEdge(refT), attackEdge(after)).ms;
  const used = a.method === "envelope" ? env : wave;
  worst = Math.max(worst, Math.abs(used));
  console.log(`  ${a.shiftMs >= 0 ? "+" : ""}${a.shiftMs.toFixed(2).padStart(6)} ms → ${wave.toFixed(3).padStart(7)} / ${env.toFixed(3).padStart(7)} ms · ${a.corr.toFixed(2)} · ${a.method.padEnd(9)} ${t.name}`);
}
console.log(`worst residual: ${worst.toFixed(3)} ms`);
