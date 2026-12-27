// Slice 2: Nadia Ferjani, the administrator, gets in and makes the company hers (map 1.5 to 1.7). Light mode.
const path = require("path");
const EMAIL = "nadia.ferjani@tms-consult.test", BASE = "http://tms-consult.localhost:3000/", MAIL = "http://localhost:8025";
const LOGO = path.resolve(__dirname, "../../demo-presets/.work/walkthrough/TMS Consult logo.png");
const button = (page, name, exact = true) => page.getByRole("button", { name, exact });
const setUp = page => page.getByRole("link", { name: "Set up TMS Consult", exact: true });
const guide = page => page.locator("section[aria-label='Set up TMS Consult']"), closeTour = page => page.getByRole("button", { name: /close the tour/i });
const logoTile = page => guide(page).getByRole("button", { name: /^(Upload|Replace)$/ }).first();
const screens = page => page.getByRole("radiogroup", { name: "Screens" }).or(page.getByRole("group", { name: "Screens" })).or(page.getByRole("tablist", { name: "Screens" })).first();

// Her newest mail as the message alone: no inbox, no mail tool around it.
async function openMail(page) {
  const found = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + EMAIL)}`)).json();
  await page.goto(`${MAIL}/view/${found.messages[0].ID}.html`); await setUp(page).waitFor();
  await page.evaluate(() => document.querySelectorAll("a[target]").forEach(a => a.removeAttribute("target")));
  await setUp(page).evaluate(link => { // the message stands in the middle of the page
    let card = link; while (card.parentElement && card.parentElement.getBoundingClientRect().width < 900) card = card.parentElement;
    const b = card.getBoundingClientRect(); document.body.style.paddingTop = Math.max(0, (innerHeight - b.height) / 2 - b.top) + "px";
  });
}
// A point framed by the camera, wherever the page is scrolled to.
const middle = async (loc, fx = 0.5, fy = 0.5) => { const b = await loc.boundingBox(); return { x: b.x + b.width * fx, y: b.y + b.height * fy }; };

module.exports = {
  theme: "light", files: true, mouse: { x: 1180, y: 640 }, warm: [{ paths: [BASE, BASE + "activate-invitation"] }],
  scenes: [
    { name: "1-mail", needs: ["opened"],
      async start({ page, there }) { await openMail(page); await there(setUp(page)); },
      async run({ page, hold, to, clickThrough, cam, settled }) {
        await hold(1, "mail whole");
        await cam(await middle(setUp(page), 0.5, -1), 1.55, 1.4); await to(setUp(page), { fx: 0.62, sec: 1.4 }); await hold(0.5, "before Set up TMS Consult");
        await clickThrough("Set up TMS Consult", async () => (await page.locator("#password").isVisible()) && settled(), { linger: 0.4 });
      } },
    { name: "2-join", needs: ["opened"], leaves: "joined",
      async start({ page, there }) { await openMail(page); await setUp(page).click(); await there(page.locator("#password")); },
      async run({ page, hold, to, click, clickThrough, type, cam, settled }) {
        const pass = page.locator("#password"), again = page.locator("#confirmPassword"), job = page.locator("#jobTitle"), works = page.getByRole("switch"), go = button(page, "Create my account"), pw = process.env.FUSION_LOCAL_PASSWORD;
        await cam(null, 1, 0.9); await hold(2, "join whole");
        await cam([page.locator("#firstName"), go], 1.35, 1.2); await to(pass, { fx: 0.35, sec: 1.1 }); await click("password", 0.1); await type(pw, 0.6);
        await to(again, { fx: 0.35, sec: 0.4 }); await click("password again", 0.08); await type(pw, 0.6);
        await to(works, { sec: 0.6 }); await hold(0.15); await click("I work at TMS Consult", 0.5); await job.waitFor(); await to(job, { fx: 0.35, sec: 0.5 }); await click("job title", 0.12); await type("HR Manager", 0.9); await hold(0.4, "job title typed");
        if ((await job.inputValue()) !== "HR Manager") throw new Error("job title did not stay");
        await cam(null, 1, 1); await to(go, { sec: 1.1 }); await hold(0.4, "before Create my account");
        if (process.env.REHEARSE) throw new Error("rehearsal: stops before Create my account");
        await clickThrough("Create my account", async () => (await guide(page).isVisible()) && (await logoTile(page).isVisible()) && settled(), { linger: 0.4 });
      } },
    { name: "3-home", needs: ["joined"],
      async start({ page, signIn, there }) { await signIn(EMAIL, BASE); await there(logoTile(page)); },
      async run({ page, hold, move, to, click, cam, scroll, mark, sleep }) {
        const calm = await page.addStyleTag({ content: "[data-slot^=tour]{opacity:0!important}button[aria-label^=Edit]{pointer-events:none!important}" }); await page.addStyleTag({ content: "[data-slot=tour-finished]{display:none!important}" }); // the tour waits for the two still seconds, and nothing lights up under the resting cursor
        await page.mouse.move(1517, 560); await sleep(1800);
        await cam(null, 1, 0.8); await move(1517, 560, 0.8); await hold(1.6, "her Home whole");
        const card = page.locator("[data-slot=tour-card]"), next = page.locator("[data-tour-primary]");
        await card.waitFor({ state: "attached", timeout: 20000 }); await sleep(1200); await calm.evaluate(e => e.remove()); await next.waitFor(); await sleep(300); mark("fade", { sec: 0.3 });
        // The whole tour, briskly.
        for (let i = 1; await card.isVisible(); i++) {
          if (i > 9) throw new Error("the tour does not end");
          await hold(0.75, "tour " + i); await to(next, { sec: 0.4 }); await click("tour next " + i, 0); await sleep(1500); mark("fade", { sec: 0.2 });
        }
        const main = page.locator("main").first(), back = await main.evaluate(m => m.scrollTop); if (back) await scroll(main, -back, 0.6); // its last step scrolled down
        await hold(0.2);
        const steps = guide(page).locator("nav li");
        await cam(await middle(steps.first(), 0.9, 0.5), 1.6, 0.9, { name: "guide in" }); await to(steps.first(), { fx: 0.8, sec: 0.9 }); await hold(0.15);
        await cam(await middle(steps.last(), 0.9, 0.5), 1.6, 1.1, { name: "down the guide" }); await to(steps.last(), { fx: 0.8, sec: 1.1 }); await hold(0.25, "guide end");
      } },
    { name: "4-brand", needs: ["joined"], leaves: "branded",
      async start({ page, signIn, there, sleep }) { await signIn(EMAIL, BASE); await there(logoTile(page)); const c = closeTour(page); if (await c.waitFor({ timeout: 9000 }).then(() => true, () => false)) await c.click(); await sleep(800); },
      async run({ page, hold, move, to, click, clickThrough, type, cam, scroll, settled, mark, sleep }) {
        const main = page.locator("main").first(), scene = guide(page).locator("[data-brand-preview]").first(), box = () => screens(page).locator("xpath=ancestor::div[contains(@class,'bg-inlay')][1]");
        // Her logo.
        mark("logo");
        // The empty welcome line's hint ("Good to see you.") stays out of the picture.
        await page.addStyleTag({ content: "[data-brand-preview] [data-brand-part=welcome],[data-brand-spot][aria-label='Welcome line']{visibility:hidden!important}" });
        const top = (await button(page, "Save and continue").boundingBox()).y, by = Math.max(0, top - 118);
        await cam({ x: 975, y: 470 }, 1.15, 1.3); await scroll(main, by, 1.3);
        await to(logoTile(page), { sec: 0.9 }); await hold(0.35, "before logo"); await click("logo", 0.1);
        await page.locator("input[type=file]").first().setInputFiles(LOGO);
        const use = button(page, "Use this logo"); await use.waitFor(); await sleep(1200); mark("fade", { sec: 0.25 }); await hold(0.5, "place the logo");
        // Bigger, until its blue fills the frame.
        const size = page.getByRole("dialog").getByRole("slider"), bar = await size.locator("xpath=ancestor::*[@data-slot='slider'][1]").boundingBox();
        const v = await size.evaluate(e => ["aria-valuemin", "aria-valuemax", "aria-valuenow"].map(k => +e.getAttribute(k)));
        const knob = await middle(size); await move(knob.x, knob.y, 0.7); await hold(0.15); await page.mouse.down();
        await move(knob.x + (1.24 - v[2]) / (v[1] - v[0]) * bar.width, knob.y, 1); await page.mouse.up(); await hold(0.6, "logo filled");
        const now = +(await size.getAttribute("aria-valuenow")); console.log("  logo size", v.join(" "), "->", now); if (now < 1.15 || now > 1.4) throw new Error("the logo's size is off");
        await to(use, { sec: 0.8 }); await hold(0.2); await click("Use this logo", 0.7);
        const blue = page.getByRole("button", { name: /from your logo|from the logo/i }).first(); await blue.waitFor();
        await to(blue, { sec: 0.8 }); await hold(0.2); await click("her blue", 0.3); await hold(1.4, "screens turn blue");
        // Her sign-in page.
        mark("sign-in page");
        const edit = n => page.getByRole("button", { name: new RegExp("edit.*" + n, "i") }).first();
        const down = async () => { const b = await box().boundingBox(); return Math.max(0, b.y + b.height - 864 + 40); };
        const more = await down(); if (more > 4) { await cam({ x: 975, y: 470 }, 1.15, 1); await scroll(main, more, 1); }
        await to(edit("sign"), { fx: 0.3, fy: 0.4, sec: 0.8 }); await hold(0.2); await click("Sign-in screen", 0.3); await cam([box()], 1.33, 0.9); await hold(0.9);
        const spot = n => page.locator("[data-brand-spot][aria-label='" + n + "']").first(), tools = page.locator("[data-brand-tools]");
        await to(spot("Cover"), { fx: 0.5, fy: 0.75, sec: 0.8 }); await click("Cover", 0.5);
        const waves = tools.getByText("Waves", { exact: true }); await to(waves, { fy: -0.8, sec: 0.7 }); await hold(0.2); await click("Waves", 0.5);
        await to(tools.getByRole("button", { name: "Done", exact: true }), { sec: 0.5 }); await click("Done", 0.2); await hold(0.4, "her sign-in page");
        // What everyone reads first.
        mark("welcome");
        const tab = n => screens(page).getByText(n, { exact: true });
        await to(tab("Welcome"), { sec: 0.6 }); await hold(0.1); await click("Welcome", 0.6);
        await to(spot("Welcome message"), { fx: 0.3, sec: 0.6 }); await click("welcome message", 0.2);
        const text = page.locator("[data-brand-edit]"); await text.waitFor(); await page.keyboard.press("Control+A");
        await type("Welcome! Start with your profile, then meet your team.", 1.8); await hold(0.2);
        const b = await box().boundingBox(); await move(b.x + b.width * 0.6, b.y + b.height * 0.9, 0.5); await click("beside the message", 0.1); await hold(0.6, "her welcome");
        // Her invite email.
        mark("invite email");
        await to(tab("Invite email"), { sec: 0.6 }); await hold(0.1); await click("Invite email", 0.6);
        await to(spot("Email top"), { sec: 0.7 }); await click("Email top", 0.5);
        await to(tools.getByText("Colour band", { exact: true }), { fy: -0.8, sec: 0.6 }); await hold(0.15); await click("Colour band", 0.5); await to(tools.getByRole("button", { name: "Done", exact: true }), { sec: 0.4 }); await click("Done", 0.2); await hold(0.5, "her invite email");
        await to(tab("All screens"), { sec: 0.6 }); await hold(0.1); await click("All screens", 0);
        // The app keeps the tag of the screen last clicked, as if still pointed at: let go of it.
        await edit("sign").evaluate(e => e.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }))); await hold(0.5, "all her screens");
        // The same screens in the other languages, and back.
        mark("languages"); await cam([guide(page).getByText("English", { exact: true }).first(), box()], 1.18, 0.5);
        for (const [name, rest] of [["Français", 0.8], ["العربية", 0.8], ["English", 0.4]]) { await to(guide(page).getByText(name, { exact: true }).first(), { sec: 0.45 }); await click(name, 0); await hold(rest, "in " + name); }
        // The whole app turns blue.
        mark("save");
        const save = button(page, "Save and continue"), back = -(await main.evaluate(m => m.scrollTop));
        await cam(null, 1, 1.2); if (back) await scroll(main, back, 1.2);
        await to(save, { sec: 1 }); await hold(0.5, "before Save and continue");
        await clickThrough("Save and continue", async () => (await page.getByText("Choose the spreadsheet").first().isVisible()) && settled(), { linger: 0.4, fade: 0.5 });
        await hold(2, "Fusion in her blue"); await hold(1.5, "end");
      } },
  ],
};
