// DropMix board wire protocol, transport-free. Mirrors OpenMix's BoardProtocol.cs
// (github.com/unisasquatch/OpenMix), confirmed against our own board on 2026-12-03.

export const OP_POLL = 0xa3;
export const SLOTS = 5;

/** One slot as reported by an A3 poll. `key` is the XOR of the CTIs stacked there — with a
 *  single card it is that card's CTI (card type index = top 16 bits of the card UID). */
export interface SlotReading {
  count: number;
  key: number;
  error: boolean;
}

/** Board hardware numbers slots in reverse: board slot i ⇔ game slot 4 − i. */
export const gameSlot = (boardSlot: number) => SLOTS - 1 - boardSlot;

/** Parse an A3 payload (opcode already stripped): 5 stack counts, then 5 big-endian 16-bit
 *  CTI-XORs, indexed by board slot. Returned array is indexed by GAME slot. */
export function parsePoll(payload: Uint8Array): SlotReading[] | null {
  if (payload.length < 15) return null;
  const slots: SlotReading[] = new Array(SLOTS);
  for (let b = 0; b < SLOTS; b++) {
    const c = payload[b]!;
    slots[gameSlot(b)] = {
      count: c & 0x7f,
      key: (payload[5 + b * 2]! << 8) | payload[6 + b * 2]!,
      error: (c & 0x80) !== 0,
    };
  }
  return slots;
}

export const hexToBytes = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (h) => parseInt(h, 16));
export const ctiHex = (cti: number) => cti.toString(16).toUpperCase().padStart(4, "0");

// ---- Lights ----------------------------------------------------------------

export interface Rgb { r: number; g: number; b: number } // 0..1

const q4 = (v: number) => Math.max(0, Math.min(15, Math.round(v * 15)));

/** IMD_LED (0006): 10 LEDs × [flag<<4 | R4][G4<<4 | B4]. LEDs 0–4 are the blue side of game
 *  slots 0–4, 5–9 the red side. Flag 1 = set (the app writes black as 10 00). */
export function encodeLeds(leds: (Rgb | null)[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < 10; i++) {
    const c = leds[i] ?? { r: 0, g: 0, b: 0 };
    out.push(0x10 | q4(c.r), (q4(c.g) << 4) | q4(c.b));
  }
  return out;
}

/** LED_BRT_SEQ (0007): 5 game slots × 8 brightness steps (0..1), packed high nibble first. */
export function encodeBrightness(perSlot: number[][]): number[] {
  const out = new Array(20).fill(0);
  for (let s = 0; s < SLOTS; s++)
    for (let i = 0; i < 8; i++) {
      const nib = Math.max(0, Math.min(15, Math.floor((perSlot[s]?.[i] ?? 0) * 16)));
      out[s * 4 + (i >> 1)] |= i % 2 === 0 ? nib << 4 : nib;
    }
  return out;
}
