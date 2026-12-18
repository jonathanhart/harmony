# Jamming with Harmony

How a set behaves when you play it, and how Percy (an AI) will join in. Written down on 2026-12-17, the night the board got fast.

## The rules of the game

**Everything moves on the bar.** The board is fast now, but the music stays on the grid.

| You do | It does |
|---|---|
| Drop a card | Its loop starts on the **next bar line**. |
| Lift a card | Its loop plays **to the end of the bar**, then stops. |
| Swap (lift, drop another) | The new loop takes over on the **next bar line**, seamlessly. |
| Drop the card that's already playing | Nothing changes. It keeps playing, in phase. |
| Lift and put back the same card within a bar | It keeps playing; the stop is cancelled. |

**The one exception is the board's own reading time.** The board reads all five spots about every 180 ms. A card you put down *before* the bar line, but that the board only read *just after* it (within 200 ms), still counts for that bar. It starts straight away, jumping into the loop exactly where it would have been, so it's in time. That covers the hardware, not hesitation: a card dropped late waits for the next bar.

**One card per letter.** Every card plays on its own letter's track, whichever spot it's on. Two D cards on the board fight over the D track and the last one wins.

### How fast is the board?

Measured on our board (firmware C3410_CSR_GTR_PR02), with all five cards down:

- Every spot is read every **~180 ms** (Tiny read size, all slots per poll).
- A card dropped is seen within **~0.2 s**. A card lifted is confirmed within **~0.2–0.4 s** (a lift must show on two reads, 100 ms apart, so a flickering read can't stop a track).

Before 2026-12-17 the poll asked for an undefined read size and the board took ~190 ms *per card*: over 0.8 s with four cards down. See `board/DropMixBoard.swift`.

### Levels

The tracks sit at 0 dB and the **master carries the headroom (−10 dB)**. Rebuilding the set keeps whatever master level you last saved.

## Duet mode (planned)

You play your cards; **Percy plays any spot you leave empty.**

- **Phrasing, not noodling.** Percy holds a loop for 8 or 16 bars, brings things in on the one, thins out for a breakdown, and drops back in, like a DJ would.
- **Listening by reading.** Percy can't hear, but reads the set like a score: every pattern note for note, the tempo, the key, which clip is on each spot and the beat it came in on. It responds to you: a busy line from you means a thinner part from Percy; pull your kick for a breakdown and Percy waits for it to come back.
- **Your card always wins.** Put a card on a spot Percy is playing and it's yours again on the next bar, no fight.
- **It's a script, not a chat.** Percy's taste lives in a small script that runs on the bar clock and drops "virtual cards" through a local doorway into the bridge. Nothing thinks per bar, so it stays tight.
- **Same rules as you.** Percy's virtual cards follow every rule above: on the bar, one per letter.

To build: a localhost-only control port on the bridge (virtual place / lift per spot), the phrase engine, and a way to see Percy's moves on the board (its spots glow in Percy blue).
