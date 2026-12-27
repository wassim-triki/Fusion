// Turns a take into a 1920x1080 MP4: camera, cursor, click ripple, soft page changes.
// Joins the scenes in the slice folder's scenes.json, and draws only the pieces that changed since the last time (cache/).
// Run: node render.cjs <slice folder> <out.mp4> [low]   or   node render.cjs <slice folder> sheet <from> <to> <every> [name]  (a contact sheet)
//      node render.cjs <slice folder> facts   (what is where in the film, for check.cjs; draws nothing)
const sharp = require("C:/Code/EY/Fusion/Frontend/node_modules/sharp");
const { spawn } = require("child_process"), crypto = require("crypto"), fs = require("fs"), path = require("path"); sharp.concurrency(1); sharp.cache(false);
const FFMPEG = "C:/Program Files/Softdeluxe/Free Download Manager/ffmpeg.exe";
const [dir, to, ...rest] = process.argv.slice(2), out = to === "sheet" || to === "facts" ? to : path.resolve(to), LOW = rest.includes("low"), W = LOW ? 960 : 1920, H = LOW ? 540 : 1080, WORKERS = 5, P = LOW ? 1 : 2;
const takes = JSON.parse(fs.readFileSync(path.join(dir, "scenes.json"))).map(name => ({ name, ...JSON.parse(fs.readFileSync(path.join(dir, "scenes", name, "take.json"))) }));
const { fps, vw, vh } = takes[0], marks = [], seq = [];
for (const t of takes) {
  const at = seq.length; for (const m of t.marks) marks.push({ ...m, frame: m.frame + at, ...(m.from === undefined ? {} : { from: m.from + at }) });
  for (const f of t.seq) seq.push({ ...f, img: t.name + "/frames/" + f.img });
}
// edit.json beside the take: { "name of a rest or camera move": seconds }. A rest repeats or drops its last, unchanged pictures.
const EDIT = path.join(dir, "edit.json"), edit = fs.existsSync(EDIT) ? JSON.parse(fs.readFileSync(EDIT)) : {};
for (const key of Object.keys(edit)) {
  const m = marks.find(q => q.rest === key); if (!m) throw new Error("edit.json: nothing is called " + key);
  const end = m.frame, last = seq[end - 1]; let still = 0; while (end - 1 - still > m.from && seq[end - 2 - still].img === last.img) still++;
  const d = Math.max(-still, Math.round(edit[key] * fps) - (end - m.from));
  if (d > 0) seq.splice(end, 0, ...Array.from({ length: d }, () => ({ ...last }))); else seq.splice(end + d, -d);
  for (const q of marks) { if (q !== m && marks.indexOf(q) > marks.indexOf(m)) q.frame += d; if (q.from !== undefined && q !== m && q.from >= end) q.from += d; }
  m.frame += d; const c = marks.find(q => q.move === key); if (c) c.sec = (m.frame - m.from) / fps;
}
const PW = vw * P, PH = vh * P, S = W / vw;
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (t * 6 - 15) + 10); };

// The camera, frame by frame. A move that starts before the last one ended keeps its speed, so it bends instead of stopping.
const track = (() => {
  const cams = marks.filter(m => m.name === "cam"), res = []; let p = [0, 0, vw], v = [0, 0, 0], a = [0, 0, 0], mv = null, c = 0;
  for (let i = 0; i < seq.length; i++) {
    while (cams[c] && cams[c].frame <= i) { const m = cams[c++]; if (m.sec <= 0.02) { p = [m.ox, m.oy, m.w]; v = [0, 0, 0]; a = [0, 0, 0]; mv = null; continue; } mv = { f0: i, T: Math.round(m.sec * fps), p, v, a, q: [m.ox, m.oy, m.w] }; }
    if (mv) {
      const T = mv.T, t = Math.min(i - mv.f0, T); const np = [], nv = [], na = [];
      for (let k = 0; k < 3; k++) {
        const x0 = mv.p[k], v0 = mv.v[k], a0 = mv.a[k], d = mv.q[k] - x0;
        const c3 = (20 * d - 12 * v0 * T - 3 * a0 * T * T) / (2 * T ** 3), c4 = (-30 * d + 16 * v0 * T + 3 * a0 * T * T) / (2 * T ** 4), c5 = (12 * d - 6 * v0 * T - a0 * T * T) / (2 * T ** 5);
        np[k] = x0 + v0 * t + a0 * t * t / 2 + c3 * t ** 3 + c4 * t ** 4 + c5 * t ** 5;
        nv[k] = v0 + a0 * t + 3 * c3 * t * t + 4 * c4 * t ** 3 + 5 * c5 * t ** 4;
        na[k] = a0 + 6 * c3 * t + 12 * c4 * t * t + 20 * c5 * t ** 3;
      }
      p = np; v = nv; a = na; if (t >= T) { p = mv.q; v = [0, 0, 0]; a = [0, 0, 0]; mv = null; }
    }
    const w = Math.min(vw, p[2]), h = w * vh / vw;
    res.push({ z: vw / w, ox: Math.max(0, Math.min(vw - w, p[0])), oy: Math.max(0, Math.min(vh - h, p[1])) });
  }
  return res;
})();

const sh = `<filter id="s" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1" stdDeviation="1" flood-opacity=".45"/></filter>`;
const TEXT = "M12 7c2 0 3.300.4 4 1.400C16.700 7.400 18 7 20 7M12 25c2 0 3.300-.4 4-1.400.7 1 2 1.400 4 1.400M16 8.400v15.200";
const CUR = {
  arrow: [`<path filter="url(#s)" d="M8 5v19.2l4.6-4.4 2.9 6.9 3.4-1.4-2.9-6.8h6.3z" fill="#111" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>`, 8, 5],
  hand: [`<path filter="url(#s)" d="M12.5 5.2c1.2 0 2.1.9 2.1 2.1v6.3c.3-.8 1-1.3 1.900-1.300 1 0 1.800.6 2 1.500.4-.5 1-.8 1.700-.8 1.100 0 2 .8 2.100 1.900.3-.2.700-.300 1.100-.300 1.200 0 2.100.9 2.100 2.100v4.300c0 3.600-2.600 6.200-6.200 6.200h-1.800c-2.300 0-4.200-1-5.500-2.900l-4.300-6.200c-.7-1-.5-2.300.4-3 .9-.7 2.200-.5 2.900.4l-.6-.7V7.300c0-1.200.9-2.100 2.100-2.100z" fill="#fff" stroke="#111" stroke-width="1.400" stroke-linejoin="round"/>`, 12.5, 5.5],
  text: [`<path filter="url(#s)" d="${TEXT}" fill="none" stroke="#111" stroke-width="3.600" stroke-linecap="round"/><path d="${TEXT}" fill="none" stroke="#fff" stroke-width="1.500" stroke-linecap="round"/>`, 16, 16],
};
const clicks = marks.filter(m => m.name === "click");
function overlay(i, { z, ox, oy }) {
  const f = seq[i], k = 1.45 * (W / 1920) * (1 + (z - 1) * 0.5), [d, hx, hy] = CUR[f.c], q = z * S, x = (f.x - ox) * q, y = (f.y - oy) * q;
  let s = ""; for (const c of clicks) { const t = (i - c.frame) / (0.4 * fps); if (t >= 0 && t < 1) s += `<circle cx="${(c.x - ox) * q}" cy="${(c.y - oy) * q}" r="${8 + 24 * (1 - (1 - t) ** 3)}" fill="none" stroke="#fff" stroke-width="2.5" opacity="${0.45 * (1 - t)}"/>`; }
  const L = Math.floor(x) - 80, T = Math.floor(y) - 80, l = Math.max(0, L), t = Math.max(0, T), w = Math.min(W, L + 170) - l, h = Math.min(H, T + 170) - t;
  if (w < 1 || h < 1) return null;
  return { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${l} ${t} ${w} ${h}"><defs>${sh}</defs>${s}<g transform="translate(${x} ${y}) scale(${k}) translate(${-hx} ${-hy})">${d}</g></svg>`), left: l, top: t };
}
const raws = new Map(), bases = new Map();
const keep = (map, key, max, make) => { if (!map.has(key)) { map.set(key, make()); if (map.size > max) map.delete(map.keys().next().value); } return map.get(key); };
const pixels = img => keep(raws, img, 3, () => sharp(path.join(dir, "scenes", img)).resize(PW, PH).removeAlpha().raw().toBuffer());
const base = (img, c) => keep(bases, `${img} ${c.z.toFixed(6)} ${c.ox.toFixed(4)} ${c.oy.toFixed(4)}`, 6, async () => {
  const src = { raw: { width: PW, height: PH, channels: 3 } }, { z, ox, oy } = c; let p = sharp(await pixels(img), src);
  if (z > 1.0001) {
    const sx = Math.floor(ox * P), sy = Math.floor(oy * P), w = Math.min(PW - sx, Math.ceil(PW / z) + 4), h = Math.min(PH - sy, Math.ceil(PH / z) + 4);
    const cut = await p.extract({ left: sx, top: sy, width: w, height: h }).raw().toBuffer();
    // The leftover part of a pixel goes into the move, so the camera glides instead of stepping.
    const big = await sharp(cut, { raw: { width: w, height: h, channels: 3 } }).affine([z, 0, 0, z], { interpolator: "bicubic", odx: -(ox * P - sx) * z, ody: -(oy * P - sy) * z, background: "#1a1a21" }).raw().toBuffer({ resolveWithObject: true });
    p = sharp(big.data, { raw: { width: big.info.width, height: big.info.height, channels: 3 } }).extract({ left: 0, top: 0, width: Math.min(PW, big.info.width), height: Math.min(PH, big.info.height) });
  }
  return p.resize(W, H, { kernel: "lanczos3", fit: "fill" }).raw().toBuffer();
});
// A fade at the opening of a scene starts from the last picture of the scene before.
for (const m of marks) if (m.name === "fade") { const at = marks.find(q => q.frame > 0 && m.frame >= q.frame && m.frame - q.frame < 3 && takes.some(t => t.name === q.name)); if (at) m.frame = at.frame;
  // The new page can already be up one picture before its fade was marked: the fade starts there.
  else if (m.frame > 1 && seq[m.frame - 1].img === seq[m.frame]?.img && seq[m.frame - 2].img !== seq[m.frame].img) m.frame--; }
const fades = marks.filter(m => m.name === "fade").map(m => ({ frame: m.frame, len: Math.round(m.sec * fps) }));
// A camera that jumps while the page fades: the old page keeps the old camera.
const before = (d, c) => marks.some(m => m.name === "cam" && m.sec < 0.05 && Math.abs(m.frame - d.frame) < 3) ? track[Math.max(0, Math.min(d.frame, ...marks.filter(m => m.name === "cam" && m.sec < 0.05 && Math.abs(m.frame - d.frame) < 3).map(m => m.frame)) - 1)] : c;
async function render(i) {
  const c = track[i]; let data = await base(seq[i].img, c);
  const f = fades.find(m => i >= m.frame && i < m.frame + m.len);
  if (f) { const k = ease((i - f.frame + 1) / (f.len + 1)), a = await base(seq[f.frame - 1].img, before(f, c)), b = data; data = Buffer.alloc(b.length); for (let j = 0; j < b.length; j++) data[j] = a[j] + (b[j] - a[j]) * k; }
  const o = overlay(i, c), p = sharp(data, { raw: { width: W, height: H, channels: 3 } }); return o ? p.composite([o]).removeAlpha() : p;
}
// Everything a frame shows, as text: equal text, equal frame.
const shows = i => { const f = seq[i], c = track[i], n = v => v.toFixed(4), d = fades.find(m => i >= m.frame && i < m.frame + m.len);
  return [f.img.split("/").pop(), n(f.x), n(f.y), f.c, n(c.z), n(c.ox), n(c.oy), d ? `${seq[d.frame - 1].img.split("/").pop()} ${i - d.frame} ${d.len} ${Object.values(before(d, c)).map(v => typeof v === "number" ? v.toFixed(4) : "").join(" ")}` : "", ...clicks.filter(q => i >= q.frame && i < q.frame + 0.4 * fps).map(q => `${i - q.frame} ${n(q.x)} ${n(q.y)}`)].join(); };
let drawn = {}; const draw = i => { const key = shows(i); if (drawn.key !== key) drawn = { key, data: render(i).then(s => s.raw().toBuffer()) }; return drawn.data; };
module.exports = { track, seq, marks };
(async () => {
  if (out === "sheet") {
    const [from, to, every, name = "sheet"] = rest, list = []; for (let i = +from; i <= Math.min(+to, seq.length - 1); i += +every) list.push(i);
    const cols = Math.min(4, list.length), cw = cols > 2 ? 640 : 960, ch = cw * 9 / 16, parts = [];
    for (const [j, i] of list.entries()) parts.push({ input: await sharp(await (await render(i)).raw().toBuffer(), { raw: { width: W, height: H, channels: 3 } }).resize(cw, ch).composite([{ input: Buffer.from(`<svg width="80" height="22"><rect width="80" height="22" fill="#000"/><text x="4" y="16" font-size="15" fill="#ff0">${i}</text></svg>`), left: 0, top: 0 }]).png().toBuffer(), left: (j % cols) * cw, top: Math.floor(j / cols) * ch });
    await sharp({ create: { width: cols * cw, height: Math.ceil(list.length / cols) * ch, channels: 3, background: "#000" } }).composite(parts).jpeg({ quality: 88 }).toFile(path.join(dir, name + ".jpg")); return;
  }
  if (out === "facts") {
    const names = takes.map(t => t.name), starts = marks.filter(m => names.includes(m.name)), keys = seq.map((_, i) => shows(i));
    console.log(JSON.stringify({ fps, frames: seq.length, scenes: starts.map((m, k) => {
      const from = m.frame, to = starts[k + 1]?.frame ?? seq.length, here = q => q.frame > from && q.frame <= to, still = [];
      for (let i = from, a = from; i < to; i++) if (i + 1 === to || keys[i + 1] !== keys[i]) { if (i + 1 - a > fps) still.push({ from: a, to: i + 1 }); a = i + 1; }
      const proofs = marks.filter(q => q.proof && here(q)).map(q => { let best = 0, run = 0; const [l, t, r, b] = q.box;
        for (let i = q.from; i < q.frame; i++) { const c = track[i], f = seq[i], whole = l >= c.ox - 1 && t >= c.oy - 1 && r <= c.ox + vw / c.z + 1 && b <= c.oy + vh / c.z + 1, under = f.x > l - 14 && f.x < r + 4 && f.y > t - 22 && f.y < b + 4; run = whole && !under ? run + 1 : 0; best = Math.max(best, run); }
        return { name: q.proof, frames: best, from: q.from }; });
      const both = []; for (let i = from + 1, a = i; i <= to; i++) { const c = track[i], d = track[i - 1], f = seq[i], g = seq[i - 1]; if (i < to && Math.abs(c.ox - d.ox) + Math.abs(c.oy - d.oy) + Math.abs(c.z - d.z) * 500 > 1 && Math.hypot(f.x - g.x, f.y - g.y) > 1) continue; if (i - a > fps * 0.3) both.push({ from: a, to: i }); a = i + 1; }
      return { name: m.name, from, to, still, proofs, both, rests: marks.filter(q => q.rest && here(q)).map(q => ({ name: q.rest, from: q.from, to: q.frame })), saw: marks.filter(q => q.saw && q.frame >= from && q.frame <= to).map(q => q.saw),
        quick: marks.filter(q => (q.name === "click" || q.name === "fade") && q.frame >= from && q.frame < to).map(q => q.frame), misses: takes[k].misses ?? [], problems: takes[k].problems ?? [] };
    }) })); return;
  }
  const run = args => new Promise((ok, no) => spawn(FFMPEG, ["-y", "-hide_banner", "-loglevel", "warning", ...args], { stdio: "inherit", cwd: path.dirname(out) }).on("close", c => c ? no(new Error("ffmpeg " + c)) : ok()));
  if (rest[0] !== "part") { // pieces cut at the named moments, each drawn once and kept, then joined without encoding again
    const t0 = Date.now(), cache = path.join(dir, "cache"), code = fs.readFileSync(__filename), pieces = []; fs.mkdirSync(cache, { recursive: true });
    const cuts = [0]; for (const m of [...marks].sort((x, y) => x.frame - y.frame)) if ((m.rest || m.name === "click") && m.frame - cuts.at(-1) >= 2 * fps && seq.length - m.frame > fps) cuts.push(m.frame);
    cuts.forEach((a, k) => { const b = cuts[k + 1] ?? seq.length, h = crypto.createHash("md5").update(code).update(String(LOW)); for (let i = a; i < b; i++) h.update(shows(i)); pieces.push({ a, b, file: path.join(cache, (LOW ? "low-" : "full-") + h.digest("hex").slice(0, 16) + ".mp4") }); });
    const todo = pieces.filter((p, k) => !fs.existsSync(p.file) && pieces.findIndex(q => q.file === p.file) === k) /* two stretches that look the same share one file: draw it once */.sort((x, y) => (y.b - y.a) - (x.b - x.a)), count = todo.length;
    // Windows can hold a file that was just written for a moment.
    const settle = async (a, b) => { for (let i = 0; ; i++) try { return fs.renameSync(a, b); } catch (e) { if (i > 40) throw e; await new Promise(r => setTimeout(r, 250)); } };
    const worker = async () => { for (let p; (p = todo.shift());) await new Promise((ok, no) => spawn(process.execPath, [__filename, dir, p.file + ".new.mp4", "part", p.a, p.b, ...(LOW ? ["low"] : [])], { stdio: "inherit" }).on("close", c => c ? no(new Error("a piece failed")) : settle(p.file + ".new.mp4", p.file).then(ok, no))); };
    await Promise.all(Array.from({ length: WORKERS }, worker));
    const list = out + ".parts.txt"; fs.writeFileSync(list, pieces.map(p => `file '${path.relative(path.dirname(out), p.file).replaceAll("\\", "/")}'`).join("\n"));
    await run(["-f", "concat", "-safe", "0", "-i", path.basename(list), "-c", "copy", "-movflags", "+faststart", out]); fs.unlinkSync(list);
    for (const f of fs.readdirSync(cache)) if (f.startsWith(LOW ? "low-" : "full-") && !pieces.some(p => path.basename(p.file) === f)) fs.unlinkSync(path.join(cache, f));
    console.log(`${out}: ${(seq.length / fps).toFixed(1)}s, ${count} of ${pieces.length} pieces drawn in ${((Date.now() - t0) / 1000).toFixed(0)}s, ${(fs.statSync(out).size / 1e6).toFixed(1)}MB`); return;
  }
  const ff = spawn(FFMPEG, ["-y", "-hide_banner", "-loglevel", "warning", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${H}`, "-r", fps, "-i", "-",
    "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=nv12", "-c:v", "h264_mf", "-rate_control", "quality", "-quality", "68", "-g", fps * 2, "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
  const q = [], to = +rest[2]; let next = +rest[1];
  while (next < to || q.length) { while (q.length < 3 && next < to) q.push(draw(next++)); if (!ff.stdin.write(await q.shift())) await new Promise(r => ff.stdin.once("drain", r)); }
  ff.stdin.end(); process.exitCode = await new Promise(r => ff.on("close", r));
})().catch(e => { console.error(e.message); process.exit(1); });
