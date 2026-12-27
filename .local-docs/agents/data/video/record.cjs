// Records a take: every video frame is a real double-size picture of the page, so it is sharp and never skips.
// The page's own animations are slowed to match the time a picture takes. Camera moves are only noted here;
// render.cjs applies them, and can change the length of any named rest or camera move without a new take (edit.json).
// A picture is only taken when the browser says the page drew something new (it sends a small copy each time it does);
// everything that isn't new repeats the last one. `everyPicture` is the old way: a picture for every frame, changed or not.
// The take judges itself: `see` and every click check what is really on screen, and an error, a page left loading or a
// server failure stops it at once, with stopped.jpg and stopped.txt. Used by make.cjs: one browser plays the scenes in order; each scene keeps its own take, so it can be recorded again alone.
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const FPS = 60, VW = 1536, VH = 864; // 30 pictures a second; the camera and cursor still move at 60
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);

// Signs in off camera.
async function signIn(page, email, base = "http://localhost:3000/") {
  await page.goto(base); await page.locator("input[type=email]").waitFor(); await sleep(4000);
  await page.locator("input[type=email]").fill(email); 
  if (!(await page.locator("input[type=password]").isVisible())) await page.getByRole("button", { name: "Continue", exact: true }).click(); // a company's own page asks for both at once
  await page.locator("input[type=password]").fill(process.env.FUSION_LOCAL_PASSWORD); await page.getByRole("button", { name: /^Sign in/ }).click();
  await page.waitForURL(u => !u.pathname.startsWith("/auth/"), { timeout: 60000 }); await page.locator("main h1").first().waitFor({ timeout: 60000 }); // the sign-in page has a title too
}

// What no take may show. Returns { error, loading }: the words of the first, whether a good part of the page is still loading.
const trouble = () => {
  const shown = e => { const b = e.getBoundingClientRect(); return b.width > 1 && b.height > 1 && b.bottom > 0 && b.right > 0 && b.top < innerHeight && b.left < innerWidth && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? Math.min(innerWidth, b.right) - Math.max(0, b.left) : 0; };
  let error = null;
  for (const e of document.querySelectorAll("[role=alert],[data-sonner-toast][data-type=error]")) if (!error && shown(e) && e.innerText?.trim()) error = e.innerText.trim();
  if (document.querySelector("nextjs-portal")?.shadowRoot?.querySelector("[data-nextjs-dialog],[role=dialog]")) error ??= "the development server's error window";
  error ??= /[^\n]*(didn.t load|went wrong|couldn.t (load|open)|Application error|Internal Server Error|could not be found|can.t be reached)[^\n]*/i.exec(document.body?.innerText ?? "")?.[0] ?? null;
  if (!document.body?.innerText?.trim()) error ??= "an empty page";
  const loading = [...document.querySelectorAll("[data-slot=skeleton],[aria-busy=true]")].some(e => shown(e) > innerWidth * 0.1);
  return { error: error?.replace(/\s+/g, " ").slice(0, 160) ?? null, loading };
};

// scenes: [{ name, start?, run, loading?, minutes? }]. `loading`: the scene shows something still loading on purpose. `start` brings the page to where the scene begins, off camera; only the first scene played needs it.
module.exports = async function record({ dir, mouse: start, shiftHours = 0, draft = false, scenes, company, theme = "dark", context = {}, everyPicture = false, gpu = false, speed = 1, begin = () => {}, finish = () => {} }) {
  // RATE: how slowly the page moves, so one picture's worth of real time (PACE) is one picture's worth of video.
  // It is measured again at the start of every scene, since a picture takes 0.1 to 0.3 s depending on the page and the laptop.
  const STEP = draft ? 6 : 2, FRAME = 1000 * STEP / FPS; let RATE = 0.08 * STEP * speed, PACE = FRAME / RATE, DIR, all = everyPicture;
  const browser = await chromium.launch({ args: ["--disable-lcd-text", "--force-device-scale-factor=2", ...(gpu ? ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] : [])] });
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, colorScheme: theme, locale: "en-US", ...context });
  await ctx.addInitScript(([shift, theme, slower]) => {
    // The brand step waits 520 ms for its slide to end before it measures: that wait is slowed like the slide.
    const wait = window.setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms === 520 ? ms * slower : ms, ...a);
    try { localStorage.setItem("theme", theme); } catch {}
    const s = new CSSStyleSheet(); s.replaceSync("*{caret-animation:manual!important}::-webkit-scrollbar{display:none}nextjs-portal{display:none!important}");
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, s];
    if (shift) { const D = Date; const S = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + shift); } static now() { return D.now() + shift; } }; window.Date = S; }
  }, [shiftHours * 3600e3, theme, 1 / RATE]);
  const page = await ctx.newPage(); page.setDefaultTimeout(30000);
  const cdp = await ctx.newCDPSession(page); await cdp.send("Animation.enable");
  // While a click swaps one site for another there is no page to picture for a moment: wait for it, up to 5 s, instead of losing the take.
  const photo = async () => { for (let i = 0; ; i++) { try { return await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95, optimizeForSpeed: true }); } catch (e) { if (i >= 50 || !/Not attached to an active page/.test(e.message)) throw e; await new Promise(ok => setTimeout(ok, 100)); } } };
  const slow = () => cdp.send("Animation.setPlaybackRate", { playbackRate: RATE }).catch(() => {});
  const problems = [], broken = []; page.on("pageerror", e => problems.push(e.message.slice(0, 200)));
  page.on("response", a => { const u = new URL(a.url()); if (a.status() >= 500 && u.pathname.startsWith("/api")) broken.push(`${a.status()} from ${u.pathname}`); });
  // The browser's word that something was drawn. A frame our own picture caused looks the same as the one before it.
  let dirty = true, heard = 0, small = "", taking = false, taken = 0;
  cdp.on("Page.screencastFrame", f => { cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); heard++; if (f.data !== small || !(taking || Date.now() - taken < 80)) dirty = true; small = f.data; });
  const listen = async () => { if (all) return; await cdp.send("Page.stopScreencast").catch(() => {}); await cdp.send("Page.startScreencast", { format: "jpeg", quality: 60, maxWidth: 640, maxHeight: 360, everyNthFrame: 1 }).catch(() => {}); dirty = true; };
  page.on("framenavigated", f => { slow(); if (f === page.mainFrame()) listen(); });

  let seq = [], marks = [], every = STEP, n = 0, last = null, mouse = { ...start }, shape = "arrow", ms = 0, shots = 0, quiet = 0, saved = 0, looks = 0, slowLoad = 0, now = null, aim = null;
  const mark = (name, extra) => { marks.push({ name, frame: seq.length, ...extra }); if (name !== "cam") console.log((seq.length / FPS).toFixed(2) + "s", name, extra?.on ?? ""); };
  const again = () => seq.push({ img: last.name, x: +mouse.x.toFixed(2), y: +mouse.y.toFixed(2), c: shape });
  // A picture can cost several times more once a popup blurs the page: when the last ones ran off the measured pace, the page is slowed (or freed) to match.
  let wall = 0, costs = [];
  async function keep(same) {
    const t = Date.now(), cost = t - wall; wall = t; if (same || cost > 4000) { if (cost > 4000) costs = []; return; }
    costs.push(cost); if (costs.length < 5) return; const mid = [...costs].sort((a, b) => a - b)[2]; costs = costs.slice(-4);
    if (mid < PACE * 1.35 && mid > PACE * 0.65) return;
    PACE = mid; RATE = r.rate = Math.min(0.6, FRAME / PACE * speed); costs = []; await slow(); await page.evaluate(n => window.__pace?.(n), RATE).catch(() => {});
    console.log(`  the page moves at ${RATE.toFixed(2)} from here: a picture takes ${Math.round(PACE)}ms`);
  }
  // One frame. null: between two pictures; false: something new; true: looked, nothing new. `force` takes the picture whatever the browser says.
  async function shoot(force) {
    if (last && seq.length % every) { again(); return null; }
    if (++looks % 15 === 0) await healthy(true);
    let doubt = false;
    if (last && !all && !force) {
      // The first quiet looks last as long as a picture would, so what is about to start isn't hurried past.
      for (const end = Date.now() + (quiet < 4 ? PACE : 14); !dirty && Date.now() < end;) await sleep(4);
      if (!dirty && ++quiet % 30) { saved++; wall = Date.now(); again(); return true; }
      doubt = !dirty; // every 30th quiet look is a real picture, to be sure nothing was missed
    }
    const t = Date.now(); dirty = false; taking = true;
    const r = await photo();
    taking = false; taken = Date.now();
    const buf = Buffer.from(r.data, "base64"); ms += Date.now() - t; shots++;
    const same = !!last && buf.equals(last.buf); quiet = same ? quiet + 1 : 0;
    if (!same) { n++; last = { buf, name: crypto.createHash("md5").update(buf).digest("hex").slice(0, 16) + ".jpg" }; fs.writeFileSync(path.join(DIR, last.name), buf); }
    if (doubt && !same) { await sleep(150); if (!dirty) { all = true; console.log("  MISSED a change the browser didn't announce, at " + (seq.length / FPS).toFixed(2) + "s: back to a picture for every frame"); problems.push("a change was missed: look at " + (now?.name ?? "") + " around " + (seq.length / FPS).toFixed(1) + "s"); } }
    await keep(same); again(); return same;
  }
  // After something that can't be taken back, stopping would only lose the take: what is wrong is noted and filming goes on.
  let final = false, misses = []; const committed = () => { final = true; };
  const miss = why => { if (!final) throw new Error(why); const m = `${why}, ${(seq.length / FPS).toFixed(1)}s into ${now.name}`; if (!misses.some(x => x.startsWith(why))) { misses.push(m); console.log("  WRONG, filming on: " + m); } };
  // Stops the take when the page shows an error, stays loading, or a call failed on the server.
  async function healthy(passing) {
    if (broken.length) miss("the server failed: " + broken[0]);
    let t = await page.evaluate(trouble).catch(() => null); if (!t) return; // between two pages
    if (t.error) return miss("the page shows an error: " + t.error);
    if (now?.loading || !t.loading) { slowLoad = 0; return; }
    if (passing) { if (++slowLoad > 3) miss("the page is still loading on camera"); return; }
    for (let i = 0; i < 15; i++) { await sleep(200); t = await page.evaluate(trouble).catch(() => null); if (t && !t.loading) return; }
    miss("the page is still loading");
  }
  // Why `loc` can't be seen, or null when it can.
  async function hidden(loc) {
    const e = loc.first(); if (!(await e.isVisible().catch(() => false))) return "it isn't on the page";
    const b = await e.boundingBox().catch(() => null); if (!b) return "it isn't on the page";
    const l = Math.max(0, b.x), t = Math.max(0, b.y), w = Math.min(VW, b.x + b.width) - l, h = Math.min(VH, b.y + b.height) - t; if (w <= 0 || h <= 0 || w * h < b.width * b.height * 0.3) return "it is outside the screen";
    const x = l + w / 2, y = t + h / 2;
    return await e.evaluate((el, [x, y]) => { if (window !== window.top || getComputedStyle(el).pointerEvents === "none") return null; const h = document.elementFromPoint(x, y); return !h || el === h || el.contains(h) || h.contains(el) ? null : "something covers it"; }, [x, y]).catch(() => "it isn't on the page");
  }
  // The step's own proof: `what` must be on screen, or the take stops here. Films while it waits for it.
  async function see(what, loc, wait = 6000) {
    for (const t = Date.now(); ;) { const why = await hidden(loc); if (!why) break; if (Date.now() - t > wait) return miss(`"${what}" should be on screen: ${why}`); await shoot(true); await shoot(true); }
    await healthy(); marks.push({ name: "saw", saw: what, frame: seq.length });
  }
  // A click must land on what it was aimed at.
  async function aimed(name) {
    const why = aim && await aim.first().evaluate((e, [x, y]) => { if (window !== window.top) return null; if (e.closest("button,input")?.disabled) return "it can't be pressed"; const h = document.elementFromPoint(x, y); return h && (e === h || e.contains(h) || h.contains(e) || h.closest("label,button,[role=radio]")?.contains(e)) ? null : "the cursor is on something else"; }, [mouse.x, mouse.y]).catch(() => "it is gone");
    if (why) throw new Error(`the click on "${name}" would miss: ${why}`); quiet = 0;
  }
  const look = () => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); if (!e) return "arrow"; if (e.closest("input:not([type=checkbox]),textarea")) return "text"; const c = getComputedStyle(e).cursor; return c === "pointer" || e.closest("a,button") ? "hand" : "arrow"; }, [mouse.x, mouse.y]).catch(() => "arrow");
  // Stay still. Once the page has stopped changing, repeat the last picture instead of taking it again.
  async function hold(sec, name) {
    if (name) await healthy(); quiet = 0;
    const from = seq.length, end = seq.length + Math.round(sec * FPS); let still = 0, first = true;
    while (seq.length < end) { if (still < 4 || !all) { const same = await shoot(first); if (same !== null) { still = same ? still + 1 : 0; first = false; } } else again(); }
    if (name) marks.push({ name: "rest", rest: name, from, frame: seq.length, sec });
  }
  // The cursor travels; `during(i, k)` runs on each frame, for something that moves with it.
  async function move(x, y, sec, during) {
    aim = null; quiet = 0; const a = { ...mouse }, d = Math.hypot(x - a.x, y - a.y), k = Math.round(FPS * (sec ?? Math.min(0.9, 0.35 + d / 1600))), bend = Math.min(30, d * 0.05);
    for (let i = 1; i <= k; i++) {
      const e = ease(i / k), b = Math.sin(Math.PI * e) * bend;
      mouse = { x: a.x + (x - a.x) * e - (y - a.y) / (d || 1) * b, y: a.y + (y - a.y) * e + (x - a.x) / (d || 1) * b };
      if (during) await during(i / k);
      await page.mouse.move(mouse.x, mouse.y); if (i % 2 || i === k) shape = await look(); await shoot(!!during);
    }
  }
  async function to(loc, { fx = 0.5, fy = 0.5, sec, during } = {}) { const b = await loc.boundingBox(); await move(b.x + b.width * fx, b.y + b.height * fy, sec, during); aim = loc; }
  async function click(name, after = 0.08) { await aimed(name); mark("click", { on: name, x: mouse.x, y: mouse.y }); await page.mouse.down(); await hold(0.06); await page.mouse.up(); await hold(after); }
  // A click that opens another page or step: the screen holds, then softly turns into the next one once it is complete.
  async function clickThrough(name, ready, { pending = 0, fade = 0.3, linger = 0.08 } = {}) {
    await aimed(name); mark("click", { on: name, x: mouse.x, y: mouse.y }); await page.mouse.down(); await hold(0.06); await page.mouse.up(); if (pending) await hold(pending);
    for (let i = 0; i < linger * FPS; i++) again();
    const t = Date.now(); let ok = 0;
    while (ok < 3) { ok = (await ready().catch(() => false)) ? ok + 1 : 0; if (Date.now() - t > 60000) throw new Error("not ready in time: " + page.url()); await sleep(200); }
    await sleep(900); shape = await look(); mark("fade", { sec: fade }); console.log("  loading left out:", ((Date.now() - t) / 1000).toFixed(1) + "s");
  }
  // Types within the given time; `at` runs something after that many letters.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  async function type(text, sec, at = {}) {
    const w = [...text].map(() => 0.7 + rnd() * 0.6), sum = w.reduce((a, b) => a + b), t0 = seq.length; let t = 0, i = 0;
    for (const c of text) { await page.keyboard.insertText(c); t += w[i++] / sum * sec; if (at[i]) await at[i](); do await shoot(true); while (seq.length - t0 < t * FPS); }
  }
  // Points the camera: at a spot, or framing elements. z = 1 is the whole page.
  async function cam(target, z, sec, { dx = 0, dy = 0, name } = {}) {
    let x = VW / 2, y = VH / 2;
    if (Array.isArray(target)) { let l = 1e9, t = 1e9, r = -1e9, b = -1e9; for (const loc of target) { const q = await loc.boundingBox(); l = Math.min(l, q.x); t = Math.min(t, q.y); r = Math.max(r, q.x + q.width); b = Math.max(b, q.y + q.height); } x = (l + r) / 2; y = (t + b) / 2; }
    else if (target) ({ x, y } = target);
    const w = VW / z, h = VH / z, clamp = (v, m) => Math.max(0, Math.min(m, v));
    mark("cam", { sec, w, move: name, ox: clamp(x + dx - w / 2, VW - w), oy: clamp(y + dy - h / 2, VH - h) });
  }
  // A camera move over a still page, with its own adjustable length.
  async function glide(name, target, z, sec, opt) { await cam(target, z, sec, { ...opt, name }); await hold(sec, name); }
  // Something the viewer must be able to read: on screen, then left there for `sec` (with a slow push of the camera when given
  // a target). check.cjs makes sure it was whole in the picture and clear of the cursor for a second.
  async function proof(what, loc, sec, target, z, opt) {
    await see(what, loc); const from = seq.length, a = await loc.first().boundingBox(); if (target === undefined) await hold(sec, what); else await glide(what, target, z, sec, opt);
    const b = (await loc.first().boundingBox().catch(() => null)) ?? a, l = Math.min(a.x, b.x), t = Math.min(a.y, b.y); marks.push({ name: "proof", proof: what, from, frame: seq.length, box: [l, t, Math.max(a.x + a.width, b.x + b.width), Math.max(a.y + a.height, b.y + b.height)] });
  }
  const scroller = async (el, by, sec) => { const a = await el.evaluate(m => m.scrollTop); return { at: k => el.evaluate((m, y) => m.scrollTo({ top: y, behavior: "instant" }), a + by * ease(Math.min(1, k))), sec }; };
  async function scroll(el, by, sec) { const s = await scroller(el, by, sec), k = Math.round(sec * FPS); every = draft ? 6 : 1; for (let i = 1; i <= k; i++) { await s.at(i / k); await shoot(true); } every = STEP; shape = await look(); }
  const settled = () => page.evaluate(() => document.fonts.status === "loaded" && !document.querySelector("[aria-busy=true],[data-slot=skeleton]") && [...document.images].every(i => i.complete && i.naturalWidth));
  // Waits, off camera, until `loc` shows and nothing is loading.
  async function there(loc) { await loc.waitFor({ timeout: 60000 }); for (let ok = 0; ok < 3; await sleep(200)) ok = (await settled().catch(() => false)) ? ok + 1 : 0; await sleep(900); await slow(); }
  const r = { page, company, draft, rate: RATE, see, proof, hidden, healthy, aimed, committed, signIn: (email, base) => signIn(page, email, base), there, slow, sleep, mark, hold, move, to, click, clickThrough, type, cam, glide, scroll, scroller, settled, dir };

  await listen();
  async function pace() {
    const took = []; taking = true;
    for (let i = 0; i < 12; i++) { const t = Date.now(); await page.mouse.move(mouse.x, mouse.y); if (i % 2) await look(); await photo(); took.push(Date.now() - t); }
    taking = false; PACE = took.slice(2).sort((a, b) => a - b)[5] + 10; RATE = r.rate = Math.min(0.6, FRAME / PACE * speed); await slow(); dirty = true;
  }
  const within = (minutes, work) => { let t; return Promise.race([work, new Promise((_, no) => { t = setTimeout(() => no(new Error(`it took more than ${minutes} minutes`)), minutes * 60e3); })]).finally(() => clearTimeout(t)); };
  let failed = null, spare = [];
  for (const [i, scene] of scenes.entries()) {
    const home = path.join(dir, "scenes", scene.name), fresh = home + ".new"; DIR = path.join(fresh, "frames");
    fs.rmSync(fresh, { recursive: true, force: true }); fs.mkdirSync(DIR, { recursive: true });
    seq = []; marks = []; ms = 0; shots = 0; n = 0; last = null; quiet = 0; saved = 0; slowLoad = 0; aim = null; now = scene; final = false; misses = []; broken.length = 0; const t0 = Date.now();
    try {
      if (i === 0) {
        await within(5, scene.start(r)); await slow(); heard = 0; await listen(); await page.mouse.move(mouse.x, mouse.y); await sleep(500); shape = await look();
        if (!all && !heard) { all = true; console.log("  the browser doesn't say when it draws: a picture for every frame"); }
      }
      await pace(); begin(scene); mark(scene.name); await within(scene.minutes ?? 12, scene.run(r)); await healthy();
      // A spare second after the end, kept beside the take and left out of the film, to stretch or join a scene later.
      const end = seq.length, had = marks.length; await hold(1); spare = seq.splice(end); marks.length = had;
    } catch (e) {
      failed = `${scene.name}, ${(seq.length / FPS).toFixed(1)}s in: ${e.message.split("\n")[0]}`;
      await page.screenshot({ path: path.join(dir, "stopped.jpg"), type: "jpeg", timeout: 15000 }).catch(() => {});
      const past = marks.filter(m => m.name !== "cam").slice(-4).map(m => m.rest ?? m.saw ?? (m.on ? "click " + m.on : m.name));
      fs.writeFileSync(path.join(dir, "stopped.txt"), [new Date().toString(), failed, "page: " + new URL(page.url()).pathname, "last steps: " + past.join(" > "), "page errors: " + ([...new Set(problems)].join(" | ") || "none"), "server failures: " + (broken.join(" | ") || "none")].join("\n") + "\n");
      fs.rmSync(fresh, { recursive: true, force: true }); break;
    }
    fs.writeFileSync(path.join(fresh, "take.json"), JSON.stringify({ fps: FPS, vw: VW, vh: VH, marks, seq, spare, misses, problems: [...new Set(problems)] }));
    fs.rmSync(home, { recursive: true, force: true }); fs.renameSync(fresh, home); finish(scene);
    console.log(`  ${scene.name}: ${(seq.length / FPS).toFixed(1)}s, ${n} new of ${shots} pictures, ${Math.round(ms / shots)}ms each, ${saved} not needed, page at ${RATE.toFixed(2)} speed, made in ${Math.round((Date.now() - t0) / 1000)}s`);
  }
  if (problems.length) console.log("PAGE ERRORS", [...new Set(problems)].join(" | "));
  await browser.close(); if (failed) throw new Error(failed + "\n  " + path.join(dir, "stopped.txt") + " and stopped.jpg have the rest");
};
module.exports.signIn = signIn;
