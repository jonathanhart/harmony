// Electro (2026-12-20): took E2 over from Funk, which was gross as a whole vibe. Cold drum machine
// over the 909 kick: 808 claps and cowbell, a Sub808 bass that pumps, frozen E-piano chords.
import { INSTRUMENTS, KITS, type VibeSpec } from "./palette";

const BACK = "....X.......X...";
const EIGHTHS = "x.x.x.x.x.x.x.x.";

export const ELECTRO: VibeSpec = {
  name: "Electro", colour: 9,
  drums: { name: "Drums", kit: KITS.tr808, lines: [
    ["Planet Clap", { hat: EIGHTHS, clap: BACK }],
    ["Cowbell Robot", { hat: EIGHTHS, snare: BACK, cowbell: "..x....x..x....." }],
    ["Clave Code", { clave: "x..x..x...x.x...", clap: BACK, hat: "..x...x...x...x." }],
    ["Sixteenth Machine", { hat: "XxoxXxoxXxoxXxox", clap: BACK }],
    ["Open Hat Pump", { hat: "x...x...x...x...", open: "..x...x...x...x.", snare: BACK }],
    ["Conga Circuit", { congaHi: "..x..x....x..x..", congaLo: "x.....x...x.....", clap: BACK, hat: "x...x...x...x..." }],
    ["Snare Stutter", { hat: EIGHTHS + EIGHTHS, snare: BACK + "....X.......X.xx" }],
    ["Tom Laser", { hat: EIGHTHS + EIGHTHS, clap: BACK + BACK, tomHi: "................" + "..........x.....", tomMid: "................" + "............x...", tomLo: "................" + "..............xx" }],
    ["Rimshot Ticks", { rim: "x..x..x...x..x..", clap: BACK, hat: "..x...x...x...x." }],
    ["Maraca Drive", { maracas: "xoxoxoxoxoxoxoxo", clap: BACK, cowbell: "...x.......x...." }],
    ["Cymbal Wash", { cymbal: "x...............", hat: "..x...x...x...x.", clap: BACK, rim: "...x.....x....x." }],
    ["Full Electro", { hat: "xoxoxoxoxoxoxoxo", open: "..............x.", clap: BACK, cowbell: "..x.......x.....", congaHi: ".....x.......x.." }],
  ] },
  // Root 48, not 36: the 808 sub an octave down is felt, not heard, on headphones.
  bass: { name: "Bass", instrument: INSTRUMENTS.sub808, root: 48, lines: [
    ["Planet Sub", "1 - - 1 - - 1 - . . 1 - 7, - 1 ."],
    ["Robot Root", "1 - . 1 - . 1 - 1 - . 1 - . 1' ."],
    ["Octave Zap", "1 . 1' . . 1 . 1' 1 . . 1' . 1 . ."],
    ["Low Swing", "1 - - . . 1 - . 6, - - . 7, - . ."],
    ["Fifth Code", "1 - . 5, - . 1 - . 5, - . 7, - 1 ."],
    ["Sub Slide", "1 - - 1~ 3 - . . 1 - - 1~ 7, - . ."],
    ["Drop Line", "1 - - 1 - - 1 - . . 1 - 7, - 1 . | 1 - - 1 - - 1 - . . 3 - 4~ 5 - ."],
    ["Steady Eights", "1 - 1 - 1 - 1 - 1 - 1 - 1 - 7, -"],
    ["Dark Step", "1 - . 1 - . 6, - - . 1 - . 7, - ."],
    ["Ghost Pulse", "!1 - ?1 . 1 - ?1 . !1 - ?1 . 1 - 5, -"],
    ["Minor Climb", "1 - . 1 - . 3 - . 4 - . 5 - . ."],
    ["Full Circuit", "!1 - 1 1' . 1 - 7, . 1 - 1' . 5, 7, . | !1 - 1 1' . 1 - 3 . 4 - 3 . 1 7, ."],
  ] },
  chords: { name: "Chords", instrument: INSTRUMENTS.epMaj7, root: 60, lines: [
    ["Ice Bed", "3' - - - - - - - - - - - - - - - | 6 - - - - - - - - - - - - - - -"],
    ["Late Ice", ". . . . 3 - - - - - - - - - - - | . . . . 6, - - - - - - - - - - -"],
    ["Two Glow", "6, - - - - - - - 3 - - - - - - -"],
    ["Eb Freeze", "3 - - - - - - - - - - - - - - -"],
    ["Ab Freeze", "6, - - - - - - - - - - - - - - -"],
    ["Upbeat Hold", ". . 3 - - - - - . . 6, - - - - -"],
    ["High Ab", "6 - - - - - - - - - - - - - - - | 3' - - - - - - - - - - - - - - -"],
    ["Step Down", "6 - - - - - - - 3 - - - - - - - | 6, - - - - - - - 3 - - - - - - -"],
    ["Late Turn", "6, - - - - - - - - - - - - - 3 - | - - - - - - - - - - - - - - - -"],
    ["Gap Glow", "3 - - - - - . . . . . . 6, - - -"],
    ["Wide Ice", "3 - - - - - - - - - - - - - - - | 6, - - - - - - - 6 - - - - - - -"],
    ["Rising Ice", "6, - - - - - - - 3 - - - - - - - | 6 - - - - - - - 3' - - - - - - -"],
  ] },
};
