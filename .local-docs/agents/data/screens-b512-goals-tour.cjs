#!/usr/bin/env node
/**
 * B-512: the Goals tour on the `midyear` preset, dark 1440x900 through the shell. As Leila Baccouche (employee): its three
 * steps, the confirmation in the card (the save's signal is sent from the page, so no progress is recorded), the finish,
 * and step 1 in Arabic. As Hela Ben Amor (manager): her fourth step, her team's plans. Writes
 * .local-docs/agents/plans/B-512-screens/*.png, then clears both people's guidance through the product API.
 * Usage: node .local-docs/agents/data/screens-b512-goals-tour.cjs [domain]
 */
const path_ = require("path");
const fs = require("fs");
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const helper = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");
const presets = require("./demo-presets.local.json");

const BASE = "http://localhost:3000";
const PASSWORD = process.env.FUSION_LOCAL_PASSWORD;
const DOMAIN = process.argv[2] ?? (presets.presets?.midyear ?? presets.midyear).domain;
const OUT = path_.join(__dirname, "..", "plans", "B-512-screens");
const NONE = { guideHidden: false, toursOff: false, tours: {}, active: null };
fs.mkdirSync(OUT, { recursive: true });

async function signIn(browser, who, locale = "en") {
  const email = `${who}@${DOMAIN}`;
  const response = await helper.call("POST", "/api/identity/auth/login", { email, password: PASSWORD });
  if (response.status !== 200) throw new Error(`Sign-in failed for ${email}: ${response.status}`);
  const d = response.json.data;
  const auth = { accessToken: d.accessToken, refreshToken: d.refreshToken, accessTokenExpiration: d.accessTokenExpiration,
    user: { userId: d.userId, tenantId: d.tenantId ?? null, tenantMembershipId: d.tenantMembershipId ?? null,
      moduleEntitlements: d.moduleEntitlements ?? [], email: d.email, fullName: d.fullName, roles: d.roles,
      employeeId: d.employeeId ?? null, accessProfiles: d.accessProfiles ?? [], effectivePermissions: d.effectivePermissions ?? [],
      language: locale, notificationPopups: d.notificationPopups, notificationSound: d.notificationSound } };
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await context.addCookies([{ name: "ey_hr_authenticated", value: "true", url: BASE }, { name: "NEXT_LOCALE", value: locale, url: BASE }]);
  await context.addInitScript(({ auth }) => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem("ey_hr_auth", JSON.stringify(auth));
  }, { auth });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).split("\n")[0]));
  return { email, context, page, errors };
}

async function shot(who, name) {
  await who.page.waitForTimeout(900);
  await who.page.screenshot({ path: path_.join(OUT, name) });
  console.log(`ok ${name}${who.errors.length ? ` page errors: ${who.errors.join(" | ")}` : ""}`);
}

async function start(who) {
  await helper.call("PUT", "/api/identity/guidance", NONE, who.token);
  // Warm first: the tour gives a page a few seconds to draw its spots, not a cold compile.
  await who.page.goto(`${BASE}/performance/goals?tab=you`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await who.page.locator('[data-tour="goals.plan"]').waitFor({ timeout: 300_000 });
  await who.page.goto(`${BASE}/performance/goals?tab=you&tour=performance.goals`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await who.page.locator('[data-slot="tour-card"]').waitFor({ timeout: 60_000 })
    .catch(async (error) => { await who.page.screenshot({ path: path_.join(OUT, "fail.png") }); throw error; });
}

const next = (who) => who.page.locator('[data-slot="tour-card"] [data-tour-primary]').click({ timeout: 15_000 })
  .catch(async (error) => { await who.page.screenshot({ path: path_.join(OUT, "fail.png") }); throw error; });

(async () => {
  const browser = await chromium.launch();

  const leila = await signIn(browser, "leila.baccouche");
  await start(leila);
  await shot(leila, "1-plan.png");
  await next(leila);
  await shot(leila, "2-lanes.png");
  await next(leila);
  await shot(leila, "3-wait.png");
  await leila.page.evaluate(() => window.dispatchEvent(new CustomEvent("fusion:tour-step-done", {
    detail: { anchor: "goals.update-progress", item: "Close the year's audit findings", signal: "On track", meta: "7 of 12 findings" },
  })));
  await shot(leila, "4-did.png");
  await next(leila);
  await shot(leila, "5-finished.png");
  await leila.context.close();

  const arabic = await signIn(browser, "leila.baccouche", "ar");
  await start(arabic);
  await shot(arabic, "6-plan-ar.png");
  await arabic.context.close();

  const hela = await signIn(browser, "hela.ben.amor");
  await start(hela);
  await next(hela);
  await next(hela);
  await shot(hela, "7-team.png");
  await hela.context.close();

  for (const who of [leila, hela]) await helper.call("PUT", "/api/identity/guidance", NONE, who.token);
  await browser.close();
})().catch((error) => { console.log("FAIL", String(error).split("\n")[0]); process.exit(1); });
