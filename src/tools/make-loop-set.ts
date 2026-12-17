// Build a Live 10 loop set for DropMix: one track per slot, one loop per row.
// Usage: bun run src/tools/make-loop-set.ts [--starter] [out-dir] [tempo] [key]
//
// --starter builds the starter pack that ships in the repo: every channel is MIDI (slot B plays
// hand percussion on the Percussion Core Kit instead of audio loops), so the set holds no audio
// at all, only our own patterns, and the sounds come from presets every copy of Live includes.
//
// Card number N plays row N on whichever slot it's dropped in (the Harmony control surface wraps
// N around a track's loop count), so one card sounds different in every slot.
//
//   A  Kicks       kick and hats, MIDI on the 909 Core Kit                  (drums.ts)
//   B  Percussion  Core Library percussion loops, warped onto the grid
//   C  Loops       in-key stabs, chords and plucks on Analog Stab          (keyed.ts)
//   D  Sub         sub basslines on Sub808Bass                             (keyed.ts)
//   E  Acid        acid and fun overlays on Muugy                          (keyed.ts)
//
// Audio loops are decoded to WAV under Samples/Imported and warped from the tempo in their file
// names. C, D and E are written in C minor and play through Scale (C minor) -> Pitch (the key);
// Harmony keeps their Pitch knobs together, so one turn changes the key of the whole set.
// Instruments aren't written here: the Harmony control surface loads each MIDI track's preset
// through Live's own browser when the set opens (a Simpler copied out of a preset by hand
// crashes Live 10 on load).
import { $ } from "bun";
import { readdir } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { DRUM_LINES, PERCUSSION_LINES } from "./drums";
import { ACID_LINES, LOOP_LINES, SUB_LINES, type Line } from "./keyed";

const LIVE_APP = "/Applications/Ableton Live 10 Standard.app/Contents/App-Resources";
const LIVE_DEFAULT = `${LIVE_APP}/Versions/DefaultLiveSet.als`;
const LOOPS = `${LIVE_APP}/Core Library/Samples/Loops`;
const CORE = `${LIVE_APP}/Core Library`;
const KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

type Slot = { name: string; colour: number } & (
  | { kind: "audio"; folders: string[]; warpMode: number }
  | { kind: "midi"; lines: Line[]; keyed: boolean }
);

// Left to right on the board. Names must match PRESETS in the Harmony control surface.
// Warp mode 0 is Beats, which keeps drum transients tight.
const args = process.argv.slice(2);
const starter = args.includes("--starter");
const [outArg, tempoArg, keyArg] = args.filter((a) => a !== "--starter");

const SLOTS: Slot[] = [
  { name: "Kicks", colour: 1, kind: "midi", lines: DRUM_LINES, keyed: false },
  starter
    ? { name: "Percussion", colour: 5, kind: "midi", lines: PERCUSSION_LINES, keyed: false }
    : { name: "Percussion", colour: 5, kind: "audio", folders: ["Percussion"], warpMode: 0 },
  { name: "Loops", colour: 25, kind: "midi", lines: LOOP_LINES, keyed: true },
  { name: "Sub", colour: 17, kind: "midi", lines: SUB_LINES, keyed: true },
  { name: "Acid", colour: 13, kind: "midi", lines: ACID_LINES, keyed: true },
];

const outDir = outArg ?? (starter ? "live/Harmony Starter Pack" : "live/Harmony Loops Project");
const tempo = Number(tempoArg ?? 124);
const key = (keyArg ?? "A").toUpperCase();
if (!KEYS.includes(key)) throw new Error(`key must be one of ${KEYS.join(" ")}`);
// Pitch shift from the C minor the lines are written in, kept within a tritone so the sub
// stays low: A minor is 3 down, D minor 2 up.
const keyShift = ((KEYS.indexOf(key) + 6) % 12) - 6;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** beats: where the end-of-file warp marker sits. loopBeats: the loop length, in whole bars. */
interface Loop { title: string; file: string; seconds: number; frames: number; beats: number; loopBeats: number; bpm: number }

/** Warp from the tempo in the name, doubled or halved to sit nearest the set tempo (a 70 bpm break
 *  plays as 140 rather than crawling), and loop the whole bars inside it so every loop stays on
 *  the bar. A loop with no tempo is taken as the whole number of bars nearest the set tempo. */
function beatsFor(seconds: number, named?: number): { beats: number; loopBeats: number; bpm: number } {
  if (!named) {
    const bars = Math.max(1, Math.round((seconds * tempo) / 240));
    return { beats: bars * 4, loopBeats: bars * 4, bpm: (bars * 4 * 60) / seconds };
  }
  let bpm = named;
  while (bpm < tempo / Math.SQRT2) bpm *= 2;
  while (bpm > tempo * Math.SQRT2) bpm /= 2;
  const beats = (seconds * bpm) / 60;
  // Files often carry a few ms of tail past the last bar; a quarter beat either way is the same bar.
  const bars = Math.abs(beats / 4 - Math.round(beats / 4)) * 4 < 0.25 ? Math.round(beats / 4) : Math.floor(beats / 4);
  return { beats, loopBeats: Math.max(1, bars) * 4, bpm };
}

async function load(source: string): Promise<Loop> {
  const title = basename(source, extname(source));
  const file = join(outDir, "Samples", "Imported", `${title}.wav`);
  await $`ffmpeg -nostdin -v error -y -i ${source} -map 0:a:0 -c:a pcm_s16le -ar 44100 ${file}`;
  const seconds = Number((await $`ffprobe -v quiet -show_entries format=duration -of csv=p=0 ${file}`.text()).trim());
  const named = Number(title.match(/(\d+(?:\.\d+)?)\s*bpm/i)?.[1]) || undefined;
  return { title, file, seconds, frames: Math.round(seconds * 44100), ...beatsFor(seconds, named) };
}

function clipXml(l: Loop, colour: number, warpMode: number): string {
  const dir = join(outDir, "Samples", "Imported").split("/").filter(Boolean);
  const absDir = (outDir.startsWith("/") ? dir : [...process.cwd().split("/").filter(Boolean), ...dir])
    .map((d, i) => `<RelativePathElement Id="${i}" Dir="${esc(d)}" />`).join("");
  return `<AudioClip Id="0" Time="0">
<LomId Value="0" /><LomIdView Value="0" />
<CurrentStart Value="0" /><CurrentEnd Value="${l.loopBeats}" />
<Loop><LoopStart Value="0" /><LoopEnd Value="${l.loopBeats}" /><StartRelative Value="0" /><LoopOn Value="true" /><OutMarker Value="${l.loopBeats}" /><HiddenLoopStart Value="0" /><HiddenLoopEnd Value="${l.loopBeats}" /></Loop>
<Name Value="${esc(l.title)}" /><Annotation Value="" /><ColorIndex Value="${colour}" />
<LaunchMode Value="0" /><LaunchQuantisation Value="0" />
<TimeSignature><TimeSignatures><RemoteableTimeSignature Id="0"><Numerator Value="4" /><Denominator Value="4" /><Time Value="0" /></RemoteableTimeSignature></TimeSignatures></TimeSignature>
<Envelopes><Envelopes /></Envelopes>
<ScrollerTimePreserver><LeftTime Value="0" /><RightTime Value="${l.loopBeats}" /></ScrollerTimePreserver>
<TimeSelection><AnchorTime Value="0" /><OtherTime Value="0" /></TimeSelection>
<Legato Value="false" /><Ram Value="false" /><GrooveSettings><GrooveId Value="-1" /></GrooveSettings><Disabled Value="false" />
<VelocityAmount Value="0" /><FollowTime Value="4" /><FollowActionA Value="0" /><FollowActionB Value="0" /><FollowChanceA Value="1" /><FollowChanceB Value="0" />
<Grid><FixedNumerator Value="1" /><FixedDenominator Value="16" /><GridIntervalPixel Value="20" /><Ntoles Value="2" /><SnapToGrid Value="true" /><Fixed Value="false" /></Grid>
<FreezeStart Value="0" /><FreezeEnd Value="0" /><IsWarped Value="true" />
<SampleRef><FileRef>
<HasRelativePath Value="true" /><RelativePathType Value="1" />
<RelativePath><RelativePathElement Id="0" Dir="Samples" /><RelativePathElement Id="1" Dir="Imported" /></RelativePath>
<Name Value="${esc(basename(l.file))}" /><Type Value="2" /><Data />
<RefersToFolder Value="false" />
<SearchHint><PathHint>${absDir}</PathHint><FileSize Value="${Bun.file(l.file).size}" /><Crc Value="0" /><MaxCrcSize Value="16384" /><HasExtendedInfo Value="false" /></SearchHint>
<LivePackName Value="" /><LivePackId Value="" />
</FileRef><LastModDate Value="${Math.floor(Date.now() / 1000)}" /><SourceContext /><SampleUsageHint Value="0" />
<DefaultDuration Value="${l.frames}" /><DefaultSampleRate Value="44100" /></SampleRef>
<Onsets><UserOnsets /><HasUserOnsets Value="false" /></Onsets>
<WarpMode Value="${warpMode}" /><GranularityTones Value="30" /><GranularityTexture Value="65" /><FluctuationTexture Value="25" />
<TransientResolution Value="6" /><TransientLoopMode Value="2" /><TransientEnvelope Value="100" />
<ComplexProFormants Value="100" /><ComplexProEnvelope Value="128" /><Sync Value="true" /><HiQ Value="true" /><Fade Value="true" />
<Fades><FadeInLength Value="0" /><FadeOutLength Value="0" /><ClipFadesAreInitialized Value="true" /><CrossfadeInState Value="0" /><FadeInCurveSkew Value="0" /><FadeInCurveSlope Value="0" /><FadeOutCurveSkew Value="0" /><FadeOutCurveSlope Value="0" /><IsDefaultFadeIn Value="true" /><IsDefaultFadeOut Value="true" /></Fades>
<PitchCoarse Value="0" /><PitchFine Value="0" /><SampleVolume Value="1" /><MarkerDensity Value="2" /><AutoWarpTolerance Value="4" />
<WarpMarkers><WarpMarker Id="0" SecTime="0" BeatTime="0" /><WarpMarker Id="1" SecTime="${l.seconds}" BeatTime="${l.beats}" /></WarpMarkers>
<SavedWarpMarkersForStretched /><MarkersGenerated Value="false" /><IsSongTempoMaster Value="false" />
</AudioClip>`;
}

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

// ---- load the loops ---------------------------------------------------------------
await $`rm -rf ${join(outDir, "Samples", "Imported")}`;
await $`mkdir -p ${starter ? outDir : join(outDir, "Samples", "Imported")}`;
const columns: Loop[][] = [];
for (const slot of SLOTS) {
  const sources: string[] = [];
  if (slot.kind === "midi") { columns.push([]); continue; }
  for (const folder of slot.folders) {
    for (const f of (await readdir(join(LOOPS, folder))).sort()) {
      if (/\.(wav|aif|aiff)$/i.test(f)) sources.push(join(LOOPS, folder, f));
    }
  }
  const loops: Loop[] = [];
  for (const s of sources) loops.push(await load(s));
  columns.push(loops);
}
const rows = Math.max(...SLOTS.map((slot, i) => (slot.kind === "midi" ? slot.lines.length : columns[i]!.length)));

// ---- build the set ----------------------------------------------------------------
let set = new TextDecoder().decode(Bun.gunzipSync(await Bun.file(LIVE_DEFAULT).arrayBuffer()));
let nextId = Number(set.match(/<NextPointeeId Value="(\d+)"/)![1]);
const renumberTargets = (block: string) =>
  block.replace(/<([A-Za-z]*Target[A-Za-z0-9.]*) Id="\d+"/g, (_, tag) => `<${tag} Id="${nextId++}"`);

const tracksOpen = set.indexOf("<Tracks>") + "<Tracks>".length;
const tracksClose = set.indexOf("</Tracks>");
const audioTemplate = set.match(/\t*<AudioTrack Id="\d+">[\s\S]*?<\/AudioTrack>\n/)![0];
const midiTemplate = set.match(/\t*<MidiTrack Id="\d+">[\s\S]*?<\/MidiTrack>\n/)![0];

let trackXml = "";
for (const [i, slot] of SLOTS.entries()) {
  const loops = columns[i]!;
  // The first ClipSlotList is the session's; the second belongs to the freeze sequencer and
  // stays empty. Both need one entry per scene.
  let list = 0;
  const clipAt = (r: number) => slot.kind === "midi"
    ? (slot.lines[r] ? midiClipXml(slot.lines[r]!, slot.colour) : "")
    : (loops[r] ? clipXml(loops[r]!, slot.colour, slot.warpMode) : "");
  let block = (slot.kind === "midi" ? midiTemplate : audioTemplate)
    .replace(/<(AudioTrack|MidiTrack) Id="\d+">/, `<$1 Id="${100 + i}">`)
    .replace(/<EffectiveName Value="[^"]*" \/>\s*<UserName Value="[^"]*" \/>/,
      `<EffectiveName Value="${i + 1} ${slot.name}" />\n<UserName Value="${i + 1} ${slot.name}" />`)
    .replace(/<ColorIndex Value="\d+" \/>/, `<ColorIndex Value="${slot.colour}" />`)
    .replace(/<ClipSlotList>[\s\S]*?<\/ClipSlotList>/g, () => {
      const session = list++ === 0;
      return `<ClipSlotList>${Array.from({ length: rows }, (_, r) => emptySlot(r, session ? clipAt(r) : "")).join("")}</ClipSlotList>`;
    });
  if (slot.kind === "midi" && slot.keyed) block = block.replace("<Devices />", `<Devices>${await keyDevices()}</Devices>`);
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

const alsPath = join(outDir, starter ? "Harmony Starter.als" : "Harmony Loops.als");
await Bun.write(alsPath, Bun.gzipSync(new TextEncoder().encode(set)));
for (const [i, slot] of SLOTS.entries()) {
  if (slot.kind === "midi") {
    const where = slot.keyed ? ` in ${key} minor (Pitch ${keyShift >= 0 ? "+" : ""}${keyShift})` : "";
    console.log(`Slot ${i + 1} ${slot.name}: ${slot.lines.length} MIDI loops${where}`);
    for (const l of slot.lines) console.log(`  ${l.name}: ${l.beats / 4} bars, ${l.notes.length} notes`);
    continue;
  }
  console.log(`Slot ${i + 1} ${slot.name}: ${columns[i]!.length} loops`);
  for (const l of columns[i]!) console.log(`  ${l.title}: ${l.loopBeats / 4} bars, warped from ${l.bpm.toFixed(1)} BPM`);
}
console.log(`wrote ${alsPath}: ${rows} rows at ${tempo} BPM`);
