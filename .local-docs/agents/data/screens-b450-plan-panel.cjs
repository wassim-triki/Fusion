#!/usr/bin/env node
/**
 * B-450 (a team member's plan as a wide panel, D-109): one screen live through the shell, dark, 1440x900. On the
 * `planning` preset (or the one named), Mariam Gharbi opens Team and Look at it on the first plan put forward to her;
 * the plan opens as the wide panel over Team. Writes .local-docs/agents/plans/B-450-screens/plan-panel.png.
 * Changes no data (nothing is approved or sent back).
 * Usage: node .local-docs/agents/data/screens-b450-plan-panel.cjs [preset]
 */
const path = require("path");
const fs = require("fs");
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const helper = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");
const presets = require("./demo-presets.local.json");

const BASE = "http://localhost:3000";
const PASSWORD = process.env.FUSION_LOCAL_PASSWORD;
const preset = (name) => (presets.presets?.[name] ?? presets[name]);
const OUT = path.join(__dirname, "..", "plans", "B-450-screens");
fs.mkdirSync(OUT, { recursive: true });

async function signIn(email) {
  const response = await helper.call("POST", "/api/identity/auth/login", { email, password: PASSWORD });
  if (response.status !== 200) throw new Error(`Sign-in failed for ${email}: ${response.status}`);
  const d = response.json.data;
  return { accessToken: d.accessToken, refreshToken: d.refreshToken, accessTokenExpiration: d.accessTokenExpiration,
    user: { userId: d.userId, tenantId: d.tenantId ?? null, tenantMembershipId: d.tenantMembershipId ?? null,
      moduleEntitlements: d.moduleEntitlements ?? [], email: d.email, fullName: d.fullName, roles: d.roles,
      employeeId: d.employeeId ?? null, accessProfiles: d.accessProfiles ?? [], effectivePermissions: d.effectivePermissions ?? [],
      language: d.language, notificationPopups: d.notificationPopups, notificationSound: d.notificationSound } };
}

async function settled(page, settle = 2000) {
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"], .animate-pulse, [data-slot="skeleton"]'), null, { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(settle);
}

(async () => {
  const p = preset(process.argv[2] || "planning");
  const auth = await signIn(`mariam.gharbi@${p.domain}`);
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await context.addCookies([{ name: "ey_hr_authenticated", value: "true", url: BASE }, { name: "NEXT_LOCALE", value: "en", url: BASE }]);
  await context.addInitScript(({ auth }) => { localStorage.setItem("theme", "dark"); localStorage.setItem("ey_hr_auth", JSON.stringify(auth)); }, { auth });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.log("page error:", String(error).split("\n")[0]));

  await page.goto(`${BASE}/performance/team`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await settled(page);
  const look = page.getByRole("link", { name: "Look at it" }).first();
  if (!(await look.count())) throw new Error("No plan waiting on Mariam's Team page");
  await look.click();
  await page.waitForSelector('[role="dialog"]', { timeout: 30_000 });
  await settled(page, 2500);
  console.log("url:", page.url());
  await page.screenshot({ path: path.join(OUT, "plan-panel.png") });
  console.log("ok plan-panel.png");
  await browser.close();
})().catch((error) => { console.log("FAIL", String(error).split("\n")[0]); process.exit(1); });
