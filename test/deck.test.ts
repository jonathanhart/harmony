import { afterEach, expect, test } from "bun:test";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Deck, LOCATIONS, parseLocation } from "../src/deck";

const path = join(tmpdir(), `harmony-deck-${process.pid}.json`);
afterEach(() => rmSync(path, { force: true }));

test("60 locations, A1 to E12, in mapping order", () => {
  expect(LOCATIONS.length).toBe(60);
  expect(LOCATIONS.slice(0, 2)).toEqual(["A1", "A2"]);
  expect(LOCATIONS[12]).toBe("B1");
  expect(LOCATIONS.at(-1)).toBe("E12");
});

test("locations parse in any case, and nothing outside the grid does", () => {
  expect(parseLocation("c5")).toEqual({ slot: 3, row: 5 });
  expect(parseLocation("E12")).toEqual({ slot: 5, row: 12 });
  expect(parseLocation("F1")).toBeNull();
  expect(parseLocation("A13")).toBeNull();
});

test("dropping cards in order maps them A1, A2, ... and survives a reload", async () => {
  const deck = await Deck.load(path);
  expect(await deck.assign(12)).toBe("A1");
  expect(await deck.assign(11)).toBe("A2");
  expect(deck.nextLocation).toBe("A3");
  const again = await Deck.load(path);
  expect(again.locationOf(12)).toBe("A1");
  expect(again.locationOf(11)).toBe("A2");
  expect(again.size).toBe(2);
});

test("undo puts the last card back and steps mapping back", async () => {
  const deck = await Deck.load(path);
  await deck.assign(12);
  await deck.assign(11);
  expect(await deck.undo()).toEqual({ card: 11, location: "A2" });
  expect(deck.locationOf(11)).toBeUndefined();
  expect(deck.nextLocation).toBe("A2");
});

test("jumping and remapping: a location has one card, a card has one location", async () => {
  const deck = await Deck.load(path);
  await deck.assign(12); // A1
  expect(deck.jump("a1")).toBe(true);
  await deck.assign(7); // 7 takes A1 from 12
  expect(deck.locationOf(7)).toBe("A1");
  expect(deck.locationOf(12)).toBeUndefined();
  expect(deck.jump("Z9")).toBe(false);
});

test("a partly mapped deck carries on from its first free location", async () => {
  const deck = await Deck.load(path);
  await deck.assign(12); // A1
  await deck.assign(11); // A2
  expect((await Deck.load(path)).nextLocation).toBe("A3");
});
