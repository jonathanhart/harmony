// Harmony bridge: DropMix board → MIDI ("DropMix" virtual port) → Ableton Live.
// Spawns the native board daemon (board/dropmix-board), interprets its events, and sends back
// MIDI and light commands. Run: bun run bridge
import { Cards } from "./cards";
import {
  BUTTON_NOTE, CONTROL_CHANNEL, MODE_NOTE, SLOT_GATE_NOTE, noteOff, noteOn, slotChannel, trigger,
} from "./midi-map";
import { OP_POLL, SLOTS, ctiHex, encodeBrightness, encodeLeds, hexToBytes, parsePoll, type Rgb } from "./protocol";
import { BeatClock, pulse } from "./pulse";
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

const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 23), ...a);

const cards = await Cards.load(`${ROOT}cards.json`);
// The daemon polls back to back, so a lift has to hold this long, not just for one more poll,
// before the track stops. Placing a card is never delayed.
const LIFT_CONFIRM_MS = 100;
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
let lastLeds = "";
function pushLights(force = false) {
  if (!connected || (hello && !force)) return;
  const phase = clock.phase(performance.now());
  const lit = slotColour.map((c, s) => {
    if (!c) return null;
    const k = pulse(phase, clock.clips[s]!);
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
    log(`slot ${slot}: ${change.type} ${ctiHex(change.state.key)}${stack} → note ${entry.index} on ch ${slotChannel(slot) + 1}${isNew ? " [new card]" : ""}`);
    // Card-specific note first, slot gate LAST: Ableton MIDI-learns the last Note On it hears,
    // so dropping a card in Map mode binds the slot (any card), not this one card.
    midi(...trigger(slotChannel(slot), entry.index));
    if (change.type === "placed") { midi(noteOn(CONTROL_CHANNEL, SLOT_GATE_NOTE(slot))); expectMapped(entry.index); }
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
  sendMode(); // and which mode we're in, so a restarted Live can't drift out of mapping mode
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

// Keys: "m" toggles mapping mode in Live (click a clip, drop a card to map it); Ctrl+C quits.
// Raw mode swallows Ctrl+C's signal, so it's handled here too.
let mapping = false;
// The mode rides on the velocity (127 mapping, 1 live), so Live can't end up out of step with us.
const sendMode = () => midi(noteOn(CONTROL_CHANNEL, MODE_NOTE, mapping ? 127 : 1), noteOff(CONTROL_CHANNEL, MODE_NOTE));

// In mapping mode every placed card should come back from Live as "mapped". If it doesn't, say so
// loudly: the board read the card, but nothing was stored.
const MAPPED_WITHIN_MS = 1500;
let unconfirmed: { card: number; timer: Timer } | null = null;
clock.onMapped = (card, slot, row) => {
  if (unconfirmed?.card === card) { clearTimeout(unconfirmed.timer); unconfirmed = null; }
  log(`MAPPED card ${card} → ${String.fromCharCode(64 + slot)}${row}`);
};
function expectMapped(card: number) {
  if (!mapping) return;
  if (unconfirmed) clearTimeout(unconfirmed.timer);
  unconfirmed = { card, timer: setTimeout(() => {
    unconfirmed = null;
    log(`NOT MAPPED: Live didn't confirm card ${card}. Is Live open on the set, with Harmony as its control surface?`);
  }, MAPPED_WITHIN_MS) };
}
sendMode(); // a fresh bridge starts Live in live mode
if (process.stdin.isTTY) {
  process.stdin.setRawMode(true);
  process.stdin.on("data", (key: Buffer) => {
    const k = key.toString();
    if (k === "\u0003") return void stop("SIGINT");
    if (k.toLowerCase() === "m") {
      mapping = !mapping;
      sendMode();
      log(mapping
        ? "MAPPING MODE: drop cards in label order (A1, A2 ... E10); Live highlights the next clip each time. Click a clip to jump; empty clip slot = unmap. Press m to finish."
        : "live mode. Save the Live set to keep your mappings.");
    }
  });
}
log(`Harmony bridge up. MIDI port "DropMix". Press the big button to wake the board. Press m for mapping mode.`);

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
