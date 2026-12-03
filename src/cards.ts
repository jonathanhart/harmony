import { ctiHex } from "./protocol";

/** Card table persisted to cards.json: CTI → stable index 0..127 (the MIDI note a card plays on
 *  its slot's channel). New cards get the next free index the first time they are seen, so a
 *  card keeps its note forever and Ableton MIDI mappings stay valid. */
export interface CardEntry { index: number; name?: string; firstSeen: string }
type CardTable = Record<string, CardEntry>;

export class Cards {
  private constructor(private path: string, private table: CardTable) {}

  static async load(path: string): Promise<Cards> {
    const f = Bun.file(path);
    return new Cards(path, (await f.exists()) ? ((await f.json()) as CardTable) : {});
  }

  /** Index for a CTI (or stack key), assigning and saving one on first sight. */
  async indexOf(cti: number): Promise<{ entry: CardEntry; isNew: boolean }> {
    const id = ctiHex(cti);
    const known = this.table[id];
    if (known) return { entry: known, isNew: false };
    const used = new Set(Object.values(this.table).map((e) => e.index));
    let index = 0;
    while (used.has(index) && index < 127) index++;
    const entry: CardEntry = { index, firstSeen: new Date().toISOString() };
    this.table[id] = entry;
    await Bun.write(this.path, JSON.stringify(this.table, null, 2) + "\n");
    return { entry, isNew: true };
  }
}
