// Beat grid for a whole track: exact tempo, first-beat time and bar phase, so Live can warp it
// onto the session grid. Built for drum-machine music (constant tempo, a kick on every beat).
//
//   bun run src/tools/beatgrid.ts <file> [approxBpm]
import { $ } from "bun";
import { estimateBpm } from "./bpm";

const RATE = 11025;
const HOP = 64; // ≈5.8 ms envelope resolution
const BINS = 96; // phase resolution when folding: one beat / 96
export const AVG_BEFORE = 0.04, AVG_AFTER = 0.04; // seconds of context around each beat when averaging kicks

export interface BeatGrid {
  bpm: number;
  firstBeat: number; // seconds of the first beat (a downbeat) at or after 0
  period: number; // seconds per beat
  drift: number; // ms between first-half and second-half beat phase (lock quality)
  sharpness: number; // peak/mean of the folded pulse (≫1 = clear beat)
  attackSpread: number; // ms, median absolute deviation of per-beat attack times (≈0 = tight)
}

async function decode(file: string): Promise<Float32Array> {
  return new Float32Array(await $`ffmpeg -nostdin -v quiet -i ${file} -ac 1 -ar ${RATE} -f f32le -`.arrayBuffer());
}

/** Onset strength biased to the kick: one-pole low-pass (~150 Hz), log energy per hop, positive flux. */
function kickEnvelope(s: Float32Array): Float32Array {
  const a = Math.exp((-2 * Math.PI * 150) / RATE);
  const env = new Float32Array(Math.floor(s.length / HOP));
  let y = 0, prev = 0;
  for (let h = 0; h < env.length; h++) {
    let e = 0;
    for (let i = h * HOP; i < (h + 1) * HOP; i++) { y = (1 - a) * s[i]! + a * y; e += y * y; }
    const le = Math.log1p(e * 1000);
    env[h] = Math.max(0, le - prev);
    prev = le;
  }
  return env;
}

/** Fold the envelope at a beat period (in hops) into BINS phase bins over [from, to). */
function fold(env: Float32Array, periodHops: number, from = 0, to = env.length): Float64Array {
  const bins = new Float64Array(BINS);
  for (let h = from; h < to; h++) {
    const ph = (h / periodHops) % 1;
    bins[Math.floor(ph * BINS) % BINS]! += env[h]!;
  }
  return bins;
}

function peak(bins: Float64Array): { index: number; sharpness: number } {
  let index = 0, sum = 0;
  for (let i = 0; i < BINS; i++) { sum += bins[i]!; if (bins[i]! > bins[index]!) index = i; }
  // Parabolic refinement around the peak bin (circular).
  const l = bins[(index + BINS - 1) % BINS]!, c = bins[index]!, r = bins[(index + 1) % BINS]!;
  const denom = l - 2 * c + r;
  const offset = denom !== 0 ? (0.5 * (l - r)) / denom : 0;
  return { index: (index + offset + BINS) % BINS, sharpness: c / (sum / BINS) };
}

export async function beatGrid(file: string, approxBpm?: number): Promise<BeatGrid> {
  const s = await decode(file);
  const duration = s.length / RATE;
  const env = kickEnvelope(s);
  const hopsPerSec = RATE / HOP;
  const coarse = approxBpm ?? (await estimateBpm(file, duration));

  // Tempo: the period whose fold over the WHOLE track is sharpest. A wrong tempo smears the
  // pulse across bins as phase drifts; the right one stacks every kick in the same bin.
  let best = { bpm: coarse, sharpness: 0, index: 0 };
  for (let bpm = coarse - 0.6; bpm <= coarse + 0.6; bpm += 0.002) {
    const { sharpness, index } = peak(fold(env, (60 / bpm) * hopsPerSec));
    if (sharpness > best.sharpness) best = { bpm, sharpness, index };
  }
  const periodHops = (60 / best.bpm) * hopsPerSec;
  const period = 60 / best.bpm;
  const beatPhase = (best.index / BINS) * period; // seconds of the first beat in [0, period)

  // Lock check: fold each half separately at the chosen tempo and compare phases.
  const half = Math.floor(env.length / 2);
  const p1 = peak(fold(env, periodHops, 0, half)).index, p2 = peak(fold(env, periodHops, half)).index;
  let dBins = Math.abs(p1 - p2); dBins = Math.min(dBins, BINS - dBins);
  const drift = (dBins / BINS) * period * 1000;

  // Kick attack: the fold above finds where the envelope's FLUX peaks, which trails the attack.
  // At every beat, look for the moment the raw signal first rises to 30% of that beat's peak
  // and take the median offset — the attack, where Live's own transient markers would sit.
  const attack = attackOffset(s, beatPhase, period, duration);
  // Second stage: one averaged kick per track, its attack start at a low threshold. Per-beat
  // threshold crossings are biased by kick shape (a clicky 909 crosses 30% sooner than a boomy
  // 808); the average is clean enough to find where the hit actually begins.
  const averaged = averagedAttack(s, attack.strongBeats.map((t) => t + attack.offset));
  const beat0 = (((beatPhase + attack.offset + averaged) % period) + period) % period;

  // Bar phase: arrangement changes (elements entering/leaving) land on bar lines. Score each of
  // the 4 beat offsets by the log-energy change between the beat before and the beat after.
  const beatEnergy: number[] = [];
  for (let t = beat0; t + period <= duration; t += period) {
    let e = 0;
    const a = Math.floor(t * RATE), b = Math.floor((t + period) * RATE);
    for (let i = a; i < b; i++) e += s[i]! * s[i]!;
    beatEnergy.push(Math.log1p(e));
  }
  const barScore = [0, 0, 0, 0];
  for (let k = 1; k < beatEnergy.length; k++) barScore[k % 4]! += Math.abs(beatEnergy[k]! - beatEnergy[k - 1]!);
  const barOffset = barScore.indexOf(Math.max(...barScore));

  return {
    bpm: Math.round(best.bpm * 1000) / 1000,
    firstBeat: beat0 + barOffset * period,
    attackSpread: attack.spread,
    period,
    drift: Math.round(drift * 10) / 10,
    sharpness: Math.round(best.sharpness * 100) / 100,
  };
}

if (import.meta.main) {
  const [file, bpm] = process.argv.slice(2);
  if (!file) throw new Error("usage: beatgrid.ts <file> [approxBpm]");
  console.log(JSON.stringify(await beatGrid(file, bpm ? Number(bpm) : undefined)));
}

/** Median offset (s) from the folded beat phase to the kick attack, and its spread (ms). */
function attackOffset(s: Float32Array, beatPhase: number, period: number, duration: number) {
  // Kick band only (two one-pole low-passes at 100 Hz) so 303 lines and hats cannot trip the
  // detector; the filter delay is the same for every track, so relative alignment is unaffected.
  // Then rectify and smooth over ~0.5 ms: fine enough to see the attack edge.
  const lp = Math.exp((-2 * Math.PI * 100) / RATE), a = Math.exp(-1 / (0.0005 * RATE));
  const env = new Float32Array(s.length);
  let y1 = 0, y2 = 0, y = 0;
  for (let i = 0; i < s.length; i++) {
    y1 = (1 - lp) * s[i]! + lp * y1;
    y2 = (1 - lp) * y1 + lp * y2;
    y = (1 - a) * Math.abs(y2) + a * y;
    env[i] = y;
  }

  const before = Math.round(0.06 * RATE), after = Math.round(0.06 * RATE);
  const beats: { t: number; offset: number; strength: number }[] = [];
  for (let t = beatPhase + period; t + period < duration; t += period) {
    const c = Math.round(t * RATE), lo = Math.max(0, c - before), hi = Math.min(env.length, c + after);
    let pk = lo;
    for (let i = lo; i < hi; i++) if (env[i]! > env[pk]!) pk = i;
    let floor = Infinity;
    for (let i = lo; i < pk; i++) floor = Math.min(floor, env[i]!);
    if (!(floor < Infinity)) continue;
    const threshold = floor + 0.3 * (env[pk]! - floor);
    let on = pk;
    while (on > lo && env[on - 1]! > threshold) on--;
    beats.push({ t, offset: (on - c) / RATE, strength: env[pk]! - floor });
  }
  // Only beats with a real kick: at least half the typical kick strength (drops breakdowns).
  const strengths = beats.map((b) => b.strength).sort((x, z) => x - z);
  const typical = strengths[Math.floor(strengths.length * 0.75)] ?? 0;
  const strong = beats.filter((b) => b.strength >= 0.5 * typical);
  const offsets = strong.map((b) => b.offset);
  offsets.sort((x, z) => x - z);
  const median = offsets[Math.floor(offsets.length / 2)] ?? 0;
  const dev = offsets.map((o) => Math.abs(o - median)).sort((x, z) => x - z);
  return {
    offset: median,
    spread: Math.round((dev[Math.floor(dev.length / 2)] ?? 0) * 100000) / 100,
    strongBeats: strong.map((b) => b.t),
  };
}

/** Beat-synchronous average of the broadband attack envelope around the given beat times. */
export function averageKick(s: Float32Array, beats: number[]): Float32Array {
  const a = Math.exp(-1 / (0.0005 * RATE));
  const before = Math.round(AVG_BEFORE * RATE), after = Math.round(AVG_AFTER * RATE);
  const avg = new Float32Array(before + after);
  let n = 0;
  for (const t of beats) {
    const c = Math.round(t * RATE);
    if (c - before - 200 < 0 || c + after > s.length) continue;
    // Smooth the rectified signal, starting 200 samples early so the filter has settled.
    let y = 0;
    for (let i = c - before - 200; i < c - before; i++) y = (1 - a) * Math.abs(s[i]!) + a * y;
    for (let k = 0; k < before + after; k++) { y = (1 - a) * Math.abs(s[c - before + k]!) + a * y; avg[k]! += y; }
    n++;
  }
  for (let k = 0; k < avg.length; k++) avg[k]! /= Math.max(1, n);
  return avg;
}

/** Seconds from the given beat times to the averaged kick's perceptual attack: the
 *  slope-weighted centre of its rise (from 15% of the rise up to the peak). The ear places a beat
 *  where the energy climbs fastest, not where it first moves, so slow-rising kicks sit later. */
function averagedAttack(s: Float32Array, beats: number[]): number {
  const avg = averageKick(s, beats);
  const before = Math.round(AVG_BEFORE * RATE);
  let pk = 0;
  for (let k = 0; k < avg.length; k++) if (avg[k]! > avg[pk]!) pk = k;
  let floor = Infinity;
  for (let k = 0; k <= pk; k++) floor = Math.min(floor, avg[k]!);
  const threshold = floor + 0.15 * (avg[pk]! - floor);
  let on = pk;
  while (on > 0 && avg[on - 1]! > threshold) on--;
  let w = 0, wk = 0;
  for (let k = on + 1; k <= pk; k++) { const slope = Math.max(0, avg[k]! - avg[k - 1]!); w += slope; wk += slope * k; }
  const centre = w > 0 ? wk / w : on;
  return (centre - before) / RATE;
}
