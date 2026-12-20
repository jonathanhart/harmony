import { INSTRUMENTS, KITS, type VibeSpec } from "./palette";

const SON = "x.....x.....x..." + "....x...x.......";
const RUMBA = "x.....x.......x." + "....x...x.......";
const BELL = "x...x...x.x.x...";

export const LATIN: VibeSpec = {
  name: "Latin", colour: 2,
  drums: { name: "Percussion", kit: KITS.c78, lines: [
    ["Son Montuno", { clave: SON, conga: "..x...xx..x...xx" + "..x...xx..x...xx", cowbell: BELL + BELL }],
    ["Clave Alone", { clave: "x..o..x..o..x..o" + "o.o.x..ox..o.o.." }],
    ["Guiro Scrape", { guiro: "x...x...x...x...", guiroShort: "..x...x...x...x." }],
    ["Bongo Martillo", { bongoHi: "xoxxxoxxxoxxxoxx", bongoLo: "......x.......x." }],
    ["Campana Ride", { cowbell: BELL, guiroShort: "..x...x...x...x." }],
    ["Rumba Clave", { clave: RUMBA, conga: "......xx.....x.x" + "......xx..x...xx" }],
    ["Conga Tumbao", { conga: "..x...xx..x...xx", bongoLo: "x.......x.......", hat: "o.o.o.o.o.o.o.o." }],
    ["Guiro and Bell", { guiro: "x.......x.......", guiroShort2: "..x.x.x...x.x.x.", cowbell: "x...x...x...x..." }],
    ["Tamb Shuffle", { tamb: "oxoxoxoxoxoxoxox", clave: "..x.......x....." }],
    ["Bongo Chatter", { bongoHi: "x.xx.x.xx.x..x.x", bongoLo: "...x.....x...x..", cowbell: "x...x...x...x..." }],
    ["Descarga", { clave: SON, conga: "..x...xx..x...xx" + "..x.x.xx..x..xxx", cowbell: BELL + BELL, guiroShort: "..x...x...x...x." + "..x...x...x...x." }],
    ["Timbal Roll", { clave: RUMBA, bongoHi: "x.xx.x.xx.x..x.x" + "x.xx.x.x.xxxxxxx", bongoLo: "...x.....x...x.." + "...x.....x.....x", metal: "x.......x......." + "x.......x......." }],
  ] },
  bass: { name: "Tumbao", instrument: INSTRUMENTS.pianoBass, root: 36, lines: [
    ["Tumbao", "1 - - . . . 5, - - . 5, . 1 - - - | - - - . . . 5, - - . 5, . 1 - 1 -"],
    ["Root Anchor", "1 - - . 1 . . . . . 1 . 1 - - ."],
    ["Fifth Push", "1 - - . . 1 5, - - . . . 5, - 5, -"],
    ["Anticipation", "1 - - . . . 5, - - . 1 . 4, - - - | - - - . 4, . 5, - - . 5, . 1 - - -"],
    ["Octave Tumbao", "1 - - . . . 1' - - . 1 . 5 - 1' ."],
    ["Two Five", "1 - - . . . 5, - - . 5, . 2 - - - | - - - . 2 . 5, - - . 2 . 1 - - -"],
    ["Ghost Step", "1 - - - . ?1 5, - - - . ?5, 1 - - -"],
    ["Minor Walk", "1 - - . 2 . 3 - - . 4 . 5 - - - | - - - . 5 . 4 - - . 3 . 5, - - -"],
    ["Low Fifths", "1 - - . . . 5,, - - . 5,, . 1 - - - | - - - . 1 . 5,, - - . 5,, . 4, - 5, -"],
    ["Salsa Drive", "1 - . 1 . . 5, - . 5, . . 1 - - ."],
    ["Pickup Run", "1 - - - - - 5, - - - - - 1 - 3 4"],
    ["Mambo Line", "1 - - . 1 . 5, - - . 5, . 6, - - - | - - - . 6, . 7, - - . 7, . 1 - 5, -"],
  ] },
  chords: { name: "Chords", instrument: INSTRUMENTS.piano, root: 60, lines: [
    ["Latin Bed", "1+3+5 - - - - - - - 4+6+1' - - - - - - - | 7,+2+5 - - - - - - - 1+3+5 - - - - - - -"],
    ["Root Hold", "5,+1+3 - - - - - - - - - - - - - - -"],
    ["Four Five", "6,+1+4 - - - - - - - 7,+2+5 - - - - - - -"],
    ["Slow Minor", "1+3+5 - - - - - - - - - - - - - - - | 6,+1+4 - - - - - - - - - - - - - - -"],
    ["Anticipate", "1+3+5 - - - - - - - - - 6,+1+4 - - - - -"],
    ["Ab Bridge", "6,+1+3 - - - - - - - - - - - - - - - | 7,+2+4 - - - - - - - - - - - - - - -"],
    ["Five Rest", "7,+2+5 - - - - - - . . . . . 1+3+5 - - -"],
    ["Minor Seven", "1+3+5+7 - - - - - - - - - - - - - - - | 3+4+6+1' - - - - - - - - - - - - - - -"],
    ["Offbeat Lean", ". . 1+3+5 - - - - - - - . . 4+6+1' - - -"],
    ["Long Cadence", "4+6+1' - - - - - - - - - - - - - - - | 5+7+2' - - - - - - - 1+3+5 - - - - - - -"],
    ["Sus Resolve", "1+4+5 - - - - - - - 1+3+5 - - - - - - -"],
    ["Bolero Turn", "1+3+5 - - - - - - - 7,+2+4 - - - - - - - | 6,+1+3 - - - - - - - 5,+7,+2 - - - - - - -"],
  ] },
};
