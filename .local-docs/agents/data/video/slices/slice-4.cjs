// REPLACED on 2026-12-25 by core-1.cjs (new order, no fades). Kept as the record of the old film; its stage names are no longer in state.mjs.
// Slice 4: Nadia Ferjani, the administrator, gives HR its role and its say, then Karim Belhadj, the manager, arrives
// (map 1.14 to 1.25). Light mode. Agreed with changes on 2026-12-25 (choreography.md in the slice's folder).
// Everything can be put back and filmed again (state.mjs) except scene 5, "Activate my account": once, for good.
const path = require("path");
const EMAIL = "nadia.ferjani@tms-consult.test", KARIM = "karim.belhadj@tms-consult.test", BASE = "http://tms-consult.localhost:3000/", MAIL = "http://localhost:8025";
const PHOTO = path.resolve(__dirname, "../../demo-presets/.work/walkthrough/Karim Belhadj.jpg");
const state = () => import("../state.mjs");
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });
const middle = async (loc, fx = 0.5, fy = 0.5) => { const b = await loc.boundingBox(); return { x: b.x + b.width * fx, y: b.y + b.height * fy }; };
const panel = page => page.locator("[aria-label=HR]").filter({ has: page.getByRole("heading", { name: "Members" }) }).last();
const go = page => button(page, "Activate my account"), hello = page => page.locator("main h1").filter({ hasText: "Karim" }).first();

// No message, tour or help button over what we read.
const calm = page => page.addInitScript(() => { const s = new CSSStyleSheet(); s.replaceSync("[data-sonner-toaster],[data-slot^=tour],button[aria-label*='Ask Fusion']{display:none!important}"); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; });
// Signs in as someone else, off camera.
async function be(r, email) {
  if (r.who === email) return; if (!r.who) await calm(r.page);
  await r.page.goto(BASE + "auth/signin").catch(() => {}); await r.page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await r.page.context().clearCookies();
  if (email) await r.signIn(email, BASE); r.who = email ?? "nobody";
}
async function openForm(r, typed) {
  await be(r, null); const found = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + KARIM)}`)).json(), { HTML } = await (await fetch(`${MAIL}/api/v1/message/${found.messages[0].ID}`)).json();
  r.mail = found.messages[0].ID; const link = /href="([^"]*invite\/accept[^"]*)"/.exec(HTML)[1].replaceAll("&amp;", "&");
  if (!typed) return; await r.page.goto(link); await r.there(r.page.locator("#password"));
  for (const id of ["#password", "#confirmPassword"]) await r.page.locator(id).fill(process.env.FUSION_LOCAL_PASSWORD);
}
// Each scene brings its own page, whether it is the first one filmed or not.
const scene = (s) => ({ ...s, async start(r) { await s.enter(r); r.ready = s.name; }, async run(r) { if (r.ready !== s.name) { await s.enter(r); await r.slow(); } r.ready = null; await s.film(r); } });
const settings = where => async r => { await be(r, EMAIL); await r.page.goto(BASE + "core/settings/" + where); };

module.exports = {
  theme: "light", files: true, apps: ["core"], mouse: { x: 860, y: 620 },
  warm: [{ as: EMAIL, paths: ["roles", "approvals", "employee-fields", "sign-in", "ai", "notifications"].map(p => BASE + "core/settings/" + p).concat(BASE + "core/profile", BASE + "invite/accept") }],
  scenes: [
    { name: "1-roles", plan: 9, needs: ["invited"], leaves: "roles",
      async enter(r) { await settings("roles?role=" + (await (await state()).hrRole()).id)(r); await r.there(panel(r.page)); },
      async film({ page, hold, to, move, click, type, glide, see, proof, sleep, mark }) {
        const p = panel(page); await see("HR's panel", p.getByRole("heading", { name: "HR" }).first()); await hold(0.7, "HR has nobody");
        await glide("to its members", { x: 1290, y: 260 }, 1.55, 0.8);
        await to(p.getByRole("button", { name: /^Members/ }), { sec: 0.5 }); await click("Chosen people", 0.25);
        await to(page.getByRole("menuitemradio", { name: /A rule/ }).or(page.getByRole("menuitem", { name: /A rule/ })).first(), { fx: 0.3, sec: 0.35 }); await click("A rule", 0.3);
        await to(button(page, /Add a condition/), { fx: 0.3, sec: 0.35 }); await click("Add a condition", 0.25);
        await to(page.getByRole("menuitem", { name: "Unit", exact: true }), { sec: 0.3 }); await click("Unit", 0.25);
        const find = page.getByPlaceholder("Find a unit"); await find.waitFor(); await find.focus(); await type("HR Oper", 0.5);
        const pick = page.getByRole("option", { name: /HR Operations/ }).first(); await see("HR Operations, found", pick); await hold(0.35); await page.keyboard.press("Enter"); await hold(0.15); // the cursor would close the list on its way
        await page.keyboard.press("Escape"); if (await page.locator("[role=menu]").count()) await page.keyboard.press("Escape"); await hold(0.35); await see("Unit is HR Operations", p.getByText("HR Operations").first());
        const save = p.getByRole("button", { name: /^Save/ }); await glide("out to Save", null, 1, 0.6); await to(save, { sec: 0.55 }); await hold(0.35); await click("Save", 0.15);
        const faces = p.locator("p", { hasText: /\d+ (others|more)/ }).first(); await faces.waitFor(); await sleep(900); mark("fade", { sec: 0.3 });
        await move(960, 640, 0.35); await proof("the seven of HR", faces, 1.9, { x: 1290, y: 290 }, 1.7);
      } },
    { name: "2-approvals", plan: 5, needs: ["roles"], leaves: "approvals",
      async enter(r) { await settings("approvals")(r); await r.there(r.page.getByText("Kinds of change")); },
      async film({ page, hold, to, move, click, glide, cam, see, proof, mark }) {
        const sw = page.getByRole("switch", { name: "Job and unit: Waits for approval" }), row = page.locator("label").filter({ has: sw }); mark("fade", { sec: 0.3 }); await cam({ x: 900, y: 330 }, 1.15, 0.02);
        await see("who approves", page.getByText("Who approves")); await glide("who approves", { x: 900, y: 330 }, 1.2, 0.8); await to(sw, { sec: 0.6 }); await hold(0.35); await click("Job and unit waits", 0.3);
        await row.getByText(/approve/).last().waitFor(); await move(1510, 300, 0.35); await proof("Nadia approves", row.getByText(/approves?$/).last(), 2, { x: 860, y: 335 }, 1.45);
      } },
    { name: "3-looks", plan: 7, needs: ["approvals"],
      async enter(r) { await settings("employee-fields")(r); await r.there(r.page.getByText("Personal email")); await r.page.mouse.move(6, 400); },
      async film({ page, move, there, see, cam, glide, mark }) {
        const one = async (what, at, z, sec) => { mark("fade", { sec: 0.3 }); await cam(at, z - 0.12, 0.02); await see(what, page.getByText(what).first()); await glide(what, at, z, sec); };
        await move(1500, 850, 0.02); const next = async (path, text) => { await page.goto(BASE + "core/settings/" + path); await there(page.getByText(text).first()); };
        await one("Personal email", { x: 800, y: 470 }, 1.6, 1.75);
        await next("sign-in", "Sign in with Microsoft"); await one("Sign in with Microsoft", { x: 885, y: 290 }, 1.9, 1.75);
        await next("ai", "Suggested goals"); await one("Suggested goals", { x: 900, y: 620 }, 1.65, 1.75);
        await next("notifications", "Your manager approved your plan"); await one("Your manager approved your plan", { x: 900, y: 560 }, 1.6, 1.75);
      } },
    { name: "4-invitation", plan: 8, needs: ["approvals"],
      async enter(r) {
        await openForm(r, false); const { page } = r; await page.goto(`${MAIL}/view/${r.mail}.html`); const link = page.getByRole("link", { name: "Set up your account" }); await link.waitFor();
        await page.evaluate(() => { document.querySelectorAll("a[target]").forEach(a => a.removeAttribute("target")); });
        await link.evaluate(a => { let card = a; while (card.parentElement && card.parentElement.getBoundingClientRect().width < 900) card = card.parentElement; const b = card.getBoundingClientRect(); document.body.style.paddingTop = Math.max(0, (innerHeight - b.height) / 2 - b.top) + "px"; }); await r.sleep(500);
      },
      async film({ page, hold, to, click, clickThrough, type, glide, cam, settled, see, proof, mark }) {
        const link = page.getByRole("link", { name: "Set up your account" }), pass = page.locator("#password"), again = page.locator("#confirmPassword"), pw = process.env.FUSION_LOCAL_PASSWORD;
        mark("fade", { sec: 0.3 }); await cam(await middle(link, 0.5, -2.2), 1.8, 0.02); await to(link, { fx: 0.7, sec: 0.7 }); await hold(0.3); await clickThrough("Set up your account", async () => (await pass.isVisible()) && settled(), { linger: 0.15 });
        await glide("out to the page that knows him", null, 1, 0.8); await see("Karim Belhadj, filled in", page.getByText("Karim Belhadj").first()); await proof("his manager and his team", page.getByText("Mourad Chebbi").first(), 1.7, { x: 768, y: 460 }, 1.1);
        await glide("to the form", { x: 1130, y: 480 }, 1.35, 0.6); await to(pass, { fx: 0.35, sec: 0.4 }); await click("password", 0.08); await type(pw, 0.45); await to(again, { fx: 0.35, sec: 0.35 }); await click("password again", 0.08); await type(pw, 0.45);
        await to(go(page), { sec: 0.5 }); await hold(0.4, "Activate my account");
      } },
    { name: "5-activate", plan: 3, loading: true, needs: ["approvals"], leaves: "karim",
      async enter(r) { await openForm(r, true); },
      async film({ page, hold, to, clickThrough, cam, glide, settled, aimed, committed, see }) {
        await cam({ x: 1130, y: 480 }, 1.35, 0.02); await to(go(page), { sec: 0.05 }); await hold(0.1);
        await aimed("Activate my account"); if (process.env.REHEARSE) throw new Error("rehearsal: stops before the click"); committed();
        await clickThrough("Activate my account", async () => new URL(page.url()).pathname === "/" && (await button(page, "Your menu").isVisible()) && settled(), { pending: 0.4, fade: 0.4 }); await glide("out to his Home", null, 1, 0.9); await see("Karim on his Home", hello(page)).catch(e => console.log("  LOOK:", e.message)); // the click is spent: a wrong name here must not lose the pictures
        await hold(0.8, "he is in");
      } },
    { name: "6-his", plan: 6, needs: ["karim"],
      async enter(r) { await (await state()).freshKarim(); await be(r, null); r.who = "x"; await be(r, KARIM); await r.there(hello(r.page)); },
      async film({ page, hold, to, click, move, cam, see }) {
        await cam(null, 1, 0.02); await to(button(page, "Your menu"), { sec: 0.6 }); await click("his menu", 0.3); const sw = page.getByRole("switch", { name: "Dark mode" }); await to(sw, { sec: 0.45 }); await hold(0.2); await click("dark", 0.9);
        await to(page.getByRole("menuitem", { name: /Language/ }), { sec: 0.35 }); await click("Language", 0.25); await to(page.getByRole("menuitem", { name: "العربية" }), { sec: 0.4 }); await hold(0.2); await click("العربية", 0.4);
        await page.waitForFunction(() => document.documentElement.dir === "rtl"); await move(768, 800, 0.4); await see("Arabic", page.locator("main h1, main h2").first()); await hold(1.5, "his Home in Arabic");
      } },
    { name: "7-photo", plan: 5, needs: ["karim"],
      async enter(r) { await (await state()).freshKarim(); await be(r, null); r.who = "x"; await be(r, KARIM); await r.page.goto(BASE + "core/profile"); await r.there(button(r.page, "Change photo")); },
      async film({ page, hold, to, click, move, glide, sleep, see, proof, cam, mark }) {
        mark("fade", { sec: 0.3 }); await cam(null, 1, 0.02); await hold(0.4); await to(button(page, "Change photo"), { sec: 0.5 }); await click("Change photo", 0.3); const choose = button(page, "Choose a photo"); await to(choose, { sec: 0.35 });
        const [picker] = await Promise.all([page.waitForEvent("filechooser"), click("Choose a photo", 0.1)]); await picker.setFiles(PHOTO); const save = button(page, "Save photo"); await page.getByText("Choose another").waitFor(); await hold(0.4, "his face");
        await to(save, { sec: 0.4 }); await click("Save photo", 0.1); await page.getByRole("dialog").waitFor({ state: "detached" }); await sleep(1200); mark("fade", { sec: 0.3 });
        await move(1500, 640, 0.35); await proof("Karim, his job, his manager", page.getByRole("heading", { name: "Karim Belhadj" }).first(), 2, { x: 800, y: 260 }, 1.3);
      } },
  ].map(scene),
};
