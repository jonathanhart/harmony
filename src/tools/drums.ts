// Kick and hat patterns for the loop set's first slot, one per card row, played on the Core
// Library's 909 Core Kit. Kick only, or kick with closed hats, open hats or ride; no snares,
// claps or percussion (those live on the next slot).
//
// One string per voice, one character per 16th, 16 or 32 long:
//   X accent   x hit   o ghost   . rest
import type { Line, Note } from "./keyed";

export const PADS = { kick: 36, closed: 42, open: 46, ride: 51 } as const;
type Voice = keyof typeof PADS;
const VELOCITY: Record<string, number> = { X: 127, x: 100, o: 60 };

const FOUR = "x...x...x...x...";
export const KICK_HATS: [string, Partial<Record<Voice, string>>][] = [
  ["Four on the Floor", { kick: FOUR }],
  ["Offbeat Open Hat", { kick: FOUR, open: "..x...x...x...x." }],
  ["Sixteenth Hats", { kick: FOUR, closed: "oxoxoxoxoxoxoxox" }],
  ["Eighth Hats", { kick: FOUR, closed: "x.x.x.x.x.x.x.x." }],
  ["Techno Tick", { kick: FOUR, closed: "..x...x...x...x.", open: "......x.......x." }],
  ["House Shuffle", { kick: FOUR, closed: "x.xx..x.x.xx..x.", open: "..x...x...x...x." }],
  ["Ride Out", { kick: FOUR, ride: "x.x.x.x.x.x.x.x." }],
  ["Kick Only Double", { kick: "x...x...x...x.x." }],
  ["Broken Kick", { kick: "x..x..x...x..x..", closed: "..x...x...x...x." }],
  ["Half Time", { kick: "x.......x.......", closed: "x.x.x.x.x.x.x.x.", open: "..............x." }],
  ["Gallop Hats", { kick: FOUR, closed: ".xx..xx..xx..xx." }],
  ["Minimal", { kick: FOUR, closed: "....x.......x..." }],
  ["Ghost Kick", { kick: "x...x...x...x..o" + "x...x...x..ox..." }],
  ["Fill Roll", { kick: FOUR + "x...x...x.x.xxxx", closed: "..x...x...x...x." + "..x...x........." }],
  ["Open and Ride", { kick: FOUR, open: "..x...x...x...x.", ride: "x.x.x.x.x.x.x.x." }],
  ["Driving Sixteenths", { kick: FOUR, closed: "xoooxoooxoooxooo", open: "..x...x...x...x." }],
];

export function drumLine(name: string, voices: Partial<Record<Voice, string>>): Line {
  const lengths = new Set(Object.values(voices).map((v) => v!.length));
  if (lengths.size !== 1) throw new Error(`${name}: voices differ in length`);
  const steps = [...lengths][0]!;
  if (steps !== 16 && steps !== 32) throw new Error(`${name}: ${steps} steps, not 16 or 32`);
  const notes: Note[] = [];
  for (const [voice, hits] of Object.entries(voices) as [Voice, string][]) {
    [...hits].forEach((c, step) => {
      if (c === ".") return;
      if (!(c in VELOCITY)) throw new Error(`${name}: bad hit "${c}"`);
      notes.push({ time: step / 4, duration: 0.2, pitch: PADS[voice], velocity: VELOCITY[c]! });
    });
  }
  notes.sort((a, b) => a.time - b.time || a.pitch - b.pitch);
  return { name, beats: steps / 4, notes };
}

export const DRUM_LINES = KICK_HATS.map(([n, v]) => drumLine(n, v));
