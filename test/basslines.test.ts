import { expect, test } from "bun:test";
import { BASSLINES, C_MINOR, parse, ROOT } from "../src/tools/basslines";

test("one bassline per card row, at least as many as cards seen so far", () => {
  expect(BASSLINES.length).toBeGreaterThanOrEqual(17);
});

test("every bassline note is in C minor", () => {
  for (const b of BASSLINES) {
    for (const n of b.notes) expect(C_MINOR).toContain(((n.pitch % 12) + 12) % 12);
  }
});

test("basslines stay in bass range and inside their loop", () => {
  for (const b of BASSLINES) {
    expect(b.notes.length).toBeGreaterThan(0);
    for (const n of b.notes) {
      expect(n.pitch).toBeGreaterThanOrEqual(ROOT - 12);
      expect(n.pitch).toBeLessThanOrEqual(ROOT + 24);
      expect(n.time + n.duration).toBeLessThanOrEqual(b.beats);
    }
  }
});

test("holds tie a note through the following steps", () => {
  const b = parse("t", "1 - - . 5, . . . . . . . . . . .");
  expect(b.notes).toEqual([
    { time: 0, duration: 0.75, pitch: ROOT, velocity: 100 },
    { time: 1, duration: 0.2, pitch: ROOT - 5, velocity: 100 },
  ]);
});

test("accents, ghosts and octaves", () => {
  const [a, g, up] = parse("t", "!1 ?3 7' . . . . . . . . . . . . .").notes;
  expect(a!.velocity).toBe(127);
  expect(g!.velocity).toBe(64);
  expect(g!.pitch).toBe(ROOT + 3);
  expect(up!.pitch).toBe(ROOT + 10 + 12);
});

test("a bar with the wrong step count is refused", () => {
  expect(() => parse("t", "1 . . .")).toThrow("16");
});
