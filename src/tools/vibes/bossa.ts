// Bossa: sidestick on the two-bar bossa clave and a root-fifth piano bass.
import { INSTRUMENTS, KITS, type VibeSpec } from "./palette";

const CLAVE = "x.....x.....x..." + "....x.....x.....";
const HATS = "x.o.x.o.x.o.x.o.";
const FEET = "....x.......x...";

export const BOSSA: VibeSpec = {
  name: "Bossa", colour: 11,
  drums: { name: "Drums", kit: KITS.sessionDry, lines: [
    ["Bossa Clave", { sidestick: CLAVE, hat: HATS + HATS }],
    ["Hat Eighths", { hat: HATS }],
    ["Short Clave", { sidestick: "x..x..x...x..x..", hat: "o.o.o.o.o.o.o.o." }],
    ["Soft Ride", { ride: "x.o.x.o.x.o.x.o." + "x.o.x.o.x.o.x.o.", sidestick: CLAVE }],
    ["Foot Chick", { hatFoot: FEET, hat: HATS }],
    ["Brush Swish", { snare: "o..o..o.o..o..o.", hat: HATS }],
    ["Cross Ride", { ride: "x.x.x.x.x.x.x.x." + "x.x.x.x.x.x.x.x.", sidestick: CLAVE, hatFoot: FEET + FEET }],
    ["Conga Sway", { conga: "..x...x...x..x.." + "..x...x.x.x.....", hat: HATS + HATS, sidestick: CLAVE }],
    ["Rimshot Accent", { rimshot: "......x.........", hat: HATS, sidestick: "x..x......x..x.." }],
    ["Cowbell Tick", { cowbell: "o...o...o...o...", hat: HATS, sidestick: "x..x..x...x..x.." }],
    ["Tom Whisper", { hat: HATS + HATS, sidestick: CLAVE, tomLo: "................" + "............o.o.", tomFloor: "................" + "...............o" }],
    ["Samba Lift", { hat: "xoxoxoxoxoxoxoxo" + "xoxoxoxoxoxoxoxo", sidestick: CLAVE, hatFoot: FEET + FEET, tomFloor: "o.......o......." + "o.......o......." }],
  ] },
  bass: { name: "Bass", instrument: INSTRUMENTS.pianoBass, root: 36, lines: [
    ["Root Fifth", "1 - - - - . 5, - 5, - - - 1 - . ."],
    ["Half Notes", "1 - - - - - - ?1 5, - - - - - - ?5,"],
    ["Low Fifth", "1 - - - - . 5,, - 5,, - - - - . 7,, ."],
    ["Two Bar Sway", "1 - - - - . 5, - 5, - - - - . 3 . | 1 - - - - . 5, - 5, - - - - . 7, -"],
    ["Octave Bossa", "1 - - - - . 5 - 5 - - - - . 1' ."],
    ["Fourth Move", "1 - - - - . 5, - 5, - - - - . 1 . | 4, - - - - . 1 - 1 - - - - . 5, -"],
    ["Anticipate", "1 - - - - . 5, - 5, - - - - . 1 -"],
    ["Walk Back", "1 - - - - . 5, - 5, - - - - . 7, . | 6, - - - - . 3 - 3 - - - - . 7, -"],
    ["Third Colour", "1 - - - - . 3 - 5 - - - 3 - . ."],
    ["Sparse Root", "1 - - - - - . 1 . . . . 5, - 1 ."],
    ["Minor Turn", "1 - - - - . 5, - 5, - - - - . 2 . | 2 - - - - . 6, - 5, - - - - . 7, -"],
    ["Samba Push", "1 - - 1 - . 5, - 5, - - 5, - . 1 ."],
  ] },
  chords: { name: "Chords", instrument: INSTRUMENTS.piano, root: 60, lines: [
    ["Bossa Bed", "?3+5+7+2' - - - - - - - - - - - - - - - | ?6,+1+3+5 - - - - - - - - - - - - - - -"],
    ["Maj Seven", "?2+3+5+7 - - - - - - - ?1+3+5+7 - - - - - - -"],
    ["Soft Nine", "?3+5+7+2' - - - - - - - - - - - - - - -"],
    ["Beach Lean", "?6,+1+3+5 - - - - - - - - - - - - - - - | ?6,+2+4+5 - - - - - - - - - - - - - - -"],
    ["Late Ab", "?3+5+7+2' - - - - - - - - - ?1+3+5+7 - - - - -"],
    ["Two Five Soft", "?6,+1+2+4 - - - - - - - ?7,+1+2+4 - - - - - - - | ?3+5+7+2' - - - - - - - - - - - - - - -"],
    ["Quiet Fall", "?1+3+5+7 - - - - - - - ?2+3+5+7 - - - - - - - | ?6,+1+3+5 - - - - - - - ?3+5+7+2' - - - - - - -"],
    ["Breath Seven", "?2+3+5+7 - - - - - - . . . . . ?6,+1+3+5 - - -"],
    ["Offbeat Soft", ". . ?3+5+7+2' - - - - - - - . . ?6,+1+2+4 - - -"],
    ["Sus Breeze", "?7,+1+4+5 - - - - - - - - - - - - - - - | ?3+5+7+2' - - - - - - - - - - - - - - -"],
    ["Low Glow", "?5,+7,+2+3 - - - - - - - - - - - - - - -"],
    ["Open Seven", "?6,+3+5+1' - - - - - - - - - - - - - - -"],
  ] },
};
