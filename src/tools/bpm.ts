// Tempo estimate for files without a BPM tag: decode 60 s from the middle to mono 11.025 kHz,
// build an onset-strength envelope (positive energy flux per 10 ms hop), autocorrelate it, and
// pick the strongest lag in the 100–160 BPM range.
import { $ } from "bun";

const RATE = 11025;
const HOP = 110; // ≈10 ms

export async function estimateBpm(file: string, duration: number): Promise<number> {
  const start = Math.max(0, duration / 2 - 30);
  const pcm = await $`ffmpeg -nostdin -v quiet -ss ${start} -t 60 -i ${file} -ac 1 -ar ${RATE} -f f32le -`.arrayBuffer();
  const s = new Float32Array(pcm);

  const env: number[] = [];
  let prev = 0;
  for (let i = 0; i + HOP <= s.length; i += HOP) {
    let e = 0;
    for (let j = i; j < i + HOP; j++) e += s[j]! * s[j]!;
    e = Math.log1p(e);
    env.push(Math.max(0, e - prev));
    prev = e;
  }
  const mean = env.reduce((a, b) => a + b, 0) / env.length;
  const x = env.map((v) => v - mean);

  const hopsPerSec = RATE / HOP;
  let best = { bpm: 0, score: -Infinity };
  for (let bpm = 100; bpm <= 160; bpm += 0.1) {
    const lag = (60 / bpm) * hopsPerSec;
    // Fractional lag: linear interpolation; sum over 1, 2 and 4 beat multiples to favour the bar grid.
    let score = 0;
    for (const m of [1, 2, 4]) {
      const L = lag * m, l0 = Math.floor(L), f = L - l0;
      for (let i = 0; i + l0 + 1 < x.length; i++) score += x[i]! * (x[i + l0]! * (1 - f) + x[i + l0 + 1]! * f);
    }
    if (score > best.score) best = { bpm, score };
  }
  return Math.round(best.bpm * 10) / 10;
}

if (import.meta.main) {
  for (const f of process.argv.slice(2)) {
    const d = Number((await $`ffprobe -v quiet -show_entries format=duration -of csv=p=0 ${f}`.text()).trim());
    console.log(`${await estimateBpm(f, d)}\t${f}`);
  }
}
