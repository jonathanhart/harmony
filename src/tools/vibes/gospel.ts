import { INSTRUMENTS, KITS, type VibeSpec } from "./palette";

const BACK = "....X.......X...";
const TAMB8 = "x.x.x.x.x.x.x.x.";

export const GOSPEL: VibeSpec = {
  name: "Gospel", colour: 7,
  drums: { name: "Claps", kit: KITS.featPete, lines: [
    ["Sunday Clap", { clap: BACK, tamb: "..x...x...x...x.", shaker: "oxoxoxoxoxoxoxox" }],
    ["Hand Claps", { clap: "..o.X.o...o.X.o." }],
    ["Tambourine Eights", { tamb: TAMB8 }],
    ["Shaker Praise", { shaker: "xoxoxoxoxoxoxoxo", clap: BACK }],
    ["Snare Backbeat", { snare: BACK, hat: "x.x.x.x.x.x.x.x." }],
    ["Clap Roll", { clap: BACK + "....X.......X.xx", tamb: TAMB8 + TAMB8 }],
    ["Choir Stomp", { clap: "....X..o....X...", snare: BACK, open: "..x...x...x...x." }],
    ["Tamb Sixteenths", { tamb: "xoxoXoxoxoxoXoxo", hat: "..x...x...x...x." }],
    ["Triangle Joy", { triangle: "..x...x...x...x.", clap: BACK, shaker: "oxoxoxoxoxoxoxox" }],
    ["Revival", { clap: BACK + BACK, snare: "....X.......X..." + "....X.....o.X.oo", tamb: TAMB8 + TAMB8, conga: "......x.......x." + "......x.....x.x." }],
    ["Full Congregation", { clap: BACK, snare: BACK, tamb: "xoxoxoxoxoxoxoxo", open: "..x...x...x...x.", timbales: "...........o..x." }],
    ["Hallelujah Roll", { clap: BACK + "....X...x.x.xxxx", snare: BACK + "....X.......oooo", tamb: TAMB8 + TAMB8, crash: "x..............." + "................" }],
  ] },
  bass: { name: "Bass", instrument: INSTRUMENTS.bassGuitar, root: 36, lines: [
    ["Walk to Glory", "1 - . 1' . 1 . . 6, - . 6 . 5, 6, 7, | 1 - . 1' . 1 . . 7, - . 7 . 5, 6, 7,"],
    ["Root Hold", "1 - - . 1 - - . 1 - - . 1 - . 7,"],
    ["Octave Shout", "1 . 1' . 1 . 1' . 1 . 1' . 1 . 1' ."],
    ["Step Up", "1 - . . 1 . . . 1 - . . 5, 6, 7, ."],
    ["Passing Tones", "1 - . 2 3 - . . 4 - . 3 2 . 7, ."],
    ["Church Walk", "1 - . 1 . . 3 . 4 - . 5 . 6 7 . | 1' - . 7 . . 6 . 5 - . 4 3 . 2 ."],
    ["Sixth Lean", "1 - . 1 . . . . 6, - . 6, 7, . 1 ."],
    ["Pickup Run", "1 - - - . . 1 . . . 1 . 4, 5, 6, 7,"],
    ["Turnaround", "1 - . 1' . . 1 . 6, - . 6 . . 6, . | 7, - . 7 . . 7, . 5, - . 5 6, . 7, ."],
    ["Bounce Praise", "1 . . 1 1' . 1 . . 1 . 1 1' . 7 5"],
    ["Low Amen", "1 - - - . . 5, - 4, - - - . . 5, 7, | 1 - - - . . 5, - 6, - . 7, - . 5,, 7,"],
    ["Shout Run", "1 . 2 3 4 . 5 . 6 . 7 . 1' . 5 . | 1' . 7 6 5 . 4 . 3 . 2 . 1 . 5, 7,"],
  ] },
  chords: { name: "Chords", instrument: INSTRUMENTS.organ, root: 60, lines: [
    ["Church Bed", "1+3+5 - - - - - - - - - - - - - - - | 4+6+1' - - - - - - - 1+3+5 - - - - - - -"],
    ["Amen Close", "4+6+1' - - - - - - - 1+3+5 - - - - - - -"],
    ["Plagal Seven", "3+4+6+1' - - - - - - - - - - - - - - - | 3+5+7+1' - - - - - - - - - - - - - - -"],
    ["Ab Praise", "6,+1+3 - - - - - - - 7,+2+4 - - - - - - - | 1+3+5 - - - - - - - - - - - - - - -"],
    ["Bb Rise", "7,+2+4 - - - - - - - - - - - - - - - | 7,+3+5 - - - - - - - - - - - - - - -"],
    ["Low Hymn", "5,+1+3 - - - - - - - - - - - - - - -"],
    ["Sunday Hold", "1+3+5+1' - - - - - - - - - - - - - - -"],
    ["Relative Major", "3+5+7 - - - - - - - 6,+1+3 - - - - - - -"],
    ["Late Amen", "1+3+5 - - - - - - - - - 4+6+1' - - - - -"],
    ["Steps Up", "6,+1+3 - - - - - - - 7,+2+4 - - - - - - - | 1+3+5 - - - - - - - 1+4+5 - - - - - - -"],
    ["Suspended", "1+4+5 - - - - - - - - - - - - - - - | 1+3+5 - - - - - - - - - - - - - - -"],
    ["Breath Hymn", "4+6+1' - - - - - - . . . . . 1+3+5 - - -"],
  ] },
};
