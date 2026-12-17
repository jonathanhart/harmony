import { expect, test } from "bun:test";
import { DRUM_LINES, PADS, PERC_PADS, PERCUSSION_LINES } from "../src/tools/drums";
import { ACID_LINES, ACID_ROOT, C_MINOR, LOOP_LINES, parse, SUB_LINES, SUB_ROOT } from "../src/tools/keyed";

const KEYED = { sub: SUB_LINES, acid: ACID_LINES, loops: LOOP_LINES };

test("every keyed note is in C minor", () => {
  for (const lines of Object.values(KEYED)) {
    for (const l of lines) for (const n of l.notes) expect(C_MINOR).toContain(((n.pitch % 12) + 12) % 12);
  }
});

test("every line has notes and ends inside its loop", () => {
  for (const lines of [...Object.values(KEYED), DRUM_LINES]) {
    for (const l of lines) {
      expect(l.notes.length).toBeGreaterThan(0);
      for (const n of l.notes) expect(n.time + n.duration).toBeLessThanOrEqual(l.beats);
    }
  }
});

test("sub lines stay in the sub register", () => {
  for (const l of SUB_LINES) for (const n of l.notes) {
    expect(n.pitch).toBeGreaterThanOrEqual(SUB_ROOT - 12);
    expect(n.pitch).toBeLessThanOrEqual(SUB_ROOT + 12);
  }
});

test("slot A is kick and hats only, with a kick in every pattern", () => {
  const allowed: number[] = Object.values(PADS);
  for (const l of DRUM_LINES) {
    for (const n of l.notes) expect(allowed).toContain(n.pitch);
    expect(l.notes.some((n) => n.pitch === PADS.kick)).toBe(true);
  }
});

test("starter percussion uses only the Percussion Core Kit's hand percussion", () => {
  const allowed: number[] = Object.values(PERC_PADS);
  expect(PERCUSSION_LINES.length).toBeGreaterThanOrEqual(12);
  for (const l of PERCUSSION_LINES) for (const n of l.notes) expect(allowed).toContain(n.pitch);
});

test("holds tie a note or chord through the following steps", () => {
  const l = parse("t", "1+3 - - . 5, . . . . . . . . . . .", SUB_ROOT);
  expect(l.notes).toEqual([
    { time: 0, duration: 0.75, pitch: SUB_ROOT, velocity: 100 },
    { time: 0, duration: 0.75, pitch: SUB_ROOT + 3, velocity: 100 },
    { time: 1, duration: 0.2, pitch: SUB_ROOT - 5, velocity: 100 },
  ]);
});

test("accents, ghosts and octaves", () => {
  const [a, g, up] = parse("t", "!1 ?3 7' . . . . . . . . . . . . .", ACID_ROOT).notes;
  expect(a!.velocity).toBe(127);
  expect(g!.velocity).toBe(64);
  expect(up!.pitch).toBe(ACID_ROOT + 10 + 12);
});

test("a bar with the wrong step count is refused", () => {
  expect(() => parse("t", "1 . . .", SUB_ROOT)).toThrow("16");
});
