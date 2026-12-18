import { expect, test } from "bun:test";
import { HAT_LINES, KICK_LINES, KICK_PADS, PERC_PADS, PERCUSSION_LINES } from "../src/tools/drums";
import { ACID_LINES, ACID_ROOT, C_MINOR, parse, SUB_LINES, SUB_ROOT } from "../src/tools/keyed";

const KEYED = { sub: SUB_LINES, acid: ACID_LINES };
const DRUMS = [KICK_LINES, HAT_LINES, PERCUSSION_LINES];

test("every keyed note is in C minor", () => {
  for (const lines of Object.values(KEYED)) {
    for (const l of lines) for (const n of l.notes) expect(C_MINOR).toContain(((n.pitch % 12) + 12) % 12);
  }
});

test("every line has notes and ends inside its loop", () => {
  for (const lines of [...Object.values(KEYED), ...DRUMS]) {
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

test("slot A is kicks and nothing else; slot B never kicks", () => {
  expect(KICK_LINES.length).toBe(12);
  expect(HAT_LINES.length).toBe(12);
  const kicks: number[] = KICK_PADS;
  for (const l of KICK_LINES) for (const n of l.notes) expect(kicks).toContain(n.pitch);
  for (const l of HAT_LINES) for (const n of l.notes) expect(kicks).not.toContain(n.pitch);
});

test("every slot A pattern hits every beat of every bar at full velocity", () => {
  // Pickups and ghosts between the beats may be softer; the beats themselves never are.
  const kicks: number[] = KICK_PADS;
  for (const l of KICK_LINES) {
    for (const n of l.notes) if (Number.isInteger(n.time) && n.velocity !== 127) throw new Error(`${l.name}: a whimpy kick on beat ${n.time + 1}`);
    for (let beat = 0; beat < l.beats; beat++) {
      const hit = l.notes.some((n) => n.time === beat && kicks.includes(n.pitch) && n.velocity === 127);
      if (!hit) throw new Error(`${l.name}: beat ${beat + 1} isn't a full-velocity kick`);
    }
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

test("slides overlap the next note so a mono synth glides; plain notes don't", () => {
  const [slid, next, plain] = parse("t", "1~ 3 5 . . . . . . . . . . . . .", ACID_ROOT).notes;
  expect(slid!.time + slid!.duration).toBeGreaterThan(next!.time);
  expect(next!.time + next!.duration).toBeLessThan(plain!.time);
});

test("twelve acid lines for slot E", () => {
  expect(ACID_LINES.length).toBe(12);
});
