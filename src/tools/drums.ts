// Drum patterns for the loop set, all on Core Library kits:
//   KICKS        slot A, 909 Core Kit. Kick only, nothing else.
//   HATS_SNARES  slot B, 909 Core Kit. Hats, snares, claps, rim and ride; no kick.
//   PERCUSSION   slot C, Percussion Core Kit. Hand percussion; no kick, snare or hats.
//
// One string per voice, one character per 16th, 16 or 32 long:
//   X accent   x hit   o ghost   . rest
import type { Line, Note } from "./keyed";

// 909 Core Kit pads. It has two kick samples: a tuned one (36) and the plain 909 (41).
export const PADS = { kick: 36, kick909: 41, rim: 37, snare: 38, clap: 39, closed: 42, open: 46, ride: 51 } as const;
export const KICK_PADS = [PADS.kick, PADS.kick909];
type Voice = keyof typeof PADS;
export const PERC_PADS = {
  congaLow: 36, clave: 37, congaHigh: 38, cowbell: 39, congaMute: 40, shaker: 41, cabasa: 42,
  bongoLow: 43, triangleMute: 44, bongoHigh: 45, triangle: 46, woodBlock: 47, tambourine: 48, tambShake: 49,
} as const;
type PercVoice = keyof typeof PERC_PADS;
const VELOCITY: Record<string, number> = { X: 127, x: 100, o: 60 };

const FOUR = "x...x...x...x...";
export const KICKS: [string, Partial<Record<Voice, string>>][] = [
  ["Four on the Floor", { kick: FOUR }],
  ["Hard 909", { kick909: "X...X...X...X..." }],
  ["Ghost Kick", { kick: "x...x...x...x..o" + "x...x...x..ox..." }],
  ["Broken Kick", { kick: "x..x..x...x..x.." }],
  ["Double Tap", { kick: "x...x...x...x.x." }],
  ["Pickup", { kick: "x...x...x..xx..." }],
  ["Half Time Kick", { kick: "x.......x......." }],
  ["Pre Kick", { kick909: "X...X...X...X..x" }],
  ["Garage Skip", { kick: "x..x..x...x....." }],
  ["Two Step", { kick: "x.........x....." + "x.........x..x.." }],
  ["Rolling Fill", { kick: FOUR + "x...x...x.x.xxxx" }],
  ["Stomp", { kick909: "X...x...X...x..." , kick: "..........o....." }],
];

export const HATS_SNARES: [string, Partial<Record<Voice, string>>][] = [
  ["Offbeat Hat and Clap", { open: "..x...x...x...x.", clap: "....x.......x..." }],
  ["Sixteenths and Snare", { closed: "oxoxoxoxoxoxoxox", snare: "....x.......x..." }],
  ["Shuffle and Rim", { closed: "x.xx..x.x.xx..x.", open: "..x...x...x...x.", rim: "...x.....x....x." }],
  ["Ride and Clap Roll", { ride: "x.x.x.x.x.x.x.x." + "x.x.x.x.x.x.x.x.", clap: "....x.......x..." + "....x.......x.xx" }],
  ["Eighth Hats", { closed: "x.x.x.x.x.x.x.x." }],
  ["Techno Tick", { closed: "..x...x...x...x.", open: "......x.......x." }],
  ["Driving Sixteenths", { closed: "xoooxoooxoooxooo", open: "..x...x...x...x." }],
  ["Gallop Hats", { closed: ".xx..xx..xx..xx.", clap: "....x.......x..." }],
  ["Minimal Tick", { closed: "....x.......x...", rim: "......x.......x." }],
  ["Ride Out", { ride: "x.x.x.x.x.x.x.x.", open: "..x...x...x...x." }],
  ["Snare Roll Up", { closed: "x.x.x.x.x.x.x.x." + "x.x.x.x.x.x.x.x.", snare: "....x.......x..." + "....x...x.x.xxxx" }],
  ["Clap Stack", { clap: "....x.......x...", snare: "....x.......x..x", open: "..x...x...x...x." }],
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

export const KICK_LINES = KICKS.map(([n, v]) => drumLine(n, v, PADS));
export const HAT_LINES = HATS_SNARES.map(([n, v]) => drumLine(n, v, PADS));
export const PERCUSSION_LINES = PERCUSSION.map(([n, v]) => drumLine(n, v, PERC_PADS));
