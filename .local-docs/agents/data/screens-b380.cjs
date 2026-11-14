// B-380/B-384/B-386 screens (dark, 1440×900) through :3000 as Carthage's administrator: Roles, the Manager role,
// Administrators and its add modal, Changes and approvals settings, Change history. Saves into plans/B-380-screens/;
// changes no product data (run role-for-invited.cjs first for the invited Manager).
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const OUT = "C:/Code/EY/Fusion/.local-docs/agents/plans/B-380-screens/";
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

    const shot = async (file) => { await settle(page); await page.screenshot({ path: OUT + file, fullPage: false }); console.log(file, page.url()); };
    const go = async (path) => page.goto("http://localhost:3000" + path, { timeout: 180000 });
    const only = process.argv.slice(2);
    const want = (file) => !only.length || only.some((name) => file.startsWith(name));
    if (want("01")) { await go("/core/settings/roles"); await shot("01-roles.png"); }
    if (want("02")) { await go("/core/settings/roles"); await settle(page); await page.getByRole("link", { name: /^Manager/ }).first().click(); await shot("02-role-manager.png"); }
    if (want("03") || want("04")) {
      await go("/core/settings/roles/administrators"); await shot("03-administrators.png");
      await page.getByRole("button", { name: "Add", exact: true }).click(); await shot("04-add-administrator.png");
    }
    if (want("05")) { await go("/core/settings/approvals"); await shot("05-approvals.png"); }
    if (want("06")) { await go("/core/settings/change-history"); await shot("06-change-history.png"); }
    await ctx.close();
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
