// Beat-synced light pulse. Live sends MIDI clock to the "DropMix" input, plus a clip state per
// slot from the Harmony control surface; this turns both into a brightness for each slot.
//
// From Live (all on the daemon's "DropMix" destination):
//   F8 clock (24 per beat), FA start, FB continue, FC stop, F2 song position (in 16ths)
//   ch 16 CC 20+s = slot s clip state: 0 stopped, 1 queued (fired, waiting for its bar), 2 playing

export const TICKS_PER_BEAT = 24;
export const STATE_CHANNEL = 15; // MIDI channel 16
export const STATE_CC_BASE = 20;
/** Live confirms each card it maps on ch 16 CC 40..43 (see the Harmony control surface). */
export const MAPPED_CC = 40;
export type ClipState = "stopped" | "queued" | "playing";
const CLIP_STATES: ClipState[] = ["stopped", "queued", "playing"];

/** Clock without ticks for this long counts as stopped (Live went away, or Sync is off). */
const CLOCK_TIMEOUT_MS = 500;
/** Lowest brightness in a pulse, so a slot's colour never fully disappears. */
export const PULSE_FLOOR = 0.15;

export class BeatClock {
  private tick = 0;
  private running = false;
  private lastTickAt = -Infinity;
  private tickMs = 500 / TICKS_PER_BEAT; // 120 BPM until we've measured
  readonly clips: ClipState[] = new Array(5).fill("stopped");
  private status = 0; // running status for channel messages
  private mapped: number[] = [0, 0, 0, 0];
  /** Called when Live confirms a card mapping: card number, slot 1-5, row from 1. */
  onMapped?: (card: number, slot: number, row: number) => void;
  private data: number[] = [];

  /** Feed raw MIDI bytes from Live. Realtime bytes may land anywhere in the stream. */
  receive(bytes: number[], now: number) {
    for (const b of bytes) {
      if (b >= 0xf8) { this.realtime(b, now); continue; }
      if (b & 0x80) { this.status = b; this.data = []; continue; }
      this.data.push(b);
      const need = (this.status & 0xf0) === 0xc0 || (this.status & 0xf0) === 0xd0 ? 1 : 2;
      if (this.data.length < need) continue;
      this.message(this.status, this.data, now);
      this.data = [];
    }
  }

  private realtime(b: number, now: number) {
    if (b === 0xf8) {
      if (this.running) this.tick++;
      const gap = now - this.lastTickAt;
      if (gap > 0 && gap < 100) this.tickMs += (gap - this.tickMs) * 0.1; // smooth out jitter
      this.lastTickAt = now;
    } else if (b === 0xfa) { this.tick = 0; this.running = true; this.lastTickAt = now; }
    else if (b === 0xfb) this.running = true;
    else if (b === 0xfc) this.running = false;
  }

  private message(status: number, d: number[], now: number) {
    if (status === 0xf2) { this.tick = (d[0]! | (d[1]! << 7)) * 6; return; } // 16ths → ticks
    if (status === (0xb0 | STATE_CHANNEL) && d[0]! >= MAPPED_CC && d[0]! < MAPPED_CC + 4) {
      // A mapping confirmation from Live: slot, row, card low 7 bits, card high bits (last).
      this.mapped[d[0]! - MAPPED_CC] = d[1]!;
      if (d[0] === MAPPED_CC + 3) this.onMapped?.((this.mapped[3]! << 7) | this.mapped[2]!, this.mapped[0]!, this.mapped[1]!);
      return;
    }
    if (status === (0xb0 | STATE_CHANNEL)) {
      const slot = d[0]! - STATE_CC_BASE;
      if (slot >= 0 && slot < this.clips.length) this.clips[slot] = CLIP_STATES[d[1]!] ?? "stopped";
    }
  }

  /** Where we are in the beat, 0..1, or null when the transport isn't running. */
  phase(now: number): number | null {
    if (!this.running || now - this.lastTickAt > CLOCK_TIMEOUT_MS) return null;
    const between = Math.min(0.999, (now - this.lastTickAt) / this.tickMs);
    return ((this.tick % TICKS_PER_BEAT) + between) / TICKS_PER_BEAT;
  }
}

/** Brightness 0..1 for a slot at a beat phase: a hit on the beat that decays, twice per beat
 *  while the slot's clip is queued. No clock means steady light, as before. */
export function pulse(phase: number | null, state: ClipState): number {
  if (phase === null) return 1;
  const p = state === "queued" ? (phase * 2) % 1 : phase;
  return PULSE_FLOOR + (1 - PULSE_FLOOR) * (1 - p) ** 2;
}
