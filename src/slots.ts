import { SLOTS, type SlotReading } from "./protocol";

export type SlotState = { count: number; key: number };

export type SlotChange =
  | { type: "placed"; slot: number; state: SlotState }
  | { type: "lifted"; slot: number; previous: SlotState }
  | { type: "changed"; slot: number; previous: SlotState; state: SlotState };

const EMPTY: SlotState = { count: 0, key: 0 };
const same = (a: SlotState, b: SlotState) => a.count === b.count && a.key === b.key;

/** Turns raw polls into placed / lifted / changed events. A reading with fewer cards than the
 *  stable state must repeat on the next poll before it counts (the RFID read flickers);
 *  more cards or a new card applies immediately; read errors are ignored. */
export class SlotTracker {
  private stable: SlotState[] = Array.from({ length: SLOTS }, () => EMPTY);
  private pending: (SlotState | null)[] = new Array(SLOTS).fill(null);

  get state(): readonly SlotState[] {
    return this.stable;
  }

  update(readings: SlotReading[]): SlotChange[] {
    const changes: SlotChange[] = [];
    readings.forEach((r, slot) => {
      if (r.error) return;
      const next: SlotState = r.count === 0 ? EMPTY : { count: r.count, key: r.key };
      const prev = this.stable[slot]!;
      if (same(next, prev)) { this.pending[slot] = null; return; }
      if (next.count < prev.count) {
        const p = this.pending[slot];
        if (!p || !same(p, next)) { this.pending[slot] = next; return; }
      }
      this.pending[slot] = null;
      this.stable[slot] = next;
      if (prev.count === 0) changes.push({ type: "placed", slot, state: next });
      else if (next.count === 0) changes.push({ type: "lifted", slot, previous: prev });
      else changes.push({ type: "changed", slot, previous: prev, state: next });
    });
    return changes;
  }

  /** Forget everything (link lost): the next connection re-reads the board from scratch. */
  clear(): SlotChange[] {
    const lifted: SlotChange[] = [];
    this.stable.forEach((prev, slot) => { if (prev.count > 0) lifted.push({ type: "lifted", slot, previous: prev }); });
    this.stable = Array.from({ length: SLOTS }, () => EMPTY);
    this.pending.fill(null);
    return lifted;
  }
}
