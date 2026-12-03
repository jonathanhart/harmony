// Waveform-level beat grid: sub-millisecond tempo and phase from the kick drum itself.
//
//   bun run src/tools/kickgrid.ts <file> [approxBpm]
//
// Starts from beatgrid.ts (tempo to ~0.002 BPM, phase to a few ms), then:
//   1. averages the RAW waveform at every strong kick, in phase → that track's kick template
//      (303s, hats and chords vary beat to beat and cancel; the drum machine's kick doesn't)
//   2. times every kick against the template by cross-correlation, with sub-sample interpolation
//   3. fits a line through those times: slope = period, intercept = phase (jitter = residual)
//   4. iterates 1–3 with the sharper template
//   5. anchors the grid at the start of the kick's first low-frequency cycle — the zero crossing
//      where the thump begins — so different kicks (808, 909, …) line up cycle for cycle.
import { $ } from "bun";
import { beatGrid } from "./beatgrid";

export const RATE = 44100;
const TEMPLATE_BEFORE = 0.01, TEMPLATE_AFTER = 0.06; // seconds around each beat
const LP_HZ = 150;

export interface KickGrid {
  bpm: number;
  period: number;
  firstBeat: number; // seconds: a downbeat, anchored at the kick's first cycle
  jitter: number; // ms, RMS of per-kick timing residuals around the fitted line
  kicks: number; // strong kicks used
  template: Float32Array; // low-passed kick template; index TEMPLATE_BEFORE*RATE = anchor
  kickTimes: number[]; // seconds of the strong kicks used, relative to firstBeat
}

export async function decodeFull(file: string): Promise<Float32Array> {
  return new Float32Array(await $`ffmpeg -nostdin -v quiet -i ${file} -ac 1 -ar ${RATE} -f f32le -`.arrayBuffer());
}

/** Zero-phase low-pass (forward + backward one-pole, twice) so filtering never shifts timing. */
function lowpass(s: Float32Array, hz: number): Float32Array {
  const a = Math.exp((-2 * Math.PI * hz) / RATE);
  const y = Float32Array.from(s);
  for (let pass = 0; pass < 2; pass++) {
    let v = 0;
    for (let i = 0; i < y.length; i++) { v = (1 - a) * y[i]! + a * v; y[i] = v; }
    v = 0;
    for (let i = y.length - 1; i >= 0; i--) { v = (1 - a) * y[i]! + a * v; y[i] = v; }
  }
  return y;
}

/** Value at a fractional index (linear interpolation). */
const at = (s: Float32Array, x: number) => {
  const i = Math.floor(x), f = x - i;
  return (s[i] ?? 0) * (1 - f) + (s[i + 1] ?? 0) * f;
};

function buildTemplate(lp: Float32Array, times: number[]): Float32Array {
  const before = Math.round(TEMPLATE_BEFORE * RATE), len = before + Math.round(TEMPLATE_AFTER * RATE);
  const t = new Float32Array(len);
  for (const time of times) {
    const start = time * RATE - before;
    for (let k = 0; k < len; k++) t[k]! += at(lp, start + k);
  }
  for (let k = 0; k < len; k++) t[k]! /= times.length;
  return t;
}

/** Sub-sample lag (samples) that best aligns the signal at `time` with the template. */
function matchLag(lp: Float32Array, template: Float32Array, time: number, maxLag: number): number {
  const before = Math.round(TEMPLATE_BEFORE * RATE);
  const base = Math.round(time * RATE) - before;
  const score = (lag: number) => {
    let s = 0;
    for (let k = 0; k < template.length; k += 2) s += template[k]! * (lp[base + lag + k] ?? 0);
    return s;
  };
  let best = 0, bestScore = -Infinity;
  for (let lag = -maxLag; lag <= maxLag; lag++) { const sc = score(lag); if (sc > bestScore) { bestScore = sc; best = lag; } }
  const l = score(best - 1), c = bestScore, r = score(best + 1);
  const denom = l - 2 * c + r;
  const frac = denom !== 0 ? (0.5 * (l - r)) / denom : 0;
  return base + best + frac + before - time * RATE;
}

/** Least-squares line through (beat index, time); returns period, phase and RMS residual. */
function fitLine(points: { k: number; t: number }[]) {
  const n = points.length;
  let sk = 0, st = 0, skk = 0, skt = 0;
  for (const p of points) { sk += p.k; st += p.t; skk += p.k * p.k; skt += p.k * p.t; }
  const period = (n * skt - sk * st) / (n * skk - sk * sk);
  const phase = (st - period * sk) / n;
  const resid = points.map((p) => p.t - (phase + period * p.k));
  const rms = Math.sqrt(resid.reduce((a, r) => a + r * r, 0) / n);
  return { period, phase, resid, rms };
}

/** Start of the kick's first low-frequency cycle: back from the template's largest lobe to the
 *  zero crossing where that lobe begins (sub-sample). Returns seconds relative to the beat. */
function cycleStart(template: Float32Array): number {
  const before = Math.round(TEMPLATE_BEFORE * RATE);
  let pk = before;
  for (let k = 0; k < template.length; k++) if (Math.abs(template[k]!) > Math.abs(template[pk]!)) pk = k;
  // The first lobe of the kick: walk back from the peak over any earlier lobe at least 40% as big.
  const sign = (k: number) => Math.sign(template[k]!);
  let k = pk;
  for (;;) {
    let z = k;
    while (z > 0 && sign(z - 1) === sign(k)) z--;
    // previous lobe: from z-1 back to its own start
    let p = z - 1, prevPeak = 0;
    while (p > 0 && sign(p - 1) === sign(z - 1)) { prevPeak = Math.max(prevPeak, Math.abs(template[p]!)); p--; }
    if (z > 1 && prevPeak >= 0.4 * Math.abs(template[pk]!)) { k = z - 1; continue; }
    // z is the first sample of this lobe; interpolate the crossing between z-1 and z.
    const a = template[z - 1] ?? 0, b = template[z]!;
    const frac = a !== b ? a / (a - b) : 0;
    return (z - 1 + frac - before) / RATE;
  }
}

export async function kickGrid(file: string, approxBpm?: number): Promise<KickGrid> {
  const coarse = await beatGrid(file, approxBpm);
  const raw = await decodeFull(file);
  const lp = lowpass(raw, LP_HZ);
  const duration = raw.length / RATE;
  let period = coarse.period, phase = coarse.firstBeat;

  // Strong kicks: beats whose low-band energy is in the top half of the track (skips breakdowns).
  const energyAt = (t: number) => {
    let e = 0;
    const c = Math.round(t * RATE);
    for (let i = c; i < c + 0.05 * RATE && i < lp.length; i++) e += lp[i]! * lp[i]!;
    return e;
  };
  const firstK = Math.ceil((TEMPLATE_BEFORE + 0.01 - phase) / period);
  const lastK = Math.floor((duration - TEMPLATE_AFTER - 0.01 - phase) / period);
  const ks: number[] = [];
  for (let k = firstK; k <= lastK; k++) ks.push(k);
  const energies = ks.map((k) => energyAt(phase + k * period));
  const cut = [...energies].sort((a, b) => a - b)[Math.floor(energies.length * 0.5)]!;
  let strong = ks.filter((_, i) => energies[i]! >= cut);

  let fit = { period, phase, rms: 0, resid: [] as number[] };
  let template = buildTemplate(lp, strong.map((k) => phase + k * period));
  for (const maxLagMs of [5, 1.5, 0.5]) {
    const maxLag = Math.round((maxLagMs / 1000) * RATE);
    const points = strong.map((k) => {
      const t = phase + k * period;
      return { k, t: t + matchLag(lp, template, t, maxLag) / RATE };
    });
    fit = fitLine(points);
    // Drop outliers (>3× RMS) and refit.
    const kept = points.filter((_, i) => Math.abs(fit.resid[i]!) <= 3 * fit.rms + 1e-6);
    fit = fitLine(kept);
    strong = kept.map((p) => p.k);
    period = fit.period;
    phase = fit.phase;
    template = buildTemplate(lp, strong.map((k) => phase + k * period));
  }

  // Re-anchor at the start of the kick's first cycle, then keep the coarse grid's bar choice.
  const anchored = phase + cycleStart(template);
  const k0 = Math.round((coarse.firstBeat - anchored) / period);
  let firstBeat = anchored + k0 * period;
  while (firstBeat < 0) firstBeat += 4 * period;
  // Recentre the template on the anchor so templates from different tracks are comparable.
  const anchorTemplate = buildTemplate(lp, strong.slice(0, 400).map((k) => anchored + k * period));

  return {
    bpm: 60 / period,
    period,
    firstBeat,
    jitter: Math.round(fit.rms * 1e6) / 1000,
    kicks: strong.length,
    template: anchorTemplate,
    kickTimes: strong.slice(0, 400).map((k) => anchored + k * period - firstBeat),
  };
}

if (import.meta.main) {
  const [file, bpm] = process.argv.slice(2);
  if (!file) throw new Error("usage: kickgrid.ts <file> [approxBpm]");
  const g = await kickGrid(file, bpm ? Number(bpm) : undefined);
  console.log(JSON.stringify({ bpm: Number(g.bpm.toFixed(6)), firstBeat: Number(g.firstBeat.toFixed(6)), jitterMs: g.jitter, kicks: g.kicks }));
}

/** Offset (ms) that best aligns b's kick waveform onto a's, and their similarity (−1…1). */
export function kickOffset(a: Float32Array, b: Float32Array, maxMs = 6): { ms: number; corr: number } {
  const max = Math.round((maxMs / 1000) * RATE), n = Math.min(a.length, b.length);
  const norm = (x: Float32Array) => Math.sqrt(x.slice(0, n).reduce((s, v) => s + v * v, 0)) || 1;
  const na = norm(a), nb = norm(b);
  const score = (lag: number) => { let s = 0; for (let k = 0; k < n; k++) s += a[k]! * (b[k + lag] ?? 0); return s; };
  let best = 0, bs = -Infinity;
  for (let lag = -max; lag <= max; lag++) { const s = score(lag); if (s > bs) { bs = s; best = lag; } }
  const l = score(best - 1), r = score(best + 1), d = l - 2 * bs + r;
  const frac = d !== 0 ? (0.5 * (l - r)) / d : 0;
  return { ms: ((best + frac) / RATE) * 1000, corr: bs / (na * nb) };
}

export const MIN_KICK_SIMILARITY = 0.5;

/** Rising edge of a kick template's envelope (rectified, ~1 ms smoothing): where the energy climbs.
 *  Shape-agnostic enough to compare very different kicks. */
export function attackEdge(t: Float32Array): Float32Array {
  const a = Math.exp(-1 / (0.001 * RATE));
  const env = new Float32Array(t.length);
  let y = 0;
  for (let k = 0; k < t.length; k++) { y = (1 - a) * Math.abs(t[k]!) + a * y; env[k] = y; }
  const d = new Float32Array(t.length);
  for (let k = 1; k < t.length; k++) d[k] = Math.max(0, env[k]! - env[k - 1]!);
  return d;
}

export interface KickAlignment { shiftMs: number; corr: number; method: "reference" | "waveform" | "envelope" }

/** Phase-lock a set's kicks onto one reference kick (the one most similar to all the others).
 *  Similar kicks are aligned on the waveform itself, cycle for cycle; a kick too different to
 *  trust waveform correlation is aligned on its attack envelope instead. Mutates firstBeat. */
export function alignKicks(grids: KickGrid[]): KickAlignment[] {
  const sim = grids.map((a) => grids.map((b) => kickOffset(a.template, b.template).corr));
  const ref = sim.map((row) => row.reduce((s, v) => s + v, 0)).reduce((bi, v, i, arr) => (v > arr[bi]! ? i : bi), 0);
  const refT = grids[ref]!.template, refEdge = attackEdge(refT);
  return grids.map((g, i): KickAlignment => {
    if (i === ref) return { shiftMs: 0, corr: 1, method: "reference" };
    const wave = kickOffset(refT, g.template);
    const result: KickAlignment = wave.corr >= MIN_KICK_SIMILARITY
      ? { shiftMs: wave.ms, corr: wave.corr, method: "waveform" }
      : { shiftMs: kickOffset(refEdge, attackEdge(g.template)).ms, corr: wave.corr, method: "envelope" };
    g.firstBeat += result.shiftMs / 1000;
    return result;
  });
}

/** Rebuild a kick template from the audio at a (possibly corrected) grid — for verification. */
export async function templateAt(file: string, firstBeat: number, kickTimes: number[]): Promise<Float32Array> {
  const lp = lowpass(await decodeFull(file), LP_HZ);
  return buildTemplate(lp, kickTimes.map((t) => firstBeat + t));
}
