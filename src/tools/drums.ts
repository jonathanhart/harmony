// Drum patterns for the loop set, all on Core Library kits:
//   KICKS        slot A, 909 Core Kit. Four on the floor at full velocity, kick only.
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
// Slot A is one kick, the one that's "perfect for my vibe" (2026-12-17): a tuned-kick pickup on the
// last 16th over a plain 909 four on the floor, through Drum Buss. Every A row plays it, so any A card
// you grab is the right one, except A1: the same kick, straight. (Earlier variations, gallops and ghosts, are in git history.)
const FLOOR = "X...X...X...X...";
const THE_KICK: Partial<Record<Voice, string>> = { kick: "X...X...X...X..X", kick909: FLOOR };
// A1 is the same two kicks as a straight four, no pickup, for when the gallop is too much.
const STRAIGHT: Partial<Record<Voice, string>> = { kick: FLOOR, kick909: FLOOR };
export const KICKS: [string, Partial<Record<Voice, string>>][] = [
  ["Floor", STRAIGHT],
  ...Array.from({ length: 11 }, (): [string, Partial<Record<Voice, string>>] => ["Pickup", THE_KICK]),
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
  ["Triangle Shimmer", { triangle: "x.......x.......", triangleMute: "..x...x...x..x.x", bongoLow: "......x.......x." }],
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

// Slot E, Wildcard: a Drum Rack of Core Library textures, one sample per pad (the Harmony control
// surface builds the rack when the set opens; WILDCARD_SAMPLES says which). 2026-12-20: "I want every
// single E card to be an exploration ... no what's and yeahs. all wonderment". Each row is its own
// 4-bar journey built around one texture: bells, birds, swells, a radio searching, modular rain.
export const WILD_PADS = {
  swells: 36, bells: 37, eko: 38, futur: 39, firstOne: 40, hiHo: 41,
  birds: 42, strings: 43, radio: 44, klic: 45, modular: 46, plucks: 47,
} as const;
type WildVoice = keyof typeof WILD_PADS;
// Pad -> sample, under the Core Library's Samples folder. The pad order matches WILD_PADS.
export const WILDCARD_SAMPLES: [WildVoice, string][] = [
  ["swells", "Ambient & Evolving/Ambient Swells.wav"], ["bells", "Ambient & Evolving/Dark Bells.aif"],
  ["eko", "Ambient & Evolving/Eko.wav"], ["futur", "Ambient & Evolving/Futuristich.aif"],
  ["firstOne", "Ambient & Evolving/First One.aif"], ["hiHo", "Ambient & Evolving/Hi Ho.aif"],
  ["birds", "Chords & Stabs/Keys Birds.wav"], ["strings", "Chords & Stabs/Strings Bendy.wav"],
  ["radio", "Texture/FX Radio Station Search.wav"], ["klic", "Texture/Rising Klic.aif"],
  ["modular", "Synth/Reverberant Modular.wav"], ["plucks", "Synth/Velo-Rezzo Plucks.wav"],
];
// A 4-bar line from {step: hit}: 64 sixteenths, rests everywhere else.
const at = (hits: Record<number, string>) => Array.from({ length: 64 }, (_, i) => hits[i] ?? ".").join("");
export const WILDCARD: [string, Partial<Record<WildVoice, string>>][] = [
  ["Bird Garden", { birds: at({ 0: "X", 32: "x" }), eko: at({ 12: "o", 44: "o" }) }],
  ["Dark Bells", { bells: at({ 0: "X" }), klic: at({ 56: "o" }) }],
  ["Swell Tide", { swells: at({ 0: "X", 32: "x" }) }],
  ["Futurist", { futur: at({ 0: "X" }), eko: at({ 24: "o", 40: "o" }) }],
  ["First Light", { firstOne: at({ 0: "X" }), birds: at({ 40: "o" }) }],
  ["Hi Ho", { hiHo: at({ 0: "X" }), strings: at({ 28: "o" }) }],
  ["Radio Drift", { radio: at({ 0: "X" }), klic: at({ 30: "x", 62: "x" }) }],
  ["Rezzo Plucks", { plucks: at({ 0: "X" }) }],
  ["Bendy Strings", { strings: at({ 0: "x", 20: "x", 32: "x", 52: "x" }), eko: at({ 10: "o", 42: "o" }) }],
  ["Modular Rain", { modular: at({ 0: "X", 32: "x" }), klic: at({ 24: "o" }) }],
  ["Echo Field", { eko: at({ 0: "x", 6: "x", 16: "x", 22: "x", 38: "x", 48: "x" }), swells: at({ 32: "o" }) }],
  ["Wonder Wall", { bells: at({ 0: "x" }), birds: at({ 16: "x" }), modular: at({ 32: "x" }), swells: at({ 48: "x" }) }],
];

export function drumLine<V extends string>(name: string, voices: Partial<Record<V, string>>, pads: Record<V, number>): Line {
  const lengths = new Set((Object.values(voices) as string[]).map((v) => v.length));
  if (lengths.size !== 1) throw new Error(`${name}: voices differ in length`);
  const steps = [...lengths][0]!;
  if (![16, 32, 64].includes(steps)) throw new Error(`${name}: ${steps} steps, not 16, 32 or 64`);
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
// Textures ring: each note holds until that pad's next hit (or the loop's end), so a pad's Simpler
// lets the whole sample play whether it's in one-shot or classic mode.
const ring = (l: Line): Line => ({ ...l, notes: l.notes.map((n) => {
  const next = l.notes.filter((m) => m.pitch === n.pitch && m.time > n.time).map((m) => m.time);
  return { ...n, duration: Math.min(...next, l.beats) - n.time };
}) });
export const WILDCARD_LINES = WILDCARD.map(([n, v]) => ring(drumLine(n, v, WILD_PADS)));
