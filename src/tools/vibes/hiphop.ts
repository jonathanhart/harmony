// HipHop: half-time boom-bap over the four and a laid-back bass.
import { INSTRUMENTS, KITS, type VibeSpec } from "./palette";

const BAP = "........X.......";
const HAT = "x.x.x.x.x.x.x.x.";
const SWUNG = "x.xox.xox.xox.xo";

export const HIPHOP: VibeSpec = {
  name: "HipHop", colour: 22,
  drums: { name: "Drums", kit: KITS.featPete, lines: [
    ["Boom Bap", { hat: HAT, snare: BAP }],
    ["Snare Only", { snare: "..o...o.X.oX..o." }],
    ["Lazy Hat", { hat: SWUNG, snare: BAP }],
    ["Clap Stack", { snare: BAP, clap: BAP, hat: HAT }],
    ["Ghost Snare", { snare: "........X..o...o", hat: HAT }],
    ["Tamb Ride", { tamb: "....x.......x...", snare: BAP, hat: SWUNG }],
    ["Shaker Swing", { shaker: "xoxoxoxoxoxoxoxo", snare: BAP }],
    ["Drag Back", { snare: BAP + "........X..o..x.", hat: HAT + HAT }],
    ["Open Hat Lift", { hat: HAT + "x.x.x.x.x.x.x...", open: "................" + "..............x.", snare: BAP + BAP }],
    ["Triangle Dust", { triangle: "..x...x...x...x.", clap: BAP, hat: SWUNG }],
    ["Conga Pocket", { conga: "..x....x..x....." + "..x....x...x.x..", snare: BAP + BAP, hat: HAT + HAT }],
    ["Timbale Fill", { hat: HAT + HAT, snare: BAP + BAP, timbales: "................" + "............x.xx", tamb: "....x.......x..." + "....x.......x..." }],
  ] },
  bass: { name: "Bass", instrument: INSTRUMENTS.bassGuitar, root: 36, lines: [
    ["Lay Back", "1 - - - - - . ?1 . . 1 - 7, - . ."],
    ["Root Drop", "1 - - - - - - - . . 1 . . ?1 1 ."],
    ["Slow Fifth", "1 - - . . . 1 . 5, - - . . . 5, 7,"],
    ["Dusty Step", "1 - - - - - . 1 . . . . 3 - 1 - | 1 - - - - - . 1 . . 6, - - - 7, -"],
    ["Knock", "1 - . 1 . . . 1 . . 1 - - . . ."],
    ["Under Hook", "1 - - - . . 1 . 6, - - . 7, - 1 ."],
    ["Deep Sigh", "1 - - - - - - - 1 - . . 5, - 7, . | 6, - - - - - 6, . 7, - - - 5, - . ."],
    ["Pickup", "1 - - - - - . . 1 - . . . 1 5, 7,"],
    ["Octave Lean", "1 - - . . . 1' - . . 1' . 1 - . ?1"],
    ["Walk Down", "1 - - - . . 7, - - - . . 6, - 5, - | 4, - - - - - . 4, 5, - - - 6, - 7, -"],
    ["Bounce", "1 - . 1 - . . . . . 3 - . 4 - ."],
    ["Funk Low", "1 - . . . 1 . . 3 - . . 1 - . . | 1 - . . . 1 . . 6, - . 7, - - . ."],
  ] },
  chords: { name: "Chords", instrument: INSTRUMENTS.epMaj7, root: 60, lines: [
    ["Dusty Bed", "6, - - - - - - - - - - - - - - - | 3 - - - - - - - - - - - - - - -"],
    ["Eb Dust", "3 - - - - - - - - - - - - - - -"],
    ["Ab Dust", "6, - - - - - - - - - - - - - - -"],
    ["Lazy Swap", "6, - - - - - - - - - 3 - - - - -"],
    ["Late Night", "3 - - - - - - - - - - - - - - - | 3 - - - - - - - 6, - - - - - - -"],
    ["Boom Rest", "6, - - - - - - . . . . . 3 - - -"],
    ["Offbeat Dust", ". . 3 - - - - - - - . . 6, - - -"],
    ["High Dust", "6 - - - - - - - - - - - - - - - | 3' - - - - - - - - - - - - - - -"],
    ["Two Step Drift", "3 - - - - - - - 6 - - - - - - -"],
    ["Slow Lean", "6, - - - - - - - - - - - - - 3 - | - - - - - - - - - - - - - - - -"],
    ["Wide Dust", "3' - - - - - - - - - - - - - - - | 6, - - - - - - - - - - - - - - -"],
    ["Back Half", ". . . . . . . . 6, - - - - - - - | 3 - - - - - - - - - - - - - - -"],
  ] },
};
