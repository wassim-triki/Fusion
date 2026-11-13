#!/usr/bin/env node
/**
 * B-479 closed (B-425, B-406): as Amira Khelifi, the administrator, and Mariam Gharbi, a manager, on the `midyear` preset,
 * dark 1440x900 through the shell: Goals › Company with the units that have no goal, and the 1:1s list. Writes
 * .local-docs/agents/plans/B-479-screens/*.png. Changes no data.
 * Usage: node .local-docs/agents/data/screens-b479-close.cjs [domain]
 */
const path_ = require("path");
const fs = require("fs");
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const helper = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");
const presets = require("./demo-presets.local.json");

const BASE = "http://localhost:3000";
const PASSWORD = process.env.FUSION_LOCAL_PASSWORD;
const DOMAIN = process.argv[2] ?? (presets.presets?.midyear ?? presets.midyear).domain;
const OUT = path_.join(__dirname, "..", "plans", "B-479-screens");
fs.mkdirSync(OUT, { recursive: true });

async function settled(page, settle = 2000) {
  await page.waitForTimeout(1500);
  await page.waitForFunction(
    () => !document.querySelector('[aria-busy="true"], .animate-pulse, [data-slot="skeleton"]'),
    null, { timeout: 60_000 },
  ).catch(() => {});
  await page.waitForTimeout(settle);
}

async function shoot(browser, who, shots) {
  const email = `${who}@${DOMAIN}`;
  const response = await helper.call("POST", "/api/identity/auth/login", { email, password: PASSWORD });
  if (response.status !== 200) throw new Error(`Sign-in failed for ${email}: ${response.status}`);
  const d = response.json.data;
  const auth = { accessToken: d.accessToken, refreshToken: d.refreshToken, accessTokenExpiration: d.accessTokenExpiration,
    user: { userId: d.userId, tenantId: d.tenantId ?? null, tenantMembershipId: d.tenantMembershipId ?? null,
      moduleEntitlements: d.moduleEntitlements ?? [], email: d.email, fullName: d.fullName, roles: d.roles,
      employeeId: d.employeeId ?? null, accessProfiles: d.accessProfiles ?? [], effectivePermissions: d.effectivePermissions ?? [],
      language: d.language, notificationPopups: d.notificationPopups, notificationSound: d.notificationSound } };
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await context.addCookies([{ name: "ey_hr_authenticated", value: "true", url: BASE }, { name: "NEXT_LOCALE", value: "en", url: BASE }]);
  await context.addInitScript(({ auth }) => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem("ey_hr_auth", JSON.stringify(auth));
  }, { auth });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).split("\n")[0]));
  for (const [name, path, act] of shots) {
    await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await settled(page, 2500);
    if (act) { await act(page); await page.waitForTimeout(800); }
    await page.screenshot({ path: path_.join(OUT, name) });
    console.log(`ok ${name} ${new URL(page.url()).pathname}${errors.length ? ` page errors: ${errors.join(" | ")}` : ""}`);
  }
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  await shoot(browser, "amira.khelifi", [["goals-units.png", "/performance/goals?tab=company", async (page) => { await page.evaluate(() => { const m = document.querySelector("main"); if (m) m.scrollTop = m.scrollHeight; }); }]]);
  await shoot(browser, "mariam.gharbi", [["one-on-ones.png", "/performance/one-on-ones"]]);
  await browser.close();
})().catch((error) => { console.log("FAIL", String(error).split("\n")[0]); process.exit(1); });