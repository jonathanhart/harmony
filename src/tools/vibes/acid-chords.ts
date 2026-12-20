// Slot D for the Acid vibe (it reuses the original House/Acid tracks for B and C): classic house piano, held minor chords.
import { INSTRUMENTS, type KeyedPart } from "./palette";
export const ACID_CHORDS: KeyedPart = { name: "Chords", instrument: INSTRUMENTS.piano, root: 60, lines: [
  ["Piano Bed", "1+3+5+1' - - - - - - - - - - - - - - - | 6,+1+3+6 - - - - - - - - - - - - - - -"],
  ["Minor Seven", "7,+1+3+5 - - - - - - - - - - - - - - -"],
  ["Fm Lift", "1+3+5+1' - - - - - - - 1+4+6+1' - - - - - - -"],
  ["Deep House", "7,+2+3+5 - - - - - - - - - - - - - - - | 6,+1+3+5 - - - - - - - - - - - - - - -"],
  ["Late Ab", "1+3+5 - - - - - - - - - 6,+1+3 - - - - -"],
  ["Bb Rise", "6,+1+3 - - - - - - - - - - - - - - - | 7,+2+4 - - - - - - - - - - - - - - -"],
  ["Breath Piano", "7,+1+3+5 - - - - - - . . . . . 6,+1+3+4 - - -"],
  ["Offbeat House", ". . 1+3+5 - - - - - - - . . 7,+2+5 - - -"],
  ["Four Chord", "1+3+5 - - - - - - - 6,+1+3 - - - - - - - | 4+6+1' - - - - - - - 7,+2+5 - - - - - - -"],
  ["Sus House", "1+4+5+1' - - - - - - - - - - - - - - - | 1+3+5+1' - - - - - - - - - - - - - - -"],
  ["Gm Swap", "7,+1+3+5 - - - - - - - 7,+2+4+5 - - - - - - -"],
  ["Long Minor", "5,+1+3+5 - - - - - - - - - - - - - - - | - - - - - - - - - - - - - - - -"],
] };
