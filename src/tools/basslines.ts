// Basslines for the loop set's bass slot, one per card row.
//
// Every line is written as degrees of C natural minor, so any card can follow any other and
// they all agree. The bass track plays them through Scale (locked to C minor, so notes played
// by hand land in key too) and then Pitch, whose one knob moves the whole track to another key.
//
// Pattern syntax: one token per 16th note, 16 per bar, bars separated by "|".
//   1-7   scale degree        ' / ,  octave up / down (repeatable)
//   .     rest                -      hold the previous note one more step
//   !     accent (prefix)     ?      ghost note (prefix)

export const C_MINOR = [0, 2, 3, 5, 7, 8, 10];
export const ROOT = 36; // C1
const STEP = 0.25; // beats per 16th
const GATE = 0.8; // fraction of a step a short note sounds

export interface Note { time: number; duration: number; pitch: number; velocity: number }
export interface Bassline { name: string; beats: number; notes: Note[] }

export const PATTERNS: [string, string][] = [
  ["Offbeat House", ". . 1 . . . 1 . . . 1 . . . 1 ."],
  ["Rolling Techno", ". 1 ?1 1 . 1 ?1 1 . 1 ?1 1 . 1 ?1 1"],
  ["Acid One", "!1 1 1' . 3 1 . !5, 1 . 1' 1 !7, . 1 3"],
  ["Acid Two", "1 1' . 1 !3' 1 7, . 1 1' . !4 1 . 6, 7, | 1 . 1' 1 !5' . 1 3 1 . 1' !7 . 5 4 3"],
  ["Disco Octaves", "1 . 1' . 1 . 1' . 1 . 1' . 1 . 1' . | 6, . 6 . 6, . 6 . 7, . 7 . 7, . 7 ."],
  ["Sub Pulse", "1 - - - - - . . 1 - - - 5, - . ."],
  ["Garage Bounce", "1 - . 1 . . 7, - . . 1 - . 3 . ."],
  ["Minimal Stab", ". . . . . . 1 . . . . . . . . . | . . . . . . 1 . . . 1' . . . . ."],
  ["Dub Steps", "1 - - - . . . . 5, - . 7, 1 - . . | 1 - - - . . . . 4 - 3 - 1 - . ."],
  ["Electro", "1 . . 1 . . 1 . . . 1' . 7, . 1 ."],
  ["Funk Sixteenths", "1 . 1' 1 . 1 7, . 1 . 1' . 5, 6, 7, ."],
  ["Deep Walk", "1 - . 1 . . 3 - . . 4 - . . 5 - | 6, - . 6, . . 7, - . . 1 - . . 5, -"],
  ["Trance Gallop", ". 1 1 . . 1 1 . . 1 1 . . 1 1 . | . 6, 6, . . 6, 6, . . 7, 7, . . 7, 7, ."],
  ["Reese Hold", "1 - - - - - - - - - - - 7, - - - | 6, - - - - - - - - - - - 5, - - -"],
  ["Hip Hop Slide", "1 - - . . . 1 . . . 4, - - . 5, ."],
  ["Breakbeat Drive", "1 . . 1 . 1 . . 1 . . . 3 . 1 ."],
  ["Octave Rumble", "1 ?1 1' ?1 1 ?1 1' ?1 1 ?1 1' ?1 1 ?1 1' ?1"],
  ["Acid Three", "!1 . 1 1' !1 . 3' 1 . 1 !6 . 1 5' . 3'"],
  ["Minor Arp", "1 3 5 1' 5 3 1 3 5 1' 3' 1' 5 3 1 5,"],
  ["Chicago Jack", "1 . 1 . 1' . 1 . 1 . 1 . 3 . 4 ."],
  ["Stepper", "1 . . . 1 . . . 3 . . . 1 . . . | 6, . . . 6, . . . 7, . . . 7, . . ."],
  ["Syncopated Sub", "1 - - 1 - - 1 - - - 5, - 7, - - -"],
  ["Rave Riff", "1 . 1 7, . 1 . 3 . 1 . 7, 1 . 5, . | 1 . 1 7, . 1 . 4 . 3 . 1 7, . 6, ."],
];

export function parse(name: string, pattern: string): Bassline {
  const bars = pattern.split("|").map((b) => b.trim().split(/\s+/));
  for (const bar of bars) if (bar.length !== 16) throw new Error(`${name}: a bar has ${bar.length} steps, not 16`);
  const notes: Note[] = [];
  bars.flat().forEach((token, step) => {
    if (token === ".") return;
    if (token === "-") {
      const last = notes.at(-1);
      if (!last) throw new Error(`${name}: hold with no note before it`);
      last.duration = (step + 1) * STEP - last.time; // tie through the end of this step
      return;
    }
    const m = token.match(/^([!?]?)([1-7])([',]*)$/);
    if (!m) throw new Error(`${name}: bad token "${token}"`);
    const octave = [...m[3]!].reduce((o, c) => o + (c === "," ? -1 : 1), 0);
    notes.push({
      time: step * STEP,
      duration: STEP * GATE,
      pitch: ROOT + C_MINOR[Number(m[2]) - 1]! + 12 * octave,
      velocity: m[1] === "!" ? 127 : m[1] === "?" ? 64 : 100,
    });
  });
  return { name, beats: bars.length * 4, notes };
}

export const BASSLINES = PATTERNS.map(([name, p]) => parse(name, p));
