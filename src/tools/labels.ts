// Print a label sheet for a Live set: every clip with the label to write on a card's tape.
// Usage: bun run src/tools/labels.ts <set.als> [out.html]
//
// A label is the board slot's letter plus the row number from 1, so "A5" is slot 1, row 5: the
// same label the Harmony control surface shows. Tracks named with a leading slot number ("5 Acid",
// "5 Keys") share their slot's column; a set without numbered names gets one column per track.
// The sheet is read from the saved set itself, so it matches whatever is in it now.
import { basename, dirname, join } from "node:path";

const [alsPath, outArg] = process.argv.slice(2);
if (!alsPath) throw new Error("usage: labels.ts <set.als> [out.html]");
const out = outArg ?? join(dirname(alsPath), `${basename(alsPath, ".als")} labels.html`);

const xml = new TextDecoder().decode(Bun.gunzipSync(await Bun.file(alsPath).arrayBuffer()));
const tracksXml = xml.slice(xml.indexOf("<Tracks>"), xml.indexOf("</Tracks>"));
const unescape = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

interface Column { letter: string; name: string; clips: (string | null)[]; tracks: number; rows: number }
const tracks: { slot: number | null; name: string; clips: (string | null)[] }[] = [];
for (const m of tracksXml.matchAll(/<(MidiTrack|AudioTrack) Id="\d+">([\s\S]*?)<\/\1>/g)) {
  const body = m[2]!;
  const name = unescape(body.match(/<UserName Value="([^"]*)"/)?.[1] || body.match(/<EffectiveName Value="([^"]*)"/)?.[1] || "");
  // The first ClipSlotList is the session's (the second is the freeze sequencer's).
  const list = body.match(/<ClipSlotList>([\s\S]*?)<\/ClipSlotList>/)?.[1] ?? "";
  const clips = [...list.matchAll(/<ClipSlot Id="\d+">([\s\S]*?)<\/ClipSlot>\s*<HasStop/g)].map((c) => {
    const clip = c[1]!.match(/<(?:MidiClip|AudioClip) [^>]*>[\s\S]*?<Name Value="([^"]*)"/);
    return clip ? unescape(clip[1]!) : null;
  });
  const lead = name.split(" ", 1)[0]!;
  tracks.push({ slot: /^\d+$/.test(lead) ? Number(lead) : null, name, clips });
}
// Group tracks into their slots' columns, keeping the order they appear in.
const columns: Column[] = [];
for (const [i, t] of tracks.entries()) {
  const slot = t.slot ?? i + 1;
  const letter = String.fromCharCode(64 + slot);
  let col = columns.find((c) => c.letter === letter);
  if (!col) columns.push((col = { letter, name: t.name, clips: [], tracks: 0, rows: 0 }));
  else col.name += ` + ${t.name.replace(/^\d+ /, "")}`;
  col.tracks++;
  col.rows = Math.max(col.rows, t.clips.length);
  t.clips.forEach((clip, r) => {
    if (clip) col!.clips[r] = col!.clips[r] ?? (t.slot && tracks.filter((x) => x.slot === t.slot).length > 1 ? `${clip} · ${t.name.replace(/^\d+ /, "")}` : clip);
  });
}
const rows = Math.max(0, ...columns.map((c) => c.rows));

const cell = (col: Column, r: number) => {
  const clip = col.clips[r] ?? null;
  // A one-track slot can map every row, filled or not; a slot spread over tracks maps its clips.
  if (clip) return `<td><b>${col.letter}${r + 1}</b><span>${esc(clip)}</span></td>`;
  return col.tracks === 1 && r < col.rows ? `<td><b>${col.letter}${r + 1}</b><span>empty</span></td>` : `<td class="empty"></td>`;
};
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(basename(alsPath, ".als"))} labels</title>
<style>
  :root { --ink: #111; --line: #bbb; --muted: #666; --bg: #fff; }
  body { margin: 16px; font: 13px/1.3 -apple-system, "Helvetica Neue", Arial, sans-serif; color: var(--ink); background: var(--bg); }
  h1 { font-size: 18px; margin: 0 0 4px; }
  p { margin: 0 0 12px; color: var(--muted); }
  table { border-collapse: collapse; width: 100%; table-layout: fixed; }
  th { text-align: left; padding: 6px; border-bottom: 2px solid var(--ink); font-size: 14px; }
  td { border: 1px solid var(--line); padding: 5px 6px; vertical-align: top; overflow: hidden; }
  td b { display: block; font-size: 20px; letter-spacing: 0.5px; }
  td span { display: block; font-size: 11px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  td.empty { background: repeating-linear-gradient(45deg, transparent 0 6px, #f2f2f2 6px 7px); }
  @media print { body { margin: 8mm; } @page { size: landscape; } }
</style></head><body>
<h1>${esc(basename(alsPath, ".als"))}: card labels</h1>
<p>Write the label on a strip of tape on the card. Then press <b>m</b> in the bridge, click that clip in Live and drop the card. Letter = track, number = row.</p>
<table>
<thead><tr>${columns.map((c) => `<th>${c.letter} · ${esc(c.name)}</th>`).join("")}</tr></thead>
<tbody>
${Array.from({ length: rows }, (_, r) => `<tr>${columns.map((c) => cell(c, r)).join("")}</tr>`).join("\n")}
</tbody></table>
</body></html>
`;
await Bun.write(out, html);
console.log(`wrote ${out}: ${columns.length} slots, ${columns.reduce((n, c) => n + c.clips.filter(Boolean).length, 0)} clips`);
