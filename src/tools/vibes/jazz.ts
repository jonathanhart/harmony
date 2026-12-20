// Jazz: a swung ride over the four and a walking bass.
import { INSTRUMENTS, KITS, type VibeSpec } from "./palette";

const SWING = "X...x..xX...x..x";
const FEET = "....x.......x...";

export const JAZZ: VibeSpec = {
  name: "Jazz", colour: 16,
  drums: { name: "Drums", kit: KITS.sessionDry, lines: [
    ["Swing Ride", { ride: SWING, hatFoot: FEET }],
    ["Quiet Feet", { ride: "x...x...x...x...", hatFoot: FEET }],
    ["Sidestick Four", { ride: SWING, hatFoot: FEET, sidestick: "............x..." }],
    ["Ghost Comp", { ride: SWING, hatFoot: FEET, snare: "..o....o..o..o.." }],
    ["Hat Swing", { hat: "x...x..xx...x..x", sidestick: FEET }],
    ["Charleston Snare", { ride: SWING + SWING, hatFoot: FEET + FEET, snare: "......x........." + "...o......x....." }],
    ["Rimshot Drop", { ride: SWING, hatFoot: FEET, snare: "..o....o..o.....", rimshot: "..............x." }],
    ["Floor Tom Talk", { ride: SWING + SWING, hatFoot: FEET + FEET, tomFloor: "................" + "........o..x.x.." }],
    ["Crash Phrase", { ride: ".." + SWING.slice(2) + SWING, hatFoot: FEET + FEET, crash: "x..............." + "................" }],
    ["Bebop Chatter", { ride: SWING + SWING, hatFoot: FEET + FEET, snare: "...o..x..o...x.." + ".x....o..x..x..o" }],
    ["Brush Stir", { ride: SWING, hatFoot: FEET, snare: "o.o.o.o.o.o.o.o." }],
    ["Shout Chorus", { ride: "X...X..xX...X..x" + "X...X..xX...X..x", hatFoot: FEET + FEET, snare: ".o..x..o..o.x..." + "...o..x..x..x.x.", crash: "x..............." + "................" }],
  ] },
  bass: { name: "Walking", instrument: INSTRUMENTS.bassGuitar, root: 36, lines: [
    ["Walk Up", "1 - - . 2 - - . 3 - - . 7, - - ."],
    ["Two Feel", "1 - - - - - . ?1 5, - - - - - . 7,"],
    ["Step Down", "1 - - . 7, - - . 6, - - . 7, - - ."],
    ["Fifth Walk", "1 - - . 3 - - . 5 - - . 2 - - ."],
    ["Low Turn", "1 - - . 5, - - . 6, - - . 7, - - ."],
    ["Long Walk", "1 - - . 2 - - . 3 - - . 4 - - . | 5 - - . 4 - - . 3 - - . 2 - - ."],
    ["Octave Walk", "1 - - . 1' - - . 7 - - . 6 - - . | 5 - - . 4 - - . 3 - - . 2 - - ."],
    ["Skip Beat", "1 - - . 3 - - ?3 4 - - . 5 - - ."],
    ["Cellar Walk", "1 - - . 7, - - . 6, - - . 5, - - . | 4, - - . 5, - - . 6, - - . 7, - - ."],
    ["Rake Walk", "1 - - . 3 - - . 5 - - ?5 6 - - . | 7 - - . 6 - - . 5 - - . 2 - - ."],
    ["Pedal Walk", "1 - - . 1 - - . 1 - - . 7, - - ."],
    ["Turnaround", "1 - - . 3 - - . 4 - - . 5 - - ?5 | 6 - - . 4 - - . 2 - - . 7, - - ."],
  ] },
  chords: { name: "Chords", instrument: INSTRUMENTS.piano, root: 60, lines: [
    ["Rootless Bed", "3+5+7+2' - - - - - - - - - - - - - - - | 6,+1+3+5 - - - - - - - - - - - - - - -"],
    ["Two Five", "6,+1+2+4 - - - - - - - 7,+1+2+4 - - - - - - - | 3+5+7+2' - - - - - - - - - - - - - - -"],
    ["Minor Nine", "3+5+7+2' - - - - - - - - - - - - - - -"],
    ["Quartal Pair", "4+7+3' - - - - - - - 3+6+2' - - - - - - -"],
    ["Ab Major Nine", "1+3+5+7 - - - - - - - - - - - - - - - | 2+3+5+7 - - - - - - - - - - - - - - -"],
    ["Late Change", "3+5+7+2' - - - - - - - - - 6,+1+3+5 - - - - -"],
    ["Back Door", "6,+1+3+5 - - - - - - - 6,+2+4+5 - - - - - - - | 3+5+7+2' - - - - - - - - - - - - - - -"],
    ["Breath Nine", "3+5+7+2' - - - - - - . . . . . 6,+1+3+5 - - -"],
    ["Offbeat Voicing", ". . 6,+1+2+4 - - - - - - - . . 3+5+7+2' - - -"],
    ["Sus Eleven", "7,+1+4+5 - - - - - - - - - - - - - - -"],
    ["Slow Turn", "1+3+5+7 - - - - - - - - - - - - - - - | 6,+1+2+4 - - - - - - - 7,+1+2+4 - - - - - - -"],
    ["Low Nine", "5,+7,+2+3 - - - - - - - - - - - - - - - | 5,+6,+1+3 - - - - - - - - - - - - - - -"],
  ] },
};
