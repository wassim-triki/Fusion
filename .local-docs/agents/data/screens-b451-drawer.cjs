#!/usr/bin/env node
/**
 * B-451 (one goal drawer): screens live through the shell, dark, 1440x900. On the `midyear` preset (or the one named),
 * Aicha Bouazizi's goal with the most updates opened as the drawer over Goals, its newest update with a note opened in
 * place, then Update progress with the new entry on top of the updates.
 * Writes .local-docs/agents/plans/B-451-screens/*.png. Changes no data (the update is started, never saved).
 * Usage: node .local-docs/agents/data/screens-b451-drawer.cjs [preset]
 */
const path = require("path");
const fs = require("fs");
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const helper = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");
const presets = require("./demo-presets.local.json");

const BASE = "http://localhost:3000";
const PASSWORD = process.env.FUSION_LOCAL_PASSWORD;
const preset = (name) => (presets.presets?.[name] ?? presets[name]);
const OUT = path.join(__dirname, "..", "plans", "B-451-screens");
fs.mkdirSync(OUT, { recursive: true });

async function signIn(email) {
  const response = await helper.call("POST", "/api/identity/auth/login", { email, password: PASSWORD });
  if (response.status !== 200) throw new Error(`Sign-in failed for ${email}: ${response.status}`);
  const d = response.json.data;
  return { token: d.accessToken, auth: { accessToken: d.accessToken, refreshToken: d.refreshToken, accessTokenExpiration: d.accessTokenExpiration,
    user: { userId: d.userId, tenantId: d.tenantId ?? null, tenantMembershipId: d.tenantMembershipId ?? null,
      moduleEntitlements: d.moduleEntitlements ?? [], email: d.email, fullName: d.fullName, roles: d.roles,
      employeeId: d.employeeId ?? null, accessProfiles: d.accessProfiles ?? [], effectivePermissions: d.effectivePermissions ?? [],
      language: d.language, notificationPopups: d.notificationPopups, notificationSound: d.notificationSound } } };
}

async function settled(page, settle = 2000) {
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"], .animate-pulse, [data-slot="skeleton"]'), null, { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(settle);
}

(async () => {
  const p = preset(process.argv[2] || "midyear");
  const cycle = p.cycles.current.id;
  const aicha = await signIn(`aicha.bouazizi@${p.domain}`);
  const plan = await helper.call("GET", `/api/performance/cycles/${cycle}/plan`, undefined, aicha.token);
  const goals = plan.json?.data?.plan?.objectives ?? [];
  let best = null;
  for (const g of goals) {
    const pr = await helper.call("GET", `/api/performance/cycles/${cycle}/objectives/${g.id}/progress`, undefined, aicha.token);
    const n = pr.json?.data?.history?.length ?? 0;
    if (!best || n > best.n) best = { g, n };
  }
  if (!best) throw new Error("No goals in the plan");
  console.log(`goal: ${best.g.title} (${best.n} updates)`);

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await context.addCookies([{ name: "ey_hr_authenticated", value: "true", url: BASE }, { name: "NEXT_LOCALE", value: "en", url: BASE }]);
  await context.addInitScript(({ auth }) => { localStorage.setItem("theme", "dark"); localStorage.setItem("ey_hr_auth", JSON.stringify(auth)); }, { auth: aicha.auth });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.log("page error:", String(error).split("\n")[0]));

  await page.goto(`${BASE}/performance/goals?tab=you&cycle=${cycle}`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await settled(page);
  await page.locator("button span.type-narrative", { hasText: best.g.title }).first().click();
  await page.waitForSelector('[role="dialog"]', { timeout: 30_000 }).catch(() => console.log("no drawer opened"));
  await settled(page, 2500);

  const drawer = page.getByRole("dialog");
  const entry = drawer.locator("ol li button[aria-expanded]").first();
  if (await entry.count()) await entry.click();
  await page.waitForTimeout(600);
  await drawer.getByRole("heading", { name: "Updates" }).scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, "drawer-reading.png") });
  console.log("ok drawer-reading.png");

  const update = drawer.getByRole("button", { name: "Update progress" }).first();
  if (await update.isVisible().catch(() => false)) {
    await update.click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, "drawer-updating.png") });
    console.log("ok drawer-updating.png");
  } else console.log("no Update progress button");
  await browser.close();
})().catch((error) => { console.log("FAIL", String(error).split("\n")[0]); process.exit(1); });
