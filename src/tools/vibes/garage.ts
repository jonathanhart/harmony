import { INSTRUMENTS, KITS, type VibeSpec } from "./palette";

const SHUF = "x.ox..x.x.ox..x.";
const BACK = "....X.......X...";

export const GARAGE: VibeSpec = {
  name: "Garage", colour: 14,
  drums: { name: "Drums", kit: KITS.tr808, lines: [
    ["Two Step Shuffle", { hat: SHUF, clap: BACK, rim: "..........x...o." }],
    ["Bare Hats", { hat: "o.x.o.x.o.x.o.x." }],
    ["Rim Skip", { rim: "..x..x....x..x.o", hat: "x...x...x...x..." }],
    ["Maraca Swing", { maracas: "xo.xxo.xxo.xxo.x", clap: BACK }],
    ["Clap and Rim", { clap: BACK, rim: "....x.......x..o", hat: "..x...x...x...x." }],
    ["Skippy Snare", { hat: SHUF + SHUF, snare: "....X..o....X..." + "....X.o.....X.ox" }],
    ["Open Lift", { open: "..x...x...x...x.", hat: "x..ox..ox..ox..o", clap: BACK }],
    ["Cowbell Tease", { hat: SHUF, clap: BACK, cowbell: "...x......x....." }],
    ["Conga Garage", { congaHi: "..x..x.x..x...x." + "..x..x.x..x.x.x.", congaLo: "x.....x.......x." + "x.....x....x...x", clap: BACK + BACK }],
    ["Rimshot Rally", { hat: SHUF + SHUF, clap: BACK + BACK, rim: "..x..x....x..x.o" + "..x..x..x.x.xxxx" }],
    ["Full Shuffle", { hat: SHUF, open: "..x.......x.....", clap: BACK, rim: "...x.....x....x.", maracas: "oxoxoxoxoxoxoxox" }],
    ["Tom Drop", { hat: SHUF + SHUF, clap: BACK + "....X...........", tomHi: "................" + "............x...", tomMid: "................" + ".............x..", tomLo: "................" + "..............xx" }],
  ] },
  bass: { name: "Bass", instrument: INSTRUMENTS.muugy, root: 36, lines: [
    ["Warehouse Bounce", "1 - . 1' . 1~ 7, . 1 - . . 1'~ 1 . ."],
    ["Root Pulse", "1 - . ?1 . . 1 - . ?1 1 - . . 1' ."],
    ["Octave Drop", "1' - . 1 - . 1' . . 1 . . 1'~ 1 . ."],
    ["Skip Step", "1 . . 1 . . 1 - . . 1 . . 7, - ."],
    ["Speed Wobble", "1 - . 1 . . 7,~ 1 - . 1 . 5, . 7, . | 1 - . 1 . . 7,~ 1 - . 1 . 3 . 4~ 5"],
    ["Sub Hold", "1 - - - - - . 1 - - - . 5, - 7, -"],
    ["Fifth Bounce", "1 . 5, . 1 - . 1 . 5, . 1 - . 1'~ 1"],
    ["Dark Slide", "1 - . 1~ 6, - . . 1 - . 1~ 7, - . . | 1 - . 1~ 6, - . . 1 - . 1~ 5, - 7,~ 1"],
    ["Rubber Octaves", "1 1' . 1 . 1' 1 . 1 1'~ . 1 . 1' ?1 ."],
    ["Stab Run", "!1 - . 1 . . 3 . 1 . . 4~ 3 . 1 . | !1 - . 1 . . 3 . 5 . . 4~ 3 . 7, ."],
    ["Late Night Riff", "1 - . 1' 7 . 5 . 1 - . 3 . 4~ 5 ."],
    ["Warehouse Peak", "!1 - 1 1'~ 1 . 7,~ 1 . 1 1' . 5,~ 7, 1 . | !1 - 1 1'~ 1 . 7,~ 1 . 1 3 . 4~ 5 1' ."],
  ] },
  chords: { name: "Chords", instrument: INSTRUMENTS.organ, root: 60, lines: [
    ["Organ Bed", "7,+1+3+5 - - - - - - - - - - - - - - - | 6,+1+3+4 - - - - - - - - - - - - - - -"],
    ["Cm7 Hold", "7,+1+3+5 - - - - - - - - - - - - - - -"],
    ["Gm7 Swap", "7,+1+3+5 - - - - - - - 7,+2+4+5 - - - - - - -"],
    ["Deep Nine", "7,+2+3+5 - - - - - - - - - - - - - - - | 6,+1+3+5 - - - - - - - - - - - - - - -"],
    ["Fm Lean", "6,+1+3+4 - - - - - - - - - - - - - - - | 7,+2+4+5 - - - - - - - - - - - - - - -"],
    ["Late Organ", "7,+1+3+5 - - - - - - - - - 6,+1+3+4 - - - - -"],
    ["Breath Bed", "7,+1+3+5 - - - - - - . . . . . 7,+2+4+5 - - -"],
    ["Offbeat Organ", ". . 6,+1+3+5 - - - - - - - . . 7,+1+3+5 - - -"],
    ["Four Chord", "7,+1+3+5 - - - - - - - 6,+1+3+5 - - - - - - - | 6,+1+3+4 - - - - - - - 7,+2+4+5 - - - - - - -"],
    ["Sus Organ", "7,+1+4+5 - - - - - - - - - - - - - - - | 7,+1+3+5 - - - - - - - - - - - - - - -"],
    ["Half Dim", "6,+1+2+4 - - - - - - - 7,+2+4+5 - - - - - - -"],
    ["Eb Lift", "3+5+7+2' - - - - - - - - - - - - - - - | 7,+2+4+5 - - - - - - - 7,+1+3+5 - - - - - - -"],
  ] },
};
