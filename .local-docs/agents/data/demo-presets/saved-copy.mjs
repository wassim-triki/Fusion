// B-855: saves a built demo copy and puts it back with its dates moved, straight in the databases (the user's exception
// to "no hand-written SQL writes", 2026-12-23: these four copies only, on this laptop). demo-copy.mjs is the only caller
// on Fusion's databases; saved-copy.test.mjs and live-set.mjs run the same code on databases of their own.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { spawn } from "node:child_process";
import { COMPANY } from "./company-data.mjs";
import { movedDates } from "./moved-dates.mjs";
import { planDates } from "./proposed-year.mjs";
import { PRESETS } from "./presets.mjs";
import { ymd } from "./year.mjs";

const SERVICES = ["identity", "corehr", "performance"];
/** Sessions and one-time links: left out of a save, cleared by a put-back. */
const NOT_SAVED = new Set(["RefreshTokens", "PasswordResetTokens", "ViewAsSessions"]);
const JSON_TEXT = /Json$|^(Summary|ChangeDetails|Values)$/;
const TEXT = /^(text|varchar|bpchar|json|jsonb)$/;
const quoted = (name) => `"${name.replaceAll('"', '""')}"`;
const literal = (value) => `'${String(value).replaceAll("'", "''")}'`;

export const psqlPath = () => {
  const root = "C:/Program Files/PostgreSQL";
  const version = fs.readdirSync(root).sort((a, b) => b - a).find((v) => fs.existsSync(`${root}/${v}/bin/psql.exe`));
  if (!version) throw new Error(`psql.exe not found under ${root}`);
  return `${root}/${version}/bin/psql.exe`;
};

/**
 * One psql session on the local server, fed through stdin. `run` returns what the statements printed, as lines. It ends
 * at the first error, so saved text is never read as a command, and its errors leave the row out (it may hold a password hash).
 */
export function open(database) {
  if (!process.env.FUSION_PG_PASSWORD) throw new Error("FUSION_PG_PASSWORD isn't set.");
  const child = spawn(psqlPath(), ["-U", "postgres", "-h", "localhost", "-d", database, "-X", "-q", "-At", "-F", "\t", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=terse"], {
    env: { ...process.env, PGPASSWORD: process.env.FUSION_PG_PASSWORD, PGCLIENTENCODING: "UTF8", PGAPPNAME: "demo-copy", PGCONNECT_TIMEOUT: "10" },
  });
  let chunks = [], tail = "", errors = "", waiting = null, step = 0, closed = false;
  const ended = new Promise((resolve) => child.on("close", () => {
    closed = true;
    waiting?.reject(new Error(`${database}: ${errors.trim().split(/\r?\n/).slice(0, 4).join(" ") || "the connection closed"}`));
    resolve();
  }));
  child.on("error", (error) => { errors += error.message; });
  child.stdin.on("error", () => {});
  child.stderr.on("data", (data) => { errors += data; });
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (data) => {
    chunks.push(data);
    tail = (tail + data).slice(-64);
    if (waiting && tail.trimEnd().endsWith(waiting.mark)) {
      const { resolve, mark } = waiting;
      waiting = null;
      const lines = chunks.join("").split(/\r?\n/);
      chunks = [];
      resolve(lines.slice(0, lines.lastIndexOf(mark)));
    }
  });
  const write = (sql) => (closed ? Promise.resolve() : new Promise((resolve) => { child.stdin.write(sql, () => resolve()); }));
  return {
    database,
    write,
    async run(sql) {
      const mark = `#done ${++step}`;
      const answer = new Promise((resolve, reject) => {
        if (closed) reject(new Error(`${database}: ${errors.trim() || "the connection closed"}`));
        else waiting = { mark, resolve, reject };
      });
      answer.catch(() => {});
      await write(`${sql}\n\\echo ${mark}\n`);
      return answer;
    },
    async rows(sql) { return (await this.run(sql)).map((line) => line.split("\t")); },
    /** Ends the session; whatever wasn't committed is undone. */
    async close() { child.stdin.end(); await ended; },
  };
}

const SESSION = "set timezone='UTC'; set datestyle='ISO'; set intervalstyle='postgres'; set client_min_messages=error; set lock_timeout='10s'; set statement_timeout='120s';";

/** The tables of one service: columns, which rows are the company's, and an order that puts parents first. */
export async function readShape(session) {
  const tables = new Map();
  for (const [schema, name, column, type] of await session.rows(`
    select n.nspname, c.relname, a.attname, y.typname from pg_attribute a
    join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace join pg_type y on y.oid = a.atttypid
    where c.relkind = 'r' and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
      and n.nspname not in ('pg_catalog', 'information_schema') and n.nspname !~ '^pg_t' and c.relname !~ '^__'
    order by 1, 2, a.attnum;`)) {
    if (!tables.has(name)) tables.set(name, { name, full: `${quoted(schema)}.${quoted(name)}`, columns: [], links: [] });
    tables.get(name).columns.push([column, type]);
  }
  for (const [child, parent, childColumns, parentColumns] of await session.rows(`
    select c.relname, p.relname,
      (select string_agg(a.attname, ',' order by o) from unnest(k.conkey) with ordinality u(n, o) join pg_attribute a on a.attrelid = k.conrelid and a.attnum = u.n),
      (select string_agg(a.attname, ',' order by o) from unnest(k.confkey) with ordinality u(n, o) join pg_attribute a on a.attrelid = k.confrelid and a.attnum = u.n)
    from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_class p on p.oid = k.confrelid where k.contype = 'f';`)) {
    if (tables.has(child) && tables.has(parent)) tables.get(child).links.push({ parent, columns: childColumns.split(","), keys: parentColumns.split(",") });
  }

  const has = (table, column) => table.columns.some(([name]) => name === column);
  // `accounts` is a temporary table of the company's people, made by `begin`.
  for (const table of tables.values()) {
    if (table.name === "Tenants") table.mine = (id) => `"Id" = ${literal(id)}`;
    else if (has(table, "TenantId")) table.mine = (id) => `"TenantId" = ${literal(id)}`;
    else if (table.name === "AspNetUsers") table.mine = () => `"Id" in (select "Id" from pg_temp.accounts)`;
    else if (table.links.some((l) => l.parent === "AspNetUsers" && l.columns.join() === "UserId") || table.name === "RefreshTokens")
      table.mine = () => `"UserId" in (select "Id" from pg_temp.accounts)`;
    else {
      const link = table.links.find((l) => l.columns.length === 1 && has(tables.get(l.parent), "TenantId"));
      if (link) table.mine = (id) => `${quoted(link.columns[0])} in (select ${quoted(link.keys[0])} from ${tables.get(link.parent).full} where "TenantId" = ${literal(id)})`;
    }
  }
  const order = [], state = new Map();
  const visit = (table) => {
    if (state.get(table) === "done") return;
    if (state.get(table)) throw new Error(`${session.database}: ${table.name} is part of a loop between tables; the tool can't order them.`);
    state.set(table, "open");
    for (const { parent } of table.links) if (parent !== table.name) visit(tables.get(parent));
    state.set(table, "done");
    order.push(table);
  };
  tables.forEach(visit);
  return { tables, company: order.filter((t) => t.mine) };
}

export async function begin(session, service, tenantId, mode) {
  await session.run(`${SESSION}\nbegin isolation level repeatable read;`);
  if (service === "identity") {
    await session.run(`create temp table accounts on commit drop as select distinct "UserId" as "Id" from identity."TenantMemberships" where "TenantId" = ${literal(tenantId)}; create unique index on pg_temp.accounts ("Id"); analyze pg_temp.accounts;`);
  }
  if (mode === "read") await session.run("set transaction read only;");
}

/** Stops unless `tenantId` is the preset's own copy of the walkthrough company and nobody else's. Returns its live row. */
async function guard(identity, key, entry) {
  const id = literal(entry.tenantId);
  const [live] = await identity.rows(`select "Name", "Slug", "IsArchived", "IsActive" from identity."Tenants" where "Id" = ${id}${identity.writes ? " for update" : ""};`);
  const refuse = (why) => { throw new Error(`Refused: ${why}. Nothing was changed.`); };
  if (!live) refuse(`no company has the id recorded for ${key}`);
  const [name, slug, archived, active] = live;
  const label = PRESETS[key].label;
  if (name !== COMPANY.name && name !== `${COMPANY.name} · ${label}`) refuse(`the company recorded for ${key} is called "${name}"`);
  if (archived !== "f" || active !== "t") refuse(`${name} is archived or switched off`);
  const [[administrators, elsewhere, operators]] = await identity.rows(`
    select
      (select count(*) from identity."AspNetUsers" u join identity."TenantAdministratorAssignments" a on a."UserId" = u."Id" where a."TenantId" = ${id} and lower(u."Email") = ${literal(administratorOf(entry))}),
      (select count(*) from identity."TenantMemberships" m join pg_temp.accounts a on a."Id" = m."UserId" where m."TenantId" <> ${id}),
      (select count(*) from identity."AspNetUserRoles" r join identity."AspNetRoles" n on n."Id" = r."RoleId" join pg_temp.accounts a on a."Id" = r."UserId" where n."Name" = 'PlatformAdmin');`);
  if (administrators !== "1") refuse(`${administratorOf(entry)} isn't an administrator of ${name}`);
  if (elsewhere !== "0") refuse(`${elsewhere} of its accounts also belong to another company`);
  if (operators !== "0") refuse("one of its accounts runs the platform");
  return { name, slug };
}
const administratorOf = (entry) => entry.personas.find((p) => p.role === "admin").email.toLowerCase();

function checkEntry(key, entry) {
  if (!Object.hasOwn(PRESETS, key)) throw new Error(`"${key}" isn't a demo copy. The four are ${Object.keys(PRESETS).join(", ")}. Nothing was changed.`);
  if (!entry) throw new Error(`${key} isn't built (demo-preset.mjs build ${key}). Nothing was changed.`);
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(entry.tenantId) || entry.domain !== `${key}-${entry.build}.${COMPANY.domain}` || !administratorOf(entry).endsWith(`@${entry.domain}`))
    throw new Error(`The manifest's record of ${key} doesn't read as one of the four copies. Nothing was changed.`);
}

/** The preset's own dates for a build on `day`. */
function planned(key, day) {
  const { asOf, year } = PRESETS[key].plan(new Date(`${day}T00:00:00Z`));
  return { day, asOf: ymd(asOf), ...(year ? { plan: planDates(year), name: year.name } : {}) };
}

const YEAR_COLUMNS = {
  startDate: "StartDate", endDate: "EndDate", planningEndsOn: "PlanningDeadline", midYearCheckInOn: "MidYearCheckInOn", reviewOpensOn: "ReviewOpensOn",
  selfReviewsDueOn: "SelfReviewsDueOn", managerReviewsDueOn: "ManagerReviewsDueOn", calibrationOn: "CalibrationOn", resultsOutOn: "ResultsOutOn",
};

async function together(sessions, work) {
  try { return await work(); } finally { await Promise.all(sessions.map((s) => s.close())); }
}

const filesOf = (folder) => (fs.existsSync(folder) ? fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(folder, path.join(f.parentPath, f.name))) : []);
const storeFolder = (root, tenantId) => path.join(root, tenantId.replaceAll("-", ""));

/**
 * Saves the copy as it stands. `where`: { databases: { identity, corehr, performance }, stores: { photos, evidence }, saves }.
 * Returns what was saved.
 */
export async function save(where, key, entry, { now = new Date(), replace = false } = {}) {
  checkEntry(key, entry);
  const folder = path.join(where.saves, key);
  if (fs.existsSync(folder) && !replace) throw new Error(`${key} is already saved. Add --replace to save over it. Nothing was changed.`);
  if (ymd(now) !== entry.runDate) throw new Error(`Refused: ${key} was built on ${entry.runDate}. A copy is saved the day it is built, before it moves on. Nothing was changed.`);
  const from = planned(key, entry.runDate);
  const sessions = SERVICES.map((service) => open(where.databases[service]));
  return together(sessions, async () => {
    const shapes = await Promise.all(sessions.map(readShape));
    await Promise.all(sessions.map((s, i) => begin(s, SERVICES[i], entry.tenantId, "read")));
    await guard(sessions[0], key, entry);
    const years = await sessions[2].rows(`select ${Object.values(YEAR_COLUMNS).map((c) => `"${c}"::date`).join(", ")}, "Name" from performance."PerformanceCycles" where "TenantId" = ${literal(entry.tenantId)};`);
    const expected = from.plan ? [[...Object.keys(YEAR_COLUMNS).map((k) => from.plan[k]), from.name].join()] : [];
    if (years.map((y) => y.join()).join(";") !== expected.join(";")) throw new Error(`Refused: ${key}'s performance year isn't the one its build made. Save it before anyone changes it. Nothing was changed.`);

    const building = `${folder}.new`;
    fs.rmSync(building, { recursive: true, force: true });
    fs.mkdirSync(building, { recursive: true });
    const databases = {};
    await Promise.all(sessions.map(async (session, i) => {
      const service = SERVICES[i], kept = [], lines = [];
      for (const table of shapes[i].company) {
        if (NOT_SAVED.has(table.name)) continue;
        const rows = await session.run(`copy (select ${table.columns.map(([c]) => quoted(c)).join(", ")} from ${table.full} where ${table.mine(entry.tenantId)}) to stdout;`);
        kept.push({ name: table.name, columns: table.columns, rows: rows.length });
        for (const row of rows) lines.push(row);
      }
      fs.writeFileSync(path.join(building, `${service}.gz`), zlib.gzipSync(lines.join("\n"), { level: 4 }));
      databases[service] = kept;
    }));
    const files = {};
    for (const [store, root] of Object.entries(where.stores)) {
      const source = storeFolder(root, entry.tenantId);
      files[store] = filesOf(source).length;
      if (files[store]) fs.cpSync(source, path.join(building, store), { recursive: true });
    }
    const info = { preset: key, tenantId: entry.tenantId, build: entry.build, day: entry.runDate, savedClock: now.toISOString().slice(11, 23), savedAt: now.toISOString(), files, databases };
    fs.writeFileSync(path.join(building, "save.json"), JSON.stringify(info));
    fs.rmSync(folder, { recursive: true, force: true });
    fs.renameSync(building, folder);
    return info;
  });
}

export function readSave(where, key) {
  const file = path.join(where.saves, key, "save.json");
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
}

/** Dates written inside JSON: what is scheduled keeps its hour, what happened moves as it does in its own column. */
function moveInside(value, move) {
  return value.replace(/(?<![\w-])(20\d\d-[01]\d-[0-3]\d)(?:T(\d\d:\d\d:\d\d(?:\.\d+)?)(Z|\+00:00))?(?![\d])/g, (whole, date, clock, zone, at) => {
    if (!clock) return move.day(date);
    const key = /"(\w+)\\*"\s*:\s*\\*"$/.exec(value.slice(Math.max(0, at - 60), at))?.[1] ?? "";
    const happened = /(^a|A)t$/.test(key) && !/^(scheduled|nextMeeting|firstMeeting)At$/.test(key);
    const [day, time] = happened ? move.recorded(date, clock) : [move.day(date), clock];
    return `${day}T${time}${zone}`;
  });
}

/** For each table, a function that turns a saved line into the line to put back. */
function rowMover({ service, table, move, still, rename, live, revision, isStill }) {
  const changes = table.columns.map(([column, type]) => {
    const steps = [];
    if (type === "date") steps.push((v, m) => (column === "WeekStart" ? move.week(v) : /^\d{4}-/.test(v) ? m.day(v) : v));
    if (type === "timestamptz") {
      steps.push((v, m) => {
        const parts = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d(?:\.\d+)?)\+00$/.exec(v);
        if (!parts) return v;
        // A meeting keeps its hour, whatever its day becomes.
        const [day, clock] = column === "ScheduledAt" ? [m.day(parts[1]), parts[2]] : m.recorded(parts[1], parts[2]);
        return `${day} ${clock}+00`;
      });
    }
    // A saved report asks about a period the reader chose; the former employees behind it don't move either.
    if (TEXT.test(type) && (/^json/.test(type) || JSON_TEXT.test(column)) && table.name !== "SavedReports") steps.push((v, m) => moveInside(v, m));
    if (TEXT.test(type) && rename) steps.push((v) => v.replace(rename.pattern, rename.to));
    if (table.name === "Tenants" && column === "Name") steps.push(() => live.name);
    if (table.name === "Tenants" && column === "Slug") steps.push(() => live.slug);
    // Everyone signed in now signs in again: no session outlives the access it was given with.
    if (table.name === "TenantMemberships" && column === "AccessRevision") steps.push((v) => String(Math.max(Number(v), revision) + 1));
    return steps.length ? (value, m) => (value === "\\N" ? value : steps.reduce((v, s) => s(v, m), value)) : null;
  });
  const index = (column) => table.columns.findIndex(([name]) => name === column);
  // An email that hadn't left when the copy was saved doesn't leave now.
  const unsent = service === "performance" && table.name === "PerformanceOutboxMessages" ? [index("DispatchedAt"), index("SkippedReason")]
    : service === "corehr" && table.name === "CoreNotifications" ? [index("EmailSentAt"), index("EmailSkippedReason")] : null;
  return (line) => {
    const values = line.split("\t");
    const m = isStill?.(values) ? still : move;
    const moved = values.map((value, i) => (changes[i] ? changes[i](value, m) : value));
    if (unsent && values[unsent[0]] === "\\N" && values[unsent[1]] === "\\N") moved[unsent[1]] = "saved-copy";
    return moved.join("\t");
  };
}

/**
 * The people who had left before the company's year began (reports-history.mjs) keep their dates, as a new build would
 * give them. Returns, per Core HR table, whether a row is about one of them.
 */
function formerEmployees(tables, linesOf, before) {
  const about = new Set();
  const at = (name, column) => tables.find((t) => t.name === name).columns.findIndex(([c]) => c === column);
  for (const line of linesOf("Employments")) {
    const values = line.split("\t");
    const end = values[at("Employments", "EffectiveTo")];
    if (end !== "\\N" && end.slice(0, 10) < before) about.add(values[at("Employments", "EmployeeId")]);
  }
  const columnOf = (table) => ["EmployeeId", "SubjectEmployeeId"].map((c) => table.columns.findIndex(([name]) => name === c)).find((i) => i >= 0) ?? -1;
  for (const table of tables) {
    const person = columnOf(table), id = table.columns.findIndex(([name]) => name === "Id");
    if (person >= 0 && id >= 0) for (const line of linesOf(table.name)) { const v = line.split("\t"); if (about.has(v[person])) about.add(v[id]); }
  }
  return (table) => {
    const columns = [columnOf(table), table.columns.findIndex(([name]) => name === "EntityId")].filter((i) => i >= 0);
    return about.size && columns.length ? (values) => columns.some((i) => about.has(values[i])) : null;
  };
}

/**
 * Puts the saved copy back as if built on `day` (today or earlier): the company's rows out, the saved ones in, dates
 * moved. The three databases commit together once all three are ready; before that, any failure changes nothing.
 * Returns the manifest's new entry. `beforeCommit` is the test's way in.
 */
export async function restore(where, key, entry, { now = new Date(), day = ymd(now), log = () => {}, beforeCommit = null } = {}) {
  checkEntry(key, entry);
  const saved = readSave(where, key);
  if (!saved) throw new Error(`${key} isn't saved (demo-copy.mjs save ${key}). Nothing was changed.`);
  if (saved.preset !== key || saved.tenantId !== entry.tenantId || saved.build !== entry.build) throw new Error(`Refused: the save is of build ${saved.build} of ${saved.preset}, and ${key} is now build ${entry.build}. Save the new one. Nothing was changed.`);
  if (day > ymd(now)) throw new Error(`Refused: ${day} hasn't come yet. Nothing was changed.`);
  const from = planned(key, saved.day), to = planned(key, day);
  const nowClock = day === ymd(now) ? now.toISOString().slice(11, 23) : null;
  const dates = { from, to, savedClock: saved.savedClock, nowClock };
  const rename = from.name && from.name !== to.name ? { pattern: new RegExp(`(?<![A-Za-z0-9])${from.name}(?![0-9])`, "g"), to: to.name } : null;
  if (rename) log(`the year is ${to.name} now, ${from.name} when it was saved`);

  const sessions = SERVICES.map((service) => open(where.databases[service]));
  sessions[0].writes = true;
  return together(sessions, async () => {
    const shapes = await Promise.all(sessions.map(readShape));
    shapes.forEach((shape, i) => {
      const describe = (tables) => JSON.stringify(tables.filter((t) => !NOT_SAVED.has(t.name)).map((t) => [t.name, t.columns]).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
      if (describe(shape.company) !== describe(saved.databases[SERVICES[i]])) throw new Error(`Refused: ${SERVICES[i]}'s tables changed since ${key} was saved. Build it again and save it. Nothing was changed.`);
    });
    await Promise.all(sessions.map((s, i) => begin(s, SERVICES[i], entry.tenantId, "write")));
    const live = await guard(sessions[0], key, entry);
    const [[revision]] = await sessions[0].rows(`select coalesce(max("AccessRevision"), 0) from identity."TenantMemberships" where "TenantId" = ${literal(entry.tenantId)};`);

    await Promise.all(sessions.map(async (session, i) => {
      const service = SERVICES[i], { tables, company } = shapes[i];
      const mine = (table) => table.mine(entry.tenantId);
      const counts = async () => new Map((await session.rows([...tables.values()].map((t) => `select ${literal(t.name)}, count(*), ${t.mine ? `count(*) filter (where ${mine(t)})` : "0"} from ${t.full}`).join(" union all ") + ";")).map(([name, all, own]) => [name, { all: +all, own: +own }]));

      // A row of another company that points at one of these would go with it, or keep it from going.
      const pointers = company.flatMap((parent) => [...tables.values()].flatMap((child) => child.links.filter((l) => l.parent === parent.name).map((l) =>
        `select ${literal(`${child.name} → ${parent.name}`)} where exists (select 1 from (select * from ${parent.full} where ${mine(parent)}) p join (select * from ${child.full}${child.mine ? ` where (${mine(child)}) is not true` : ""}) c on ${l.keys.map((k, n) => `c.${quoted(l.columns[n])} = p.${quoted(k)}`).join(" and ")})`)));
      const outside = await session.rows(`${pointers.join(" union all ")};`);
      if (outside.length) throw new Error(`Refused: rows outside ${key} point at it (${outside.join(", ")}). Nothing was changed.`);

      const before = await counts();
      const lift = service === "identity" ? (word) => `alter table identity."TenantModuleEntitlements" ${word} trigger trg_prevent_core_hr_entitlement_removal;` : () => "";
      // Identity refuses to drop a company's Core HR; the company comes straight back here (DevCompanyDeletion does the same).
      await session.run(`${lift("disable")}\n${[...company].reverse().map((t) => `delete from ${t.full} where ${mine(t)};`).join("\n")}\n${lift("enable")}`);

      const lines = zlib.gunzipSync(fs.readFileSync(path.join(where.saves, key, `${service}.gz`))).toString("utf8").split("\n");
      const at = new Map();
      let next = 0;
      for (const { name, rows } of saved.databases[service]) { at.set(name, [next, next + rows]); next += rows; }
      const linesOf = (name) => lines.slice(...at.get(name));
      const move = movedDates({ ...dates, effectiveDates: service === "corehr" });
      const about = service === "corehr" ? formerEmployees(saved.databases.corehr, linesOf, from.plan?.startDate ?? from.asOf) : () => null;
      const borders = from.plan?.startDate ?? from.asOf;
      const still = {
        day: (d) => (d < borders ? d : move.day(d)),
        recorded: (d, clock) => (d < borders && /^00:00:00$/.test(clock) ? [d, clock] : move.recorded(d, clock)),
      };
      for (const { name } of company) {
        const table = saved.databases[service].find((t) => t.name === name);
        if (!table?.rows) continue;
        const change = rowMover({ service, table, move, still, rename, live, revision: Number(revision), isStill: about(table) });
        await session.write(`copy ${tables.get(name).full} (${table.columns.map(([c]) => quoted(c)).join(", ")}) from stdin;\n${linesOf(name).map(change).join("\n")}\n\\.\n`);
      }
      if (service === "identity") await session.run(`insert into pg_temp.accounts select "UserId" from identity."TenantMemberships" where "TenantId" = ${literal(entry.tenantId)} on conflict do nothing;`);

      const after = await counts();
      for (const [name, was] of before) {
        const is = after.get(name), expected = saved.databases[service].find((t) => t.name === name)?.rows ?? 0;
        if (is.own !== expected || is.all - is.own !== was.all - was.own) throw new Error(`Stopped: ${name} would hold ${is.own} rows of ${key} instead of ${expected}, and ${is.all - is.own} of the others instead of ${was.all - was.own}. Nothing was changed.`);
      }
    }));
    await beforeCommit?.();

    let files = 0;
    for (const [store, root] of Object.entries(where.stores)) {
      const source = path.join(where.saves, key, store), target = storeFolder(root, entry.tenantId);
      for (const file of filesOf(source)) {
        if (fs.existsSync(path.join(target, file))) continue;
        fs.mkdirSync(path.dirname(path.join(target, file)), { recursive: true });
        fs.copyFileSync(path.join(source, file), path.join(target, file));
        files++;
      }
    }
    if (files) log(`${files} photos and files put back`);

    const committed = await Promise.allSettled(sessions.map((s) => s.run("commit;")));
    const lost = committed.flatMap((r, i) => (r.status === "rejected" ? [SERVICES[i]] : []));
    if (lost.length) throw new Error(`${lost.join(" and ")} didn't confirm. Put ${key} back again: it starts over from the save.`);
    return {
      ...entry, runDate: day, asOf: to.asOf,
      ...(to.plan ? { cycles: { ...entry.cycles, current: { ...entry.cycles.current, name: to.name, plan: to.plan } } } : {}),
    };
  });
}
