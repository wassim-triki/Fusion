// Cuts the first part of the Core HR film from takes already filmed: node cut-core-1.cjs, then node make.cjs core-1-cut --timing.
// NEW: the evening film's takes (touch-ups included). OLD: the film before it, whose questions follow each other by themselves.
const fs = require("fs"), path = require("path"), sharp = require("C:/Code/EY/Fusion/Frontend/node_modules/sharp");
const WORK = path.join(__dirname, "../../.work/video"), NEW = path.join(WORK, "kept-core-hr-2/core-1/scenes"), OLD = path.join(WORK, "kept-core-hr-1/core-1/scenes"), OUT = path.join(WORK, "core-1-cut");
const load = (home, name) => ({ dir: path.join(home, name), ...JSON.parse(fs.readFileSync(path.join(home, name, "take.json"))) });
const soft = t => t * t * t * (t * (t * 6 - 15) + 10);

class Cut {
  constructor(first) { this.base = first; this.seq = []; this.marks = []; }
  // Pictures a to b of a take. rate: 1.5 is half as fast again. pic: one picture for all of them. marks: which named moments come along.
  add(take, a, b, { rate = 1, pic, marks = () => true } = {}) {
    const at = this.seq.length, n = Math.round((b - a) / rate), to = f => at + Math.min(n, Math.max(0, Math.round((f - a) / rate)));
    for (let i = 0; i < n; i++) { const q = take.seq[Math.min(b - 1, Math.floor(a + i * rate))]; this.seq.push({ ...q, img: pic === undefined ? q.img : take.seq[pic].img, dir: take.dir }); }
    for (const m of take.marks) { if (m.frame < a || m.frame > b || (m.frame === b && !m.rest) || (m.rest && m.frame === a) || !marks(m)) continue; this.marks.push({ ...m, frame: to(m.frame), ...(m.from === undefined ? {} : { from: to(m.from) }) }); }
    return at;
  }
  // The cursor goes in one line from where it is at picture a to (x, y) at picture b.
  glide(a, b, x, y, c) { const p = this.seq[a]; const { x: x0, y: y0 } = p; for (let i = a; i < b; i++) { const k = soft((i - a) / Math.max(1, b - 1 - a)); Object.assign(this.seq[i], { x: x0 + (x - x0) * k, y: y0 + (y - y0) * k }); if (c && k > 0.93) this.seq[i].c = c; } }
  save(name) {
    const dir = path.join(OUT, "scenes", name), frames = path.join(dir, "frames"); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(frames, { recursive: true });
    const seq = this.seq.map(({ dir: from, ...q }) => { const to = path.join(frames, q.img); if (!fs.existsSync(to)) fs.linkSync(path.join(from, "frames", q.img), to); return q; });
    const { dir: _, ...rest } = this.base; this.marks.forEach((m, i) => (m.i = i)); this.marks.sort((x, y) => x.frame - y.frame || x.i - y.i); for (const m of this.marks) delete m.i;
    fs.writeFileSync(path.join(dir, "take.json"), JSON.stringify({ ...rest, misses: [], seq, marks: this.marks })); console.log(name, (seq.length / 60).toFixed(1) + "s");
  }
}
const whole = name => { const t = load(NEW, name), c = new Cut(t); c.add(t, 0, t.seq.length); c.save(name); };

(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const made = path.join(OUT, "made"); fs.rmSync(made, { recursive: true, force: true }); fs.mkdirSync(path.join(made, "frames"), { recursive: true });
  const q = load(NEW, "2-questions"), o = load(OLD, "2-questions"), drop = load(NEW, "1-drop"), p = load(NEW, "3-problems"), r = load(NEW, "5-roles"), v = load(NEW, "7-invite"), h = load(NEW, "10-his");
  const plain = m => m.name !== "cam" && !/^\d/.test(m.name);

  { // The file opens without a question on top of it.
    const c = new Cut(drop); c.add(drop, 0, 264); const at = c.add(drop, 264, drop.seq.length); for (let i = at; i < c.seq.length; i++) c.seq[i] = { ...c.seq[i], img: q.seq[30].img, dir: q.dir }; c.save("1-drop");
  }
  { // Down the page and back, then the three questions, each opening by itself.
    const c = new Cut(q); c.add(q, 0, 2, { pic: 30 }); c.add(q, 40, 268, { marks: plain });
    const a = await sharp(path.join(q.dir, "frames", q.seq[267].img)).toBuffer(), b = path.join(o.dir, "frames", o.seq[0].img), last = c.seq.at(-1);
    for (let i = 1; i < 10; i++) { const img = `opening-${i}.jpg`; await sharp(a).composite([{ input: await sharp(b).ensureAlpha(soft(i / 10)).png().toBuffer() }]).jpeg({ quality: 97, chromaSubsampling: "4:4:4" }).toFile(path.join(made, "frames", img)); c.seq.push({ ...last, img, dir: made }); }
    const at = c.add(o, 0, 500, { marks: plain }), click = o.marks.find(m => m.name === "click"); for (let i = at; i < at + 42; i++) Object.assign(c.seq[i], { x: last.x, y: last.y, c: "arrow" });
    c.glide(at + 41, at + 84, click.x, click.y, "hand"); c.add(q, 1062, q.seq.length, { marks: plain }); c.save("2-questions");
  }
  { // Three problems, half as fast again; the one about the missing start date is left out.
    const c = new Cut(p), rate = 1.5; c.add(p, 0, 562, { rate }); const at = c.add(p, 836, 884, { rate, pic: 561, marks: plain }), chip = { x: 824, y: 743 };
    c.seq[at] = { ...c.seq[at - 1] }; const on = c.marks.find(m => m.on === "one job or two"); Object.assign(on, chip); c.glide(at, on.frame, chip.x, chip.y, "hand"); for (let i = on.frame; i < c.seq.length; i++) Object.assign(c.seq[i], chip, { c: "hand" });
    const jobs = c.add(p, 884, p.seq.length, { rate, marks: plain }), next = c.marks.find(m => m.on === "Make them one job"), move = next.frame - 36;
    for (let i = jobs; i < move; i++) Object.assign(c.seq[i], chip); c.glide(move, next.frame, next.x, next.y, "hand"); c.save("3-problems");
  }
  whole("4-in");
  { // One steady move over the roles, from Employees to HR.
    const c = new Cut(r); c.add(r, 0, 92); const at = c.seq.length, n = 108, x0 = c.seq[at - 1].x, y0 = c.seq[at - 1].y, x1 = r.seq[300].x;
    const lit = [[819, 158, 167], [1076, 246, 257]]; let from = 91, since = 0;
    for (let i = 0; i < n; i++) { const k = i / (n - 1), t = 0.35 * soft(k) + 0.65 * k, x = x0 + (x1 - x0) * t; if (lit.length && x >= lit[0][0]) { from = lit.shift(); since = i; }
      const s = Array.isArray(from) ? Math.min(from[2], from[0] && from[1] + i - since) : from; c.seq.push({ ...r.seq[s], x, y: y0, c: "hand", dir: r.dir }); }
    c.add(r, 300, r.seq.length); c.save("5-roles");
  }
  whole("6-settings");
  { // The three choices and back to everyone; nobody is searched or chosen, so the third choice stays empty.
    const c = new Cut(v); c.add(v, 0, 540); const a = c.seq.length, on = v.marks.find(m => m.on === "Everyone"); c.add(v, 0, 45, { pic: 539, marks: () => false }); for (let i = a; i < c.seq.length; i++) Object.assign(c.seq[i], { x: c.seq[a - 1].x, y: c.seq[a - 1].y, c: "arrow" });
    c.glide(a, c.seq.length, on.x, on.y, "hand"); const at = c.add(v, 982, v.seq.length); for (let i = at; v.seq[982 + i - at].img !== v.seq[986].img; i++) c.seq[i].img = v.seq[539].img;
    const file = img => path.join(v.dir, "frames", img), full = file(v.seq[281].img), S = (await sharp(full).metadata()).width / 1536, R = n => Math.round(n * S);
    const near = { left: R(917), top: R(240), width: R(246), height: R(120) }, tab = { left: R(1170), top: R(244), width: R(252), height: R(112) }, grey = b => b.greyscale().raw().toBuffer();
    const want = await grey(sharp(full).extract(near)), patch = await sharp(full).extract(tab).png().toBuffer(), done = new Map(); let n = 0, far = 0, dyLast = 0;
    const send = at + v.marks.find(m => m.name === "click" && /hold/.test(m.on)).frame - 982;
    for (let i = at; i < c.seq.length; i++) { const img = c.seq[i].img; if (img === v.seq[539].img) continue;
      if (!done.has(img)) { done.set(img, null); const m = R(60), strip = await grey(sharp(file(img)).extract({ ...near, top: near.top - m, height: near.height + m })); let best = [1e9, 0];
        for (let dy = 0; dy <= m; dy++) { let e = 0, k = 0; for (let y = 0; y < near.height; y += 3) for (let x = 0; x < near.width; x += 3) { e += Math.abs(strip[(y + m - dy) * near.width + x] - want[y * near.width + x]); k++; } if (e / k < best[0]) best = [e / k, dy]; }
        // The cursor passing over a choice greys it: the page has not moved since the last match.
        const passing = best[0] >= 1.5 && i < send; if (passing) { best[1] = dyLast; far++; } if (best[0] < 1.5) dyLast = best[1];
        if (best[0] < 1.5 || passing) { const out = "empty-" + img; await sharp(file(img)).composite([{ input: patch, left: tab.left, top: tab.top - best[1] }]).jpeg({ quality: 97, chromaSubsampling: "4:4:4" }).toFile(path.join(made, "frames", out)); done.set(img, out); n++; } }
      if (done.get(img)) c.seq[i] = { ...c.seq[i], img: done.get(img), dir: made }; }
    console.log("  third choice emptied in", n, "pictures,", far, "of them with the cursor over a choice"); c.save("7-invite");
  }
  whole("8-karim"); whole("9-joins");
  { // No scroll on his Home; the last scroll of his profile takes twice as long.
    const c = new Cut(h); c.add(h, 0, 1, { marks: m => !plain(m) }); c.add(h, 284, 1757, { marks: plain }); const a = c.add(h, 1757, 1826, { rate: 0.5, marks: () => false }); c.add(h, 1826, h.seq.length);
    const end = c.marks.find(m => m.rest === "his team, from his profile"); if (end) end.from = a + 138; c.save("10-his");
  }
  fs.writeFileSync(path.join(OUT, "scenes.json"), fs.readFileSync(path.join(NEW, "../scenes.json"))); fs.writeFileSync(path.join(OUT, "edit.json"), "{}\n");
})().catch(e => { console.error(e); process.exit(1); });
