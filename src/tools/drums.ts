// Drum patterns for the loop set, one per card row:
//   KICK_HATS   slot A, on the Core Library's 909 Core Kit. Kick only, or kick with closed hats,
//               open hats or ride; no snares, claps or percussion.
//   PERCUSSION  slot B in the starter pack, on the Core Library's Percussion Core Kit. Hand
//               percussion that sits on top of the kick; no kick, snare or hats.
//
// One string per voice, one character per 16th, 16 or 32 long:
//   X accent   x hit   o ghost   . rest
import type { Line, Note } from "./keyed";

export const PADS = { kick: 36, closed: 42, open: 46, ride: 51 } as const;
type Voice = keyof typeof PADS;
export const PERC_PADS = {
  congaLow: 36, clave: 37, congaHigh: 38, cowbell: 39, congaMute: 40, shaker: 41, cabasa: 42,
  bongoLow: 43, triangleMute: 44, bongoHigh: 45, triangle: 46, woodBlock: 47, tambourine: 48, tambShake: 49,
} as const;
type PercVoice = keyof typeof PERC_PADS;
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

export const PERCUSSION: [string, Partial<Record<PercVoice, string>>][] = [
  ["Shaker Sixteenths", { shaker: "oxoxoxoxoxoxoxox" }],
  ["Conga Groove", { congaLow: "x.....x...x.....", congaHigh: "...x.x.....x.x..", congaMute: "..o.......o....." }],
  ["Bongo Chatter", { bongoHigh: "x.x..x.xx.x..x.x", bongoLow: "...x.....x....x." }],
  ["Clave Son", { clave: "x..x..x...x.x..." + "..x.x...x..x...." }],
  ["Cowbell Disco", { cowbell: "..x...x...x...x.", shaker: "oxoxoxoxoxoxoxox" }],
  ["Tambourine Lift", { tambourine: "....x.......x...", tambShake: "xoxoxoxoxoxoxoxo" }],
  ["Triangle Shimmer", { triangleMute: "xx.xxx.xxx.xxx.x", triangle: "..x.......x....." }],
  ["Cabasa Drive", { cabasa: "xoxxxoxxxoxxxoxx", congaLow: "......x.......x." }],
  ["Wood Block Tick", { woodBlock: "..x..x....x..x..", shaker: "o.o.o.o.o.o.o.o." }],
  ["Latin House", { congaHigh: "..x...x...x..x.x", congaLow: "x.....x.....x...", cowbell: "x...x...x...x...", shaker: "oxoxoxoxoxoxoxox" }],
  ["Afro Roll", { congaLow: "x..x..x.x..x..x.", congaHigh: "..x..x.x..x..x.x", bongoHigh: ".x...x...x...x.." }],
  ["Sparse Hits", { cowbell: "......x.........", clave: "..............x.", triangle: "x..............." }],
  ["Bongo and Tamb", { bongoHigh: "x..xx..xx..xx..x", bongoLow: "..x...x...x...x.", tambourine: "....x.......x..." }],
  ["Two Bar Call", { congaHigh: "x.x.x...........x.x.x...x.x.x.x.", congaLow: "........x..x.x.........x........" }],
  ["Shaker and Clave", { shaker: "xoooxoooxoooxooo", clave: "...x..x....x..x." }],
  ["Full Percussion", { congaLow: "x.....x.....x...", congaHigh: "...x.x.....x.x..", shaker: "oxoxoxoxoxoxoxox", cowbell: "..x...x...x...x.", tambourine: "....x.......x..." }],
];

export function drumLine<V extends string>(name: string, voices: Partial<Record<V, string>>, pads: Record<V, number>): Line {
  const lengths = new Set((Object.values(voices) as string[]).map((v) => v.length));
  if (lengths.size !== 1) throw new Error(`${name}: voices differ in length`);
  const steps = [...lengths][0]!;
  if (steps !== 16 && steps !== 32) throw new Error(`${name}: ${steps} steps, not 16 or 32`);
  const notes: Note[] = [];
  for (const [voice, hits] of Object.entries(voices) as [V, string][]) {
    [...hits].forEach((c, step) => {
      if (c === ".") return;
      if (!(c in VELOCITY)) throw new Error(`${name}: bad hit "${c}"`);
      notes.push({ time: step / 4, duration: 0.2, pitch: pads[voice], velocity: VELOCITY[c]! });
    });
  }
  notes.sort((a, b) => a.time - b.time || a.pitch - b.pitch);
  return { name, beats: steps / 4, notes };
}

export const DRUM_LINES = KICK_HATS.map(([n, v]) => drumLine(n, v, PADS));
export const PERCUSSION_LINES = PERCUSSION.map(([n, v]) => drumLine(n, v, PERC_PADS));
