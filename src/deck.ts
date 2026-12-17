// The deck: which card plays which location, stored in mappings.json and owned by the bridge.
//
// A location is a board slot's letter and a row from 1: "A1" is slot 1 (Kicks), row 1; "E12" is
// slot 5, row 12. Mapping a deck needs only the board: press m in the bridge, and every card you
// drop takes the next location (A1, A2 ... E12). In play, the bridge tells Live which location a
// mapped card wants, and Live plays whatever clip sits there.

export const SLOT_LETTERS = "ABCDE";
export const ROWS = 12;

/** Every location in mapping order: A1..A12, B1..B12, ... E12. */
export const LOCATIONS = [...SLOT_LETTERS].flatMap((s) => Array.from({ length: ROWS }, (_, r) => `${s}${r + 1}`));

/** "c5" or "C5" -> { slot: 3, row: 5 }; anything else -> null. */
export function parseLocation(text: string): { slot: number; row: number } | null {
  const m = text.trim().toUpperCase().match(/^([A-E])(\d{1,2})$/);
  if (!m) return null;
  const row = Number(m[2]);
  return row >= 1 && row <= ROWS ? { slot: SLOT_LETTERS.indexOf(m[1]!) + 1, row } : null;
}

interface DeckFile { note?: string; mappings: Record<string, string> }

export class Deck {
  /** Where the next dropped card goes in mapping mode. */
  next = 0;
  private history: { card: number; previous: string | undefined; next: number }[] = [];

  private constructor(private path: string, private mappings: Record<string, string>) {
    // Pick up where the deck left off: the first location no card has yet.
    const taken = new Set(Object.values(mappings));
    const free = LOCATIONS.findIndex((l) => !taken.has(l));
    this.next = free < 0 ? LOCATIONS.length : free;
  }

  static async load(path: string): Promise<Deck> {
    const f = Bun.file(path);
    const data = (await f.exists()) ? ((await f.json()) as DeckFile) : { mappings: {} };
    return new Deck(path, data.mappings ?? {});
  }

  get size() { return Object.keys(this.mappings).length; }
  get nextLocation() { return LOCATIONS[this.next]; }

  locationOf(card: number): string | undefined { return this.mappings[card]; }

  /** Map a card to the next location and move on. A card has one location; mapping it again moves it. */
  async assign(card: number): Promise<string | undefined> {
    const location = LOCATIONS[this.next];
    if (!location) return undefined;
    this.history.push({ card, previous: this.mappings[card], next: this.next });
    // Whatever card held this location before gives it up.
    for (const [c, l] of Object.entries(this.mappings)) if (l === location) delete this.mappings[c];
    this.mappings[card] = location;
    this.next++;
    await this.save();
    return location;
  }

  /** Undo the last assignment: the card gets its old location back and mapping steps back. */
  async undo(): Promise<{ card: number; location: string } | undefined> {
    const last = this.history.pop();
    if (!last) return undefined;
    const location = this.mappings[last.card]!;
    if (last.previous) this.mappings[last.card] = last.previous;
    else delete this.mappings[last.card];
    this.next = last.next;
    await this.save();
    return { card: last.card, location };
  }

  /** Jump mapping to a location, e.g. "C5". */
  jump(text: string): boolean {
    const i = LOCATIONS.indexOf(text.trim().toUpperCase());
    if (i < 0) return false;
    this.next = i;
    return true;
  }

  private async save() {
    const sorted = Object.fromEntries(Object.entries(this.mappings)
      .sort(([, a], [, b]) => LOCATIONS.indexOf(a) - LOCATIONS.indexOf(b)));
    const data: DeckFile = { note: "card number (from cards.json) -> location: slot letter + row", mappings: sorted };
    await Bun.write(this.path, JSON.stringify(data, null, 1) + "\n");
  }
}
