#!/usr/bin/env node
/**
 * B-516: the joiner's welcome and first week on the `midyear` preset, dark 1440x900 through the shell. Leila Baccouche
 * (employee): the welcome's three stops, the first-week card, the profile's photo tour; Mariam Gharbi (manager): her
 * team stop; Amira Khelifi (administrator): Settings › Brand › Welcome; Leila's hello in Arabic. Leaves Leila's and
 * Mariam's guidance cleared, so the welcome shows again for review.
 * Writes .local-docs/agents/plans/B-516-screens/*.png.
 * Usage: node .local-docs/agents/data/screens-b516-welcome.cjs [domain]
 */
const path_ = require("path");
const fs = require("fs");
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const helper = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");
const presets = require("./demo-presets.local.json");

const BASE = "http://localhost:3000";
const PASSWORD = process.env.FUSION_LOCAL_PASSWORD;
const DOMAIN = process.argv.slice(2).find((arg) => !arg.startsWith("--")) ?? presets.presets.midyear.domain;
const OUT = path_.join(__dirname, "..", "plans", "B-516-screens");
const NONE = { guideHidden: false, toursOff: false, tours: {}, active: null };
fs.mkdirSync(OUT, { recursive: true });

async function login(who) {
  const response = await helper.call("POST", "/api/identity/auth/login", { email: `${who}@${DOMAIN}`, password: PASSWORD });
  return response.status === 200 ? response.json.data : null;
}

async function signIn(browser, who, locale = "en") {
  const d = await login(who);
  if (!d) throw new Error(`Sign-in failed for ${who}@${DOMAIN}`);
  const auth = { accessToken: d.accessToken, refreshToken: d.refreshToken, accessTokenExpiration: d.accessTokenExpiration,
    user: { userId: d.userId, tenantId: d.tenantId ?? null, tenantMembershipId: d.tenantMembershipId ?? null,
      moduleEntitlements: d.moduleEntitlements ?? [], email: d.email, fullName: d.fullName, roles: d.roles,
      employeeId: d.employeeId ?? null, accessProfiles: d.accessProfiles ?? [], effectivePermissions: d.effectivePermissions ?? [],
      language: locale, notificationPopups: false, notificationSound: false } };
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await context.addCookies([{ name: "ey_hr_authenticated", value: "true", url: BASE }, { name: "NEXT_LOCALE", value: locale, url: BASE }]);
  await context.addInitScript(({ auth }) => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem("ey_hr_auth", JSON.stringify(auth));
  }, { auth });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).split("\n")[0]));
  return { token: d.accessToken, context, page, errors };
}

async function shot(who, name) {
  await who.page.waitForTimeout(1200);
  await who.page.screenshot({ path: path_.join(OUT, name) });
  console.log(`ok ${name}${who.errors.length ? ` page errors: ${who.errors.join(" | ")}` : ""}`);
}

const fail = (who) => async (error) => {
  await who.page.screenshot({ path: path_.join(OUT, "fail.png") });
  throw error;
};
const guidance = (who, body) => helper.call("PUT", "/api/identity/guidance", body, who.token);
const heading = (who, name) => who.page.getByRole("heading", { name }).waitFor({ timeout: 300_000 }).catch(fail(who));

(async () => {
  const browser = await chromium.launch();
  try {
    // Leila, an employee: the welcome's three stops, then the first week once she's put it off.
    const leila = await signIn(browser, "leila.baccouche");
    await guidance(leila, NONE);
    await leila.page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await heading(leila, /^Welcome to Fusion/);
    await shot(leila, "1-welcome-hello.png");
    await leila.page.getByRole("button", { name: "Meet your team" }).click();
    await shot(leila, "2-welcome-team.png");
    await leila.page.getByRole("button", { name: "See your first week" }).click();
    await shot(leila, "3-welcome-first-week.png");
    await guidance(leila, { ...NONE, tours: { "core.welcome": "closed" } });
    await leila.page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await heading(leila, "Your first week");
    await leila.page.getByRole("link", { name: "Add a photo" }).waitFor({ timeout: 300_000 }).catch(fail(leila));
    await shot(leila, "4-home-first-week.png");
    await leila.page.goto(`${BASE}/core/profile?tour=core.first-week.photo`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await leila.page.locator('[data-slot="tour-card"]').waitFor({ timeout: 120_000 }).catch(fail(leila));
    await shot(leila, "5-profile-photo-tour.png");
    await guidance(leila, NONE);
    await leila.context.close();

    // Mariam, a manager: her team stop.
    const mariam = await signIn(browser, "mariam.gharbi");
    await guidance(mariam, NONE);
    await mariam.page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await heading(mariam, /^Welcome to Fusion/);
    await mariam.page.getByRole("button", { name: "Meet your team" }).click();
    await shot(mariam, "6-welcome-manager-team.png");
    await guidance(mariam, NONE);
    await mariam.context.close();

    // Amira, the administrator: Settings › Brand › Welcome, then writing the message.
    const amira = await signIn(browser, "amira.khelifi");
    await amira.page.goto(`${BASE}/core/settings/brand`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await amira.page.getByRole("radio", { name: "Welcome" }).click({ timeout: 300_000 }).catch(fail(amira));
    await shot(amira, "7-brand-welcome.png");
    await amira.page.getByRole("button", { name: "Welcome message" }).click().catch(fail(amira));
    await shot(amira, "8-brand-welcome-writing.png");
    await amira.context.close();

    // Arabic: Leila's hello, mirrored.
    const ar = await signIn(browser, "leila.baccouche", "ar");
    await guidance(ar, NONE);
    await ar.page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await heading(ar, /Fusion/);
    await shot(ar, "9-welcome-hello-ar.png");
    await guidance(ar, NONE);
    await ar.context.close();
  } finally {
    await browser.close();
  }
})().catch((error) => { console.log("FAIL", String(error).split("\n")[0]); process.exit(1); });
