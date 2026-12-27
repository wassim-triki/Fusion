// Slice 5: everyday HR in `fresh` (map 2.1 to 2.3). Karim Belhadj, the manager, moves Oussama Gharbi with a drag and a
// sentence, Nadia Ferjani, HR, approves, and the chart and his file know it. Agreed on 2026-12-25 (choreography.md in the slice's folder).
// Nothing here is put back alone: `demo-copy.mjs restore fresh` erases it all. Scene 1 sends the request (and asks the AI
// once), scene 2 approves it. REHEARSE=1 uses a stand-in for the AI and stops before Send, or before Approve.
const BASE = "http://localhost:3000/", at = n => n + "@" + (process.env.FRESH ?? "fresh-16") + ".tms-consult.test", KARIM = at("karim.belhadj"), NADIA = at("nadia.ferjani");
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });
const box = async (loc, fx = 0.5, fy = 0.5) => { const b = await loc.boundingBox(); return { x: b.x + b.width * fx, y: b.y + b.height * fy }; };
const card = (page, name) => page.locator("[data-oc-id]").filter({ hasText: name }).first();

// This browser only: no message, tour or help button over what we read, "· Fresh" left out of the company's name, and the
// page's own waits that the slowed page would get wrong: typing never asks the AI by itself (Enter does), a Replay step waits for the film.
async function calm(r) {
  await r.page.addInitScript(() => {
    const s = new CSSStyleSheet(); s.replaceSync("html:not([data-says]) [data-sonner-toaster],[data-slot^=tour],button[aria-label*='Ask Fusion']{display:none!important}"); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s];
    // One slow clock for what the page moves by itself (the chart's flights), in step with its slowed animations.
    const real = performance.now.bind(performance), c = { r: real(), v: real(), k: 0.2 }, clock = () => c.v + (real() - c.r) * c.k; performance.now = clock; window.__pace = k => { c.v = clock(); c.r = real(); c.k = k; };
    const frame = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => frame(() => f(clock()));
    const wait = window.setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms === 900 ? 9e6 : ms >= 1500 && ms <= 10000 && document.documentElement.dataset.says ? 6e4 : ms, ...a);
    const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => ms === 450 && window.__steps ? (window.__steps.push(f), 0) : later(f, ms, ...a); // Replay steps when the film says so
    const tidy = n => { if (n.nodeType === 3) { if (/ · (Fresh|Planning|Mid-year|Late year)/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/ · (Fresh|Planning|Mid-year|Late year)/g, ""); } else for (const c of n.childNodes) tidy(c); };
    new MutationObserver(l => { for (const m of l) { if (m.type === "characterData") tidy(m.target); m.addedNodes.forEach(tidy); } }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  // REHEARSE=1 never asks the AI: the page gets a stand-in made of the company's own job and reason, and Send isn't clicked.
  const seen = []; if (process.env.REHEARSE) r.page.on("response", x => /json/.test(x.headers()["content-type"] ?? "") && x.json().then(j => seen.push(j), () => {}));
  const find = (o, ok) => { if (!o || typeof o !== "object") return null; if (ok(o)) return o; for (const v of Object.values(o)) { const f = find(v, ok); if (f) return f; } return null; };
  const standIn = () => { const job = find(seen, o => o.title === "Senior Software Engineer" && o.id), why = find(seen, o => o.label === "Promotion" && o.id); console.log("  stand-in for the AI:", job?.title, why?.label);
    return { json: { data: { kind: "job", date: "2027-02-01", jobId: job?.id, jobTitle: job?.title, jobLevel: "Senior", missingJob: null, orgUnitId: null, orgUnitName: null, placeId: null, placeName: null, reasonId: why?.id, reason: why?.label, understood: true, usedAi: true }, errors: [], isSuccess: true } }; };
  if (process.env.REHEARSE) await r.page.route(/\/approve(\?|$)/, x => x.request().method() === "POST" ? x.fulfill({ json: { data: null, errors: [], isSuccess: true } }) : x.continue());
  let asked = 0; await r.page.route(/\/draft(\?|$)/, x => { if (x.request().method() !== "POST") return x.continue(); if (process.env.REHEARSE) return x.fulfill(standIn()); console.log("  AI asked", ++asked); return asked > 1 ? x.abort() : x.continue(); });
}
// Signs in as someone else, off camera.
async function be(r, email) {
  if (r.who === email) return; if (!r.who) await calm(r);
  await r.page.goto(BASE + "auth/signin").catch(() => {}); await r.page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await r.page.context().clearCookies();
  await r.signIn(email, BASE); r.who = email;
}
const scene = s => ({ ...s, async start(r) { await s.enter(r); r.ready = s.name; }, async run(r) { if (r.ready !== s.name) { await s.enter(r); await r.slow(); } r.ready = null; await r.page.evaluate(k => window.__pace?.(k), r.rate); await s.film(r); } });

module.exports = {
  help: { BASE, calm, be, scene, button, box }, // slice 6 films the same copies the same way
  theme: "light", apps: ["core"], mouse: { x: 1535, y: 863 },
  warm: [{ as: KARIM, paths: ["/", "/core/organization?view=people"] }, { as: NADIA, paths: ["/", "/core/people", "/core/people?layout=cards", "/core/changes", "/core/organization?view=people"] }],
  scenes: [
    { name: "0-card", plan: 2,
      async enter(r) {
        await be(r, KARIM); await r.there(r.page.locator("main h1").first());
        await r.page.evaluate(() => { const d = document.createElement("div"); d.id = "card"; d.style.cssText = "position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:var(--background)"; d.innerHTML = '<p class="font-editorial" style="font-size:64px;color:var(--foreground)">Three weeks later</p>'; document.body.append(d); });
        await r.page.mouse.move(1535, 863);
      },
      async film({ page, cam, glide, see }) { const d = page.locator("#card p"); await cam(null, 1, 0.02); await see("Three weeks later", d); await page.evaluate(() => { document.documentElement.style.cursor = "none"; }); await glide("three weeks later", { x: 768, y: 432 }, 1.06, 1.9); } },
    { name: "1-change", plan: 14,
      async enter(r) { await be(r, KARIM); await r.page.goto(BASE); await r.there(r.page.locator("main h1").first()); await r.page.getByText("Oussama").first().waitFor(); },
      async film({ page, rate, hold, to, move, click, type, cam, glide, see, proof, sleep, there, mark, committed }) {
        mark("fade", { sec: 0.3 }); await cam({ x: 960, y: 270 }, 1.45, 0.02); await see("Karim and his team", page.locator("main h1").first()); await hold(0.8, "his Home");
        await page.keyboard.press("Control+k"); await hold(0.3); await type("org chart", 0.55); await see("Org chart, found", page.locator("[role=option][aria-selected=true],[role=option][data-selected=true]").filter({ hasText: "Org chart" })); await hold(0.35); await page.keyboard.press("Enter");
        // Off camera: around him, the panel closed (it hides Fatma), everyone in his team on screen.
        const oussama = page.locator("[data-oc-drag]").filter({ hasText: "Oussama Gharbi" }).first(), fatma = card(page, "Fatma Dhieb"), yasmine = card(page, "Yasmine Hamdi"), panel = page.getByRole("dialog").or(page.locator("[role=complementary],aside")).last();
        await page.waitForURL(/organization/); await page.getByText("Karim Belhadj").first().waitFor({ timeout: 60000 }); await sleep(6000);
        await page.getByRole("radio", { name: "Around you" }).or(button(page, "Around you")).or(page.getByRole("tab", { name: "Around you" })).first().click(); await sleep(6000);
        const shut = button(page, /^Close/).last(); if (await shut.count()) { await shut.click(); await sleep(6000); }
        await button(page, "Show everything").click(); await sleep(6000); // the whole of his team on screen, by Fusion's own "fit"
        await there(oussama); await page.mouse.move(1100, 700); await move(1100, 640, 0.02);
        await page.evaluate(k => window.__pace?.(k), rate); mark("fade", { sec: 0.3 }); await cam([oussama, fatma, yasmine], 1.6, 0.02, { dy: -30 }); await see("Yasmine Hamdi, his team too", yasmine); await hold(0.5, "his team");
        await to(oussama, { fx: 0.55, sec: 0.6 }); await hold(0.3); await page.mouse.down(); await hold(0.12);
        const f = await box(fatma, 0.42, 0.45); await move(f.x, f.y, 1.1); await see("Move here", page.getByText("Move here").first()); await hold(0.7, "Fatma's team answers"); await page.mouse.up(); await hold(0.35);
        const say = page.locator("#change-say"); await say.waitFor(); await glide("to the change", { x: 1290, y: 400 }, 1.5, 0.6); await see("Karim to Fatma", page.getByText("From Fri 25 Dec").first());
        await hold(0.4); await say.focus(); await type("Promoted to Senior Software Engineer from 1 February", 1.5); await move(980, 700, 0.3);
        await page.keyboard.press("Enter");
        const job = page.getByText("Senior Software Engineer", { exact: true }).last(), send = button(page, "Send for approval");
        for (const t = Date.now(); ; ) { await hold(0.1); if (await send.isVisible().catch(() => false)) break; const why = await page.locator("#change-say").evaluate(e => e.closest("section").innerText).catch(() => ""); if (/isn.t|couldn.t|didn.t|\bnot\b/i.test(why.replace(/What's changing\?/, "")) || Date.now() - t > 60000) throw new Error("the sentence wasn't read: " + why.replace(/\s+/g, " ")); }
        await hold(0.3); const foot = await send.evaluate(e => { let p = e; while (p.innerText.trim() === e.innerText.trim()) p = p.parentElement; return p.innerText.replace(/\s+/g, " "); }); console.log("  THE PANEL SAYS:", foot);
        const all = await say.evaluate(e => { let p = e; while (p.parentElement.getBoundingClientRect().width < 700) p = p.parentElement; return p.innerText.replace(/\s+/g, " "); }); console.log("  ALL OF IT:", all);
        if (!/Waits for .*Then applies on .*1 Feb/.test(foot) || !/1 Feb/.test(all)) throw new Error("not going to HR as planned: " + foot);
        await proof("Senior Software Engineer, with Fatma, from 1 February", job, 1.5);
        if (process.env.REHEARSE) console.log("  job row", JSON.stringify(await job.boundingBox()), "Send", JSON.stringify(await send.boundingBox()));
        await glide("down to Send", { x: 1290, y: 580 }, 1.5, 0.45); await to(send, { sec: 0.45 }); await hold(0.15); if (process.env.REHEARSE) return hold(0.5); committed(); await click("Send for approval", 0.2); await say.waitFor({ state: "detached" }).catch(() => console.log("  the panel stayed open after Send")); await hold(0.5, "sent");
      } },
    { name: "2-approve", plan: 6,
      async enter(r) { await be(r, NADIA); await r.page.goto(BASE); await r.there(button(r.page, "Approve").first()); await r.page.mouse.move(1250, 760); },
      async film({ page, to, click, cam, glide, see, proof, hold, move, committed }) {
        const ok = button(page, "Approve").first(), says = page.locator("[data-sonner-toast]").first(); await page.evaluate(() => { document.documentElement.dataset.says = 1; });
        await move(1250, 760, 0.02); await cam({ x: 900, y: 470 }, 1.35, 0.02); await see("Oussama's new job, on Nadia's Home", page.getByText("Requested by Karim Belhadj").first());
        await proof("the request", page.getByText("Senior Software Engineer").first(), 1.6, { x: 900, y: 520 }, 1.45);
        await to(ok, { sec: 0.6 }); await hold(0.4); committed(); await click("Approve", 0.3); await says.waitFor(); await glide("to the answer", { x: 860, y: 620 }, 1.45, 0.6); console.log("  the message:", await says.innerText().catch(() => "gone")); if (await says.isVisible()) await proof("Approved", says, 1.4); else await hold(1.2);
        await page.evaluate(() => { delete document.documentElement.dataset.says; });
      } },
    { name: "3-people", plan: 4.5,
      async enter(r) { await be(r, NADIA); await r.page.goto(BASE + "core/people?layout=table"); await r.there(r.page.getByRole("row").nth(5)); await r.page.mouse.move(1200, 330); },
      async film({ page, to, click, move, cam, glide, see, hold, there }) {
        await move(1200, 330, 0.02); await cam(null, 1, 0.02); await see("250 people", page.getByText("250 people").first()); await glide("the list", { x: 900, y: 400 }, 1.12, 1.4);
        const cards = page.getByRole("radio", { name: "Cards" }).or(button(page, "Cards")).or(page.getByRole("tab", { name: "Cards" })).first(); await to(cards, { sec: 0.5 }); await hold(0.2); await click("Cards", 0.2);
        await see("the faces", page.getByText("Your team").first()); await glide("the faces", { x: 850, y: 470 }, 1.2, 1.7);
      } },
    { name: "4-time", plan: 15,
      async enter(r) {
        const { page } = r; await be(r, NADIA); await page.goto(BASE + "core/organization?view=people&asOf=2027-02-01"); const slider = page.locator("input[type=range]").first(); await slider.waitFor({ timeout: 60000 }); await r.sleep(4000); const close = button(page, /^Close/).last(); if (await close.count()) { await close.click(); await r.sleep(3000); }
        r.goal = +(await slider.inputValue()); r.there1 = await slider.boundingBox(); // the date pill widens with the date it shows, so its place on 1 February is measured there
        await page.goto(BASE + "core/organization?view=people"); await page.getByText("Karim Belhadj").first().waitFor({ timeout: 60000 }); await r.sleep(4000);
        const shut = button(page, /^Close/).last(); if (await shut.count()) { await shut.click(); await r.sleep(3000); } await button(page, "Show everything").click(); await r.sleep(4000); await r.there(button(page, "Replay").first()); await page.mouse.move(1000, 640);
      },
      async film(r) {
        const { page, goal, hold, to, move, click, type, cam, glide, proof, sleep } = r;
        const when = page.locator("input[type=range]").first(), text = () => when.getAttribute("aria-valuetext"), said = page.locator("[aria-live=polite]").filter({ hasText: /20\d\d|Dec/ }).first();
        await move(1000, 640, 0.02); await cam(null, 1, 0.02); await hold(0.6, "the company today"); const play = button(page, "Replay").first(); await to(play, { sec: 0.6 }); await hold(0.2);
        await page.evaluate(() => { window.__steps = []; }); await click("Replay", 0.1); let n = 0; await cam({ x: 925, y: 530 }, 1.35, 1.6);
        for (let idle = 0; idle < 12;) { const f = await page.evaluate(() => { const f = window.__steps.shift(); if (f) f(); return !!f; }); if (f) { n++; idle = 0; if (n < 4 || n % 10 === 0) console.log("  step", n, await text()); await hold(0.22); } else if (await button(page, "Stop").count()) { idle++; await sleep(100); } else break; }
        console.log("  Replay took", n, "steps, ends on", await text()); await page.evaluate(() => { window.__steps = null; }); await hold(0.5, "today");
        // The date, dragged past today to 1 February: the slider's own thumb, then a hair either way.
        const b = await when.boundingBox(), top = +(await when.getAttribute("max")), x = v => b.x + 8 + v / top * (b.width - 16), y = b.y + b.height / 2, now = +(await when.inputValue());
        await glide("to the date", { x: 960, y: 700 }, 1.5, 0.6); await move(x(now), y, 0.5); await hold(0.2); await page.mouse.down();
        const g = r.there1; let px = g.x + 8 + goal / top * (g.width - 16); await move(px, y, 0.9);
        await sleep(300); console.log("  the hand stops on", await text());
        // One pixel is two days here, and an arrow key less than one (Fusion rounds it back): the last day or two is set on the slider itself.
        await when.evaluate((el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); }, String(goal)); await sleep(300); await page.mouse.up(); await sleep(300);
        if (!/\b1 Feb/.test(await text())) throw new Error("the date isn't 1 February: " + await text());
        console.log("  dragged to", await text()); await hold(0.2); await proof("1 February", said, 1);
        // Straight to him.
        const find = page.getByPlaceholder("Find a person or team"); await glide("to the search", { x: 768, y: 330 }, 1.15, 0.5); await to(find, { fx: 0.3, sec: 0.5 }); await click("Find a person", 0.1); await type("Oussama Gharbi", 0.6); const him = page.getByRole("option", { name: /Oussama Gharbi/ }).first(); await him.waitFor(); await hold(0.3); await page.keyboard.press("Enter"); await hold(1);
        const boss = page.getByText(process.env.REHEARSE ? "Karim Belhadj" : "Fatma Dhieb", { exact: true }).last();
        await proof("on 1 February he reports to Fatma", boss, 1.5, { x: 1040, y: 400 }, 1.5);
      } },
    { name: "5-file", plan: 6,
      async enter(r) { await be(r, NADIA); await r.page.goto(BASE + "core/people/E-36670FAFE6114EE5B7761EC2944EC111?asOf=2027-02-01"); await r.there(r.page.getByRole("heading", { name: "Oussama Gharbi" }).first()); await r.page.mouse.move(1100, 640); },
      async film({ page, move, cam, glide, see, proof, hold }) {
        await move(1100, 640, 0.02); await cam({ x: 900, y: 300 }, 1.25, 0.02); await see("as of 1 February", page.getByText(/As of 1 February 2027/).first()); await hold(0.9, "his file");
        await proof("his job", page.getByText(/Software Engineer/).first(), 1.7, { x: 850, y: 260 }, 1.55); await glide("to where he sits", { x: 900, y: 760 }, 1.35, 0.9); await hold(1.6, "his place");
      } },
  ].map(scene),
};
