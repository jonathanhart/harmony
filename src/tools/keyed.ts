// The in-key parts of the loop set: the bass (slot D) and the wildcard slot E's acid, keys and
// lead lines.
//
// Every line is written as degrees of C natural minor, so any card can follow any other and
// all the tracks agree. Each track plays through Scale (locked to C minor, so notes played by
// hand land in key too) and then Pitch; Harmony keeps every Pitch knob together, so turning
// any one of them moves the whole set to another key.
//
// Pattern syntax: one token per 16th note, 16 per bar, bars separated by "|".
//   1-7   scale degree        ' / ,  octave up / down (repeatable)
//   1+3+5 a chord (any degrees, each with its own octave marks)
//   .     rest                -      hold the previous note or chord one more step
//   !     accent (prefix)     ?      ghost (prefix)

export const C_MINOR = [0, 2, 3, 5, 7, 8, 10];
const STEP = 0.25; // beats per 16th
const GATE = 0.8; // fraction of a step a short note sounds

export interface Note { time: number; duration: number; pitch: number; velocity: number }
export interface Line { name: string; beats: number; notes: Note[] }

// Slot D: sub basslines. Low, simple, no acid.
export const SUB_ROOT = 36; // C1
export const SUB: [string, string][] = [
  ["Offbeat House", ". . 1 . . . 1 . . . 1 . . . 1 ."],
  ["Rolling Sub", ". 1 ?1 1 . 1 ?1 1 . 1 ?1 1 . 1 ?1 1"],
  ["Sub Pulse", "1 - - - - - . . 1 - - - 5, - . ."],
  ["Garage Bounce", "1 - . 1 . . 7, - . . 1 - . 3 . ."],
  ["Dub Steps", "1 - - - . . . . 5, - . 7, 1 - . . | 1 - - - . . . . 4 - 3 - 1 - . ."],
  ["Deep Walk", "1 - . 1 . . 3 - . . 4 - . . 5 - | 6, - . 6, . . 7, - . . 1 - . . 5, -"],
  ["Long Hold", "1 - - - - - - - - - - - 7, - - - | 6, - - - - - - - - - - - 5, - - -"],
  ["Disco Octaves", "1 . 1' . 1 . 1' . 1 . 1' . 1 . 1' . | 6, . 6 . 6, . 6 . 7, . 7 . 7, . 7 ."],
  ["Stepper", "1 . . . 1 . . . 3 . . . 1 . . . | 6, . . . 6, . . . 7, . . . 7, . . ."],
  ["Syncopated Sub", "1 - - 1 - - 1 - - - 5, - 7, - - -"],
  ["Hip Hop Slide", "1 - - . . . 1 . . . 4, - - . 5, ."],
  ["Offbeat Pairs", ". 1 1 . . 1 1 . . 1 1 . . 1 1 . | . 6, 6, . . 6, 6, . . 7, 7, . . 7, 7, ."],
  ["Breakbeat Drive", "1 . . 1 . 1 . . 1 . . . 3 . 1 ."],
  ["Minimal Thump", ". . . . . . 1 - . . . . . . . . | . . . . . . 1 - . . 1 - . . . ."],
  ["Chicago Jack", "1 . 1 . 1' . 1 . 1 . 1 . 3 . 4 ."],
  ["Funk Sub", "1 . 1' 1 . 1 7, . 1 . 1' . 5, 6, 7, ."],
];

// Acid lines, an octave above the sub.
export const ACID_ROOT = 48; // C2
export const ACID: [string, string][] = [
  ["Acid One", "!1 1 1' . 3 1 . !5, 1 . 1' 1 !7, . 1 3"],
  ["Acid Two", "1 1' . 1 !3' 1 7, . 1 1' . !4 1 . 6, 7, | 1 . 1' 1 !5' . 1 3 1 . 1' !7 . 5 4 3"],
  ["Acid Three", "!1 . 1 1' !1 . 3' 1 . 1 !6 . 1 5' . 3'"],
  ["Squelch Stairs", "1 3 !5 1' ?1 3 5 !1' 3' . 1' 5 !3 1 ?5, 7,"],
  ["Hooky", "!1' . . 7 . . !5 . 1' . 7 . 5 - 3 - | !1' . . 7 . . !5 . 3' . 1' . 7 - 5 -"],
  ["Rubber Band", "1 1' 1 1' !3 3' 1 1' 1 1' 1 1' !7, 7 1 1'"],
  ["Machine Gun", "!1 ?1 ?1 !1 ?1 ?1 !1 ?1 !3 ?3 !4 ?4 !5 ?5 !7 ?7"],
  ["Minor Arp", "1 3 5 1' 5 3 1 3 5 1' 3' 1' 5 3 1 5,"],
  ["Octave Rumble", "1 ?1 1' ?1 1 ?1 1' ?1 1 ?1 1' ?1 1 ?1 1' ?1"],
  ["Rave Riff", "1 . 1 7, . 1 . 3 . 1 . 7, 1 . 5, . | 1 . 1 7, . 1 . 4 . 3 . 1 7, . 6, ."],
  ["Bleep Call", ". . 5' . . . 5' . . 3' . . 1' . . . | . . 5' . . . 5' . . 7' . . 1'' . . ."],
  ["Dropout", "!1 1' 3' 1' . . . . !1 1' 3' 1' 5' - 3' -"],
  ["Wiggle", "1 2 1 7, 1 2 3 2 1 2 1 7, 6, 7, 1 ."],
];

// Stabs, chords and plucks, an octave above the acid.
export const LOOP_ROOT = 60; // C3
export const LOOPS: [string, string][] = [
  ["Dub Chords", ". . 1+3+5 . . . 1+3+5 . . . 1+3+5 . . . 1+3+5 . | . . 6,+1+3 . . . 6,+1+3 . . . 7,+2+4 . . . 7,+2+4 ."],
  ["Detroit Stabs", "!1+3+5+7 . . 1+3+5+7 . . 1+3+5+7 . . . 4+6+1' . . . . . | !6,+1+3+5 . . 6,+1+3+5 . . 6,+1+3+5 . . . 7,+2+4 . . . . ."],
  ["Chord Pump", "1+3+5 . 1+3+5 . 1+3+5 . 1+3+5 . 1+3+5 . 1+3+5 . 1+3+5 . 1+3+5 . | 4+6+1' . 4+6+1' . 4+6+1' . 4+6+1' . 5+7+2' . 5+7+2' . 5+7+2' . 5+7+2' ."],
  ["Pad Wash", "1+3+5+7 - - - - - - - - - - - - - - - | 6,+1+3+5 - - - - - - - - - - - 7,+2+4 - - -"],
  ["Pluck Arp", "1 3 5 7 1' 7 5 3 1 3 5 7 1' 7 5 3 | 6, 1 3 5 6 5 3 1 7, 2 4 6 7 6 4 2"],
  ["Rave Stabs", "!1+3+5 . . !1+3+5 . . !1+3+5 . . . . . 7,+2+4 . . . | !6,+1+3 . . !6,+1+3 . . !6,+1+3 . . . . . 5,+7,+2 . . ."],
  ["Organ Skank", ". . ?1+3+5 1+3+5 . . ?1+3+5 1+3+5 . . ?1+3+5 1+3+5 . . ?1+3+5 1+3+5"],
  ["Call and Answer", "5' . 3' . 1' . . . . . . . . . . . | . . . . . . . . 4' . 5' . 7 - . ."],
  ["Bell Loop", "1' . 5 . 3' . 5 . 1' . 5 . 4' . 3' . | 1' . 5 . 3' . 5 . 7 . 5 . 2' - . ."],
  ["Offbeat Piano", ". . 1+3+5 . . . 1+3+5 . . . 4+6+1' . . . 4+6+1' . | . . 6,+1+3 . . . 6,+1+3 . . . 5,+7,+2 . . . 5,+7,+2 ."],
  ["Minor Swells", "1+5 - - - - - - - 3+7 - - - - - - - | 4+1' - - - - - - - 5+2' - - - - - - -"],
  ["Hocket", "1 . . 5 . . 3' . . 7 . . 1' . 5 . | 6, . . 3 . . 1' . . 6 . . 5 . 3 ."],
];

export function parse(name: string, pattern: string, root: number): Line {
  const bars = pattern.split("|").map((b) => b.trim().split(/\s+/));
  for (const bar of bars) if (bar.length !== 16) throw new Error(`${name}: a bar has ${bar.length} steps, not 16`);
  const notes: Note[] = [];
  let last: Note[] = [];
  bars.flat().forEach((token, step) => {
    if (token === ".") return;
    if (token === "-") {
      if (!last.length) throw new Error(`${name}: hold with no note before it`);
      for (const n of last) n.duration = (step + 1) * STEP - n.time; // tie through the end of this step
      return;
    }
    const m = token.match(/^([!?]?)(.+)$/)!;
    const velocity = m[1] === "!" ? 127 : m[1] === "?" ? 64 : 100;
    last = m[2]!.split("+").map((part) => {
      const d = part.match(/^([1-7])([',]*)$/);
      if (!d) throw new Error(`${name}: bad token "${token}"`);
      const octave = [...d[2]!].reduce((o, c) => o + (c === "," ? -1 : 1), 0);
      return { time: step * STEP, duration: STEP * GATE, pitch: root + C_MINOR[Number(d[1]) - 1]! + 12 * octave, velocity };
    });
    notes.push(...last);
  });
  return { name, beats: bars.length * 4, notes };
}

// Leads and bleeps, two octaves above the acid.
export const LEAD_ROOT = 72; // C4
export const LEAD: [string, string][] = [
  ["Bleep Call", ". . 5 . . . 5 . . 3 . . 1 . . . | . . 5 . . . 5 . . 7 . . 1' . . ."],
  ["Minor Arp", "1 3 5 1' 5 3 1 3 5 1' 3' 1' 5 3 1 5,"],
  ["Space Hook", "1' - - 7 5 - - - 3 - 4 - 5 - - - | 1' - - 7 5 - - - 7 - - - 5 - - -"],
  ["Echo Steps", "5 . . 5 . . 5 . 4 . . 4 . . 3 . | 1 . . 1 . . 3 . 4 . 5 . 7 - - -"],
];

export const SUB_LINES = SUB.map(([n, p]) => parse(n, p, SUB_ROOT));
export const ACID_LINES = ACID.map(([n, p]) => parse(n, p, ACID_ROOT));
export const LOOP_LINES = LOOPS.map(([n, p]) => parse(n, p, LOOP_ROOT));
export const LEAD_LINES = LEAD.map(([n, p]) => parse(n, p, LEAD_ROOT));
