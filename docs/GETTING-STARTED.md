# Getting started

This guide is for anyone: a parent and a kid, a DJ, a curious tinkerer. No music or coding experience needed. Take it one step at a time.

## What is this?

DropMix was a card game with a plastic board. You put cards on the board and music played. The game isn't sold any more, but the boards still work.

Harmony turns that board into a music machine for your computer. **Put a card down and a loop starts. Pick it up and the loop stops.** Five spots on the board, five kinds of sound:

| Spot | Letter | What it plays |
|---|---|---|
| 1st (left) | **A** | Kick drum: the big "boom boom boom boom" |
| 2nd | **B** | Drums: the hats, snares and claps of the vibe that's on |
| 3rd | **C** | Bass (in House: bongos, shakers, cowbell) |
| 4th | **D** | Chords to lay down (in House: shouts, scratches, a rubber duck) |
| 5th (right) | **E** | The vibe: House, Electro, Soul, Disco, Garage... your next B, C and D cards play in it |

Everything plays in time and in tune, so there are no wrong moves. Try anything.

## What you need

- [ ] A **DropMix board** and some **DropMix cards**
- [ ] **Fresh AA batteries** for the board
- [ ] A **Mac** with Bluetooth
- [ ] **Ableton Live 10** Standard or Suite (Harmony is built on Live 10.1 Standard)
- [ ] **Xcode**, free from the Mac App Store. It's big, so start the download first
- [ ] About **30 minutes** the first time

If a phone or tablet has the old DropMix app, close it. The board only talks to one thing at a time.

## Step 1: Get Harmony onto your Mac

Open the **Terminal** app (press ⌘ Space, type "Terminal", press Return). Copy each line below, paste it into Terminal and press Return. Wait for each one to finish before the next.

First, open **Xcode** once from your Applications folder and let it finish setting up, then quit it. Now install **bun**, the tool that runs Harmony (only once, ever):

```sh
curl -fsSL https://bun.sh/install | bash
```

Close Terminal and open it again. Then get Harmony:

```sh
git clone https://github.com/jonathanhart/harmony.git
cd harmony
bun install
bun run build:board
bun run fresh-deck
```

`fresh-deck` makes the card list yours. The repo comes with someone else's.

## Step 2: Wake up the board

In Terminal (still in the `harmony` folder):

```sh
bun run bridge
```

Press the **big button** on the board. The first time, your Mac asks two questions:

1. **"Terminal would like to use Bluetooth"**: click **Allow**.
2. **A pairing request** for "DropMix": accept it.

When Terminal says **`board connected`**, the board is talking to your Mac. Leave this window open the whole time you play. This is "the bridge".

## Step 3: Teach Ableton about Harmony

Open a **second** Terminal window (⌘ N) and run:

```sh
cd harmony
live/install-remote-script.sh
```

Then, in Ableton Live:

1. **Quit Live and open it again.** Live only looks for new helpers when it starts.
2. Open **Live → Settings** (on older Macs: **Preferences**), then the **Link MIDI** tab.
3. On the first **Control Surface** row, pick **Harmony**. Set **Input** to **DropMix** and **Output** to **DropMix**.
4. Close the settings window.

At the bottom of Live you'll see **"Harmony: DropMix connected"**.

## Step 4: Open the starter set

In Live, choose **File → Open Live Set** and open:

`harmony/live/Harmony Starter Pack/Harmony Starter.als`

Wait about 10 seconds. Harmony loads a drum kit and synths onto each track by itself. Then choose **File → Save Live Set** so they stay.

## Step 5: Play!

- **Put a card on a spot.** At the start of the next bar (a count of four), its loop starts.
- **Put another card on another spot.** They play together, in time.
- **Lift a card.** That loop stops at the end of the bar.
- **Press the big button** to start or stop everything.

Every new card on a spot plays the **next** loop for that spot, so keep swapping cards to hear them all.

**Try this first:** a card on the **A** spot (kick), then one on **D** (bass), then one on **E** (acid). That's a whole groove in three cards.

## Step 6: Give every card its own loop (optional)

Out of the box, cards just step through the loops. If you want **this card to always play that loop**, label and map them.

1. **Label your cards.** Put a strip of masking tape on each card and write a spot letter and a number: **A1, A2, A3…** for the kicks, **B1, B2…** for the hats, and so on. Print the label sheet to see what each one plays: open `harmony/live/Harmony Starter Pack/Harmony Starter labels.html`.
2. **Sort the cards** in label order: A1, A2… then B1… and so on.
3. In the **bridge** window, press **m**. It says **"Next: A1"**.
4. **Drop the cards one at a time, in order.** After each card, the bridge says something like **`MAPPED card 12 = A1. Next: A2`**.
5. **Read each line as you go.** If a card didn't register (nothing printed), the next card would take its place. Press **u** to undo the last one, then try again.
6. Press **m** again when you're done.

Now each card always plays its own loop, on whichever spot you put it. You don't even need Ableton open while you map.

**Every deck is different.** Map your own cards. Someone else's mapping won't match yours.

## House rules (optional)

Games are more fun with rules. Here's one you can switch on.

**Own spot:** a card only plays on the spot its label says. An **A** card on spot A plays. A **B** card on spot A stays **quiet**, and its spot stays dark. So you have to find the right card for the right spot, like a puzzle.

- In the **bridge** window, press **r** to turn it on. Press **r** again to turn it off.
- Or start with it on: `bun run bridge --own-spot`
- Cards you haven't mapped yet still play anywhere.

## When something goes wrong

| What you see | What to do |
|---|---|
| The bridge says "board scanning" and nothing else | Press the big button. Check the batteries. Close the DropMix app on any phone |
| No Bluetooth question ever appears | System Settings → Privacy & Security → Bluetooth → turn **Terminal** on |
| Live doesn't show "Harmony" in Control Surface | Run `live/install-remote-script.sh` again, then **quit and reopen** Live |
| You updated Harmony and Live still acts the old way | Run `live/install-remote-script.sh` again. In Live's settings, **Link MIDI** tab, set Control Surface to **None**, then back to **Harmony**. No need to quit Live |
| A card does nothing | Try another spot. Wipe the back of the card. Some old cards stop working; any other DropMix card can take its place |
| A loop sounds wrong for its card | In mapping mode, type its label (like `b3`), press Return, then drop the card again |
| A card is quiet and the bridge says `quiet, it's a B card on spot A` | The own-spot rule is on. Move the card to its own spot, or press **r** to turn the rule off |
| The bridge says `NOT MAPPED` | Every spot already has a card. Type the label you want to replace, press Return, then drop the card |

## Look after your cards

The cards aren't made any more. Put each one in a thin card sleeve, and slide the paper label inside the sleeve. See [CARDS.md](CARDS.md) for more.

## Words we use

- **Bridge**: the program in Terminal that listens to the board (`bun run bridge`).
- **Spot / slot**: one of the five places on the board where a card goes.
- **Location**: a spot letter plus a number, like **D5**. Every loop lives at one.
- **Mapping**: telling Harmony which card plays which location.
- **Deck**: your set of mapped cards. It's saved in `mappings.json`.

Have fun. There are no wrong notes.
