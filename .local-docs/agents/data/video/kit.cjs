// What the Core HR films share (core-1 and core-2). The user's rules of 2026-12-25: the whole screen, no camera; every page is
// reached on screen by the click that opens it; a hard cut hides only the loading, never a step; no fades; rests of about a
// second; full-screen words only for a jump in time or another person.
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });
const tab = (page, name) => page.getByRole("tab", { name }).or(page.getByRole("radio", { name })).or(page.getByRole("link", { name })).or(page.getByRole("button", { name })).first();
const side = (page, name) => page.locator("aside[aria-label='Fusion navigation']").getByRole("link", { name, exact: typeof name === "string" });
const box = async (loc, fx = 0.5, fy = 0.5) => { const b = await loc.boundingBox(); return { x: b.x + b.width * fx, y: b.y + b.height * fy }; };

// This browser only: no tour, no help button; a message shows only when the film asks for it (`says`). One clock for what the
// page moves by script, in step with its slowed animations (__pace). `hold900`: typing never asks the AI by itself.
// `whole`: the org chart stays on the whole company until the film flies in (`fly`), so a cut never hides that move.
// `chart`: the import chart's own waits are slowed too, and __gate holds the upload's answer until the film has shown it.
async function calm(page, { hold900 = false, chart = false, whole = false } = {}) {
  await page.addInitScript(o => {
    if (window.__pace) return;
    const s = new CSSStyleSheet(); s.replaceSync("html:not([data-says]) [data-sonner-toaster],[data-slot^=tour],section[aria-label$=' steps'],section[aria-label$=' step'],button[aria-label*='Ask Fusion']{display:none!important}"); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s];
    try { const t = sessionStorage.getItem("film-theme"); if (t) localStorage.setItem("theme", t); } catch {}
    const real = performance.now.bind(performance), c = { r: real(), v: real(), k: 1 }, now = () => c.v + (real() - c.r) * c.k; performance.now = now; window.__pace = k => { c.v = now(); c.r = real(); c.k = k; };
    const frame = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => frame(() => f(now()));
    const wait = window.setTimeout; window.setTimeout = (f, ms, ...a) => {
      if (ms === 450 && window.__steps) return window.__steps.push(f), 0; // Replay steps when the film says so
      if (o.whole && !window.__flown && ms === 350 && document.querySelector('.oc-world')) return (window.__whole ??= []).push(f), 0;
      if (o.hold900 && ms === 900) return wait(f, 9e6, ...a);
      if (o.chart && (ms === 1200 || ms === 470) && c.k > 0) return wait(f, ms / c.k, ...a);
      if (document.documentElement.dataset.says && ms >= 1500 && ms <= 10000) return wait(f, 6e4, ...a);
      return wait(f, ms, ...a);
    };
    if (o.chart) { const send = window.fetch; window.fetch = async (...a) => { const r = await send(...a); const u = String(a[0]?.url ?? a[0]); if (window.__gate && /corehr\/imports$/.test(u)) await window.__gate; if (window.__sent && /people\/invitations$/.test(u) && (a[1]?.method ?? a[0]?.method) === "POST") { window.__came = true; await window.__sent; } return r; }; }
    const copy = / · (Fresh|Planning|Mid-year|Late year)|(?<=@)(fresh|planning|midyear|lateyear)-\d+\./g, tidy = n => { if (n.nodeType === 3) { const clean = n.nodeValue?.replace(copy, ""); if (clean !== n.nodeValue) n.nodeValue = clean; } else for (const k of n.childNodes) tidy(k); };
    new MutationObserver(l => { for (const m of l) { if (m.type === "characterData") tidy(m.target); m.addedNodes.forEach(tidy); } }).observe(document, { subtree: true, childList: true, characterData: true });
  }, { hold900, chart, whole });
}
// Signs in as someone else, off camera. `theme`: how they left their screen.
async function be(r, email, base, { theme, ...how } = {}) {
  if (r.who === email) return; if (!r.who) await calm(r.page, how);
  await r.page.goto(base + "auth/signin").catch(() => {}); await r.page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await r.page.context().clearCookies(); await r.page.goto("about:blank");
  if (email) { await r.signIn(email, base); if (theme) { await r.page.evaluate(t => { sessionStorage.setItem("film-theme", t); }, theme); } }
  r.who = email ?? "nobody";
}
// Full-screen words, like the first film's time cards.
const card = (name, words, base, how) => ({ name, plan: 2.7, cut: true,
  async enter(r) {
    const { page } = r; if (!r.who) await calm(page, how); await page.goto(base + "auth/signin").catch(() => {}); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await page.context().clearCookies(); r.who = "card";
    // Signing out can still be redirecting the page: the visit is tried again.
    for (let i = 0; ; i++) { try { await page.goto(base + "auth/signin"); break; } catch (e) { if (i > 2) throw e; await r.sleep(800); } } await page.locator("input[type=email]").waitFor(); await page.evaluate(() => document.fonts.ready); await r.sleep(1200);
    await page.evaluate(w => { const d = document.createElement("div"); d.id = "card"; d.style.cssText = "position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:var(--background)"; d.innerHTML = '<p class="font-editorial" style="font-size:64px;color:var(--foreground)"></p>'; d.firstChild.textContent = w; document.body.append(d); }, words); await page.mouse.move(1535, 863); await r.sleep(400);
  },
  async film({ page, cam, glide, see }) { await cam(null, 1, 0.02); await see(words, page.locator("#card p")); await glide(words, { x: 768, y: 432 }, 1.06, 2.6); } });

// Each scene can be filmed alone: `enter` brings its page. In a run it goes on from where the scene before it ended, on the
// same page, seen whole: a card's slow zoom ends with the card (`on` checks that it is), unless it opens something of its own (`cut`).
let last = null;
const scenes = list => list.map((s, i) => ({ ...s, async start(r) { await s.enter(r); last = s.name; r.ready = s.name; }, async run(r) {
  if (r.ready !== s.name && (s.cut || !last || last !== list[i - 1]?.name)) await s.enter(r);
  r.ready = null; last = null; const f = extra(r); await r.slow(); await f.pace(); await r.cam(null, 1, 0.02); await s.film(f); last = s.name; } }));
function extra(r) {
  const { page } = r, pace = (k = 1) => page.evaluate(n => window.__pace?.(n), r.rate * k).catch(() => {}), far = async (loc, fx, fy) => { const p = await box(loc, fx, fy); return p; };
  // The cursor goes to it at an easy speed. Then: `press` clicks and stays; `open` clicks and cuts to the page it opens, once that is whole.
  const still = async loc => { let a = await loc.boundingBox(); for (let i = 0, same = 0; same < 3 && i < 40; i++) { await r.sleep(120); const b = await loc.boundingBox(); same = a && b && Math.hypot(a.x - b.x, a.y - b.y) < 1 ? same + 1 : 0; a = b; } return a; };
  const at = async (loc, { fx = 0.5, fy = 0.5, sec } = {}) => { await loc.waitFor(); const a = await still(loc); await r.to(loc, { fx, fy, sec: sec ?? 0.7 }); await r.hold(0.15); const b = await still(loc); if (Math.hypot(a.x - b.x, a.y - b.y) > 3) { await r.to(loc, { fx, fy, sec: 0.25 }); await r.hold(0.1); } };
  const press = async (what, loc, after = 0.5, opt) => { await at(loc, opt); await r.click(what, after); };
  const open = async (what, loc, seen, opt = {}) => { await at(loc, opt); await cut(what, seen, opt); };
  const cut = async (what, seen, { pending = 0, ready = async () => true, shape } = {}) => {
    await r.clickThrough(what, async () => { await shape?.().catch(() => {}); return (await seen.first().isVisible()) && (await r.settled()) && (await ready()); }, { fade: 0, linger: 0.15, pending });
    await pace(); await r.slow(); await r.see(what + ", opened", seen);
  };
  const says = on => page.evaluate(v => { if (v) document.documentElement.dataset.says = 1; else delete document.documentElement.dataset.says; }, on);
  // The org chart, opened on the whole company, flies to where it was going.
  const fly = async (sec = 1.5) => { const n = await page.evaluate(() => { const l = window.__whole ?? []; window.__whole = []; window.__flown = true; l.forEach(f => f()); return l.length; }); if (!n) throw new Error("the chart had nowhere left to fly"); await r.hold(sec); };
  // Scrolls the page itself down (or up) by `by`, or until `loc` sits at `at` of the screen.
  const main = page.locator("main").first();
  const roll = async (by, sec) => { const go = await main.evaluate((e, y) => Math.max(-e.scrollTop, Math.min(e.scrollHeight - e.clientHeight - e.scrollTop, y)), by); if (Math.abs(go) > 4) await r.scroll(main, go, sec ?? Math.min(2.4, 0.5 + Math.abs(go) / 600)); return go; };
  const rollTo = async (loc, at = 0.5, sec) => { const b = await loc.boundingBox(); return roll(b.y + b.height / 2 - 864 * at, sec); };
  return Object.assign(Object.create(r), { fly, roll, rollTo, pace, at, press, open, cut, says, far, rest: r.hold, r });
}
module.exports = { button, tab, side, box, calm, be, card, scenes };
