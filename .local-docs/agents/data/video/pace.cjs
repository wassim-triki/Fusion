// Slows a recorded slice down without filming. Run: node pace.cjs <slice>   then: node make.cjs <slice> --timing
// The cursor travels at a calmer speed (drawn, so it stays smooth), typing and the short holds after a click last longer.
// What the page itself moves (a scroll, a panel sliding in) keeps its speed: stretching it would stutter.
// EXTRA: seconds to read what a click or the typing after it brought, added just before the cursor leaves. REAL: its holds are
// as long as Fusion really took, or were filmed at their final length (perf-3), so they stay.
// It always starts from take-before-pace.json, so it can be run again with other numbers. Rests are set in edit.json.
const fs = require("fs"), path = require("path"), CURSOR = 1.35, HOLD = 1.6;
const EXTRA = {
  "1-launch": { "the search": 0.6, "Nizar Hammami": 1, "Add to FY2027": 0.8, "Write your own": 1, "Rym Bouslama": 1.2 }, "2-team-goal": { "Write the team's goal": 1.2 },
  "5-behind": { "the note": 1.2 }, "6-ask-ines": { "Ask for feedback": 0.8, "Ines Mejri": 0.6, "the question": 1.5 }, "8-one-on-one": { "Add a task": 1 } }, REAL = ["7-ask-fusion", "9-her-review", "10-his-review", "11-fair", "12-results", "13-insights", "14-reports", "15-her-year"];
// CUT: a stretch left out between two rests, one hard cut: [the last one shown, the first one shown after]. Empty it to have the whole count back.
const CUT = { "12-results": ["batch 3", "batch 23"] };
const root = path.resolve(__dirname, "../../.work/video", process.argv[2]), scenes = JSON.parse(fs.readFileSync(path.join(root, "scenes.json")));
for (const name of scenes) {
  const file = path.join(root, "scenes", name, "take.json"), kept = path.join(root, "scenes", name, "take-before-pace.json"); let t = JSON.parse(fs.readFileSync(file));
  if (t.paced) t = JSON.parse(fs.readFileSync(kept)); else fs.writeFileSync(kept, JSON.stringify(t));
  if (t.marks.some(m => m.move)) continue; // a full-screen card
  if (CUT[name]) { const [a, b] = CUT[name].map(n => t.marks.find(m => m.rest === n)), from = a.frame, to = b.from; t.seq.splice(from, to - from); t.marks = t.marks.filter(m => m.frame <= from || (m.from ?? m.frame) >= to); for (const m of t.marks) { if (m.frame > from) m.frame -= to - from; if (m.from >= to) m.from -= to - from; } }
  const s = t.seq, out = [], at = [0]; let due = 0;
  const same = (a, b) => a.x === b.x && a.y === b.y, wait = new Map();
  for (const [on, sec] of Object.entries(EXTRA[name] ?? {})) { const c = t.marks.find(m => m.name === "click" && m.on === on); if (!c) throw new Error(name + ": no click on " + on); let e = c.frame + 1; while (e < s.length && same(s[e], s[e - 1])) e++; wait.set(e, sec); }
  for (let i = 0; i < s.length;) {
    let j = i + 1; const moving = j < s.length && !same(s[i], s[j]);
    if (moving) { while (j < s.length && !same(s[j - 1], s[j])) j++; } else { while (j < s.length && same(s[j], s[i]) && s[j].img === s[i].img) j++; if (j < s.length && same(s[j], s[i]) === false && j - i > 1) j--; }
    const n = j - i, k = moving ? CURSOR : n > 1 && !REAL.includes(name) ? HOLD : 1; due += n * k; const len = Math.max(1, Math.round(due) - out.length), first = out.length;
    for (let q = 0; q < len; q++) { const p = i + (q * n) / len, a = s[Math.floor(p)], b = s[Math.min(Math.floor(p) + 1, s.length - 1)], f = p - Math.floor(p); out.push(moving ? { ...a, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f } : { ...a }); }
    for (let q = 1; q <= n; q++) at[i + q] = first + Math.round((q * len) / n);
    i = j;
    const w = [...wait.keys()].find(e => e <= i); if (w !== undefined) { const f = Math.round(wait.get(w) * t.fps); wait.delete(w); out.push(...Array.from({ length: f }, () => ({ ...out.at(-1) }))); due += f; at[i] = out.length; }
  }
  for (const m of t.marks) { m.frame = at[m.frame]; if (m.from !== undefined) m.from = at[m.from]; }
  fs.writeFileSync(file, JSON.stringify({ ...t, seq: out, paced: true })); console.log(name.padEnd(14), (s.length / t.fps).toFixed(1), "->", (out.length / t.fps).toFixed(1));
}
