/**
 * B-395: screens of the demo's key moments, taken by `rehearse-demo-two-acts.mjs --screens` as it walks act 2 (each
 * moment exists only between two moves). Dark, 1440x900, through the shell, into .local-docs/agents/plans/B-395-screens/.
 * `shoot(email, address, file, prepare?)` signs in as the person, opens the address, lets it settle, runs `prepare(page)`
 * if given (a click), and saves the screen; `close()` ends the browser. Changes no data by itself.
 */
const path = require("path");
const fs = require("fs");
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const helper = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");

const BASE = "http://localhost:3000";
const OUT = path.join(__dirname, "..", "plans", "B-395-screens");
fs.mkdirSync(OUT, { recursive: true });
let browser = null;

async function settled(page, settle = 2000) {
  await page.waitForTimeout(1500);
  await page.waitForFunction(
    () => !document.querySelector('[aria-busy="true"], .animate-pulse, [data-slot="skeleton"]'),
    null, { timeout: 60_000 },
  ).catch(() => {});
  await page.waitForTimeout(settle);
}

async function shoot(email, address, file, prepare) {
  browser ??= await chromium.launch();
  const response = await helper.call("POST", "/api/identity/auth/login", { email, password: process.env.FUSION_LOCAL_PASSWORD });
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
  try {
    await page.goto(`${BASE}${address}`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await settled(page, 3000);
    if (prepare) {
      await prepare(page);
      await settled(page, 1500);
    }
    await page.screenshot({ path: path.join(OUT, file) });
    return file;
  } finally {
    await context.close();
  }
}

async function close() {
  if (browser) await browser.close();
  browser = null;
}

module.exports = { shoot, close };
