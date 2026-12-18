// The company's foundation for one preset tenant, through the platform and Core HR APIs: provision the tenant, activate
// the HR administrator from the bootstrap invitation, bring in the organization and the workforce in one import, and
// link the administrator to their workforce record. The company itself is ../demo-company.json.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { BASE, MAILPIT, PASSWORD, as, send, sleep, Refused } from "./client.mjs";
import { groupJobs } from "./jobs.mjs";
import { COMPANY, P } from "./company-data.mjs";

const ADMIN = COMPANY.people.find((p) => p.index === P.ADMIN);

export const PLATFORM_ADMIN = "admin@ey-hr.com";

const slug = (value) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "");
const ensure = (condition, message) => { if (!condition) throw new Error(message); };

export function emailFor(first, last, domain) {
  return `${slug(first)}.${slug(last)}@${domain}`;
}

/** The company's units as import rows ["", code, name, type, parent], and its teams. */
export function organization() {
  const rows = COMPANY.units.map(([code, name, type, parent]) => ["", code, name, type, parent]);
  return { rows, units: rows.filter((row) => row[3] === "Team").map((row) => ({ code: row[1] })) };
}

/**
 * The company's people, hired before `asOf`: the cast and leads from demo-company.json at their indexes, then every
 * team filled up to its size from the name pools (about one in twenty-five a foreign hire). Deterministic.
 */
export function roster(domain, asOf) {
  const explicit = COMPANY.people.map((p) => ({ ...p }));
  const byIndex = new Map(explicit.map((p) => [p.index, p]));
  const used = new Set(explicit.map((p) => `${p.first} ${p.last}`));
  const { firstNames, lastNames, foreignNames } = COMPANY;
  let k = 0, foreign = 0;
  const nextName = () => {
    for (;;) {
      k++;
      const name = k % 25 === 12 && foreign < foreignNames.length ? foreignNames[foreign++]
        : [firstNames[(k * 7) % firstNames.length], lastNames[(k * 11 + 3) % lastNames.length]];
      if (!used.has(name.join(" "))) { used.add(name.join(" ")); return name; }
    }
  };
  let index = Math.max(...explicit.map((p) => p.index));
  for (const [code, team] of Object.entries(COMPANY.teams)) {
    const already = explicit.filter((p) => p.unit === code).length;
    for (let i = 0; i < team.size - already; i++) {
      const [first, last] = nextName();
      byIndex.set(++index, { index, first, last, title: team.titles[i % team.titles.length], unit: code, manager: team.lead });
    }
  }
  const base = new Date(`${asOf}T00:00:00Z`);
  const hired = (i) => {
    if (i === 1) return new Date(Date.UTC(COMPANY.founded, 2, 1)).toISOString().slice(0, 10);
    const years = Math.min(base.getUTCFullYear() - COMPANY.founded - 1, 1 + (i % 7));
    return new Date(Date.UTC(base.getUTCFullYear() - years, base.getUTCMonth() - (i % 12), base.getUTCDate() - (i % 26))).toISOString().slice(0, 10);
  };
  const code = COMPANY.code;
  const ref = (i) => `${code}-W${String(i).padStart(3, "0")}`;
  return [...byIndex.values()].sort((a, b) => a.index - b.index).map((p, i) => {
    ensure(p.index === i + 1, `demo-company.json leaves index ${i + 1} empty.`);
    return {
      index: p.index,
      employeeNumber: `${code}-${String(p.index).padStart(3, "0")}`,
      firstName: p.first,
      lastName: p.last,
      name: `${p.first} ${p.last}`,
      email: emailFor(p.first, p.last, domain),
      startDate: hired(p.index),
      organization: p.unit,
      title: p.title,
      location: p.site ?? COMPANY.teams[p.unit]?.site ?? COMPANY.sites[0],
      workerReference: ref(p.index),
      managerIndex: p.manager,
      managerReference: p.manager ? ref(p.manager) : "",
      role: p.role ?? null,
    };
  });
}

async function versioned(token, method, route, version, body) {
  const response = await fetch(`${BASE}${route}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "If-Match": `"${version}"` },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  if (response.status >= 400) throw new Refused(method, route, response.status, json);
  return json?.data ?? json;
}

/** Bootstrap activation from the invitation in Mailpit; the administrator signs in with the local password after. */
export async function activateBootstrap(email, firstName = ADMIN.first, lastName = ADMIN.last) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const list = await (await fetch(`${MAILPIT}/api/v1/search?query=to:${encodeURIComponent(email)}`)).json();
    const message = list.messages?.[0];
    if (message) {
      const full = await (await fetch(`${MAILPIT}/api/v1/message/${message.ID}`)).json();
      const raw = `${full.Text ?? ""}\n${full.HTML ?? ""}`.match(/[?&]credential=([^&"'<>\s]+)/)?.[1];
      ensure(raw, `No bootstrap credential in the mail to ${email}.`);
      const credential = decodeURIComponent(raw.replace(/&amp;/g, "&"));
      await send(null, "POST", "/api/identity/tenant-activation", { credential, password: PASSWORD, firstName, lastName });
      return;
    }
    await sleep(1000);
  }
  throw new Error(`No bootstrap invitation for ${email} in Mailpit.`);
}

/**
 * Builds the foundation and returns { tenantId, employees: { [employeeNumber]: employeeId }, people }.
 * `work` is a scratch folder for the generated workbooks; `log` prints progress. `people` defaults to the company's
 * roster; a larger one must keep its administrator at the same index.
 */
export async function buildFoundation({ name, domain, asOf, work, log, people = roster(domain, asOf) }) {
  const admin = people[P.ADMIN - 1];
  const adminEmail = admin.email;
  await fs.mkdir(work, { recursive: true });

  const platform = as(PLATFORM_ADMIN);
  const provisioned = await platform.post("/api/identity/platform-admin/tenants", {
    name, locale: "en-US", timeZone: "Africa/Tunis", industry: COMPANY.industry, modules: ["Performance", "Assistant"],
    administratorEmail: adminEmail, administratorFirstName: admin.firstName, administratorLastName: admin.lastName,
    idempotencyKey: `demo-preset-${slug(name)}-${crypto.randomUUID()}`,
  });
  const tenantId = provisioned.tenantId ?? provisioned.id;
  ensure(tenantId, "Provisioning returned no tenant id.");
  // A practice copy: Platform folds it away from its counts and lists (B-571).
  await platform.put(`/api/identity/platform-admin/tenants/${tenantId}/sandbox`, { sandbox: true });
  log(`tenant ${name} (${tenantId})`);

  await activateBootstrap(adminEmail, admin.firstName, admin.lastName);
  const hr = as(adminEmail);
  const token = await hr.auth();
  log(`${admin.name} activated as tenant administrator`);

  // B-186: one import of both files, as CSV in the headers Fusion reads; bring-in is fingerprinted and polled.
  const { rows } = organization();
  const csv = (header, lines) => [header, ...lines].map((cells) => cells.map((cell) => {
    const text = String(cell ?? "");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }).join(",")).join("\n");
  const orgPath = path.join(work, "organization.csv");
  await fs.writeFile(orgPath, csv(["Code", "Name", "Type", "Parent"], rows.map(([, code, name, type, parent]) => [code, name, type, parent])));
  const staffPath = path.join(work, "workforce.csv");
  await fs.writeFile(staffPath, csv(
    ["Employee Number", "First Name", "Last Name", "Work Email", "Employment Start", "Organization", "Display Title", "Location", "Worker Reference", "Manager Reference"],
    people.map((p) => [p.employeeNumber, p.firstName, p.lastName, p.email, p.startDate, p.organization, p.title, p.location, p.workerReference, p.managerReference])));

  const form = new FormData();
  for (const file of [orgPath, staffPath]) form.append("files", new Blob([await fs.readFile(file)], { type: "text/csv" }), path.basename(file));
  form.append("companyName", name);
  const started = await fetch(`${BASE}/api/corehr/imports`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const startedJson = await started.json().catch(() => null);
  if (started.status >= 400) throw new Refused("POST", "/api/corehr/imports", started.status, startedJson);
  let session = startedJson.data;
  if (session.openCount > 0) session = await versioned(token, "POST", `/api/corehr/imports/${session.id}/leans`, session.version, {});
  ensure(session.canBringIn, `The import needs a look: ${JSON.stringify(session.checks.filter((check) => !check.answer)).slice(0, 800)}`);
  session = await versioned(token, "POST", `/api/corehr/imports/${session.id}/bring-in`, session.version, { fingerprint: session.fingerprint });
  for (let attempt = 0; session.status !== "BroughtIn"; attempt++) {
    if (session.status === "Open" || attempt > 120 + people.length / 5) throw new Error(`Bring-in: ${session.lastFailure ?? session.status}`);
    await sleep(1000);
    session = await hr.get(`/api/corehr/imports/${session.id}`);
  }
  log(`company brought in as of their start dates (${session.result.units} units, ${people.length} people)`);
  await groupJobs(hr, log);

  const subjects = [];
  for (let page = 1; ; page++) {
    const items = (await hr.get(`/api/corehr/workforce/access-subjects?page=${page}&pageSize=200`)).items ?? [];
    subjects.push(...items);
    if (!items.length) break;
  }
  ensure(subjects.length === people.length, `Expected ${people.length} access subjects, found ${subjects.length}.`);
  const employees = Object.fromEntries(subjects.map((s) => [s.employeeNumber, s.employeeId]));
  for (const person of people) person.employeeId = employees[person.employeeNumber];

  const candidate = await hr.get(`/api/corehr/workforce/access-subjects/${employees[admin.employeeNumber]}/candidate`);
  if (candidate.accountState !== "Active") {
    const action = candidate.availableActions?.includes("Link") ? "link" : "connect";
    const linked = await hr.post(`/api/corehr/workforce/access-subjects/${employees[admin.employeeNumber]}/${action}`,
      { employeeId: employees[admin.employeeNumber], baseline: "Manager", expectedVersion: candidate.version });
    ensure(linked.outcome === "Ok", `The administrator's link failed: ${JSON.stringify(linked)}`);
  }
  log(`${admin.name} linked to their workforce record`);
  return { tenantId, people };
}
