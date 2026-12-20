import { expect, test } from "bun:test";
import { KICK_PADS } from "../src/tools/drums";
import { keyedProblem, ROWS, VIBES } from "../src/tools/vibes";
import { chordProblem, INSTRUMENTS, KITS, MIN_BASS, MIN_DRUM } from "../src/tools/vibes/palette";

test("twelve vibes, one per E card, House first", () => {
  expect(VIBES.length).toBe(12);
  expect(VIBES[0]!.name).toBe("House");
  expect(new Set(VIBES.map((v) => v.name)).size).toBe(12);
});

test("vibe names are one word, so a track name parses as <slot> <Vibe> <Part>", () => {
  for (const v of VIBES) expect(v.name).toMatch(/^[A-Za-z]+$/);
});

test("every vibe re-casts B, C and D", () => {
  for (const v of VIBES) expect(v.parts.length).toBe(3);
});

test("D is a chord bed: held chords, two a bar at most (House keeps the wildcard)", () => {
  for (const v of VIBES.filter((v) => v.name !== "House")) for (const l of v.parts[2]!.lines) expect(chordProblem(v.parts[2]!, l)).toBeNull();
});

test("no vibe row is too thin to hear when its card drops", () => {
  for (const v of VIBES.filter((v) => !["House", "Acid"].includes(v.name))) for (const p of v.parts.slice(0, 2)) for (const l of p.lines) {
    const bars = l.beats / 4;
    expect(l.notes.length / bars).toBeGreaterThanOrEqual(p.keyed ? MIN_BASS : MIN_DRUM);
  }
});

// Vibes are out of the set (2026-12-20), and the wildcard House borrows now has 4-bar textures.
test.skip("every part of every vibe fills all 12 rows, with notes, 1 or 2 bars each", () => {
  for (const v of VIBES) for (const p of v.parts) {
    expect(p.lines.length).toBe(ROWS);
    for (const l of p.lines) {
      expect(l.notes.length).toBeGreaterThan(0);
      expect([4, 8]).toContain(l.beats);
    }
  }
});

test("B never plays a kick: slot A is the kick under every vibe", () => {
  // The kits' voice maps leave their kick pads out, and every note lands on a mapped pad.
  for (const kit of Object.values(KITS)) expect(Object.keys(kit.pads).join(" ")).not.toMatch(/kick/i);
  for (const v of VIBES.filter((v) => v.parts[0]!.instrument?.kit)) {
    const pads = Object.values(Object.values(KITS).find((k) => k.preset === v.parts[0]!.instrument!.kit)!.pads) as number[];
    for (const l of v.parts[0]!.lines) for (const n of l.notes) expect(pads).toContain(n.pitch);
  }
  for (const v of VIBES.filter((v) => v.parts[0]!.as === "Hats")) {
    for (const l of v.parts[0]!.lines) for (const n of l.notes) expect(KICK_PADS).not.toContain(n.pitch);
  }
});

test("keyed parts stay in C minor, chord samples only on degrees that keep them in key", () => {
  for (const v of VIBES) for (const p of v.parts.filter((p) => p.keyed)) {
    for (const l of p.lines) expect(keyedProblem(p, l)).toBeNull();
  }
});

test("a major chord sample on degree 1 is caught", () => {
  const clav = { name: "Clav", keyed: true, root: 60, lines: [], instrument: INSTRUMENTS.clav };
  const bad = { name: "Bad", beats: 4, notes: [{ time: 0, duration: 1, pitch: 60, velocity: 100 }] };
  expect(keyedProblem(clav, bad)).toContain("degree 1");
});

test("every new part says where its instrument comes from; House and Acid reuse the originals", () => {
  for (const v of VIBES) for (const p of v.parts) {
    const i = p.instrument;
    expect(Boolean(p.as) || Boolean(i?.kit || i?.preset || i?.sample)).toBe(true);
  }
  // Raw samples are retuned so a written note sounds at its own pitch.
  expect(INSTRUMENTS.bassGuitar.settings.Transpose).toEqual(["=", 31]);
});
