import { expect, test } from "bun:test";
import { NO_RULES, quietReason } from "../src/rules";

const ownSpot = { ownSpot: true };

test("with no rules every card plays anywhere", () => {
  expect(quietReason(NO_RULES, 0, 2)).toBeNull();
});

test("own spot: a B card on spot A stays quiet", () => {
  expect(quietReason(ownSpot, 0, 2)).toBe("it's a B card on spot A");
});

test("own spot: a card on its own spot plays", () => {
  expect(quietReason(ownSpot, 0, 1)).toBeNull();
  expect(quietReason(ownSpot, 4, 5)).toBeNull();
});

test("own spot: unmapped cards still play", () => {
  expect(quietReason(ownSpot, 3, null)).toBeNull();
});
