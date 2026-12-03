// Build a Live 10 Set with one audio track per DropMix slot and one track per clip.
// Usage: bun run src/tools/make-set.ts <out-dir> <tempo> <file1> ... <file5>
//
// Starts from Live's own default set (so every element Live expects is present), clones its
// first audio track five times, drops one warped clip into scene 1 of each, and copies the
// audio next to the set under Samples/Imported so the set is self-contained.
import { $ } from "bun";
import { basename, extname, join } from "node:path";
import { alignKicks, kickGrid, type KickAlignment, type KickGrid } from "./kickgrid";

const LIVE_DEFAULT = "/Applications/Ableton Live 10 Standard.app/Contents/App-Resources/Versions/DefaultLiveSet.als";

const [outDir, tempoArg, ...files] = process.argv.slice(2);
if (!outDir || !tempoArg || files.length === 0) throw new Error("usage: make-set.ts <out-dir> <tempo> <files...>");
const tempo = Number(tempoArg);

const xml = Bun.gunzipSync(await Bun.file(LIVE_DEFAULT).arrayBuffer());
let set = new TextDecoder().decode(xml);

let nextId = Number(set.match(/<NextPointeeId Value="(\d+)"/)![1]);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---- the track template -------------------------------------------------------
const tracksOpen = set.indexOf("<Tracks>") + "<Tracks>".length;
const tracksClose = set.indexOf("</Tracks>");
const audioTemplate = set.match(/\t*<AudioTrack Id="\d+">[\s\S]*?<\/AudioTrack>\n/)![0];

/** Give every set-global pointee (automation / modulation / controller targets) a fresh id. */
const renumberTargets = (block: string) =>
  block.replace(/<([A-Za-z]*Target[A-Za-z0-9.]*) Id="\d+"/g, (_, tag) => `<${tag} Id="${nextId++}"`);

interface Track { title: string; file: string; seconds: number; size: number; grid: KickGrid; align?: KickAlignment }

/** Decode the source to a WAV in the project once; Live and the analyzer then read the exact same
 *  samples, so encoder priming (MP3 ≈25 ms, AAC ≈48 ms) can never put them out of step. */
async function probe(source: string): Promise<Track> {
  const out = await $`ffprobe -v quiet -show_entries format_tags=TBPM,title,artist -of json ${source}`.json();
  const tags = out.format.tags ?? {};
  const title = tags.artist && tags.title ? `${tags.artist} - ${tags.title}` : basename(source, extname(source));
  const file = join(outDir!, "Samples", "Imported", `${basename(source, extname(source))}.wav`);
  await $`ffmpeg -nostdin -v error -y -i ${source} -map 0:a:0 -c:a pcm_s16le -ar 44100 ${file}`;
  const seconds = Number((await $`ffprobe -v quiet -show_entries format=duration -of csv=p=0 ${file}`.text()).trim());
  const grid = await kickGrid(file, Number(tags.TBPM) || undefined);
  return { title, file, seconds, size: Bun.file(file).size, grid };
}

function clipXml(t: Track, sampleName: string, colorIndex: number): string {
  // Beat 0 is the first downbeat; the clip runs a whole number of beats from there.
  const { firstBeat, period } = t.grid;
  const beats = Math.floor((t.seconds - firstBeat) / period);
  return `<AudioClip Id="0" Time="0">
<LomId Value="0" /><LomIdView Value="0" />
<CurrentStart Value="0" /><CurrentEnd Value="${beats}" />
<Loop><LoopStart Value="0" /><LoopEnd Value="${beats}" /><StartRelative Value="0" /><LoopOn Value="false" /><OutMarker Value="${beats}" /><HiddenLoopStart Value="0" /><HiddenLoopEnd Value="${beats}" /></Loop>
<Name Value="${esc(t.title)}" /><Annotation Value="" /><ColorIndex Value="${colorIndex}" />
<LaunchMode Value="0" /><LaunchQuantisation Value="0" />
<TimeSignature><TimeSignatures><RemoteableTimeSignature Id="0"><Numerator Value="4" /><Denominator Value="4" /><Time Value="0" /></RemoteableTimeSignature></TimeSignatures></TimeSignature>
<Envelopes><Envelopes /></Envelopes>
<ScrollerTimePreserver><LeftTime Value="0" /><RightTime Value="${beats}" /></ScrollerTimePreserver>
<TimeSelection><AnchorTime Value="0" /><OtherTime Value="0" /></TimeSelection>
<Legato Value="false" /><Ram Value="false" /><GrooveSettings><GrooveId Value="-1" /></GrooveSettings><Disabled Value="false" />
<VelocityAmount Value="0" /><FollowTime Value="4" /><FollowActionA Value="0" /><FollowActionB Value="0" /><FollowChanceA Value="1" /><FollowChanceB Value="0" />
<Grid><FixedNumerator Value="1" /><FixedDenominator Value="16" /><GridIntervalPixel Value="20" /><Ntoles Value="2" /><SnapToGrid Value="true" /><Fixed Value="false" /></Grid>
<FreezeStart Value="0" /><FreezeEnd Value="0" /><IsWarped Value="true" />
<SampleRef><FileRef>
<HasRelativePath Value="true" /><RelativePathType Value="1" />
<RelativePath><RelativePathElement Id="0" Dir="Samples" /><RelativePathElement Id="1" Dir="Imported" /></RelativePath>
<Name Value="${esc(sampleName)}" /><Type Value="2" /><Data />
<RefersToFolder Value="false" />
<SearchHint><PathHint>${join(outDir!, "Samples", "Imported").split("/").filter(Boolean).map((d, i) => `<RelativePathElement Id="${i}" Dir="${esc(d)}" />`).join("")}</PathHint><FileSize Value="${t.size}" /><Crc Value="0" /><MaxCrcSize Value="16384" /><HasExtendedInfo Value="false" /></SearchHint>
<LivePackName Value="" /><LivePackId Value="" />
</FileRef><LastModDate Value="${Math.floor(Date.now() / 1000)}" /><SourceContext /><SampleUsageHint Value="0" />
<DefaultDuration Value="${Math.round(t.seconds * 44100)}" /><DefaultSampleRate Value="44100" /></SampleRef>
<Onsets><UserOnsets /><HasUserOnsets Value="false" /></Onsets>
<WarpMode Value="6" /><GranularityTones Value="30" /><GranularityTexture Value="65" /><FluctuationTexture Value="25" />
<TransientResolution Value="6" /><TransientLoopMode Value="2" /><TransientEnvelope Value="100" />
<ComplexProFormants Value="100" /><ComplexProEnvelope Value="128" /><Sync Value="true" /><HiQ Value="true" /><Fade Value="true" />
<Fades><FadeInLength Value="0" /><FadeOutLength Value="0" /><ClipFadesAreInitialized Value="true" /><CrossfadeInState Value="0" /><FadeInCurveSkew Value="0" /><FadeInCurveSlope Value="0" /><FadeOutCurveSkew Value="0" /><FadeOutCurveSlope Value="0" /><IsDefaultFadeIn Value="true" /><IsDefaultFadeOut Value="true" /></Fades>
<PitchCoarse Value="0" /><PitchFine Value="0" /><SampleVolume Value="1" /><MarkerDensity Value="2" /><AutoWarpTolerance Value="4" />
<WarpMarkers><WarpMarker Id="0" SecTime="${firstBeat}" BeatTime="0" /><WarpMarker Id="1" SecTime="${firstBeat + beats * period}" BeatTime="${beats}" /></WarpMarkers>
<SavedWarpMarkersForStretched /><MarkersGenerated Value="false" /><IsSongTempoMaster Value="false" />
</AudioClip>`;
}

// ---- build ----------------------------------------------------------------------
await $`mkdir -p ${join(outDir, "Samples", "Imported")}`;
// One at a time: each analysis decodes a whole track.
const tracks: Track[] = [];
for (const f of files) tracks.push(await probe(f));
// Phase-lock every kick in the set onto one reference kick (sub-millisecond, waveform level).
alignKicks(tracks.map((t) => t.grid)).forEach((a, i) => { tracks[i]!.align = a; });
const COLOURS = [1, 13, 5, 25, 17]; // one colour per slot

let trackXml = "";
for (const [i, t] of tracks.entries()) {
  const sampleName = basename(t.file);
  let block = renumberTargets(audioTemplate)
    .replace(/<AudioTrack Id="\d+">/, `<AudioTrack Id="${100 + i}">`)
    .replace(/<EffectiveName Value="[^"]*" \/>\s*<UserName Value="[^"]*" \/>/,
      `<EffectiveName Value="Slot ${i + 1}" />\n<UserName Value="Slot ${i + 1}" />`)
    .replace(/<ColorIndex Value="\d+" \/>/, `<ColorIndex Value="${COLOURS[i % COLOURS.length]}" />`);
  // First ClipSlotList is the main sequencer's; scene 1 gets the clip.
  block = block.replace(/(<ClipSlot Id="0">\s*<LomId Value="0" \/>\s*<ClipSlot>)\s*<Value \/>/,
    `$1<Value>${clipXml(t, sampleName, COLOURS[i % COLOURS.length]!)}</Value>`);
  trackXml += block;
  console.log(`Slot ${i + 1}: ${t.title} (${t.grid.bpm.toFixed(4)} BPM, first beat ${t.grid.firstBeat.toFixed(5)}s, kick jitter ${t.grid.jitter}ms, ${t.align!.method} lock ${t.align!.shiftMs >= 0 ? "+" : ""}${t.align!.shiftMs.toFixed(2)}ms)`);
}

// Replace the default set's MIDI and audio tracks with ours. Return tracks live in the same
// <Tracks> list and must survive: every track carries one send per return track.
const returns = set.slice(tracksOpen, tracksClose).match(/\t*<ReturnTrack Id="\d+">[\s\S]*?<\/ReturnTrack>\n/g) ?? [];
set = set.slice(0, tracksOpen) + "\n" + trackXml + returns.join("") + "\t\t" + set.slice(tracksClose);
set = set.replace(/(<Tempo>[\s\S]*?<Manual Value=")[\d.]+/, `$1${tempo}`);
// The master track's tempo automation envelope wins over <Manual>; its one event holds the template tempo.
const tempoTarget = set.match(/<Tempo>[\s\S]*?<AutomationTarget Id="(\d+)">/)![1];
set = set.replace(
  new RegExp(`(<PointeeId Value="${tempoTarget}" />[\\s\\S]*?<FloatEvent [^>]*Value=")[\\d.]+`),
  `$1${tempo}`,
);
set = set.replace(/<NextPointeeId Value="\d+"/, `<NextPointeeId Value="${nextId}"`);

const alsPath = join(outDir, "Harmony Acid.als");
await Bun.write(alsPath, Bun.gzipSync(new TextEncoder().encode(set)));
console.log(`wrote ${alsPath} at ${tempo} BPM`);
