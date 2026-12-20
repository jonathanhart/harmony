// Vibes: slot E doesn't play a loop, it picks the vibe that B, C and D play in.
//
// Every vibe re-casts B, C and D: B is its drums (never a kick: A is the kick, the one floor under
// every vibe), C its bass, D a plain chord bed (House keeps the vocal-hit wildcard). D was riffs,
// stabs and flute lines until 2026-12-18 ("super cheezy synth leads"); chordProblem in
// vibes/palette.ts now holds it to chords you can just lay down. A card keeps its
// row across vibes: B5 is the fifth groove of whichever vibe is on. Drop E3 and on the next bar
// line every B and C loop that's playing swaps to the same row in vibe 3 (docs/JAM.md).
//
// Each vibe is its own file under vibes/, written with the pattern syntax in drums.ts (drums) and
// keyed.ts (bass and colour, as degrees of C minor; Pitch moves the whole set to the key).
// Everything here plays in Live 10 Standard: drum kits, Simpler presets and Core Library samples
// in Simpler. The Suite-only synths (Operator, Analog, Electric, Tension, Wavetable) don't.
import { HAT_LINES, PERCUSSION_LINES, WILDCARD_LINES } from "./drums";
import { ACID_LINES, ACID_ROOT, type Line } from "./keyed";
import { build, vibe, type Vibe } from "./vibes/palette";
import { ACID_CHORDS } from "./vibes/acid-chords";
import { ELECTRO } from "./vibes/electro";
import { SOUL } from "./vibes/soul";
import { DISCO } from "./vibes/disco";
import { GARAGE } from "./vibes/garage";
import { LATIN } from "./vibes/latin";
import { GOSPEL } from "./vibes/gospel";
import { JAZZ } from "./vibes/jazz";
import { DUB } from "./vibes/dub";
import { HIPHOP } from "./vibes/hiphop";
import { BOSSA } from "./vibes/bossa";

export type { Part, Vibe } from "./vibes/palette";
export { keyedProblem } from "./vibes/palette";

const pick = (lines: Line[], names: string[]) => names.map((n) => lines.find((l) => l.name === n)!);
// The House percussion rows, as the set had them (PERCUSSION_LINES has 16 to choose from).
const HOUSE_PERCUSSION = pick(PERCUSSION_LINES, ["Conga Groove", "Shaker and Clave", "Bongo and Tamb", "Latin House", "Shaker Sixteenths",
  "Bongo Chatter", "Cowbell Disco", "Tambourine Lift", "Afro Roll", "Clave Son", "Wood Block Tick", "Full Percussion"]);

// The original set, as it was: 909 hats, hand percussion, the vocal-hit wildcard rack.
const HOUSE: Vibe = { name: "House", colour: 13, parts: [
  { name: "Hats", as: "Hats", keyed: false, lines: HAT_LINES },
  { name: "Percussion", as: "Percussion", keyed: false, lines: HOUSE_PERCUSSION },
  { name: "Wildcard", as: "Wildcard", keyed: false, lines: WILDCARD_LINES },
] };
// The old slot E acid line, now a vibe: 909 hats, the squelch as the bassline, house piano chords.
const ACID: Vibe = { name: "Acid", colour: 25, parts: [
  { name: "Hats", as: "Hats", keyed: false, lines: [...HAT_LINES.slice(6), ...HAT_LINES.slice(0, 6)] },
  { name: "Squelch", as: "Acid", keyed: true, root: ACID_ROOT, lines: ACID_LINES },
  build(ACID_CHORDS),
] };

/** E1..E12, in card order. The set opens in the first. */
export const VIBES: Vibe[] = [HOUSE, ...[ELECTRO, SOUL, DISCO, GARAGE, LATIN, GOSPEL, JAZZ, DUB, HIPHOP, BOSSA].map(vibe), ACID];
export const ROWS = 12;

