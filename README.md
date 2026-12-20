# harmony

![harmony: a beloved card-mixing board, reborn as an Ableton Live controller](docs/social-preview.png)

A ridiculous project where I turn DropMix into an Ableton Live controller.

[DropMix](https://en.wikipedia.org/wiki/DropMix) was a 2017 Harmonix/Hasbro card-mixing game: a plastic board with five card slots, RFID readers, a big button and RGB lights, all driven over Bluetooth by a phone app. It was a brilliantly designed piece of hardware. The app left the stores in December 2022, and the boards have been waiting on shelves ever since.

Harmony talks to the board directly from a Mac and turns it into a clip launcher for Ableton Live. Drop a card in a slot and that track's clip comes in on the next bar. Lift the card and the track drops out on the bar. Press the big button to start or stop the transport.

**New here? Start with [docs/GETTING-STARTED.md](docs/GETTING-STARTED.md).** It's step by step, in plain words, with no music or coding experience needed. The rest of this page is the detail.

```
DropMix board ──BLE──▶ board daemon (Swift) ──JSON──▶ bridge (TypeScript/bun) ──MIDI "DropMix"──▶ Harmony control surface (Live)
   cards, button          CoreBluetooth + CoreMIDI        protocol, debounce, lights          launches / stops clips on the bar
```

## What you need

- **A DropMix board** and some cards, with fresh AA batteries.
- **A Mac** with Bluetooth LE. Developed on macOS 26 on Apple silicon.
- **Xcode** (for `swiftc`). The Command Line Tools alone don't include the macOS SDK the board daemon needs.
- **[bun](https://bun.sh)**
- **Ableton Live 10**. Tested on Live 10.1.43 Standard. The control surface uses Live 10's Python 2.7 Remote Script API.
- **ffmpeg**, only if you want the set generator (`brew install ffmpeg`).

Close any phone or tablet that has the DropMix app open. The board takes one connection at a time and stops advertising while connected.

## Start guide

### 1. Build

```sh
git clone https://github.com/jonathanhart/harmony.git
cd harmony
bun install
bun run build:board        # compiles board/dropmix-board
bun test                   # protocol + slot-tracking tests against frames captured from a real board
bun run fresh-deck         # set aside the repo's card list and mappings, so your deck starts empty
```

The repo ships the author's own `cards.json` and `mappings.json`. DropMix cards of the same design report the same ID on every board, so without `fresh-deck` your cards could pick up someone else's mapping.

### 2. Connect the board

```sh
bun run bridge
```

Press the big button on the board to wake it. On the first run:

- **macOS asks for Bluetooth access** for your terminal app. Click **Allow**. If you missed the prompt, go to System Settings → Privacy & Security → Bluetooth and turn your terminal on.
- **macOS shows a pairing dialog** for the board. Accept it. After that the board shows up under paired devices as `DropMix M…`.

You should see:

```
board name: DropMix M081DFF
board connected
slot 2: placed 7C0A → card 4 [new card]
  card 4 isn't mapped: steps through slot 3's clips
```

Put cards down and lift them. Every change is logged. Each new card is given a permanent number in `cards.json`.

### 3. Install the Live control surface

```sh
live/install-remote-script.sh
```

This copies `live/remote-script/Harmony` into `~/Music/Ableton/User Library/Remote Scripts/`. Then:

1. **Restart Live.** Live only scans for control surfaces at startup.
2. Open **Live → Settings… → Link MIDI**.
3. In the Control Surface table, set row 1 to **Control Surface: Harmony**, **Input: DropMix** and **Output: DropMix**.
4. In the MIDI Ports list below it, find **Output: DropMix** and turn on **Sync**. Live then sends its clock to the board, which the lights pulse to.
5. Close the window. Live's status bar says "Harmony: DropMix connected".

You don't need any MIDI mapping. The control surface handles launching directly.

### 4. Play

The quickest start is the starter pack: open `live/Harmony Starter Pack/Harmony Starter.als` in Live (see [The starter pack](#the-starter-pack) below). Or make your own Session View set with your tracks left to right. Track 1 is the board's leftmost slot. Then:

- **Drop a card** in a slot to launch that track's next clip. Each new card on a slot steps one clip down that track, and after the last clip it starts over from the top. It waits for the next bar, using Live's global launch quantization. If the transport is stopped, it starts.
- **Lift the card** to stop that track on the bar.
- **Press the big button** to start or stop the transport.

**Experimental, still being tuned:** while the transport runs, each card's slot pulses in its colour on every beat. A card that's cued and waiting for the next bar pulses twice per beat until it comes in. When the transport stops, the lights hold steady.

Any card works in any slot. The board is the source of truth: a clip playing in a slot with no card on it gets stopped within about 2 seconds, however it was started.

### Map your cards

**Every deck is different, so map yours card by card.** A mapping ties one physical card to one location, and no two decks share them. Don't copy someone else's `mappings.json` and expect it to match your cards. Your deck's mapping is in `mappings.json` (the card numbers come from `cards.json`).

A location is a slot letter and a row: **A1** is slot 1 (Kicks), row 1, and **E12** is slot 5, row 12. Label each card with a strip of tape ("A1", "B2" …), sort the deck by label, then:

1. In the terminal running the bridge, press **m**. It says where mapping starts, e.g. "Next: A1". Live doesn't need to be open.
2. Drop the cards in label order. Each one prints `MAPPED card 12 = A1. Next: A2` and is saved straight away.
3. **Check every line against the tape as you go.** If the board can't read a card, nothing prints, and the next card takes its location. Every card after that ends up one off. Press **u** to undo the last card.
4. To map a single card, type its location (`b3`) and press Enter, then drop it.
5. Press **m** again to finish.

In live mode, each drop prints `card 12 = A1`, and Live plays whatever clip sits at that location, whichever board slot the card lands in (unless the [own-spot rule](#house-rules) is on). An empty location shows "A1 is empty" in Live's status bar. Cards you haven't mapped step through their slot's clips instead.

### House rules

Limits you choose to play by, switched from the bridge (`src/rules.ts`). Mapping mode ignores them.

- **Own spot** (**r** toggles it, or start with `bun run bridge --own-spot`): a mapped card plays only on the slot its letter names. A B card on slot A stays quiet and dark, and the bridge prints `card 12 = B3: quiet, it's a B card on spot A`. Unmapped cards still play anywhere.

### The starter pack

`live/Harmony Starter Pack/Harmony Starter.als` is a ready-to-play set at 124 BPM in A minor: 30 loops, one per card in a 30-card deck, across the five board slots. Built on Live 10.1 Standard.

| Slot | Track | What's on it | Sound |
|---|---|---|---|
| A | 1 Kicks | The kick under every vibe: four on the floor with a pickup | 909 Core Kit + Drum Buss |
| B | 2 <Vibe> Drums | The vibe's drums, never a kick: 4 rows of each vibe | A drum kit per vibe (909, Heritage, 707, 808, C78, SessionDry...) |
| C | 3 <Vibe> Bass | The vibe's bass: 4 rows of each | Bass guitar, piano bass, Muugy, 808 sub, the acid synth |
| D | 4 <Vibe> Chords | The vibe's chord bed: held chords only, 8 rows of each (House: the vocal-hit wildcard) | Clav, Rhodes, piano, organ (House: Drum Rack of Core Library one-shots) |
| E | 5 Vibes | 10 vibes, one per card: House, Electro, Soul, Disco, Garage, Latin, Gospel, Jazz, Dub, HipHop. **An E card picks the vibe the next B, C and D cards play in on the next bar**, keeping their rows | No sound of its own |

The full loop set (`bun run loops`) has all 12 rows of every part and 12 vibes (Acid is the 12th). See [docs/JAM.md](docs/JAM.md#vibes-the-e-cards) for how a switch plays.

A slot can own several tracks: any track whose name starts with the slot's number belongs to it, and the slot's clips are read down the rows across all of them. Print the label sheet beside the set (`Harmony Starter labels.html`), or make one for any set with `bun run labels <set.als>`.

**Nothing to clear.** Every loop is a MIDI pattern written for this project (GPL like the rest of the code), and the set contains no audio at all. The sounds are presets from the Core Library that comes with every copy of Live 10. When the set opens, the Harmony control surface loads each channel's preset through Live's browser, so install the control surface first (step 3) and give it a few seconds. Save the set afterwards to keep the instruments in it.

**Everything stays in key.** Slot D and slot E are written in C minor and play through Live's Scale device (C minor) and then Pitch. Turn any one of their Pitch knobs and Harmony moves the rest with it; the status bar shows the key, e.g. "Harmony: key D minor". Anything you play into those tracks by hand is pulled into the scale too.

**Make your own.** The patterns live in `src/tools/drums.ts` and `src/tools/keyed.ts`, one readable line each. Rebuild with `bun run starter [out-dir] [tempo] [key]`, for example `bun run starter "live/My Set" 128 D`. `bun run loops` builds the same set into `live/Harmony Loops Project/`, a local working copy git ignores, so your own mappings never touch the shared one.

### 5. Optional: generate a beat-matched set

Most of the work in DJing with clips is warping. `make-set` builds a ready-to-play Live set from five tracks:

```sh
bun run src/tools/make-set.ts "<output project folder>" 130 \
  slot1.mp3 slot2.m4a slot3.wav slot4.mp3 slot5.flac
```

For each track it:

1. **Decodes the file to WAV** inside the project. Live and the analyzer then read exactly the same samples, so MP3 and AAC encoder priming (25 ms and 48 ms) can't put them out of step.
2. **Gets a rough grid** (`beatgrid.ts`). It folds the whole track's kick envelope at candidate tempos, and the right tempo stacks every kick in the same phase. A BPM tag, if there is one, is the starting guess.
3. **Measures the kick itself** (`kickgrid.ts`). It averages the raw waveform at every strong kick into that track's kick template, so the 303, hats and chords cancel out. Then it times every kick against the template, with sub-sample interpolation, and fits a line through hundreds of kick times. The slope is the tempo, the intercept is the phase.
4. **Phase-locks the set.** It picks the kick most like all the others as the reference and shifts every other track so its kick lines up cycle for cycle with the reference, by waveform cross-correlation. A kick too different to compare that way is lined up on its attack instead.
5. **Writes warp markers** on that grid, with Complex Pro warping, into a five-track set at the tempo you gave.

It prints a quality line per track:

```
Slot 3: Hardfloor - Reverberate Opinion (Original Mix) (131.9744 BPM, first beat 1.10337s, kick jitter 0.659ms, waveform lock -4.36ms)
```

- **`kick jitter`** is how far individual kicks wander from a perfect grid. Records sequenced on hardware typically sit around 0.5–1 ms; music made in a DAW is near zero.
- **`lock`** is how far the track was shifted to line up with the reference kick, and by which method.

Two tools check the result before you play:

```sh
bun run src/tools/phasecheck.ts a.wav b.wav ...         # re-extracts each kick at its corrected grid and measures what's left, to 0.001 ms
bun run src/tools/gallop.ts 130 a.wav b.wav --listen    # renders 16 bars of the tracks layered at the session tempo and opens it
```

In our test set, waveform-locked kicks measured within 0.13 ms of the reference. The analyzer is built for four-on-the-floor music with a constant tempo. It finds beats precisely, but which beat starts the bar is a heuristic. Use `src/tools/kickgrid.ts <file>` to analyze a single file.

The generator starts from the default set inside `/Applications/Ableton Live 10 Standard.app`. If your Live edition or path differs, change `LIVE_DEFAULT` in `src/tools/make-set.ts`.

## Cards and boards

Every DropMix card hides a passive NXP ICODE chip and its antenna, laminated into something that looks and feels like a playing card. Paragon-ID printed and encoded them at up to 15,000 an hour, in the millions. That's the idea worth taking from DropMix: **a smart card can be made like a playing card.** A chipped deck is printing, not exotic hardware.

DropMix itself is discontinued, so its boards and cards are finite. Its cards also use a non-standard radio protocol, so they can't be copied onto blank NFC tags. What that means for you:

- **Look after your cards.** Use sleeves, put the labels inside the sleeves, and keep a few spares. Any DropMix card can replace a dead one, mapped in seconds. See [docs/CARDS.md](docs/CARDS.md).
- **Harmony doesn't need DropMix forever.** Everything after the board only sees card numbers. A DIY board made of five cheap NFC readers and a microcontroller, reading NTAG stickers on cards you print yourself, plays the same decks and sounds. The plan is in [docs/DIY-BOARD.md](docs/DIY-BOARD.md).

**Rules of the game:** how drops, lifts and swaps land on the bar, and the plan for jamming with Percy: [docs/JAM.md](docs/JAM.md).

## MIDI reference

Everything goes out on the virtual port **DropMix**. Slots are numbered 0–4 from the left.

| Message | Meaning |
|---|---|
| ch 1, note 36+slot, Note On / Note Off | A card was placed in / lifted from that slot (sent last, after the card's own note) |
| ch 2+slot, note = card number | Which card was placed (numbers come from `cards.json`), sent as a short trigger |
| ch 1, note 60 | Big button |
| ch 1, note 61 | Motion sensor |
| ch 7, note = row − 1, velocity = board slot × 16 + location slot | Where a mapped card wants to play (e.g. `D5`), sent just before its slot's gate note |
| ch 1, note 62 | Live's own mapping mode, kept off by the bridge (velocity 1). Mapping lives in the bridge |
| From Live: ch 16, CC 20+slot | Each slot's clip state (0 stopped, 1 queued, 2 playing), for the lights |

You can skip the control surface and MIDI-map these by hand. If you do, turn on **Remote** for Input: DropMix in Live's Link MIDI settings. It's the small third box on that row.

## The DropMix protocol, briefly

The board is a Bluetooth LE peripheral named `DropMix M…`. It's built on a CSR chip (firmware `C3410_CSR_GTR_PR02` on ours), and it needs a bonded link. The card service is `0001cfd4-2730-4bb8-b160-502596e4c2fe`, and its characteristics share that suffix:

| Characteristic | Purpose |
|---|---|
| `0002` REQ_OP | Write requests (8 bytes) |
| `0003` DATA_TX | Responses (indicate). Byte 1: bit 7 = more fragments, bits 0–5 = length. Byte 2: opcode |
| `0004` OP_STS | Indicate; write `60 00` to pull the next fragment |
| `0005` BTN_STS | Indicate: `01` big button, `02` motion |
| `0006` IMD_LED | 10 RGB LEDs, 2 bytes each: `[flag<<4 \| R][G<<4 \| B]` |
| `0007` LED_BRT_SEQ | 5 slots × 8 brightness steps (nibbles) |
| `0008` LED_TIME | Step timing (`0x14`) |

`A3 9F 00 00 00 00 00 00` polls all five slots: byte 1 is the read size in its top 3 bits (Tiny = 4, per OpenMix) and the slot mask in its low 5. Sending `1F` (read size 0, undefined) made the board take ~190 ms per card on it; Tiny reads all five in ~180 ms. The reply carries five card counts (bit 7 = read error) and five big-endian 16-bit values, one per slot: the XOR of the stacked cards' type IDs, which is just the card's ID when there's one card. Board slot *i* is game slot 4−*i*. The app polled about every 0.53 s. Harmony polls back to back, sending the next request as soon as the last reply lands, and logs the poll rate and round trip every 2 s. Set `HARMONY_POLL_MS` to add a gap between polls. `board/DropMixBoard.swift` and `src/protocol.ts` are the reference.

## Troubleshooting

- **The bridge sits on "board scanning".** The board is asleep: press the big button. Also check that no phone or tablet is connected to it.
- **Nothing happens and there's no Bluetooth prompt.** Your terminal doesn't have Bluetooth permission (System Settings → Privacy & Security → Bluetooth).
- **`swiftc` errors about a missing toolchain or standard library.** A `swiftly` toolchain is shadowing Xcode. `board/build.sh` already strips swiftly from the environment, so run that instead of calling `swiftc` directly.
- **The board's lights go dark while connected.** That's normal: a connected host owns the LEDs.
- **Cmd+, doesn't open Preferences in Live.** On newer macOS it's under **Live → Settings…**.
- **Is the control surface doing anything?** Live writes its actions to `~/Library/Preferences/Ableton/Live 10.1.43/Log.txt`. Search it for `Harmony:`.

## Credits

None of this exists without the people who did the hard part first:

- **[unisasquatch/OpenMix](https://github.com/unisasquatch/OpenMix)** reverse engineered the board protocol (GATT layout, framing, poll opcodes, LED encoding, slot mapping) and verified it on hardware. Harmony's protocol layer follows their `BoardProtocol.cs` and `docs/BOARD.md`.
- **[larc-firefly/DropMix-Probe](https://github.com/larc-firefly/DropMix-Probe)** mapped the GATT services from macOS and documented the bonding problem.
- The DropMix preservation community, including [padraigfl](https://github.com/padraigfl), [ewbo44](https://github.com/ewbo44) and the folks behind the archived debug APK, kept the game and its card data alive.

DropMix is a trademark of Hasbro. Harmony is an unofficial fan project and isn't affiliated with Hasbro or Harmonix.

## License

Copyright (C) 2026 Jonathan Hart

Harmony is free software: you can redistribute it and/or modify it under the terms of the [GNU General Public License v3.0](LICENSE) as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It's released under the same license as [OpenMix](https://github.com/unisasquatch/OpenMix), whose protocol work it builds on.

Harmony is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.
