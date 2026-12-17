// Build a Live 10 loop set for DropMix: one or more tracks per board slot, one loop per row.
// Usage: bun run src/tools/make-loop-set.ts [--starter | --blank] [out-dir] [tempo] [key]
//
// --blank builds an empty deck instead: five audio tracks (Kicks, Hats, Percussion, Bass, Wildcard)
// by 12 rows, A1 to E12, for mapping cards to positions first and dropping your own loops in after.
//
//   A  1 Kicks       4 kick patterns, 909 Core Kit                         (drums.ts)
//   B  2 Hats        4 hat, snare and clap grooves, 909 Core Kit           (drums.ts)
//   C  3 Percussion  4 hand-percussion grooves, Percussion Core Kit       (drums.ts)
//   D  4 Bass        8 sub basslines, Sub808Bass                           (keyed.ts)
//   E  5 Acid        the 10-clip wildcard: three tracks whose clips interleave down the rows,
//      5 Keys        so a card on slot E steps acid (Muugy), keys (Analog Stab), lead (Soover)
//      5 Lead                                                             (keyed.ts)
//
// The starter pack holds 30 clips, one per card in a 30-card deck; without --starter every
// location A1..E12 is filled. A track's leading number is its board slot; the
// Harmony control surface launches a slot's clips across every track that carries its number.
// Labels read "letter of the slot + row from 1", so E3 is slot E, row 3, whichever E track holds it.
//
// The set holds only MIDI written for this project: no audio. Bass and E are written in C minor and
// play through Scale (C minor) -> Pitch (the key); Harmony keeps every Pitch knob together, so one
// turn changes the key of the whole set. Instruments aren't written here: Harmony loads each
// track's Core Library preset through Live's browser when the set opens (a Simpler copied out of a
// preset by hand crashes Live 10 on load). --starter writes to the repo's starter pack folder.
import { $ } from "bun";
import { join } from "node:path";
import { HAT_LINES, KICK_LINES, PERCUSSION_LINES } from "./drums";
import { ACID_LINES, LEAD_LINES, LOOP_LINES, SUB_LINES, type Line } from "./keyed";

const LIVE_APP = "/Applications/Ableton Live 10 Standard.app/Contents/App-Resources";
const LIVE_DEFAULT = `${LIVE_APP}/Versions/DefaultLiveSet.als`;
const CORE = `${LIVE_APP}/Core Library`;
const KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const args = process.argv.slice(2);
const starter = args.includes("--starter");
const blank = args.includes("--blank");
const BLANK_ROWS = 12;
const [outArg, tempoArg, keyArg] = args.filter((a) => !a.startsWith("--"));
const outDir = outArg ?? (starter ? "live/Harmony Starter Pack" : blank ? "live/Harmony Deck Project" : "live/Harmony Loops Project");
const tempo = Number(tempoArg ?? 124);
const key = (keyArg ?? "A").toUpperCase();
if (!KEYS.includes(key)) throw new Error(`key must be one of ${KEYS.join(" ")}`);
// Pitch shift from the C minor the lines are written in, kept within a tritone so the bass
// stays low: A minor is 3 down, D minor 2 up.
const keyShift = ((KEYS.indexOf(key) + 6) % 12) - 6;

/** The named lines from a library, in the order given. */
function pick(lines: Line[], names: string[]): Line[] {
  return names.map((n) => {
    const l = lines.find((x) => x.name === n);
    if (!l) throw new Error(`no line called "${n}"`);
    return l;
  });
}

// A track: its board slot (1-5), its name (must match PRESETS in the Harmony control surface),
// and its clips by row. Rows a track leaves empty belong to its slot's other tracks.
interface Track { slot: number; name: string; colour: number; keyed: boolean; rows: (Line | undefined)[]; audio?: boolean }
const column = (lines: Line[]) => lines;
/** Spread one slot's lines across several tracks, taking turns down the rows. */
function interleave(...groups: Line[][]): (Line | undefined)[][] {
  const rows = groups.map(() => [] as (Line | undefined)[]);
  const longest = Math.max(...groups.map((g) => g.length));
  let r = 0;
  for (let i = 0; i < longest; i++) {
    groups.forEach((g, k) => {
      if (!g[i]) return;
      rows[k]![r++] = g[i];
    });
  }
  return rows;
}
// The starter pack is a 30-card deck; your own loops set fills every location, A1 to E12.
const [acid, keys, lead] = starter
  ? interleave(
    pick(ACID_LINES, ["Acid One", "Squelch Stairs", "Rubber Band", "Hooky"]),
    pick(LOOP_LINES, ["Dub Chords", "Detroit Stabs", "Chord Pump"]),
    pick(LEAD_LINES, ["Bleep Call", "Space Hook", "Minor Arp"]))
  : interleave(
    pick(ACID_LINES, ["Acid One", "Squelch Stairs", "Rubber Band", "Hooky"]),
    pick(LOOP_LINES, ["Dub Chords", "Detroit Stabs", "Chord Pump", "Pluck Arp"]),
    pick(LEAD_LINES, ["Bleep Call", "Space Hook", "Minor Arp", "Echo Steps"]));
const FULL = 12;
const BLANK_TRACKS: Track[] = ["Kicks", "Hats", "Percussion", "Bass", "Wildcard"].map((name, i) => (
  { slot: i + 1, name, colour: [1, 13, 5, 17, 25][i]!, keyed: false, rows: [], audio: true }));
const TRACKS: Track[] = blank ? BLANK_TRACKS : [
  { slot: 1, name: "Kicks", colour: 1, keyed: false, rows: KICK_LINES.slice(0, starter ? 4 : FULL) },
  { slot: 2, name: "Hats", colour: 13, keyed: false, rows: HAT_LINES.slice(0, starter ? 4 : FULL) },
  { slot: 3, name: "Percussion", colour: 5, keyed: false, rows: starter
    ? pick(PERCUSSION_LINES, ["Conga Groove", "Shaker and Clave", "Bongo and Tamb", "Latin House"])
    : pick(PERCUSSION_LINES, ["Conga Groove", "Shaker and Clave", "Bongo and Tamb", "Latin House", "Shaker Sixteenths", "Bongo Chatter",
      "Cowbell Disco", "Tambourine Lift", "Afro Roll", "Clave Son", "Wood Block Tick", "Full Percussion"]) },
  { slot: 4, name: "Bass", colour: 17, keyed: true, rows: starter
    ? pick(SUB_LINES, ["Offbeat House", "Rolling Sub", "Sub Pulse", "Garage Bounce", "Deep Walk", "Long Hold", "Stepper", "Syncopated Sub"])
    : pick(SUB_LINES, ["Offbeat House", "Rolling Sub", "Sub Pulse", "Garage Bounce", "Deep Walk", "Long Hold", "Stepper", "Syncopated Sub",
      "Dub Steps", "Offbeat Pairs", "Disco Octaves", "Minimal Thump"]) },
  { slot: 5, name: "Acid", colour: 25, keyed: true, rows: acid! },
  { slot: 5, name: "Keys", colour: 24, keyed: true, rows: keys! },
  { slot: 5, name: "Lead", colour: 23, keyed: true, rows: lead! },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function midiClipXml(b: Line, colour: number): string {
  const byKey = new Map<number, Line["notes"]>();
  for (const n of b.notes) byKey.set(n.pitch, [...(byKey.get(n.pitch) ?? []), n]);
  let id = 1;
  const keyTracks = [...byKey.keys()].sort((x, y) => x - y).map((pitch, k) =>
    `<KeyTrack Id="${k}"><Notes>${byKey.get(pitch)!.map((n) =>
      `<MidiNoteEvent Time="${n.time}" Duration="${n.duration}" Velocity="${n.velocity}" OffVelocity="64" IsEnabled="true" NoteId="${id++}" />`).join("")
    }</Notes><MidiKey Value="${pitch}" /></KeyTrack>`).join("");
  return `<MidiClip Id="0" Time="0">
<LomId Value="0" /><LomIdView Value="0" />
<CurrentStart Value="0" /><CurrentEnd Value="${b.beats}" />
<Loop><LoopStart Value="0" /><LoopEnd Value="${b.beats}" /><StartRelative Value="0" /><LoopOn Value="true" /><OutMarker Value="${b.beats}" /><HiddenLoopStart Value="0" /><HiddenLoopEnd Value="${b.beats}" /></Loop>
<Name Value="${esc(b.name)}" /><Annotation Value="" /><ColorIndex Value="${colour}" />
<LaunchMode Value="0" /><LaunchQuantisation Value="0" />
<TimeSignature><TimeSignatures><RemoteableTimeSignature Id="0"><Numerator Value="4" /><Denominator Value="4" /><Time Value="0" /></RemoteableTimeSignature></TimeSignatures></TimeSignature>
<Envelopes><Envelopes /></Envelopes>
<ScrollerTimePreserver><LeftTime Value="0" /><RightTime Value="${b.beats}" /></ScrollerTimePreserver>
<TimeSelection><AnchorTime Value="0" /><OtherTime Value="0" /></TimeSelection>
<Legato Value="false" /><Ram Value="false" /><GrooveSettings><GrooveId Value="-1" /></GrooveSettings><Disabled Value="false" />
<VelocityAmount Value="0" /><FollowTime Value="4" /><FollowActionA Value="0" /><FollowActionB Value="0" /><FollowChanceA Value="1" /><FollowChanceB Value="0" />
<Grid><FixedNumerator Value="1" /><FixedDenominator Value="16" /><GridIntervalPixel Value="20" /><Ntoles Value="2" /><SnapToGrid Value="true" /><Fixed Value="false" /></Grid>
<FreezeStart Value="0" /><FreezeEnd Value="0" /><IsWarped Value="true" />
<Notes><KeyTracks>${keyTracks}</KeyTracks><PerNoteEventStore><EventLists /></PerNoteEventStore><NoteIdGenerator><NextId Value="${id}" /></NoteIdGenerator></Notes>
<BankSelectCoarse Value="-1" /><BankSelectFine Value="-1" /><ProgramChange Value="-1" />
<NoteEditorFoldInZoom Value="-1" /><NoteEditorFoldInScroll Value="-1" /><NoteEditorFoldOutZoom Value="-1" /><NoteEditorFoldOutScroll Value="-1" />
</MidiClip>`;
}

const unzip = async (path: string) => new TextDecoder().decode(Bun.gunzipSync(await Bun.file(path).arrayBuffer()));
/** The first <tag ...>...</tag> element in a preset, given the Id a device list needs. */
const element = (xml: string, tag: string, id: number) => {
  const m = xml.match(new RegExp(`<${tag}( Id="\\d+")?>[\\s\\S]*?</${tag}>`));
  if (!m) throw new Error(`no <${tag}> in preset`);
  return m[0].replace(new RegExp(`^<${tag}( Id="\\d+")?>`), `<${tag} Id="${id}">`);
};
/** Set a device parameter's stored value: <Param>...<Manual Value="x" />. */
const setManual = (device: string, param: string, value: number) =>
  device.replace(new RegExp(`(<${param}>\\s*<LomId Value="0" />\\s*<Manual Value=")[^"]*`), `$1${value}`);

/** Scale (C minor) -> Pitch (key). */
async function keyDevices(): Promise<string> {
  const scale = element(await unzip(`${CORE}/Devices/Midi Effects/Scale/C Minor.adv`), "MidiScale", 0);
  const pitch = setManual(element(await unzip(`${CORE}/Devices/Midi Effects/Pitch/+ 12.adv`), "MidiPitcher", 1), "Pitch", keyShift);
  return [scale, pitch].join("\n");
}

const emptySlot = (i: number, clip = "") =>
  `<ClipSlot Id="${i}"><LomId Value="0" /><ClipSlot>${clip ? `<Value>${clip}</Value>` : "<Value />"}</ClipSlot><HasStop Value="true" /><NeedRefreeze Value="true" /></ClipSlot>`;


// ---- build the set ----------------------------------------------------------------
await $`mkdir -p ${outDir}`;
const rows = blank ? BLANK_ROWS : Math.max(...TRACKS.map((t) => t.rows.length));
let set = new TextDecoder().decode(Bun.gunzipSync(await Bun.file(LIVE_DEFAULT).arrayBuffer()));
let nextId = Number(set.match(/<NextPointeeId Value="(\d+)"/)![1]);
const renumberTargets = (block: string) =>
  block.replace(/<([A-Za-z]*Target[A-Za-z0-9.]*) Id="\d+"/g, (_, tag) => `<${tag} Id="${nextId++}"`);

const tracksOpen = set.indexOf("<Tracks>") + "<Tracks>".length;
const tracksClose = set.indexOf("</Tracks>");
const midiTemplate = set.match(/\t*<MidiTrack Id="\d+">[\s\S]*?<\/MidiTrack>\n/)![0];
const audioTemplate = set.match(/\t*<AudioTrack Id="\d+">[\s\S]*?<\/AudioTrack>\n/)![0];

let trackXml = "";
for (const [i, t] of TRACKS.entries()) {
  // The first ClipSlotList is the session's; the second belongs to the freeze sequencer and
  // stays empty. Both need one entry per scene.
  let list = 0;
  const clipAt = (r: number) => (t.rows[r] ? midiClipXml(t.rows[r]!, t.colour) : "");
  let block = (t.audio ? audioTemplate : midiTemplate)
    .replace(/<(MidiTrack|AudioTrack) Id="\d+">/, `<$1 Id="${100 + i}">`)
    .replace(/<EffectiveName Value="[^"]*" \/>\s*<UserName Value="[^"]*" \/>/,
      `<EffectiveName Value="${t.slot} ${t.name}" />\n<UserName Value="${t.slot} ${t.name}" />`)
    .replace(/<ColorIndex Value="\d+" \/>/, `<ColorIndex Value="${t.colour}" />`)
    .replace(/<ClipSlotList>[\s\S]*?<\/ClipSlotList>/g, () => {
      const session = list++ === 0;
      return `<ClipSlotList>${Array.from({ length: rows }, (_, r) => emptySlot(r, session ? clipAt(r) : "")).join("")}</ClipSlotList>`;
    });
  if (t.keyed) block = block.replace("<Devices />", `<Devices>${await keyDevices()}</Devices>`);
  trackXml += renumberTargets(block);
}

const returns = set.slice(tracksOpen, tracksClose).match(/\t*<ReturnTrack Id="\d+">[\s\S]*?<\/ReturnTrack>\n/g) ?? [];
set = set.slice(0, tracksOpen) + "\n" + trackXml + returns.join("") + "\t\t" + set.slice(tracksClose);

// One scene per row, numbered from 1 so the label on a card reads straight off the grid:
// "A5" is track 1, row 5.
const scene = (r: number) =>
  `<Scene Id="${r}" Value="${r + 1}"><Annotation Value="" /><ColorIndex Value="0" /><LomId Value="0" /><ClipSlotsListWrapper LomId="0" /></Scene>`;
set = set.replace(/<SceneNames>[\s\S]*?<\/SceneNames>/,
  `<SceneNames>${Array.from({ length: rows }, (_, r) => scene(r)).join("")}</SceneNames>`);

set = set.replace(/(<Tempo>[\s\S]*?<Manual Value=")[\d.]+/, `$1${tempo}`);
// The master track's tempo automation envelope wins over <Manual>; its one event holds the template tempo.
const tempoTarget = set.match(/<Tempo>[\s\S]*?<AutomationTarget Id="(\d+)">/)![1];
set = set.replace(new RegExp(`(<PointeeId Value="${tempoTarget}" />[\\s\\S]*?<FloatEvent [^>]*Value=")[\\d.]+`), `$1${tempo}`);
set = set.replace(/<NextPointeeId Value="\d+"/, `<NextPointeeId Value="${nextId}"`);

const alsPath = join(outDir, starter ? "Harmony Starter.als" : blank ? "Harmony Deck.als" : "Harmony Loops.als");
await Bun.write(alsPath, Bun.gzipSync(new TextEncoder().encode(set)));
for (const t of TRACKS) {
  const letter = String.fromCharCode(64 + t.slot);
  const where = t.keyed ? ` (${key} minor)` : "";
  console.log(`${t.slot} ${t.name}${where}: ${t.rows.map((l, r) => (l ? `${letter}${r + 1} ${l.name}` : "")).filter(Boolean).join(", ")}`);
}
console.log(`wrote ${alsPath}: ${rows} rows at ${tempo} BPM`);
