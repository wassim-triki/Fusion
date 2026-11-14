// B-374/B-385 screens (dark, 1440×900) through :3000 as Carthage's administrator: People cards filtered to Invited,
// the invite page, Changes and approvals. Saves into plans/B-374-screens/; changes no product data.
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const OUT = "C:/Code/EY/Fusion/.local-docs/agents/plans/B-374-screens/";
const PW = process.env.FUSION_LOCAL_PASSWORD;
const EMAIL = "amira.khelifi@example.test";
require("fs").mkdirSync(OUT, { recursive: true });

const settle = async (page) => { await page.waitForLoadState("networkidle", { timeout: 120000 }).catch(() => {}); await page.waitForTimeout(3000); };

(async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
    await ctx.addInitScript(() => { try { localStorage.setItem("theme", "dark"); } catch {} });
    const page = await ctx.newPage();
    await page.goto("http://localhost:3000/core/people", { timeout: 180000 });
    const cont = page.getByRole("button", { name: "Continue", exact: true });
    await cont.waitFor({ timeout: 180000 });
    await page.waitForTimeout(1500);
    for (let i = 0; i < 3; i++) {
      await page.getByLabel("Email").fill(EMAIL);
      await page.waitForTimeout(400);
      if ((await page.getByLabel("Email").inputValue()) === EMAIL) break;
    }
    await cont.click();
    const pw = page.getByLabel("Password");
    await pw.waitFor({ timeout: 60000 });
    await pw.fill(PW);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL(/\/core/, { timeout: 180000 });

    const shots = [
      ["01-people-invited.png", "/core/people?layout=cards&fusion=invited"],
      ["02-invite-people.png", "/core/people/invite"],
      ["03-changes.png", "/core/changes"],
    ];
    for (const [file, path] of shots) {
      await page.goto("http://localhost:3000" + path, { timeout: 180000 });
      await settle(page);
      await page.screenshot({ path: OUT + file });
      console.log(file, page.url());
    }
    await ctx.close();
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
