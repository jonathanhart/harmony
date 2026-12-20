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
| Drop an E card with no B, C or D down (a kick is fine) | The vibe plays its drums and bass (row 1) on the next bar. Lift E and they stop at the end of the bar. |
| Drop an E card with other cards down | On the **next bar line**, every B, C and D loop that's playing switches to the same row in the new vibe. Empty spots stay empty. |

**The one exception is the board's own reading time.** The board reads all five spots about every 180 ms. A card you put down *before* the bar line, but that the board only read *just after* it (within 200 ms), still counts for that bar. It starts straight away, jumping into the loop exactly where it would have been, so it's in time. That covers the hardware, not hesitation: a card dropped late waits for the next bar.

## Vibes: the E cards

**E doesn't play a loop. It picks the vibe.** A is always your kick, the floor under everything. B, C and D are the vibe's drums, bass and chords, and every vibe has its own. House keeps your vocal-hit wildcard on D.

| Card | Vibe | B drums | C bass | D chords |
|---|---|---|---|---|
| E1 | House | 909 hats | hand percussion | vocal-hit wildcard |
| E2 | Funk | Heritage Kit ghost-note pockets | bass guitar | clav |
| E3 | Soul | Heritage Kit, laid back | piano bass | Rhodes maj7s |
| E4 | Disco | 707 | octave bass guitar | piano |
| E5 | Garage | 808, shuffled 2-step | Muugy speed-garage bass | organ |
| E6 | Latin | C78 congas, bongos, clave | tumbao | piano |
| E7 | Gospel | claps and tambourine | bass guitar runs | church organ |
| E8 | Jazz | acoustic kit, swing ride | walking bass | piano voicings |
| E9 | Dub | one-drop | bass guitar | organ |
| E10 | HipHop | half-time boom-bap | bass guitar | dusty Rhodes |
| E11 | Bossa | sidestick clave | root-fifth bass | soft piano |
| E12 | Acid | 909 hats | the acid squelch | house piano |

**D is chords you can just lay down:** held chords, two a bar at most, no riffs, runs or stabs (2026-12-18: "i can't throw a chord down with a bunch of 2nd grade look at me crap"; `chordProblem` in `src/tools/vibes/palette.ts` enforces it).

**Every row is meant to be heard.** A card that drops a row with a hit or two a bar sounds like it didn't work, so every vibe row has at least 6 drum hits or 4 bass notes a bar (`src/tools/vibes/check.ts` refuses thinner ones).

- **E always lands.** With no B, C or D card down (your kick can be), an E card plays its vibe's drums and bass, so you hear the style straight away ("absolute silent. No music.", 2026-12-20; `VIBE_FILLS_ALONE` in `Harmony.py`); a card you drop on B or C takes that spot over. With other cards down, every B, C and D loop that's playing moves to the same row of the new vibe on the next bar ("WHY NOT E?!", 2026-12-20; `VIBE_MOVES_PLAYING`). Empty spots stay empty: on 12-18, swapping *and* filling together was "so over the top... jarring" (`VIBE_FILLS_EMPTY` stays off).
- **Lifting E keeps the vibe** until the next E card.
- **The set opens in House**, before any E card is down.
- **Same tempo, same key.** Everything is 124 BPM in A minor, so any vibe sits on your kick and the Pitch knob still moves the whole set.
- **Every sound plays in Live 10 Standard:** drum kits, Simpler presets, and Live's own bass guitar sample, tuned by measuring its pitch. No Suite synths.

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
