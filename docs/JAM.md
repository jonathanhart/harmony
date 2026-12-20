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

**No exceptions: every card waits for the one.** Even a card the board reads a hair after the bar line waits for the next bar, so every part comes in on its downbeat. (Until 2026-12-20 a card read within 200 ms of the line jumped in straight away, partway into the loop. It skipped the downbeat and "kicks right off", so it's gone. `GRACE_MS` in `Harmony.py` brings it back.)

## The slots

A to D build the groove, E is the wildcard (2026-12-20: "i want E to just be that wildcard funky random thing. and A-D are building the fundamentals").

| Slot | Plays |
|---|---|
| A | Kick, the floor under everything |
| B | Hats, snares and claps |
| C | Hand percussion |
| D | Sub bass, in key |
| E | Wildcard: a 4-bar exploration per card (bells, birds, swells, a radio searching, modular rain) |

Vibes (E cards switching styles) and the chord track are gone: the chords were boring. The vibe files stay in `src/tools/vibes/` but nothing builds from them.

## Duet mode (planned)

You play your cards; **Percy plays any spot you leave empty.**

- **Phrasing, not noodling.** Percy holds a loop for 8 or 16 bars, brings things in on the one, thins out for a breakdown, and drops back in, like a DJ would.
- **Listening by reading.** Percy can't hear, but reads the set like a score: every pattern note for note, the tempo, the key, which clip is on each spot and the beat it came in on. It responds to you: a busy line from you means a thinner part from Percy; pull your kick for a breakdown and Percy waits for it to come back.
- **Your card always wins.** Put a card on a spot Percy is playing and it's yours again on the next bar, no fight.
- **It's a script, not a chat.** Percy's taste lives in a small script that runs on the bar clock and drops "virtual cards" through a local doorway into the bridge. Nothing thinks per bar, so it stays tight.
- **Same rules as you.** Percy's virtual cards follow every rule above: on the bar, one per letter.

To build: a localhost-only control port on the bridge (virtual place / lift per spot), the phrase engine, and a way to see Percy's moves on the board (its spots glow in Percy blue).
