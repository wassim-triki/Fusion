// Slice 1: Fusion's team opens the company (map 1.1 to 1.4).
const EMAIL = "admin@fusionhr.app", COMPANY = "TMS Consult", ADMIN = "nadia.ferjani@tms-consult.test", PLATFORM = "http://localhost:3000/platform";
const remember = async next => (await import("../state.mjs")).remember(next);
const button = (page, name) => page.getByRole("button", { name, exact: true });
const hello = page => page.getByRole("heading", { level: 1, name: /good (morning|afternoon|evening)/i }), name = page => page.locator("#open-name"), waiting = page => page.getByText(/Waiting on Nadia/).first();

module.exports = {
  apps: ["platform"], warm: [{ as: EMAIL, paths: ["/platform", "/platform/open"] }],
  scenes: [
    { name: "1-sign-in", needs: ["none"],
      async start({ page, there }) { await page.goto("http://localhost:3000/"); await there(page.locator("input[type=email]")); await page.evaluate(() => document.activeElement?.blur()); },
      async run({ page, hold, to, click, clickThrough, type, cam, settled }) {
        const email = page.locator("input[type=email]"), pass = page.locator("input[type=password]"), pw = process.env.FUSION_LOCAL_PASSWORD;
      await hold(0.35);
      await to(email, { fx: 0.4, fy: 0.55, sec: 0.7 }); await click("email", 0.1);
      await type(EMAIL, 1.05, { 3: () => cam({ x: 1150, y: 432 }, 1.6, 0.8) });
      if ((await email.inputValue()) !== EMAIL) throw new Error("email did not stay");
      await to(button(page, "Continue"), { sec: 0.4 });
      await clickThrough("Continue", async () => (await pass.isVisible()) && settled(), { fade: 0.2 });
      await to(pass, { fx: 0.4, fy: 0.55, sec: 0.35 }); await click("password", 0.05);
      await type(pw, 0.55); await hold(0.1);
      await cam(null, 1, 0.75); await to(button(page, "Sign in"), { sec: 0.8 });
      await clickThrough("Sign in", async () => (await hello(page).isVisible()) && settled());
      } },
    { name: "2-home", needs: ["none"],
      async start({ page, signIn, there }) { await signIn(EMAIL); await there(hello(page)); },
      async run({ page, hold, move, to, clickThrough, cam, glide, scroll, settled }) {
      const main = page.locator("main").first();
      // The cursor waits in the page's right margin, so nothing lights up under it while the page moves.
      await move(1502, 500, 0.7); await hold(0.7, "home whole");
      await glide("home in", { x: 899, y: 300 }, 1.26, 1.5); await hold(1.0, "home greeting and cards");
      const by = await main.evaluate(m => {
        const text = /hidden/i, leaf = [...m.querySelectorAll("*")].filter(e => text.test(e.textContent) && ![...e.children].some(c => text.test(c.textContent))).pop();
        const list = [...m.querySelectorAll("h2,h3")].find(e => e.textContent.trim() === "Companies").getBoundingClientRect().top - 104;
        return Math.min(list, leaf ? leaf.getBoundingClientRect().top - innerHeight - 6 : 1e9); });
      await cam({ x: 899, y: 400 }, 1.26, 4.2); await scroll(main, by, 4.2); await hold(1.6, "home table");
      await glide("home out", null, 1, 1.3); await hold(0.4, "home before open");
      const openLink = page.getByRole("link", { name: "Open a company", exact: true }).last();
      await cam({ x: 1364, y: 24 }, 1.55, 1.2); await to(openLink, { sec: 1.2 }); await hold(0.5, "before Open a company");
      await clickThrough("Open a company", async () => (await name(page).isVisible()) && settled(), { linger: 0.45 });
      } },
    { name: "3-form", needs: ["none"], leaves: "opened",
      async start({ page, signIn, there }) { await signIn(EMAIL); await page.getByRole("link", { name: "Open a company", exact: true }).last().click(); await there(name(page)); },
      async run({ page, hold, move, to, click, clickThrough, type, cam, settled, mark }) {
      await cam(null, 1, 1.1);
      const tab = n => page.getByText(n, { exact: true }).last();
      await move(1240, 560, 1.1); await hold(1.7, "form whole");
      await cam({ x: 900, y: 330 }, 1.22, 1.1); await to(name(page), { fx: 0.35, fy: 0.55, sec: 1.0 }); await hold(0.15); await click("name", 0.25);
      await type(COMPANY, 1.2); await hold(1.1, "name typed");

      mark("4 modules");
      const ask = page.getByRole("switch", { name: /Ask Fusion/ }).or(page.getByRole("checkbox", { name: /Ask Fusion/ })).first();
      await cam({ x: 854, y: 440 }, 1.35, 1.1); await to(ask, { sec: 1.0 }); await hold(0.25); await click("Ask Fusion", 0.3); await hold(0.8, "Ask Fusion on");

      mark("5 Nadia");
      const mail = page.locator("form input[type=email]");
      await cam({ x: 854, y: 545 }, 1.35, 1.0); await to(mail, { fx: 0.5, fy: 0.55, sec: 0.8 }); await hold(0.15); await click("Nadia's email", 0.2);
      await type(ADMIN, 1.7); await hold(0.8, "email typed");

      mark("6 previews");
      await cam({ x: 1200, y: 330 }, 1.85, 1.0);
      for (const [n, sec] of [["Sign-in", 0.9], ["Invitation", 1.1], ["Insights", 0.9]]) {
        await to(tab(n), { sec: n === "Sign-in" ? 0.8 : 0.45 }); await hold(0.08); await click(n, 0.2); await hold(sec, n + " preview"); }

      mark("7 open it");
      const go = page.getByRole("button", { name: "Open TMS Consult and invite Nadia" });
      await cam({ x: 805, y: 600 }, 1.45, 1.4); await to(go, { sec: 1.4 }); await hold(0.6, "before Open TMS Consult");
      await clickThrough("Open TMS Consult", async () => (await waiting(page).isVisible()) && settled(), { linger: 0.45 });
      await remember({ id: new URL(page.url()).pathname.split("/").pop() });
      } },
    { name: "4-company", needs: ["opened"],
      async start({ page, signIn, there, company }) { await signIn(EMAIL); await page.goto(`${PLATFORM}/companies/${company.id}`); await there(waiting(page)); },
      async run({ page, hold, move, cam, glide }) {
      await cam(null, 1, 1.1);
      await move(1010, 640, 1.1); await hold(1.9, "company whole");
      await glide("company in", [waiting(page)], 1.4, 1.7, { dy: 40 }); await hold(2.6, "admin waiting"); await hold(1.1, "end");
      } },
  ],
};
