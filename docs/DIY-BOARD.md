# Plan: a DIY board, so Harmony outlives DropMix

Status: **a plan, not built yet.** Nothing here has been wired or tested. It's written down so the work is ready to start.

## Why

DropMix boards and cards aren't made any more, and their cards can't be copied (see [CARDS.md](CARDS.md)). Everything in Harmony after the board doesn't care where a card number comes from: the deck (`mappings.json`), locations like `D5`, the Live control surface and the sounds. So the board can be swapped for one built from standard parts, reading standard NFC tags that cost very little and stick on anything.

A DropMix owner keeps their board. Everyone else builds one.

## Parts

| Part | Count | Notes |
|---|---|---|
| NFC reader modules, ISO 14443A | 5 | One per slot. **MFRC522 (RC522)** boards are the cheapest and are common in hobby kits; **PN532** boards also work. Both read NTAG213 tags |
| Microcontroller with USB | 1 | RP2040 (Raspberry Pi Pico) or ESP32. Talks to the readers over SPI and to the Mac over USB serial |
| NFC tags | one per card | **NTAG213** stickers, coins or blank cards. A dollar or two each at hobby retail ([Adafruit](https://www.adafruit.com/product/4034), [Core Electronics](https://core-electronics.com.au/rfidnfc-tag-adhesive-ntag213-chip-1356mhz.html)), and much less in bulk |
| A slab to hold it all | 1 | Plywood, acrylic or a 3D print with five card-sized pockets. Each reader sits under a pocket, at least a few centimetres from its neighbours so they don't read each other's cards |
| A big button | 1 | Optional. An arcade button on a GPIO pin is the transport, like DropMix's |
| Cards | as many as you like | Print your own deck: art on card stock, an NTAG213 sticker on the back, a sleeve over both |

## Wiring

Put all five readers on **one SPI bus** and give each one its own chip-select pin. The microcontroller polls them in turn. (PN532 boards on I²C all share one fixed address, so I²C would need a multiplexer; SPI avoids that.)

```
Pico            reader 1..5
SCK  (GP18) ──▶ SCK   (shared)
MOSI (GP19) ──▶ MOSI  (shared)
MISO (GP16) ◀── MISO  (shared)
GP17, GP20, GP21, GP22, GP26 ──▶ SS/CS of readers 1..5 (one each)
3V3, GND ─────▶ every reader
GP15 ◀── big button (to GND, internal pull-up)
```

## Firmware

A small loop on the microcontroller:

1. Poll each reader for a tag. Read its UID (7 bytes on NTAG213).
2. When a slot's UID changes, print one line of JSON over USB serial:
   `{"slot": 2, "uid": "04A1B2C3D4E580"}`, or `{"slot": 2, "uid": null}` when the card is lifted.
3. On the button: `{"button": 1}`.

That's the whole job of the board. Everything musical stays on the Mac.

## Changes in the bridge

The bridge today reads DropMix's Bluetooth poll frames from `board/dropmix-board`. The DIY board needs one more input, and nothing else changes:

- **`src/serial-board.ts` (new):** opens the USB serial port and turns each JSON line into the same slot changes `SlotTracker` already produces: placed, lifted, button.
- **`src/cards.ts`:** key cards by a string ID rather than DropMix's 16-bit type ID, so a 7-byte NTAG UID gets a card number like any other card. DropMix IDs keep working.
- **`bun run bridge --board serial`** picks the DIY board; the default stays DropMix.
- **Lights:** the DIY board has none unless you add LEDs, so the light code is skipped for it.

Mapping (`m`), the deck, locations, the Live control surface and the sounds don't change.

## Open questions

- **Read range through a sleeve and a pocket floor:** NTAG213 stickers are small, so check the distance with the chosen reader before cutting the slab.
- **Cross-talk between neighbouring slots:** space or shield the readers if one slot sees another's card.
- **Stacked cards:** DropMix reads a stack as one combined ID. Standard readers pick one tag out of several (anticollision), so stacking would behave differently. Decide if stacks should mean anything.
