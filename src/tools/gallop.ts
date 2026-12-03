// Gallop check: would these tracks flam against each other on their beat grids?
//
//   bun run src/tools/gallop.ts <tempo> <a.wav> <b.wav> ...           pairwise kick offsets
//   bun run src/tools/gallop.ts <tempo> <a.wav> <b.wav> --listen       + render 16 bars of a+b
//
// For each track, averages its kick across every beat of its grid (beat-synchronous), then
// cross-correlates the rising edges of those averaged kicks pair by pair. A perfect grid gives
// 0 ms; a few ms is inaudible; past ~10 ms you hear a flam or gallop. The cross-correlation is
// independent of the threshold used to place the grid, so it checks that method, not itself.
import { $ } from "bun";
import { AVG_BEFORE, averageKick } from "./beatgrid";
import { alignKicks, kickGrid, type KickGrid } from "./kickgrid";

const RATE = 11025;
const MAX_LAG_MS = 25;

const args = process.argv.slice(2);
const listen = args.includes("--listen");
const [tempoArg, ...files] = args.filter((a) => a !== "--listen");
const tempo = Number(tempoArg);
if (!tempo || files.length < 2) throw new Error("usage: gallop.ts <tempo> <a.wav> <b.wav> ... [--listen]");

const decode = async (f: string) =>
  new Float32Array(await $`ffmpeg -nostdin -v quiet -i ${f} -ac 1 -ar ${RATE} -f f32le -`.arrayBuffer());

/** Positive slope of the averaged kick: where it rises, i.e. the attack. */
function risingEdge(avg: Float32Array): Float32Array {
  const d = new Float32Array(avg.length);
  for (let k = 1; k < avg.length; k++) d[k] = Math.max(0, avg[k]! - avg[k - 1]!);
  let norm = 0;
  for (const v of d) norm += v * v;
  norm = Math.sqrt(norm) || 1;
  return d.map((v) => v / norm);
}

/** Lag (ms) that best aligns b onto a; positive = b's kick lands later than a's. */
function lagMs(a: Float32Array, b: Float32Array): number {
  const max = Math.round((MAX_LAG_MS / 1000) * RATE);
  let best = { lag: 0, score: -Infinity };
  for (let lag = -max; lag <= max; lag++) {
    let score = 0;
    for (let k = 0; k < a.length; k++) { const j = k + lag; if (j >= 0 && j < b.length) score += a[k]! * b[j]!; }
    if (score > best.score) best = { lag, score };
  }
  return (best.lag / RATE) * 1000;
}

interface Analysed { file: string; name: string; grid: KickGrid; edge: Float32Array }
const grids: KickGrid[] = [];
for (const file of files) grids.push(await kickGrid(file));
alignKicks(grids);
const tracks: Analysed[] = [];
for (const [i, file] of files.entries()) {
  const grid = grids[i]!;
  const s = await decode(file);
  const beats: number[] = [];
  for (let t = grid.firstBeat; t + AVG_BEFORE < s.length / RATE; t += grid.period) beats.push(t);
  tracks.push({ file, name: file.split("/").pop()!.replace(/\.wav$/, ""), grid, edge: risingEdge(averageKick(s, beats)) });
}

console.log("kick offset vs first track (ms; |x| < 5 tight, > 10 gallops):");
let worst = 0;
for (const t of tracks) {
  const ms = lagMs(tracks[0]!.edge, t.edge);
  worst = Math.max(worst, Math.abs(ms));
  console.log(`  ${ms >= 0 ? "+" : ""}${ms.toFixed(1).padStart(5)}  ${t.name}  (${t.grid.bpm} BPM, first beat ${t.grid.firstBeat.toFixed(4)}s)`);
}
console.log(`worst offset: ${worst.toFixed(1)} ms → ${worst < 5 ? "tight" : worst < 10 ? "ok" : "GALLOP"}`);

if (listen) {
  // 16 bars from bar 17 of each track, stretched to the session tempo, layered.
  const out = `${process.env.TMPDIR ?? "/tmp"}/harmony-audition.wav`;
  const inputs: string[] = [], filters: string[] = [];
  tracks.forEach((t, i) => {
    const start = t.grid.firstBeat + 64 * t.grid.period;
    inputs.push("-ss", start.toFixed(6), "-t", (64 * t.grid.period).toFixed(6), "-i", t.file);
    filters.push(`[${i}:a]atempo=${(tempo / t.grid.bpm).toFixed(6)}[s${i}]`);
  });
  const mix = `${filters.join(";")};${tracks.map((_, i) => `[s${i}]`).join("")}amix=inputs=${tracks.length}:normalize=0,alimiter[out]`;
  await $`ffmpeg -nostdin -v error -y ${inputs} -filter_complex ${mix} -map [out] ${out}`;
  console.log(`audition: ${out}`);
  await $`open ${out}`;
}
