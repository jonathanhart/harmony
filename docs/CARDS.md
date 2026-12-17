# DropMix cards: what's inside, keeping them alive, replacing them

## What's in a card

Each DropMix card hides a passive RFID tag: a tiny **NXP ICODE** chip and its antenna, laminated inside a card that looks and feels like a playing card. There's no battery. The board powers the tag over the air at **13.56 MHz** and reads its ID. Each of the five slots on the board has its own antenna, and the reader in the board is an NXP chip ([RFID Journal, 2018](https://www.rfidjournal.com/news/nfc-brings-music-mixing-to-dropmix-board-game-2/69112/)).

Two details matter for anyone building on it:

- **The radio protocol isn't standard NFC.** NXP describes it as "an RFID standard that is neither the traditional 14443 or 15693" ([RFID Journal](https://www.rfidjournal.com/news/nfc-brings-music-mixing-to-dropmix-board-game-2/69112/)). Phones, blank NFC stickers and "magic" rewritable cards speak 14443 or 15693, so they can't read, copy or stand in for a DropMix card.
- **What the board reports is a card type ID.** It's a 16-bit number per card design, not a per-card serial number. Harmony turns each new ID into a card number in `cards.json`. Two copies of the same printed card should therefore report the same ID. That hasn't been tested on a board yet.

## The idea worth putting forward

DropMix put a chip in every card and made the cards like playing cards. Paragon-ID manufactured, printed and encoded them "at a rate of up to 15,000 units per hour", in "the multi-millions". NXP's Alexander Rensink put it this way: "the cost levels driven down to the point where you can fit NFC technology into consumer products" ([RFID Journal](https://www.rfidjournal.com/news/nfc-brings-music-mixing-to-dropmix-board-game-2/69112/)).

That's the part to take away. **A smart card can be made at playing-card speed and at a playing-card feel.** A deck of chipped cards isn't exotic hardware; it's printing. Today, standard NFC inlays (NTAG213 and friends) are sold as stickers, coins and printable cards, and any reader can read them. So a DJ deck like this one doesn't have to depend on a discontinued game. Anyone could print their own deck, with their own art, and play it on a board built from parts (see [DIY-BOARD.md](DIY-BOARD.md)).

## Keeping your cards alive

DropMix was discontinued. Its app left the stores in December 2022, so every board and card out there is all there will ever be. Wear on the print doesn't matter, because the ID lives in the chip. What kills a card is a cracked chip or antenna, usually from bending.

- **Sleeve every card** in a thin penny sleeve, so the sleeve takes the wear. Check one sleeved card still reads before you sleeve the deck. The board reads through the card's own lamination, so a thin sleeve should be fine.
- **Put the label inside the sleeve:** a printed slip reading "A1", "B2" and so on, in front of the art. It lasts longer than tape, and you can change a label without touching the card.
- **Don't flex them.** Store the deck flat or in a box.

## Replacing a card

**Any DropMix card works.** Harmony doesn't care which song is printed on a card; it only needs an ID to map. When a card dies:

1. Take any spare DropMix card. Used cards and playlist packs turn up second-hand.
2. Put it in the dead card's sleeve, with the same label.
3. In the bridge: press **m**, type the location (`b3`), press Enter, drop the card, press **m**.

It plays the dead card's location from then on. Keep a few spares with the deck.

**Every deck is different, so map each one card by card.** Never assume another deck's `mappings.json` fits your cards.

## If you're going to share this

Open-sourcing a fun way to DJ with DropMix boards will send people looking for boards and cards, and the supply is fixed. If you depend on yours, buy a spare board and some card lots early. For the long run, [DIY-BOARD.md](DIY-BOARD.md) is the plan for Harmony to outlive DropMix.
