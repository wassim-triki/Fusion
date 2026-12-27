// Slice 7: the end of the year (map 3.5 to 4.2), all in `lateyear`, as prepared on 24 Dec. Yasmine Hamdi writes from her year, Karim Belhadj,
// her manager, answers, Nadia Ferjani, HR, checks the ratings and lets the results out (choreography.md in the slice's folder).
// Nothing here can be taken back except by `demo-copy.mjs restore lateyear` and the whole preparation again. REHEARSE=1 answers every save itself.
// Off camera: the rest of both reviews (saved drafts), and six of the seven ratings kept. No scene asks the AI: her text is the AI's
// real answer of 25 Dec, kept in yasmine-draft.json, and the notes Fusion would look up for a question are left out.
const { BASE, be, scene, button } = require("./slice-5.cjs").help, LATE = n => n + "@" + (process.env.LATEYEAR ?? "lateyear-16") + ".tms-consult.test", YASMINE = LATE("yasmine.hamdi"), KARIM = LATE("karim.belhadj"), NADIA = LATE("nadia.ferjani");
const DRAFT = require("path").join(__dirname, "../../../.work/video/slice-7/yasmine-draft.json"), HERS = "performance/reviews/b693a758-8763-49a1-99c4-cde1099cd9c6", ROUND = "performance/reviews/rounds/50bf2d39-d599-4ed8-8b3f-1df6860e5d08/calibration";
const again = r => r.page.evaluate(k => window.__pace?.(k), r.rate), fade = (r, sec = 0.3) => r.mark("fade", { sec });
async function as(r, who) {
  await be(r, who); const { page } = r;
  await page.route(/\/api\/assistant\//, x => x.abort()); // no greeting bubble, no question to the AI
  await page.route(/\/year\/picks/, x => x.fulfill({ json: { data: [], errors: [], isSuccess: true } }));
  await page.route(/\/reviews\/[0-9a-f-]+\/draft$/, x => x.fulfill({ contentType: "application/json", path: DRAFT }));
  if (process.env.REHEARSE) await page.route(/\/api\/performance\//, x => x.request().method() === "GET" || /\/draft$/.test(x.request().url()) ? x.fallback() : (console.log("  stand-in for", x.request().method(), x.request().url().split("/api/")[1]), x.fulfill({ json: { data: { id: "00000000-0000-0000-0000-000000000000", version: 1 }, errors: [], isSuccess: true } })));
}
const title = require("./slice-6.cjs").title;
// The release goes on even if the film stops: the page stays open until the last result is out.
const letOut = page => page.route(/\/finalize$/, async x => { await new Promise(k => setTimeout(k, 400)); await x.fulfill({ json: { data: { version: 1, finalized: x.request().postDataJSON().reviewIds.map(reviewId => ({ reviewId })) }, errors: [], isSuccess: true } }); });

// The Fusion logo, read from the design system's own drawing, for the last second.
const LOGO = (() => { const t = require("fs").readFileSync(require("path").join(__dirname, "../../../../../Frontend/packages/ds/src/brand/fusion-logo.tsx"), "utf8"), [word, half] = [/WORDMARK =\s+"([^"]+)"/, /WORDMARK_HALF =\s+"([^"]+)"/].map(q => q.exec(t)[1]);
  return `<svg viewBox="-4 -80.3 373.29 93.69" width="440" id="logo"><g transform="translate(-16.52 -84.56) scale(4.13)"><path fill="#2E2E38" d="M12 2A8 8 0 0 0 12 18Z"/><path fill="#FFE600" d="M12 6A8 8 0 0 1 12 22Z"/></g><g transform="translate(97.48 0)"><path fill="#2E2E38" d="${word}"/><path fill="#FFE600" d="${half}"/></g></svg>`; })();

module.exports = {
  theme: "light", apps: ["core", "performance"], mouse: { x: 1535, y: 863 },
  scenes: [
    title("0-card", "The end of the year", YASMINE),
    { name: "1-her-review", plan: 13,
      async enter(r) { await as(r, YASMINE); await r.page.goto(BASE + HERS); await r.there(button(r.page, "Launch the new website")); await r.page.mouse.move(720, 640); },
      async film(r) {
        const { page, hold, to, move, click, cam, glide, see, proof, committed, there, sleep } = r, main = page.locator("main").first(), row = button(page, "Launch the new website"), field = page.getByRole("textbox", { name: "Launch the new website" });
        const ines = page.getByRole("button", { name: /^Feedback from Ines Mejri/ }), own = page.getByRole("button", { name: /^Your update, / }).first(), draft = button(page, "Draft from both"), send = page.getByRole("button", { name: /Send to Karim/ });
        await move(720, 640, 0.02); await cam({ x: 900, y: 330 }, 1.22, 0.02); await see("Your self-review", main.getByRole("heading", { name: "Your self-review" })); await hold(0.7, "her review"); await to(row, { sec: 0.5 }); await click("Launch the new website", 0.25); await see("what her year holds", ines); await cam({ x: 900, y: 520 }, 1.22, 0.7);
        await proof("Ines's answer, kept since August", ines, 1.1); await to(ines, { fx: 0.7, sec: 0.35 }); await click("Ines's answer", 0.3); await to(own, { fx: 0.5, sec: 0.45 }); await click("her own note", 0.3); await see("Draft from both", draft); await to(draft, { sec: 0.5 }); await click("Draft from both", 0.35);
        for (const t = Date.now(); !(await field.inputValue().catch(() => ""));) { await sleep(200); if (Date.now() - t > 30000) throw new Error("no draft"); } await sleep(1500); await again(r); fade(r);
        await proof("her year, in her words", field, 3, { x: 900, y: 540 }, 1.35); await cam({ x: 900, y: 520 }, 1.22, 0.5); await hold(0.5); await to(send, { sec: 0.65 }); committed(); await click("Send to Karim", 0.4); if (process.env.REHEARSE) return hold(1);
        const sent = main.getByRole("heading", { name: "Karim has your self-review" }); await there(sent); await main.evaluate(m => m.scrollTo({ top: 0, behavior: "instant" })); await page.mouse.move(1180, 430); await move(1180, 430, 0.02); await again(r); fade(r); await cam({ x: 900, y: 310 }, 1.3, 0.02); await proof("Karim has it", sent, 1.5);
      } },
    { name: "2-his-review", plan: 9,
      async enter(r) { await as(r, KARIM); await r.page.goto(BASE); await r.there(r.page.locator("main h1").first()); await r.page.mouse.move(1180, 300); },
      async film(r) {
        const { page, hold, to, move, click, clickThrough, scroll, cam, see, proof, committed, there } = r, main = page.locator("main").first(), bell = page.getByRole("button", { name: /notification/i }).first(), hers = main.getByText(/^“?I launched the new website/).first();
        await move(1180, 300, 0.02); fade(r); await cam({ x: 1200, y: 180 }, 1.8, 0.02); await see("his bell", bell); await to(bell, { sec: 0.4 }); await click("the bell", 0.25);
        const news = page.getByRole("dialog").getByRole("button", { name: /Yasmine Hamdi submitted/ }).first(); await proof("Yasmine's review is in", news, 1.1); await to(news, { fx: 0.4, sec: 0.35 }); await clickThrough("Yasmine's review", async () => await hers.isVisible()); await page.mouse.move(1290, 590); await move(1290, 590, 0.02); await again(r);
        await cam({ x: 900, y: 400 }, 1.22, 0.02); await proof("her words, on his page", hers, 1.1); const by = await main.evaluate(m => m.scrollHeight - m.clientHeight - m.scrollTop); await cam({ x: 900, y: 440 }, 1.22, 1); await scroll(main, by, 1.1);
        await proof("her picks beside his", main.getByText("Yasmine's own pick").first(), 1.2); const strong = main.getByRole("radio", { name: "Strong", exact: true }).last(), high = main.getByRole("button", { name: "High", exact: true }), send = main.getByRole("button", { name: "Send to calibration" });
        await to(strong, { sec: 0.5 }); await click("Strong", 0.35); await to(high, { sec: 0.4 }); await click("High", 0.3); await to(send, { sec: 0.45 }); committed(); await click("Send to calibration", 0.35); if (process.env.REHEARSE) return hold(1);
        await send.waitFor({ state: "detached", timeout: 30000 }); await r.sleep(2500); console.log("  after:", (await main.innerText()).replace(/\n+/g, " | ").slice(0, 400)); await main.evaluate(m => m.scrollTo({ top: 0, behavior: "instant" })); await page.mouse.move(1290, 590); await move(1290, 590, 0.02); await again(r); fade(r); await cam({ x: 900, y: 330 }, 1.25, 0.02); await see("submitted", main.locator("h1").first()); await hold(1.3, "submitted");
      } },
    { name: "3-fair", plan: 14,
      async enter(r) { await as(r, NADIA); await r.page.goto(BASE + "performance"); await r.there(r.page.getByRole("link", { name: "Open calibration" })); await r.page.mouse.move(1180, 640); },
      async film(r) {
        const { page, hold, to, move, click, clickThrough, type, cam, glide, see, proof, committed, there, sleep } = r, main = page.locator("main").first(), open = page.getByRole("link", { name: "Open calibration" }), change = button(page, "Change it");
        const pct = main.getByText("34%", { exact: true }).first(), top = main.locator("section", { hasText: "Karim's rating" }).last();
        await move(1180, 640, 0.02); fade(r); await cam({ x: 900, y: 420 }, 1.22, 0.02); await proof("7 ratings to check", main.getByRole("heading", { name: /7 ratings/ }), 1.9, { x: 900, y: 400 }, 1.3); await to(open, { sec: 0.5 });
        await clickThrough("Open calibration", async () => await change.isVisible() && await pct.isVisible()); await page.mouse.move(1180, 330); await move(1180, 330, 0.02); await again(r); await cam({ x: 900, y: 300 }, 1.22, 0.02); await see("the seven", main.getByText("7 ratings to check")); await hold(1, "the seven");
        await glide("down to Fatma", { x: 900, y: 510 }, 1.35, 0.8); await see("Outstanding", top); await proof("34% of her goals", pct, 1.7); await to(change, { sec: 0.5 }); await click("Change it", 0.35);
        const eff = main.getByRole("button", { name: "Effective", exact: true }).or(main.getByRole("radio", { name: "Effective" })).first(), why = main.getByRole("textbox", { name: "Why" }), ok = button(page, "Change to Effective");
        await cam({ x: 900, y: 560 }, 1.35, 0.5); await to(eff, { sec: 0.5 }); await click("Effective", 0.3); await see("Effective, beside 34%", pct); await hold(0.7, "Effective beside 34%"); await why.focus(); await type("Good year for the team, but only a third of the goals were reached.", 1.7);
        await to(ok, { sec: 0.45 }); committed(); await click("Change to Effective", 0.35); if (process.env.REHEARSE) return hold(1);
        const done = main.getByText("Changed to Effective").first(); await done.waitFor({ timeout: 30000 }); await sleep(1500); await page.mouse.move(1180, 330); await move(1180, 330, 0.02); await again(r); fade(r); await cam({ x: 900, y: 300 }, 1.22, 0.02); await proof("Fatma is settled", done, 1.4);
      } },
    { name: "4-release", plan: 8,
      async enter(r) { const { page } = r, main = page.locator("main").first(); await as(r, NADIA); if (process.env.REHEARSE) await letOut(page); await page.goto(BASE + "performance"); const go = button(page, "Release 196 results"); await r.there(go); await go.click(); await r.there(main.getByRole("button", { name: /^Hold to release/ })); await page.mouse.move(1000, 600); },
      async film(r) {
        const { page, hold, to, move, cam, see, proof, committed, mark } = r, main = page.locator("main").first(), press = main.getByRole("button", { name: /^Hold to release/ }), out = page.getByRole("dialog").getByRole("heading", { name: "196 results are out" }), running = main.getByText("Keep this page open until the count ends");
        await move(1000, 600, 0.02); fade(r); await cam({ x: 900, y: 330 }, 1.25, 0.02); await proof("196 results go out today", main.getByRole("heading", { name: /196 results/ }), 1.2); await to(press, { sec: 0.6 }); await r.aimed("Hold to release");
        committed(); mark("click", { on: "Hold to release", x: 1200, y: 325 }); await page.mouse.down();
        try {
          for (const t = Date.now(); !(await running.isVisible()) && Date.now() - t < 30000;) await hold(0.1);
          mark("saw", { saw: "the count" }); const pop = page.getByRole("dialog"); for (const t = Date.now(); !(await pop.isVisible()) && Date.now() - t < 150000;) await hold(0.1);
          await page.mouse.up(); await cam({ x: 768, y: 432 }, 1.45, 0.6); await hold(1.6);
        } finally { await page.mouse.up(); console.log("  out:", await out.waitFor({ timeout: 180000 }).then(() => true, () => false)); }
        await proof("196 results are out", out, 1.6);
      } },
    { name: "5-insights", plan: 9,
      async enter(r) { await as(r, NADIA); await r.page.goto(BASE + "core/insights/performance"); const win = button(r.page, "Win 20 new clients"), sheet = r.page.getByRole("dialog").last(); await r.there(win); await win.click(); await sheet.getByRole("button", { name: /Double the requests from our website/ }).click(); await sheet.getByRole("button", { name: /Launch the new website/ }).click(); await sheet.getByText("Go live").first().waitFor(); await sheet.getByRole("button", { name: "Close" }).click(); await sheet.waitFor({ state: "detached" }); await r.page.locator("main").first().evaluate(m => m.scrollTo(0, 0)); await r.page.mouse.move(1250, 560); },
      async film(r) {
        const { page, hold, to, move, click, scroll, cam, see, proof, there } = r, main = page.locator("main").first(), win = button(page, "Win 20 new clients"), sheet = page.getByRole("dialog").last(), his = sheet.getByRole("button", { name: /Double the requests from our website/ }), hers = sheet.getByRole("button", { name: /Launch the new website/ });
        await move(1250, 560, 0.02); fade(r); await cam({ x: 880, y: 330 }, 1.25, 0.02); await proof("196 people have their results, 84%", main.getByText(/196 people have their results/).first(), 1.6);
        const by = (await win.boundingBox()).y - 470; await cam({ x: 895, y: 440 }, 1.22, 0.9); await scroll(main, by, 0.9); await see("Win 20 new clients", win); await to(win, { fx: 0.45, sec: 0.45 }); await click("Win 20 new clients", 0.1); await cam({ x: 1230, y: 330 }, 1.6, 0.6); await his.waitFor(); await proof("14 clients, behind", sheet.getByText(/new clients now/).first(), 1.3);
        await cam({ x: 1230, y: 560 }, 1.6, 0.5); await to(his, { fx: 0.4, sec: 0.5 }); await click("Karim's goal", 0.1); await hers.waitFor(); await see("Karim's goal", sheet.getByRole("heading", { name: "Double the requests from our website" })).catch(() => {}); await hold(0.8, "Karim's goal"); await to(hers, { fx: 0.4, sec: 0.45 }); await click("Yasmine's website", 0.1);
        await cam({ x: 1230, y: 250 }, 1.6, 0.6); await proof("her website, 100%", sheet.getByText("Go live").first(), 1.5);
      } },
    { name: "6-reports", plan: 5,
      async enter(r) {
        const { page } = r; await as(r, NADIA); await page.goto(BASE + "core/insights/reports"); const saved = page.getByRole("link", { name: /Ratings by department/ }); await r.there(saved); await saved.click(); const day = button(page, "On a date").last(); await r.there(day);
        await day.click(); await page.getByRole("dialog").last().getByRole("button", { name: /December 25/ }).first().click(); await r.sleep(500); await page.keyboard.press("Escape"); await r.there(button(page, "Filter by Rating")); await page.mouse.move(900, 330);
      },
      async film(r) {
        const { page, hold, to, move, click, cam, see, proof, there, sleep } = r, main = page.locator("main").first(), chip = button(page, "Filter by Rating"), level = n => page.getByRole("option", { name: new RegExp("^" + n) }).or(page.getByRole("menuitemcheckbox", { name: n })).or(page.getByRole("checkbox", { name: n })).first();
        await move(900, 330, 0.02); fade(r); await cam({ x: 858, y: 300 }, 1.3, 0.02); await hold(0.6, "the report"); await to(chip, { sec: 0.4 }); await click("Rating", 0.2); await level("Outstanding").waitFor(); await see("the ratings", level("Outstanding")); await to(level("Outstanding"), { fx: 0.4, sec: 0.35 }); await click("Outstanding", 0.15); await to(level("Exceptional"), { fx: 0.4, sec: 0.3 }); await click("Exceptional", 0.1);
        await sleep(2500); await page.keyboard.press("Escape"); await sleep(1500); await again(r); fade(r); await proof("the strongest of the year", main.locator("h1,h2").first(), 1.2, { x: 858, y: 330 }, 1.3); await to(button(page, "Export"), { sec: 0.5 }); await hold(0.3);
      } },
    { name: "7-her-year", plan: 17,
      async enter(r) { await as(r, YASMINE); await r.page.mouse.move(1535, 863); await r.page.goto(BASE); await r.there(r.page.getByRole("link", { name: "Read it" }).first()); await r.page.mouse.move(1535, 863); await r.sleep(600); await r.page.mouse.move(760, 480); await r.sleep(900); },
      async film(r) {
        const { page, hold, to, move, click, clickThrough, scroll, cam, glide, see, proof, committed, sleep } = r, main = page.locator("main").first(), read = page.getByRole("link", { name: "Read it" }).first(), play = button(page, "Play my year"), ack = button(page, "Acknowledge"), strong = main.getByText("Strong", { exact: true }).first();
        await move(760, 480, 0.02); fade(r); await cam({ x: 900, y: 260 }, 1.25, 0.02); await proof("Your year-end review is out", main.getByText("Your Year-end review is out").first(), 1); await to(read, { sec: 0.45 }); await clickThrough("Read it", async () => await play.isVisible()); await page.mouse.move(1100, 700); await move(1100, 700, 0.02); await again(r);
        await cam({ x: 902, y: 440 }, 1.21, 0.02); await proof("Strong", strong, 1.5); await to(play, { sec: 0.5 }); /* each note stays about 1.35 s of film instead of 2.2, in the recording browser only */ await page.evaluate(stay => { const wait = window.setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms === 2200 ? stay : ms, ...a); }, process.env.REHEARSE ? 1320 : 1250 / r.rate); await click("Play my year", 0.1); await cam({ x: 900, y: 450 }, 1.24, 6);
        let played = 0; for (const t = Date.now(), stop = button(page, "Stop"); (await stop.isVisible()) && Date.now() - t < 120000; played += 0.1) await hold(0.1); console.log("  after the camera, her year played for", played.toFixed(1)); if (played < 4 || played > 20) throw new Error("her year is the wrong length, nothing acknowledged"); await hold(0.4); await proof("her website is live", main.getByText(/The new website is live/).first(), 1.1);
        await cam({ x: 902, y: 440 }, 1.21, 0.8); await scroll(main, await main.evaluate(m => m.scrollHeight - m.clientHeight - m.scrollTop), 1.4); await proof("What's next for her", main.getByRole("heading", { name: "What's next for you" }), 1.1); await to(ack, { sec: 0.5 }); committed(); await click("Acknowledge", 0.4);
        if (!process.env.REHEARSE) { const knows = main.getByText(/knows you read it on/).first(); if (await knows.waitFor({ timeout: 30000 }).then(() => 1, () => 0)) await proof("Karim knows she read it", knows, 0.9); else console.log("  no line after Acknowledge:", (await main.innerText()).replace(/\n+/g, " | ").slice(-300)); }
        await main.evaluate(m => m.scrollTo({ top: 0, behavior: "instant" })); await page.mouse.move(1535, 863); await move(1535, 863, 0.02); await sleep(1200); fade(r, 0.4); await cam({ x: 902, y: 400 }, 1.21, 0.02); await see("her year", strong); await glide("her year", { x: 900, y: 400 }, 1.24, 1.5);
      } },
    { name: "8-logo", plan: 2,
      async enter(r) { await as(r, YASMINE); await r.page.goto(BASE); await r.there(r.page.locator("main h1").first()); await r.page.evaluate(svg => { const d = document.createElement("div"); d.id = "card"; d.style.cssText = "position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:var(--background)"; d.innerHTML = svg; document.body.append(d); document.documentElement.style.cursor = "none"; }, LOGO); await r.page.mouse.move(1535, 863); },
      async film(r) { fade(r, 0.5); await r.cam(null, 1, 0.02); await r.see("the Fusion logo", r.page.locator("#logo")); await r.glide("the Fusion logo", { x: 768, y: 432 }, 1.06, 1.9); } },
  ].map(s => s.run ? s : scene(s)),
};
