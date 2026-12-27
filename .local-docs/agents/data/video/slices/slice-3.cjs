// REPLACED on 2026-12-25 by core-1.cjs (new order, no fades). Kept as the record of the old film; its stage names are no longer in state.mjs.
// Slice 3: Nadia Ferjani, the administrator, turns her spreadsheet into the company (map 1.8 to 1.10). Light mode.
// Agreed by the user on 2026-12-24 (choreography.md in the slice's folder, about 58 s). Filmed on 2026-12-25, 62 s.
// What it does to the company, in order: a draft import (1, reading the file uses the free daily AI allowance), the columns'
// answers (2), the review's answers (4), 249 people brought in (5), 249 invitations sent, to the local test inbox (6).
// A take stopped before "Bring in" is pressed starts again from scene 2, 3, 4 or 5 with nothing deleted: make.cjs takes the
// answers away again. Scene 1 again needs --drop-import. After "Bring in" only scene 6 can be filmed again, until its
// button is held to the end; anything earlier would need the company deleted, which is the user's to allow.
const fs = require("fs"), path = require("path");
const EMAIL = "nadia.ferjani@tms-consult.test", BASE = "http://tms-consult.localhost:3000/";
const BOOK = path.resolve(__dirname, `../../demo-presets/.work/walkthrough/TMS Consult - Headcount ${new Date().getFullYear()}.xlsx`);
const state = () => import("../state.mjs");
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });
const middle = async (loc, fx = 0.5, fy = 0.5) => { const b = await loc.boundingBox(); return { x: b.x + b.width * fx, y: b.y + b.height * fy }; };
const drop = page => page.locator("section[aria-label='Set up TMS Consult'] div.border-dashed").first();
const question = page => page.locator("[data-slot=popover-content]").filter({ hasText: /question/ }).first();
const review = page => page.getByRole("link", { name: /^Review 250 people/ }), bring = page => button(page, /^Bring in /);
const asks = page => page.getByRole("button", { name: /^Wiem · Manager unknown/ }).first(); // in the bar under the chart; a click flies to her card
const card = (page, name) => page.locator(`.oc-world [role=button][aria-label="${name}"]`).first();

// The page's own clock, for what it moves by script (the chart's camera, rolling numbers, the held button): slowed like
// its other animations while pictures are taken, or stopped until the camera is ready. Also holds the upload's answer.
const helpers = page => page.addInitScript(() => {
  if (window.__clock) return;
  const real = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), wait = window.setTimeout, send = window.fetch;
  let base = real(), at = base, k = 1; const now = () => base + (real() - at) * k;
  performance.now = now; window.requestAnimationFrame = f => raf(() => f(now()));
  window.__clock = n => { const v = now(); at = real(); base = v; k = n; };
  window.setTimeout = (f, ms, ...a) => wait(f, (ms === 1200 || ms === 470) && k > 0 ? ms / k : ms, ...a);
  window.fetch = async (...a) => { const r = await send(...a); if (window.__gate && /corehr\/imports$/.test(String(a[0]?.url ?? a[0]))) await window.__gate; return r; };
});
const clock = (page, k) => page.evaluate(n => window.__clock(n), k), slowed = r => r.rate;
// Waits off camera for something real, and stops as soon as the page says it went wrong.
async function arrive({ healthy, sleep }, ready, what, seconds) { for (const t = Date.now(); !(await ready()); await sleep(300)) { await healthy(true); if (Date.now() - t > seconds * 1000) throw new Error(what + " never came"); } }
const importId = page => page.url().match(/import\/([0-9a-f-]{36})/)[1];
const openAt = where => async r => { await helpers(r.page); await r.signIn(EMAIL, BASE); await r.page.goto(BASE + where((await state()).memo().import)); };
// Films while something runs for real: up to `first` seconds of it, then a soft jump to where it is nearly over.
async function until({ hold, sleep, mark }, done, first, nearly) {
  for (let s = 0; !(await done()); s += 0.2) {
    if (s >= first && nearly) { for (let i = 0; !(await nearly()) && !(await done()); i++) { if (i > 2400) throw new Error("never finished"); await sleep(100); } mark("fade", { sec: 0.25 }); nearly = null; }
    if (s > first + 12) throw new Error("took too long on camera"); await hold(0.2);
  }
}

module.exports = {
  theme: "light", files: true, apps: ["core"], mouse: { x: 1210, y: 330 }, warm: [{ as: EMAIL, paths: [BASE, BASE + "core/import", BASE + "core/people/invite"] }],
  scenes: [
    { name: "1-drop", plan: 7, needs: ["branded"], leaves: "read",
      async start({ page, signIn, there }) { await helpers(page); await signIn(EMAIL, BASE); await there(page.getByText("Choose the spreadsheet").first()); },
      async run(r) {
        const { page, hold, move, glide, mark, there, see, proof } = r, zone = drop(page); await see("the drop area", zone); const b = await zone.boundingBox(), name = path.basename(BOOK);
        await hold(0.8, "Home, step 2"); await glide("to the drop area", [zone], 1.5, 1, { dx: -100 }); await hold(0.2);
        // The file comes in with the cursor.
        await page.evaluate(n => {
          const f = document.createElement("div"); f.id = "carried"; f.style.cssText = "position:fixed;left:0;top:0;z-index:9999;pointer-events:none;display:flex;align-items:center;gap:10px;padding:9px 14px 9px 10px;border-radius:12px;background:#fff;color:#22222c;font:600 13px system-ui;box-shadow:0 10px 30px #0003,0 0 0 1px #0001;transform:translate(-999px,0)";
          f.innerHTML = "<span style='display:grid;place-items:center;width:26px;height:30px;border-radius:5px;background:#1d6f42;color:#fff;font:800 13px system-ui'>X</span>"; f.append(n); document.body.append(f);
        }, name);
        const carry = async () => {}; let over = false; const from = { x: 1500, y: 250 }, to = { x: b.x + b.width / 2, y: b.y + b.height * 0.62 };
        const follow = async () => { const over1 = await page.evaluate(([l, t, r, d]) => {
          const m = window.__at ?? { x: -999, y: 0 }, f = document.getElementById("carried"), z = document.querySelector("section[aria-label='Set up TMS Consult'] div.border-dashed"), inside = m.x > l && m.x < r && m.y > t && m.y < d;
          f.style.transform = `translate(${m.x + 12}px,${m.y + 14}px)`; if (inside) z.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true })); return inside;
        }, [b.x, b.y, b.x + b.width, b.y + b.height]); over = over || over1; };
        await page.evaluate(() => addEventListener("mousemove", e => { window.__at = { x: e.clientX, y: e.clientY }; }));
        await move(from.x, from.y, 0.4, carry); await move(to.x, to.y, 1.4, follow); await follow(); await hold(0.4, "over the drop area");
        if (!over) throw new Error("the file never came over the drop area");
        await page.evaluate(([data, n]) => {
          window.__gate = new Promise(ok => { window.__open = ok; }); document.getElementById("carried").remove();
          const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0)), t = new DataTransfer(); t.items.add(new File([bytes], n, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
          document.querySelector("section[aria-label='Set up TMS Consult'] div.border-dashed").dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: t }));
        }, [fs.readFileSync(BOOK).toString("base64"), name]);
        mark("click", { on: "let go", x: to.x, y: to.y }); await page.getByText("Reading 1 spreadsheet").waitFor(); await see("the file's name", page.getByText(name)); await move(b.x + b.width * 0.9, b.y + b.height * 0.92, 0.4); await proof("Reading 1 spreadsheet", page.getByText("Reading 1 spreadsheet"), 2, [zone], 1.6, { dx: -90 });
        await page.evaluate(() => window.__open()); await arrive(r, async () => /core\/import\/[0-9a-f-]{36}/.test(page.url()), "the read file", 120); await there(page.getByText("Fusion read your file").first());
        (await state()).remember({ import: importId(page) }); await see("Fusion read your file", page.getByText("Fusion read your file")); mark("fade", { sec: 0.4 });
      } },
    { name: "2-read", plan: 13, needs: ["read"], leaves: "answered",
      async start(r) { await openAt(id => "core/import/" + id)(r); await r.there(r.page.getByText("Fusion read your file").first()); },
      async run({ page, hold, to, click, clickThrough, glide, mark, sleep, settled, there, see, proof }) {
        const main = page.locator("main").first(), ask = question(page); await see("her headers", page.locator("thead th").filter({ hasText: "Work email" }).first());
        await glide("her file, read", null, 1, 1.3); await glide("to the headers", { x: 760, y: 400 }, 1.6, 1); await hold(0.7);
        await glide("across the headers", { x: 950, y: 400 }, 1.6, 1.8); await proof("Is Affectation the unit?", ask.getByText(/^Is Affectation/).first(), 1.3, { x: 940, y: 405 }, 1.7);
        const yes = ask.getByRole("button", { name: /^Yes/ }).first(); await see("Yes", yes); await to(yes, { sec: 0.7 }); await hold(0.4); await click("Yes", 0.9);
        // The others are answered off camera. Then the sentence and the Review button are in the same picture.
        for (let i = 0; !(await review(page).isVisible()); i++) { if (i > 8) throw new Error("questions remain"); await sleep(1500); const more = ask.getByRole("button", { name: /^(Yes|Day first)/ }).first(); if (await more.isVisible()) await more.click(); else await button(page, /questions? left/).click().catch(() => {}); }
        await there(review(page)); await main.evaluate(e => e.scrollTo({ top: 0, behavior: "instant" })); await sleep(700);
        const story = page.locator("section[aria-labelledby=fits-title]"); mark("fade", { sec: 0.3 }); await glide("out to the story", null, 1, 0.8);
        await proof("250 people in 5 divisions", story.locator("p").first(), 2.2, { x: 800, y: 432 }, 1.07); await see("5 divisions", story.getByText("5 divisions"));
        await see("Review 250 people and 39 units", page.getByRole("link", { name: "Review 250 people and 39 units" }));
        await to(review(page), { sec: 0.9 }); await hold(0.4); await clock(page, 0); // the chart waits, close on its top, for the camera
        await clickThrough("Review", async () => (await card(page, "Hédi Ben Ammar").isVisible()) && settled(), { linger: 0.2 });
      } },
    { name: "3-chart", plan: 9, needs: ["answered"],
      async start(r) { await openAt(id => "core/import/" + id)(r); await r.there(review(r.page)); await clock(r.page, 0); await review(r.page).click(); await r.there(card(r.page, "Hédi Ben Ammar")); },
      async run(r) {
        const { page, hold, move, glide, see, proof } = r; await see("Hédi Ben Ammar", card(page, "Hédi Ben Ammar"));
        await glide("out to the chart", null, 1, 0.5); await move(860, 24, 0.6); await hold(0.7, "Hédi Ben Ammar at the top"); // the cursor is parked before the chart moves
        await clock(page, slowed(r) * 0.6); await hold(2.9, "pulling back"); await clock(page, slowed(r)); for (const who of ["Hédi Ben Ammar", "Wiem Ben Ali"]) await see(who, card(page, who));
        await glide("the whole company", { x: 890, y: 420 }, 1.24, 2); await glide("to what is left to answer", await middle(asks(page)), 1.75, 1.2);
        await proof("Wiem, manager unknown", asks(page), 1.3, await middle(asks(page)), 1.85);
      } },
    { name: "4-fix", plan: 12, needs: ["answered"], leaves: "settled",
      async start(r) { await openAt(id => `core/import/${id}?step=review`)(r); await r.there(card(r.page, "Wiem Ben Ali")); await clock(r.page, slowed(r)); },
      async run(r) {
        const { page, hold, to, move, click, glide, mark, there, see, proof, hidden, sleep } = r, wiem = card(page, "Wiem Ben Ali"), ask = asks(page);
        await to(ask, { sec: 0.6 }); await hold(0.3); await click("Wiem, manager unknown", 0.2); await glide("the chart goes to her", null, 1, 0.8); const panel = page.getByRole("complementary", { name: "Wiem Ben Ali" }); await see("Wiem's panel", panel); await see("her card", wiem);
        await glide("to her panel", [panel], 1.4, 0.8); const nizar = panel.getByRole("button", { name: /Nizar Hammami/ }).first(); await see("Nizar Hammami, suggested", nizar); await to(nizar, { fx: 0.85, sec: 0.8 }); await hold(0.4, "Nizar Hammami?"); await click("Nizar Hammami", 0.4);
        await see("the answer, taken", panel.locator(".bg-success-subtle").first()); await glide("out to the chart", null, 1, 0.8);
        // Nizar's team opens folded, so she is inside his card: opening it shows her in her place. One framing from here on.
        const team = card(page, "Nizar Hammami").locator("button.oc-foot"), chip = panel.locator("dd").getByRole("button", { name: /Nizar Hammami/ });
        if (await hidden(team)) { await to(chip, { sec: 0.6 }); await click("her manager", 0.75); }
        await see("Nizar's team", team); await to(team, { sec: 0.7 }); await hold(0.2); await click("open his team", 0.9); await see("Wiem in Nizar's team", wiem);
        const at = await panel.boundingBox().catch(() => null), side = await page.getByRole("complementary", { name: "Nizar Hammami" }).boundingBox().catch(() => at); await move((side?.x ?? 1145) - 60, 640, 0.4);
        await proof("she joins the chart", wiem, 1.9, [card(page, "Nizar Hammami"), wiem], 1.65);
        await (await state()).settle(); await page.reload(); await there(bring(page)); await sleep(1500); await see("Bring in 249 people", button(page, /^Bring in 249/)); await clock(page, slowed(r)); mark("fade", { sec: 0.25 }); // the other three, off camera
        await glide("to the button", await middle(bring(page), 0.2, 2), 1.4, 0.8); await to(bring(page), { fx: 0.9, fy: 0.8, sec: 0.7 }); await hold(0.6, "Bring in 249 people");
      } },
    { name: "5-in", plan: 9, loading: true, needs: ["settled"], leaves: "in",
      async start(r) { await openAt(id => `core/import/${id}?step=review`)(r); await r.there(bring(r.page)); await r.sleep(2600); await clock(r.page, slowed(r)); },
      async run(r) {
        const { page, hold, move, to, click, glide, see, proof, aimed, committed } = r; await see("Bring in 249 people", button(page, /^Bring in 249/)); await to(bring(page), { fx: 0.9, fy: 0.8, sec: 0.2 });
        // From here on nothing can be taken back.
        await aimed("Bring in"); committed(); await click("Bring in", 0.1); await glide("out to the bubbles", null, 1, 0.7);
        await page.getByRole("heading", { name: /^Bringing in/ }).waitFor(); await move(860, 24, 0.4);
        const done = async () => { if (await page.getByRole("heading", { name: /^Bringing in stopped/ }).isVisible()) throw new Error("bringing in stopped partway"); return page.getByRole("heading", { name: "TMS Consult is in Fusion" }).isVisible(); };
        await until(r, done, 2.2, () => page.locator("[data-bubble=people] [data-num]").innerText().then(n => +n >= 190, () => false));
        await hold(0.8, "it lands"); const title = page.getByRole("heading", { name: "TMS Consult is in Fusion" }); await see("Invite your 249 people", page.getByRole("link", { name: /^Invite your 249/ })); await proof("TMS Consult is in Fusion", title, 3, { x: 768, y: 450 }, 1.08);
      } },
    { name: "6-invite", plan: 12, needs: ["in"], leaves: "invited",
      async start(r) { await openAt(id => `core/import/${id}?step=done`)(r); await r.there(r.page.getByRole("link", { name: /^Invite your 249/ })); await clock(r.page, slowed(r)); },
      async run(r) {
        const { page, hold, move, to, clickThrough, click, glide, settled, see, proof, aimed, committed } = r, invite = page.getByRole("link", { name: /^Invite your 249/ }), send = button(page, /^Send 249/);
        await to(invite, { sec: 0.6 }); await hold(0.3); await clickThrough("Invite your 249 people", async () => (await send.isVisible()) && settled(), { linger: 0.2 }); await see("Send 249 invitations", send); await glide("who gets it", null, 1, 0.9);
        const peek = page.getByRole("button", { name: "See it", exact: true }).last(); await to(peek, { sec: 0.6 }); await click("See it", 0.2); const mail = page.getByRole("dialog"); await see("the email", mail.locator("iframe").first());
        await hold(1.6, "the email in her blue"); await page.keyboard.press("Escape"); await hold(0.2);
        await glide("to the button", await middle(send, 0.3, 2), 1.4, 0.8); await to(send, { fy: 0.8, sec: 0.7 }); await hold(0.3);
        await aimed("Send 249 invitations"); committed(); await page.mouse.down(); const sent = page.getByText("249 invitations sent"), open = page.getByRole("dialog");
        await until(r, () => open.isVisible(), 3); await page.mouse.up(); await glide("out to the moment", null, 1, 0.7); await move(860, 24, 0.4);
        await until(r, () => sent.first().isVisible(), 1, () => sent.first().isVisible()); await proof("249 invitations sent", sent, 3, { x: 768, y: 432 }, 1.12);
      } },
  ],
};
