import { describe, expect, test } from "bun:test";
import { encodeBrightness, encodeLeds, hexToBytes, parsePoll } from "../src/protocol";
import { SlotTracker } from "../src/slots";

// Real A3 payloads (DATA_TX minus the "81 10 A3" header) captured from board M081DF, 2026-12-03.
const EMPTY = "000000000000000000000000000000";
const TWO_CARDS = "0101000000d069fc7f000000000000"; // board slots 0,1
const ONE_LIFTED = "0100000000d0690000000000000000";
const MOVED_TO_4 = "0100000001d069000000000000fc7f"; // FC7F now in board slot 4
const FIVE_CARDS = "01010101017c0a1f1031c04ebf18d0";

const poll = (hex: string) => parsePoll(hexToBytes(hex))!;

describe("parsePoll", () => {
  test("empty board", () => {
    expect(poll(EMPTY).every((s) => s.count === 0 && !s.error)).toBe(true);
  });

  test("maps board slots to game slots in reverse", () => {
    const s = poll(TWO_CARDS);
    expect(s[4]).toEqual({ count: 1, key: 0xd069, error: false }); // board 0
    expect(s[3]).toEqual({ count: 1, key: 0xfc7f, error: false }); // board 1
    expect(s[0]!.count).toBe(0);
  });

  test("five cards", () => {
    expect(poll(FIVE_CARDS).map((s) => s.key)).toEqual([0x18d0, 0x4ebf, 0x31c0, 0x1f10, 0x7c0a]);
  });

  test("read error bit", () => {
    const s = poll("810000000000" + "0".repeat(18));
    expect(s[4]!.error).toBe(true);
    expect(s[4]!.count).toBe(1);
  });

  test("short payload rejected", () => {
    expect(parsePoll(new Uint8Array(10))).toBeNull();
  });
});

describe("SlotTracker", () => {
  test("places immediately", () => {
    const t = new SlotTracker();
    const changes = t.update(poll(TWO_CARDS));
    expect(changes.map((c) => [c.type, c.slot])).toEqual([["placed", 3], ["placed", 4]]);
  });

  test("lift needs two consecutive polls", () => {
    const t = new SlotTracker();
    t.update(poll(TWO_CARDS));
    expect(t.update(poll(ONE_LIFTED))).toEqual([]);
    const changes = t.update(poll(ONE_LIFTED));
    expect(changes).toEqual([{ type: "lifted", slot: 3, previous: { count: 1, key: 0xfc7f } }]);
  });

  test("one-poll flicker is ignored", () => {
    const t = new SlotTracker();
    t.update(poll(TWO_CARDS));
    expect(t.update(poll(ONE_LIFTED))).toEqual([]);
    expect(t.update(poll(TWO_CARDS))).toEqual([]);
    expect(t.state[3]).toEqual({ count: 1, key: 0xfc7f });
  });

  test("the live move sequence", () => {
    const t = new SlotTracker();
    t.update(poll(TWO_CARDS));
    t.update(poll(ONE_LIFTED));
    t.update(poll(ONE_LIFTED));
    const changes = t.update(poll(MOVED_TO_4));
    expect(changes).toEqual([{ type: "placed", slot: 0, state: { count: 1, key: 0xfc7f } }]);
  });

  test("at fast polling a lift must also hold for the confirm window", () => {
    const t = new SlotTracker(100);
    t.update(poll(TWO_CARDS), 0);
    expect(t.update(poll(ONE_LIFTED), 10)).toEqual([]);
    expect(t.update(poll(ONE_LIFTED), 40)).toEqual([]);
    expect(t.update(poll(ONE_LIFTED), 80)).toEqual([]);
    const changes = t.update(poll(ONE_LIFTED), 115);
    expect(changes).toEqual([{ type: "lifted", slot: 3, previous: { count: 1, key: 0xfc7f } }]);
  });

  test("a multi-poll flicker shorter than the window is ignored", () => {
    const t = new SlotTracker(100);
    t.update(poll(TWO_CARDS), 0);
    t.update(poll(ONE_LIFTED), 10);
    t.update(poll(ONE_LIFTED), 40);
    expect(t.update(poll(TWO_CARDS), 70)).toEqual([]);
    expect(t.update(poll(ONE_LIFTED), 100)).toEqual([]);   // the window starts over
    expect(t.state[3]).toEqual({ count: 1, key: 0xfc7f });
  });

  test("placing is never delayed", () => {
    const t = new SlotTracker(100);
    expect(t.update(poll(TWO_CARDS), 0).map((c) => c.type)).toEqual(["placed", "placed"]);
  });

  test("read errors never produce events", () => {
    const t = new SlotTracker();
    t.update(poll(TWO_CARDS));
    expect(t.update(poll("8101000000d069fc7f000000000000"))).toEqual([]);
  });

  test("clear lifts everything", () => {
    const t = new SlotTracker();
    t.update(poll(FIVE_CARDS));
    expect(t.clear().filter((c) => c.type === "lifted")).toHaveLength(5);
  });
});

describe("light encoders", () => {
  test("IMD_LED black is 10 00, white is 1F FF", () => {
    const b = encodeLeds([null, { r: 1, g: 1, b: 1 }]);
    expect(b).toHaveLength(20);
    expect(b.slice(0, 4)).toEqual([0x10, 0x00, 0x1f, 0xff]);
  });

  test("LED_BRT_SEQ packs high nibble first", () => {
    const b = encodeBrightness([[1, 0, 1, 0, 1, 0, 1, 0]]);
    expect(b.slice(0, 4)).toEqual([0xf0, 0xf0, 0xf0, 0xf0]);
    expect(b).toHaveLength(20);
  });
});
