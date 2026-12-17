// What the board means in MIDI. Every message goes out on the virtual source "DropMix".
//
// Channel 1 (control)
//   note 36+s   slot s occupied: Note On on place, Note Off on lift. Map it to the slot's clip
//               with Launch Mode = Gate: any card plays it, lifting stops it (quantized).
//   note 60     big button pressed (one-shot)
//   note 61     motion sensor (one-shot)
//   note 62     mapping mode: velocity 127 = on, 1 = off ("m" in the bridge's terminal)
// Channels 2–6 (slot s → channel 2+s)
//   note = card index from cards.json — map it to the clip that card should launch on track s
//
// Slots are game slots 0–4, left to right as the game numbers them.

export const CONTROL_CHANNEL = 0; // MIDI channel 1
export const slotChannel = (slot: number) => 1 + slot; // MIDI channels 2–6

export const noteOn = (ch: number, note: number, vel = 127) => [0x90 | ch, note & 0x7f, vel];
export const noteOff = (ch: number, note: number) => [0x80 | ch, note & 0x7f, 0];

/** A trigger: Note On immediately followed by Note Off. */
export const trigger = (ch: number, note: number) => [noteOn(ch, note), noteOff(ch, note)];

export const SLOT_GATE_NOTE = (slot: number) => 36 + slot;
export const BUTTON_NOTE: Record<number, number> = { 1: 60, 2: 61 };
export const MODE_NOTE = 62;
