// Harmony bridge: DropMix board → MIDI ("DropMix" virtual port) → Ableton Live.
// Spawns the native board daemon (board/dropmix-board), interprets its events, and sends back
// MIDI and light commands. Run: bun run bridge
import { Cards } from "./cards";
import {
  BUTTON_NOTE, CONTROL_CHANNEL, SLOT_GATE_NOTE, noteOff, noteOn, slotChannel, trigger,
} from "./midi-map";
import { OP_POLL, SLOTS, ctiHex, encodeBrightness, encodeLeds, hexToBytes, parsePoll, type Rgb } from "./protocol";
import { SlotTracker, type SlotChange } from "./slots";

const ROOT = new URL("..", import.meta.url).pathname;
const DAEMON = `${ROOT}board/dropmix-board`;
const BRIGHTNESS_EVERY_MS = 800; // the app rewrites LED_BRT_SEQ about this often

type BoardEvent =
  | { ev: "status"; state: string }
  | { ev: "info"; key: string; value: string }
  | { ev: "frame"; op: number; payload: string }
  | { ev: "button"; code: number }
  | { ev: "log"; msg: string };

// One colour per card index, so a card always lights its slot the same way.
const PALETTE: Rgb[] = [
  { r: 1, g: 0.2, b: 0 }, { r: 0, g: 0.6, b: 1 }, { r: 1, g: 0.8, b: 0 }, { r: 0.6, g: 0, b: 1 },
  { r: 0, g: 1, b: 0.3 }, { r: 1, g: 0, b: 0.5 }, { r: 0, g: 1, b: 1 }, { r: 1, g: 1, b: 1 },
];

const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 23), ...a);

const cards = await Cards.load(`${ROOT}cards.json`);
const tracker = new SlotTracker();
const slotColour: (Rgb | null)[] = new Array(SLOTS).fill(null);
let connected = false;

const daemon = Bun.spawn([DAEMON], { stdin: "pipe", stdout: "pipe", stderr: "inherit" });
const send = (cmd: string, bytes: number[]) => {
  daemon.stdin.write(JSON.stringify({ cmd, bytes }) + "\n");
  daemon.stdin.flush();
};
const midi = (...msgs: number[][]) => msgs.forEach((m) => send("midi", m));

function pushLights() {
  if (!connected) return;
  // Both sides of a slot show its card's colour.
  send("leds", encodeLeds([...slotColour, ...slotColour]));
}

function pushBrightness() {
  if (!connected) return;
  send("brightness", encodeBrightness(slotColour.map((c) => new Array(8).fill(c ? 1 : 0))));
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
    log(`slot ${slot}: ${change.type} ${ctiHex(change.state.key)}${stack} → note ${entry.index} on ch ${slotChannel(slot) + 1}${isNew ? " [new card]" : ""}`);
    // Card-specific note first, slot gate LAST: Ableton MIDI-learns the last Note On it hears,
    // so dropping a card in Map mode binds the slot (any card), not this one card.
    midi(...trigger(slotChannel(slot), entry.index));
    if (change.type === "placed") midi(noteOn(CONTROL_CHANNEL, SLOT_GATE_NOTE(slot)));
    slotColour[slot] = PALETTE[entry.index % PALETTE.length]!;
  }
  pushLights();
}

async function onEvent(e: BoardEvent) {
  switch (e.ev) {
    case "status":
      log(`board ${e.state}`);
      connected = e.state === "connected";
      if (connected) { pushLights(); pushBrightness(); }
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
}, RESYNC_EVERY_MS);
process.on("SIGINT", () => { daemon.kill(); process.exit(0); });
log(`Harmony bridge up. MIDI port "DropMix". Press the big button to wake the board.`);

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
