#!/usr/bin/env node
/**
 * B-514: the setup guide's hand-over and its finish on the `fresh` preset, dark 1440x900 through the shell, as Amira
 * Khelifi (administrator). The guide on Home with Brand's tour just finished; Brand's tour (logo, the logo in, colour,
 * save); Invite's and the year's first step; Today's arrivals, in English and Arabic.
 * Today's arrivals needs every step done, and `fresh` has no year: the browser is handed a year in the Performance
 * context for those two screens only (nothing is written). A few of the company's accounts sign in first through the
 * product API, so today's line has real sign-in times. Clears Amira's guidance at the end.
 * Writes .local-docs/agents/plans/B-514-screens/*.png.
 * Usage: node .local-docs/agents/data/screens-b514-setup-guide.cjs [domain]
 */
const path_ = require("path");
const fs = require("fs");
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const helper = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");
const presets = require("./demo-presets.local.json");

const BASE = "http://localhost:3000";
const PASSWORD = process.env.FUSION_LOCAL_PASSWORD;
const DOMAIN = process.argv.slice(2).find((arg) => !arg.startsWith("--")) ?? presets.presets.fresh.domain;
const OUT = path_.join(__dirname, "..", "plans", "B-514-screens");
const NONE = { guideHidden: false, toursOff: false, tours: {}, active: null };
const ARRIVING = ["mariam.gharbi", "omar.mansour", "leila.baccouche", "aicha.bouazizi", "khaled.sassi", "rim.mahjoub"];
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

async function open(who, url, spot) {
  // Warm first: a tour gives the page a few seconds to draw its spots, not a cold compile.
  await who.page.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  if (spot) await who.page.locator(`[data-tour="${spot}"]`).first().waitFor({ timeout: 300_000 }).catch(fail(who));
}

async function tour(who, url, id, spot) {
  await open(who, url, spot);
  await who.page.goto(`${BASE}${url}?tour=${id}`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await who.page.locator('[data-slot="tour-card"]').waitFor({ timeout: 60_000 }).catch(fail(who));
}

const next = (who) => who.page.locator('[data-slot="tour-card"] [data-tour-primary]').click({ timeout: 15_000 }).catch(fail(who));
const skip = (who) => who.page.locator('[data-slot="tour-card"] button', { hasText: /^(Skip|تخطَّ|تخط|Passer)/ }).first().click({ timeout: 15_000 }).catch(fail(who));
const done = (who, anchor) => who.page.evaluate((anchor) => window.dispatchEvent(new CustomEvent("fusion:tour-step-done", { detail: { anchor } })), anchor);

/** A year in the Performance context and a brand colour, for the browser only: every setup step reads as done. */
async function withYear(who) {
  await who.page.route(/\/api\/identity\/tenant-context\/tenant-summary/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (body?.data && !body.data.logoUrl && !body.data.brandColor) body.data.brandColor = "#f4c414";
    await route.fulfill({ response, json: body });
  });
  await who.page.route(/\/api\/performance\/context(\?|$)/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    const year = { version: 1, id: "00000000-0000-0000-0000-0000000000b5", name: "FY2027", description: null,
      startDate: "2026-12-01", endDate: "2027-11-30", planningDeadline: "2026-12-31", state: "Draft", activatedAt: null };
    if (body?.data && !body.data.cycles?.length) body.data.cycles = [year];
    await route.fulfill({ response, json: body });
  });
}

(async () => {
  const arrived = [];
  for (const who of ARRIVING) if (await login(who)) arrived.push(who);
  console.log(`signed in today: ${arrived.join(", ") || "nobody"}`);

  const browser = await chromium.launch();
  const amira = await signIn(browser, "amira.khelifi");
  if (process.argv.includes("--open")) {
    await guidance(amira, NONE);
  } else {
  const set = await guidance(amira, { ...NONE, tours: { "core.brand": "finished" } });
  if (set.status !== 200) throw new Error(`guidance ${set.status}`);

  await open(amira, "/", null);
  await amira.page.getByRole("heading", { name: /^Set up / }).waitFor({ timeout: 300_000 }).catch(fail(amira));
  await shot(amira, "1-guide.png");

  await guidance(amira, NONE);
  await tour(amira, "/core/settings/brand", "core.brand", "brand.logo");
  await shot(amira, "2-brand-logo.png");
  await done(amira, "brand.logo");
  await shot(amira, "3-brand-logo-in.png");
  await next(amira);
  await shot(amira, "4-brand-colour.png");
  await skip(amira);
  await shot(amira, "5-brand-save.png");
  await amira.page.keyboard.press("Escape");

  await tour(amira, "/core/people/invite", "core.invite", "invite.who");
  await shot(amira, "6-invite.png");
  await amira.page.keyboard.press("Escape");

  await tour(amira, "/performance/year/setup", "performance.year-setup", "year-setup.when");
  await shot(amira, "7-year.png");
  await amira.page.keyboard.press("Escape");

  }
  await guidance(amira, NONE);
  await withYear(amira);
  await open(amira, "/", null);
  await amira.page.getByRole("heading", { name: / is open$/ }).waitFor({ timeout: 120_000 }).catch(fail(amira));
  await shot(amira, "8-open.png");
  await amira.context.close();

  const arabic = await signIn(browser, "amira.khelifi", "ar");
  await withYear(arabic);
  await open(arabic, "/", null);
  await arabic.page.locator("#open-title").waitFor({ timeout: 120_000 }).catch(fail(arabic));
  await shot(arabic, "9-open-ar.png");
  await arabic.context.close();

  await guidance(amira, NONE);
  await browser.close();
})().catch((error) => { console.log("FAIL", String(error).split("\n")[0]); process.exit(1); });
