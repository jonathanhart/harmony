// Dub: a one-drop on beat 3 over the four and deep bass phrases.
import { INSTRUMENTS, KITS, type VibeSpec } from "./palette";

const DROP = "........X.......";
const HATS = "o.x.o.x.o.x.o.x.";

export const DUB: VibeSpec = {
  name: "Dub", colour: 18,
  drums: { name: "Drums", kit: KITS.lateNite, lines: [
    ["One Drop", { sidestick: DROP, hat: HATS }],
    ["Rim Alone", { sidestick: "..o.x..oX..o..o." }],
    ["Snare Drop", { snare: "......o.X.....o.", hat: "..x...x...x...x." }],
    ["Steppers Hat", { hat: "xoxoxoxoxoxoxoxo", sidestick: DROP }],
    ["Ride Drop", { ride: "x.x.x.x.x.x.x.x.", snareLD: DROP }],
    ["Echo Rim", { sidestick: "........X..x..o." + "........X..o..o.", hat: "..x...x...x...x." + "..x...x...x...x." }],
    ["Open Lift", { hat: "x.x.x.x.x.x.x.x.", open: "......x.......x.", snare: DROP }],
    ["Wood Clock", { wood: "..x..ox...x..ox.", sidestick: DROP }],
    ["Tom Roll", { hat: HATS + HATS, sidestick: DROP + DROP, tomHi: "................" + "............x.x.", tomLo: "................" + "...............x" }],
    ["Clap Echo", { clap: DROP + "........X.o.o...", hat: HATS + HATS }],
    ["Rockers", { snare2: "....x..o....x.o.", hat: "xoxoxoxoxoxoxoxo" }],
    ["Siren Drop", { ride: "x.x.x.x.x.x.x.x." + "x.x.x.x.x.x.x.x.", snare: DROP + "........X..o.oox", sidestick: "....o.......o..." + "....o.......o..." }],
  ] },
  bass: { name: "Sub", instrument: INSTRUMENTS.bassGuitar, root: 36, lines: [
    ["Drop Line", "1 - - - . . . . 3 - 1 - . . 7, - | 1 - - - . . . . 5, - - - 6, - 7, -"],
    ["Root Hold", "1 - - - . . 1 - . . 1 - - - 7, -"],
    ["Space Bass", "1 - - . . . 1 . . . . . 5, - 7, ."],
    ["Climb Back", "1 - . . 1 - . . 3 - . . 4 - 3 -"],
    ["Deep Fifth", "1 - - - . . 5, - - - . . 5, - 1 -"],
    ["Melodica", "1 - . 3 - . 4 - . . 3 - 1 - . . | 7, - - - . . 6, - - - . . 5, - . ."],
    ["Steppers", "1 . . . 1 . . . 1 . . . 7, . . ."],
    ["Low Roll", "1 - - . . . 1 - . 7, - . 6, - . ."],
    ["Octave Dub", "1 - - - . . 1 . 1' - . . 1 - 1' ."],
    ["Long Phrase", "1 - - - - - 3 - 4 - - - 3 - 1 - | 1 - - - - - . . 5, - 6, - 7, - - -"],
    ["Bubble", ". . 1 - . . 1 - . . 1 - . . 5, -"],
    ["Long Echo", "1 - - - - - 1 . . . ?1 . . . ?1 . | . . ?1 . . . . . 5, - - - 7, - 1 ."],
  ] },
  chords: { name: "Chords", instrument: INSTRUMENTS.organ, root: 60, lines: [
    ["Dub Bed", "1+3+5 - - - - - - - - - - - - - - - | 4+6+1' - - - - - - - - - - - - - - -"],
    ["Long Minor", "1+3+5 - - - - - - - - - - - - - - - | - - - - - - - - - - - - - - - -"],
    ["Fm Drift", "4+6+1' - - - - - - - - - - - - - - - | 1+3+5 - - - - - - - - - - - - - - -"],
    ["Bb Drift", "1+3+5 - - - - - - - - - - - - - - - | 7,+2+4 - - - - - - - - - - - - - - -"],
    ["Deep Hold", "5,+1+3 - - - - - - - - - - - - - - - | - - - - - - - - - - - - - - - -"],
    ["Seven Hold", "7,+1+3+5 - - - - - - - - - - - - - - -"],
    ["Late Swell", "1+3+5 - - - - - - - - - - - - - 6,+1+3 - | - - - - - - - - - - - - - - - -"],
    ["Space Gap", "1+3+5 - - - - - - - - - - . . . . . | 4+6+1' - - - - - - - - - - . . . . ."],
    ["Off Hold", ". . . . 1+3+5 - - - - - - - - - - -"],
    ["Ab Dream", "6,+1+3 - - - - - - - - - - - - - - - | 5,+7,+2 - - - - - - - - - - - - - - -"],
    ["Minor Five", "1+3+5 - - - - - - - 7,+2+5 - - - - - - -"],
    ["Open Minor", "1+5+3' - - - - - - - - - - - - - - - | - - - - - - - - - - - - - - - -"],
  ] },
};
