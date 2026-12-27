// Puts TMS Consult where a slice starts, through the product's own API: none (not open yet), opened (Nadia's
// invitation unread), joined, branded, read (the workbook dropped, its questions open), answered (the columns), settled (the review), in (249 people), roles (HR held by a rule), settings (Job and unit waits, Skills, Microsoft on), invited, karim (he has his account). Used by make.cjs. .work/company.json remembers the company the
// video itself opened. It never opens or deletes a company, starts an import over, or brings people in or invites them off
// camera, unless make.cjs was given the option for exactly that, and that option needs the user's yes. Going back from
// "settled" or "answered" only takes answers away again.
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { as, sleep } from "../demo-presets/client.mjs";
import { activateBootstrap, PLATFORM_ADMIN, emailFor } from "../demo-presets/foundation.mjs";
import { COMPANY } from "../demo-presets/company-data.mjs";
import { companyMark } from "../demo-presets/company.mjs";

const data = path.dirname(path.dirname(fileURLToPath(import.meta.url))), MEMO = path.join(data, "video", ".work", "company.json");
const admin = COMPANY.people.find((p) => p.role === "admin"), email = emailFor(admin.first, admin.last, COMPANY.domain);
export const memo = () => (fs.existsSync(MEMO) ? JSON.parse(fs.readFileSync(MEMO, "utf8")) : { id: null, stage: "none" });
export const remember = (next) => { fs.mkdirSync(path.dirname(MEMO), { recursive: true }); fs.writeFileSync(MEMO, JSON.stringify({ ...memo(), ...next })); };

/** The company of that name if it is ours, null if there is none. Throws for any other. */
export async function ours() {
  const found = (await as(PLATFORM_ADMIN).get("/api/identity/platform-admin/companies")).filter((c) => c.name.trim().toLowerCase() === COMPANY.name.toLowerCase());
  if (!found.length) return null;
  if (found.length > 1) throw new Error(`${found.length} companies are named ${COMPANY.name}: not touching any`);
  if (found[0].tenantId !== memo().id) throw new Error(`the open ${COMPANY.name} is not the one the video opened: not touching it`);
  return found[0];
}

// Each stage does one step more than the one before it, as Nadia does it on screen.
const nadia = as(email), api = "/api/corehr/imports", at = (s) => ({ headers: { "If-Match": `"${s.version}"` } });
const STEPS = {
  async none() { /* nothing open */ },
  async opened() {
    const made = await as(PLATFORM_ADMIN).post("/api/identity/platform-admin/tenants", {
      name: COMPANY.name, locale: "en-US", timeZone: "Africa/Tunis", industry: COMPANY.industry, modules: ["Performance", "Assistant"],
      administratorEmail: email, administratorFirstName: admin.first, administratorLastName: admin.last, idempotencyKey: `video-${crypto.randomUUID()}`,
    });
    remember({ id: made.tenantId ?? made.id });
  },
  async joined() {
    await activateBootstrap(email, admin.first, admin.last);
    await nadia.post("/api/corehr/me/first-person", { firstName: admin.first, lastName: admin.last, jobTitle: "HR Manager", companyName: COMPANY.name });
    nadia.token = null; // her first record changed what she may do: sign in again
  },
  async branded() { await nadia.put("/api/identity/brand", { name: COMPANY.name, color: COMPANY.color, language: "en", logo: "replace", logoPng: companyMark().toString("base64"), welcomeLine: null }); },
  async read() {
    files(); const form = new FormData(); form.append("files", new Blob([fs.readFileSync(BOOK)]), path.basename(BOOK)); form.append("companyName", COMPANY.name);
    const sent = await fetch(`${process.env.FUSION_GATEWAY ?? "http://localhost:5000"}${api}`, { method: "POST", headers: { Authorization: `Bearer ${await nadia.auth()}` }, body: form });
    if (!sent.ok) throw new Error(`the workbook was refused: ${sent.status}`);
    remember({ import: (await sent.json()).data.id });
  },
  async answered() {
    let s = await nadia.get(`${api}/${memo().import}`);
    for (let q; (q = s.questions.find((x) => x.answer === null)); ) s = await nadia.put(`${api}/${s.id}/answers`, { key: q.key, value: q.lean }, at(s));
  },
  async settled() { await settle(); },
  async in() {
    let s = await nadia.get(`${api}/${memo().import}`);
    s = await nadia.post(`${api}/${s.id}/bring-in`, { fingerprint: s.fingerprint }, at(s));
    for (let i = 0; s.status !== "BroughtIn"; i++) { if (s.status === "Open" || i > 240) throw new Error("bring in: " + (s.lastFailure ?? s.status)); await sleep(1000); s = await nadia.get(`${api}/${s.id}`); }
  },
  async roles() { await setHr({ holderKind: "rule", conditions: [{ kind: "unit", targetId: await hrUnit() }] }); },
  async settings() {
    await nadia.put("/api/corehr/changes/approvals", { required: ["job"] }); await skills(true);
    await nadia.put(PROVIDERS, { allowMicrosoft: true, allowGoogle: false }); await aiSwitches(true);
  },
  async invited() { await nadia.post("/api/corehr/employees/people/invitations", { audience: "Everyone", employeeIds: null, sendAt: null }); },
  async karim() { throw new Error("Karim's account is only ever made on camera, once"); },
};
// The rest of the setup. All of it but Karim's account can be put back as it was, through the same screens' API.
export const KARIM = `karim.belhadj@${COMPANY.domain}`;
const directory = async () => (await nadia.get("/api/corehr/employees/people/directory")).people;
const hrUnit = async () => (await directory()).find((p) => p.unitName === "HR Operations").unitId;
export async function hrRole() { const list = "/api/identity/core-access/roles", { roles } = await nadia.get(list); return (await nadia.get(`${list}/${roles.find((r) => r.name === "HR").id}`)).role; }
async function setHr(held) {
  const role = await hrRole();
  await nadia.put(`/api/identity/core-access/roles/${role.id}`, { name: role.name, description: role.description, cells: role.cells, conditions: [], chosenUserIds: [], ...held }, at(role));
}
const PROVIDERS = "/api/identity/sso/settings/providers", FIELDS = "/api/corehr/settings/fields";
/** The ready-made Skills field, seen by managers and HR: there or not. */
async function skills(there) {
  const now = await nadia.get(FIELDS), has = now.fields.some((f) => f.galleryKey === "skills"); if (has === there) return;
  const item = now.gallery.find((g) => g.key === "skills"), kept = now.fields.filter((f) => f.galleryKey !== "skills").map(({ builtIn, sourceKey, ...f }) => f);
  if (there) kept.push({ id: null, key: item.key, label: item.label, type: item.type, area: item.area, changedBy: item.changedBy, galleryKey: item.key, visible: true, visibleToEmployee: false, visibleToManager: true, required: false, sortOrder: 1000 });
  await nadia.put(FIELDS, { fields: kept }, now.version == null ? undefined : at(now));
}
/** Karim without a photo, as on his first day. Through Nadia: he joined with Microsoft and has no password. */
export async function freshKarim() {
  const { employeeKey, photoUrl } = (await directory()).find((p) => p.workEmail === KARIM);
  if (photoUrl) await nadia.call("DELETE", `/api/corehr/employees/people/${employeeKey}/photo`);
  await nadia.put(`/api/corehr/employees/people/${employeeKey}/about`, { about: null }).catch(() => {}); // his words are his: Nadia may not be allowed
}
/** Suggested goals and Review drafts, off before the film turns them on. */
export async function aiSwitches(on, who = nadia) {
  const now = await who.get("/api/performance/settings"); if (now.aiGoalSuggestionsEnabled === on && now.aiReviewDraftsEnabled === on) return;
  await who.call("PUT", "/api/performance/settings", { ...now, aiGoalSuggestionsEnabled: on, aiReviewDraftsEnabled: on, expectedVersion: now.version });
}
/** Before the settings are filmed: Settings says what invitations really last (7 days, B-613), and the two AI switches Nadia turns on start off. */
export async function beforeSettings() {
  const now = await nadia.get("/api/corehr/settings"); // once settings exist, a save without their version is refused with a 409
  if (now.provisioning.inviteExpiryDays !== 7) await nadia.call("PATCH", "/api/corehr/settings", { provisioning: { inviteExpiryDays: 7 } }, now.version == null ? undefined : at(now));
  await aiSwitches(false);
}
async function setupStage(people) {
  const invited = people.some((p) => p.signIn?.state === "Invited"), role = await hrRole(), { types } = await nadia.get("/api/corehr/changes/approvals");
  const byRule = role.holderKind === "rule", waits = types.some((t) => t.type === "job" && t.required), skilled = (await nadia.get(FIELDS)).fields.some((f) => f.galleryKey === "skills");
  if (invited) return people.find((p) => p.workEmail === KARIM)?.signIn?.state === "Invited" ? "invited" : "karim";
  if (byRule) return waits && skilled ? "settings" : waits || skilled ? "partset" : "roles";
  return waits || skilled ? "partset" : "in"; // partset: a take stopped inside the settings
}
async function clearSetup(to) {
  await nadia.put("/api/corehr/changes/approvals", { required: [] }); await skills(false); await nadia.put(PROVIDERS, { allowMicrosoft: false, allowGoogle: false }); await aiSwitches(false);
  if (to === "in") await setHr({ holderKind: "chosen", cells: (await hrRole()).cells.map((c) => c.areaId === "signin" ? { ...c, level: "change" } : c) }); else if ((await hrRole()).holderKind !== "rule") await STEPS.roles();
}
/** The one without a start date starts today, off camera: the film shows three problems, not four. */
export async function startsToday() {
  const s = await nadia.get(`${api}/${memo().import}`), c = s.checks.find((x) => x.key === "start"); if (!c) throw new Error("nobody without a start date: " + s.checks.map((x) => x.key).join(", "));
  if (c.answer === null) await nadia.put(`${api}/${s.id}/answers`, { key: "start", value: "today" }, at(s));
}
/** Every question still open takes Fusion's suggestion. */
export async function settle() {
  let s = await nadia.get(`${api}/${memo().import}`);
  if (s.openCount) s = await nadia.post(`${api}/${s.id}/leans`, {}, at(s));
  if (!s.canBringIn) throw new Error("the import still has questions: " + s.checks.filter((c) => !c.answer).map((c) => c.kind).join(", "));
}
const ORDER = Object.keys(STEPS);
const BOOK = path.join(data, "demo-presets", ".work", "walkthrough", `${COMPANY.name} - Headcount ${new Date().getFullYear()}.xlsx`);
/** The workbook, logo and photo the slices use. */
export function files() { execFileSync(process.execPath, [path.join(data, "make-walkthrough-import-files.mjs"), COMPANY.domain], { stdio: "ignore" }); }

/** Where the company really stands. From the import on Fusion itself says so: a stopped take can leave it anywhere. */
export async function where() {
  if (!(await ours())) return { stage: "none" };
  const { stage, doing } = memo();
  if (!ORDER.includes(stage) || stage === "none") return { stage: "unknown", why: `the last run left it "${stage}"` };
  if (ORDER.indexOf(stage) < ORDER.indexOf("branded")) return doing ? { stage: "unknown", why: `the take stopped inside ${doing}` } : { stage };
  const { id } = await nadia.get(`${api}/active`);
  if (!id) {
    if (!(await nadia.get(`${api}/earlier`)).length) return { stage: "branded" };
    const { people } = await nadia.get("/api/corehr/employees/people/directory");
    return { stage: await setupStage(people) };
  }
  remember({ import: id });
  const s = await nadia.get(`${api}/${id}`);
  if (s.status !== "Open") return { stage: "unknown", why: `its import is ${s.status}` };
  return { stage: draftStage(s) };
}
/** An answer someone gave. Fusion itself fills in the first person's start date, and that one can't be emptied. */
const given = (c) => c.answer !== null && !c.key.startsWith("firstStart|");
/** An open import: read (nothing answered), answered (the columns only), settled (everything), or partway. */
export function draftStage(s) {
  const open = s.questions.filter((q) => q.answer === null).length, decided = s.checks.some(given) || s.fixes.length > 0;
  if (s.canBringIn && !s.openCount) return "settled";
  if (!open && !decided) return "answered";
  return open === s.questions.length && !decided ? "read" : "partway";
}
/** Takes answers away again: the review's, and for "read" the columns' too. Nothing is deleted. */
async function clear(to) {
  let s = await nadia.get(`${api}/${memo().import}`); const cleared = new Set();
  for (;;) {
    const fix = s.fixes[0], key = fix?.id ?? (s.checks.find(given) ?? (to === "read" ? s.questions.find((q) => q.answer !== null) : null))?.key;
    if (!key) { // an answered column leaves the list of questions: the column itself takes its answer back
      if (to !== "read") return;
      const col = s.files.flatMap((f) => f.sheets.flatMap((h) => h.columns.filter((c) => c.lean && ["person", "out"].includes(c.state)).map((c) => ({ fileId: f.id, sheet: h.name, index: c.index, field: null }))))[0];
      if (!col) return;
      const name = `${col.sheet}|${col.index}`; if (cleared.has(name)) throw new Error("this column's answer doesn't go away: " + name); cleared.add(name);
      s = await nadia.put(`${api}/${s.id}/columns`, col, at(s)); continue;
    }
    if (cleared.has(key)) throw new Error("this answer doesn't go away: " + key); cleared.add(key);
    s = fix ? await nadia.call("DELETE", `${api}/${s.id}/fixes/${key}`, undefined, at(s)) : await nadia.put(`${api}/${s.id}/answers`, { key, value: null }, at(s));
  }
}

const SETUP = ["in", "roles", "settings"];
const DRAFT = ["read", "partway", "answered", "settled"];
/** How to get from `stage` to `target`: { back, steps }, or { needs, why } when that takes an option nobody gave. Changes nothing. */
export function plan(stage, target, allow = {}) {
  const at = ORDER.indexOf(stage), to = ORDER.indexOf(target); if (to < 0) throw new Error("no stage is called " + target);
  let back = null, from = at;
  if (DRAFT.includes(stage) && to >= ORDER.indexOf("read")) {
    const goal = to > ORDER.indexOf("settled") ? "settled" : target; // forward from here takes suggestions, never clears
    if (stage === "partway" || at > to) { if (goal === "settled") from = ORDER.indexOf("answered"); else { back = goal; from = ORDER.indexOf("read"); } }
  } else if (DRAFT.includes(stage) && target === "branded") {
    if (!allow.dropImport) return { needs: "--drop-import", why: "throws away the import that is open, and reading the file again uses the free daily AI allowance" };
    return { back: "drop", steps: [] };
  } else if (SETUP.includes(target) && (stage === "partset" || (SETUP.includes(stage) && at > to))) { back = "setup:" + target; from = to;
  } else if (at < 0 || at > to) {
    if (!allow.deleteCompany) return { needs: "--delete-company", why: `deletes the video's ${COMPANY.name} for good and opens it again` };
    back = "delete"; from = 0;
  }
  const steps = ORDER.slice(from + 1, to + 1);
  if (steps.includes("opened") && !allow.openCompany && !allow.deleteCompany) return { needs: "--open-company", why: `opens a company called ${COMPANY.name}` };
  if ((steps.includes("in") || steps.includes("invited")) && !allow.bringIn) return { needs: "--bring-in", why: "brings the 249 people in off camera, which can't be undone" };
  return { back, steps };
}

const target = (back) => back.slice(6);
/** `accepts`: the stages a scene can start from; the first is the one made when none of them stands. */
export async function put(accepts, allow = {}, log = console.log) {
  const { stage, why } = await where();
  if (accepts.includes(stage)) { remember({ stage, doing: null }); return `${stage}, as it stands`; }
  const go = plan(stage, accepts[0], allow);
  if (go.needs) throw new Error(`the company is at "${stage}"${why ? ` (${why})` : ""} and this scene starts from "${accepts[0]}". Nothing was changed.\n  Getting there ${go.why}. The option ${go.needs} allows it: ask the user first, every time.`);
  if (go.back === "delete") {
    const company = await ours(); // asked again right before: only ever ours
    if (company) await as(PLATFORM_ADMIN).call("DELETE", `/api/identity/platform-admin/dev-history/companies/${company.tenantId}`);
    remember({ id: null, import: null, stage: "none", doing: null }); log("  deleted");
  } else if (go.back === "drop") {
    const s = await nadia.get(`${api}/${memo().import}`); await nadia.post(`${api}/${s.id}/discard`, {}, at(s)); remember({ import: null, stage: "branded", doing: null }); log("  import dropped");
  } else if (go.back?.startsWith("setup:")) { await clearSetup(target(go.back)); log("  back to " + target(go.back));
  } else if (go.back) { await clear(go.back); log("  answers taken away again"); }
  for (const step of go.steps) { remember({ doing: "making " + step }); await STEPS[step](); remember({ stage: step, doing: null }); log("  " + step); }
  const now = await where(); if (!accepts.includes(now.stage)) throw new Error(`the company should be at "${accepts[0]}" but is at "${now.stage}"`);
  return `${now.stage}, made`;
}
