#!/usr/bin/env node
/**
 * B-435, B-430 (Performance without the top bar's year, Settings › Values): as Amira Khelifi, the administrator, on the
 * `midyear` preset, dark 1440x900 through the shell: the Year page with its year picker open, Goals for last year
 * (its band), and Settings › Values. Writes .local-docs/agents/plans/B-435-screens/*.png. Changes no data.
 * Usage: node .local-docs/agents/data/screens-b435-bar-values.cjs [domain]   (default: the midyear preset's domain)
 */
const path_ = require("path");
const fs = require("fs");
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const helper = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");
const presets = require("./demo-presets.local.json");

const BASE = "http://localhost:3000";
const PASSWORD = process.env.FUSION_LOCAL_PASSWORD;
const DOMAIN = process.argv[2] ?? (presets.presets?.midyear ?? presets.midyear).domain;
const OUT = path_.join(__dirname, "..", "plans", "B-435-screens");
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
  const past = process.argv[3] ?? "cef552ef-3466-4673-925e-ebe5bc358b66";
  const browser = await chromium.launch();
  await shoot(browser, "amira.khelifi", [
    ["year-picker.png", "/performance", (page) => page.getByRole("button", { name: "Switch year" }).click()],
    ["goals-last-year.png", `/performance/goals?tab=company&cycle=${past}`],
    ["values.png", "/performance/settings/values"],
  ]);
  await browser.close();
})().catch((error) => { console.log("FAIL", String(error).split("\n")[0]); process.exit(1); });