import { describe, expect, test } from "bun:test";
import { BeatClock, PULSE_FLOOR, TICKS_PER_BEAT, pulse } from "../src/pulse";

const TICK_MS = 500 / TICKS_PER_BEAT; // 120 BPM

/** Start the clock at t=0 and send `ticks` clock pulses; returns the time of the last one. */
function run(clock: BeatClock, ticks: number) {
  clock.receive([0xfa], 0);
  for (let i = 1; i <= ticks; i++) clock.receive([0xf8], i * TICK_MS);
  return ticks * TICK_MS;
}

describe("BeatClock", () => {
  test("no clock means no phase (steady lights)", () => {
    expect(new BeatClock().phase(0)).toBeNull();
  });

  test("counts 24 ticks per beat", () => {
    const c = new BeatClock();
    expect(c.phase(run(c, 6))).toBeCloseTo(0.25);
    const d = new BeatClock();
    expect(d.phase(run(d, 24))).toBeCloseTo(0);
  });

  test("stop, and a clock that goes quiet, both stop the pulse", () => {
    const c = new BeatClock();
    const t = run(c, 3);
    expect(c.phase(t + 600)).toBeNull();
    c.receive([0xfc], t);
    expect(c.phase(t)).toBeNull();
  });

  test("song position jumps the beat", () => {
    const c = new BeatClock();
    const t = run(c, 1);
    c.receive([0xf2, 2, 0], t); // 2 sixteenths = half a beat
    expect(c.phase(t)).toBeCloseTo(0.5);
  });

  test("reads slot clip states, with clock bytes mixed in and running status", () => {
    const c = new BeatClock();
    c.receive([0xbf, 21, 0xf8, 1, 23, 2], 0); // slot 1 queued, slot 3 playing
    expect(c.clips).toEqual(["stopped", "queued", "stopped", "playing", "stopped"]);
  });
});

describe("pulse", () => {
  test("steady without a clock", () => {
    expect(pulse(null, "playing")).toBe(1);
  });

  test("hits on the beat and fades toward the floor", () => {
    expect(pulse(0, "playing")).toBe(1);
    expect(pulse(0.5, "playing")).toBeLessThan(0.5);
    expect(pulse(0.999, "playing")).toBeCloseTo(PULSE_FLOOR, 2);
  });

  test("a queued card hits twice per beat", () => {
    expect(pulse(0.5, "queued")).toBe(1);
    expect(pulse(0.5, "playing")).toBeLessThan(1);
  });
});

test("a mapping confirmation from Live reports card, slot and row", () => {
  const clock = new BeatClock();
  const got: number[][] = [];
  clock.onMapped = (card, slot, row) => got.push([card, slot, row]);
  // ch 16 CC 40..43: slot 5, row 3, card 140 (low 12, high 1)
  clock.receive([0xbf, 40, 5, 0xbf, 41, 3, 0xbf, 42, 12, 0xbf, 43, 1], 0);
  expect(got).toEqual([[140, 5, 3]]);
  expect(clock.clips.every((c) => c === "stopped")).toBe(true); // not mistaken for clip states
});
