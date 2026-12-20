// Harmony bridge: DropMix board → MIDI ("DropMix" virtual port) → Ableton Live.
// Spawns the native board daemon (board/dropmix-board), interprets its events, and sends back
// MIDI and light commands. Run: bun run bridge
import { Cards } from "./cards";
import { Deck, parseLocation } from "./deck";
import {
  BUTTON_NOTE, CONTROL_CHANNEL, MODE_NOTE, SLOT_GATE_NOTE, locationMessage, noteOff, noteOn, slotChannel, trigger,
} from "./midi-map";
import { OP_POLL, SLOTS, ctiHex, encodeBrightness, encodeLeds, hexToBytes, parsePoll, type Rgb } from "./protocol";
import { BeatClock, pulse } from "./pulse";
import { quietReason, type Rules } from "./rules";
import { SlotTracker, type SlotChange } from "./slots";

const ROOT = new URL("..", import.meta.url).pathname;
const DAEMON = `${ROOT}board/dropmix-board`;
const BRIGHTNESS_EVERY_MS = 800; // the app rewrites LED_BRT_SEQ about this often

type BoardEvent =
  | { ev: "status"; state: string }
  | { ev: "info"; key: string; value: string }
  | { ev: "frame"; op: number; payload: string }
  | { ev: "button"; code: number }
  | { ev: "midi"; bytes: number[] }
  | { ev: "log"; msg: string };

// One colour per card index, so a card always lights its slot the same way.
const PALETTE: Rgb[] = [
  { r: 1, g: 0.2, b: 0 }, { r: 0, g: 0.6, b: 1 }, { r: 1, g: 0.8, b: 0 }, { r: 0.6, g: 0, b: 1 },
  { r: 0, g: 1, b: 0.3 }, { r: 1, g: 0, b: 0.5 }, { r: 0, g: 1, b: 1 }, { r: 1, g: 1, b: 1 },
];

// Everything the bridge says also goes to bridge.log (gitignored), so a glitch can be looked at afterwards.
await Bun.write(`${ROOT}bridge.log`, ""); // writer() alone overwrites in place, leaving the last run's tail
const LOG_FILE = Bun.file(`${ROOT}bridge.log`).writer();
const log = (...a: unknown[]) => {
  const line = [new Date().toISOString().slice(11, 23), ...a];
  console.log(...line);
  LOG_FILE.write(line.map(String).join(" ") + "\n");
  LOG_FILE.flush();
};

const cards = await Cards.load(`${ROOT}cards.json`);
const deck = await Deck.load(`${ROOT}mappings.json`);
let mapping = false; // mapping mode: each dropped card takes the deck's next location
// House rules you choose to play by (src/rules.ts). r toggles "own spot". --own-spot starts with it on.
const rules: Rules = { ownSpot: process.argv.includes("--own-spot") };
// The last location a mapped card asked for, so "x" can flag its loop for replacing.
let lastPlayed: { card: number; location: string } | null = null;
const REPLACE_FILE = `${ROOT}loops-to-replace.txt`;
// The daemon polls back to back, so a lift has to hold this long, not just for one more poll,
// before the track stops. Placing a card is never delayed. 400 ms, not 100 (2026-12-20, "getting buggy
// here and there"): a card just set down can drop out of the board's reads for a few hundred ms, which
// stopped its loop. Stops wait for the bar line anyway, so a slower lift costs almost nothing.
const LIFT_CONFIRM_MS = 400;
const tracker = new SlotTracker(LIFT_CONFIRM_MS);
const slotColour: (Rgb | null)[] = new Array(SLOTS).fill(null);
let connected = false;

const daemon = Bun.spawn([DAEMON], { stdin: "pipe", stdout: "pipe", stderr: "inherit" });
const send = (cmd: string, bytes: number[]) => {
  if (stopping) return;
  daemon.stdin.write(JSON.stringify({ cmd, bytes }) + "\n");
  daemon.stdin.flush();
};
const midi = (...msgs: number[][]) => msgs.forEach((m) => send("midi", m));

// Each slot's colour, scaled by the beat pulse. Both sides of a slot show its card's colour.
const clock = new BeatClock();
// HARMONY_PULSE=0 holds the lights steady. Every pulse frame is a Bluetooth write, and while the
// transport runs they crowd out the card polls (round trips went from ~120 ms to ~800 ms).
const PULSE_ON = process.env.HARMONY_PULSE !== "0";
let lastLeds = "";
function pushLights(force = false) {
  if (!connected || (hello && !force)) return;
  const phase = clock.phase(performance.now());
  const lit = slotColour.map((c, s) => {
    if (!c) return null;
    const k = PULSE_ON ? pulse(phase, clock.clips[s]!) : 1;
    return { r: c.r * k, g: c.g * k, b: c.b * k };
  });
  const leds = encodeLeds([...lit, ...lit]);
  const key = leds.join(",");
  if (!force && key === lastLeds) return; // 4-bit colour: most frames repeat the last one
  lastLeds = key;
  send("leds", leds);
}
const PULSE_FRAME_MS = 30;
setInterval(pushLights, PULSE_FRAME_MS);

// A rainbow runs around the slots when the board wakes up. A small hello.
let hello = false;
async function sayHello() {
  hello = true;
  pushBrightness();
  const hue = (h: number): Rgb => {
    const f = (n: number) => Math.max(0, Math.min(1, Math.abs(((h * 6 + n) % 6) - 3) - 1));
    return { r: f(0), g: f(4), b: f(2) };
  };
  for (let step = 0; step < 20 && connected; step++) {
    const ring = Array.from({ length: SLOTS }, (_, s) => hue((s / SLOTS + step / 10) % 1));
    send("leds", encodeLeds([...ring, ...ring]));
    await Bun.sleep(60);
  }
  hello = false;
  pushBrightness();
  pushLights(true);
}

function pushBrightness() {
  if (!connected) return;
  send("brightness", encodeBrightness(slotColour.map((c) => new Array(8).fill(c || hello ? 1 : 0))));
}

async function apply(change: SlotChange) {
  const { slot } = change;
  if (change.type === "lifted") {
    log(`slot ${slot}: lifted ${ctiHex(change.previous.key)}`);
    midi(noteOff(CONTROL_CHANNEL, SLOT_GATE_NOTE(slot)));
    slotColour[slot] = null;
  } else {
    const { entry, isNew } = await cards.indexOf(change.state.key);
    const stack = change.state.count > 1 ? ` (stack of ${change.state.count})` : "";
    log(`slot ${slot}: ${change.type} ${ctiHex(change.state.key)}${stack} → card ${entry.index}${isNew ? " [new card]" : ""}`);
    // A fast swap (new card down inside LIFT_CONFIRM_MS of the old one leaving) never reads as a lift,
    // so it arrives as "changed" with a new key: launch it like a fresh drop (2026-12-20).
    const launch = change.type === "placed" || (change.type === "changed" && change.previous.key !== change.state.key);
    if (mapping && change.type === "placed") {
      const location = await deck.assign(entry.index);
      log(location
        ? `MAPPED card ${entry.index} = ${location}. Next: ${deck.nextLocation ?? "none, the deck is full"}`
        : `NOT MAPPED: every location is taken. Type a location and Enter to remap one.`);
    }
    const location = deck.locationOf(entry.index);
    const at = location ? parseLocation(location) : null;
    const quiet = mapping ? null : quietReason(rules, slot, at?.slot ?? null);
    if (quiet) {
      // Not on the guest list: no clip, no light. Lifting it clears the slot as usual.
      log(`  card ${entry.index} = ${location}: quiet, ${quiet}`);
      midi(noteOff(CONTROL_CHANNEL, SLOT_GATE_NOTE(slot)));
      slotColour[slot] = null;
      return pushLights();
    }
    if (at) {
      if (!mapping) log(`  card ${entry.index} = ${location}`);
      // Only with a gate to follow: Live holds the location until the slot's next launch.
      if (launch) { midi(...locationMessage(slot, at.slot, at.row)); lastPlayed = { card: entry.index, location: location! }; }
    } else if (!mapping) log(`  card ${entry.index} isn't mapped: steps through slot ${slot + 1}'s clips`);
    // Card-specific note first, slot gate LAST: Ableton MIDI-learns the last Note On it hears,
    // so dropping a card in Map mode binds the slot (any card), not this one card.
    midi(...trigger(slotChannel(slot), entry.index));
    if (launch) midi(noteOn(CONTROL_CHANNEL, SLOT_GATE_NOTE(slot)));
    slotColour[slot] = PALETTE[entry.index % PALETTE.length]!;
  }
  pushLights();
}

async function onEvent(e: BoardEvent) {
  switch (e.ev) {
    case "status":
      log(`board ${e.state}`);
      connected = e.state === "connected";
      if (connected) { pushBrightness(); void sayHello(); }
      if (e.state === "disconnected") for (const c of tracker.clear()) await apply(c);
      break;
    case "info":
      log(`board ${e.key}: ${e.value}`);
      break;
    case "frame": {
      if (e.op !== OP_POLL) break;
      const readings = parsePoll(hexToBytes(e.payload));
      if (readings) for (const c of tracker.update(readings)) await apply(c);
      break;
    }
    case "button": {
      const note = BUTTON_NOTE[e.code];
      log(`button ${e.code}${note ? ` → note ${note}` : " (unknown)"}`);
      if (note) midi(...trigger(CONTROL_CHANNEL, note));
      break;
    }
    case "midi": {
      const before = clock.clips.join();
      clock.receive(e.bytes, performance.now());
      if (clock.clips.join() !== before) log(`live: ${clock.clips.map((c, s) => `${s}:${c}`).join(" ")}`);
      break;
    }
    case "log":
      log(`daemon: ${e.msg}`);
  }
}

setInterval(pushBrightness, BRIGHTNESS_EVERY_MS);

// The board is the source of truth: keep telling Live which slots are empty, so a clip started
// any other way (a click, a scene launch, a missed message) stops within a couple of seconds.
const RESYNC_EVERY_MS = 2000;
setInterval(() => {
  if (!connected) return;
  tracker.state.forEach((s, slot) => { if (s.count === 0) midi(noteOff(CONTROL_CHANNEL, SLOT_GATE_NOTE(slot))); });
  liveMappingOff(); // a restarted Live must not wander into its own mapping mode
}, RESYNC_EVERY_MS);
// Closing the daemon's stdin makes it disconnect from the board cleanly before exiting. If that
// stalls, force our way out so Ctrl+C always works.
let stopping = false;
async function stop(signal: string) {
  if (stopping) process.exit(1);   // second Ctrl+C: leave now
  stopping = true;
  log(`stopping (${signal})`);
  setTimeout(() => { daemon.kill(9); process.exit(1); }, 2000).unref();
  try { daemon.stdin.end(); } catch {}
  await daemon.exited;
  process.exit(0);
}
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(sig, () => void stop(sig));

// Keys. x (live mode): flag the loop that just played for replacing, in loops-to-replace.txt.
// r (live mode): the own-spot rule on/off.
// m: mapping mode on/off. In mapping mode: u undoes the last card; type a location (c5) and
// Enter to continue mapping from there. Ctrl+C quits (raw mode swallows its signal, so it's here).
// Live's own mapping mode is kept off: the bridge owns the deck.
const liveMappingOff = () => midi(noteOn(CONTROL_CHANNEL, MODE_NOTE, 1), noteOff(CONTROL_CHANNEL, MODE_NOTE));
liveMappingOff();
let typed = "";
if (process.stdin.isTTY) {
  process.stdin.setRawMode(true);
  process.stdin.on("data", (key: Buffer) => void (async () => {
    const k = key.toString();
    if (k === "\u0003") return void stop("SIGINT");
    if (!mapping) {
      if (k.toLowerCase() === "x") {
        if (!lastPlayed) return log("nothing to flag yet: drop a mapped card first");
        const f = Bun.file(REPLACE_FILE);
        const before = (await f.exists()) ? await f.text() : "";
        await Bun.write(REPLACE_FILE, before + `${lastPlayed.location}\tcard ${lastPlayed.card}\t${new Date().toISOString()}\n`);
        return log(`flagged ${lastPlayed.location} to replace (${before.split("\n").filter(Boolean).length + 1} so far, in loops-to-replace.txt)`);
      }
      if (k.toLowerCase() === "r") {
        rules.ownSpot = !rules.ownSpot;
        return log(rules.ownSpot
          ? "RULE ON: own spot. Cards play only on their own letter's spot; anywhere else they're quiet. r = off."
          : "rule off: any card plays on any spot.");
      }
      if (k.toLowerCase() === "m") {
        mapping = true;
        log(`MAPPING MODE: drop cards in label order. Next: ${deck.nextLocation ?? "none"}. u = undo, type a location + Enter to jump, m = done.`);
      }
      return;
    }
    if (k === "\r" || k === "\n") {
      log(deck.jump(typed) ? `Next: ${deck.nextLocation}` : `"${typed}" isn't a location (A1 to E12)`);
      typed = "";
    } else if (k === "\u007f") typed = typed.slice(0, -1);
    else if (k.toLowerCase() === "m" && !typed) {
      mapping = false;
      log(`live mode. ${deck.size} cards mapped, saved in mappings.json.`);
    } else if (k.toLowerCase() === "u" && !typed) {
      const undone = await deck.undo();
      log(undone ? `undid card ${undone.card} = ${undone.location}. Next: ${deck.nextLocation}` : "nothing to undo");
    } else if (/^[a-e0-9]$/i.test(k)) {
      typed += k;
      process.stdout.write(`\rjump to: ${typed.toUpperCase()}  `);
    }
  })());
}
log(`Harmony bridge up. MIDI port "DropMix". ${deck.size} cards mapped. Press the big button to wake the board. Press m to map cards, x to flag a loop for replacing, r for the own-spot rule${rules.ownSpot ? " (on)" : ""}.`);

let buffer = "";
for await (const chunk of daemon.stdout.pipeThrough(new TextDecoderStream())) {
  buffer += chunk;
  let nl: number;
  while ((nl = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, nl).trim();
    buffer = buffer.slice(nl + 1);
    if (!line) continue;
    try { await onEvent(JSON.parse(line) as BoardEvent); } catch (err) { log("bad line", line, err); }
  }
}
log(`daemon exited (${await daemon.exited})`);
