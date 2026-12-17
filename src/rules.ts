// House rules: limits you choose to play by, switched on and off from the bridge.
//
// Own spot (r): a mapped card plays only on the spot its letter names. A B card on spot A stays
// quiet, so the deck plays like a real five-part instrument and a wrong card is a silence, not a
// surprise. Cards with no mapping still step through the spot's clips as usual.

import { SLOT_LETTERS } from "./deck";

export interface Rules { ownSpot: boolean }

export const NO_RULES: Rules = { ownSpot: false };

/**
 * Why a card stays quiet on a board slot (0-based), or null if it may play.
 * `locationSlot` is the card's location slot, 1-based as parseLocation gives it.
 */
export function quietReason(rules: Rules, boardSlot: number, locationSlot: number | null): string | null {
  if (!rules.ownSpot || locationSlot === null || locationSlot === boardSlot + 1) return null;
  return `it's a ${SLOT_LETTERS[locationSlot - 1]} card on spot ${SLOT_LETTERS[boardSlot]}`;
}
