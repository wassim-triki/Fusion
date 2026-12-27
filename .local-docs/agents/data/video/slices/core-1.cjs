// Core HR, first part, in the user's order of 2026-12-25: her spreadsheet comes in, its problems are answered in order, the
// company is configured (roles, then the settings), back to Home, everyone is invited as a step of its own, Karim joins with
// the company's Microsoft account. Map 1.8 to 1.25 without the language. Replaces slices 3 and 4.
// It needs the video's own TMS Consult at "branded". What can't be taken back, in order: 1-drop (reading the file uses the
// free daily AI allowance), 4-in, 7-invite, 9-joins. Roles and settings can be filmed again until the invitations are out.
// Rehearsal in the `fresh` demo copy, without the import: node rehearse-core-1.mjs, then
//   REHEARSE=1 FRESH=fresh-16 node make.cjs core-1 --draft --low 5-roles 6-settings 7-invite 8-karim 9-joins 10-his
// (stops before Send; WHO is who joins). Restore the copy after it.
const fs = require("fs"), path = require("path");
const { button, tab, box, be, card, scenes } = require("../kit.cjs");
const TRY = !!process.env.REHEARSE, DOMAIN = TRY ? process.env.FRESH + ".tms-consult.test" : "tms-consult.test", BASE = TRY ? "http://localhost:3000/" : "http://tms-consult.localhost:3000/", MAIL = "http://localhost:8025";
const NADIA = "nadia.ferjani@" + DOMAIN, KARIM = (TRY ? process.env.WHO ?? "adem.feki" : "karim.belhadj") + "@" + DOMAIN, FIRST = KARIM[0].toUpperCase() + KARIM.slice(1).split(".")[0];
const WALK = path.resolve(__dirname, "../../demo-presets/.work/walkthrough"), BOOK = path.join(WALK, `TMS Consult - Headcount ${new Date().getFullYear()}.xlsx`), PHOTO = path.join(WALK, "Karim Belhadj.jpg");
const state = () => import("../state.mjs"), nadia = async r => { if (TRY) await require("../pretend-setup.cjs")(r.page, () => r.who === NADIA); await be(r, NADIA, BASE, { chart: true }); };
const guide = page => page.locator("section[aria-label^='Set up']").first(), zone = page => guide(page).locator("div.border-dashed").first();
const review = page => page.getByRole("link", { name: /^Review 250 people/ }), bring = page => button(page, /^Bring in \d/), question = page => page.locator("[data-slot=popover-content]").filter({ hasText: /question/ }).first();
const person = (page, name) => page.locator(`.oc-world [role=button][aria-label="${name}"]`).first(), panel = page => page.locator("aside[data-oc-overlay]").last();
const members = page => page.locator("[aria-label=HR]").filter({ has: page.getByRole("heading", { name: "Members" }) }).last();
const roles = page => page.locator("a[href*='role=']").filter({ hasText: /^HR/ }).first(), menuItem = (page, name) => page.getByRole("menuitemradio", { name }).or(page.getByRole("menuitem", { name })).first();
const nav = page => page.locator("aside[aria-label='Fusion navigation']"), link = (page, href) => nav(page).locator(`a[href="${href}"]`).first(), hello = page => page.locator("main h1").first();
const jobsTab = (page, name) => tab(page, new RegExp("^" + name + "\\s*\\d")).first();
// HOLD=1 goes through a scene and stops right before the click that can't be taken back.
const held = what => { if (process.env.HOLD) throw new Error(`held before ${what}: everything up to it worked`); };
const openImport = q => async r => { await nadia(r); await r.page.goto(BASE + "core/import/" + (await state()).memo().import + q); };
// `seen`: today's hello ("Khalil joins today") was already shown in the scene before, so it doesn't pop up again.
const settings = (where, seen) => async r => { await nadia(r); await r.page.goto(BASE + "core/settings/" + where); if (seen) { await r.there(link(r.page, "/core/settings/roles")); await r.sleep(2500); await r.page.goto(BASE + "core/settings/" + where); } await r.there(link(r.page, "/core/settings/roles")); };

// Waits off camera for something real, and stops as soon as the page says it went wrong.
async function arrive({ healthy, sleep }, ready, what, seconds) { for (const t = Date.now(); !(await ready()); await sleep(300)) { await healthy(true); if (Date.now() - t > seconds * 1000) throw new Error(what + " never came"); } }
// Films while something runs for real: up to `first` seconds of it, then a cut to where it is nearly over.
async function until({ hold, sleep, mark }, done, first, nearly) {
  for (let s = 0; !(await done()); s += 0.2) {
    if (s >= first && nearly) { for (let i = 0; !(await nearly()) && !(await done()); i++) { if (i > 2400) throw new Error("never finished"); await sleep(100); } mark("fade", { sec: 0 }); nearly = null; }
    if (s > first + 12) throw new Error("took too long on camera"); await hold(0.2);
  }
}
// The next settings page, by its own link in the sidebar: the sidebar is scrolled on screen when the link is out of sight.
async function reach(f, target) {
  const by = await target.evaluate(e => { let s = e.parentElement; while (s && s.scrollHeight <= s.clientHeight + 4) s = s.parentElement; if (!s) return 0; const a = e.getBoundingClientRect(), b = s.getBoundingClientRect(); return a.top < b.top + 8 || a.bottom > b.bottom - 8 ? Math.max(-s.scrollTop, Math.min(s.scrollHeight - s.clientHeight - s.scrollTop, a.top + a.height / 2 - b.top - b.height / 2)) : 0; });
  if (Math.abs(by) < 4) return;
  await f.move(130, 430, 0.6); const list = await target.evaluateHandle(e => { let s = e.parentElement; while (s.scrollHeight <= s.clientHeight + 4) s = s.parentElement; return s; }); await f.scroll(list, by, 0.7); await f.hold(0.1);
}
// The company's Microsoft sign-in on this laptop is Fusion's own test stand-in. In the recording browser only, it is laid out as
// a plain choice of account: his name, his work email, one press. Nothing asks for a password.
const picker = (page, email, name) => page.evaluate(([mail, who]) => {
  if (document.getElementById("pick")) return; const form = document.querySelector("input[name=email]").closest("form"); const set = (n, v) => { const i = form.querySelector(`[name=${n}]`); if (i) i.value = v; };
  set("email", mail); set("given_name", who.split(" ")[0]); set("family_name", who.split(" ").slice(1).join(" ")); for (const c of [...form.children]) c.style.display = "none"; document.querySelectorAll("h1,h2,p,small").forEach(e => { e.style.display = "none"; });
  document.documentElement.style.background = document.body.style.background = "#f2f2f2"; document.body.style.cssText += ";margin:0;min-height:100vh;display:grid;place-items:center;color:#1b1b1b;font-family:'Segoe UI',system-ui,sans-serif"; for (let e = form; e !== document.body; e = e.parentElement) e.style.cssText = "all:unset;display:block";
  form.style.cssText = "all:unset;display:block;box-sizing:border-box;width:440px;padding:44px;background:#fff;box-shadow:0 2px 6px #0003";
  const d = document.createElement("div"); d.id = "pick"; d.innerHTML = `<div style="display:flex;align-items:center;gap:8px;font-size:19px;font-weight:600;color:#5e5e5e"><span style="display:grid;grid-template-columns:10px 10px;gap:2px"><i style="height:10px;background:#f25022"></i><i style="height:10px;background:#7fba00"></i><i style="height:10px;background:#00a4ef"></i><i style="height:10px;background:#ffb900"></i></span>Microsoft</div>
    <div style="margin:18px 0 6px;font-size:24px;font-weight:600">Pick an account</div><div style="font-size:15px">to continue to Fusion</div>
    <button type="submit" id="account" style="all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:14px;width:calc(100% + 88px);margin:22px -44px 0;padding:14px 44px"><span style="display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#e1e8f5;font-weight:600"></span><span><b style="display:block;font-size:15px;font-weight:600"></b><span style="font-size:13px;color:#616161"></span></span></button>`;
  const [round, text] = d.querySelector("button").children; round.textContent = who.split(" ").map(w => w[0]).join(""); text.children[0].textContent = who; text.children[1].textContent = mail; const b = d.querySelector("button"); b.onmouseenter = () => { b.style.background = "#f2f2f2"; }; b.onmouseleave = () => { b.style.background = ""; }; form.append(d);
}, [email, name]);
async function mailOf(who) { const found = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + who)}`)).json(); for (const m of found.messages) { const { HTML } = await (await fetch(`${MAIL}/api/v1/message/${m.ID}`)).json(); if (/invite\/accept/.test(HTML)) return m.ID; } throw new Error("no invitation in the inbox for " + who.split("@")[0]); }

const all = [
  { name: "1-drop", plan: 7, needs: ["branded"], leaves: "read",
    async enter(r) { await nadia(r); await r.page.goto(BASE); await r.there(r.page.getByText("Choose the spreadsheet").first()); },
    async film(f) {
      const { page, rest, move, mark, there, see, slow, pace } = f; await see("the drop area", zone(page)); const b = await zone(page).boundingBox(), name = path.basename(BOOK); await rest(1, "Home, step 2");
      // The file comes in with the cursor.
      await page.evaluate(n => {
        const f = document.createElement("div"); f.id = "carried"; f.style.cssText = "position:fixed;left:0;top:0;z-index:9999;pointer-events:none;display:flex;align-items:center;gap:10px;padding:9px 14px 9px 10px;border-radius:12px;background:#fff;color:#22222c;font:600 13px system-ui;box-shadow:0 10px 30px #0003,0 0 0 1px #0001;transform:translate(-999px,0)";
        f.innerHTML = "<span style='display:grid;place-items:center;width:26px;height:30px;border-radius:5px;background:#1d6f42;color:#fff;font:800 13px system-ui'>X</span>"; f.append(n); document.body.append(f); addEventListener("mousemove", e => { window.__at = { x: e.clientX, y: e.clientY }; });
      }, name);
      let over = false; const follow = async () => { over = await page.evaluate(([l, t, r, d]) => {
        const m = window.__at ?? { x: -999, y: 0 }, z = document.querySelector("section[aria-label^='Set up'] div.border-dashed"), inside = m.x > l && m.x < r && m.y > t && m.y < d;
        document.getElementById("carried").style.transform = `translate(${m.x + 12}px,${m.y + 14}px)`; if (inside) z.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true })); return inside; }, [b.x, b.y, b.x + b.width, b.y + b.height]) || over; };
      await move(1500, 250, 0.4); const to = { x: b.x + b.width / 2, y: b.y + b.height * 0.62 }; await move(to.x, to.y, 1.3, follow); await follow(); await rest(0.3, "over the drop area"); if (!over) throw new Error("the file never came over the drop area");
      await page.evaluate(([data, n]) => {
        window.__gate = new Promise(ok => { window.__open = ok; }); document.getElementById("carried").remove(); const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0)), t = new DataTransfer(); t.items.add(new File([bytes], n, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
        document.querySelector("section[aria-label^='Set up'] div.border-dashed").dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: t }));
      }, [fs.readFileSync(BOOK).toString("base64"), name]);
      mark("click", { on: "let go", x: to.x, y: to.y }); await see("Reading 1 spreadsheet", page.getByText("Reading 1 spreadsheet")); await rest(1.4, "reading her spreadsheet");
      await page.evaluate(() => window.__open()); await arrive(f, async () => /core\/import\/[0-9a-f-]{36}/.test(page.url()), "the read file", 120); await there(page.getByText("Fusion read your file").first());
      (await state()).remember({ import: page.url().match(/import\/([0-9a-f-]{36})/)[1] }); mark("fade", { sec: 0 }); await slow(); await pace(); await see("Fusion read your file", page.getByText("Fusion read your file")); await rest(1, "her file, read");
    } },
  { name: "2-questions", plan: 17, cut: true, needs: ["read"], leaves: "answered",
    async enter(r) { await (await state()).startsToday(); await openImport("")(r); // three problems are enough for a film: the fourth is answered off camera
      await r.there(r.page.getByText("Fusion read your file").first()); await r.there(question(r.page)); },
    async film({ page, rest, press, open, see, pace, roll, move, sleep }) {
      // Each question in its turn, on its own column: Yes, Yes, Day first.
      let n = 0; for (; !(await review(page).isVisible()); n++) {
        if (n > 6) throw new Error("questions remain"); const ask = question(page); if (!(await ask.isVisible())) await press("the next question", button(page, /questions? left/), 0.6);
        const what = (await ask.innerText()).replace(/\s+/g, " ").slice(0, 90), yes = ask.getByRole("button", { name: /^(Yes|Day first)/ }).first(); console.log("  asked:", what); await see("question " + (n + 1), yes); await rest(0.7, "question " + (n + 1));
        await press("answer " + (n + 1), yes, 0.1, { sec: 0.55 }); for (let i = 0; i < 40 && (await ask.innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 90) === what && !(await review(page).isVisible()); i++) await rest(0.1); await rest(0.5);
      }
      if (!n) throw new Error("nothing was asked"); await see("250 people in 5 divisions", page.getByText("5 divisions").first()); await rest(0.4);
      await move(900, 560, 0.5); const far = await page.locator("main").first().evaluate(e => e.scrollHeight - e.clientHeight - e.scrollTop); await roll(far, Math.max(1.4, far / 650)); await rest(1, "what the file becomes"); await roll(-far, Math.max(1, far / 900)); await rest(0.2); await page.evaluate(() => window.__pace(0)); // the chart waits, close on its top, for the cut
      await open("Review 250 people and 39 units", review(page), person(page, "Hédi Ben Ammar")); await rest(2.8, "the whole company, before it comes in");
    } },
  { name: "3-problems", plan: 11, needs: ["answered"], leaves: "settled",
    async enter(r) { await (await state()).startsToday(); await openImport("?step=review")(r); await r.there(bring(r.page).or(button(r.page, /^Answer \d/)).first()); await r.sleep(2600); },
    async film({ page, rest, press, see }) {
      // Three, quickly: two on the chart with the jobs between them, then the page's own "Answer 1 question first" leads back to the chart.
      const pickOne = async (what, name) => { const b = button(page, name).first(); await see(what + ", in the bar", b); await press(what, b, 0.7, { sec: 0.5 }); };
      const answer = async (name, choice, why) => {
        const at = panel(page), pick = at.getByRole("button", { name: choice }).first(); await see(name, pick); await rest(0.4, why); const done = await at.locator(".bg-success-subtle").count(); await press(why + ", answered", pick, 0.1, { fx: 0.7, sec: 0.45 });
        for (let i = 0; (await panel(page).locator(".bg-success-subtle").count()) <= done && i < 80; i++) await rest(0.1); await see(why + ", taken", panel(page).locator(".bg-success-subtle").first()); await rest(0.35);
      };
      await rest(0.4); await pickOne("Ghassen", /^Ghassen · In twice/); await answer("Ghassen's panel", /Senior Site Engineer/, "Ghassen, in the file twice");
      const one = button(page, "Make them one job"); await pickOne("one job or two", /^One job or two/); await see("One job or two?", one); await rest(0.6, "84 job titles, sorted into families"); await press("Make them one job", one, 0.4, { sec: 0.5 });
      const back = button(page, "Answer 1 question first"); for (let i = 0; !(await back.isVisible()) && i < 60; i++) await rest(0.1); await press("Answer 1 question first", back, 0.7, { sec: 0.55 });
      await pickOne("Wiem", /^Wiem · Manager unknown/); await answer("Wiem's panel", /Nizar Hammami/, "Wiem, whose manager isn't known");
      for (let i = 0; !(await bring(page).isVisible()) && i < 80; i++) await rest(0.1); await see("Bring in 249 people", bring(page)); await rest(1, "the company, ready to come in");
    } },
  { name: "4-in", plan: 6, loading: true, needs: ["settled"], leaves: "in",
    async enter(r) { await openImport("?step=review")(r); await r.there(bring(r.page)); await jobsTab(r.page, "Jobs").click(); await r.sleep(900); await jobsTab(r.page, "People").click(); await r.there(person(r.page, "Hédi Ben Ammar")); await r.sleep(2600); }, // the chart as the scene before left it
    async film(f) {
      const { page, rest, at, move, click, see, aimed, committed, open } = f; await see("Bring in 249 people", button(page, /^Bring in 249/)); await at(bring(page)); await rest(0.3);
      await aimed("Bring in"); held("Bring in"); committed(); await click("Bring in", 0.1); await page.getByRole("heading", { name: /^Bringing in/ }).waitFor(); await move(860, 24, 0.5); const title = page.getByRole("heading", { name: "TMS Consult is in Fusion" });
      await until(f, async () => { if (await page.getByRole("heading", { name: /^Bringing in stopped/ }).isVisible()) throw new Error("bringing in stopped partway"); return title.isVisible(); }, 2.4, () => page.locator("[data-bubble=people] [data-num]").innerText().then(n => +n >= 190, () => false));
      await see("TMS Consult is in Fusion", title); await rest(2, "TMS Consult is in Fusion"); await open("Roles and settings", page.getByRole("link", { name: /^Roles and settings/ }), roles(page));
    } },
  { name: "5-roles", plan: 22, needs: ["in"], leaves: "roles",
    async enter(r) { if (!TRY) await (await state()).beforeSettings();
      // Filmed again, the company remembers that its roles were changed. Until she saves, this browser gets the answer as on the first visit ("2 of 4").
      let saved = false; await r.page.route(/\/api\/identity\/core-access\/roles(\/[0-9a-f-]+)?(\?.*)?$/, async route => { if (route.request().method() === "PUT") saved = true; if (saved || route.request().method() !== "GET") return route.continue();
        const answer = await route.fetch({ url: route.request().url().replace("tms-consult.localhost", "localhost") }).catch(() => null); // Node can't look up *.localhost
        if (!answer?.ok()) return route.continue().catch(() => {});
        const body = await answer.json(), at = body?.data ?? body; if (at && "lastChange" in at) at.lastChange = null; await route.fulfill({ response: answer, json: body }); });
      await settings("roles")(r); await r.there(roles(r.page)); }, // filmed in one go with 6-settings, which then skips its own enter
    async film({ page, rest, at, press, type, see, sleep, move }) {
      const first = page.locator("a[href*='role=']").filter({ hasText: /^Employees/ }).first(); await rest(0.6, "who can do what"); const a = await box(first), z = await box(roles(page)); await move(a.x, a.y, 0.6); await move(z.x, z.y, 1.5); // one steady move along the roles, to HR
      await press("HR", roles(page), 0.8, { sec: 0.1 }); const p = members(page); await see("HR's panel", p.getByRole("heading", { name: "HR" }).first()); await rest(0.7);
      await press("Members", p.getByRole("button", { name: /^Members/ }), 0.4); await press("A rule", menuItem(page, /A rule/), 0.4, { fx: 0.3, sec: 0.5 }); await press("Add a condition", button(page, /Add a condition/), 0.4, { fx: 0.3, sec: 0.5 }); await press("Unit", page.getByRole("menuitem", { name: "Unit", exact: true }), 0.4, { sec: 0.5 });
      const find = page.getByPlaceholder("Find a unit"); await find.waitFor(); await find.focus(); await type("HR Oper", 0.7); await see("HR Operations, found", page.getByRole("option", { name: /HR Operations/ }).first()); await rest(0.6); await page.keyboard.press("Enter"); await rest(0.3); await page.keyboard.press("Escape"); if (await page.locator("[role=menu]").count()) await page.keyboard.press("Escape");
      await see("whoever works in HR Operations", p.getByText("HR Operations").first()); await rest(0.9, "whoever works in HR Operations");
      const level = p.getByRole("button", { name: /with invitations and sign-in$/i }).first(); await level.evaluate(e => e.scrollIntoView({ block: "center", behavior: "instant" })); await press("Invitations and sign-in", level, 0.4); await press("See", menuItem(page, /^See/), 0.5, { fx: 0.3, sec: 0.5 });
      await press("Save", p.getByRole("button", { name: /^Save/ }), 0.2); const faces = p.locator("p", { hasText: /\d+ (others|more)/ }).first(); for (let i = 0; !(await faces.isVisible()) && i < 60; i++) await rest(0.1); await sleep(400);
      await faces.evaluate(e => e.scrollIntoView({ block: "center", behavior: "instant" })); await see("the people of HR", faces); await rest(1.5, "the people of HR, filled in"); const x = button(page, "Close").last(); if (await x.isVisible()) await press("close", x, 0.9, { sec: 0.6 });
    } },
  { name: "6-settings", plan: 25, needs: ["roles"], leaves: "settings",
    async enter(r) { if (!TRY) await (await state()).beforeSettings(); await settings("roles", true)(r); },
    async film(f) {
      const { page, rest, press, open, see, at, move } = f, go = async (name, href, seen) => { const l = link(page, "/core/settings/" + href); await reach(f, l); await open(name, l, page.getByText(seen).first(), { fx: 0.4 }); await rest(0.6, name); };
      await go("Changes and approvals", "approvals", "Kinds of change"); const wait = page.getByRole("switch", { name: "Job and unit: Waits for approval" }); await press("Job and unit waits", wait, 0.6); await see("it waits for approval", page.locator("label").filter({ has: wait }).getByText(/approve/).last()); await rest(1, "a change of job waits for HR");
      await go("Fields", "employee-fields", "Personal email"); await press("Add field", button(page, "Add field"), 0.5); await press("Skills", page.getByRole("dialog").getByRole("button", { name: "Skills" }), 0.9, { sec: 0.6 }); const seen = page.getByRole("combobox", { name: "Who sees Skills" }); await see("Skills, added", seen);
      await press("who sees Skills", seen, 0.4); await press("Managers and HR", page.getByRole("option", { name: "Managers and HR" }), 0.6, { fx: 0.3, sec: 0.5 }); await rest(0.9, "Skills, seen by managers and HR");
      await go("Sign-in", "sign-in", "Sign in with Microsoft"); await press("Sign in with Microsoft", page.getByRole("switch", { name: /Sign in with Microsoft/ }).first(), 0.8); await rest(0.9, "the company's Microsoft accounts");
      await go("AI", "ai", "Suggested goals"); for (const name of ["Suggested goals", "Review drafts"]) { const on = page.getByRole("switch", { name }).first(); if (await on.isChecked()) throw new Error(name + " was already on"); await f.rollTo(on, 0.55); await press(name, on, 0.7); if (!(await on.isChecked())) throw new Error(name + " didn't turn on"); }
      await rest(1, "what goes to AI");
    } },
  { name: "7-invite", plan: 24, needs: ["settings"], leaves: "invited",
    async enter(r) { await settings("ai", true)(r); },
    async film(f) {
      const { page, rest, at, press, open, see, move, mark, aimed, committed, type, roll, hidden, sleep, slow, pace } = f, send = button(page, /^Hold to invite/), who = n => page.getByRole("radio", { name: n }).first();
      // Back to the setup from its card at the foot of the sidebar.
      const foot = nav(page).getByRole("button", { name: /^Setting up/ }); await press("the setup's card", foot, 0.5); const steps = page.getByRole("dialog", { name: /^Setting up/ }), go = steps.getByRole("link", { name: "Invite people" }); await see("the steps", go); await rest(0.9, "three steps done, one to go");
      await open("Invite people", go, who(/Everyone/), { ready: () => send.isEnabled() }); await see("the invite step", send); await rest(1.3, "everyone, by division"); const all = await send.innerText();
      const differs = async (what, was) => { for (let i = 0; (await send.innerText()) === was && i < 40; i++) await rest(0.05); if ((await send.innerText()) === was) throw new Error(what + " changed nobody"); };
      await press("Managers first", who(/Managers first/), 0.5); await differs("Managers first", all); await rest(1.1, "only the managers");
      await press("Choose people", who(/Choose people/), 0.5); await rest(1, "or people by name"); // nobody chosen yet: the button says "Choose people"
      await press("Everyone", who(/Everyone/), 0.5); for (let i = 0; !(await send.isVisible()) && i < 40; i++) await rest(0.05); if ((await send.innerText({ timeout: 2000 })) !== all) throw new Error("not everyone again: " + await send.innerText());
      // Down just enough for the whole setup card, its bottom included.
      const whole = await page.locator("ol[aria-label='What happens']").evaluate(e => { let c = e; while (c.parentElement && !c.parentElement.matches("main") && c.parentElement.getBoundingClientRect().width < 1150) c = c.parentElement; const b = c.getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; }); console.log("  the setup card, from", whole.top, "to", whole.bottom);
      const down = Math.min(whole.bottom - 850, whole.top - 64); if (down > 0) await roll(down, 0.9); await rest(1.3, "what happens next"); if (await hidden(send)) throw new Error("the invite button went out of sight");
      // The answer waits, with the page's own clock stopped, so the whole celebration is filmed at its real speed.
      await at(send); await rest(0.3); await aimed("Send"); held("Send"); if (!TRY) committed(); await page.evaluate(() => { window.__came = false; window.__sent = new Promise(ok => { window.__land = ok; }); });
      const s = await box(send); mark("click", { on: "hold to invite", ...s }); await page.mouse.down(); const dialog = page.getByRole("dialog"); await until(f, () => dialog.isVisible(), 3); await page.mouse.up(); await move(1290, 700, 0.6); await rest(1.2, "sending");
      const cdp = await page.context().newCDPSession(page); await cdp.send("Animation.enable"); await cdp.send("Animation.setPlaybackRate", { playbackRate: 0 }); await page.evaluate(() => window.__pace(0));
      for (const t = Date.now(); !(await page.evaluate(() => window.__came)); await sleep(200)) if (Date.now() - t > 240000) throw new Error("the invitations never came back"); await slow(); await pace();
      await page.evaluate(() => { window.__land(); window.__sent = null; }); const sent = page.getByText(`${all.match(/\d+/)[0]} invitations sent`).first(); for (let i = 0; !(await sent.isVisible()) && i < 60; i++) await rest(0.05); await see("249 invitations sent", sent); await rest(2.6, "249 invitations sent");
      await press("Finish the setup", dialog.getByRole("button", { name: "Finish the setup" }), 0.8); await see("TMS Consult is set up", page.getByText(/ is set up$/).first()); await rest(1.8, "every step done");
      const home = page.getByRole("button", { name: "Go to your Home" }).or(page.getByRole("link", { name: "Go to your Home" })).first(); await open("Go to your Home", home, hello(page), { ready: async () => !(await home.isVisible()) }); await rest(1.6, "Nadia's Home");
    } },
  { ...card("8-karim", "Karim, manager", BASE), needs: ["invited"] },
  { name: "9-joins", plan: 9, needs: ["invited"], leaves: "karim", cut: true,
    async enter(r) {
      await be(r, null, BASE, { chart: true }); const { page } = r; await page.goto(`${MAIL}/view/${await mailOf(KARIM)}.html`); const a = page.getByRole("link", { name: "Set up your account" }); await a.waitFor(); await page.evaluate(() => { document.querySelectorAll("a[target]").forEach(a => a.removeAttribute("target")); });
      await a.evaluate(a => { let c = a; while (c.parentElement && c.parentElement.getBoundingClientRect().width < 900) c = c.parentElement; const b = c.getBoundingClientRect(); document.body.style.paddingTop = Math.max(0, (innerHeight - b.height) / 2 - b.top) + "px"; }); await r.sleep(500);
    },
    async film({ page, rest, open, press, see, cut, at, aimed, committed, settled }) {
      await rest(1.2, "his invitation"); const ms = button(page, /Continue with Microsoft/); await open("Set up your account", page.getByRole("link", { name: "Set up your account" }), ms); await rest(1.6, "the page knows him, his manager and his team");
      const full = KARIM.split("@")[0].split(".").map(w => w[0].toUpperCase() + w.slice(1)).join(" "), account = page.locator("#account"); await open("Continue with Microsoft", ms, account, { shape: () => picker(page, KARIM, full) });
      await rest(0.7, "his work account"); await at(account, { fx: 0.4 }); await rest(0.3); await aimed("his account"); held("joining"); committed();
      await cut("his account", hello(page), { ready: async () => new URL(page.url()).pathname === "/" && (await button(page, "Your menu").isVisible()) }); await rest(1, "his Home");
    } },
  // People first, unfilmed: today's hello ("Khalil joins today") pops up there once, not over his profile.
  { name: "10-his", plan: 31, needs: ["karim"],
    async enter(r) {
      if (TRY) await be(r, null, BASE, { chart: true }), r.who = "x", await be(r, KARIM, BASE);
      else { // he joined with Microsoft, so he has no password: he signs in the same way
        await (await state()).freshKarim(); await be(r, null, BASE, { chart: true }); const { page } = r; await page.goto(BASE + "auth/signin"); await r.sleep(4000); await button(page, /Continue with Microsoft/).click();
        await page.locator("input[name=email]").waitFor(); await r.sleep(800); await picker(page, KARIM, "Karim Belhadj"); await page.locator("#account").click(); await page.waitForURL(u => u.origin + "/" === BASE && !/^\/(auth|api)/.test(u.pathname), { timeout: 60000 }); r.who = KARIM;
      }
      await r.page.goto(BASE + "core/people"); await r.there(hello(r.page)); await r.sleep(4000); await r.page.goto(BASE); await r.there(hello(r.page));
    },
    async film({ page, rest, at, press, open, click, see, type, rollTo, roll }) {
      await rest(0.5);
      const menu = button(page, "Your menu"), mine = page.getByRole("menuitem", { name: "Your profile" }); await press("his menu", menu, 0.5); await press("dark mode", page.getByRole("switch", { name: "Dark mode" }), 0.8); await page.evaluate(() => sessionStorage.setItem("film-theme", "dark"));
      if (await mine.isVisible()) await page.keyboard.press("Escape"); await rest(1.4, "his Home, dark, for him only");
      await press("his menu again", menu, 0.4); await open("Your profile", mine, button(page, "Change photo"), { fx: 0.3 }); await rest(1.2, "his profile, already filled in");
      await press("Change photo", button(page, "Change photo"), 0.5); const choose = button(page, "Choose a photo"); await at(choose); const [files] = await Promise.all([page.waitForEvent("filechooser"), click("Choose a photo", 0.1)]); await files.setFiles(PHOTO); await page.getByText("Choose another").waitFor(); await rest(0.9, "his face");
      const large = () => page.evaluate(() => !document.querySelector("[role=dialog]") && [...document.querySelectorAll("main img")].some(i => i.complete && i.naturalWidth && i.getBoundingClientRect().width > 80));
      await open("Save photo", button(page, "Save photo"), hello(page), { ready: large }); await see("his job and his manager", hello(page)); await rest(1.3, "his face, his job, his manager");
      const about = page.locator("#profile-about"), write = about.getByRole("button", { name: /Write a few words/ }); await rollTo(write, 0.5); await press("Write a few words", write, 0.4); await type("I lead the Design Software team. Ask me about our drawing tools.", 1.8); await rest(0.4);
      await press("Save", about.getByRole("button", { name: "Save", exact: true }), 0.2); await see("his own words", about.getByText(/^.?I lead the Design/).first()); await rest(0.9, "in his own words");
      const add = about.getByRole("button", { name: "Add", exact: true }); await rollTo(add, 0.6); await press("add a skill", add, 0.4); await type("C#", 0.3); await rest(0.2); await page.keyboard.press("Enter"); await rest(0.2); await type("Team coaching", 0.7); await rest(0.2); await page.keyboard.press("Enter"); await rest(0.4);
      await press("Save skills", about.getByRole("button", { name: "Save", exact: true }), 0); await page.waitForFunction(() => { const a = document.querySelector("#profile-about"); return /Team coaching/.test(a.innerText) && !a.querySelector("input,textarea"); }); await rest(1, "his skills, in the field Nadia added");
      const sits = page.getByRole("heading", { name: /^Where .+ sits$/ }).first(); await rollTo(sits, 0.1, 2.2); await see("his job history", page.getByRole("heading", { name: "Job and history" }).first()); await rest(2.2, "where he sits, and his job history");
    } },
];
module.exports = {
  theme: "light", files: false, apps: ["core"], mouse: { x: 1210, y: 330 },
  warm: [{ as: NADIA, paths: ["", "core/import", "core/people", "core/profile", "invite/accept", ...["roles", "approvals", "employee-fields", "sign-in", "ai"].map(p => "core/settings/" + p)].map(p => BASE + p) }],
  scenes: scenes(all.map(s => TRY ? { ...s, needs: undefined, leaves: undefined } : s)),
};
