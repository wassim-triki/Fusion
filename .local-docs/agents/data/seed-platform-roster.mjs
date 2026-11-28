// B-557: Platform's demo roster. Every company in platform-roster.json is opened through the platform API, its
// administrator activates from the Mailpit invitation, its people come in through Core HR's import, and pause or
// archive go through the lifecycle API. Only the past is local-only: the Development endpoints move each company's
// dates back (Identity, then Core HR's imports) and write its weekly sign-ins and module use.
// Steps happen at their day of the story: before each one the company is moved so it was opened that many days ago,
// then the step runs now; the last move puts the opening `age` days ago.
// Re-running skips companies already built (platform-roster.local.json) and only refreshes their past, so run it again
// on demo day to slide the weeks forward. `--tidy` also archives the journeys' leftover companies (never the demo
// presets' copies of the walkthrough company).
// Run: node .local-docs/agents/data/seed-platform-roster.mjs [--tidy]   (needs the stack and Mailpit)
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { BASE, MAILPIT, PASSWORD, as, send, sleep, Refused } from "./demo-presets/client.mjs";
import { PLATFORM_ADMIN } from "./demo-presets/foundation.mjs";
import { renderLogos } from "./roster-logos.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROSTER = path.join(here, "platform-roster.json");
const MANIFEST = path.join(here, "platform-roster.local.json");
const WORK = path.join(here, ".work", "platform-roster");
const DAY = 86_400_000;

const { companies } = JSON.parse(await fs.readFile(ROSTER, "utf8"));
const manifest = await fs.readFile(MANIFEST, "utf8").then(JSON.parse).catch(() => ({ companies: {} }));
const save = () => fs.writeFile(MANIFEST, JSON.stringify(manifest, null, 2));
const platform = as(PLATFORM_ADMIN);
const log = (...parts) => console.log(...parts);

const FIRST = ["Sami", "Amira", "Youssef", "Nour", "Mariam", "Omar", "Ines", "Karim", "Rania", "Mehdi", "Salma", "Fares",
  "Yasmine", "Walid", "Hela", "Tarek", "Dorra", "Anis", "Sana", "Nabil", "Leila", "Khaled", "Rim", "Amine", "Mouna",
  "Hichem", "Aicha", "Zied", "Sarra", "Bilel", "Lina", "Fethi", "Eya", "Adel", "Maha", "Nizar", "Dorsaf", "Rami", "Syrine",
  "Moncef", "Amina", "Chokri", "Nesrine", "Houssem", "Asma", "Sofiene", "Mariem", "Aymen", "Chaima", "Lotfi", "Racha",
  "Mohamed", "Oumaima", "Seif", "Wafa", "Yassine", "Emna", "Bassem", "Sabrine", "Hatem", "Faten", "Ala", "Moez", "Meriem"];
const LAST = ["Ben Youssef", "Khelifi", "Trabelsi", "Ben Ali", "Gharbi", "Mansour", "Chaabane", "Jaziri", "Bouzid", "Kacem",
  "Haddad", "Lachheb", "Saidi", "Dridi", "Ben Amor", "Ayari", "Mabrouk", "Khalfallah", "Ben Salem", "Jlassi", "Baccouche",
  "Sassi", "Mahjoub", "Hamdi", "Kooli", "Ben Romdhane", "Bouazizi", "Saad", "Ben Fredj", "Chatti", "Rekik", "Guesmi",
  "Karray", "Brahim", "Khemiri", "Belaid", "Mami", "Belhaj", "Gharsalli", "Ben Othman", "Bousnina", "Masmoudi",
  "Dhaouadi", "Ferchichi", "Jebali", "Oueslati", "Zribi", "Bouhlel", "Sellami", "Mhenni", "Kammoun", "Chaker", "Ghozzi"];
const UNITS = {
  default: ["Operations", "Sales", "Finance", "People", "Quality", "Logistics"],
  Technology: ["Engineering", "Product", "Customer Success", "Finance", "People"],
  Hospitality: ["Front Office", "Housekeeping", "Food and Beverage", "Finance", "People"],
};

function random(seed) {
  let state = crypto.createHash("sha256").update(seed).digest().readUInt32LE(0);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const slug = (value) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "");
const adminEmail = (company) => `${slug(company.admin[0])}.${slug(company.admin[1])}@${company.domain}`;
const daysAgo = (days) => new Date(Date.now() - days * DAY);
const monday = (date) => {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day;
};
const iso = (date) => date.toISOString().slice(0, 10);

async function history(company, body) {
  await platform.put(`/api/identity/platform-admin/dev-history/companies/${manifest.companies[company.key].tenantId}`, body);
}

/** Moves the company so it was opened `days` ago: the next step then happens on that day of its story. */
const openedAgo = (company, days) => history(company, { openedDaysAgo: days });

async function activate(company) {
  const email = adminEmail(company);
  for (let attempt = 0; attempt < 30; attempt++) {
    const list = await (await fetch(`${MAILPIT}/api/v1/search?query=to:${encodeURIComponent(email)}`)).json();
    const message = list.messages?.[0];
    if (message) {
      const full = await (await fetch(`${MAILPIT}/api/v1/message/${message.ID}`)).json();
      const raw = `${full.Text ?? ""}\n${full.HTML ?? ""}`.match(/[?&]credential=([^&"'<>\s]+)/)?.[1];
      if (!raw) throw new Error(`No credential in the mail to ${email}`);
      const credential = decodeURIComponent(raw.replace(/&amp;/g, "&"));
      await send(null, "POST", "/api/identity/tenant-activation", {
        credential, password: PASSWORD, firstName: company.admin[0], lastName: company.admin[1],
      });
      return;
    }
    await sleep(1000);
  }
  throw new Error(`No invitation for ${email} in Mailpit`);
}

function people(company) {
  const next = random(`${company.key}-people`);
  const units = UNITS[company.industry] ?? UNITS.default;
  const used = new Set([adminEmail(company)]);
  const rows = [];
  for (let index = 1; rows.length < company.people; index++) {
    const first = FIRST[Math.floor(next() * FIRST.length)];
    const last = LAST[Math.floor(next() * LAST.length)];
    const email = `${slug(first)}.${slug(last)}@${company.domain}`;
    if (used.has(email)) continue;
    used.add(email);
    const number = rows.length + 1;
    const unit = number === 1 ? "HQ" : `U${1 + ((number - 2) % units.length)}`;
    const manager = number === 1 ? "" : number <= 1 + units.length ? "W001" : `W${String(2 + ((number - 2) % units.length)).padStart(3, "0")}`;
    const started = new Date(Date.UTC(2015 + Math.floor(next() * 11), Math.floor(next() * 12), 1 + Math.floor(next() * 27)));
    rows.push([`E${String(number).padStart(4, "0")}`, first, last, email, iso(started), unit,
      number === 1 ? "General Manager" : number <= 1 + units.length ? `${units[number - 2]} Manager` : `${units[(number - 2) % units.length]} Officer`,
      "Tunisia", `W${String(number).padStart(3, "0")}`, manager]);
  }
  const organization = [["HQ", company.name, "Organization", ""], ...units.map((name, i) => [`U${i + 1}`, name, "Department", "HQ"])];
  return { organization, rows };
}

async function bringIn(company) {
  const session = as(adminEmail(company));
  const token = await session.auth();
  const { organization, rows } = people(company);
  const csv = (header, lines) => [header, ...lines].map((cells) => cells.map((cell) => {
    const text = String(cell ?? "");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }).join(",")).join("\n");
  await fs.mkdir(WORK, { recursive: true });
  const form = new FormData();
  form.append("files", new Blob([csv(["Code", "Name", "Type", "Parent"], organization)], { type: "text/csv" }), "organization.csv");
  form.append("files", new Blob([csv(
    ["Employee Number", "First Name", "Last Name", "Work Email", "Employment Start", "Organization", "Display Title", "Location", "Worker Reference", "Manager Reference"],
    rows)], { type: "text/csv" }), "people.csv");
  form.append("companyName", company.name);

  const versioned = async (route, version, body) => {
    const response = await fetch(`${BASE}${route}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "If-Match": `"${version}"` },
      body: JSON.stringify(body),
    });
    const json = await response.json().catch(() => null);
    if (response.status >= 400) throw new Refused("POST", route, response.status, json);
    return json.data;
  };
  const started = await fetch(`${BASE}/api/corehr/imports`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const startedJson = await started.json().catch(() => null);
  if (started.status >= 400) throw new Refused("POST", "/api/corehr/imports", started.status, startedJson);
  let state = startedJson.data;
  if (state.openCount > 0) state = await versioned(`/api/corehr/imports/${state.id}/leans`, state.version, {});
  if (!state.canBringIn) throw new Error(`${company.key}: the import needs a look: ${JSON.stringify(state.checks?.filter((check) => !check.answer)).slice(0, 600)}`);
  state = await versioned(`/api/corehr/imports/${state.id}/bring-in`, state.version, { fingerprint: state.fingerprint });
  for (let attempt = 0; state.status !== "BroughtIn"; attempt++) {
    if (state.status === "Open" || attempt > 180 + rows.length / 3) throw new Error(`${company.key}: bring-in ${state.lastFailure ?? state.status}`);
    await sleep(1000);
    state = await session.get(`/api/corehr/imports/${state.id}`);
  }
}

/** Sign-ins and module use for the weeks the company has been live, in its pattern. */
function weeks(company) {
  const next = random(`${company.key}-weeks`);
  const thisWeek = monday(new Date());
  const firstShown = new Date(thisWeek.getTime() - 11 * 7 * DAY);
  const activatedAt = company.activated === undefined ? null : daysAgo(company.age - company.activated);
  const importedAt = company.imported === undefined ? null : daysAgo(company.age - company.imported);
  const stoppedAt = [company.paused, company.archived].filter((day) => day !== undefined).map((day) => daysAgo(company.age - day))[0];
  const goneAt = company.administratorGone === undefined ? null : daysAgo(company.age - company.administratorGone);
  const performanceShare = 0.3 + next() * 0.35;
  const result = [];
  for (let start = firstShown; start <= thisWeek; start = new Date(start.getTime() + 7 * DAY)) {
    const end = new Date(start.getTime() + 7 * DAY);
    let signedIn = 0;
    if (activatedAt && end > activatedAt && !(stoppedAt && start >= stoppedAt)) {
      if (!importedAt || end <= importedAt) signedIn = 1;
      else {
        const sinceImport = Math.max(0, (start - importedAt) / (7 * DAY));
        const rate = company.pattern === "growing" ? 0.18 + 0.55 * Math.min(1, sinceImport / 7)
          : company.pattern === "fading" ? Math.max(0.12, 0.62 - 0.07 * sinceImport)
          : 0.5 + 0.16 * Math.min(1, sinceImport / 3);
        signedIn = Math.round(company.people * rate * (0.88 + next() * 0.24) * (goneAt && start >= goneAt ? 0.8 : 1));
        if (start < importedAt) signedIn = Math.max(1, Math.round(signedIn * 0.5));
        if (stoppedAt && end > stoppedAt) signedIn = Math.round(signedIn * ((stoppedAt - start) / (7 * DAY)));
      }
      if (start.getTime() === thisWeek.getTime()) signedIn = Math.round(signedIn * Math.min(1, ((Date.now() - start) / DAY + 0.5) / 5));
    }
    const modules = {};
    for (const module of company.modules) {
      const share = module === "CoreHR" ? 0.82 : performanceShare;
      modules[module] = signedIn <= 1 ? signedIn : Math.round(signedIn * share * (0.9 + next() * 0.2));
    }
    result.push({ weekStart: iso(start), signedIn, modules });
  }
  return result;
}

async function build(company) {
  log(`${company.key} ${company.name}: opening`);
  const provisioned = await platform.post("/api/identity/platform-admin/tenants", {
    name: company.name, locale: "en-US", timeZone: "Africa/Tunis", industry: company.industry, modules: company.modules,
    administratorEmail: adminEmail(company), administratorFirstName: company.admin[0], administratorLastName: company.admin[1],
    brandColor: company.color, logoPng: (await renderLogos([company]))[company.key], idempotencyKey: `platform-roster-${company.key}-${crypto.randomUUID()}`,
  });
  manifest.companies[company.key] = { tenantId: provisioned.tenantId ?? provisioned.id, built: false };
  await save();

  const steps = [];
  if (company.activated !== undefined) steps.push([company.activated, () => activate(company)]);
  if (company.imported !== undefined) steps.push([company.imported, async () => { await bringIn(company); await moveImports(company); }]);
  if (company.paused !== undefined) steps.push([company.paused, () => platform.post(`/api/identity/platform-admin/tenants/${manifest.companies[company.key].tenantId}/deactivate`)]);
  if (company.archived !== undefined) steps.push([company.archived, () => platform.post(`/api/identity/platform-admin/tenants/${manifest.companies[company.key].tenantId}/archive`)]);
  for (const [day, step] of steps.sort((a, b) => a[0] - b[0])) {
    await openedAgo(company, day);
    await step();
  }
  manifest.companies[company.key].built = true;
  await save();
}

/** Core HR's imports, while the administrator can still sign in. */
const moveImports = (company) => as(adminEmail(company)).put("/api/corehr/dev-history/imports", { firstBroughtInDaysAgo: company.age - company.imported });

async function refresh(company) {
  const entry = manifest.companies[company.key];
  await history(company, { openedDaysAgo: company.age, weeks: weeks(company), administratorsGone: company.administratorGone !== undefined });
  if (company.imported !== undefined && [company.paused, company.archived, company.administratorGone].every((day) => day === undefined))
    await moveImports(company);
  log(`${company.key} ${company.name}: past written (${entry.tenantId})`);
}

for (const company of companies) {
  if (!manifest.companies[company.key]?.built) await build(company);
}
for (const company of companies) await refresh(company);

if (process.argv.includes("--tidy")) {
  const ours = new Set(Object.values(manifest.companies).map((entry) => entry.tenantId));
  // The walkthrough company's preset copies (demo-preset.mjs) stay, and anything listed in `keep`.
  const presets = await fs.readFile(path.join(here, "demo-presets.local.json"), "utf8").then((text) => JSON.parse(text).presets, () => ({}));
  const keep = [...(manifest.keep ?? []), ...Object.values(presets).map((entry) => entry.tenantId)];
  for (const company of await platform.get("/api/identity/platform-admin/companies")) {
    if (ours.has(company.tenantId) || company.standing === "Archived" || keep.includes(company.tenantId)) continue;
    await platform.post(`/api/identity/platform-admin/tenants/${company.tenantId}/archive`);
    log(`archived leftover: ${company.name}`);
  }
}
