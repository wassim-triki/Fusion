// The long version of a part: whole screen, no camera, slow cursor and typing, a real rest after every new page and result.
// Made from the takes, which it only reads. No filming. Writes .work/video/long/<slice>/.
// Run: node long.cjs slice-5 [--low]
// To shorten or lengthen later: long/<slice>/pace.json, { "scene/name of the rest": seconds }, then the same command. rests.txt lists them all.
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const sharp = require("C:/Code/EY/Fusion/Frontend/node_modules/sharp");
const args = process.argv.slice(2), LOW = args.includes("--low"), [slice] = args.filter(a => !a.startsWith("--"));
const WORK = path.resolve(__dirname, "../../.work/video"), from = path.join(WORK, slice, "scenes"), dir = path.join(WORK, "long", slice);
const PAGE = 3, RESULT = 3, SMALL = 0.8, READ = 4, BEFORE = 0.45, END = 1.2, CURSOR = 1.7, TYPING = 2.2; // seconds, then how much slower
const paceFile = path.join(dir, "pace.json"), pace = fs.existsSync(paceFile) ? JSON.parse(fs.readFileSync(paceFile)) : {};
const HOLDS = { "slice-7/4-release": { take: "take-before.json", real: true }, "slice-7/7-her-year": { real: true }, "slice-5/4-time": { real: true }, "slice-3/5-in": { take: "take-as-filmed.json", real: true } };
// Between scenes: `link` is the real link or button on the last page that opens the next one: the cursor goes there and presses (drawn, not filmed).
// `who` puts a name card, made like the time cards, before a scene where another person is at the screen.
const LINKS = { "slice-3/6-invite": ["Next: Roles", 767, 607], "slice-5/2-approve": ["People", 90, 327], "slice-5/3-people": ["Organization", 90, 365], "slice-5/4-time": ["Open profile", 1183, 269], "slice-6/7-ask-fusion": ["1:1s", 90, 551], "slice-7/3-fair": ["Year", 90, 475], "slice-7/4-release": ["See the results", 766, 629] };
const KARIM = "Karim, manager", NADIA = "Nadia, HR", YASMINE = "Yasmine, employee";
const WHO = { "slice-4/4-invitation": KARIM, "slice-5/2-approve": NADIA, "slice-6/2-team-goal": KARIM, "slice-6/4-approve": KARIM, "slice-6/7-ask-fusion": KARIM, "slice-7/2-his-review": KARIM, "slice-7/3-fair": NADIA, "slice-7/7-her-year": YASMINE };
async function card(text, home) {
  const like = path.join(WORK, "slice-5/scenes/0-card"), t = JSON.parse(fs.readFileSync(path.join(like, "take.json"))), img = "who-" + text.replace(/\W+/g, "-") + ".jpg"; // a new text is a new picture, so only its card is drawn again
  const { data } = await sharp(path.join(like, "frames", t.seq[0].img)).extract({ left: 10, top: 10, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true });
  const root = "C:/Code/EY/Fusion/Frontend/node_modules/", font = fs.readFileSync(root + ".pnpm/@fontsource-variable+lora@5.3.0/node_modules/@fontsource-variable/lora/files/lora-latin-wght-normal.woff2").toString("base64");
  const b = await require(root + "playwright").chromium.launch({ args: ["--disable-lcd-text"] }), p = await b.newPage({ viewport: { width: t.vw, height: t.vh }, deviceScaleFactor: 2 });
  await p.setContent(`<style>@font-face{font-family:L;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:400 700}body{margin:0;height:100vh;display:grid;place-items:center;background:rgb(${[...data]});font:64px L;color:#26262e}</style><p>${text}</p>`); await p.evaluate(() => document.fonts.ready);
  fs.mkdirSync(path.join(home, "frames"), { recursive: true }); await p.screenshot({ path: path.join(home, "frames", img), type: "jpeg", quality: 95 }); await b.close();
  fs.writeFileSync(path.join(home, "take.json"), JSON.stringify({ ...t, seq: t.seq.map(f => ({ ...f, img })), marks: t.marks.map(m => m.name === "0-card" ? { ...m, name: path.basename(home) } : m), spare: [] }));
}
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);

(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const list = [], names = JSON.parse(fs.readFileSync(path.join(WORK, slice, "scenes.json"))), rests = []; let end = null;
  for (const name of names) {
    const who = WHO[slice + "/" + name]; if (who) { const c = name + "-who"; await card(who, path.join(dir, "scenes", c)); list.push(c); end = null; } list.push(name);
    const o = HOLDS[`${slice}/${name}`] ?? {}, t = JSON.parse(fs.readFileSync(path.join(from, name, o.take ?? "take.json"))), home = path.join(dir, "scenes", name), F = t.fps;
    fs.mkdirSync(home, { recursive: true }); if (!fs.existsSync(path.join(home, "frames"))) fs.symlinkSync(path.join(from, name, "frames"), path.join(home, "frames"), "junction");
    if (/card|logo/.test(name)) { fs.writeFileSync(path.join(home, "take.json"), JSON.stringify(t)); end = null; continue; } // the full-screen titles stay as they are
    const s = [...t.seq, ...(t.spare ?? [])], n = s.length, thumb = new Map();
    for (const f of s) if (!thumb.has(f.img)) thumb.set(f.img, await sharp(path.join(from, name, "frames", f.img)).resize(192, 108, { fit: "fill" }).greyscale().raw().toBuffer());
    const diff = (a, b) => { if (a === b) return 0; const x = thumb.get(a), y = thumb.get(b); let c = 0; for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 12) c++; return c / x.length; };
    const moves = i => i + 1 < n && Math.hypot(s[i + 1].x - s[i].x, s[i + 1].y - s[i].y) > 0.02;
    const acts = t.marks.filter(m => m.name === "click" || m.name === "fade").sort((a, b) => a.frame - b.frame), jump = i => acts.some(m => m.name === "fade" && Math.abs(i + 1 - m.frame) < 2);
    // How much slower each picture plays.
    const w = s.map((f, i) => { if (moves(i) && !jump(i)) return CURSOR; if (o.real) return 1; for (let k = Math.max(1, i - 6); k <= Math.min(n - 1, i + 6); k++) { const d = s[k].img === s[k - 1].img ? 0 : diff(s[k].img, s[k - 1].img); if (d > 0 && d < 0.012 && !moves(k) && !moves(k - 1)) return TYPING; } return 1; });
    // Where the page rests: the first quiet moment after each new page or click, and at everything that has to be read.
    const add = new Map(), put = (i, sec, label) => { const had = add.get(i); if (!had || had.sec < sec) add.set(i, { sec, label: label ?? had?.label }); };
    const quiet = (a, b) => { for (let i = a; i < b; i++) { let k = i; while (k < n && k < i + 9 && s[k].img === s[i].img && !(k > i && moves(k - 1))) k++; if (k >= Math.min(i + 9, b)) return k - 1; } return null; };
    const stops = [{ name: "fade", frame: 0, open: true }, ...acts.filter(m => m.frame > 3)];
    stops.forEach((m, j) => {
      const b = stops[j + 1]?.frame ?? n, page = m.name === "fade", a = page ? m.frame : m.frame + 5, q = quiet(a, b); if (m.name === "click") put(m.frame - 1, BEFORE, "before " + m.on);
      if (q === null) return; const big = page || diff(s[Math.max(0, m.frame - 1)].img, s[q].img) > 0.03;
      put(q, big ? (page ? PAGE : RESULT) : SMALL, page ? "new page: " + (t.marks.find(x => x.saw && x.frame >= m.frame && x.frame < b)?.saw ?? name) : "after " + m.on);
    });
    for (const m of t.marks) if (m.proof || (m.rest && !m.move && m.sec >= 0.9)) { const i = Math.max(m.from, m.frame - 1); if (s[i].img === s[Math.max(0, i - 4)].img) put(i, Math.max(0.3, (m.proof ? READ : 2) - (m.frame - m.from) / F), m.proof ?? m.rest); }
    const link = LINKS[slice + "/" + name]; put(n - 1, link ? 0.4 : END, "end");
    // The new take.
    const seq = [], at = new Array(n + 1); let start = end;
    for (let i = 0; i < n; i++) {
      at[i] = seq.length;
      for (let k = 0, c = Math.max(1, Math.round((i + 1) * 1e4 ? w[i] + (at.rest ?? 0) : 1)); k < c; k++) { const f = k / c, g = moves(i) && !jump(i) ? s[i + 1] : s[i]; seq.push({ ...s[i], x: s[i].x + (g.x - s[i].x) * f, y: s[i].y + (g.y - s[i].y) * f }); if (k === c - 1) at.rest = w[i] + (at.rest ?? 0) - c; }
      if (i === 0 || jump(i - 1)) start = i ? s[i - 1] : end; // the cursor travels to its new place instead of jumping
      const h = add.get(i); if (h) { const key = `${name}/${h.label}`, sec = pace[key] ?? h.sec, a0 = seq.length; for (let k = Math.round(sec * F); k > 0; k--) seq.push({ ...s[i] }); rests.push([slice, name, h.label, sec, a0 / F]);
        if (start && h.label?.startsWith("new page")) { const from0 = at[(stops.filter(q => q.frame <= i).at(-1)).frame] ?? 0, len = Math.min(seq.length - from0, Math.round(0.9 * F)), p = start; for (let k = 0; k < len; k++) { const e = ease((k + 1) / len), f = seq[from0 + k]; f.x = p.x + (f.x - p.x) * e; f.y = p.y + (f.y - p.y) * e; } start = null; } }
    }
    if (link) { const p = seq.at(-1), [on, x, y] = link, k = Math.round(1.1 * F); for (let i = 1; i <= k; i++) { const e = ease(i / k), b = Math.sin(Math.PI * e) * 24; seq.push({ ...p, x: p.x + (x - p.x) * e + b, y: p.y + (y - p.y) * e, c: i > k * 0.9 ? "hand" : "arrow" }); } const l = seq.at(-1); for (let i = 0; i < 0.45 * F; i++) seq.push({ ...l }); t.marks.push({ name: "click", on, x, y, drawn: seq.length }); for (let i = 0; i < 0.4 * F; i++) seq.push({ ...l }); }
    at[n] = seq.length; end = seq.at(-1);
    const marks = t.marks.filter(m => m.name !== "cam").map(m => ({ ...m, frame: m.drawn ?? at[Math.min(n, m.frame)], ...(m.from === undefined ? {} : { from: at[m.from] }), ...(m.name === "fade" ? { sec: 0.5 } : {}) }));
    marks.splice(1, 0, { name: "cam", frame: 0, sec: 0.01, w: t.vw, ox: 0, oy: 0 });
    // Every scene fades in from the one before; a part's very first one has nothing to fade from.
    if (list[0] === name) { for (let i = marks.length; i--;) if (marks[i].name === "fade" && marks[i].frame === 0) marks.splice(i, 1); }
    else if (!marks.some(m => m.name === "fade" && m.frame === 0)) marks.splice(1, 0, { name: "fade", frame: 0, sec: 0.5 });
    fs.writeFileSync(path.join(home, "take.json"), JSON.stringify({ ...t, seq, marks, spare: [] })); console.log(`${name}: ${(t.seq.length / F).toFixed(1)}s -> ${(seq.length / F).toFixed(1)}s`);
  }
  fs.writeFileSync(path.join(dir, "rests.txt"), rests.map(r => `${r[4].toFixed(1).padStart(6)}s in the scene  ${r[3].toFixed(1)}s  "${r[1]}/${r[2]}"`).join("\n") + "\n");
  fs.writeFileSync(path.join(dir, "scenes.json"), JSON.stringify(list));
  if (args.includes("--no-video")) return;
  const draw = () => spawnSync(process.execPath, [path.join(__dirname, "render.cjs"), dir, path.join(dir, slice + "-long" + (LOW ? "-low" : "") + ".mp4"), ...(LOW ? ["low"] : [])], { stdio: "inherit" }).status;
  const total = list.reduce((a, s) => a + JSON.parse(fs.readFileSync(path.join(dir, "scenes", s, "take.json"))).seq.length, 0);
  if (draw()) process.exit(1);
  // Every picture must be in the file.
  const film = path.join(dir, slice + "-long" + (LOW ? "-low" : "") + ".mp4"), r = spawnSync("C:/Program Files/Softdeluxe/Free Download Manager/ffmpeg.exe", ["-v", "error", "-stats", "-i", film, "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1e8 }).stderr, got = +(r.match(/frame=\s*(\d+)/g)?.at(-1).match(/\d+/)[0] ?? 0), errors = /error|invalid/i.test(r);
  console.log(`pictures: ${got} of ${total}${errors ? ", with errors" : ""}`); process.exit(got === total && !errors ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
