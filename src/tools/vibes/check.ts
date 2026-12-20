// Check vibe files before they join the set: bun run src/tools/vibes/check.ts funk soul ...
// Every part has 12 rows, 1 or 2 bars each, with unique names; drums hit only pads their kit has;
// keyed lines stay in C minor, and chord samples only on the degrees that keep them in key; and no
// row is so thin that dropping its card sounds like nothing happened.
import { chordProblem, keyedProblem, MIN_BASS, MIN_DRUM, vibe, type VibeSpec } from "./palette";

let bad = 0;
for (const file of process.argv.slice(2)) {
  const mod = await import(`./${file}.ts`);
  for (const spec of Object.values(mod) as VibeSpec[]) {
    const problems: string[] = [];
    let v;
    try { v = vibe(spec); } catch (e) { problems.push(String(e)); }
    for (const [j, part] of (v?.parts ?? []).entries()) {
      const chords = j === 2;
      if (part.lines.length !== 12) problems.push(`${part.name}: ${part.lines.length} rows, not 12`);
      const names = part.lines.map((l) => l.name);
      if (new Set(names).size !== names.length) problems.push(`${part.name}: two rows share a name`);
      for (const line of part.lines) {
        if (line.beats !== 4 && line.beats !== 8) problems.push(`${line.name}: ${line.beats} beats, not 4 or 8`);
        if (!line.notes.length) problems.push(`${line.name}: no notes`);
        // 2026-12-18: "some cards simply don't work": rows with a hit or two a bar sound like nothing
        // happened. Drums need at least MIN_DRUM hits a bar (2 of them full), a bass MIN_BASS notes.
        const bars = line.beats / 4;
        const hits = line.notes.length / bars, loud = line.notes.filter((n) => n.velocity >= 100).length / bars;
        if (chords) { const c = chordProblem(part, line); if (c) problems.push(c); }
        else if (!part.keyed && (hits < MIN_DRUM || loud < 2)) problems.push(`${line.name}: too thin (${hits} hits a bar, ${loud} full)`);
        else if (part.keyed && hits < MIN_BASS) problems.push(`${line.name}: too thin (${hits} notes a bar)`);
        if (line.notes.some((n) => !Number.isInteger(n.pitch))) problems.push(`${line.name}: a voice its kit doesn't have`);
        const p = part.keyed ? keyedProblem(part, line) : null;
        if (p) problems.push(p);
      }
    }
    console.log(`${spec.name}: ${problems.length ? "\n  " + problems.join("\n  ") : "ok"}`);
    bad += problems.length;
  }
}
process.exit(bad ? 1 : 0);
