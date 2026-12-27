// Performance, third part: "The end of the year" (map 3.5 to 4.2), in `lateyear`. Yasmine writes her review, Karim answers, Nadia checks the
// ratings that stand out and lets the results out, then Yasmine reads hers.
// Before: the copy restored and prepared (../prepare-late-year.mjs says the order). Every save here is for good: 9 can be taken back on her
// review, the rest only by restoring and preparing again. One AI request, her draft, kept in draft.json: SAVED=1 plays it again with its real wait.
// WALK=1 answers every save itself, and shows calibration and the release as if they had been saved: nothing reaches Fusion.
// The lengths here are final: pace.cjs slows only the cursor. Fusion's own waits (the draft, the count, her year played) last what they really last.
const fs = require("fs"), path = require("path"), { button, side, be, card, scenes } = require("../kit.cjs");
const BASE = "http://localhost:3000/", WALK = !!process.env.WALK, SAVED = !!process.env.SAVED, NIL = "00000000-0000-0000-0000-000000000000", OUT = path.join(__dirname, "../../../.work/video/perf-3");
const LATE = n => n + "@" + (process.env.LATEYEAR ?? "lateyear-16") + ".tms-consult.test", YASMINE = LATE("yasmine.hamdi"), KARIM = LATE("karim.belhadj"), NADIA = LATE("nadia.ferjani");
const how = { hold900: true }, DARK = { theme: "dark", ...how }, hello = page => page.locator("main h1").first(), main = page => page.locator("main").first(), nav = (page, href) => page.locator(`aside a[href="${href}"]`).first();
const DRAFT = path.join(OUT, "draft.json"), ROUND = path.join(OUT, "round.txt"), REASON = "Good year for the team, but only a third of the goals were reached.";
const ok = data => ({ json: { data, errors: [], isSuccess: true } });

// In a walk: what was decided so far, laid over the real calibration and the real year.
const decided = new Map();
const guard = async page => {
  page.on("requestfailed", q => { if (/\/api\/(performance|core)/.test(q.url()) && !/stream|assistant/.test(q.url())) console.log("  failed:", q.method(), new URL(q.url()).pathname, q.failure()?.errorText); });
  if (WALK) page.on("response", a => { if (/\/notifications$/.test(new URL(a.url()).pathname)) console.log("  bell:", new URL(a.url()).pathname, a.status()); });
  if (!WALK) return;
  await page.route(/\/api\/performance\//, async x => {
    const q = x.request(), u = q.url().split("/api/")[1].split("?")[0], body = q.method() === "GET" ? null : q.postDataJSON();
    if (q.method() === "GET") {
      if (!decided.size || !/\/calibration$|\/cycles\/[^/]+\/year$/.test(u)) return x.fallback();
      const res = await x.fetch(), j = await res.json(), d = j.data;
      if (/calibration$/.test(u)) { for (const f of d.flagged) if (decided.has(f.reviewId)) f.decision ??= decided.get(f.reviewId); const left = d.flagged.filter(f => !f.decision).length; d.ready.count += d.toLookAt.count - left; d.toLookAt.count = left; guard.left = left; }
      else if (guard.left === 0 && d.nextMove) { const n = d.nextMove.release?.asRated ?? 189; Object.assign(d.nextMove, { kind: "release", to: "ResultsOut", canMove: true, blocker: null, affected: 196, roundId: d.nextMove.roundId ?? NIL }); d.nextMove.release = { asRated: n, asRatedFaces: [], stillWriting: 51, stillWritingFaces: [], roundVersion: 1, spread: [], examplePerson: null, exampleManager: null, ...d.nextMove.release, toLookAt: 0, lookedAt: Array.from({ length: 7 }, (_, i) => ({ employeeId: NIL, name: "x", from: "Outstanding", to: "Effective", kept: i > 0 })), reviewIds: Array.from({ length: 196 }, () => NIL) }; }
      return x.fulfill({ response: res, json: j });
    }
    console.log("  stand-in for", q.method(), u.slice(0, 110)); if (/\/draft$/.test(u)) return x.fallback();
    if (/\/decision$/.test(u)) { decided.set(u.split("/").at(-2), { rating: body.rating, kept: !body.reason, reason: body.reason, at: new Date().toISOString() }); return x.fulfill(ok({ reviewId: u.split("/").at(-2), rating: body.rating, decision: decided.get(u.split("/").at(-2)), released: false, version: 2 })); }
    if (/\/finalize$/.test(u)) { await new Promise(k => setTimeout(k, 600)); return x.fulfill(ok({ version: 1, finalized: body.reviewIds.map(reviewId => ({ reviewId })) })); }
    return x.fulfill(ok({ id: NIL, version: 1 }));
  });
};
const as = async (r, who, opt = how) => {
  await be(r, who, BASE, opt); if (r.guarded) return; r.guarded = true; const { page } = r; await guard(page);
  await page.route(/\/api\/assistant\//, x => x.abort()); // no greeting bubble, no question to the AI
  await page.route(/\/year\/picks/, x => x.fulfill(ok([]))); // what to mention for a question is looked up by the AI: never asked
  let asked = 0; await page.route(/\/reviews\/[0-9a-f-]+\/draft$/, async x => { console.log("  her draft:", WALK || SAVED ? "the kept one" : "asked", ++asked); if (asked > 1) return x.abort(); if (!WALK && !SAVED) return x.continue();
    return x.fulfill({ contentType: "application/json", body: fs.existsSync(DRAFT) ? JSON.parse(fs.readFileSync(DRAFT)).body : fs.readFileSync(path.join(OUT, "../slice-7/yasmine-draft.json"), "utf8") }); });
  // The film is slower than the clock. The draft and each batch of results are held on arrival, with the time they really took, until the film
  // has shown that long (__let); "Play my year" steps every 2.2 s of film (__play).
  await page.addInitScript(() => {
    if (window.__held) return; window.__held = []; const send = window.fetch, wait = window.setTimeout;
    window.fetch = async (...a) => { const t0 = Date.now(), r = await send(...a), u = String(a[0]?.url ?? a[0]).split("?")[0]; if (window.__free || !/\/(draft|finalize)$/.test(u)) return r;
      const body = await r.clone().text(); await new Promise(go => window.__held.push({ ms: Date.now() - t0, body, status: r.status, go })); return r; };
    window.__play = []; window.setTimeout = (f, ms, ...a) => ms === 2200 ? (window.__play.push(f), -window.__play.length) : wait(f, ms, ...a);
  });
};
// The next answer that has come in and is being held: how long it took, in seconds.
const held = async (page, sec = 60) => { await page.waitForFunction(() => window.__held.length, null, { timeout: sec * 1000 }); return page.evaluate(() => { const h = window.__held[0]; return { sec: h.ms / 1000, body: h.body, status: h.status }; }); };
const letGo = page => page.evaluate(() => window.__held.shift().go());
// A side panel scrolls by itself, not the page behind it.
const panelTo = async (r, el, at) => { const box = (await el.evaluateHandle(e => { let n = e.parentElement; while (n && !(n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; return n; })).asElement(); if (!box) return;
  const b = await el.boundingBox(), go = await box.evaluate((e, y) => Math.max(-e.scrollTop, Math.min(e.scrollHeight - e.clientHeight - e.scrollTop, y)), b.y + b.height / 2 - 864 * at); if (Math.abs(go) > 4) await r.scroll(box, go, 0.7 + Math.abs(go) / 500); };
const outRow = page => page.getByRole("dialog").getByRole("heading", { name: /^\d+ results are out$/ });

// The Fusion logo, read from the design system's own drawing.
const LOGO = (() => { const t = fs.readFileSync(path.join(__dirname, "../../../../../Frontend/packages/ds/src/brand/fusion-logo.tsx"), "utf8"), [word, half] = [/WORDMARK =\s+"([^"]+)"/, /WORDMARK_HALF =\s+"([^"]+)"/].map(q => q.exec(t)[1]);
  return `<svg viewBox="-4 -80.3 373.29 93.69" width="440" id="logo"><g transform="translate(-16.52 -84.56) scale(4.13)"><path fill="#2E2E38" d="M12 2A8 8 0 0 0 12 18Z"/><path fill="#FFE600" d="M12 6A8 8 0 0 1 12 22Z"/></g><g transform="translate(97.48 0)"><path fill="#2E2E38" d="${word}"/><path fill="#FFE600" d="${half}"/></g></svg>`; })();

module.exports = {
  theme: "light", apps: ["core", "performance"], mouse: { x: 1100, y: 560 },
  // Never a review that can be written: opening one would ask the AI. The empty id only builds the page.
  warm: [{ as: NADIA, paths: ["/", "/performance", `/performance/reviews/${NIL}`, `/performance/reviews/rounds/${NIL}/calibration`, "/core/insights/performance", "/core/insights/reports"] }],
  scenes: scenes([
    card("9-card", "The end of the year", BASE, how),
    { name: "9-her-review", plan: 42, still: 6, cut: true, loading: true,
      async enter(r) { await as(r, YASMINE); await r.page.goto(BASE); await r.there(hello(r.page)); },
      async film({ page, rest, press, open, move, see, committed, roll, rollTo, sleep }) {
        const m = main(page), start = m.getByRole("link", { name: "Start your self-review" }), row = m.getByRole("button", { name: "Launch the new website" }).first(), field = m.getByRole("textbox", { name: "Launch the new website" });
        await move(1100, 560, 0.02); await see("her review is open", m.getByText(/Your self-review is open/).first()); await rest(2.2, "her Home"); await open("Start your self-review", start, m.getByRole("heading", { name: "Your self-review" })); await rest(2.2, "her review");
        const ines = m.getByRole("button", { name: /^Feedback from Ines Mejri/ }).first(), own = m.getByRole("button", { name: /^Your update, / }).first(), draft = m.getByRole("button", { name: "Draft from both" });
        await press("Launch the new website", row, 0.7, { fx: 0.3 }); await ines.waitFor(); await rollTo(field, 0.55); await see("what her year holds", ines); await rest(3, "Ines's answer and her own note"); await press("Ines's answer", ines, 0.7, { fx: 0.6 }); await press("her own note", own, 0.8, { fx: 0.6 });
        await see("Draft from both", draft); await press("Draft from both", draft, 0.2); const h = await held(page); if (!WALK && !SAVED) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(DRAFT, JSON.stringify(h)); }
        console.log("  the draft took", h.sec.toFixed(1), "s, status", h.status, h.body.slice(0, 500)); if (h.status !== 200) throw new Error("no draft"); await rest(Math.max(1.2, (SAVED ? JSON.parse(fs.readFileSync(DRAFT)).sec : h.sec) - 0.2), "Fusion writes her draft"); await letGo(page);
        for (const t = Date.now(); !(await field.inputValue().catch(() => "")); await sleep(100)) if (Date.now() - t > 20000) throw new Error("the draft never showed"); await see("her year, in her words", field); await rest(5, "her draft");
        // Closed first: a goal still open when she sends shows no words on the page she lands on.
        await press("Done", m.getByRole("button", { name: "Done", exact: true }).first(), 0.6); await field.waitFor({ state: "detached" }); await m.getByText(/^“?I launched the new website/).first().waitFor(); await rest(2.2, "her words, in place"); // the row is one button laid over them, so see() calls them covered
        const overall = m.getByRole("heading", { name: "Your year overall" }); await rollTo(m.getByRole("heading", { name: "Rate your skills" }), 0.35, 4.4); await rest(1.8, "the rest, filled in before"); await rollTo(overall, 0.6, 1.2); await rest(1.2);
        const send = m.getByRole("button", { name: /Send to Karim/ }); await see("ready for Karim", m.getByText("Ready for Karim")); committed(); await press("Send to Karim", send, 0.8); if (WALK) return;
        const sent = m.getByRole("heading", { name: "Karim has your self-review" }); await sent.waitFor({ timeout: 30000 }); await rest(0.4); await roll(-1e5, 1.6); await see("Karim has it", sent); await rest(2, "Karim has it");
      } },
    card("10-karim", "Karim, manager", BASE, how),
    { name: "10-his-review", plan: 30, still: 5, cut: true,
      async enter(r) { await as(r, KARIM, DARK); const bell = r.page.waitForResponse(a => /\/performance\/notifications$/.test(new URL(a.url()).pathname) && a.ok(), { timeout: 60000 }); await r.page.goto(BASE); await bell; await r.there(hello(r.page)); },
      async film({ page, rest, press, open, move, see, committed, roll, rollTo }) {
        const m = main(page), bell = page.getByRole("button", { name: /notification/i }).first(), news = page.getByRole("dialog").getByRole("button", { name: /Yasmine Hamdi submitted/ }).first();
        await move(1100, 560, 0.02); await see("Karim's Home", hello(page)); await rest(1.2, "his Home"); await press("the bell", bell, 0.8); await see("Yasmine has sent hers", news); await rest(1.8, "Yasmine has sent hers");
        await open("Yasmine's review", news, m.getByRole("heading", { name: "Yasmine Hamdi" }).first(), { fx: 0.4 }); await see("her goals", m.getByText("Launch the new website").first()); await rest(4, "her words, on his page");
        await rollTo(m.getByText(/^Questions about Yasmine/).first(), 0.3, 1.6); await rest(2, "his answers"); await rollTo(m.getByText("Rate Yasmine's skills").first(), 0.25, 1.6); await see("her picks beside his", m.getByText("Yasmine's own pick").first()); await rest(3, "her picks beside his");
        const strong = m.getByRole("radio", { name: "Strong", exact: true }).or(m.getByRole("button", { name: "Strong", exact: true })).last(), high = m.getByRole("button", { name: "High", exact: true }).or(m.getByRole("radio", { name: "High", exact: true })).last(), send = m.getByRole("button", { name: "Send to calibration" });
        await rollTo(strong, 0.5, 0.8); await press("Strong", strong, 1); await press("High", high, 1.2); await rest(0.6, "his ratings"); committed(); await press("Send to calibration", send, 0.8); if (WALK) return;
        const sent = m.getByText(/^Sent on /).first(); await send.waitFor({ state: "detached", timeout: 30000 }); await rest(0.4); await roll(-1e5, 1.6); await see("sent", sent); await rest(1.8, "sent to calibration");
      } },
    card("11-nadia", "Nadia, HR", BASE, how),
    { name: "11-fair", plan: 52, still: 6, cut: true,
      async enter(r) { await as(r, NADIA); await r.page.goto(BASE); await r.there(nav(r.page, "/performance")); },
      async film({ page, rest, press, open, move, type, see, committed, rollTo, r }) {
        const m = main(page), go = m.getByRole("link", { name: "Open calibration" }), change = m.getByRole("button", { name: "Change it" }), fair = who => m.getByRole("heading", { name: new RegExp(`^Is .* fair for ${who}\\?$`) }), next = m.getByRole("button", { name: /^Next: / });
        await move(1100, 560, 0.02); await see("Nadia's Home", hello(page)); await rest(1, "her Home"); await open("Year", nav(page, "/performance"), go); await see("ratings to check", m.getByRole("heading", { name: /ratings to check/ }).or(m.getByText(/ratings to check/)).first()); await rest(2.4, "ratings to check before results go out");
        await open("Open calibration", go, fair("Fatma")); await see("why each one stands out", m.getByText(/left to check/)); await rest(3, "why each one stands out"); const goals = m.getByText("Goals reached", { exact: true }).first(); await rollTo(goals, 0.5, 1.2); await see("34% of the goals", m.getByText("34%", { exact: true }).first()); await see("Outstanding", m.getByText("Outstanding", { exact: true }).first()); await rest(4, "the top rating, a third of the goals");
        const eff = m.getByRole("button", { name: "Effective", exact: true }), why = m.getByRole("textbox", { name: "Why" }), save = m.getByRole("button", { name: "Change to Effective" });
        await press("Change it", change, 0.8); await press("Effective", eff, 0.8); await rest(1.6, "Effective beside 34%"); await press("the reason", why, 0.3, { fx: 0.3 }); await type(REASON, 3); await rest(1.6, "the reason"); committed(); await press("Change to Effective", save, 0.6);
        await next.waitFor({ timeout: 30000 }); await rollTo(fair("Fatma"), 0.42, 0.9); await see("changed", m.getByText("Changed to Effective").first()); await see("and why", m.getByText(new RegExp(REASON.slice(0, 30))).first()); await rest(3.2, "changed, with the reason");
        await press("Next", next, 0.7); await see("Rayen", fair("Rayen")); await rest(3.2, "Rayen, a low rating with the goals reached"); await press("Keep it", m.getByRole("button", { name: /^Keep / }).filter({ hasNotText: "all" }).first(), 0.6); await next.waitFor({ timeout: 30000 }); await rest(1.6, "Rayen, kept");
        await press("Next", next, 0.7); const all = m.getByRole("button", { name: /^Keep all \d+$/ }); await see("Thomas rates higher than the others", m.getByText(/rates higher than other managers/).first());
        const over = await all.evaluate(e => { let n = e.parentElement; while (n && !/auto|scroll/.test(getComputedStyle(n).overflowX)) n = n.parentElement; const a = e.getBoundingClientRect(), b = n?.getBoundingClientRect(); return b ? Math.max(0, a.right - b.right) : 0; }); if (over > 0) { console.log("  Keep all is cut by", over); for (let i = 0; i < 20; i++) { await all.evaluate((e, by) => { let n = e.parentElement; while (n && !/auto|scroll/.test(getComputedStyle(n).overflowX)) n = n.parentElement; n.scrollTo({ left: n.scrollLeft + by, behavior: "instant" }); }, (over + 12) * (Math.cos(Math.PI * i / 20) - Math.cos(Math.PI * (i + 1) / 20)) / 2); await rest(0.04); } }
        await rest(3.4, "one manager who rates higher"); await press("Keep all 4", all, 0.6); const none = m.getByText(/^All \d+ ratings checked$/); await none.waitFor({ timeout: 60000 }); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(ROUND, page.url());
        await m.getByRole("button", { name: /^Hold to release/ }).waitFor({ timeout: 60000 }); await rollTo(none, 0.2, 0.6); await see("nothing left to check", none); await rest(2.4, "nothing left to check");
      } },
    { name: "12-results", plan: 24, still: 5, minutes: 30,
      async enter(r) { await as(r, NADIA); await r.page.goto(fs.readFileSync(ROUND, "utf8")); await r.there(main(r.page).getByRole("button", { name: /^Hold to release/ })); },
      async film({ page, rest, at, open, see, committed, rollTo, mark, r }) {
        const m = main(page), hold = m.getByRole("button", { name: /^Hold to release/ }), running = m.getByText("Keep this page open until the count ends"); await rollTo(hold, 0.4, 0.8); await see("the results go out today", m.getByRole("heading", { name: /results go out today/ }).first()); await rest(2.6, "the results go out today");
        await at(hold); await r.aimed("Hold to release"); committed(); const b = await hold.boundingBox(); mark("click", { on: "Hold to release", x: b.x + b.width / 2, y: b.y + b.height / 2 }); await page.mouse.down(); let batches = 0, took = 0;
        // The count goes on to its last result even if the film stops.
        try {
          for (const t = Date.now(); !(await running.isVisible()); ) { await rest(0.1); if (Date.now() - t > 60000) throw new Error("the hold didn't start the release"); } await page.mouse.up(); await see("the count", running);
          for (;;) { const s = Date.now(); let h = null; while (!h && Date.now() - s < 60000) { h = await page.evaluate(() => window.__held[0] ? { sec: window.__held[0].ms / 1000, status: window.__held[0].status } : null); if (!h) { if (await outRow(page).isVisible()) break; await r.sleep(50); } } if (!h) break;
            if (h.status !== 200) throw new Error("a batch was refused: " + h.status); await rest(Math.max(0.1, h.sec), "batch " + ++batches); took += h.sec; await letGo(page); await r.sleep(30); }
        } finally { await page.mouse.up(); await page.evaluate(() => { window.__free = true; window.__held.splice(0).forEach(h => h.go()); }); console.log(`  ${batches} batches in ${took.toFixed(1)} s, out:`, await outRow(page).waitFor({ timeout: 300000 }).then(() => true, () => false)); }
        await see("the results are out", outRow(page)); await rest(3.2, "the results are out"); if (WALK) return;
        const go = page.getByRole("dialog"); await open("See the results", go.getByRole("link", { name: "See the results" }).or(go.getByRole("button", { name: "See the results" })).first(), m.getByText(/people have their results/).first()).catch(e => console.log("  LOOK AT the end of 12, the release itself is filmed:", e.message.slice(0, 300)));
      } },
    { name: "13-insights", plan: 34, still: 5,
      async enter(r) { await as(r, NADIA); await r.page.goto(BASE + "core/insights/performance"); await r.there(main(r.page).getByText(/people have their results/).first()); },
      async film({ page, rest, press, see, rollTo, roll, r }) {
        const m = main(page), win = m.getByRole("button", { name: /Win 20 new clients/ }).first(), sheet = page.getByRole("dialog").last(), his = sheet.getByRole("button", { name: /Double the requests from our website/ }), hers = sheet.getByRole("button", { name: /Launch the new website/ });
        await see("everyone has their results", m.getByText(/people have their results/).first()); await rest(3.6, "how the year went"); await rollTo(win, 0.5); await rest(1.2, "the company's goals"); await press("Win 20 new clients", win, 0.8, { fx: 0.4 }); await his.waitFor(); await see("where the goal stands", sheet.getByText(/new clients now/).first()); await rest(2.8, "where the goal stands");
        await panelTo(r, his, 0.6); await rest(0.8); await press("Karim's goal", his, 0.8, { fx: 0.4 }); await hers.waitFor(); await rest(2.2, "Karim's goal"); await panelTo(r, hers, 0.6); await press("Yasmine's website", hers, 0.8, { fx: 0.4 }); await see("her website, done", sheet.getByText("Go live").first()); await rest(3, "her website, done");
        await press("Close", sheet.getByRole("button", { name: "Close" }), 0.6); await sheet.waitFor({ state: "detached" }); const rated = m.getByRole("heading", { name: "How the ratings came out" }); await rollTo(rated, 0.15, 3); await see("how the ratings came out", rated); await rest(3.6, "how the ratings came out"); await roll(-1e5, 1.6);
      } },
    { name: "14-reports", plan: 26, still: 5,
      async enter(r) { await as(r, NADIA); await r.page.goto(BASE + "core/insights/performance"); await r.there(main(r.page).getByText(/people have their results/).first()); },
      async film({ page, rest, press, open, see, rollTo, sleep, r }) {
        const m = main(page), saved = m.getByRole("link", { name: /Ratings by department/ }).first(), chip = m.getByRole("button", { name: "Filter by Rating" }), title = m.locator("h1").first(), level = n => page.getByRole("option", { name: new RegExp("^" + n) }).or(page.getByRole("menuitemcheckbox", { name: n })).or(page.getByRole("checkbox", { name: n })).first();
        await open("Reports", page.locator('a[href="/core/insights/reports"]').last(), m.getByRole("heading", { name: "How many people work here?" }).or(m.getByText("How many people work here?")).first()); await rest(2.8, "her reports"); await rollTo(saved, 0.6, 1.8); await rest(1.6, "the saved ones"); await open("Ratings by department", saved, chip); await rest(2.4, "the ratings, by department");
        await press("Rating", chip, 0.6); await level("Outstanding").waitFor(); const before = await title.innerText(); await press("Outstanding", level("Outstanding"), 0.5, { fx: 0.4 }); await press("Exceptional", level("Exceptional"), 0.5, { fx: 0.4 }); await page.keyboard.press("Escape");
        for (const t = Date.now(); !/Outstanding or\s+Exceptional|Exceptional or\s+Outstanding/.test(await title.innerText()) || (await title.getAttribute("aria-busy")) === "true"; await sleep(150)) if (Date.now() - t > 40000) throw new Error("the report didn't follow: " + before + " / " + await title.innerText());
        await see("the highest rated", title); await rest(3, "the highest rated"); console.log("  the report:", (await title.innerText()).replace(/\s+/g, " ")); const names = m.locator("table").first(); await rollTo(names, 0.62, 2); await see("their names", names); await rest(3, "their names");
      } },
    card("15-yasmine", "Yasmine, software engineer", BASE, how),
    { name: "15-her-year", plan: 62, still: 6, cut: true,
      async enter(r) { await as(r, YASMINE); await r.page.goto(BASE); await r.there(r.page.getByRole("link", { name: "Read it" }).first()); },
      async film({ page, rest, press, open, move, see, committed, roll, rollTo }) {
        const m = main(page), play = m.getByRole("button", { name: "Play my year" }), stop = m.getByRole("button", { name: "Stop" }), strong = m.getByText("Strong", { exact: true }).first();
        await move(1100, 560, 0.02); await see("her review is out", m.getByText(/Your Year-end review is out/).first()); await rest(2.2, "her review is out"); await open("Read it", page.getByRole("link", { name: "Read it" }).first(), play); await see("Strong", strong); await rest(3.4, "Strong");
        await rollTo(play, 0.8, 0.8); await page.evaluate(() => { window.__play = []; }); await press("Play my year", play, 0.1); let n = 0; for (; n < 40 && await stop.isVisible(); n++) { await rest(n ? 2.2 : 2.1, "her year, note " + (n + 1)); if (!(await page.evaluate(() => { const f = window.__play.pop(); window.__play = []; f?.(); return !!f; }))) break; } console.log("  her year played in", n, "notes"); if (n < 3) throw new Error("her year didn't play"); await rest(1.6, "her year, whole");
        await rollTo(m.getByText("Karim's words").first(), 0.25, 1.6); await rest(4, "Karim's words"); await rollTo(m.getByRole("region", { name: "Your goals" }).or(m.locator("section[aria-label='Your goals']")).first(), 0.45, 1.6); await rest(1.8, "her goals"); const after = m.getByRole("heading", { name: "What's next for you" }), goal = m.getByRole("button", { name: "Make it a goal" }).first(), ack = m.getByRole("button", { name: "Acknowledge" }); await roll(1e5, 2); await see("what's next for her", after); await see("where Karim sees her grow", m.getByText("Where Karim sees you grow")); await rest(3.2, "what's next for her");
        committed(); await press("Make it a goal", goal, 0.6); if (WALK) { await press("Acknowledge", ack, 0.6); return; } const added = m.getByText("In your growth goals").first(); await added.waitFor({ timeout: 30000 }); await see("now one of her goals", added); await rest(1.8, "now one of her goals");
        await press("Acknowledge", ack, 0.6); const knows = m.getByText(/knows you read it on/).first(); await knows.waitFor({ timeout: 30000 }); await see("Karim knows she read it", knows); await rest(2.2, "Karim knows she read it"); await roll(-1e5, 2.4); await see("her year", strong); await rest(3, "her year");
      } },
    { name: "16-logo", plan: 3, still: 3, cut: true,
      async enter(r) { await as(r, YASMINE); await r.page.goto(BASE); await r.there(hello(r.page)); await r.page.evaluate(svg => { const d = document.createElement("div"); d.id = "card"; d.style.cssText = "position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:var(--background)"; d.innerHTML = svg; document.body.append(d); }, LOGO); await r.page.mouse.move(1535, 863); },
      async film({ page, see, glide, cam }) { await cam(null, 1, 0.02); await see("the Fusion logo", page.locator("#logo")); await glide("the Fusion logo", { x: 768, y: 432 }, 1.06, 2.8); } },
  ]),
};
