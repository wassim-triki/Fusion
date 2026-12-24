// B-855: proves saved-copy.mjs on scratch copies of the three databases, never on Fusion's own: node saved-copy.test.mjs [preset ...]
// Needs the development stack stopped (a database in use can't be copied) and about 1 GB of disk; drops what it made.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { COMPANY } from "./company-data.mjs";
import { planDates } from "./proposed-year.mjs";
import { PRESETS } from "./presets.mjs";
import { readSave, restore, save } from "./saved-copy.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(here, "..", "demo-presets.local.json"), "utf8"));
const keys = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PRESETS);
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "demo-copy-"));
process.chdir(scratch);
const databases = { identity: "fusion_scratch_identity", corehr: "fusion_scratch_corehr", performance: "fusion_scratch_performance" };
const photos = path.join(here, "..", "..", "..", "..", "Backend", "EY.HRPlatform.CoreHR", "bin", "Debug", "net10.0", "photo-store");
const where = { databases, stores: { photos: path.join(scratch, "photos"), evidence: path.join(scratch, "evidence") }, saves: path.join(scratch, "saves") };
const bin = fs.readdirSync("C:/Program Files/PostgreSQL").sort((a, b) => b - a).map((v) => `C:/Program Files/PostgreSQL/${v}/bin/psql.exe`).find((f) => fs.existsSync(f));

async function psql(database, sql) {
  if (database !== "postgres" && !Object.values(databases).includes(database)) throw new Error("Tests only touch the scratch databases.");
  const child = spawn(bin, ["-U", "postgres", "-h", "localhost", "-d", database, "-X", "-q", "-At", "-F", "\t", "-v", "ON_ERROR_STOP=1"], { env: { ...process.env, PGPASSWORD: process.env.FUSION_PG_PASSWORD, PGCLIENTENCODING: "UTF8" } });
  const out = [], errors = [];
  child.stdout.on("data", (d) => out.push(d));
  child.stderr.on("data", (d) => errors.push(d));
  child.stdin.end(`set timezone='UTC'; set client_min_messages=error;\n${sql}`);
  const code = await new Promise((resolve) => child.on("close", resolve));
  if (code !== 0) throw new Error(Buffer.concat(errors).toString().slice(0, 400));
  return Buffer.concat(out).toString().split(/\r?\n/).filter(Boolean).map((line) => line.split("\t"));
}

let failed = 0;
function check(what, ok, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${what}${ok || !detail ? "" : `: ${detail}`}`);
}
async function refuses(what, work, pattern) {
  const error = await work().then(() => null, (e) => e);
  check(`refuses ${what}`, error !== null && pattern.test(error.message), error?.message ?? "it went ahead");
}

const shapes = {};
const shape = (service) => (shapes[service] ??= psql(databases[service], `select format('%I.%I', table_schema, table_name), table_name, string_agg(column_name || ':' || udt_name, ',' order by ordinal_position) from information_schema.columns join information_schema.tables using (table_schema, table_name) where table_type = 'BASE TABLE' and table_schema not in ('pg_catalog', 'information_schema') and table_name !~ '^__' group by 1, 2;`)
  .then((rows) => rows.map(([full, name, list]) => ({ full, name, list: list.split(",").map((c) => c.split(":")) }))));
/** One fingerprint per table, of the company's rows or of everyone else's. The sign-in count differs on purpose. */
async function fingerprints(tenantId, whose = "mine") {
  const people = `select "UserId" from identity."TenantMemberships" where "TenantId" = '${tenantId}'`;
  const found = await Promise.all(Object.entries(databases).map(async ([service, database]) => {
    const parts = (await shape(service)).map(({ full, name, list }) => {
      const has = (c) => list.some(([n]) => n === c);
      const own = name === "Tenants" ? `"Id" = '${tenantId}'` : has("TenantId") ? `"TenantId" = '${tenantId}'`
        : name === "InvitationDeliveryAttempts" ? `"InvitationId" in (select "Id" from identity."InviteTokens" where "TenantId" = '${tenantId}')`
        : name === "ReportShares" ? `"ReportId" in (select "Id" from corehr."SavedReports" where "TenantId" = '${tenantId}')`
        : service !== "identity" ? "false" : name === "AspNetUsers" ? `"Id" in (${people})` : has("UserId") ? `"UserId" in (${people})` : "false";
      const row = name === "TenantMemberships" ? `(to_jsonb(t) - 'AccessRevision')::text` : "t::text";
      return `select '${name}', count(*), sum(hashtextextended(${row}, 0)) from ${full} t where (${own}) is ${whose === "mine" ? "" : "not "}true`;
    });
    return (await psql(database, `${parts.join(" union all ")};`)).map(([name, count, hash]) => [`${service}.${name}`, `${count} ${hash}`]);
  }));
  return Object.fromEntries(found.flat());
}
/** Both at once, named apart. */
const everyone = async (tenantId) => ({ ...(await fingerprints(tenantId)), ...Object.fromEntries(Object.entries(await fingerprints(tenantId, "others")).map(([k, v]) => [`others ${k}`, v])) });
const differences = (a, b, except = []) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k] && !except.some((e) => k.endsWith(`.${e}`)));

/** Every instant and date of the company, by table, column and row. */
async function instants(tenantId) {
  const found = await Promise.all(["corehr", "performance"].map(async (service) => {
    const wanted = (await shape(service)).map(({ full, name, list }) => ({ full, name, list, dated: list.filter(([, type]) => type === "timestamptz" || type === "date").map(([c]) => c) }))
      .filter(({ list, dated }) => dated.length && ["Id", "TenantId"].every((c) => list.some(([n]) => n === c)));
    const rows = await psql(databases[service], wanted.map(({ full, name, dated }) => `select '${service}.${name}', "Id", ${dated.map((c) => `coalesce(to_char("${c}", 'YYYY-MM-DD HH24:MI:SS.US'), '-')`).join(", ")} from ${full} where "TenantId" = '${tenantId}';`).join("\n"));
    const names = new Map(wanted.map(({ name, dated }) => [`${service}.${name}`, dated]));
    return rows.flatMap(([table, id, ...values]) => values.map((v, i) => [`${table}.${names.get(table)[i]} ${id}`, v]).filter(([, v]) => v !== "-"));
  }));
  return new Map(found.flat());
}
/** How many of the company's rows still hold `word`. */
async function holding(tenantId, word) {
  const found = await Promise.all(["corehr", "performance"].map(async (service) => psql(databases[service], `${(await shape(service)).filter(({ list }) => list.some(([c]) => c === "TenantId")).map(({ full }) => `select count(*) from ${full} t where "TenantId" = '${tenantId}' and t::text like '%${word}%'`).join(" union all ")};`)));
  return found.flat().reduce((sum, [n]) => sum + Number(n), 0);
}

/** Removes a year someone started in the copy, and everything that hangs from it. */
async function withoutYear(tenantId) {
  const links = await psql(databases.performance, `select k.conrelid::regclass, a.attname, k.confrelid::regclass from pg_constraint k join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any (k.conkey) where k.contype = 'f' and cardinality(k.conkey) = 1;`);
  const steps = [];
  const clear = (table, where) => {
    for (const [child, column, parent] of links) if (parent === table && child !== table) clear(child, `"${column}" in (select "Id" from ${table} where ${where})`);
    steps.push(`delete from ${table} where ${where};`);
  };
  clear('performance."PerformanceCycles"', `"TenantId" = '${tenantId}'`);
  await psql(databases.performance, `begin; ${steps.join("\n")} commit;`);
}

const LIVE = ["RefreshTokens", "PasswordResetTokens", "ViewAsSessions"];
const drop = () => psql("postgres", Object.values(databases).map((d) => `drop database if exists ${d};`).join("\n"));

try {
  await drop();
  const started = Date.now();
  for (const [service, database] of Object.entries(databases)) await psql("postgres", `create database ${database} template hris_${service} strategy file_copy;`);
  console.log(`scratch databases copied in ${((Date.now() - started) / 1000).toFixed(0)}s`);

  for (const key of keys) {
    const entry = manifest.presets[key], id = entry.tenantId, folder = id.replaceAll("-", "");
    console.log(`\n${key}`);
    if (fs.existsSync(path.join(photos, folder))) fs.cpSync(path.join(photos, folder), path.join(where.stores.photos, folder), { recursive: true });
    const evening = new Date(`${entry.runDate}T23:59:59.999Z`); // these copies were used since; the save reads them as the build day's last moment
    if (!entry.cycles.current && (await psql(databases.performance, `select 1 from performance."PerformanceCycles" where "TenantId" = '${id}';`)).length) {
      await refuses("to save a copy where a year was started since its build", () => save(where, key, entry, { now: evening }), /isn't the one its build made/);
      await withoutYear(id);
    }
    // A name that reads as commands stays a name.
    const hostile = `x'; drop table corehr."Employees"; --\n\\! echo > ran\n\\.\n\\q\t\\N`;
    await psql(databases.corehr, `update corehr."Employees" set "FirstName" = '${hostile.replaceAll("'", "''")}' where "Id" = (select "Id" from corehr."Employees" where "TenantId" = '${id}' order by "Id" limit 1);`);
    const original = await fingerprints(id), others = await fingerprints(id, "others"), times = await instants(id);
    const saved = await save(where, key, entry, { now: evening });
    check(`saved ${Object.values(saved.databases).flat().reduce((n, t) => n + t.rows, 0)} rows and ${saved.files.photos} photos, and changed nothing`, !differences(original, await fingerprints(id)).length);

    // Something done in the copy since: a person renamed, a goal deleted, a photo gone.
    const lostPhoto = fs.readdirSync(path.join(where.stores.photos, folder))[0];
    fs.rmSync(path.join(where.stores.photos, folder, lostPhoto));
    await psql(databases.corehr, `update corehr."Employees" set "LastName" = 'Changed' where "TenantId" = '${id}';`);
    await psql(databases.performance, `delete from performance."PerformanceNotifications" where "TenantId" = '${id}';`);

    const revisions = `select min("AccessRevision"), max("AccessRevision"), (select count(*) from identity."RefreshTokens" where "UserId" in (select "UserId" from identity."TenantMemberships" where "TenantId" = '${id}')) from identity."TenantMemberships" where "TenantId" = '${id}';`;
    const [[, highest, sessions]] = await psql(databases.identity, revisions);

    const same = await restore(where, key, entry, { now: evening });
    const [[lowest, , remaining]] = await psql(databases.identity, revisions);
    check(`the ${sessions} open sessions are gone, and no sign-in from before still works`, Number(lowest) > Number(highest) && remaining === "0", `${lowest} after ${highest}, ${remaining} sessions`);
    let changed = differences(original, await fingerprints(id), LIVE);
    check("put back on the same day: every row as it was", !changed.length, changed.join(", "));
    check("put back on the same day: the manifest's record as it was", JSON.stringify(same) === JSON.stringify(entry));
    check("the missing photo is back", fs.existsSync(path.join(where.stores.photos, folder, lostPhoto)));

    const [[...counted]] = await psql(databases.performance, `select count(*) filter (where "State" = 'Completed' and "ScheduledAt"::date > '${entry.runDate}'), count(*) filter (where "State" = 'Upcoming' and "ScheduledAt"::date < '${entry.runDate}'), count(*) from performance."OneOnOneMeetings" where "TenantId" = '${id}';`);
    const beforeMove = counted.join();
    for (const moment of ["2027-01-14T09:00:00Z", "2027-02-26T07:30:00Z", "2027-03-07T14:00:00Z"]) {
      const at = new Date(moment), day = moment.slice(0, 10), began = Date.now();
      const moved = await restore(where, key, entry, { now: at });
      const took = ((Date.now() - began) / 1000).toFixed(1);
      console.log(`      put back on ${day} in ${took}s`);
      const year = PRESETS[key].plan(new Date(`${day}T00:00:00Z`)).year;
      if (year) {
        const [row] = await psql(databases.performance, `select "Name", "StartDate"::date, "EndDate"::date, "PlanningDeadline"::date, "MidYearCheckInOn"::date, "ReviewOpensOn"::date, "SelfReviewsDueOn"::date, "ManagerReviewsDueOn"::date, "CalibrationOn"::date, "ResultsOutOn"::date from performance."PerformanceCycles" where "TenantId" = '${id}';`);
        check(`the year is ${year.name}, on the dates a build that day would give it`, row.join() === [year.name, ...Object.values(planDates(year))].join() && JSON.stringify(moved.cycles.current.plan) === JSON.stringify(planDates(year)), row.join());
      }
      const later = await instants(id), late = [], order = { corehr: [], performance: [] };
      const nowText = `${moment.slice(0, 10)} ${moment.slice(11, 19)}.000000`, builtEnd = `${entry.runDate} 23:59:59.999000`;
      for (const [name, old] of times) {
        const next = later.get(name), planned = /\.(ScheduledAt|ExpiresAt|\w*(On|Date|Deadline|From|To|Until|AsOf|PeriodStart|PeriodEnd)) /.test(name);
        if (next === undefined) { late.push(`${name} is gone`); continue; }
        if (!planned && old <= builtEnd && next > nowText) late.push(`${name} ${old} → ${next}`);
        if (!planned && !old.endsWith("00:00:00.000000")) order[name.split(".")[0]].push([old, next]);
      }
      check("nothing that happened is in the future", !late.length, `${late.length}, ${late.slice(0, 3).join("; ")}`);
      const swapped = Object.values(order).flatMap((pairs) => pairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1)).filter((p, i) => i && p[1] < pairs[i - 1][1] && p[0] !== pairs[i - 1][0]));
      check(`${Object.values(order).flat().length} moments stay in the order they happened`, !swapped.length, `${swapped.length}, ${JSON.stringify(swapped.slice(0, 2))}`);
      const meetings = [...times].filter(([name]) => name.includes(".OneOnOneMeetings.ScheduledAt ")).map(([name, old]) => [old, later.get(name)]);
      const today = meetings.filter(([old]) => old.startsWith(entry.runDate));
      check(`today's ${today.length} 1:1s are today's, at the same hour; ${meetings.length} in all keep their hour`, today.every(([, next]) => next.startsWith(day)) && meetings.every(([old, next]) => old.slice(11) === next.slice(11)));
      const weekend = meetings.filter(([old, next]) => ![0, 6].includes(new Date(old.slice(0, 10)).getUTCDay()) && [0, 6].includes(new Date(next.slice(0, 10)).getUTCDay()) && !next.startsWith(day));
      const done = await psql(databases.performance, `select count(*) filter (where "State" = 'Completed' and "ScheduledAt"::date > '${day}'), count(*) filter (where "State" = 'Upcoming' and "ScheduledAt"::date < '${day}'), count(*) from performance."OneOnOneMeetings" where "TenantId" = '${id}';`);
      check("as many finished 1:1s ahead of today, and open ones behind it, as in the build", done[0].join() === beforeMove, `${done[0].join()} instead of ${beforeMove}`);
      if (year && year.name !== entry.cycles.current.name) { const left = await holding(id, entry.cycles.current.name); check(`nothing still says ${entry.cycles.current.name}`, !left, `${left} rows`); }
      check("no 1:1 moved onto a weekend", !weekend.length, `${weekend.length}, ${JSON.stringify(weekend.slice(0, 2))}`);
    }
    await restore(where, key, entry, { now: evening });
    changed = differences(original, await fingerprints(id), LIVE);
    check("put back on the build day again: every row as it was", !changed.length, changed.join(", "));
    changed = differences(others, await fingerprints(id, "others"));
    check("after five put-backs, every row of every other company as it was", !changed.length, changed.join(", "));
  }

  console.log("\nrefusals");
  const key = keys[0], entry = manifest.presets[key], id = entry.tenantId, now = new Date("2027-01-14T09:00:00Z");
  const evening = new Date(`${entry.runDate}T23:59:59.999Z`);
  const untouched = await everyone(id);
  const attempt = (e = entry, options = {}) => () => restore(where, key, e, { now, ...options });
  const [[otherId, otherName]] = await psql(databases.identity, `select "Id", "Name" from identity."Tenants" where "Name" not like '${COMPANY.name}%' limit 1;`);
  await refuses("a name that isn't one of the four", () => restore(where, "toString", entry, { now }), /isn't a demo copy/);
  await refuses("a record that points at another company", attempt({ ...entry, tenantId: otherId }), /Refused: the save is of build/);
  const pointed = path.join(where.saves, key, "save.json"), record = fs.readFileSync(pointed, "utf8");
  fs.writeFileSync(pointed, JSON.stringify({ ...JSON.parse(record), tenantId: otherId }));
  await refuses(`a record and a save that both point at ${otherName}`, attempt({ ...entry, tenantId: otherId }), /is called/);
  fs.writeFileSync(pointed, record);
  await refuses("saving another company", () => save(where, key, { ...entry, tenantId: otherId }, { now: evening, replace: true }), /is called/);
  await refuses("a save from an earlier build", attempt({ ...entry, build: entry.build + 1, domain: `${key}-${entry.build + 1}.${COMPANY.domain}`, personas: entry.personas.map((p) => ({ ...p, email: p.email.replace(`-${entry.build}.`, `-${entry.build + 1}.`) })) }), /is now build/);
  await refuses("a day that hasn't come", attempt(entry, { day: "2027-01-15" }), /hasn't come/);
  await refuses("saving after the build day", () => save(where, key, entry, { now, replace: true }), /was built on/);
  await refuses("saving over a save without being told", () => save(where, key, entry, { now: evening }), /already saved/);

  /** Makes one change in a scratch database, expects a refusal, and undoes it. */
  const when = async (what, service, change, undo, pattern, work = attempt()) => { await psql(databases[service], change); await refuses(what, work, pattern); await psql(databases[service], undo); };
  const admin = entry.personas.find((p) => p.role === "admin").email, someone = `(select "UserId" from identity."TenantMemberships" where "TenantId" = '${id}' order by "UserId" limit 1)`;
  const [[name]] = await psql(databases.identity, `select "Name" from identity."Tenants" where "Id" = '${id}';`);
  await when("a company with another name", "identity", `update identity."Tenants" set "Name" = 'Another company' where "Id" = '${id}';`, `update identity."Tenants" set "Name" = '${name}' where "Id" = '${id}';`, /is called "Another company"/);
  await when("an archived copy", "identity", `update identity."Tenants" set "IsArchived" = true where "Id" = '${id}';`, `update identity."Tenants" set "IsArchived" = false where "Id" = '${id}';`, /archived/);
  await when("a company without its administrator", "identity", `update identity."AspNetUsers" set "Email" = 'x@example.test' where "Email" = '${admin}';`, `update identity."AspNetUsers" set "Email" = '${admin}' where "Email" = 'x@example.test';`, /isn't an administrator/);
  await when("an account that runs the platform", "identity", `insert into identity."AspNetUserRoles" ("UserId", "RoleId") select ${someone}, "Id" from identity."AspNetRoles" where "Name" = 'PlatformAdmin';`, `delete from identity."AspNetUserRoles" where "UserId" = ${someone};`, /runs the platform/);
  await when("an account that also belongs to another company", "identity",
    `insert into identity."TenantMemberships" select (jsonb_populate_record(m, jsonb_build_object('Id', gen_random_uuid(), 'UserId', ${someone}, 'EmployeeId', null, 'Status', 'Suspended'))).* from identity."TenantMemberships" m where "TenantId" = '${otherId}' order by "Id" limit 1;`,
    `delete from identity."TenantMemberships" where "TenantId" = '${otherId}' and "UserId" = ${someone};`, /belong to another company/);
  await when("tables that changed since the save", "performance", `alter table performance."Praise" add column "Later" text;`, `alter table performance."Praise" drop column "Later";`, /tables changed/);
  if (entry.cycles.current) await when("saving a year whose dates were changed", "performance", `update performance."PerformanceCycles" set "ResultsOutOn" = "ResultsOutOn" + 1 where "TenantId" = '${id}';`, `update performance."PerformanceCycles" set "ResultsOutOn" = "ResultsOutOn" - 1 where "TenantId" = '${id}';`, /isn't the one its build made/, () => save(where, key, entry, { now: evening, replace: true }));
  await when("rows a table no longer takes, without showing them", "identity", `alter table identity."AspNetUsers" add constraint later check ("Email" <> '${admin}') not valid;`, `alter table identity."AspNetUsers" drop constraint later;`, /^(?!.*(AQAAAA|@))fusion_scratch_identity: .*violates check constraint/);
  await refuses("to finish when something fails at the last moment", attempt(entry, { beforeCommit: () => { throw new Error("pulled the plug"); } }), /pulled the plug/);
  await refuses("to finish when one database goes away", attempt(entry, { beforeCommit: async () => { await psql(databases.performance, `select pg_terminate_backend(pid) from pg_stat_activity where application_name = 'demo-copy' and datname = '${databases.performance}';`); await psql("postgres", "select 1/0;"); } }), /division by zero/);
  const left = differences(untouched, await everyone(id));
  check("after every refusal, every row of every company as it was", !left.length, left.join(", "));
  const mail = [["performance", 'performance."PerformanceOutboxMessages"', "DispatchedAt", "SkippedReason"], ["corehr", 'corehr."CoreNotifications"', "EmailSentAt", "EmailSkippedReason"]];
  for (const [service, table, sent, skipped] of mail) await psql(databases[service], `update ${table} set "${sent}" = null, "${skipped}" = null where "Id" = (select "Id" from ${table} where "TenantId" = '${id}' order by "Id" limit 1);`);
  await save(where, key, entry, { now: evening, replace: true });
  await restore(where, key, entry, { now });
  for (const [service, table, sent, skipped] of mail) {
    const [[all, waiting, stopped]] = await psql(databases[service], `select count(*), count(*) filter (where "${sent}" is null and "${skipped}" is null), count(*) filter (where "${skipped}" = 'saved-copy') from ${table} where "TenantId" = '${id}';`);
    check(`an email waiting in ${service} when the copy was saved isn't sent now`, waiting === "0" && (all === "0" || stopped === "1"), `${waiting} of ${all} waiting`);
  }
  check("text that reads as a command never ran", !fs.existsSync(path.join(scratch, "ran")));
  check("the save is still whole", readSave(where, key)?.tenantId === id);
} finally {
  await drop();
  process.chdir(here);
  fs.rmSync(scratch, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exitCode = failed ? 1 : 0;
