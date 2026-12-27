// Judges a finished video: node check.cjs <video.mp4> <sheet.jpg> [slice folder] [slice file]
// Makes one sheet of small stills. With the folder and the file it also holds the film against its choreography, writes
// verdict.txt and stills/ (full size, one per named moment), and ends with an error when something is wrong. In the slice
// file each scene may say: plan (its seconds) and still (the longest it may stand still, 2 s if it doesn't say).
const { spawn, spawnSync } = require("child_process"), fs = require("fs"), path = require("path"); const FFMPEG = "C:/Program Files/Softdeluxe/Free Download Manager/ffmpeg.exe";
const [video, sheet, dir, file] = process.argv.slice(2), stills = 28, W = 192, H = 108, S = W * H;

// facts: from render.cjs. frames: how many the video has. jumps, blank: frame numbers. Returns { wrong, look }.
function judge(facts, scenes, { frames, jumps, blank }) {
  const wrong = [], look = [], fps = facts.fps, s = f => (f / fps).toFixed(1) + "s", planned = scenes.filter(q => q.plan);
  if (Math.abs(frames - facts.frames) > 2) wrong.push(`the video has ${frames} frames, the take ${facts.frames}`);
  const order = facts.scenes.map(q => q.name).join(), wanted = scenes.map(q => q.name).join(); if (order !== wanted) wrong.push(`scenes in the film: ${order}; planned: ${wanted}`);
  if (planned.length === scenes.length) { const want = scenes.reduce((a, q) => a + q.plan, 0), is = facts.frames / fps; if (is < want * 0.75 || is > want * 1.25) wrong.push(`the film is ${is.toFixed(1)}s, planned ${want}s`); }
  for (const q of facts.scenes) {
    const p = scenes.find(x => x.name === q.name) ?? {}, is = (q.to - q.from) / fps;
    if (p.plan && (is < p.plan * 0.75 || is > p.plan * 1.25)) wrong.push(`${q.name} is ${is.toFixed(1)}s, planned ${p.plan}s`);
    if (p.plan && !q.saw.length) wrong.push(`${q.name} never proved what it shows`);
    for (const r of q.still) if ((r.to - r.from) / fps > (p.still ?? 2.02)) (p.plan ? wrong : look).push(`nothing moves for ${s(r.to - r.from)} at ${s(r.from)} (${q.name})`);
    for (const r of q.proofs ?? []) if (r.frames < fps * 0.97) wrong.push(`"${r.name}" is whole and clear of the cursor for only ${s(r.frames)} at ${s(r.from)} (${q.name})`);
    for (const r of q.both ?? []) (p.plan ? wrong : look).push(`the camera and the cursor travel together for ${s(r.to - r.from)} at ${s(r.from)} (${q.name})`);
    for (const e of q.misses) wrong.push(e);
    for (const e of q.problems) look.push(`page error in ${q.name}: ${e}`);
  }
  if (blank.length) wrong.push(`${blank.length} empty frames, the first at ${s(blank[0])}`);
  // A page that changes at a click, a soft change or a new scene is meant to; anywhere else someone should look.
  const quick = facts.scenes.flatMap(q => [q.from, ...q.quick]);
  for (const j of jumps) if (!quick.some(f => j >= f - 2 && j <= f + fps)) look.push(`a sudden change at ${s(j)}`);
  return { wrong, look };
}
module.exports = { judge };

if (require.main === module) (async () => {
  const p = spawn(FFMPEG, ["-loglevel", "error", "-i", video, "-vf", `scale=${W}:${H}:flags=area,format=gray`, "-f", "rawvideo", "-"], { stdio: ["ignore", "pipe", "inherit"] });
  let rest = Buffer.alloc(0), last = null, n = 0; const d = [], blank = [];
  for await (const c of p.stdout) { rest = Buffer.concat([rest, c]); while (rest.length >= S) {
    const f = Buffer.from(rest.subarray(0, S)); rest = rest.subarray(S); let sum = 0, sq = 0; for (let i = 0; i < S; i++) { sum += f[i]; sq += f[i] * f[i]; } if (sq / S - (sum / S) ** 2 < 4) blank.push(n); n++;
    if (last) { let s = 0; for (let i = 0; i < S; i++) s += Math.abs(f[i] - last[i]); d.push(s / S); } last = f; } }
  if (!n) throw new Error("the video can't be read");
  const jumps = d.map((v, i) => ({ i: i + 1, v, near: Math.max(...d.slice(Math.max(0, i - 3), i), ...d.slice(i + 1, i + 4), 0) })).filter(x => x.v > 0.8 && x.v > 3 * x.near);
  console.log("frames", n, "length", (n / 60).toFixed(1) + "s", "| sudden changes:", jumps.length ? jumps.map(j => (j.i / 60).toFixed(2) + "s (" + j.v.toFixed(1) + ")").join(", ") : "none");
  const every = Math.max(1, Math.floor(n / stills));
  spawnSync(FFMPEG, ["-y", "-loglevel", "error", "-i", video, "-vf", `select=not(mod(n\\,${every})),scale=640:-1,tile=4x${Math.ceil(stills / 4)}:padding=4`, "-frames:v", "1", "-q:v", "3", "-update", "1", sheet], { stdio: "inherit" });
  if (!dir || !file) return;

  const out = spawnSync(process.execPath, [path.join(__dirname, "render.cjs"), dir, "facts"], { encoding: "utf8", maxBuffer: 1e8 }); if (out.status) throw new Error("no facts: " + out.stderr);
  const facts = JSON.parse(out.stdout), { scenes } = require(path.resolve(file)), { wrong, look } = judge(facts, scenes, { frames: n, jumps: jumps.map(j => j.i), blank });
  // The end of every named moment, where it has settled; a scene without one gives its middle.
  const want = facts.scenes.flatMap(q => (q.rests.length ? q.rests.map(r => ({ f: r.to - 2, name: `${q.name} ${r.name}` })) : [{ f: Math.round((q.from + q.to) / 2), name: q.name }])).sort((a, b) => a.f - b.f).filter((q, i, all) => !i || q.f !== all[i - 1].f);
  const home = path.join(dir, "stills"); fs.rmSync(home, { recursive: true, force: true }); fs.mkdirSync(home);
  spawnSync(FFMPEG, ["-loglevel", "error", "-i", video, "-vf", `select=${want.map(q => `eq(n\\,${q.f})`).join("+")}`, "-vsync", "0", "-q:v", "2", path.join(home, "%02d.jpg")], { stdio: "inherit" });
  const made = want.filter((q, i) => { const a = path.join(home, String(i + 1).padStart(2, "0") + ".jpg"); if (!fs.existsSync(a)) return false; fs.renameSync(a, path.join(home, `${String(i + 1).padStart(2, "0")} ${q.name.replace(/[^\p{L}\p{N} -]/gu, "")}.jpg`)); return true; }).length;
  if (made !== want.length) wrong.push(`only ${made} of ${want.length} stills could be taken`);
  const lines = [wrong.length ? "NOT RIGHT" : "RIGHT, as far as a script can tell", ...wrong.map(w => "  wrong: " + w), ...look.map(w => "  look at: " + w), "",
    ...facts.scenes.map(q => `${(q.from / 60).toFixed(1)}s ${q.name}: ${((q.to - q.from) / 60).toFixed(1)}s${scenes.find(x => x.name === q.name)?.plan ? ` (planned ${scenes.find(x => x.name === q.name).plan}s)` : ""}, seen on screen: ${q.saw.join(", ") || "-"}`)];
  fs.writeFileSync(path.join(dir, "verdict.txt"), lines.join("\n") + "\n"); console.log(lines.join("\n")); if (wrong.length) process.exitCode = 1;
})().catch(e => { console.error(e.message); process.exit(1); });
