// The sounds every vibe draws on, and how a vibe file becomes tracks. See ../vibes.ts.
import { drumLine } from "../drums";
import { C_MINOR, parse, type Line } from "../keyed";

/** A Core Library drum kit and what's on its pads (note numbers). Kicks are left off on purpose. */
export interface Kit { preset: string; pads: Record<string, number> }

export const KITS = {
  // 70s funk and soul: vinyl snares, FunkyMoon hats, a roomy ride.
  heritage: { preset: "Heritage Kit", pads: { rim: 37, snare: 38, clap: 39, snare2: 40, hat: 42, conga: 43, shaker: 44, tomHi: 45, open: 46, tomLo: 47, tabla: 48, crash: 49, snap: 50, ride: 51 } },
  // A dry acoustic kit played with sticks: sidestick, ride, hats, toms.
  sessionDry: { preset: "SessionDry Kit", pads: { sidestick: 37, snare: 38, cowbell: 39, rimshot: 40, tomFloor: 41, hat: 42, tomLo: 43, hatFoot: 44, tomMid: 45, tomHi: 47, conga: 48, crash: 49, crash2: 50, ride: 51 } },
  // Disco and garage drum machine.
  tr707: { preset: "707 Core Kit", pads: { rim: 37, snare: 38, clap: 39, snare2: 40, hat: 42, tomLo: 43, tamb: 44, open: 46, tomMid: 47, tomHi: 48, crash: 49, cowbell: 50, ride: 51 } },
  tr808: { preset: "808 Core Kit", pads: { rim: 37, snare: 38, clap: 39, clave: 40, tomLo: 41, hat: 42, tomMid: 43, maracas: 44, tomHi: 45, open: 46, congaLo: 47, congaMid: 48, cymbal: 49, congaHi: 50, cowbell: 51 } },
  // Old rhythm box, all Latin percussion: congas, bongos, guiro, clave.
  c78: { preset: "C78 Core Kit", pads: { rim: 37, snare: 38, cowbell: 39, tamb: 40, hat: 42, conga: 43, guiroShort2: 44, bongoLo: 45, guiro: 46, bongoHi: 47, guiroShort: 48, cymbal: 49, clave: 50, metal: 51 } },
  // Boom-bap and gospel claps: a big snare, claps, tambourine, timbales.
  featPete: { preset: "Feat Pete Kit", pads: { tamb: 37, snare: 38, clap: 39, shaker: 40, timbales: 41, hat: 42, tomMid: 43, triangle: 44, conga: 45, open: 46, tom: 47, crash: 49 } },
  // Dusty late-night kit: acoustic snares, sidestick, lo-fi hats, ride.
  lateNite: { preset: "Late Nite Kit", pads: { snare: 37, snareLD: 38, clap: 39, sidestick: 40, snare2: 41, hat: 42, tomLo: 43, tomHi: 45, open: 46, wood: 47, ride: 51 } },
} satisfies Record<string, Kit>;

/** A pitched instrument: a Simpler preset (browser root + path) or a Core Library sample loaded into Simpler. */
export interface Instrument {
  preset?: ["instruments" | "sounds", string[]];
  sample?: string[]; // under Core Library/Samples
  settings?: Record<string, ["=", number]>; // Simpler parameters, raw values
  // One-note chord samples: the chord moves with the note, so only some degrees stay in C minor.
  chord?: "major" | "major7";
}

// Pitches measured from the samples themselves: a raw sample sounds its own pitch at C3 (60) until
// Simpler's Transpose moves it, so Transpose = 60 - the sample's pitch puts each note where it's written.
export const INSTRUMENTS = {
  bassGuitar: { sample: ["Chords & Stabs", "Bass Guitar Note F.aif"], settings: { Transpose: ["=", 31] } }, // F0, 43.7 Hz
  pianoBass: { preset: ["instruments", ["Simpler", "Bass", "Piano Bass"]] },
  muugy: { preset: ["instruments", ["Simpler", "Bass", "Muugy"]] },
  sub808: { preset: ["instruments", ["Simpler", "Bass", "Sub808Bass"]] },
  clav: { preset: ["instruments", ["Simpler", "Piano & Keys", "Clav Delaychord"]], chord: "major" },
  epMaj7: { preset: ["instruments", ["Simpler", "Piano & Keys", "E-Piano CMaj7 Chord"]], chord: "major7" },
  piano: { preset: ["sounds", ["Piano & Keys", "Grand Piano"]] }, // 120 samples, the real thing
  organ: { preset: ["instruments", ["Simpler", "Pad", "Modular Church Organ"]] },
  flute: { sample: ["Chords & Stabs", "Tin Flute F.wav"], settings: { Transpose: ["=", -5] } }, // F3, 350 Hz
} satisfies Record<string, Instrument>;

// Degrees (1-7 of C minor) a chord sample can sit on and stay in key: a major triad on Eb, Ab, Bb;
// a major seventh on Eb and Ab only.
export const CHORD_DEGREES: Record<NonNullable<Instrument["chord"]>, number[]> = { major: [3, 6, 7], major7: [3, 6] };

export interface DrumPart { name: string; kit: Kit; lines: [string, Record<string, string>][] }
export interface KeyedPart { name: string; instrument: Instrument; root: number; lines: [string, string][] }
// chords: slot D, a plain chord bed (2026-12-18: "some have good chords, usable.. but i can't throw a
// chord down with a bunch of 2nd grade look at me crap"). chordProblem says what that allows.
export interface VibeSpec { name: string; colour: number; drums: DrumPart; bass: KeyedPart; chords?: KeyedPart }

/** One track's worth: what make-loop-set writes and the Harmony control surface loads. */
export interface Part {
  name: string;
  keyed: boolean;
  lines: Line[];
  instrument?: Instrument & { kit?: string };
  root?: number; // keyed parts: the note degree 1 sits on
  as?: string; // an existing Harmony preset name instead (House and Acid reuse the original tracks)
}
export interface Vibe { name: string; colour: number; parts: Part[] } // B, C, D

const isDrums = (p: KeyedPart | DrumPart): p is DrumPart => "kit" in p;

export function build(spec: KeyedPart | DrumPart): Part {
  if (isDrums(spec)) {
    return { name: spec.name, keyed: false, instrument: { kit: spec.kit.preset },
      lines: spec.lines.map(([n, v]) => drumLine(n, v, spec.kit.pads)) };
  }
  return { name: spec.name, keyed: true, instrument: spec.instrument, root: spec.root, lines: spec.lines.map(([n, p]) => parse(n, p, spec.root)) };
}

export const vibe = (s: VibeSpec): Vibe => ({ name: s.name, colour: s.colour, parts: [build(s.drums), build(s.bass), ...(s.chords ? [build(s.chords)] : [])] });

/** Why a keyed line breaks its instrument's rules, or null. */
export function keyedProblem(part: Part, line: Line, root = part.root ?? 0): string | null {
  for (const n of line.notes) {
    const semis = (((n.pitch - root) % 12) + 12) % 12;
    if (!C_MINOR.includes(semis)) return `${line.name}: pitch ${n.pitch} is out of C minor`;
    const chord = part.instrument?.chord;
    if (chord && !CHORD_DEGREES[chord].includes(C_MINOR.indexOf(semis) + 1)) {
      return `${line.name}: a ${chord} chord sample on degree ${C_MINOR.indexOf(semis) + 1} leaves the key`;
    }
  }
  return null;
}

// A chord bed: at most CHORD_ONSETS chords a bar on average, every one held at least a beat, and
// every one a chord (three notes or more, or one note of a chord sample). No riffs, runs or stabs.
export const CHORD_ONSETS = 2;
export function chordProblem(part: Part, line: Line): string | null {
  const onsets = new Map<number, Line["notes"]>();
  for (const n of line.notes) onsets.set(n.time, [...(onsets.get(n.time) ?? []), n]);
  if (onsets.size / (line.beats / 4) > CHORD_ONSETS) return `${line.name}: ${onsets.size} chords in ${line.beats / 4} bar(s), too busy`;
  for (const [time, notes] of onsets) {
    if (notes.length < 3 && !part.instrument?.chord) return `${line.name}: beat ${time + 1} isn't a chord (${notes.length} notes)`;
    if (notes.some((n) => n.duration < 1)) return `${line.name}: beat ${time + 1} is shorter than a beat`;
  }
  return null;
}

// The thinnest a row may be and still be heard when its card drops (src/tools/vibes/check.ts).
export const MIN_DRUM = 6; // hits a bar
export const MIN_BASS = 4; // notes a bar
