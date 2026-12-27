// The Core HR film's touch-ups, made on the takes without filming: node touch-ups.cjs   (then make.cjs core-1 --timing, core-2 --timing)
// It starts from take-before-touch-ups.json, so it can run again. After filming one of these scenes again, delete that file in the scene
// and check the places below. New pictures sit beside the filmed ones, named touched-….jpg.
const fs = require("fs"), path = require("path"), root = "C:/Code/EY/Fusion/Frontend/node_modules/", sharp = require(root + "sharp"), WORK = path.join(__dirname, "../../.work/video");
const near = (a, b) => { let e = 0; for (let i = 0; i < a.length; i++) e += Math.abs(a[i] - b[i]); return e / a.length; };

const ONLY = process.argv[2]; // one scene: node touch-ups.cjs core-1/scenes/10-his
async function scene(at, work) {
  if (ONLY && at !== ONLY) return;
  const dir = path.join(WORK, at), file = path.join(dir, "take.json"), kept = path.join(dir, "take-before-touch-ups.json"); if (!fs.existsSync(kept)) fs.copyFileSync(file, kept);
  const take = JSON.parse(fs.readFileSync(kept)), pic = img => path.join(dir, "frames", img);
  const part = (img, [left, top, width, height]) => sharp(pic(img)).extract({ left, top, width, height }).greyscale().raw().toBuffer();
  // Paints a box with the page's own colour, read at (x, y).
  const cover = async (img, [left, top, width, height], x, y) => {
    const out = "touched-" + img, c = [...await sharp(pic(img)).extract({ left: x, top: y, width: 1, height: 1 }).removeAlpha().raw().toBuffer()];
    await sharp(pic(img)).composite([{ input: { create: { width, height, channels: 3, background: { r: c[0], g: c[1], b: c[2] } } }, left, top }]).jpeg({ quality: 97, chromaSubsampling: "4:4:4" }).toFile(pic(out)); return out;
  };
  const each = async f => { const done = new Map(); let n = 0; for (const q of take.seq) { if (!done.has(q.img)) done.set(q.img, await f(q.img)); if (done.get(q.img)) { q.img = done.get(q.img); n++; } } return n; };
  const said = await work({ take, pic, part, cover, each }); fs.writeFileSync(file, JSON.stringify(take)); console.log(at, said);
}
const noMouse = take => { for (const q of take.seq) q.x = q.y = -500; };

(async () => {
  for (const at of ["core-1/scenes/8-karim", "core-2/scenes/3-nadia"]) await scene(at, async ({ take }) => { noMouse(take); return "no mouse"; });
  await scene("core-2/scenes/1-later", async ({ take, pic }) => { // between two dark pages: a dark card, with words that fit the date on the pages
    const words = "Once people have joined", img = "touched-card.jpg", font = fs.readFileSync(root + ".pnpm/@fontsource-variable+lora@5.3.0/node_modules/@fontsource-variable/lora/files/lora-latin-wght-normal.woff2").toString("base64");
    const b = await require(root + "playwright").chromium.launch({ args: ["--disable-lcd-text"] }), p = await b.newPage({ viewport: { width: take.vw, height: take.vh }, deviceScaleFactor: 2 });
    await p.setContent(`<style>@font-face{font-family:L;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:400 700}body{margin:0;height:100vh;display:grid;place-items:center;background:#1A1A21;font:64px L;color:#F2F2F6}p{margin:0}</style><p>${words}</p>`);
    await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: pic(img), type: "jpeg", quality: 95 }); await b.close();
    noMouse(take); for (const q of take.seq) q.img = img; for (const m of take.marks) for (const k of ["saw", "move", "rest"]) if (m[k] === "Three weeks later") m[k] = words; return words;
  });
  await scene("core-1/scenes/7-invite", async ({ take, pic, part, each }) => { // until the page changes, the sidebar's list stays where the AI settings left it
    const dir = path.join(WORK, "core-1/scenes/6-settings"), last = JSON.parse(fs.readFileSync(path.join(dir, "take.json"))).seq.at(-1).img, box = { left: 0, top: 110, width: 510, height: 1330 }, list = await sharp(path.join(dir, "frames", last)).extract(box).toBuffer();
    const end = take.marks.find(m => m.name === "fade").frame, early = new Set(take.seq.slice(0, end).map(q => q.img));
    // Her Home was filmed a day after the second half: its date comes from the take of 25 December, the same page at the same place.
    const day = { left: 870, top: 248, width: 290, height: 48 }, before = path.join(WORK, "kept-core-hr-2/core-1/scenes/7-invite"), date = await sharp(path.join(before, "frames", JSON.parse(fs.readFileSync(path.join(before, "take.json"))).seq.at(-1).img)).extract(day).toBuffer();
    const spot = Object.values(day), said = await part(take.seq.at(-1).img, spot); let dated = 0;
    const n = await each(async img => { const out = "touched-" + img; if (!early.has(img)) { if (near(await part(img, spot), said) > 0.5) return null; dated++; await sharp(pic(img)).composite([{ input: date, left: day.left, top: day.top }]).jpeg({ quality: 97, chromaSubsampling: "4:4:4" }).toFile(pic(out)); return out; } await sharp(pic(img)).composite([{ input: list, left: box.left, top: box.top }]).jpeg({ quality: 97, chromaSubsampling: "4:4:4" }).toFile(pic(out)); return out; }); return `${n} frames, ${dated} pictures of her Home dated`;
  });
  await scene("core-1/scenes/9-joins", async ({ take, part, cover, each }) => {
    const box = [1066, 1050, 940, 130], is = await part(take.seq[50].img, box); return await each(async img => near(await part(img, box), is) < 0.5 ? cover(img, box, 1070, 1030) : null) + " frames";
  });
  await scene("core-1/scenes/10-his", async ({ take, pic, each }) => { // after Save, the empty "A few words about you" line comes back for a moment before his sentence: those pictures go
    const from = take.seq.findIndex(q => q.img === "d32c44d002010d1d.jpg"); let n = 0; while (take.seq[from + n].img === take.seq[from].img) n++;
    take.seq.splice(from, n); for (const m of take.marks) for (const k of ["frame", "from"]) if (m[k] >= from + n) m[k] -= n; else if (m[k] > from) m[k] = from;
    // The day in "Updated contact details" also comes from the take of 25 December. It rides the last scroll: it's looked for in each picture, also half below the edge.
    const w = 160, h = 44, left = 2080, H = 1728, old = path.join(WORK, "kept-core-hr-2/core-1/scenes/10-his"), grey = (img, top, height) => sharp(pic(img)).extract({ left, top, width: w, height }).greyscale().raw().toBuffer();
    const date = await sharp(path.join(old, "frames", JSON.parse(fs.readFileSync(path.join(old, "take.json"))).seq.at(-1).img)).extract({ left, top: 1673, width: w, height: h }).toBuffer(), is = await grey(take.seq.at(-1).img, 1500, h);
    const late = new Set(take.seq.slice(take.marks.find(m => m.on === "Save skills").frame + 30).map(q => q.img)), found = [];
    const dated = await each(async img => { if (!late.has(img)) return null; const col = await grey(img, 0, H); let best = { e: 99 };
      for (let y = 0; y <= H - 16; y++) { const rows = Math.min(h, H - y), e = near(is.subarray(0, rows * w), col.subarray(y * w, (y + rows) * w)); if (e < best.e) best = { e, y, rows }; }
      if (best.e > 3) { if (best.e < 9) console.log("  not sure:", img, best); return null; } const { y, rows } = best, out = "touched-" + img; found.push(y + ":" + best.e.toFixed(1));
      await sharp(pic(img)).composite([{ input: await sharp(date).extract({ left: 0, top: 0, width: w, height: rows }).toBuffer(), left, top: y }]).jpeg({ quality: 97, chromaSubsampling: "4:4:4" }).toFile(pic(out)); return out; });
    console.log("  his date at", found.join(" ")); return `${n} frames cut, ${dated} frames dated`;
  });
})().catch(e => { console.error(e); process.exit(1); });
