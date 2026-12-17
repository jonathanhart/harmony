// Builds the "Harmony Live" scene in a running OBS over obs-websocket (built into OBS 28+):
// two Wi-Fi phone cameras arriving over SRT, a capture of the screen Live is on, and Live's
// master audio through BlackHole. Safe to re-run: inputs that already exist are left alone.
// Layout is deliberately rough; we arrange the boxes once everything is live.
// Run: bun run stream
import { networkInterfaces } from "node:os";

const OBS_DIR = `${process.env.HOME}/Library/Application Support/obs-studio`;
const WS_CONFIG = `${OBS_DIR}/plugin_config/obs-websocket/config.json`;
const SCENE = "Harmony Live";

// Each phone runs an SRT app (Larix Broadcaster or Moblin) in caller mode, pointed at its port.
// latency is SRT's retransmit buffer in microseconds: lower is snappier, higher survives Wi-Fi hiccups.
const CAMERAS = [
  { name: "Board Cam", port: 9001 },
  { name: "Me Cam", port: 9002 },
];
const SRT_LATENCY_US = 120_000;

const { server_password: password, server_port: port } = await Bun.file(WS_CONFIG).json();

const sha256b64 = async (s: string) =>
  Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))).toString("base64");

class Obs {
  private ws!: WebSocket;
  private nextId = 0;
  private waiting = new Map<string, (d: any) => void>();

  async connect() {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}`);
    const hello: any = await new Promise((ok, fail) => {
      this.ws.onerror = () => fail(new Error(`OBS isn't answering on port ${port}. Is OBS open?`));
      this.ws.onmessage = (m) => ok(JSON.parse(String(m.data)).d);
    });
    const auth = hello.authentication
      ? await sha256b64((await sha256b64(password + hello.authentication.salt)) + hello.authentication.challenge)
      : undefined;
    await new Promise<void>((ok) => {
      this.ws.onmessage = (m) => {
        const msg = JSON.parse(String(m.data));
        if (msg.op === 2) return ok();
        if (msg.op === 7) this.waiting.get(msg.d.requestId)?.(msg.d);
      };
      this.ws.send(JSON.stringify({ op: 1, d: { rpcVersion: 1, authentication: auth } }));
    });
  }

  async call(requestType: string, requestData: object = {}): Promise<any> {
    const requestId = String(this.nextId++);
    const reply: any = await new Promise((ok) => {
      this.waiting.set(requestId, ok);
      this.ws.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }));
    });
    this.waiting.delete(requestId);
    if (!reply.requestStatus.result) throw new Error(`${requestType}: ${reply.requestStatus.comment ?? reply.requestStatus.code}`);
    return reply.responseData ?? {};
  }

  close() { this.ws.close(); }
}

const obs = new Obs();
await obs.connect();

const { scenes } = await obs.call("GetSceneList");
if (!scenes.some((s: any) => s.sceneName === SCENE)) await obs.call("CreateScene", { sceneName: SCENE });
await obs.call("SetCurrentProgramScene", { sceneName: SCENE });

const { inputs } = await obs.call("GetInputList");
const have = new Set(inputs.map((i: any) => i.inputName));
async function add(inputName: string, inputKind: string, inputSettings: object) {
  if (have.has(inputName)) return console.log(`  ${inputName}: already there`);
  await obs.call("CreateInput", { sceneName: SCENE, inputName, inputKind, inputSettings });
  console.log(`  ${inputName}: added`);
}

await obs.call("SetVideoSettings", { baseWidth: 1920, baseHeight: 1080, outputWidth: 1920, outputHeight: 1080, fpsNumerator: 30, fpsDenominator: 1 });

console.log(`Scene "${SCENE}":`);
await add("Ableton Screen", "screen_capture", { type: 0, show_cursor: true });
for (const cam of CAMERAS) {
  await add(cam.name, "ffmpeg_source", {
    is_local_file: false,
    input: `srt://0.0.0.0:${cam.port}?mode=listener&latency=${SRT_LATENCY_US}`,
    input_format: "mpegts",
    restart_on_activate: false,
    close_when_inactive: false,
    reconnect_delay_sec: 1,
    buffering_mb: 0,
    hw_decode: true,
  });
}

// Live's master out goes to BlackHole 2ch; this picks it up if the driver is installed.
const { propertyItems: devices = [] } = await obs
  .call("GetInputPropertiesListPropertyItems", { inputName: "Mic/Aux", propertyName: "device_id" })
  .catch(() => ({ propertyItems: [] }));
const blackhole = devices.find((d: any) => /blackhole/i.test(d.itemName));
if (blackhole) await add("Live Master", "coreaudio_input_capture", { device_id: blackhole.itemValue });
else if (!have.has("Live Master")) console.log("  Live Master: skipped, BlackHole isn't installed yet");

// Rough boxes: Ableton fills the left two thirds, the cameras stack on the right.
const { sceneItems } = await obs.call("GetSceneItemList", { sceneName: SCENE });
const place: Record<string, { x: number; y: number; w: number; h: number }> = {
  "Ableton Screen": { x: 0, y: 0, w: 1280, h: 1080 },
  "Board Cam": { x: 1280, y: 0, w: 640, h: 540 },
  "Me Cam": { x: 1280, y: 540, w: 640, h: 540 },
};
for (const item of sceneItems) {
  const box = place[item.sourceName];
  if (!box) continue;
  await obs.call("SetSceneItemTransform", {
    sceneName: SCENE, sceneItemId: item.sceneItemId,
    sceneItemTransform: { positionX: box.x, positionY: box.y, boundsType: "OBS_BOUNDS_SCALE_INNER", boundsWidth: box.w, boundsHeight: box.h },
  });
}
obs.close();

const ip = Object.values(networkInterfaces()).flat().find((a) => a?.family === "IPv4" && !a.internal)?.address ?? "<this Mac's IP>";
console.log(`\nPoint the phones at (SRT, caller mode):`);
for (const cam of CAMERAS) console.log(`  ${cam.name.padEnd(10)} srt://${ip}:${cam.port}`);
